import type { Database } from '../../lib/database.js';
import { createHistoryRepository } from '../history/repository.js';
import { parseStatistics } from '../history/validation.js';
import type { ResolvedIntent } from './intent.js';
import { payloadFacts, payloadFallback } from '../payloads/features.js';

export async function retrieveFacts(database: Database, intent: ResolvedIntent) {
  const { from, to, operation, limit } = intent;
  if (operation === 'payload_summary') {
    const payloads = await payloadFacts(database, {
      from,
      to,
      ...(intent.success !== null ? { success: intent.success } : {}),
    });
    return {
      operation,
      range: { from: from.toISOString(), to: to.toISOString(), timezone: intent.timezone },
      total: payloads.totalMatched,
      values: { payloads },
    };
  }
  const where = {
    requestedAt: { gte: from, lt: to },
    ...(intent.success !== null ? { success: intent.success } : {}),
  };
  if (operation === 'statistics' || operation === 'latency_trend') {
    const result = await createHistoryRepository(database).statistics(
      parseStatistics({
        from: from.toISOString(),
        to: to.toISOString(),
        ...(intent.success !== null ? { success: String(intent.success) } : {}),
      }),
    );
    return {
      operation,
      range: { from: from.toISOString(), to: to.toISOString(), timezone: intent.timezone },
      total: result.data.total,
      values:
        operation === 'latency_trend'
          ? { ...result.data, trend: result.data.trend.slice(-48) }
          : { ...result.data, trend: undefined },
    };
  }
  if (operation === 'incidents') {
    const rows = await database.incident.findMany({
      where: { record: { requestedAt: { gte: from, lt: to } } },
      orderBy: [{ detectedAt: 'desc' }, { id: 'desc' }],
      take: limit,
      select: {
        id: true,
        detectedAt: true,
        severity: true,
        baselineMs: true,
        observedMs: true,
        baselineSamples: true,
        recordId: true,
        enrichmentState: true,
      },
    });
    return {
      operation,
      range: { from: from.toISOString(), to: to.toISOString(), timezone: intent.timezone },
      total: rows.length,
      values: { incidents: rows },
    };
  }
  const rows = await database.monitoringRecord.findMany({
    where: { ...where, ...(operation === 'failures' ? { success: false } : {}) },
    orderBy:
      operation === 'slowest'
        ? [{ latencyMs: 'desc' }, { id: 'desc' }]
        : [{ requestedAt: 'desc' }, { id: 'desc' }],
    take: limit,
    select: {
      id: true,
      requestedAt: true,
      latencyMs: true,
      statusCode: true,
      success: true,
      bodyKind: true,
      responseBytes: true,
      errorCode: true,
    },
  });
  return {
    operation,
    range: { from: from.toISOString(), to: to.toISOString(), timezone: intent.timezone },
    total: rows.length,
    values: { records: rows },
  };
}
export type Facts = Awaited<ReturnType<typeof retrieveFacts>>;
export function deterministicAnswer(facts: Facts) {
  const range = `${facts.range.from} to ${facts.range.to} (exclusive end; ${facts.range.timezone})`;
  if (facts.total === 0)
    return `No matching data was found for ${range}. No measurements or causes have been invented.`;
  if ('payloads' in facts.values) return payloadFallback(facts.values.payloads);
  if ('averageLatencyMs' in facts.values) {
    const stats = facts.values;
    return `From ${range}: ${stats.total} monitoring attempts; ${stats.successful} successful and ${stats.failed} failed. Average HTTP response latency: ${stats.averageLatencyMs === null ? 'unavailable' : stats.averageLatencyMs.toFixed(2) + ' ms'}. Transport failures are excluded from that average.`;
  }
  return `Retrieved ${facts.total} ${facts.operation === 'incidents' ? 'incident reports' : 'monitoring records'} for ${range}. The source data below contains the measured values. This is a bounded result, not necessarily every matching record.`;
}
export function numbersGrounded(text: string, facts: unknown) {
  const allowed = new Set(
    (JSON.stringify(facts).match(/\d+(?:\.\d+)?/g) ?? []).flatMap((token) => {
      const number = Number(token);
      return [number, ...[0, 1, 2].map((places) => Number(number.toFixed(places)))];
    }),
  );
  return (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).every((token) =>
    allowed.has(Number(token.replaceAll(',', ''))),
  );
}
