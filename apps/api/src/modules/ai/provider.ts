import Groq from 'groq-sdk';
import { z } from 'zod';
import type { Provider, ProviderInput, Tokens } from './types.js';

const usageSchema = z
  .object({
    prompt_tokens: z.number().int().nonnegative().optional(),
    completion_tokens: z.number().int().nonnegative().optional(),
    completion_tokens_details: z
      .object({ reasoning_tokens: z.number().int().nonnegative().optional() })
      .nullish(),
    prompt_tokens_details: z
      .object({ cached_tokens: z.number().int().nonnegative().optional() })
      .nullish(),
  })
  .passthrough();
export function readTokens(value: unknown): Tokens {
  const parsed = z
    .object({
      usage: usageSchema.nullish(),
      x_groq: z.object({ usage: usageSchema.optional() }).nullish(),
    })
    .passthrough()
    .safeParse(value);
  const usage = parsed.success ? (parsed.data.usage ?? parsed.data.x_groq?.usage) : undefined;
  return {
    input: usage?.prompt_tokens ?? null,
    output: usage?.completion_tokens ?? null,
    ...(usage?.completion_tokens_details?.reasoning_tokens !== undefined
      ? { reasoning: usage.completion_tokens_details.reasoning_tokens }
      : {}),
    ...(usage?.prompt_tokens_details?.cached_tokens !== undefined
      ? { cached: usage.prompt_tokens_details.cached_tokens }
      : {}),
  };
}
export function createGroqProvider(apiKey: string, model: string): Provider {
  const client = new Groq({ apiKey, maxRetries: 0, timeout: 20_000 });
  function options(input: ProviderInput) {
    return {
      signal: input.signal
        ? AbortSignal.any([input.signal, AbortSignal.timeout(20_000)])
        : AbortSignal.timeout(20_000),
    };
  }
  function parameters(input: ProviderInput) {
    return {
      model,
      messages: input.messages,
      max_completion_tokens: 512,
      temperature: 0.2,
      ...(model.startsWith('openai/gpt-oss-') ? { reasoning_effort: 'low' as const } : {}),
      ...(input.schema
        ? {
            response_format: {
              type: 'json_schema' as const,
              json_schema: { name: 'pulseai_response', strict: true, schema: input.schema },
            },
          }
        : {}),
    };
  }
  return {
    async complete(input) {
      const result = await client.chat.completions.create(
        { ...parameters(input), stream: false },
        options(input),
      );
      if (result.choices[0]?.finish_reason !== 'stop')
        throw new Error('Incomplete provider response');
      const text = result.choices[0]?.message.content ?? '';
      if (!text || text.length > 16_000) throw new Error('Invalid provider response');
      return { text, tokens: readTokens(result) };
    },
    async stream(input, onDelta) {
      const stream = await client.chat.completions.create(
        { ...parameters(input), stream: true },
        options(input),
      );
      let text = '',
        tokens: Tokens = { input: null, output: null },
        stopped = false;
      try {
        for await (const chunk of stream) {
          const usage = readTokens(chunk);
          if (usage.input !== null || usage.output !== null) tokens = usage;
          const choice = chunk.choices[0];
          if (choice?.finish_reason === 'stop') stopped = true;
          const delta = choice?.delta.content ?? '';
          text += delta;
          if (text.length > 16_000) throw new Error('Provider response limit');
          if (delta) onDelta(delta);
        }
      } finally {
        stream.controller.abort();
      }
      if (!stopped || !text) throw new Error('Incomplete provider stream');
      return { text, tokens };
    },
  };
}
