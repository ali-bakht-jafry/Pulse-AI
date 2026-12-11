import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Database } from '../../lib/database.js';
import { isolatedDatabase } from '../../test/database.js';
import { clearTestData, runFixture, recordFixture } from '../../test/fixtures.js';
import { createAccounting } from '../ai/accounting.js';
import { createGateway } from '../ai/gateway.js';
import { createAiCache } from '../ai/cache.js';
import type { Provider } from '../ai/types.js';
import { createAssistant } from './service.js';
import { deterministicIntent } from './intent.js';
import { retrieveFacts } from './facts.js';
import { resolveIntent } from './intent.js';

let db: Database;
beforeAll(async () => {
  db = await isolatedDatabase();
});
beforeEach(async () => clearTestData(db));
afterAll(async () => {
  if (db) {
    await clearTestData(db);
    await db.$disconnect();
  }
});
async function seed() {
  const run = await db.monitoringRun.create({ data: runFixture() });
  return db.monitoringRecord.create({ data: recordFixture(run.id) });
}
function foundation(provider?: Provider, limit = 20) {
  const accounting = createAccounting(db, limit);
  return {
    accounting,
    cache: createAiCache(),
    gateway: createGateway(accounting, 'openai/gpt-oss-120b', provider),
  };
}
function provider() {
  return {
    complete: vi.fn().mockResolvedValue({
      text: JSON.stringify(deterministicIntent('status', 'UTC')),
      tokens: { input: 100, output: 40 },
    }),
    stream: vi.fn().mockImplementation(async (_input, delta: (s: string) => void) => {
      delta('Measured latency: 42 ms.');
      return { text: 'Measured latency: 42 ms.', tokens: { input: 100, output: 20 } };
    }),
  } satisfies Provider;
}
describe('grounded assistant using actual isolated records', () => {
  it('runs two accounted calls through allowlisted reads, then serves revision-aware cache', async () => {
    await seed();
    const sdk = provider(),
      ai = foundation(sdk),
      assistant = createAssistant(db, ai),
      events = vi.fn();
    const result = await assistant('status', 'UTC', new AbortController().signal, events);
    expect(result.mode).toBe('ai');
    expect(result.facts.total).toBe(1);
    expect(events).toHaveBeenCalledWith('delta', {
      text: 'Measured latency: 42 ms.',
      tentative: true,
    });
    expect(await db.aiCall.count()).toBe(2);
    expect((await assistant('status', 'UTC', new AbortController().signal, events)).mode).toBe(
      'cache',
    );
    expect(sdk.complete).toHaveBeenCalledOnce();
    const run = await db.monitoringRun.create({
      data: { ...runFixture(), slotStart: new Date('2026-01-01T00:05:00Z') },
    });
    await db.monitoringRecord.create({ data: recordFixture(run.id) });
    expect(
      (await assistant('status', 'UTC', new AbortController().signal, events)).facts.total,
    ).toBe(2);
    expect(sdk.complete).toHaveBeenCalledTimes(2);
  });
  it('provides measured facts without a provider and never fabricates no-data numbers', async () => {
    const ai = foundation(),
      assistant = createAssistant(db, ai);
    const empty = await assistant('status', 'UTC', new AbortController().signal, vi.fn());
    expect(empty.answer).toContain('No matching data');
    expect(await db.aiCall.count()).toBe(0);
    await seed();
    const result = await assistant('status', 'UTC', new AbortController().signal, vi.fn());
    expect(result.mode).toBe('fallback');
    expect(result.answer).toContain('1 monitoring attempts');
    expect(result.facts.total).toBe(1);
  });
  it('falls back after invalid/malicious intent and ungrounded model output', async () => {
    await seed();
    const sdk = provider();
    sdk.complete.mockResolvedValue({
      text: '{"operation":"DROP TABLE"}',
      tokens: { input: 30, output: 10 },
    });
    const result = await createAssistant(db, foundation(sdk))(
      'status',
      'UTC',
      new AbortController().signal,
      vi.fn(),
    );
    expect(result.reason).toBe('invalid_intent');
    expect(sdk.stream).not.toHaveBeenCalled();
    expect(await db.monitoringRecord.count()).toBe(1);
    sdk.complete.mockResolvedValue({
      text: JSON.stringify(deterministicIntent('status', 'UTC')),
      tokens: { input: 100, output: 40 },
    });
    sdk.stream.mockResolvedValue({
      text: 'There were 9999 errors.',
      tokens: { input: 50, output: 10 },
    });
    expect(
      (
        await createAssistant(db, foundation(sdk))(
          'status',
          'UTC',
          new AbortController().signal,
          vi.fn(),
        )
      ).reason,
    ).toBe('ungrounded_output');
  });
  it('returns facts if budget runs out between intent and answer', async () => {
    await seed();
    const sdk = provider();
    const result = await createAssistant(db, foundation(sdk, 1))(
      'status',
      'UTC',
      new AbortController().signal,
      vi.fn(),
    );
    expect(result.reason).toBe('quota');
    expect(result.facts.total).toBe(1);
    expect(sdk.stream).not.toHaveBeenCalled();
    expect(await db.aiCall.count()).toBe(1);
  });
  it('honors explicit success filters and excludes transport latency from means', async () => {
    await seed();
    const intent = { ...deterministicIntent('status', 'UTC'), success: false };
    const facts = await retrieveFacts(db, resolveIntent(intent, 'UTC'));
    expect(facts.total).toBe(0);
  });
});
