import { afterEach, expect, it, vi } from 'vitest';
import { startIncidentWorker } from './enrichment.js';
afterEach(() => vi.useRealTimers());
it('does not overlap enrichment and stops its timer after settling work', async () => {
  vi.useFakeTimers();
  let finish!: () => void;
  const task = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    ),
    error = vi.fn();
  const worker = startIncidentWorker(task, error);
  expect(task).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(120_000);
  expect(task).toHaveBeenCalledTimes(1);
  finish();
  await worker.stop();
  await vi.advanceTimersByTimeAsync(120_000);
  expect(task).toHaveBeenCalledTimes(1);
  expect(error).not.toHaveBeenCalled();
});
it('reports failures safely and allows a later tick', async () => {
  vi.useFakeTimers();
  const task = vi.fn().mockRejectedValue(Error('private')),
    error = vi.fn();
  const worker = startIncidentWorker(task, error);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(error).toHaveBeenCalledTimes(2);
  await worker.stop();
});
