import { Router } from 'express';
import { sendError } from '../../http/errors.js';
import { InvalidQuery, recordId } from '../history/validation.js';
import { incidentFilters } from './repository.js';
import type { IncidentRepository } from './repository.js';

export function incidentRoutes(repository?: IncidentRepository) {
  const router = Router();
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  router.get('/incidents', async (request, response) => {
    try {
      const filters = incidentFilters(request.query);
      if (!repository) throw new Error('Unavailable');
      response.json(await repository.list(filters));
    } catch (error) {
      sendError(
        response,
        error instanceof InvalidQuery ? 400 : 503,
        error instanceof InvalidQuery ? 'VALIDATION_ERROR' : 'DATABASE_UNAVAILABLE',
        error instanceof InvalidQuery ? error.message : 'Incident data is unavailable',
      );
    }
  });
  router.get('/incidents/:id', async (request, response) => {
    const id = recordId.safeParse(request.params.id);
    if (!id.success || Object.keys(request.query).length) {
      sendError(response, 400, 'VALIDATION_ERROR', 'Invalid incident request');
      return;
    }
    try {
      if (!repository) throw new Error('Unavailable');
      const data = await repository.detail(id.data);
      if (!data) {
        sendError(response, 404, 'NOT_FOUND', 'Incident not found');
        return;
      }
      response.json({ data });
    } catch {
      sendError(response, 503, 'DATABASE_UNAVAILABLE', 'Incident data is unavailable');
    }
  });
  return router;
}
