import { loadEnvironment } from '../../config/load-env.js';
import { createDatabase } from '../../lib/database.js';
import { collectHttp } from './http.js';
import { createMonitoringRepository } from './repository.js';
import { createMonitoringService } from './service.js';

const env = loadEnvironment();
if (!env.DATABASE_URL) throw new Error('DATABASE_URL required for collection');
const database = createDatabase(env.DATABASE_URL);
try {
  const execute = createMonitoringService(createMonitoringRepository(database), collectHttp);
  const result = await execute();
  console.log(JSON.stringify(result));
  if (['unavailable', 'stale'].includes(result.state)) process.exitCode = 1;
} finally {
  await database.$disconnect();
}
