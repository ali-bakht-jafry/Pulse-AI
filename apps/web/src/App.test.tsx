import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { fixtureDetail, fixtureRecords, fixtureStatistics } from './test/monitoring-fixtures';

vi.mock('./dashboard/use-realtime', () => ({
  useRealtime: () => ({ connection: 'live', pending: false, clearPending: vi.fn() }),
}));
vi.mock('./dashboard/LatencyChart', () => ({ default: () => <div aria-label="Latency chart" /> }));
function json(value: unknown) {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}
function installFetch() {
  const fetch = vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path.startsWith('/api/statistics')) return json(fixtureStatistics);
    if (path.startsWith('/api/records/')) return json({ data: fixtureDetail });
    return json(fixtureRecords);
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}
function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  );
  return client;
}
beforeEach(() => {
  window.location.hash = '';
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});
describe('monitoring dashboard user flows', () => {
  it('shows loading without fabricated metrics', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    );
    renderApp();
    expect(screen.getByRole('heading', { name: /^Monitoring overview/ })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Loading request history' })).toBeInTheDocument();
    expect(document.querySelector('.metric-number')).toBeNull();
  });
  it('renders actual API metrics, outcomes and persisted request rows', async () => {
    installFetch();
    renderApp();
    expect(await screen.findByText('91.7%')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Inspect request at/ })).toBeInTheDocument();
    expect(screen.getByText('Live updates', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('Showing 1–10 of 12 requests')).toBeInTheDocument();
  });
  it('changes outcome, time range, sort and page through bounded API queries', async () => {
    const fetch = installFetch();
    renderApp();
    const user = userEvent.setup();
    await screen.findByRole('button', { name: /Inspect request at/ });
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    await waitFor(() =>
      expect(fetch.mock.calls.some(([url]) => String(url).includes('page=2'))).toBe(true),
    );
    await user.selectOptions(screen.getByLabelText('Filter by outcome'), 'false');
    await waitFor(() =>
      expect(
        fetch.mock.calls.some(
          ([url]) => String(url).includes('success=false') && String(url).includes('page=1'),
        ),
      ).toBe(true),
    );
    await user.click(screen.getByRole('button', { name: 'Latency' }));
    await waitFor(() =>
      expect(fetch.mock.calls.some(([url]) => String(url).includes('sortBy=latencyMs'))).toBe(true),
    );
    await user.selectOptions(screen.getByLabelText('Time range'), '7d');
    await waitFor(() =>
      expect(
        fetch.mock.calls.filter(([url]) => String(url).includes('/api/statistics')).length,
      ).toBeGreaterThan(1),
    );
  });
  it('opens the inspector, switches bodies, escapes untrusted text and restores focus on close', async () => {
    installFetch();
    renderApp();
    const user = userEvent.setup();
    const inspect = await screen.findByRole('button', { name: /Inspect request at/ });
    await user.click(inspect);
    const dialog = await screen.findByRole('dialog', { name: 'A closer look.' });
    expect(await within(dialog).findByText(/untrusted/)).toHaveTextContent(
      '<script>untrusted</script>',
    );
    expect(dialog.querySelector('script')).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Request' }));
    expect(within(dialog).getByLabelText('Request JSON')).toHaveTextContent('isolatedFixture');
    await user.click(within(dialog).getByRole('button', { name: 'Close record details' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(inspect).toHaveFocus();
  });
  it('offers a textual alternative to the chart', async () => {
    installFetch();
    renderApp();
    await screen.findByText('91.7%');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'View chart data' }));
    expect(screen.getByRole('table', { name: /Latency by UTC time bucket/ })).toBeInTheDocument();
  });
  it('shows honest no-data state with nullable latency/rate', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes('/statistics')
          ? json({
              ...fixtureStatistics,
              data: {
                ...fixtureStatistics.data,
                total: 0,
                successful: 0,
                failed: 0,
                responses: 0,
                averageLatencyMs: null,
                maximumLatencyMs: null,
                successRate: null,
                lastRequestedAt: null,
                trend: [],
              },
            })
          : json({
              ...fixtureRecords,
              data: [],
              meta: { ...fixtureRecords.meta, total: 0, totalPages: 0 },
            }),
      ),
    );
    renderApp();
    expect(
      await screen.findByRole('heading', { name: 'No requests in this view' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'No response timings yet' })).toBeInTheDocument();
    expect(document.querySelectorAll('.metric-number')[1]).toHaveTextContent('—');
    expect(document.querySelectorAll('.metric-number')[2]).toHaveTextContent('—');
  });
  it('preserves controls and allows retry after a service failure', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('unavailable', { status: 503 }));
    vi.stubGlobal('fetch', fetch);
    renderApp();
    expect(await screen.findByRole('button', { name: 'Retry history' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry overview' })).toBeInTheDocument();
    fetch.mockImplementation(async (input: RequestInfo | URL) =>
      String(input).includes('/statistics') ? json(fixtureStatistics) : json(fixtureRecords),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Retry history' }));
    expect(await screen.findByRole('button', { name: /Inspect request at/ })).toBeInTheDocument();
  });
});
