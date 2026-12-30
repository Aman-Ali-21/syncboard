import type { Readiness } from '@syncboard/protocol';

export type HealthCheck = () => Promise<unknown>;
export type HealthChecks = Record<keyof Readiness['checks'], HealthCheck>;

export const CHECK_TIMEOUT_MS = 2_000;

/** A service that never answers counts as down, just like one that refuses. */
async function isUp(check: HealthCheck): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => {
      resolve(false);
    }, CHECK_TIMEOUT_MS);
  });
  try {
    return await Promise.race([check().then(() => true), timeout]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkReadiness(checks: HealthChecks): Promise<Readiness> {
  const [postgres, redis] = await Promise.all([isUp(checks.postgres), isUp(checks.redis)]);
  return {
    status: postgres && redis ? 'ok' : 'unavailable',
    checks: { postgres: postgres ? 'up' : 'down', redis: redis ? 'up' : 'down' },
  };
}
