import { describe, expect, it, vi } from 'vitest';
import { createMonitoringService } from './service.js';
import type { MonitoringRepository, Observation } from './types.js';

function setup() {
  const claim = { id: 'run', leaseToken: 'fence' };
  const repository: MonitoringRepository = {
    claim: vi.fn(async () => ({ state: 'claimed' as const, claim })),
    complete: vi.fn(async () => 'record'),
  };
  const collect = vi.fn(async () => ({ statusCode: 200 }) as Observation);
  const publish = vi.fn(async () => {});
  return {
    repository,
    collect,
    publish,
    execute: createMonitoringService(repository, collect, publish),
  };
}
describe('durable monitoring orchestration', () => {
  it('returns existing durable run metadata for duplicate requests', async () => {
    const { execute, repository, collect } = setup();
    vi.mocked(repository.claim).mockResolvedValue({ state: 'duplicate', runId: 'existing-run' });
    expect(await execute()).toEqual({ state: 'duplicate', runId: 'existing-run' });
    expect(collect).not.toHaveBeenCalled();
  });
  it('collects and commits before notifying, with a fresh payload', async () => {
    const { execute, repository, collect, publish } = setup();
    expect(await execute()).toEqual({
      state: 'completed',
      recordId: 'record',
      runId: 'run',
      notification: 'delivered',
    });
    expect(collect.mock.calls[0]?.length).toBe(1);
    expect(vi.mocked(repository.claim).mock.invocationCallOrder[0]).toBeLessThan(
      collect.mock.invocationCallOrder[0]!,
    );
    expect(vi.mocked(repository.complete).mock.invocationCallOrder[0]).toBeLessThan(
      publish.mock.invocationCallOrder[0]!,
    );
    expect(publish).toHaveBeenCalledWith('record');
  });
  it.each(['busy', 'duplicate', 'uncertain'] as const)(
    'does no HTTP or publish for %s',
    async (state) => {
      const { execute, repository, collect, publish } = setup();
      vi.mocked(repository.claim).mockResolvedValue({ state });
      expect(await execute()).toEqual({ state });
      expect(collect).not.toHaveBeenCalled();
      expect(repository.complete).not.toHaveBeenCalled();
      expect(publish).not.toHaveBeenCalled();
    },
  );
  it.each(['claim', 'collect', 'complete'])('fails closed on %s failure', async (stage) => {
    const { execute, repository, collect, publish } = setup();
    vi.mocked(
      stage === 'collect' ? collect : repository[stage as 'claim' | 'complete'],
    ).mockRejectedValue(new Error('private database password'));
    expect(await execute()).toEqual({ state: 'unavailable' });
    expect(publish).not.toHaveBeenCalled();
    if (stage === 'claim') expect(collect).not.toHaveBeenCalled();
  });
  it('does not notify after stale fencing', async () => {
    const { execute, repository, publish } = setup();
    vi.mocked(repository.complete).mockResolvedValue(null);
    expect(await execute()).toEqual({ state: 'stale' });
    expect(publish).not.toHaveBeenCalled();
  });
  it('keeps the committed outcome when notification fails', async () => {
    const { execute, repository, collect, publish } = setup();
    publish.mockRejectedValue(new Error('offline'));
    expect(await execute()).toEqual({
      state: 'completed',
      recordId: 'record',
      runId: 'run',
      notification: 'failed',
    });
    expect(collect).toHaveBeenCalledTimes(1);
    expect(repository.complete).toHaveBeenCalledTimes(1);
  });
  it('accurately reports an unconfigured realtime boundary', async () => {
    const { repository, collect } = setup();
    expect(await createMonitoringService(repository, collect)()).toMatchObject({
      state: 'completed',
      notification: 'unconfigured',
    });
  });
});
