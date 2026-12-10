import { describe, expect, it } from 'vitest';
import { parseEnvironment } from './env.js';

describe('environment boundaries', () => {
  it('starts the development shell without credentials and does not invent connections', () => {
    const env = parseEnvironment({ DATABASE_URL: '', GROQ_API_KEY: '', SCHEDULER_SECRET: '' });
    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(3000);
    expect(env.DATABASE_URL).toBeUndefined();
    expect(env.GROQ_API_KEY).toBeUndefined();
    expect(env.LLM_MAX_CALLS_PER_HOUR).toBe(20);
  });

  it.each([
    { PORT: '0' },
    { PORT: '70000' },
    { PORT: 'abc' },
    { LLM_MAX_CALLS_PER_HOUR: '21' },
    { LLM_MAX_CALLS_PER_HOUR: '0' },
    { MONITOR_INTERVAL_MINUTES: '1' },
    { MONITOR_TARGET_URL: 'https://unapproved.example/anything' },
    { SCHEDULER_MODE: 'both' },
    { NODE_ENV: 'production' },
    { DATABASE_URL: 'https://example.com/database' },
    { DATABASE_URL: 'postgresql://user:private@branch.neon.tech/dev' },
    { TEST_DATABASE_URL: 'postgresql://user:private@remote.example/pulseai_test' },
    { TEST_DATABASE_URL: 'postgresql://user:private@localhost:5432/production' },
    { SCHEDULER_MODE: 'external', SCHEDULER_SECRET: 'short' },
  ])('rejects unsafe configuration case %#', (values) => {
    expect(() => parseEnvironment(values)).toThrow('Invalid environment configuration:');
  });

  it('accepts external mode only with a dedicated long secret', () => {
    const env = parseEnvironment({ SCHEDULER_MODE: 'external', SCHEDULER_SECRET: 'x'.repeat(32) });
    expect(env.SCHEDULER_MODE).toBe('external');
  });

  it('permits a TLS Neon development connection and isolated local test database', () => {
    const env = parseEnvironment({
      DATABASE_URL: 'postgresql://user:placeholder@branch.neon.tech/dev?sslmode=require',
      TEST_DATABASE_URL: 'postgresql://user:placeholder@localhost:55432/pulseai_test',
    });
    expect(env.DATABASE_URL).toBeDefined();
  });

  it('rejects a test connection to the development database even with different credentials', () => {
    expect(() =>
      parseEnvironment({
        DATABASE_URL: 'postgresql://dev:placeholder@localhost:5432/pulseai_test',
        TEST_DATABASE_URL: 'postgresql://test:placeholder@localhost/pulseai_test',
      }),
    ).toThrow('TEST_DATABASE_URL');
  });

  it('never exposes raw secret input in configuration errors, including malformed test URLs', () => {
    const secret = 'PRIVATE-SENTINEL-NOT-A-REAL-KEY';
    for (const values of [
      { DATABASE_URL: `not-a-url-${secret}` },
      { TEST_DATABASE_URL: `not-a-url-${secret}` },
      {
        DATABASE_URL: `not-a-url-${secret}`,
        TEST_DATABASE_URL: 'postgresql://x:y@localhost/x_test',
      },
    ]) {
      try {
        parseEnvironment(values);
        expect.fail('Expected invalid configuration');
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).not.toContain(secret);
        expect((error as Error).message).toContain('Invalid environment configuration');
      }
    }
  });
});
