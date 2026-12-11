import { Router } from 'express';
import type { Accounting } from './accounting.js';
import type { Gateway } from './gateway.js';
import type { AiCache } from './cache.js';
import { sendError } from '../../http/errors.js';

export type AiFoundation = { accounting: Accounting; gateway: Gateway; cache: AiCache };
export function aiUsageRoutes(ai?: AiFoundation) {
  const router = Router();
  router.get('/ai/usage', async (request, response) => {
    if (Object.keys(request.query).length) {
      sendError(response, 400, 'VALIDATION_ERROR', 'Usage supports the trailing hour only');
      return;
    }
    response.setHeader('Cache-Control', 'no-store');
    try {
      if (!ai) throw new Error('Unavailable');
      response.json({
        data: {
          ...(await ai.accounting.usage()),
          model: ai.gateway.model,
          providerConfigured: ai.gateway.configured,
          cache: ai.cache.stats(),
        },
      });
    } catch {
      sendError(response, 503, 'DATABASE_UNAVAILABLE', 'AI usage is unavailable');
    }
  });
  return router;
}
