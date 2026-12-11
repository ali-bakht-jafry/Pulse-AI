import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '../../lib/database.js';
import { isolatedDatabase } from '../../test/database.js';
import { clearTestData } from '../../test/fixtures.js';
import { createAccounting } from './accounting.js';
import { dataRevision } from './cache.js';

let db: Database, peer: Database;
beforeAll(async () => {
  db = await isolatedDatabase();
  peer = await isolatedDatabase();
});
beforeEach(async () => clearTestData(db));
afterAll(async () => {
  if (db) {
    await clearTestData(db);
    await db.$disconnect();
  }
  await peer?.$disconnect();
});
describe('persistent global trailing-hour AI accounting', () => {
  it('admits exactly20 concurrent attempts across clients and denies21st after restart', async () => {
    const results = await Promise.all(
      Array.from({ length: 21 }, (_, n) =>
        createAccounting(n % 2 ? db : peer, 20).reserve(
          n % 2 ? 'answer' : 'incident',
          'model',
          100,
        ),
      ),
    );
    expect(results.filter(Boolean)).toHaveLength(20);
    expect(await createAccounting(peer, 20).reserve('payload', 'model', 100)).toBeNull();
    expect((await createAccounting(db, 20).usage()).remaining).toBe(0);
  });
  it('counts failed and interrupted calls, admits an expired window and respects lower caps', async () => {
    const accounting = createAccounting(db, 2);
    const first = await accounting.reserve('intent', 'model', 100);
    await accounting.finish(
      first!.id,
      'model',
      'failed',
      { input: null, output: null },
      10,
      'PROVIDER_ERROR',
    );
    const second = await accounting.reserve('answer', 'model', 100);
    expect(await accounting.reserve('payload', 'model', 100)).toBeNull();
    await db.aiCall.update({
      where: { id: second!.id },
      data: { reservedAt: new Date(Date.now() - 10 * 60_000) },
    });
    expect(await accounting.reserve('payload', 'model', 100)).toBeNull();
    expect((await db.aiCall.findUniqueOrThrow({ where: { id: second!.id } })).state).toBe(
      'uncertain',
    );
    await db.aiCall.updateMany({ data: { reservedAt: new Date(Date.now() - 3_600_100) } });
    expect(await accounting.reserve('payload', 'model', 100)).not.toBeNull();
  });
  it('persists actual usage/cost/duration and honest missing usage', async () => {
    const accounting = createAccounting(db, 20);
    const call = await accounting.reserve('answer', 'openai/gpt-oss-120b', 200);
    await accounting.finish(
      call!.id,
      'openai/gpt-oss-120b',
      'succeeded',
      { input: 100, output: 50, reasoning: 10 },
      123,
      null,
    );
    const usage = await accounting.usage();
    expect(usage).toMatchObject({
      used: 1,
      inputTokens: 100,
      outputTokens: 50,
      unknownUsageCalls: 0,
      averageDurationMs: 123,
    });
    expect(usage.equivalentUsd).toBeCloseTo(0.0000685, 7);
    await accounting.reserve('intent', 'model', 100);
    expect((await accounting.usage()).unknownUsageCalls).toBe(1);
    expect(await dataRevision(db)).toBe('empty:empty:empty:0');
  });
});
