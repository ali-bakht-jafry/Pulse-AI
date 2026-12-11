import { describe, expect, it, vi } from 'vitest';
import { getRecord, getRecords, getStatistics, rangeQuery } from './api';
import { fixtureRecords } from '../test/monitoring-fixtures';

describe('bounded dashboard data access', () => {
  it('uses rolling explicit UTC ranges and validated query contracts', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(fixtureRecords)));
    vi.stubGlobal('fetch', fetch);
    await getRecords(
      '24h',
      { page: 2, sortBy: 'latencyMs', sortOrder: 'asc', outcome: 'false' },
      new AbortController().signal,
    );
    expect(fetch.mock.calls[0]?.[0]).toContain('success=false');
    expect(fetch.mock.calls[0]?.[0]).toContain('page=2');
    const query = rangeQuery('30d');
    expect(Date.parse(query.get('to')!) - Date.parse(query.get('from')!)).toBe(30 * 86_400_000);
  });
  it('rejects malformed successful responses instead of inventing values', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>not API data</html>')));
    await expect(getStatistics('24h', new AbortController().signal)).rejects.toThrow(
      'unexpected response',
    );
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}')));
    await expect(getStatistics('24h', new AbortController().signal)).rejects.toThrow(
      'unexpected response',
    );
  });
  it('reports missing details without echoing server bodies', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('PRIVATE DRIVER DATA', { status: 404 })),
    );
    await expect(getRecord('missing', new AbortController().signal)).rejects.toThrow(
      'This record could not be found.',
    );
  });
});
