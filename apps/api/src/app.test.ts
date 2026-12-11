import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { parseEnvironment } from './config/env.js';
import { createLogger } from './lib/logger.js';

function app() {
  return createApp(parseEnvironment({ NODE_ENV: 'test' }), createLogger('silent'));
}

describe('HTTP foundation', () => {
  it('reports database readiness separately and never exposes driver errors', async () => {
    const ready = createApp(
      parseEnvironment({ NODE_ENV: 'test' }),
      createLogger('silent'),
      async () => {},
    );
    expect((await request(ready).get('/api/ready').expect(200)).body.data.status).toBe('ready');
    const failed = createApp(
      parseEnvironment({ NODE_ENV: 'test' }),
      createLogger('silent'),
      async () => {
        throw new Error('PRIVATE-DRIVER-DETAIL');
      },
    );
    const response = await request(failed).get('/api/ready').expect(503);
    expect(JSON.stringify(response.body)).not.toContain('PRIVATE-DRIVER-DETAIL');
    await request(app()).get('/api/ready').expect(503);
  });
  it('reports process liveness without claiming database or AI readiness', async () => {
    const response = await request(app()).get('/api/health').expect(200);
    expect(response.body).toEqual({ data: { status: 'ok', service: 'pulseai-api' } });
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['content-security-policy']).toContain("script-src 'self'");
  });

  it('rejects unimplemented API routes with a safe error and generated request ID', async () => {
    const response = await request(app())
      .get('/api/not-implemented?secret=DO-NOT-ECHO')
      .set('X-Request-Id', 'unchecked-client-id')
      .expect(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
    expect(response.body.error.requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(response.body.error.requestId).toBe(response.headers['x-request-id']);
    expect(JSON.stringify(response.body)).not.toContain('DO-NOT-ECHO');
    expect(JSON.stringify(response.body)).not.toContain('unchecked-client-id');
  });

  it('rejects malformed JSON without echoing the request body', async () => {
    const response = await request(app())
      .post('/api/monitor/trigger')
      .set('Content-Type', 'application/json')
      .send('{"private":"DO-NOT-ECHO"')
      .expect(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
    expect(JSON.stringify(response.body)).not.toContain('DO-NOT-ECHO');
  });

  it('rejects oversized JSON before route handling', async () => {
    const response = await request(app())
      .post('/api/ai/chat')
      .send({ question: 'x'.repeat(17 * 1024) })
      .expect(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('rate-limits public API requests while keeping liveness available', async () => {
    const server = app();
    for (let i = 0; i < 120; i++) await request(server).get('/api/missing').expect(404);
    const response = await request(server).get('/api/missing').expect(429);
    expect(response.body.error.code).toBe('RATE_LIMITED');
    await request(server).get('/api/health').expect(200);
  });
});
