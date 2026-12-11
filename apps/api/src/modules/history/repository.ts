import type { Database } from '../../lib/database.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { ListFilters, StatisticsFilters } from './validation.js';

const summary = {
  id: true,
  requestedAt: true,
  completedAt: true,
  endpoint: true,
  method: true,
  latencyMs: true,
  statusCode: true,
  success: true,
  responseBytes: true,
  bodyTruncated: true,
  errorCode: true,
} as const;
type Aggregate = {
  total: number;
  successful: number;
  responses: number;
  averageLatencyMs: number | null;
  maximumLatencyMs: number | null;
};
type Trend = Aggregate & { timestamp: Date };
function metrics<T extends Aggregate>(row: T) {
  return {
    ...row,
    failed: row.total - row.successful,
    successRate: row.total ? (row.successful / row.total) * 100 : null,
  };
}
export function createHistoryRepository(database: Database) {
  return {
    async list(filters: ListFilters) {
      const where: Prisma.MonitoringRecordWhereInput = {
        requestedAt: { gte: filters.from, lt: filters.to },
        ...(filters.success !== undefined ? { success: filters.success } : {}),
      };
      const orderBy: Prisma.MonitoringRecordOrderByWithRelationInput =
        filters.sortBy === 'statusCode'
          ? { statusCode: { sort: filters.sortOrder, nulls: 'last' } }
          : { [filters.sortBy]: filters.sortOrder };
      const [data, total] = await database.$transaction(
        [
          database.monitoringRecord.findMany({
            where,
            select: summary,
            orderBy: [orderBy, { id: filters.sortOrder }],
            skip: (filters.page - 1) * filters.pageSize,
            take: filters.pageSize,
          }),
          database.monitoringRecord.count({ where }),
        ],
        { isolationLevel: 'RepeatableRead' },
      );
      return {
        data,
        meta: {
          page: filters.page,
          pageSize: filters.pageSize,
          total,
          totalPages: Math.ceil(total / filters.pageSize),
          from: filters.from,
          to: filters.to,
        },
      };
    },
    detail(id: string) {
      return database.monitoringRecord.findUnique({
        where: { id },
        select: {
          ...summary,
          requestPayload: true,
          bodyKind: true,
          responseBody: true,
          contentType: true,
          errorMessage: true,
        },
      });
    },
    async statistics(filters: StatisticsFilters) {
      const { from, to, bucketMinutes } = filters;
      const successFilter =
        filters.success === undefined
          ? Prisma.empty
          : Prisma.sql` AND success = ${filters.success}`;
      const aggregate = Prisma.sql`count(*)::int AS total, count(*) FILTER (WHERE success)::int AS successful,
        count("statusCode")::int AS responses,
        avg("latencyMs") FILTER (WHERE "statusCode" IS NOT NULL) AS "averageLatencyMs",
        max("latencyMs") FILTER (WHERE "statusCode" IS NOT NULL) AS "maximumLatencyMs"`;
      const [totals, trend, latest] = await database.$transaction(
        [
          database.$queryRaw<Aggregate[]>(
            Prisma.sql`SELECT ${aggregate} FROM "MonitoringRecord" WHERE "requestedAt" >= ${from} AND "requestedAt" < ${to}${successFilter}`,
          ),
          database.$queryRaw<
            Trend[]
          >(Prisma.sql`SELECT date_bin(${bucketMinutes + ' minutes'}::interval, "requestedAt", '1970-01-01'::timestamptz) AS timestamp, ${aggregate}
          FROM "MonitoringRecord" WHERE "requestedAt" >= ${from} AND "requestedAt" < ${to}${successFilter} GROUP BY 1 ORDER BY 1 LIMIT 288`),
          database.monitoringRecord.findFirst({
            where: {
              requestedAt: { gte: from, lt: to },
              ...(filters.success !== undefined ? { success: filters.success } : {}),
            },
            select: { requestedAt: true },
            orderBy: { requestedAt: 'desc' },
          }),
        ],
        { isolationLevel: 'RepeatableRead' },
      );
      return {
        data: {
          ...metrics(totals[0]!),
          trend: trend.map(metrics),
          lastRequestedAt: latest?.requestedAt ?? null,
        },
        meta: { from, to, bucketMinutes, timezone: 'UTC' },
      };
    },
  };
}
export type HistoryRepository = ReturnType<typeof createHistoryRepository>;
