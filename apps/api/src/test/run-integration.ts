import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { requireTestDatabaseUrl } from '../config/test-database.js';

requireTestDatabaseUrl(process.env.TEST_DATABASE_URL);
if (process.env.PULSEAI_DATABASE_MODE !== 'test')
  throw new Error('Explicit database test mode required');
if (process.env.DATABASE_URL || process.env.DIRECT_URL)
  throw new Error('Neon credentials must not enter integration runner');

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const api = fileURLToPath(new URL('../../', import.meta.url));
const env = { ...process.env, NODE_ENV: 'test' };
for (const [program, args, cwd] of [
  ['prisma/build/index.js', ['migrate', 'deploy', '--config', 'prisma.config.ts'], api],
  [
    'vitest/vitest.mjs',
    ['run', '--coverage', '--config', 'apps/api/vitest.integration.config.ts'],
    root,
  ],
] as const) {
  const result = spawnSync(process.execPath, [root + 'node_modules/' + program, ...args], {
    cwd,
    env,
    encoding: 'utf8',
  });
  // This runner is isolated, but still never echo connection URIs from provider/CLI errors.
  const output = ((result.stdout ?? '') + (result.stderr ?? '')).replace(
    /postgres(?:ql)?:\/\/[^\s'"`]+/g,
    '[DATABASE REDACTED]',
  );
  process.stdout.write(output);
  if (result.status !== 0) process.exit(result.status ?? 1);
}
