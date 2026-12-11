import { randomUUID } from 'node:crypto';
import { Prisma } from '../../generated/prisma/client.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '../../lib/database.js';
import { isolatedDatabase } from '../../test/database.js';
import { clearTestData, recordFixture, runFixture } from '../../test/fixtures.js';
import { createHistoryRepository } from './repository.js';
import { parseList, parseStatistics } from './validation.js';

let db: Database;
const from = '2026-06-01T00:00:00Z';
const to = '2026-06-02T00:00:00Z';
beforeAll(async () => {
  db = await isolatedDatabase();
});
beforeEach(async () => {
  await clearTestData(db);
});
afterAll(async () => {
  if (db) {
    await clearTestData(db);
    await db.$disconnect();
  }
});
async function seed() {
  for (let index = 0; index < 4; index++) {
    const stamp = new Date(Date.parse(from) + index * 300_000);
    const run = await db.monitoringRun.create({
      data: { ...runFixture(), slotStart: stamp, leaseToken: randomUUID() },
    });
    await db.monitoringRecord.create({
      data: {
        ...recordFixture(run.id),
        requestedAt: stamp,
        completedAt: stamp,
        latencyMs: [100, 300, 900, 500][index]!,
        statusCode: [200, 500, null, 201][index]!,
        success: index === 0 || index === 3,
        ...(index === 2 ? { bodyKind: 'empty', responseBody: Prisma.DbNull } : {}),
      },
    });
  }
}
describe('authoritative history and statistics', () => {
  it('paginates deterministically, filters false and excludes bodies from list', async () => {
    await seed();
    const repo = createHistoryRepository(db);
    const first = await repo.list(
      parseList({ from, to, pageSize: '2', sortBy: 'latencyMs', sortOrder: 'asc' }),
    );
    const second = await repo.list(
      parseList({ from, to, pageSize: '2', page: '2', sortBy: 'latencyMs', sortOrder: 'asc' }),
    );
    expect(first.data.map((r) => r.latencyMs)).toEqual([100, 300]);
    expect(second.data.map((r) => r.latencyMs)).toEqual([500, 900]);
    expect(first.meta.total).toBe(4);
    expect(first.data[0]).not.toHaveProperty('responseBody');
    const failures = await repo.list(
      parseList({ from, to, success: 'false', sortBy: 'statusCode' }),
    );
    expect(failures.data.map((r) => r.statusCode)).toEqual([500, null]);
    expect((await repo.detail(first.data[0]!.id))?.requestPayload).toEqual({
      isolatedTestFixture: true,
    });
  });
  it('averages HTTP responses including non2xx, excludes transport latency and has no fake empty buckets', async () => {
    await seed();
    const result = await createHistoryRepository(db).statistics(parseStatistics({ from, to }));
    expect(result.data).toMatchObject({
      total: 4,
      successful: 2,
      failed: 2,
      responses: 3,
      successRate: 50,
      averageLatencyMs: 300,
      maximumLatencyMs: 500,
    });
    expect(result.data.trend).toHaveLength(2);
    expect(result.data.trend[0]?.total).toBe(3);
    expect(result.data.trend[0]?.averageLatencyMs).toBe(200);
  });
  it('uses inclusive lower and exclusive upper bounds, with null empty means/rates', async () => {
    await seed();
    const repo = createHistoryRepository(db);
    expect((await repo.list(parseList({ from, to: '2026-06-01T00:05:00Z' }))).meta.total).toBe(1);
    const empty = await repo.statistics(parseStatistics({ from: to, to: '2026-06-03T00:00:00Z' }));
    expect(empty.data).toMatchObject({
      total: 0,
      successRate: null,
      averageLatencyMs: null,
      maximumLatencyMs: null,
      trend: [],
      lastRequestedAt: null,
    });
    expect(await repo.detail(randomUUID())).toBeNull();
  });
});
