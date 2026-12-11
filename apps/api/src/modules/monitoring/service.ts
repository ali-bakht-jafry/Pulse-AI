import { createPayload } from './payload.js';
import type { MonitoringRepository, Observation, Payload } from './types.js';

export type ExecutionResult = {
  state: 'completed' | 'busy' | 'duplicate' | 'uncertain' | 'unavailable' | 'stale';
  recordId?: string;
  notification?: 'unconfigured' | 'delivered' | 'failed';
};
export function createMonitoringService(
  repository: MonitoringRepository,
  collect: (payload: Payload) => Promise<Observation>,
  onCommitted?: (recordId: string) => Promise<void>,
) {
  return async (): Promise<ExecutionResult> => {
    let recordId: string | null;
    try {
      const result = await repository.claim();
      if (result.state !== 'claimed') return { state: result.state };
      const observation = await collect(createPayload());
      recordId = await repository.complete(result.claim, observation);
    } catch {
      // A failed/unknown commit is never replayed; the durable lease handles recovery.
      return { state: 'unavailable' };
    }
    if (!recordId) return { state: 'stale' };
    if (!onCommitted) return { state: 'completed', recordId, notification: 'unconfigured' };
    try {
      await onCommitted(recordId);
      return { state: 'completed', recordId, notification: 'delivered' };
    } catch {
      return { state: 'completed', recordId, notification: 'failed' };
    }
  };
}
