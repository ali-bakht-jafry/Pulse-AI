import { loadEnvironment } from '../../config/load-env.js';
import { createDatabase } from '../../lib/database.js';
import { createAccounting } from './accounting.js';
import { createGateway } from './gateway.js';
import { createGroqProvider } from './provider.js';

const env = loadEnvironment();
if (!env.GROQ_API_KEY || !env.DATABASE_URL)
  throw new Error('Database and Groq configuration required');
const database = createDatabase(env.DATABASE_URL);
try {
  const gateway = createGateway(
    createAccounting(database, env.LLM_MAX_CALLS_PER_HOUR),
    env.GROQ_MODEL,
    createGroqProvider(env.GROQ_API_KEY, env.GROQ_MODEL),
  );
  const result = await gateway.call('intent', {
    messages: [
      { role: 'system', content: 'Return only the requested JSON object.' },
      { role: 'user', content: 'Return {"ok":true}.' },
    ],
    schema: {
      type: 'object',
      properties: { ok: { type: 'boolean' } },
      required: ['ok'],
      additionalProperties: false,
    },
  });
  console.log(
    JSON.stringify({
      ok: result.ok,
      ...(result.ok
        ? { structured: JSON.parse(result.text).ok === true, tokens: result.tokens }
        : { reason: result.reason }),
    }),
  );
  if (!result.ok) process.exitCode = 1;
} finally {
  await database.$disconnect();
}
