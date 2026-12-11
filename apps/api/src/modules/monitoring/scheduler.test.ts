import { beforeEach, describe, expect, it, vi } from 'vitest';
import cron from 'node-cron';
import { startScheduler } from './scheduler.js';
import type { ExecutionResult } from './service.js';

vi.mock('node-cron', () => ({ default: { schedule: vi.fn() } }));
let tick: () => Promise<void> | undefined;
const stop = vi.fn();
const destroy = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(cron.schedule).mockImplementation((_expression, callback) => {
    tick = callback as typeof tick;
    return { stop, destroy } as unknown as ReturnType<typeof cron.schedule>;
  });
});
describe('exclusive scheduling and lifecycle', () => {
  it('runs at five-minute UTC boundaries without immediate execution', async () => {
    const execute = vi.fn(async (): Promise<ExecutionResult> => ({ state: 'completed' }));
    const report = vi.fn();
    const scheduler = startScheduler('internal', execute, report);
    expect(cron.schedule).toHaveBeenCalledWith('*/5 * * * *', expect.any(Function), {
      timezone: 'UTC',
      noOverlap: true,
      name: 'pulseai-monitor',
    });
    expect(execute).not.toHaveBeenCalled();
    await tick();
    expect(report).toHaveBeenCalledWith({ state: 'completed' });
    await scheduler.stop();
    expect(stop).toHaveBeenCalledOnce();
    expect(destroy).toHaveBeenCalledOnce();
    await tick();
    expect(execute).toHaveBeenCalledOnce();
  });
  it('creates no timer in external mode', async () => {
    const execute = vi.fn();
    await startScheduler('external', execute, vi.fn()).stop();
    expect(cron.schedule).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });
  it('prevents local overlap and awaits in-flight work before destruction', async () => {
    let resolve!: (result: ExecutionResult) => void;
    const execute = vi.fn(
      () =>
        new Promise<ExecutionResult>((done) => {
          resolve = done;
        }),
    );
    const scheduler = startScheduler('internal', execute, vi.fn());
    const first = tick();
    const second = tick();
    const stopping = scheduler.stop();
    await Promise.resolve();
    expect(destroy).not.toHaveBeenCalled();
    expect(execute).toHaveBeenCalledOnce();
    resolve({ state: 'completed' });
    await Promise.all([first, second, stopping]);
    expect(destroy).toHaveBeenCalledOnce();
  });
  it('reports unexpected execution failures without rejecting the cron callback', async () => {
    const report = vi.fn();
    const scheduler = startScheduler(
      'internal',
      vi.fn().mockRejectedValue(new Error('private')),
      report,
    );
    await tick();
    expect(report).toHaveBeenCalledWith({ state: 'unavailable' });
    await scheduler.stop();
  });
});
