import request from 'supertest';
import { expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { parseEnvironment } from '../../config/env.js';
import { createLogger } from '../../lib/logger.js';
import type { Payloads } from './service.js';
const app = (payloads?: Payloads) =>
  createApp(
    parseEnvironment({ NODE_ENV: 'test' }),
    createLogger('silent'),
    undefined,
    payloads ? { payloads } : {},
  );
it('rejects unsafe ranges and supports honest missing database responses', async () => {
  await request(app()).get('/api/payloads?sql=DROP').expect(400);
  await request(app()).post('/api/ai/payload-summary').send({ from: 'bad' }).expect(400);
  await request(app()).get('/api/payloads').expect(503);
  await request(app()).post('/api/ai/payload-summary').send({}).expect(503);
});
it('uses measured features and bounded summary requests without echoing internal errors', async () => {
  const service = {
    facts: vi.fn().mockResolvedValue({ sampled: 1 }),
    summarize: vi.fn().mockResolvedValue({ summary: 'Measured sample', mode: 'fallback' }),
  } as Payloads;
  expect((await request(app(service)).get('/api/payloads').expect(200)).body.data.sampled).toBe(1);
  expect(
    (await request(app(service)).post('/api/ai/payload-summary').send({}).expect(200)).body.data
      .mode,
  ).toBe('fallback');
  service.facts = vi.fn().mockRejectedValue(Error('PRIVATE'));
  expect(
    JSON.stringify((await request(app(service)).get('/api/payloads').expect(503)).body),
  ).not.toContain('PRIVATE');
});
