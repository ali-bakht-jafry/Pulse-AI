import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { Assistant } from './service.js';
import { questionSchema, needsDateClarification } from './intent.js';
import { sendError } from '../../http/errors.js';

export function assistantRoutes(assistant?: Assistant) {
  const router = Router();
  let busy = false;
  router.post(
    '/ai/chat',
    rateLimit({
      windowMs: 60_000,
      limit: 5,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, res) => {
        sendError(res, 429, 'RATE_LIMITED', 'Too many assistant requests');
      },
    }),
    async (request, response) => {
      const parsed = questionSchema.safeParse(request.body);
      if (!parsed.success) {
        sendError(
          response,
          400,
          'VALIDATION_ERROR',
          'Enter a question up to 2000 characters and a valid timezone',
        );
        return;
      }
      if (needsDateClarification(parsed.data.question)) {
        sendError(
          response,
          400,
          'CLARIFICATION_REQUIRED',
          'Please choose an explicit date range, today, last24h or this_week',
        );
        return;
      }
      if (!assistant) {
        sendError(response, 503, 'DATABASE_UNAVAILABLE', 'Assistant data is unavailable');
        return;
      }
      if (busy) {
        sendError(response, 429, 'ASSISTANT_BUSY', 'Another assistant request is active');
        return;
      }
      busy = true;
      const controller = new AbortController();
      response.on('close', () => {
        if (!response.writableEnded) controller.abort();
      });
      let started = false;
      const emit = (event: string, value: unknown) => {
        if (response.destroyed || controller.signal.aborted) throw new Error('Disconnected');
        if (!started) {
          response.status(200).set({
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-store, no-transform',
            'X-Accel-Buffering': 'no',
          });
          response.flushHeaders();
          started = true;
        }
        if (!response.write(`event: ${event}\ndata: ${JSON.stringify(value)}\n\n`)) {
          controller.abort();
          throw new Error('Slow client');
        }
      };
      try {
        const result = await assistant(
          parsed.data.question,
          parsed.data.timezone,
          controller.signal,
          emit,
        );
        emit('complete', result);
        response.end();
      } catch {
        if (!response.destroyed) {
          if (started) {
            response.write(
              `event: error\ndata: ${JSON.stringify({ code: 'ASSISTANT_UNAVAILABLE', message: 'The answer could not be completed. Partial text is not a final answer.' })}\n\n`,
            );
            response.end();
          } else sendError(response, 503, 'ASSISTANT_UNAVAILABLE', 'Assistant data is unavailable');
        }
      } finally {
        busy = false;
      }
    },
  );
  return router;
}
