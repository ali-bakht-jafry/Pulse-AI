import { pino } from 'pino';
import type { Environment } from '../config/env.js';

export function createLogger(level: Environment['LOG_LEVEL']) {
  return pino({
    level,
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'DATABASE_URL',
        'DIRECT_URL',
        'TEST_DATABASE_URL',
        'GROQ_API_KEY',
        'SCHEDULER_SECRET',
      ],
      censor: '[REDACTED]',
    },
  });
}
