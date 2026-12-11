import { Server } from 'socket.io';
import type { Server as HttpServer } from 'node:http';
import type { Database } from '../../lib/database.js';

export function createRealtime(server: HttpServer, database?: Database) {
  const io = new Server(server, {
    serveClient: false,
    maxHttpBufferSize: 1024,
    // Browser requests must be same-origin. Native clients may omit Origin.
    allowRequest: (request, accept) => {
      let allowed = !request.headers.origin;
      try {
        if (request.headers.origin)
          allowed = new URL(request.headers.origin).host === request.headers.host;
      } catch {
        allowed = false;
      }
      accept(null, allowed);
    },
  });
  // Push-only protocol: no application event handlers accept client writes.
  io.on('connection', (socket) => {
    socket.onAny(() => socket.disconnect(true));
  });
  return {
    io,
    async publish(recordId: string) {
      if (!database) throw new Error('Database unavailable');
      const record = await database.monitoringRecord.findUniqueOrThrow({
        where: { id: recordId },
        select: { id: true, requestedAt: true },
      });
      io.emit('monitoring:created', {
        id: record.id,
        requestedAt: record.requestedAt.toISOString(),
      });
    },
    close: () => new Promise<void>((resolve) => io.close(() => resolve())),
  };
}
