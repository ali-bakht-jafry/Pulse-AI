import type { Database } from '../../lib/database.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { Purpose, Tokens } from './types.js';

export function equivalentCost(model: string, tokens: Tokens) {
  if (tokens.input === null || tokens.output === null || model !== 'openai/gpt-oss-120b')
    return null;
  // Published equivalent paid rates checked 2026-12-11; not a Free-plan bill.
  return (tokens.input * 0.33 + tokens.output * 0.71) / 1_000_000;
}
export function createAccounting(database: Database, limit: number) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) throw new Error('Invalid AI quota');
  return {
    async reserve(purpose: Purpose, model: string, estimatedInputTokens: number) {
      return database.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT pg_advisory_xact_lock(724931, 2)::text`;
          const [clock] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
          const now = clock!.now;
          await tx.aiCall.updateMany({
            where: { state: 'reserved', reservedAt: { lte: new Date(now.getTime() - 300_000) } },
            data: { state: 'uncertain', errorCode: 'INTERRUPTED', completedAt: now },
          });
          const used = await tx.aiCall.count({
            where: { reservedAt: { gt: new Date(now.getTime() - 3_600_000) } },
          });
          if (used >= limit) return null;
          return tx.aiCall.create({
            data: { purpose, model, reservedAt: now, estimatedInputTokens, maxOutputTokens: 512 },
          });
        },
        { maxWait: 5_000, timeout: 15_000 },
      );
    },
    async finish(
      id: string,
      model: string,
      state: 'succeeded' | 'failed' | 'uncertain',
      tokens: Tokens,
      durationMs: number,
      errorCode: string | null,
    ) {
      const extra: Record<string, number> = {};
      if (tokens.reasoning !== undefined) extra.reasoningTokens = tokens.reasoning;
      if (tokens.cached !== undefined) extra.cachedInputTokens = tokens.cached;
      const updated = await database.aiCall.updateMany({
        where: { id, state: 'reserved' },
        data: {
          state,
          inputTokens: tokens.input,
          outputTokens: tokens.output,
          durationMs: Math.max(0, Math.round(durationMs)),
          estimatedEquivalentCost: equivalentCost(model, tokens),
          usageDetails: Object.keys(extra).length ? extra : Prisma.DbNull,
          errorCode,
          completedAt: new Date(),
        },
      });
      if (updated.count !== 1) throw new Error('Accounting reservation no longer active');
    },
    async usage() {
      const [clock] = await database.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
      const now = clock!.now;
      const where = { reservedAt: { gt: new Date(now.getTime() - 3_600_000) } };
      const [counts, totals, unknown, oldest] = await database.$transaction(
        [
          database.$queryRaw<
            { state: string; purpose: string; count: number }[]
          >`SELECT state, purpose, count(*)::int AS count FROM "AiCall" WHERE "reservedAt" > ${where.reservedAt.gt} GROUP BY state, purpose ORDER BY state, purpose`,
          database.aiCall.aggregate({
            where,
            _sum: { inputTokens: true, outputTokens: true, estimatedEquivalentCost: true },
            _avg: { durationMs: true },
          }),
          database.aiCall.count({
            where: { ...where, OR: [{ inputTokens: null }, { outputTokens: null }] },
          }),
          database.aiCall.findFirst({
            where,
            orderBy: { reservedAt: 'asc' },
            select: { reservedAt: true },
          }),
        ],
        { isolationLevel: 'RepeatableRead' },
      );
      const used = counts.reduce((sum, row) => sum + row.count, 0);
      return {
        used,
        remaining: Math.max(0, limit - used),
        limit,
        windowMinutes: 60,
        asOf: now,
        oldestExpiresAt: oldest ? new Date(oldest.reservedAt.getTime() + 3_600_000) : null,
        inputTokens: totals._sum.inputTokens,
        outputTokens: totals._sum.outputTokens,
        unknownUsageCalls: unknown,
        equivalentUsd: totals._sum.estimatedEquivalentCost?.toNumber() ?? null,
        averageDurationMs: totals._avg.durationMs,
        counts: counts.map((row) => ({
          state: row.state,
          purpose: row.purpose,
          count: row.count,
        })),
        costBasis: 'Known returned tokens; equivalent paid estimate, not billed charges',
        ratesAsOf: '2026-12-11',
      };
    },
  };
}
export type Accounting = ReturnType<typeof createAccounting>;
