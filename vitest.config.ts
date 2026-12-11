import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['apps/api/vitest.config.ts', 'apps/web/vitest.config.ts'],
    coverage: {
      provider: 'v8',
      reportsDirectory: 'coverage/unit',
      reporter: ['text', 'html', 'lcov'],
      thresholds: {
        'apps/api/src/modules/monitoring/{http,payload,service,scheduler}.ts': {
          statements: 90,
          lines: 90,
          functions: 90,
          branches: 85,
        },
      },
      include: ['apps/api/src/**/*.ts', 'apps/web/src/**/*.{ts,tsx}'],
      exclude: [
        '**/*.test.{ts,tsx}',
        '**/test/**',
        '**/generated/**',
        '**/main.{ts,tsx}',
        '**/monitoring/once.ts',
        '**/vite-env.d.ts',
      ],
    },
  },
});
