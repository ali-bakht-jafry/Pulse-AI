import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

export function createDatabase(connectionString: string) {
  const adapter = new PrismaPg({
    connectionString,
    max: 3,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 10_000,
    query_timeout: 10_000,
    statement_timeout: 10_000,
  });
  return new PrismaClient({ adapter });
}

export type Database = ReturnType<typeof createDatabase>;

export async function verifyDatabase(database: Database) {
  await database.$queryRaw`SELECT 1`;
}
