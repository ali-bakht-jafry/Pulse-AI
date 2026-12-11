import { performance } from 'node:perf_hooks';
import type { Accounting } from './accounting.js';
import type { AiResult, Provider, ProviderInput, Purpose } from './types.js';

export function estimateInput(input: ProviderInput) {
  // UTF-8 bytes plus framing: conservative heuristic, not a model tokenizer.
  return (
    Buffer.byteLength(
      JSON.stringify({ messages: input.messages, schema: input.schema ?? null }),
      'utf8',
    ) + 256
  );
}
export function createGateway(accounting: Accounting, model: string, provider?: Provider) {
  async function call(
    purpose: Purpose,
    input: ProviderInput,
    delta?: (text: string) => void,
  ): Promise<AiResult> {
    if (input.signal?.aborted) return { ok: false, reason: 'aborted' };
    if (!provider) return { ok: false, reason: 'unconfigured' };
    const estimated = estimateInput(input);
    if (estimated > 6000) return { ok: false, reason: 'prompt_limit' };
    let reservation: Awaited<ReturnType<Accounting['reserve']>>;
    try {
      reservation = await accounting.reserve(purpose, model, estimated);
    } catch {
      return { ok: false, reason: 'database' };
    }
    if (!reservation) return { ok: false, reason: 'quota' };
    const started = performance.now();
    try {
      if (input.signal?.aborted) throw new Error('Cancelled');
      const result = delta ? await provider.stream(input, delta) : await provider.complete(input);
      await accounting.finish(
        reservation.id,
        model,
        'succeeded',
        result.tokens,
        performance.now() - started,
        null,
      );
      return { ok: true, text: result.text, callId: reservation.id, tokens: result.tokens };
    } catch {
      const aborted = !!input.signal?.aborted;
      try {
        await accounting.finish(
          reservation.id,
          model,
          aborted ? 'uncertain' : 'failed',
          { input: null, output: null },
          performance.now() - started,
          aborted ? 'CANCELLED' : 'PROVIDER_ERROR',
        );
      } catch {
        /* Existing reservation still consumes quota. */
      }
      return { ok: false, reason: aborted ? 'aborted' : 'provider' };
    }
  }
  return { call, model, configured: !!provider };
}
export type Gateway = ReturnType<typeof createGateway>;
