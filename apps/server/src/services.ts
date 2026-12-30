import { Redis } from 'ioredis';
import pg from 'pg';
import type { Config } from './config.js';
import type { HealthChecks } from './health/readiness.js';

export interface Services {
  checks: HealthChecks;
  close: () => Promise<void>;
}

type ServiceSettings = Pick<Config, 'DATABASE_URL' | 'REDIS_URL'>;

/** Opens Postgres and Redis. Both reconnect by themselves, so an outage never stops the server. */
export function connectServices(
  settings: ServiceSettings,
  onError: (service: string, error: Error) => void,
): Services {
  const pool = new pg.Pool({
    connectionString: settings.DATABASE_URL,
    connectionTimeoutMillis: 2_000,
  });
  // Without a listener, a lost idle connection would crash the process.
  pool.on('error', (error) => {
    onError('postgres', error);
  });

  // Fail at once while disconnected instead of queueing commands.
  const redis = new Redis(settings.REDIS_URL, { enableOfflineQueue: false });
  redis.on('error', (error: Error) => {
    onError('redis', error);
  });

  return {
    checks: { postgres: () => pool.query('select 1'), redis: () => redis.ping() },
    close: async () => {
      redis.disconnect();
      await pool.end();
    },
  };
}
