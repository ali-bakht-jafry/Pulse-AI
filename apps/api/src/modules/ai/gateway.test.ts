import { describe, expect, it, vi } from 'vitest';
import { createGateway, estimateInput } from './gateway.js';
import { equivalentCost } from './accounting.js';
import { readTokens } from './provider.js';
import { createAiCache } from './cache.js';
import type { Accounting } from './accounting.js';
import type { Provider, ProviderInput } from './types.js';

const input: ProviderInput = { messages: [{ role: 'user', content: 'Summarize measured facts' }] };
function setup() {
  const reserve = vi.fn().mockResolvedValue({ id: 'reservation' }),
    finish = vi.fn().mockResolvedValue(undefined);
  const provider: Provider = {
    complete: vi.fn().mockResolvedValue({ text: 'Facts', tokens: { input: 100, output: 20 } }),
    stream: vi.fn().mockImplementation(async (_input, delta: (text: string) => void) => {
      delta('Facts');
      return { text: 'Facts', tokens: { input: 100, output: 20 } };
    }),
  };
  return {
    reserve,
    finish,
    provider,
    gateway: createGateway(
      { reserve, finish } as unknown as Accounting,
      'openai/gpt-oss-120b',
      provider,
    ),
  };
}
describe('one persistent gateway for every AI call', () => {
  it('estimates UTF8 plus framing before network and computes equivalent usage honestly', () => {
    expect(estimateInput({ messages: [{ role: 'user', content: '漢字' }] })).toBeGreaterThan(
      estimateInput({ messages: [{ role: 'user', content: 'ab' }] }),
    );
    expect(equivalentCost('openai/gpt-oss-120b', { input: 1_000_000, output: 1_000_000 })).toBe(
      1.04,
    );
    expect(equivalentCost('another-model', { input: 1, output: 1 })).toBeNull();
    expect(equivalentCost('openai/gpt-oss-120b', { input: null, output: 1 })).toBeNull();
  });
  it('reserves and commits before calling provider, records actual usage', async () => {
    const { gateway, reserve, finish, provider } = setup();
    const result = await gateway.call('intent', input);
    expect(result).toMatchObject({ ok: true, text: 'Facts' });
    expect(reserve.mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(provider.complete).mock.invocationCallOrder[0]!,
    );
    expect(finish).toHaveBeenCalledWith(
      'reservation',
      'openai/gpt-oss-120b',
      'succeeded',
      { input: 100, output: 20 },
      expect.any(Number),
      null,
    );
  });
  it.each(['quota', 'database'] as const)(
    'fails closed on %s with no provider call',
    async (reason) => {
      const { gateway, reserve, provider } = setup();
      if (reason === 'quota') reserve.mockResolvedValue(null);
      else reserve.mockRejectedValue(new Error('private DB URI'));
      expect(await gateway.call('answer', input)).toEqual({ ok: false, reason });
      expect(provider.complete).not.toHaveBeenCalled();
    },
  );
  it('does not reserve when provider is missing or input is too large', async () => {
    const { reserve, gateway } = setup();
    expect(
      await createGateway({ reserve } as unknown as Accounting, 'model').call('payload', input),
    ).toEqual({ ok: false, reason: 'unconfigured' });
    expect(
      await gateway.call('intent', { messages: [{ role: 'user', content: 'x'.repeat(7000) }] }),
    ).toEqual({ ok: false, reason: 'prompt_limit' });
    expect(reserve).not.toHaveBeenCalled();
  });
  it('records failures without refunds or leaked errors', async () => {
    const { gateway, provider, finish } = setup();
    vi.mocked(provider.complete).mockRejectedValue(new Error('PRIVATE TOKEN'));
    expect(await gateway.call('incident', input)).toEqual({ ok: false, reason: 'provider' });
    expect(provider.complete).toHaveBeenCalledTimes(1);
    expect(finish).toHaveBeenCalledWith(
      'reservation',
      expect.any(String),
      'failed',
      { input: null, output: null },
      expect.any(Number),
      'PROVIDER_ERROR',
    );
  });
  it('streams deltas and treats disconnected work conservatively', async () => {
    const { gateway, provider } = setup();
    const delta = vi.fn();
    expect((await gateway.call('answer', input, delta)).ok).toBe(true);
    expect(delta).toHaveBeenCalledWith('Facts');
    const abort = new AbortController();
    abort.abort();
    expect(await gateway.call('answer', { ...input, signal: abort.signal }, delta)).toEqual({
      ok: false,
      reason: 'aborted',
    });
    expect(provider.stream).toHaveBeenCalledTimes(1);
  });
  it('retains reservation uncertainty if final accounting fails', async () => {
    const { gateway, finish } = setup();
    finish.mockRejectedValue(new Error('DB down'));
    expect((await gateway.call('answer', input)).ok).toBe(false);
  });
  it('extracts optional provider token metadata without fabricating zeroes', () => {
    expect(readTokens({})).toEqual({ input: null, output: null });
    expect(
      readTokens({
        x_groq: {
          usage: {
            prompt_tokens: 30,
            completion_tokens: 12,
            completion_tokens_details: { reasoning_tokens: 3 },
          },
        },
      }),
    ).toEqual({ input: 30, output: 12, reasoning: 3 });
  });
  it('bounds cache entries/values, hashes keys, and honors expiry', () => {
    vi.useFakeTimers();
    try {
      const cache = createAiCache();
      const key = cache.key({ question: 'private question', revision: 1 });
      expect(key).not.toContain('private');
      expect(cache.get(key)).toBeUndefined();
      cache.set(key, { answer: 'facts' });
      expect(cache.get(key)).toEqual({ answer: 'facts' });
      vi.advanceTimersByTime(61_000);
      expect(cache.get(key)).toBeUndefined();
      for (let n = 0; n < 210; n++) cache.set(String(n), n);
      expect(cache.stats().entries).toBe(200);
      cache.set('huge', 'x'.repeat(70_000));
      expect(cache.get('huge')).toBeUndefined();
      cache.clear();
      expect(cache.stats().entries).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
