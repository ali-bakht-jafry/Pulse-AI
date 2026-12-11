import request from 'supertest';
import { expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { parseEnvironment } from '../../config/env.js';
import { createLogger } from '../../lib/logger.js';
import type { IncidentRepository } from './repository.js';
const app = (incidents?: IncidentRepository) =>
  createApp(
    parseEnvironment({ NODE_ENV: 'test' }),
    createLogger('silent'),
    undefined,
    incidents ? { incidents } : {},
  );
it('validates filters and detail identifiers before database access', async () => {
  await request(app()).get('/api/incidents?severity=unsafe').expect(400);
  await request(app()).get('/api/incidents?sql=delete').expect(400);
  await request(app()).get('/api/incidents/not-an-id').expect(400);
  await request(app()).get('/api/incidents').expect(503);
});
it('returns stored reports, safe missing/error responses and no raw driver errors', async () => {
  const repository = {
    list: vi.fn().mockResolvedValue({ data: [], meta: { total: 0 } }),
    detail: vi.fn().mockResolvedValue(null),
  } as IncidentRepository;
  const response = await request(app(repository)).get('/api/incidents').expect(200);
  expect(response.body.data).toEqual([]);
  expect(response.headers['cache-control']).toBe('no-store');
  await request(app(repository))
    .get('/api/incidents/00000000-0000-4000-8000-000000000000')
    .expect(404);
  repository.list = vi.fn().mockRejectedValue(Error('private-db'));
  const failed = await request(app(repository)).get('/api/incidents').expect(503);
  expect(JSON.stringify(failed.body)).not.toContain('private-db');
});
