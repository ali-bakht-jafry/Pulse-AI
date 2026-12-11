import { describe, expect, it } from 'vitest';
import { deterministicIntent, resolveIntent, startOfZonedDate, questionSchema } from './intent.js';
import { numbersGrounded } from './facts.js';

describe('safe deterministic intent resolution', () => {
  it('uses user timezone for today and Monday-based weeks', () => {
    const now = new Date('2026-12-11T12:00:00Z');
    expect(
      resolveIntent(
        deterministicIntent('today', 'Asia/Karachi'),
        'Asia/Karachi',
        now,
      ).from.toISOString(),
    ).toBe('2026-12-10T19:00:00.000Z');
    expect(
      resolveIntent(
        deterministicIntent('this week', 'Asia/Karachi'),
        'Asia/Karachi',
        now,
      ).from.toISOString(),
    ).toBe('2026-12-06T19:00:00.000Z');
  });
  it('resolves DST calendar boundaries instead of assuming 24-hour days', () => {
    const start = startOfZonedDate('2026-03-08', 'America/New_York');
    const end = startOfZonedDate('2026-03-09', 'America/New_York');
    expect(start.toISOString()).toBe('2026-03-08T05:00:00.000Z');
    expect(end.getTime() - start.getTime()).toBe(23 * 3_600_000);
  });
  it.each([
    { operation: 'DROP TABLE' },
    { limit: 101 },
    { sql: 'SELECT secret' },
    { from: '2026-01-01T00:00:00Z', to: '2026-03-01T00:00:00Z', relativePeriod: null },
    { from: '2026-12-01T00:00:00Z' },
    { timezone: 'other' },
  ])('rejects unsafe/unbounded/mixed intent %j', (change) => {
    expect(() =>
      resolveIntent({ ...deterministicIntent('status', 'UTC'), ...change }, 'UTC'),
    ).toThrow();
  });
  it('validates question length, unknown fields and IANA timezone', () => {
    expect(questionSchema.safeParse({ question: 'status', timezone: 'No/SuchZone' }).success).toBe(
      false,
    );
    expect(questionSchema.safeParse({ question: 'x'.repeat(2001) }).success).toBe(false);
    expect(questionSchema.safeParse({ question: 'status', sql: 'anything' }).success).toBe(false);
  });
  it('rejects invented numeric claims while permitting measured rounding', () => {
    expect(
      numbersGrounded('Latency 123.46 ms for 1,000 checks', { latency: 123.456, count: 1000 }),
    ).toBe(true);
    expect(numbersGrounded('There were 9999 errors', { failed: 0 })).toBe(false);
  });
});
