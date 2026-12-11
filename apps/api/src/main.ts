import { createServer } from 'node:http';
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
const scheduler = database
  ? startScheduler(
      env.SCHEDULER_MODE,
      createMonitoringService(createMonitoringRepository(database), collectHttp),
      (result) => logger.info(result, 'Monitoring execution finished'),
    )
  : undefined;
const server = createServer(
  createApp(env, logger, database ? () => verifyDatabase(database) : undefined),
);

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
  void Promise.all([closed, scheduler?.stop()])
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
