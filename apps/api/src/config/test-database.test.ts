import { describe, expect, it } from 'vitest';
import { requireTestDatabaseUrl } from './test-database.js';

describe('destructive-test database boundary', () => {
  it.each([
    undefined,
    'not-a-url',
    'postgresql://pulseai_test:x@remote.example/pulseai_test',
    'postgresql://pulseai_test:x@localhost/production',
    'postgresql://owner:x@localhost/pulseai_test',
  ])('refuses untrusted test target %#', (value) => {
    expect(() => requireTestDatabaseUrl(value)).toThrow();
  });
  it('allows the dedicated Compose test identity only', () => {
    const value = 'postgresql://pulseai_test:local_test_only@postgres-test:5432/pulseai_test';
    expect(requireTestDatabaseUrl(value)).toBe(value);
  });
});
