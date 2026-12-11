import { createServer } from 'node:http';
import { once } from 'node:events';
import { io as connect } from 'socket.io-client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '../../lib/database.js';
import { isolatedDatabase } from '../../test/database.js';
import { clearTestData, recordFixture, runFixture } from '../../test/fixtures.js';
import { createRealtime } from './server.js';

let db: Database;
function received(client: ReturnType<typeof connect>, event: string) {
  return new Promise<unknown[]>((resolve) =>
    client.once(event, (...args: unknown[]) => resolve(args)),
  );
}
beforeAll(async () => {
  db = await isolatedDatabase();
});
beforeEach(async () => {
  await clearTestData(db);
});
afterAll(async () => {
  if (db) {
    await clearTestData(db);
    await db.$disconnect();
  }
});
describe('push-only realtime transport', () => {
  it('emits committed identifiers without response bodies and disconnects attempted socket writes', async () => {
    const server = createServer();
    const realtime = createRealtime(server, db);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing address');
    const client = connect('http://127.0.0.1:' + address.port, {
      transports: ['websocket'],
      reconnection: false,
    });
    try {
      await received(client, 'connect');
      const run = await db.monitoringRun.create({ data: runFixture() });
      const record = await db.monitoringRecord.create({ data: recordFixture(run.id) });
      const notification = received(client, 'monitoring:created');
      await realtime.publish(record.id);
      expect((await notification)[0]).toEqual({
        id: record.id,
        requestedAt: record.requestedAt.toISOString(),
      });
      const disconnected = received(client, 'disconnect');
      client.emit('monitor:write', { payload: 'untrusted' });
      await disconnected;
      expect(await db.monitoringRecord.count()).toBe(1);
    } finally {
      client.disconnect();
      await realtime.close();
    }
  });
  it('rejects cross-origin browser handshakes', async () => {
    const server = createServer();
    const realtime = createRealtime(server, db);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing address');
    const client = connect('http://127.0.0.1:' + address.port, {
      transports: ['websocket'],
      reconnection: false,
      extraHeaders: { Origin: 'https://untrusted.example' },
    });
    try {
      const failed = await received(client, 'connect_error');
      expect(failed[0]).toBeInstanceOf(Error);
      expect(client.connected).toBe(false);
    } finally {
      client.disconnect();
      await realtime.close();
    }
  });
});
