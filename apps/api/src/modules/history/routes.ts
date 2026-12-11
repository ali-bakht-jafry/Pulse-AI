import { Router } from 'express';
import type { HistoryRepository } from './repository.js';
import { InvalidQuery, parseList, parseStatistics, recordId } from './validation.js';
import { sendError } from '../../http/errors.js';

export function historyRoutes(repository?: HistoryRepository) {
  const router = Router();
  router.use((_request, response, next) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });
  router.get('/records', async (request, response) => {
    try {
      const filters = parseList(request.query);
      if (!repository) throw new Error('Not configured');
      response.json(await repository.list(filters));
    } catch (error) {
      sendError(
        response,
        error instanceof InvalidQuery ? 400 : 503,
        error instanceof InvalidQuery ? 'VALIDATION_ERROR' : 'DATABASE_UNAVAILABLE',
        error instanceof InvalidQuery ? error.message : 'Monitoring history is unavailable',
      );
    }
  });
  router.get('/records/:id', async (request, response) => {
    const parsed = recordId.safeParse(request.params.id);
    if (!parsed.success) {
      sendError(response, 400, 'VALIDATION_ERROR', 'Invalid record ID');
      return;
    }
    if (Object.keys(request.query).length) {
      sendError(response, 400, 'VALIDATION_ERROR', 'Detail query parameters are not supported');
      return;
    }
    try {
      if (!repository) throw new Error('Not configured');
      const data = await repository.detail(parsed.data);
      if (!data) {
        sendError(response, 404, 'NOT_FOUND', 'Record not found');
        return;
      }
      response.json({ data });
    } catch {
      sendError(response, 503, 'DATABASE_UNAVAILABLE', 'Monitoring history is unavailable');
    }
  });
  router.get('/statistics', async (request, response) => {
    try {
      const filters = parseStatistics(request.query);
      if (!repository) throw new Error('Not configured');
      response.json(await repository.statistics(filters));
    } catch (error) {
      sendError(
        response,
        error instanceof InvalidQuery ? 400 : 503,
        error instanceof InvalidQuery ? 'VALIDATION_ERROR' : 'DATABASE_UNAVAILABLE',
        error instanceof InvalidQuery ? error.message : 'Monitoring statistics are unavailable',
      );
    }
  });
  return router;
}
