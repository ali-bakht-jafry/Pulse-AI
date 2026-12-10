import { z } from 'zod';

function toUrl(value: string | undefined) {
  try {
    return value ? new URL(value) : undefined;
  } catch {
    return undefined;
  }
}

const optionalText = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).optional(),
);

const postgresUrl = optionalText.refine((value) => {
  if (!value) return true;
  try {
    const url = new URL(value);
    return (
      ['postgres:', 'postgresql:'].includes(url.protocol) &&
      url.hostname.length > 0 &&
      url.pathname.length > 1 &&
      (!url.hostname.endsWith('.neon.tech') ||
        ['require', 'verify-ca', 'verify-full'].includes(url.searchParams.get('sslmode') ?? ''))
    );
  } catch {
    return false;
  }
}, 'Use a PostgreSQL URL; Neon connections must enable TLS');

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    DATABASE_URL: postgresUrl,
    DIRECT_URL: postgresUrl,
    TEST_DATABASE_URL: postgresUrl,
    GROQ_API_KEY: optionalText,
    GROQ_MODEL: z.string().trim().min(1).default('openai/gpt-oss-120b'),
    MONITOR_TARGET_URL: z
      .literal('https://httpbin.org/anything')
      .default('https://httpbin.org/anything'),
    MONITOR_INTERVAL_MINUTES: z.coerce
      .number()
      .int()
      .refine((value) => value === 5)
      .default(5),
    SCHEDULER_MODE: z.enum(['internal', 'external']).default('internal'),
    SCHEDULER_SECRET: optionalText,
    LLM_MAX_CALLS_PER_HOUR: z.coerce.number().int().min(1).max(20).default(20),
  })
  .superRefine((env, context) => {
    if (env.SCHEDULER_MODE === 'external' && (env.SCHEDULER_SECRET?.length ?? 0) < 32) {
      context.addIssue({ code: 'custom', path: ['SCHEDULER_SECRET'], message: 'Secret required' });
    }
    if (env.NODE_ENV === 'production' && !env.DATABASE_URL) {
      context.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'Database required' });
    }
    if (env.TEST_DATABASE_URL) {
      const testUrl = toUrl(env.TEST_DATABASE_URL);
      if (!testUrl) return; // Per-field validation already records an invalid URL.
      const localHost = ['localhost', '127.0.0.1', '[::1]', 'postgres-test'].includes(
        testUrl.hostname,
      );
      if (!localHost || !testUrl.pathname.endsWith('_test')) {
        context.addIssue({
          code: 'custom',
          path: ['TEST_DATABASE_URL'],
          message: 'Isolated DB only',
        });
      }
      for (const url of [env.DATABASE_URL, env.DIRECT_URL]) {
        if (!url) continue;
        const other = toUrl(url);
        if (!other) continue;
        if (
          testUrl.hostname === other.hostname &&
          (testUrl.port || '5432') === (other.port || '5432') &&
          testUrl.pathname === other.pathname
        ) {
          context.addIssue({
            code: 'custom',
            path: ['TEST_DATABASE_URL'],
            message: 'Shared DB denied',
          });
        }
      }
    }
  });

export type Environment = z.infer<typeof schema>;

export function parseEnvironment(values: Record<string, string | undefined>): Environment {
  const result = schema.safeParse(values);
  if (!result.success) {
    // Only variable names may escape validation, never input values or provider URLs.
    const fields = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Invalid environment configuration: ${fields.join(', ')}`);
  }
  return result.data;
}
