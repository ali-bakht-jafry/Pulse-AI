import { randomUUID } from 'node:crypto';
import { Prisma } from '../../generated/prisma/client.js';
import type { Database } from '../../lib/database.js';
import type { ClaimResult, MonitoringRepository } from './types.js';
import { TARGET } from './types.js';
import { detectIncident } from '../incidents/detector.js';

type Transaction = Prisma.TransactionClient;
async function lockAndTime(tx: Transaction) {
  // Transaction-scoped, fixed key; all processes coordinate before reading state.
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(724931, 1)::text`;
  const [clock] = await tx.$queryRaw<{ now: Date; slot: Date; expires: Date }[]>`
    WITH clock AS (SELECT clock_timestamp() AS stamp)
    SELECT stamp AS now,
      to_timestamp(floor(extract(epoch FROM stamp) / 300) * 300) AS slot,
      stamp + interval '60 seconds' AS expires FROM clock`;
  return clock!;
}
async function expire(tx: Transaction, now: Date) {
  await tx.monitoringRun.updateMany({
    where: { state: 'running', leaseExpiresAt: { lte: now } },
    data: { state: 'uncertain', completedAt: now },
  });
}

export function createMonitoringRepository(database: Database): MonitoringRepository {
  const options = { maxWait: 5_000, timeout: 15_000 };
  return {
    claim: () =>
      database.$transaction<ClaimResult>(async (tx) => {
        const clock = await lockAndTime(tx);
        await expire(tx, clock.now);
        const existing = await tx.monitoringRun.findUnique({ where: { slotStart: clock.slot } });
        if (existing)
          return {
            runId: existing.id,
            state:
              existing.state === 'completed'
                ? 'duplicate'
                : existing.state === 'running'
                  ? 'busy'
                  : 'uncertain',
          };
        if (await tx.monitoringRun.findFirst({ where: { state: 'running' } }))
          return { state: 'busy' };
        const run = await tx.monitoringRun.create({
          data: {
            slotStart: clock.slot,
            leaseToken: randomUUID(),
            leaseExpiresAt: clock.expires,
          },
        });
        return { state: 'claimed', claim: { id: run.id, leaseToken: run.leaseToken } };
      }, options),
    complete: (claim, observation) =>
      database.$transaction(async (tx) => {
        const clock = await lockAndTime(tx);
        await expire(tx, clock.now);
        const run = await tx.monitoringRun.findFirst({
          where: {
            id: claim.id,
            leaseToken: claim.leaseToken,
            state: 'running',
            leaseExpiresAt: { gt: clock.now },
          },
        });
        if (!run) return null;
        const record = await tx.monitoringRecord.create({
          data: {
            ...observation,
            runId: run.id,
            endpoint: TARGET,
            method: 'POST',
            responseBody:
              observation.bodyKind === 'empty'
                ? Prisma.DbNull
                : observation.responseBody === null
                  ? Prisma.JsonNull
                  : observation.responseBody,
          },
        });
        await detectIncident(tx, record);
        await tx.monitoringRun.update({
          where: { id: run.id },
          data: { state: 'completed', completedAt: clock.now },
        });
        return record.id;
      }, options),
  };
}
