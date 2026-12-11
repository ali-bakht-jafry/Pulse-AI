import { createHash } from 'node:crypto';
import NodeCache from 'node-cache';
import type { Database } from '../../lib/database.js';

export function createAiCache() {
  const cache = new NodeCache({ stdTTL: 60, maxKeys: 200, useClones: true, checkperiod: 0 });
  let hits = 0,
    misses = 0;
  return {
    key(value: unknown) {
      return createHash('sha256').update(JSON.stringify(value)).digest('hex');
    },
    get<T>(key: string): T | undefined {
      const result = cache.get<T>(key);
      if (result === undefined) misses++;
      else hits++;
      return result;
    },
    set(key: string, value: unknown) {
      if (Buffer.byteLength(JSON.stringify(value)) > 64 * 1024) return;
      if (cache.keys().length >= 200) cache.del(cache.keys()[0]!);
      cache.set(key, value);
    },
    clear() {
      cache.flushAll();
    },
    stats() {
      return {
        hits,
        misses,
        entries: cache.keys().length,
        ttlSeconds: 60,
        scope: 'since process startup',
      };
    },
  };
}
export type AiCache = ReturnType<typeof createAiCache>;
export async function dataRevision(database: Database) {
  const [record, incident, count] = await database.$transaction(
    [
      database.monitoringRecord.findFirst({
        orderBy: [{ requestedAt: 'desc' }, { id: 'desc' }],
        select: { id: true },
      }),
      database.incident.findFirst({
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        select: { id: true, updatedAt: true },
      }),
      database.monitoringRecord.count(),
    ],
    { isolationLevel: 'RepeatableRead' },
  );
  return [
    record?.id ?? 'empty',
    incident?.id ?? 'empty',
    incident?.updatedAt.toISOString() ?? 'empty',
    count,
  ].join(':');
}
