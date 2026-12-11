import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { defineConfig } from 'prisma/config';
import { requireTestDatabaseUrl } from './src/config/test-database.js';

// Generation needs no secrets or database. Operational migration jobs receive runtime env_file.
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });
const url =
  process.env.PULSEAI_DATABASE_MODE === 'test'
    ? requireTestDatabaseUrl(process.env.TEST_DATABASE_URL)
    : process.env.DIRECT_URL;

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  ...(url ? { datasource: { url } } : {}),
});
