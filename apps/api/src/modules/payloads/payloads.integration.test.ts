import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Database } from '../../lib/database.js';
import { isolatedDatabase } from '../../test/database.js';
import { clearTestData, recordFixture, runFixture } from '../../test/fixtures.js';
import type { Provider } from '../ai/types.js';
import { createAccounting } from '../ai/accounting.js';
import { createAiCache } from '../ai/cache.js';
import { createGateway } from '../ai/gateway.js';
import { retrieveFacts, deterministicAnswer } from '../assistant/facts.js';
import { payloadFacts } from './features.js';
import { createPayloads } from './service.js';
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
const range = () => ({
  from: new Date(Date.now() - 86_400_000),
  to: new Date(Date.now() + 60_000),
});
async function seed(index = 0) {
  const run = await db.monitoringRun.create({
    data: { ...runFixture(), slotStart: new Date(Date.UTC(2026, 0, 1) + index * 300_000) },
  });
  return db.monitoringRecord.create({
    data: {
      ...recordFixture(run.id),
      responseBody: { json: { isolatedTestFixture: true }, PRIVATE_FIELD: 'DO-NOT-SEND' },
      contentType: 'application/json',
    },
  });
}
function foundation(complete?: Provider['complete'], limit = 20) {
  const accounting = createAccounting(db, limit);
  return {
    accounting,
    cache: createAiCache(),
    gateway: createGateway(
      accounting,
      'openai/gpt-oss-120b',
      complete ? { complete, stream: vi.fn() } : undefined,
    ),
  };
}
describe('actual payload samples and shared accounting', () => {
  it('reports matching/sample counts and echo features without exposing raw values', async () => {
    await seed();
    const facts = await payloadFacts(db, range());
    expect(facts).toMatchObject({
      totalMatched: 1,
      sampled: 1,
      categories: { 'json-object': 1 },
      echoMatches: 1,
      knownBytes: 1,
    });
    expect(JSON.stringify(facts)).not.toContain('DO-NOT-SEND');
    const assistant = await retrieveFacts(db, {
      ...range(),
      operation: 'payload_summary',
      relativePeriod: null,
      timezone: 'UTC',
      limit: 10,
      success: null,
    });
    expect(deterministicAnswer(assistant)).toContain('latest 1 of 1');
    expect(assistant.values).toHaveProperty('payloads');
  });
  it('bounds the latest sample to 100 while retaining the full matching count', async () => {
    for (let i = 0; i < 101; i++) await seed(i);
    expect(await payloadFacts(db, range())).toMatchObject({ sampled: 100, totalMatched: 101 });
  });
  it('accounts one schema-validated call, coalesces repeats and invalidates after a new record', async () => {
    await seed();
    const complete = vi.fn().mockResolvedValue({
        text: JSON.stringify({ summary: 'Analyzed 1 of 1 payloads; 1 echo matched.' }),
        tokens: { input: 100, output: 20 },
      }),
      ai = foundation(complete),
      service = createPayloads(db, ai),
      selected = range();
    const [a, b] = await Promise.all([service.summarize(selected), service.summarize(selected)]);
    expect(a.mode).toBe('ai');
    expect(b.summary).toBe(a.summary);
    expect(complete).toHaveBeenCalledTimes(1);
    expect((await service.summarize(selected)).mode).toBe('cache');
    expect(JSON.stringify(complete.mock.calls)).not.toContain('PRIVATE_FIELD');
    await seed(1);
    await service.summarize(selected);
    expect(complete).toHaveBeenCalledTimes(2);
    expect(await db.aiCall.count()).toBe(2);
  });
  it('falls back for missing provider, invalid/ungrounded output, quota and no data', async () => {
    const empty = createPayloads(db, foundation());
    expect(await empty.summarize(range())).toMatchObject({ mode: 'fallback', reason: 'no_data' });
    await seed();
    expect(await createPayloads(db, foundation()).summarize(range())).toMatchObject({
      reason: 'unconfigured',
    });
    for (const text of ['invalid', JSON.stringify({ summary: 'There were 999999 failures.' })]) {
      const complete = vi.fn().mockResolvedValue({ text, tokens: { input: null, output: null } });
      expect((await createPayloads(db, foundation(complete)).summarize(range())).mode).toBe(
        'fallback',
      );
    }
    const complete = vi.fn();
    const ai = foundation(complete, 1);
    expect((await createPayloads(db, ai).summarize(range())).reason).toBe('quota');
    expect(complete).not.toHaveBeenCalled();
  });
});
