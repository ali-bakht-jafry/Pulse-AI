import type { Prisma } from '../../generated/prisma/client.js';

export const fallbackHypotheses = [
  'Upstream processing or network congestion may have increased latency.',
  'A larger response or a cold service start may be contributing.',
];
export const fallbackRecommendations = [
  'Compare nearby response status and response sizes.',
  'Inspect upstream and network telemetry before assigning a root cause.',
  'Continue monitoring to determine whether the increase persists.',
];
export function classifyLatency(
  observed: number,
  statusCode: number | null,
  samples: number,
  mean: number | null,
) {
  if (
    statusCode === null ||
    samples < 12 ||
    mean === null ||
    !Number.isFinite(mean) ||
    mean <= 0 ||
    !Number.isFinite(observed) ||
    observed <= mean * 2
  )
    return null;
  return observed >= mean * 4 ? ('critical' as const) : ('warning' as const);
}
export async function detectIncident(
  tx: Prisma.TransactionClient,
  record: {
    id: string;
    requestedAt: Date;
    endpoint: string;
    latencyMs: number;
    statusCode: number | null;
  },
) {
  if (record.statusCode === null) return null;
  const baselineStart = new Date(record.requestedAt.getTime() - 86_400_000);
  const baseline = await tx.monitoringRecord.aggregate({
    where: {
      endpoint: record.endpoint,
      success: true,
      requestedAt: { gte: baselineStart, lt: record.requestedAt },
      id: { not: record.id },
    },
    _count: { _all: true },
    _avg: { latencyMs: true },
  });
  const severity = classifyLatency(
    record.latencyMs,
    record.statusCode,
    baseline._count._all,
    baseline._avg.latencyMs,
  );
  if (!severity) return null;
  return tx.incident.create({
    data: {
      recordId: record.id,
      severity,
      baselineMs: baseline._avg.latencyMs!,
      observedMs: record.latencyMs,
      baselineSamples: baseline._count._all,
      baselineStart,
      baselineEnd: record.requestedAt,
      description: `Response latency ${record.latencyMs.toFixed(2)} ms exceeded twice the ${baseline._avg.latencyMs!.toFixed(2)} ms average of ${baseline._count._all} prior successful checks. Root cause is not established.`,
      hypotheses: fallbackHypotheses,
      recommendations: fallbackRecommendations,
    },
  });
}
