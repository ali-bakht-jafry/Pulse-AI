import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AssistantPanel from './AssistantPanel';
import { askAssistant, getUsage } from './insights-api';

vi.mock('./insights-api', () => ({
  askAssistant: vi.fn(),
  getUsage: vi.fn(),
}));
const facts = {
  operation: 'statistics',
  range: { from: '2026-12-10T00:00:00.000Z', to: '2026-12-11T00:00:00.000Z', timezone: 'UTC' },
  total: 1,
  values: { total: 1 },
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getUsage).mockResolvedValue({
    used: 0,
    remaining: 20,
    limit: 20,
    windowMinutes: 60,
    asOf: '2026-12-11T00:00:00.000Z',
    oldestExpiresAt: null,
    inputTokens: null,
    outputTokens: null,
    unknownUsageCalls: 0,
    equivalentUsd: null,
    averageDurationMs: null,
    model: 'openai/gpt-oss-120b',
    providerConfigured: false,
    costBasis: 'Equivalent estimate',
    ratesAsOf: '2026-12-11',
    cache: { hits: 0, misses: 0, entries: 0, ttlSeconds: 60, scope: 'since process startup' },
  });
});
function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <QueryClientProvider client={client}>
      <AssistantPanel />
    </QueryClientProvider>,
  );
}
describe('assistant screen', () => {
  it('shows deterministic fallback and replaces provisional streamed text', async () => {
    vi.mocked(askAssistant).mockImplementation(async (_q, _tz, _signal, delta) => {
      delta('Unverified partial');
      return {
        answer: 'Measured 1 request',
        mode: 'fallback',
        reason: 'quota',
        facts,
        callIds: [],
      };
    });
    show();
    const user = userEvent.setup();
    expect(screen.getByRole('button', { name: 'Ask assistant' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'How is the API performing today?' }));
    await user.click(screen.getByRole('button', { name: 'Ask assistant' }));
    expect(await screen.findByText('Measured 1 request')).toBeInTheDocument();
    expect(screen.queryByText('Unverified partial')).not.toBeInTheDocument();
    expect(screen.getByText('Measured facts · fallback')).toBeInTheDocument();
    await user.click(screen.getByText('View measured source data'));
    expect(screen.getByText(/"total": 1/)).toBeInTheDocument();
  });
  it('keeps typed question available when a request fails', async () => {
    vi.mocked(askAssistant).mockRejectedValue(new Error('The answer was interrupted.'));
    show();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('What would you like to understand?'), 'Status today');
    await user.click(screen.getByRole('button', { name: 'Ask assistant' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('interrupted');
    expect(screen.getByLabelText('What would you like to understand?')).toHaveValue('Status today');
  });
  it('lets a reader cancel and never labels partial output as complete', async () => {
    vi.mocked(askAssistant).mockImplementation(
      (_q, _tz, signal, delta) =>
        new Promise((_resolve, reject) => {
          delta('Partial explanation');
          signal.addEventListener('abort', () => reject(new Error('Cancelled')));
        }),
    );
    show();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('What would you like to understand?'), 'Status');
    await user.click(screen.getByRole('button', { name: 'Ask assistant' }));
    await user.click(await screen.findByRole('button', { name: 'Stop answer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Partial text is not a final answer',
    );
    expect(screen.getByText('Partial explanation · not final')).toBeInTheDocument();
  });
});
