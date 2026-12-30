import { readinessSchema } from '@syncboard/protocol';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from './app.js';
import { CHECK_TIMEOUT_MS, type HealthChecks } from './health/readiness.js';

const up = () => Promise.resolve();
const down = () => Promise.reject(new Error('connection refused'));
const hangs = () => new Promise<never>(() => undefined);

const ready = async (checks: HealthChecks) => {
  const response = await buildApp({ checks }).inject('/health/ready');
  return { code: response.statusCode, report: readinessSchema.parse(response.json()) };
};

afterEach(() => {
  vi.useRealTimers();
});

describe('health routes', () => {
  it('is live even when its services are down', async () => {
    const app = buildApp({ checks: { postgres: down, redis: down } });
    expect((await app.inject('/health/live')).statusCode).toBe(200);
  });

  it('is ready when every service answers', async () => {
    expect(await ready({ postgres: up, redis: up })).toEqual({
      code: 200,
      report: { status: 'ok', checks: { postgres: 'up', redis: 'up' } },
    });
  });

  it.each([
    ['postgres', { postgres: down, redis: up }, { postgres: 'down', redis: 'up' }],
    ['redis', { postgres: up, redis: down }, { postgres: 'up', redis: 'down' }],
  ])('returns 503 and names %s when it is down', async (_name, checks, expected) => {
    expect(await ready(checks)).toEqual({
      code: 503,
      report: { status: 'unavailable', checks: expected },
    });
  });

  it('treats a service that never answers as down', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const result = ready({ postgres: up, redis: hangs });
    await vi.waitFor(() => {
      expect(vi.getTimerCount()).toBeGreaterThan(0);
    });
    await vi.advanceTimersByTimeAsync(CHECK_TIMEOUT_MS);
    expect((await result).report.checks).toEqual({ postgres: 'up', redis: 'down' });
  });
});
