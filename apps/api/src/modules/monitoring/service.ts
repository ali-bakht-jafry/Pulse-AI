import { createPayload } from './payload.js';
import type { MonitoringRepository, Observation, Payload } from './types.js';

export type ExecutionResult = {
  state: 'completed' | 'busy' | 'duplicate' | 'uncertain' | 'unavailable' | 'stale';
  recordId?: string;
  runId?: string;
  notification?: 'unconfigured' | 'delivered' | 'failed';
};
export function createMonitoringService(
  repository: MonitoringRepository,
  collect: (payload: Payload) => Promise<Observation>,
  onCommitted?: (recordId: string) => Promise<void>,
) {
  return async (): Promise<ExecutionResult> => {
    let recordId: string | null;
    let runId: string;
    try {
      const result = await repository.claim();
      if (result.state !== 'claimed')
        return { state: result.state, ...(result.runId ? { runId: result.runId } : {}) };
      runId = result.claim.id;
      const observation = await collect(createPayload());
      recordId = await repository.complete(result.claim, observation);
    } catch {
      // A failed/unknown commit is never replayed; the durable lease handles recovery.
      return { state: 'unavailable' };
    }
    if (!recordId) return { state: 'stale' };
    if (!onCommitted) return { state: 'completed', recordId, runId, notification: 'unconfigured' };
    try {
      await onCommitted(recordId);
      return { state: 'completed', recordId, runId, notification: 'delivered' };
    } catch {
      return { state: 'completed', recordId, runId, notification: 'failed' };
    }
  };
}
