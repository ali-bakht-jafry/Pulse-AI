import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { Database } from './database.js';
import { verifyDatabase } from './database.js';
import { isolatedDatabase } from '../test/database.js';
import { clearTestData, recordFixture, runFixture } from '../test/fixtures.js';
import { Prisma } from '../generated/prisma/client.js';

let db: Database;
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

describe('reviewed PostgreSQL schema', () => {
  it('connects with Prisma and persists relational JSONB data', async () => {
    await verifyDatabase(db);
    const run = await db.monitoringRun.create({ data: runFixture() });
    const record = await db.monitoringRecord.create({ data: recordFixture(run.id) });
    const found = await db.monitoringRecord.findUniqueOrThrow({
      where: { id: record.id },
      include: { run: true },
    });
    expect(found.requestPayload).toEqual({ isolatedTestFixture: true });
    expect(found.run.id).toBe(run.id);
  });
  it('enforces one run per five-minute slot', async () => {
    const data = runFixture();
    await db.monitoringRun.create({ data });
    await expect(
      db.monitoringRun.create({ data: { ...data, leaseToken: randomUUID() } }),
    ).rejects.toThrow();
  });
  it('enforces one response per run and restrictive foreign keys', async () => {
    const run = await db.monitoringRun.create({ data: runFixture() });
    await db.monitoringRecord.create({ data: recordFixture(run.id) });
    await expect(db.monitoringRecord.create({ data: recordFixture(run.id) })).rejects.toThrow();
    await expect(db.monitoringRun.delete({ where: { id: run.id } })).rejects.toThrow();
    await expect(
      db.monitoringRecord.create({ data: recordFixture(randomUUID()) }),
    ).rejects.toThrow();
  });
  it.each([-1, Infinity, NaN])(
    'rejects invalid latency %s at the database boundary',
    async (latencyMs) => {
      const run = await db.monitoringRun.create({ data: runFixture() });
      await expect(
        db.monitoringRecord.create({ data: { ...recordFixture(run.id), latencyMs } }),
      ).rejects.toThrow();
    },
  );
  it('rejects inconsistent success/status and negative response size', async () => {
    const run = await db.monitoringRun.create({ data: runFixture() });
    for (const extra of [
      { statusCode: 500 },
      { statusCode: null },
      { responseBytes: -1 },
      { statusCode: 600 },
    ]) {
      await expect(
        db.monitoringRecord.create({ data: { ...recordFixture(run.id), ...extra } }),
      ).rejects.toThrow();
    }
  });
  it('enforces finite latency even when raw SQL bypasses Prisma validation', async () => {
    const run = await db.monitoringRun.create({ data: runFixture() });
    const record = await db.monitoringRecord.create({ data: recordFixture(run.id) });
    for (const value of ['Infinity', 'NaN']) {
      await expect(
        db.$executeRaw`UPDATE "MonitoringRecord" SET "latencyMs" = ${value}::float8 WHERE id = ${record.id}::uuid`,
      ).rejects.toThrow();
    }
  });
  it('stores transport failure with missing body separately from JSON null', async () => {
    const run = await db.monitoringRun.create({ data: runFixture() });
    const record = await db.monitoringRecord.create({
      data: {
        ...recordFixture(run.id),
        statusCode: null,
        success: false,
        bodyKind: 'empty',
        responseBody: Prisma.DbNull,
        errorCode: 'TIMEOUT',
      },
    });
    expect(record.statusCode).toBeNull();
    await db.monitoringRecord.update({
      where: { id: record.id },
      data: { bodyKind: 'json', responseBody: Prisma.JsonNull },
    });
    expect(
      await db.monitoringRecord.count({ where: { responseBody: { equals: Prisma.JsonNull } } }),
    ).toBe(1);
  });
  it('rolls back an interrupted transaction', async () => {
    await expect(
      db.$transaction(async (tx) => {
        await tx.monitoringRun.create({ data: runFixture() });
        throw new Error('rollback fixture');
      }),
    ).rejects.toThrow('rollback fixture');
    expect(await db.monitoringRun.count()).toBe(0);
  });
  it('stores one incident per record with immutable baseline facts available', async () => {
    const run = await db.monitoringRun.create({ data: runFixture() });
    const record = await db.monitoringRecord.create({ data: recordFixture(run.id) });
    const data = {
      recordId: record.id,
      severity: 'warning' as const,
      baselineMs: 10,
      observedMs: 42,
      baselineSamples: 12,
      baselineStart: new Date(Date.now() - 86_400_000),
      baselineEnd: new Date(),
      description: 'Isolated test anomaly',
    };
    await db.incident.create({ data });
    await expect(db.incident.create({ data })).rejects.toThrow();
    expect(await db.incident.count()).toBe(1);
  });
  it('persists future AI accounting with nonnegative token constraints', async () => {
    const data = {
      purpose: 'intent' as const,
      model: 'test-model',
      estimatedInputTokens: 100,
      maxOutputTokens: 512,
    };
    const call = await db.aiCall.create({ data });
    expect(call.state).toBe('reserved');
    await expect(db.aiCall.create({ data: { ...data, inputTokens: -1 } })).rejects.toThrow();
  });
});
