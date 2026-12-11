import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Logger } from 'pino';
import type { Environment } from './config/env.js';
import { errorHandler, notFound, sendError } from './http/errors.js';
import { historyRoutes } from './modules/history/routes.js';
import type { HistoryRepository } from './modules/history/repository.js';
import { triggerRoutes } from './modules/monitoring/routes.js';
import type { ExecutionResult } from './modules/monitoring/service.js';
import { aiUsageRoutes } from './modules/ai/routes.js';
import type { AiFoundation } from './modules/ai/routes.js';
import { assistantRoutes } from './modules/assistant/routes.js';
import type { Assistant } from './modules/assistant/service.js';
import { incidentRoutes } from './modules/incidents/routes.js';
import type { IncidentRepository } from './modules/incidents/repository.js';
import { payloadRoutes } from './modules/payloads/routes.js';
import type { Payloads } from './modules/payloads/service.js';

export function createApp(
  env: Environment,
  logger: Logger,
  databaseReady?: () => Promise<void>,
  features: {
    history?: HistoryRepository;
    execute?: () => Promise<ExecutionResult>;
    ai?: AiFoundation;
    assistant?: Assistant;
    incidents?: IncidentRepository;
    payloads?: Payloads;
  } = {},
) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', false);
  app.use(helmet());
  app.use((_request, response, next) => {
    response.setHeader('X-Request-Id', randomUUID());
    next();
  });
  app.use(
    pinoHttp({
      logger,
      genReqId: (_request, response) => String(response.getHeader('X-Request-Id')),
      serializers: {
        req: (request: { id: string; method: string; url?: string }) => ({
          id: request.id,
          method: request.method,
          path: (request.url ?? '').split('?')[0],
        }),
        res: (response: { statusCode: number }) => ({ statusCode: response.statusCode }),
      },
    }),
  );
  app.get('/api/health', (_request, response) => {
    response.json({ data: { status: 'ok', service: 'pulseai-api' } });
  });
  app.use(
    '/api',
    rateLimit({
      windowMs: 60_000,
      limit: 120,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_request, response) => {
        sendError(response, 429, 'RATE_LIMITED', 'Too many requests; try again shortly');
      },
    }),
  );
  app.use(express.json({ limit: '16kb' }));
  app.get('/api/ready', async (_request, response) => {
    try {
      if (!databaseReady) throw new Error('Database not configured');
      await databaseReady();
      response.json({ data: { status: 'ready' } });
    } catch {
      sendError(response, 503, 'DATABASE_UNAVAILABLE', 'Database is unavailable');
    }
  });
  app.use('/api', historyRoutes(features.history));
  app.use('/api', triggerRoutes(env, features.execute));
  app.use('/api', aiUsageRoutes(features.ai));
  app.use('/api', assistantRoutes(features.assistant));
  app.use('/api', incidentRoutes(features.incidents));
  app.use('/api', payloadRoutes(features.payloads));
  app.use('/api', notFound);
  if (env.NODE_ENV === 'production') {
    const webRoot = fileURLToPath(new URL('../../web/dist/', import.meta.url));
    if (!existsSync(new URL('../../web/dist/index.html', import.meta.url))) {
      throw new Error('Frontend build is missing; run the root build command');
    }
    app.use(express.static(webRoot));
    app.get('/{*path}', (request, response, next) => {
      if (request.path.includes('.') || !request.accepts('html')) {
        next();
        return;
      }
      response.sendFile('index.html', { root: webRoot });
    });
  }
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
