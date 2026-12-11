import { isDeepStrictEqual } from 'node:util';
import type { Database } from '../../lib/database.js';

type Input = {
  bodyKind: string;
  responseBody: unknown;
  requestPayload: unknown;
  bodyTruncated: boolean;
  responseBytes: number | null;
  contentType: string | null;
};
export function extractFeatures(record: Input) {
  const body = record.responseBody;
  const category =
    record.bodyKind === 'empty'
      ? 'empty'
      : record.bodyKind === 'text'
        ? 'text'
        : Array.isArray(body)
          ? 'json-array'
          : body !== null && typeof body === 'object'
            ? 'json-object'
            : 'json-value';
  const fields =
    category === 'json-object'
      ? [
          ...new Set(
            Object.keys(body as object)
              .sort()
              .slice(0, 20)
              .map((key) => key.replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 64)),
          ),
        ]
      : [];
  const stack: { value: unknown; depth: number }[] = [{ value: body, depth: 0 }];
  let nodes = 0,
    maxDepth = 0,
    analysisLimited = false;
  while (stack.length) {
    const item = stack.pop()!;
    nodes++;
    maxDepth = Math.max(maxDepth, item.depth);
    if (nodes >= 3000 || item.depth >= 32) {
      analysisLimited = true;
      break;
    }
    if (item.value && typeof item.value === 'object') {
      const entries = Object.values(item.value);
      if (entries.length > 3000 - nodes - stack.length) {
        analysisLimited = true;
        break;
      }
      for (const value of entries) stack.push({ value, depth: item.depth + 1 });
    }
  }
  const echo =
    category === 'json-object' &&
    !record.bodyTruncated &&
    !analysisLimited &&
    Object.hasOwn(body as object, 'json')
      ? isDeepStrictEqual((body as Record<string, unknown>).json, record.requestPayload)
      : null;
  return {
    category,
    fields,
    echoMatches: echo,
    bytes: record.responseBytes,
    truncated: record.bodyTruncated,
    analysisLimited,
    maxDepth,
    contentType: record.contentType?.split(';')[0]?.slice(0, 80) ?? null,
  };
}
export type PayloadRange = { from: Date; to: Date; success?: boolean };
export async function payloadFacts(database: Database, range: PayloadRange) {
  const where = {
    requestedAt: { gte: range.from, lt: range.to },
    ...(range.success !== undefined ? { success: range.success } : {}),
  };
  const [records, total] = await database.$transaction(
    [
      database.monitoringRecord.findMany({
        where,
        orderBy: [{ requestedAt: 'desc' }, { id: 'desc' }],
        take: 100,
        select: {
          id: true,
          requestedAt: true,
          bodyKind: true,
          responseBody: true,
          requestPayload: true,
          bodyTruncated: true,
          responseBytes: true,
          contentType: true,
        },
      }),
      database.monitoringRecord.count({ where }),
    ],
    { isolationLevel: 'RepeatableRead' },
  );
  const categories: Record<string, number> = {},
    fieldCounts: Record<string, number> = Object.create(null) as Record<string, number>;
  let echoMatches = 0,
    echoMismatches = 0,
    echoUnknown = 0,
    truncated = 0,
    analysisLimited = 0,
    knownBytes = 0,
    unknownBytes = 0,
    totalBytes = 0;
  for (const record of records) {
    const feature = extractFeatures(record);
    categories[feature.category] = (categories[feature.category] ?? 0) + 1;
    for (const field of feature.fields) fieldCounts[field] = (fieldCounts[field] ?? 0) + 1;
    if (feature.echoMatches === true) echoMatches++;
    else if (feature.echoMatches === false) echoMismatches++;
    else echoUnknown++;
    if (feature.truncated) truncated++;
    if (feature.analysisLimited) analysisLimited++;
    if (feature.bytes === null) unknownBytes++;
    else {
      knownBytes++;
      totalBytes += feature.bytes;
    }
  }
  return {
    range: { from: range.from.toISOString(), to: range.to.toISOString() },
    totalMatched: total,
    sampled: records.length,
    sampleLimit: 100,
    sampling: 'latest requestedAt, then id; exclusive end',
    categories,
    commonFields: Object.entries(fieldCounts)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 20)
      .map(([name, count]) => ({ name, count })),
    echoMatches,
    echoMismatches,
    echoUnknown,
    truncated,
    analysisLimited,
    knownBytes,
    unknownBytes,
    averageKnownBytes: knownBytes ? Math.round(totalBytes / knownBytes) : null,
  };
}
export type PayloadFacts = Awaited<ReturnType<typeof payloadFacts>>;
export function payloadFallback(facts: PayloadFacts) {
  if (!facts.sampled) return 'No response payloads were recorded in this range.';
  const categories = Object.entries(facts.categories)
    .map(([category, count]) => `${count} ${category}`)
    .join(', ');
  return `Analyzed the latest ${facts.sampled} of ${facts.totalMatched} matching response payloads: ${categories}. Echo comparison: ${facts.echoMatches} matched, ${facts.echoMismatches} differed, ${facts.echoUnknown} unavailable. ${facts.truncated} stored bodies were truncated; ${facts.analysisLimited} reached the analysis bound. Average size across ${facts.knownBytes} known byte counts: ${facts.averageKnownBytes === null ? 'unavailable' : facts.averageKnownBytes + ' bytes'}. These patterns do not establish a root cause.`;
}
