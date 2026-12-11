import { z } from 'zod';

export const usageSchema = z.object({
  data: z.object({
    used: z.number().int().nonnegative(),
    remaining: z.number().int().nonnegative(),
    limit: z.number().int().min(1).max(20),
    windowMinutes: z.number(),
    asOf: z.iso.datetime(),
    oldestExpiresAt: z.iso.datetime().nullable(),
    inputTokens: z.number().nullable(),
    outputTokens: z.number().nullable(),
    unknownUsageCalls: z.number(),
    equivalentUsd: z.number().nullable(),
    averageDurationMs: z.number().nullable(),
    model: z.string(),
    providerConfigured: z.boolean(),
    costBasis: z.string(),
    ratesAsOf: z.string(),
    cache: z.object({
      hits: z.number(),
      misses: z.number(),
      entries: z.number(),
      ttlSeconds: z.number(),
      scope: z.string(),
    }),
  }),
});
export async function getUsage(signal: AbortSignal) {
  const response = await fetch('/api/ai/usage', { signal });
  if (!response.ok) throw new Error('AI usage is temporarily unavailable.');
  const result = usageSchema.safeParse(await response.json());
  if (!result.success) throw new Error('The service returned unexpected usage data.');
  return result.data.data;
}
export const factsSchema = z.object({
  operation: z.string(),
  range: z.object({ from: z.iso.datetime(), to: z.iso.datetime(), timezone: z.string() }),
  total: z.number(),
  values: z.record(z.string(), z.unknown()),
});
export const answerSchema = z.object({
  answer: z.string().max(16_000),
  mode: z.enum(['ai', 'fallback', 'cache']),
  reason: z.string().nullable(),
  facts: factsSchema,
  callIds: z.array(z.string()),
});
export type AssistantAnswer = z.infer<typeof answerSchema>;
export async function askAssistant(
  question: string,
  timezone: string,
  signal: AbortSignal,
  onDelta: (text: string) => void,
  onContext: (facts: z.infer<typeof factsSchema>) => void,
) {
  const response = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify({ question, timezone }),
    signal,
  });
  if (response.status === 400) {
    const error = await response.json().catch(() => null);
    if (error?.error?.code === 'CLARIFICATION_REQUIRED')
      throw new Error(
        'Please specify a clear date range: today, the last 24 hours, this week, or explicit dates.',
      );
  }
  if (!response.ok)
    throw new Error(
      response.status === 429
        ? 'The assistant is busy or the request limit was reached. Please try shortly.'
        : 'The assistant is temporarily unavailable.',
    );
  if (!response.headers.get('Content-Type')?.includes('text/event-stream') || !response.body)
    throw new Error('The answer stream is unavailable.');
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let buffer = '',
    answer: AssistantAnswer | undefined,
    total = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      total += chunk.value.byteLength;
      if (total > 512 * 1024) throw new Error('Answer size limit reached.');
      buffer += decoder.decode(chunk.value, { stream: true });
      if (buffer.length > 128 * 1024) throw new Error('Answer frame limit reached.');
      let split: number;
      while ((split = buffer.indexOf('\n\n')) !== -1) {
        const frame = buffer.slice(0, split);
        buffer = buffer.slice(split + 2);
        const event = frame
          .split('\n')
          .find((line) => line.startsWith('event:'))
          ?.slice(6)
          .trim();
        const data = frame
          .split('\n')
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trimStart())
          .join('\n');
        if (!data) continue;
        const value: unknown = JSON.parse(data);
        if (event === 'delta') {
          const parsed = z.object({ text: z.string().max(16000) }).parse(value);
          onDelta(parsed.text);
        } else if (event === 'context') {
          const parsed = z.object({ facts: factsSchema }).parse(value);
          onContext(parsed.facts);
        } else if (event === 'complete') answer = answerSchema.parse(value);
        else if (event === 'error')
          throw new Error('The answer was interrupted. Partial text is not a final answer.');
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  if (!answer) throw new Error('The answer was interrupted. Please retry.');
  return answer;
}
