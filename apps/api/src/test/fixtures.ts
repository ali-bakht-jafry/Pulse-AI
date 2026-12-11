import { randomUUID } from 'node:crypto';
import type { Database } from '../lib/database.js';
import { requireTestDatabaseUrl } from '../config/test-database.js';

export async function clearTestData(database: Database) {
  requireTestDatabaseUrl(process.env.TEST_DATABASE_URL);
  await database.incident.deleteMany();
  await database.monitoringRecord.deleteMany();
  await database.monitoringRun.deleteMany();
  await database.aiCall.deleteMany();
}

export function runFixture() {
  return {
    slotStart: new Date('2026-01-01T00:00:00Z'),
    leaseToken: randomUUID(),
    leaseExpiresAt: new Date(Date.now() + 60_000),
  };
}

export function recordFixture(runId: string) {
  return {
    runId,
    requestedAt: new Date(),
    completedAt: new Date(),
    endpoint: 'https://httpbin.org/anything',
    method: 'POST',
    latencyMs: 42,
    statusCode: 200,
    success: true,
    requestPayload: { isolatedTestFixture: true },
    bodyKind: 'json' as const,
    responseBody: { echoed: true },
    responseBytes: 15,
  };
}
