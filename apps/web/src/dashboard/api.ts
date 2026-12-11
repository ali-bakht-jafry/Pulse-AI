import { z } from 'zod';

const timestamp = z.iso.datetime();
const summary = z.object({
  id: z.uuid(),
  requestedAt: timestamp,
  completedAt: timestamp,
  endpoint: z.string(),
  method: z.string(),
  latencyMs: z.number().finite().nonnegative(),
  statusCode: z.number().int().nullable(),
  success: z.boolean(),
  responseBytes: z.number().nullable(),
  bodyTruncated: z.boolean(),
  errorCode: z.string().nullable(),
});
const metrics = z.object({
  total: z.number(),
  successful: z.number(),
  failed: z.number(),
  responses: z.number(),
  averageLatencyMs: z.number().nullable(),
  maximumLatencyMs: z.number().nullable(),
  successRate: z.number().nullable(),
});
export const recordsSchema = z.object({
  data: z.array(summary),
  meta: z.object({
    page: z.number(),
    pageSize: z.number(),
    total: z.number(),
    totalPages: z.number(),
    from: timestamp,
    to: timestamp,
  }),
});
export const statisticsSchema = z.object({
  data: metrics.extend({
    trend: z.array(metrics.extend({ timestamp })),
    lastRequestedAt: timestamp.nullable(),
  }),
  meta: z.object({
    from: timestamp,
    to: timestamp,
    bucketMinutes: z.number(),
    timezone: z.literal('UTC'),
  }),
});
export const detailSchema = z.object({
  data: summary.extend({
    requestPayload: z.unknown(),
    bodyKind: z.enum(['json', 'text', 'empty']),
    responseBody: z.unknown(),
    contentType: z.string().nullable(),
    errorMessage: z.string().nullable(),
  }),
});
export type RecordSummary = z.infer<typeof summary>;
export type RecordDetail = z.infer<typeof detailSchema>['data'];
export type Statistics = z.infer<typeof statisticsSchema>;
export type HistoryFilters = {
  outcome: 'all' | 'true' | 'false';
  sortBy: 'requestedAt' | 'latencyMs' | 'statusCode';
  sortOrder: 'asc' | 'desc';
  page: number;
};
export type Range = '24h' | '7d' | '30d';

export function rangeQuery(range: Range) {
  const to = new Date();
  const hours = { '24h': 24, '7d': 168, '30d': 720 }[range];
  return new URLSearchParams({
    from: new Date(to.getTime() - hours * 3_600_000).toISOString(),
    to: to.toISOString(),
  });
}
async function read<T>(path: string, schema: z.ZodType<T>, signal: AbortSignal): Promise<T> {
  const response = await fetch(path, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
  });
  if (!response.ok)
    throw new Error(
      response.status === 404
        ? 'This record could not be found.'
        : 'Monitoring data is temporarily unavailable. Please try again.',
    );
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error('The service returned an unexpected response. Please try again.');
  }
  const result = schema.safeParse(body);
  if (!result.success)
    throw new Error('The service returned an unexpected response. Please try again.');
  return result.data;
}
export function getRecords(range: Range, filters: HistoryFilters, signal: AbortSignal) {
  const query = rangeQuery(range);
  query.set('page', String(filters.page));
  query.set('pageSize', '10');
  query.set('sortBy', filters.sortBy);
  query.set('sortOrder', filters.sortOrder);
  if (filters.outcome !== 'all') query.set('success', filters.outcome);
  return read('/api/records?' + query, recordsSchema, signal);
}
export function getStatistics(range: Range, signal: AbortSignal) {
  return read('/api/statistics?' + rangeQuery(range), statisticsSchema, signal);
}
export function getRecord(id: string, signal: AbortSignal) {
  return read('/api/records/' + encodeURIComponent(id), detailSchema, signal);
}
export const ms = (value: number | null | undefined) =>
  value == null ? '—' : new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value);
export function utc(value: string) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(value));
}
