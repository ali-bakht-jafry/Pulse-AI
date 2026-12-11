import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Database } from '../../lib/database.js';
import { isolatedDatabase } from '../../test/database.js';
import { clearTestData, recordFixture, runFixture } from '../../test/fixtures.js';
import { createMonitoringRepository } from '../monitoring/repository.js';
import { createPayload } from '../monitoring/payload.js';
import { detectIncident } from './detector.js';
import { createIncidentRepository, incidentFilters } from './repository.js';
import { createEnrichment } from './enrichment.js';
import { createAccounting } from '../ai/accounting.js';
import { createAiCache } from '../ai/cache.js';
import { createGateway } from '../ai/gateway.js';
let db: Database;
beforeAll(async () => {
  db = await isolatedDatabase();
});
beforeEach(async () => {
  await clearTestData(db);
});
afterAll(async () => {
  await clearTestData(db);
  await db.$disconnect();
});
async function historical(index: number, latency = 100, success = true) {
  const at = new Date(Math.floor(Date.now() / 300_000) * 300_000 - (index + 1) * 300_000);
  const run = await db.monitoringRun.create({
    data: { ...runFixture(), slotStart: at, state: 'completed', completedAt: at },
  });
  return db.monitoringRecord.create({
    data: {
      ...recordFixture(run.id),
      requestedAt: at,
      completedAt: at,
      latencyMs: latency,
      success,
      statusCode: success ? 200 : 500,
    },
  });
}
async function detected() {
  for (let i = 0; i < 12; i++) await historical(i);
  const repo = createMonitoringRepository(db),
    claim = await repo.claim();
  if (claim.state !== 'claimed') throw Error('claim');
  const { runId: ignored, ...fixture } = recordFixture(claim.claim.id);
  void ignored;
  const id = await repo.complete(claim.claim, {
    ...fixture,
    requestPayload: createPayload(),
    bodyKind: 'json',
    contentType: 'application/json',
    bodyTruncated: false,
    errorCode: null,
    errorMessage: null,
    latencyMs: 250,
  });
  return db.incident.findUniqueOrThrow({ where: { recordId: id! } });
}
describe('transactional incidents', () => {
  it('commits immutable baseline facts with the record and supports filters', async () => {
    const incident = await detected();
    expect(incident).toMatchObject({
      baselineSamples: 12,
      baselineMs: 100,
      observedMs: 250,
      severity: 'warning',
      enrichmentState: 'pending',
    });
    const repo = createIncidentRepository(db);
    expect((await repo.list(incidentFilters({ severity: 'warning' }))).meta.total).toBe(1);
    expect((await repo.list(incidentFilters({ severity: 'critical' }))).data).toHaveLength(0);
    expect(await repo.detail(incident.id)).toMatchObject({ record: { statusCode: 200 } });
    expect(() => incidentFilters({ severity: 'fatal' })).toThrow();
    expect(() => incidentFilters({ sortBy: 'sql' })).toThrow();
    expect(await createMonitoringRepository(db).claim()).toMatchObject({ state: 'duplicate' });
    expect(await db.incident.count()).toBe(1);
  });
  it('excludes unsuccessful checks and suppresses a cold baseline', async () => {
    for (let i = 0; i < 11; i++) await historical(i);
    await historical(11, 1, false);
    const record = await historical(20, 1000);
    expect(await db.$transaction((tx) => detectIncident(tx, record))).toBeNull();
  });
  it('rolls back incident and record if the transaction fails', async () => {
    const incident = await detected();
    await db.incident.deleteMany();
    const record = await db.monitoringRecord.findUniqueOrThrow({
      where: { id: incident.recordId },
    });
    await expect(
      db.$transaction(async (tx) => {
        await detectIncident(tx, record);
        throw Error('rollback');
      }),
    ).rejects.toThrow('rollback');
    expect(await db.incident.count()).toBe(0);
  });
  it('claims enrichment once across workers and persists validated hypotheses', async () => {
    const incident = await detected(),
      complete = vi.fn().mockResolvedValue({
        text: JSON.stringify({
          hypotheses: ['Potential upstream delay.'],
          recommendations: ['Inspect upstream traces.'],
        }),
        tokens: { input: 50, output: 20 },
      });
    const ai = {
      accounting: createAccounting(db, 20),
      cache: createAiCache(),
      gateway: createGateway(createAccounting(db, 20), 'openai/gpt-oss-120b', {
        complete,
        stream: vi.fn(),
      }),
    };
    const updated = vi.fn().mockResolvedValue(undefined);
    const work = createEnrichment(db, ai, updated);
    await Promise.all([work(), work()]);
    expect(complete).toHaveBeenCalledTimes(1);
    expect(await db.incident.findUniqueOrThrow({ where: { id: incident.id } })).toMatchObject({
      enrichmentState: 'completed',
      model: ai.gateway.model,
    });
    expect(await db.aiCall.count()).toBe(1);
    await work();
    expect(complete).toHaveBeenCalledTimes(1);
  });
  it('retains useful fallback with no provider, exhausted quota or malformed JSON', async () => {
    const incident = await detected();
    const accounting = createAccounting(db, 20),
      ai = { accounting, cache: createAiCache(), gateway: createGateway(accounting, 'model') };
    await createEnrichment(db, ai, async () => {})();
    expect(await db.incident.findUniqueOrThrow({ where: { id: incident.id } })).toMatchObject({
      enrichmentState: 'fallback',
      model: null,
    });
    expect(await db.aiCall.count()).toBe(0);
    await db.incident.update({ where: { id: incident.id }, data: { enrichmentState: 'pending' } });
    ai.gateway = createGateway(accounting, 'model', {
      complete: async () => ({ text: 'invalid', tokens: { input: null, output: null } }),
      stream: vi.fn(),
    });
    await createEnrichment(db, ai, async () => {})();
    expect(
      (await db.incident.findUniqueOrThrow({ where: { id: incident.id } })).enrichmentState,
    ).toBe('fallback');
  });
});
