import type { Database } from '../../lib/database.js';
import { z } from 'zod';
import { InvalidQuery, parseList } from '../history/validation.js';

export function incidentFilters(query: Record<string, unknown>) {
  const { severity, ...rest } = query;
  const selected = z.enum(['warning', 'critical']).optional().safeParse(severity);
  if (!selected.success) throw new InvalidQuery('Invalid severity');
  if (Object.keys(rest).some((key) => !['from', 'to', 'page', 'pageSize'].includes(key)))
    throw new InvalidQuery('Unsupported incident filter');
  return { ...parseList(rest), severity: selected.data };
}
export function createIncidentRepository(database: Database) {
  return {
    async list(filters: ReturnType<typeof incidentFilters>) {
      const where = {
        detectedAt: { gte: filters.from, lt: filters.to },
        ...(filters.severity ? { severity: filters.severity } : {}),
      };
      const [data, total] = await database.$transaction(
        [
          database.incident.findMany({
            where,
            orderBy: [{ detectedAt: 'desc' }, { id: 'desc' }],
            skip: (filters.page - 1) * filters.pageSize,
            take: filters.pageSize,
            include: {
              record: { select: { endpoint: true, requestedAt: true, statusCode: true } },
            },
          }),
          database.incident.count({ where }),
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
          baselinePolicy: {
            windowHours: 24,
            minimumSamples: 12,
            threshold: 'strictly greater than 2x; critical at 4x',
          },
        },
      };
    },
    detail(id: string) {
      return database.incident.findUnique({
        where: { id },
        include: { record: { select: { endpoint: true, requestedAt: true, statusCode: true } } },
      });
    },
  };
}
export type IncidentRepository = ReturnType<typeof createIncidentRepository>;
