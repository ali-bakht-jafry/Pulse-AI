import { describe, expect, it } from 'vitest';
import { classifyLatency } from './detector.js';
describe('deterministic latency boundaries', () => {
  it('requires a usable twelve-sample response baseline', () => {
    for (const [observed, status, samples, mean] of [
      [500, null, 12, 100],
      [500, 200, 11, 100],
      [500, 200, 12, 0],
      [500, 200, 12, null],
      [500, 200, 12, Infinity],
      [NaN, 200, 12, 100],
    ] as const)
      expect(classifyLatency(observed, status, samples, mean)).toBeNull();
  });
  it('is strict at twice baseline and critical at four times', () => {
    expect(classifyLatency(200, 200, 12, 100)).toBeNull();
    expect(classifyLatency(200.01, 200, 12, 100)).toBe('warning');
    expect(classifyLatency(399.99, 500, 12, 100)).toBe('warning');
    expect(classifyLatency(400, 200, 12, 100)).toBe('critical');
  });
});
