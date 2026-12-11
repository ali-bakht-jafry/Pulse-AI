import cron from 'node-cron';
import type { ExecutionResult } from './service.js';

export function startScheduler(
  mode: 'internal' | 'external',
  execute: () => Promise<ExecutionResult>,
  report: (result: ExecutionResult) => void,
) {
  let stopping = false;
  let inflight: Promise<void> | undefined;
  const task =
    mode === 'internal'
      ? cron.schedule(
          '*/5 * * * *',
          () => {
            if (stopping || inflight) return inflight;
            inflight = execute()
              .then(report)
              .catch(() => report({ state: 'unavailable' }))
              .finally(() => {
                inflight = undefined;
              });
            return inflight;
          },
          { timezone: 'UTC', noOverlap: true, name: 'pulseai-monitor' },
        )
      : undefined;
  return {
    async stop() {
      stopping = true;
      await task?.stop();
      await inflight;
      await task?.destroy();
    },
  };
}
