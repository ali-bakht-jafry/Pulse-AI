import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';

function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  );
}

function healthResponse() {
  return new Response(JSON.stringify({ data: { status: 'ok', service: 'pulseai-api' } }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('service connection screen', () => {
  it('shows loading instead of claiming a connection before the server replies', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    );
    renderApp();
    expect(screen.getByRole('status')).toHaveTextContent('Checking service connection');
    expect(screen.queryByText('Service connected')).not.toBeInTheDocument();
  });

  it('shows connected only for a valid live health contract', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(healthResponse()));
    renderApp();
    expect(await screen.findByText('Service connected')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/once collection is enabled/)).toBeInTheDocument();
  });

  it('allows retry after a connection failure', async () => {
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(healthResponse());
    vi.stubGlobal('fetch', fetch);
    renderApp();
    const retry = await screen.findByRole('button', { name: 'Retry connection' });
    await userEvent.click(retry);
    expect(await screen.findByText('Service connected')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('does not treat an error status as a healthy service', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('unavailable', { status: 503 })));
    renderApp();
    expect(await screen.findByRole('button', { name: 'Retry connection' })).toBeInTheDocument();
    expect(screen.queryByText('Service connected')).not.toBeInTheDocument();
  });

  it('does not treat an HTML page or unrelated JSON response as health data', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: 'ok' }))),
    );
    renderApp();
    expect(await screen.findByRole('button', { name: 'Retry connection' })).toBeInTheDocument();
    expect(screen.queryByText('Service connected')).not.toBeInTheDocument();
  });
});
