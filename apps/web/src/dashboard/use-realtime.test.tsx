import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useRealtime } from './use-realtime';
import { fixtureRecord } from '../test/monitoring-fixtures';

const socket = vi.hoisted(() => ({
  on: vi.fn(),
  removeAllListeners: vi.fn(),
  disconnect: vi.fn(),
  io: { on: vi.fn(), removeAllListeners: vi.fn() },
}));
vi.mock('socket.io-client', () => ({ io: () => socket }));
let events: Record<string, (value?: unknown) => void>;
beforeEach(() => {
  events = {};
  socket.on.mockImplementation((event: string, callback: (value?: unknown) => void) => {
    events[event] = callback;
    return socket;
  });
  socket.io.on.mockImplementation((event: string, callback: () => void) => {
    events[event] = callback;
    return socket.io;
  });
});
describe('realtime cache recovery', () => {
  it('refetches authoritative history/statistics on every connection, flags new results without moving rows and cleans up', async () => {
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { result, unmount } = renderHook(() => useRealtime(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    expect(result.current.connection).toBe('connecting');
    act(() => events.connect?.());
    expect(result.current.connection).toBe('live');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['records'] });
    invalidate.mockClear();
    act(() => events['monitoring:created']?.({ id: 'bad' }));
    expect(invalidate).not.toHaveBeenCalled();
    act(() =>
      events['monitoring:created']?.({
        id: fixtureRecord.id,
        requestedAt: fixtureRecord.requestedAt,
      }),
    );
    await waitFor(() => expect(result.current.pending).toBe(true));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['statistics'] });
    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: ['records'] });
    act(() => result.current.clearPending());
    expect(result.current.pending).toBe(false);
    act(() => events.disconnect?.());
    expect(result.current.connection).toBe('reconnecting');
    act(() => events.connect_error?.());
    expect(result.current.connection).toBe('offline');
    act(() => events.reconnect_attempt?.());
    expect(result.current.connection).toBe('reconnecting');
    act(() => events.connect?.());
    expect(result.current.connection).toBe('live');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['records'] });
    unmount();
    expect(socket.disconnect).toHaveBeenCalled();
    expect(socket.removeAllListeners).toHaveBeenCalled();
  });
});
