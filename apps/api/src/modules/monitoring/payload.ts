import { randomInt, randomUUID } from 'node:crypto';
import type { Payload } from './types.js';

export function createPayload(): Payload {
  return {
    id: randomUUID(),
    timestamp: new Date().toISOString(),
    sample: randomInt(0, 1_000_000),
    tags: ['pulseai', ['health', 'latency', 'availability'][randomInt(0, 3)]!],
  };
}
