import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { parseEnvironment } from '../../config/env.js';
import { createLogger } from '../../lib/logger.js';
import type { HistoryRepository } from './repository.js';
import type { ExecutionResult } from '../monitoring/service.js';

const secret = 'isolated-unit-test-secret-32-characters';
function setup(mode: 'internal' | 'external' = 'external') {
  const history = {
    list: vi.fn().mockResolvedValue({ data: [], meta: { total: 0 } }),
    detail: vi.fn().mockResolvedValue(null),
    statistics: vi.fn().mockResolvedValue({ data: { total: 0 } }),
  };
  const execute = vi.fn(async (): Promise<ExecutionResult> => ({
    state: 'completed',
    runId: 'run',
    recordId: 'record',
  }));
  const app = createApp(
    parseEnvironment({ NODE_ENV: 'test', SCHEDULER_MODE: mode, SCHEDULER_SECRET: secret }),
    createLogger('silent'),
    undefined,
    { history: history as unknown as HistoryRepository, execute },
  );
  return { app, history, execute };
}
describe('history REST boundaries', () => {
  it('returns list envelope and forwards validated typed filters', async () => {
    const { app, history } = setup();
    const response = await request(app).get('/api/records?success=false&pageSize=10').expect(200);
    expect(response.body).toEqual({ data: [], meta: { total: 0 } });
    expect(history.list).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, pageSize: 10 }),
    );
    expect(response.headers['cache-control']).toBe('no-store');
  });
  it('returns details or a real404, validates ID and rejects extra queries', async () => {
    const { app, history } = setup();
    const id = 'f76ea8ed-7da0-4d29-b216-38d52a735339';
    await request(app)
      .get('/api/records/' + id)
      .expect(404);
    history.detail.mockResolvedValue({ id, bodyKind: 'json', responseBody: null });
    expect(
      (
        await request(app)
          .get('/api/records/' + id)
          .expect(200)
      ).body.data.responseBody,
    ).toBeNull();
    await request(app).get('/api/records/not-a-uuid').expect(400);
    await request(app)
      .get('/api/records/' + id + '?raw=1')
      .expect(400);
  });
  it.each(['/records?pageSize=1000', '/records?sortBy=sql', '/statistics?bucketMinutes=1'])(
    'rejects %s before database access',
    async (path) => {
      const { app, history } = setup();
      await request(app)
        .get('/api' + path)
        .expect(400);
      expect(history.list).not.toHaveBeenCalled();
      expect(history.statistics).not.toHaveBeenCalled();
    },
  );
  it('returns statistics and masks dependency errors for all read paths', async () => {
    const { app, history } = setup();
    await request(app).get('/api/statistics').expect(200);
    for (const method of Object.values(history))
      method.mockRejectedValue(new Error('PRIVATE DATABASE URI'));
    for (const path of [
      '/records',
      '/statistics',
      '/records/f76ea8ed-7da0-4d29-b216-38d52a735339',
    ]) {
      const response = await request(app)
        .get('/api' + path)
        .expect(503);
      expect(JSON.stringify(response.body)).not.toContain('PRIVATE');
      expect(response.body.error.requestId).toBeTruthy();
    }
  });
});
describe('protected external trigger', () => {
  it('throttles repeated trigger requests independently', async () => {
    const { app, execute } = setup();
    for (let index = 0; index < 10; index++)
      await request(app).post('/api/monitor/trigger').expect(401);
    const response = await request(app).post('/api/monitor/trigger').expect(429);
    expect(response.body.error.code).toBe('RATE_LIMITED');
    expect(execute).not.toHaveBeenCalled();
  });
  it('is unavailable in internal mode', async () => {
    const { app, execute } = setup('internal');
    await request(app)
      .post('/api/monitor/trigger')
      .set('Authorization', 'Bearer ' + secret)
      .expect(404);
    expect(execute).not.toHaveBeenCalled();
  });
  it.each([undefined, 'Bearer wrong', 'Basic ' + secret])(
    'requires an exact bearer secret',
    async (authorization) => {
      const { app, execute } = setup();
      const call = request(app).post('/api/monitor/trigger');
      if (authorization) call.set('Authorization', authorization);
      await call.expect(401);
      expect(execute).not.toHaveBeenCalled();
    },
  );
  it.each(['completed', 'duplicate', 'busy', 'uncertain', 'stale', 'unavailable'] as const)(
    'maps %s without premature success',
    async (state) => {
      const { app, execute } = setup();
      execute.mockResolvedValue({ state, runId: 'durable-run' });
      const response = await request(app)
        .post('/api/monitor/trigger')
        .set('Authorization', 'Bearer ' + secret)
        .expect(['completed', 'duplicate'].includes(state) ? 200 : state === 'busy' ? 409 : 503);
      if (response.status === 200)
        expect(response.body.data).toEqual({ outcome: state, runId: 'durable-run' });
    },
  );
  it('rejects caller slot overrides and masks unexpected execution failure', async () => {
    const { app, execute } = setup();
    await request(app)
      .post('/api/monitor/trigger?slot=old')
      .set('Authorization', 'Bearer ' + secret)
      .expect(400);
    await request(app)
      .post('/api/monitor/trigger')
      .set('Authorization', 'Bearer ' + secret)
      .send({ slot: 'old' })
      .expect(400);
    expect(execute).not.toHaveBeenCalled();
    execute.mockRejectedValue(new Error('PRIVATE'));
    const response = await request(app)
      .post('/api/monitor/trigger')
      .set('Authorization', 'Bearer ' + secret)
      .expect(503);
    expect(JSON.stringify(response.body)).not.toContain('PRIVATE');
  });
});
