import { z } from 'zod';

const healthResponse = z.object({
  data: z.object({ status: z.literal('ok'), service: z.literal('pulseai-api') }),
});

export async function getHealth(signal: AbortSignal) {
  const response = await fetch('/api/health', { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('The monitoring service is unavailable');
  const result = healthResponse.safeParse(await response.json());
  if (!result.success) throw new Error('The service returned an unexpected response');
  return result.data.data;
}
