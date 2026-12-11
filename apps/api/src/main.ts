import { createServer } from 'node:http';
import { createApp } from './app.js';
import { loadEnvironment } from './config/load-env.js';
import { createLogger } from './lib/logger.js';
import { createDatabase, verifyDatabase } from './lib/database.js';

const env = loadEnvironment();
const logger = createLogger(env.LOG_LEVEL);
const database = env.DATABASE_URL ? createDatabase(env.DATABASE_URL) : undefined;
const server = createServer(
  createApp(env, logger, database ? () => verifyDatabase(database) : undefined),
);

server.on('error', () => {
  logger.fatal('HTTP server could not start; check port availability');
  process.exitCode = 1;
});
server.listen(env.PORT, '0.0.0.0', () => {
  logger.info({ port: env.PORT, environment: env.NODE_ENV }, 'API listening');
});

let stopping = false;
function shutdown() {
  if (stopping) return;
  stopping = true;
  logger.info('Shutting down');
  server.close(async (error) => {
    if (error) process.exitCode = 1;
    await database?.$disconnect();
  });
  setTimeout(() => {
    server.closeAllConnections();
    process.exitCode = 1;
  }, 10_000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
