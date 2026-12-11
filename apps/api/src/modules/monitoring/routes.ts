import { timingSafeEqual, createHash } from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { Environment } from '../../config/env.js';
import type { ExecutionResult } from './service.js';
import { sendError } from '../../http/errors.js';

export function triggerRoutes(env: Environment, execute?: () => Promise<ExecutionResult>) {
  const router = Router();
  router.post(
    '/monitor/trigger',
    rateLimit({
      windowMs: 60_000,
      limit: 10,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, res) => {
        sendError(res, 429, 'RATE_LIMITED', 'Too many trigger requests');
      },
    }),
    async (request, response) => {
      response.setHeader('Cache-Control', 'no-store');
      if (env.SCHEDULER_MODE !== 'external') {
        sendError(response, 404, 'NOT_FOUND', 'Resource not found');
        return;
      }
      const digest = (value: string) => createHash('sha256').update(value).digest();
      if (
        !env.SCHEDULER_SECRET ||
        !timingSafeEqual(
          digest(request.get('authorization') ?? ''),
          digest('Bearer ' + env.SCHEDULER_SECRET),
        )
      ) {
        sendError(response, 401, 'UNAUTHORIZED', 'Scheduler authentication required');
        return;
      }
      if (
        Object.keys(request.query).length ||
        (request.body !== undefined &&
          (request.body === null ||
            typeof request.body !== 'object' ||
            Array.isArray(request.body) ||
            Object.keys(request.body as object).length))
      ) {
        sendError(response, 400, 'VALIDATION_ERROR', 'Trigger does not accept parameters');
        return;
      }
      try {
        if (!execute) throw new Error('Not configured');
        const result = await execute();
        if (result.state === 'completed' || result.state === 'duplicate') {
          response.json({
            data: { outcome: result.state, runId: result.runId, recordId: result.recordId },
          });
        } else if (result.state === 'busy')
          sendError(response, 409, 'MONITOR_BUSY', 'A monitoring execution is active');
        else
          sendError(
            response,
            503,
            'MONITOR_UNAVAILABLE',
            'Monitoring execution is unavailable or uncertain',
          );
      } catch {
        sendError(response, 503, 'MONITOR_UNAVAILABLE', 'Monitoring execution is unavailable');
      }
    },
  );
  return router;
}
