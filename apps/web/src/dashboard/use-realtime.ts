import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { z } from 'zod';

const eventSchema = z.object({ id: z.uuid(), requestedAt: z.iso.datetime() });
export function useRealtime() {
  const client = useQueryClient();
  const [connection, setConnection] = useState<'connecting' | 'live' | 'reconnecting' | 'offline'>(
    'connecting',
  );
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const socket = io({ reconnectionDelayMax: 5000, timeout: 10000 });
    socket.on('connect', () => {
      setConnection('live');
      void client.invalidateQueries({ queryKey: ['statistics'] });
      void client.invalidateQueries({ queryKey: ['records'] });
      void client.invalidateQueries({ queryKey: ['incidents'] });
      void client.invalidateQueries({ queryKey: ['payloads'] });
      void client.invalidateQueries({ queryKey: ['ai-usage'] });
    });
    socket.on('disconnect', () => setConnection('reconnecting'));
    socket.on('connect_error', () => setConnection('offline'));
    socket.io.on('reconnect_attempt', () => setConnection('reconnecting'));
    socket.on('monitoring:created', (event: unknown) => {
      if (!eventSchema.safeParse(event).success) return;
      void client.invalidateQueries({ queryKey: ['statistics'] });
      // Let a person reading or inspecting the table choose when its rows move.
      void client.invalidateQueries({ queryKey: ['payloads'] });
      setPending(true);
    });
    const incidentUpdated = (event: unknown) => {
      if (!z.object({ id: z.uuid() }).safeParse(event).success) return;
      void client.invalidateQueries({ queryKey: ['incidents'] });
      void client.invalidateQueries({ queryKey: ['ai-usage'] });
    };
    socket.on('incident:created', incidentUpdated);
    socket.on('incident:updated', incidentUpdated);
    return () => {
      socket.removeAllListeners();
      socket.io.removeAllListeners();
      socket.disconnect();
    };
  }, [client]);
  return { connection, pending, clearPending: () => setPending(false) };
}
