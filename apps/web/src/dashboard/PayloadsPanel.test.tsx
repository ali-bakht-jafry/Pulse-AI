import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import PayloadsPanel from './PayloadsPanel';
vi.mock('./UsagePanel', () => ({ UsagePanel: () => null }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const facts = {
  range: { from: '2026-12-10T00:00:00Z', to: '2026-12-11T00:00:00Z' },
  totalMatched: 101,
  sampled: 100,
  sampleLimit: 100,
  categories: { 'json-object': 100 },
  commonFields: [{ name: 'json', count: 100 }],
  echoMatches: 100,
  echoMismatches: 0,
  echoUnknown: 0,
  truncated: 0,
  analysisLimited: 0,
  knownBytes: 100,
  unknownBytes: 0,
  averageKnownBytes: 500,
};
function show() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PayloadsPanel />
    </QueryClientProvider>,
  );
}
it('shows measured sample limits and requests a summary only after explicit action', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ data: facts })))
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            summary: 'Latest 100 of 101 responses analyzed.',
            mode: 'fallback',
            reason: 'unconfigured',
            facts,
          },
        }),
      ),
    );
  vi.stubGlobal('fetch', fetch);
  show();
  await screen.findByText(/matching responses/);
  expect(fetch).toHaveBeenCalledTimes(1);
  await userEvent.click(screen.getByRole('button', { name: 'Summarize patterns' }));
  expect(await screen.findByText('Latest 100 of 101 responses analyzed.')).toBeInTheDocument();
  expect(screen.getByText('Measured patterns · fallback')).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledTimes(2);
});
it('retains measured patterns when summary generation fails', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: facts })))
      .mockResolvedValueOnce(new Response('{}', { status: 503 })),
  );
  show();
  await screen.findByText(/matching responses/);
  await userEvent.click(screen.getByRole('button', { name: 'Summarize patterns' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('measured patterns remain available');
  expect(screen.getByText('Common top-level fields')).toBeInTheDocument();
});
