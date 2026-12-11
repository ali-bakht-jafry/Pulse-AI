import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { parseEnvironment } from '../../config/env.js';
import { createLogger } from '../../lib/logger.js';
import type { Assistant } from './service.js';

function app(assistant?: Assistant) {
  return createApp(
    parseEnvironment({ NODE_ENV: 'test' }),
    createLogger('silent'),
    undefined,
    assistant ? { assistant } : {},
  );
}
describe('assistant streaming transport', () => {
  it('validates bodies/timezones before opening a stream', async () => {
    await request(app())
      .post('/api/ai/chat')
      .send({ question: 'x'.repeat(2001) })
      .expect(400);
    await request(app())
      .post('/api/ai/chat')
      .send({ question: 'status', timezone: 'bad' })
      .expect(400);
    await request(app()).post('/api/ai/chat').send({ question: 'status' }).expect(503);
    const clarify = await request(app())
      .post('/api/ai/chat')
      .send({ question: 'What happened last Friday?' })
      .expect(400);
    expect(clarify.body.error.code).toBe('CLARIFICATION_REQUIRED');
  });
  it('emits context/delta/complete SSE with no caching', async () => {
    const assistant = vi.fn(async (_question, _timezone, _signal, emit) => {
      emit('context', { facts: { total: 1 } });
      emit('delta', { text: 'tentative', tentative: true });
      return {
        answer: 'Measured answer',
        mode: 'fallback',
        facts: { total: 1 },
        reason: 'unconfigured',
        callIds: [],
      };
    }) as unknown as Assistant;
    const response = await request(app(assistant))
      .post('/api/ai/chat')
      .send({ question: 'status', timezone: 'UTC' })
      .expect(200);
    expect(response.headers['content-type']).toContain('text/event-stream');
    expect(response.headers['cache-control']).toContain('no-store');
    expect(response.text).toContain('event: context');
    expect(response.text).toContain('event: complete');
  });
  it('reports a safe midstream error without fake completion', async () => {
    const assistant = vi.fn(async (_q, _tz, _signal, emit) => {
      emit('context', { facts: {} });
      throw new Error('private provider credentials');
    }) as unknown as Assistant;
    const response = await request(app(assistant))
      .post('/api/ai/chat')
      .send({ question: 'status' })
      .expect(200);
    expect(response.text).toContain('event: error');
    expect(response.text).not.toContain('event: complete');
    expect(response.text).not.toContain('private provider');
  });
});
