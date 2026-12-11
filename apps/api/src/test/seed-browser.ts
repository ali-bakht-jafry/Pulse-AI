import { isolatedDatabase } from './database.js';
import { clearTestData, recordFixture, runFixture } from './fixtures.js';
import { detectIncident } from '../modules/incidents/detector.js';

if (
  process.env.PULSEAI_BROWSER_FIXTURES !== '1' ||
  process.env.DATABASE_URL ||
  process.env.DIRECT_URL
)
  throw Error('Explicit isolated browser fixture mode is required');
const database = await isolatedDatabase();
try {
  await clearTestData(database);
  const slot = Math.floor(Date.now() / 300_000) * 300_000;
  await database.$transaction(async (tx) => {
    for (let index = 12; index >= 0; index--) {
      const at = new Date(slot - index * 300_000),
        requestedAt = index === 0 ? new Date(slot - 60_000) : at;
      const run = await tx.monitoringRun.create({
        data: { ...runFixture(), slotStart: at, state: 'completed', completedAt: requestedAt },
      });
      const record = await tx.monitoringRecord.create({
        data: {
          ...recordFixture(run.id),
          requestedAt,
          completedAt: requestedAt,
          latencyMs: index === 0 ? 250 : 100,
          requestPayload: { isolatedBrowserFixture: true },
          responseBody: { json: { isolatedBrowserFixture: true }, fixture: 'ISOLATED CI DATA' },
          contentType: 'application/json',
          responseBytes: 80,
        },
      });
      if (index === 0) await detectIncident(tx, record);
    }
  });
  console.log(
    'Isolated pulseai_test browser fixtures created: 13 records, one latency incident. No outbound requests.',
  );
} finally {
  await database.$disconnect();
}
