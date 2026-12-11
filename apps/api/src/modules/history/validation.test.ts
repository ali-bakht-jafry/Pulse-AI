import { describe, expect, it } from 'vitest';
import { parseList, parseStatistics } from './validation.js';

const now = new Date('2026-12-11T12:00:00Z');
describe('bounded history query validation', () => {
  it('defaults to a twenty-row day in UTC', () => {
    expect(parseList({}, now)).toMatchObject({
      page: 1,
      pageSize: 20,
      from: new Date('2026-12-10T12:00:00Z'),
      to: now,
      sortBy: 'requestedAt',
      sortOrder: 'desc',
    });
    expect(parseStatistics({}, now).bucketMinutes).toBe(15);
  });
  it('parses false explicitly and accepts zoned dates', () => {
    expect(parseList({ success: 'false', from: '2026-12-11T12:00:00+05:00' }, now).success).toBe(
      false,
    );
  });
  it.each([
    { page: '0' },
    { pageSize: '101' },
    { sortBy: 'password' },
    { sortOrder: 'invalid' },
    { from: 'yesterday' },
    { from: '2026-12-11' },
    { success: '1' },
    { page: ['1', '2'] },
    { arbitrary: 'value' },
    { from: '2026-12-12T00:00:00Z' },
    { from: '2026-01-01T00:00:00Z' },
  ])('rejects unsafe or unsupported filters %j', (query) => {
    expect(() => parseList(query, now)).toThrow();
  });
  it('caps trend buckets and widens automatically for long ranges', () => {
    const query = { from: '2026-11-11T12:00:00Z', to: now.toISOString() };
    expect(parseStatistics(query, now).bucketMinutes).toBe(360);
    expect(() => parseStatistics({ ...query, bucketMinutes: '5' }, now)).toThrow();
    expect(() => parseStatistics({ bucketMinutes: '7' }, now)).toThrow();
  });
});
