import { z } from 'zod';

const date = z.iso.datetime({ offset: true }).transform((value) => new Date(value));
const base = z.object({ from: date.optional(), to: date.optional() }).strict();
const list = base.extend({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  success: z
    .enum(['true', 'false'])
    .transform((s) => s === 'true')
    .optional(),
  sortBy: z.enum(['requestedAt', 'latencyMs', 'statusCode']).default('requestedAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});
const stats = base.extend({
  success: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  bucketMinutes: z.coerce
    .number()
    .pipe(z.union([z.literal(5), z.literal(15), z.literal(60), z.literal(360), z.literal(1440)]))
    .optional(),
});
export class InvalidQuery extends Error {}
function range(values: { from?: Date | undefined; to?: Date | undefined }, now: Date) {
  const to = values.to ?? now;
  const from = values.from ?? new Date(to.getTime() - 86_400_000);
  const span = to.getTime() - from.getTime();
  if (span <= 0 || span > 30 * 86_400_000)
    throw new InvalidQuery('Use an ordered range of at most thirty days');
  return { from, to };
}
export function parseList(query: unknown, now = new Date()) {
  const parsed = list.safeParse(query);
  if (!parsed.success) throw new InvalidQuery('Invalid history filters');
  return { ...parsed.data, ...range(parsed.data, now) };
}
export function parseStatistics(query: unknown, now = new Date()) {
  const parsed = stats.safeParse(query);
  if (!parsed.success) throw new InvalidQuery('Invalid statistics filters');
  const dates = range(parsed.data, now);
  const span = dates.to.getTime() - dates.from.getTime();
  const bucketMinutes =
    parsed.data.bucketMinutes ??
    [5, 15, 60, 360, 1440].find((n) => Math.ceil(span / (n * 60_000)) <= 287)!;
  // Epoch-aligned partial buckets may add one at either edge.
  if (Math.ceil(span / (bucketMinutes * 60_000)) + 1 > 288)
    throw new InvalidQuery('Use a wider trend bucket');
  return {
    ...dates,
    bucketMinutes,
    ...(parsed.data.success !== undefined ? { success: parsed.data.success } : {}),
  };
}
export type ListFilters = ReturnType<typeof parseList>;
export type StatisticsFilters = ReturnType<typeof parseStatistics>;
export const recordId = z.uuid();
