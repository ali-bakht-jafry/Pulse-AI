import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { sendError } from '../../http/errors.js';
import { InvalidQuery, parseStatistics } from '../history/validation.js';
import type { Payloads } from './service.js';
function range(value: unknown) {
  if (
    !value ||
    typeof value !== 'object' ||
    Object.keys(value).some((key) => !['from', 'to'].includes(key))
  )
    throw new InvalidQuery('Only from and to are supported');
  return parseStatistics(value, new Date(Math.floor(Date.now() / 60_000) * 60_000));
}
export function payloadRoutes(service?: Payloads) {
  const router = Router();
  router.get('/payloads', async (request, response) => {
    try {
      const selected = range(request.query);
      if (!service) throw Error('unavailable');
      response.setHeader('Cache-Control', 'no-store');
      response.json({ data: await service.facts(selected) });
    } catch (error) {
      sendError(
        response,
        error instanceof InvalidQuery ? 400 : 503,
        error instanceof InvalidQuery ? 'VALIDATION_ERROR' : 'DATABASE_UNAVAILABLE',
        error instanceof InvalidQuery ? error.message : 'Payload analysis is unavailable',
      );
    }
  });
  router.post(
    '/ai/payload-summary',
    rateLimit({ windowMs: 60_000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false }),
    async (request, response) => {
      const abort = new AbortController();
      response.on('close', () => {
        if (!response.writableEnded) abort.abort();
      });
      try {
        const selected = range(request.body);
        if (!service) throw Error('unavailable');
        response.setHeader('Cache-Control', 'no-store');
        response.json({ data: await service.summarize(selected, abort.signal) });
      } catch (error) {
        if (!response.destroyed)
          sendError(
            response,
            error instanceof InvalidQuery ? 400 : 503,
            error instanceof InvalidQuery ? 'VALIDATION_ERROR' : 'DATABASE_UNAVAILABLE',
            error instanceof InvalidQuery ? error.message : 'Payload summary is unavailable',
          );
      }
    },
  );
  return router;
}
