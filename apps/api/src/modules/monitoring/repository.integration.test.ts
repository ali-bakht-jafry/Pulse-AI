import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Database } from '../../lib/database.js';
import { isolatedDatabase } from '../../test/database.js';
import { clearTestData, runFixture } from '../../test/fixtures.js';
import { createMonitoringRepository } from './repository.js';
import { createMonitoringService } from './service.js';
import { createPayload } from './payload.js';
import type { Claim, Observation } from './types.js';

let db: Database;
let peer: Database;
beforeAll(async () => {
  db = await isolatedDatabase();
  peer = await isolatedDatabase();
});
beforeEach(async () => {
  await clearTestData(db);
});
afterAll(async () => {
  if (db) {
    await clearTestData(db);
    await db.$disconnect();
  }
  await peer?.$disconnect();
});
function observation(overrides: Partial<Observation> = {}): Observation {
  const now = new Date();
  return {
    requestedAt: now,
    completedAt: now,
    latencyMs: 12.3,
    statusCode: 200,
    success: true,
    requestPayload: createPayload(),
    bodyKind: 'json',
    responseBody: { actualTestFixture: true },
    responseBytes: 26,
    contentType: 'application/json',
    bodyTruncated: false,
    errorCode: null,
    errorMessage: null,
    ...overrides,
  };
}
async function claimed(): Promise<Claim> {
  const result = await createMonitoringRepository(db).claim();
  if (result.state !== 'claimed') throw new Error('Expected new isolated claim');
  return result.claim;
}
describe('durable monitoring claims and atomic persistence', () => {
  it('uses database time, aligned slot and sixty-second lease', async () => {
    const claim = await claimed();
    const run = await db.monitoringRun.findUniqueOrThrow({ where: { id: claim.id } });
    expect(run.slotStart.getTime() % 300_000).toBe(0);
    expect(run.leaseExpiresAt.getTime() - Date.now()).toBeGreaterThan(50_000);
    expect(run.leaseExpiresAt.getTime() - Date.now()).toBeLessThanOrEqual(60_000);
    expect(run.leaseToken).toBe(claim.leaseToken);
  });
  it('serializes simultaneous claims from independent clients', async () => {
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, index) =>
        createMonitoringRepository(index % 2 ? db : peer).claim(),
      ),
    );
    expect(results.filter((r) => r.state === 'claimed')).toHaveLength(1);
    expect(results.filter((r) => r.state === 'busy')).toHaveLength(7);
    expect(await db.monitoringRun.count()).toBe(1);
  });
  it('commits record and run together then suppresses duplicate requests', async () => {
    const claim = await claimed();
    const repo = createMonitoringRepository(db);
    const id = await repo.complete(claim, observation());
    expect(await db.monitoringRecord.findUniqueOrThrow({ where: { id: id! } })).toMatchObject({
      runId: claim.id,
      statusCode: 200,
      latencyMs: 12.3,
      endpoint: 'https://httpbin.org/anything',
      method: 'POST',
    });
    expect(await db.monitoringRun.findUniqueOrThrow({ where: { id: claim.id } })).toMatchObject({
      state: 'completed',
      completedAt: expect.any(Date),
    });
    expect(await repo.claim()).toMatchObject({ state: 'duplicate', runId: claim.id });
    expect(await repo.complete(claim, observation())).toBeNull();
    expect(await db.monitoringRecord.count()).toBe(1);
  });
  it('rejects the wrong fencing token without altering the active run', async () => {
    const claim = await claimed();
    expect(
      await createMonitoringRepository(peer).complete(
        { ...claim, leaseToken: randomUUID() },
        observation(),
      ),
    ).toBeNull();
    expect(await db.monitoringRecord.count()).toBe(0);
    expect((await db.monitoringRun.findUniqueOrThrow({ where: { id: claim.id } })).state).toBe(
      'running',
    );
  });
  it('marks expired current slot uncertain and never replays it', async () => {
    const claim = await claimed();
    await db.monitoringRun.update({
      where: { id: claim.id },
      data: { leaseExpiresAt: new Date(0) },
    });
    const repo = createMonitoringRepository(db);
    expect(await repo.claim()).toMatchObject({ state: 'uncertain', runId: claim.id });
    expect(await repo.complete(claim, observation())).toBeNull();
    expect(await db.monitoringRecord.count()).toBe(0);
    expect((await db.monitoringRun.findUniqueOrThrow({ where: { id: claim.id } })).state).toBe(
      'uncertain',
    );
  });
  it('fences an expired finalize even without another claim attempt', async () => {
    const claim = await claimed();
    await db.monitoringRun.update({
      where: { id: claim.id },
      data: { leaseExpiresAt: new Date(0) },
    });
    expect(await createMonitoringRepository(db).complete(claim, observation())).toBeNull();
    expect((await db.monitoringRun.findUniqueOrThrow({ where: { id: claim.id } })).state).toBe(
      'uncertain',
    );
  });
  it('blocks overlap across slots until the prior lease expires', async () => {
    const old = await db.monitoringRun.create({ data: runFixture() });
    const repo = createMonitoringRepository(db);
    expect(await repo.claim()).toEqual({ state: 'busy' });
    await db.monitoringRun.update({ where: { id: old.id }, data: { leaseExpiresAt: new Date(0) } });
    expect((await repo.claim()).state).toBe('claimed');
    expect((await db.monitoringRun.findUniqueOrThrow({ where: { id: old.id } })).state).toBe(
      'uncertain',
    );
  });
  it('rolls back both record creation and completion on invalid metrics', async () => {
    const claim = await claimed();
    await expect(
      createMonitoringRepository(db).complete(claim, observation({ latencyMs: -1 })),
    ).rejects.toThrow();
    expect(await db.monitoringRecord.count()).toBe(0);
    expect((await db.monitoringRun.findUniqueOrThrow({ where: { id: claim.id } })).state).toBe(
      'running',
    );
  });
  it.each(['empty', 'json', 'text'] as const)(
    'preserves %s body storage semantics',
    async (bodyKind) => {
      const id = await createMonitoringRepository(db).complete(
        await claimed(),
        observation({ bodyKind, responseBody: bodyKind === 'text' ? 'upstream text' : null }),
      );
      const rows = await db.$queryRaw<
        { missing: boolean; literal: boolean }[]
      >`SELECT "responseBody" IS NULL AS missing, "responseBody" = 'null'::jsonb AS literal FROM "MonitoringRecord" WHERE id = ${id}::uuid`;
      expect(rows[0]?.missing).toBe(bodyKind === 'empty');
      if (bodyKind === 'json') expect(rows[0]?.literal).toBe(true);
      if (bodyKind === 'text') expect(rows[0]?.literal).toBe(false);
    },
  );
  it('concurrent services issue a single HTTP attempt and notify after committed row is readable by peer', async () => {
    const collect = vi.fn(async () => observation());
    const notify = vi.fn(async (id: string) => {
      expect(await peer.monitoringRecord.findUnique({ where: { id } })).not.toBeNull();
    });
    const results = await Promise.all(
      [db, peer].map((client) =>
        createMonitoringService(createMonitoringRepository(client), collect, notify)(),
      ),
    );
    expect(results.filter((r) => r.state === 'completed')).toHaveLength(1);
    expect(collect).toHaveBeenCalledOnce();
    expect(notify).toHaveBeenCalledOnce();
    expect(await db.monitoringRecord.count()).toBe(1);
  });
});
