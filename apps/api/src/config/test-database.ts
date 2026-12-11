export function requireTestDatabaseUrl(value: string | undefined): string {
  if (!value) throw new Error('TEST_DATABASE_URL is required');
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Invalid isolated test database URL');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]', 'postgres-test'].includes(url.hostname) ||
    url.pathname !== '/pulseai_test' ||
    url.username !== 'pulseai_test'
  )
    throw new Error('Refusing database test operation outside isolated pulseai_test');
  return value;
}
