import { requireTestDatabaseUrl } from '../config/test-database.js';
import { createDatabase } from '../lib/database.js';

export async function isolatedDatabase() {
  if (process.env.PULSEAI_DATABASE_MODE !== 'test')
    throw new Error('Explicit database test mode required');
  const database = createDatabase(requireTestDatabaseUrl(process.env.TEST_DATABASE_URL));
  const identity = await database.$queryRaw<
    { name: string; role: string }[]
  >`SELECT current_database() AS name, current_user AS role`;
  if (identity[0]?.name !== 'pulseai_test' || identity[0].role !== 'pulseai_test') {
    await database.$disconnect();
    throw new Error('Database identity guard refused test writes');
  }
  return database;
}
