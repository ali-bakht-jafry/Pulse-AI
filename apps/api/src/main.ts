import { createHistoryRepository } from './modules/history/repository.js';
import { createRealtime } from './modules/realtime/server.js';
import { createServer } from 'node:http';
import { createAccounting } from './modules/ai/accounting.js';
import { createAiCache } from './modules/ai/cache.js';
import { createGateway } from './modules/ai/gateway.js';
import { createGroqProvider } from './modules/ai/provider.js';
import { createAssistant } from './modules/assistant/service.js';
import { createPayloads } from './modules/payloads/service.js';
import { createIncidentRepository } from './modules/incidents/repository.js';
import { createEnrichment, startIncidentWorker } from './modules/incidents/enrichment.js';
import { createApp } from './app.js';
import { loadEnvironment } from './config/load-env.js';
import { createLogger } from './lib/logger.js';
import { createDatabase, verifyDatabase } from './lib/database.js';
import { collectHttp } from './modules/monitoring/http.js';
import { createMonitoringRepository } from './modules/monitoring/repository.js';
import { createMonitoringService } from './modules/monitoring/service.js';
import { startScheduler } from './modules/monitoring/scheduler.js';

const env = loadEnvironment();
const logger = createLogger(env.LOG_LEVEL);
const database = env.DATABASE_URL ? createDatabase(env.DATABASE_URL) : undefined;
const ai = database
  ? (() => {
      const accounting = createAccounting(database, env.LLM_MAX_CALLS_PER_HOUR);
      return {
        accounting,
        cache: createAiCache(),
        gateway: createGateway(
          accounting,
          env.GROQ_MODEL,
          env.GROQ_API_KEY ? createGroqProvider(env.GROQ_API_KEY, env.GROQ_MODEL) : undefined,
        ),
      };
    })()
  : undefined;
const server = createServer(
  createApp(env, logger, database ? () => verifyDatabase(database) : undefined, {
    ...(database ? { history: createHistoryRepository(database) } : {}),
    ...(database ? { incidents: createIncidentRepository(database) } : {}),
    ...(ai ? { ai } : {}),
    ...(ai && database ? { assistant: createAssistant(database, ai) } : {}),
    ...(ai && database ? { payloads: createPayloads(database, ai) } : {}),
    execute: () => (execute ? execute() : Promise.resolve({ state: 'unavailable' })),
  }),
);
const realtime = createRealtime(server, database);
const execute = database
  ? createMonitoringService(createMonitoringRepository(database), collectHttp, async (id) => {
      ai?.cache.clear();
      await realtime.publish(id);
      const incident = await database.incident.findUnique({
        where: { recordId: id },
        select: { id: true },
      });
      if (incident) realtime.io.emit('incident:created', { id: incident.id });
    })
  : undefined;
const scheduler = execute
  ? startScheduler(env.SCHEDULER_MODE, execute, (result) =>
      logger.info(result, 'Monitoring execution finished'),
    )
  : undefined;
const incidentWorker =
  database && ai
    ? startIncidentWorker(
        createEnrichment(database, ai, async (id) => {
          realtime.io.emit('incident:updated', { id });
        }),
        () => logger.warn('Incident enrichment could not finish; saved facts remain available'),
      )
    : undefined;

server.on('error', () => {
  logger.fatal('HTTP server could not start; check port availability');
  process.exitCode = 1;
  shutdown();
});
server.listen(env.PORT, '0.0.0.0', () => {
  logger.info({ port: env.PORT, environment: env.NODE_ENV }, 'API listening');
});

let stopping = false;
function shutdown() {
  if (stopping) return;
  stopping = true;
  logger.info('Shutting down');
  const closed = new Promise<void>((resolve) =>
    server.close((error) => {
      if (error) process.exitCode = 1;
      resolve();
    }),
  );
  void Promise.all([closed, scheduler?.stop(), incidentWorker?.stop(), realtime.close()])
    .then(() => database?.$disconnect())
    .catch(() => {
      logger.error('Shutdown could not finish cleanly');
      process.exitCode = 1;
    });
  setTimeout(() => {
    server.closeAllConnections();
    process.exitCode = 1;
    process.exit(1);
  }, 45_000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
