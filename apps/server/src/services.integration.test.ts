import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { GenericContainer, Wait, type StartedTestContainer } from 'testcontainers';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { buildApp } from './app.js';
import { connectServices, type Services } from './services.js';

let postgres: StartedPostgreSqlContainer;
let redis: StartedTestContainer;
let services: Services;

beforeAll(async () => {
  [postgres, redis] = await Promise.all([
    new PostgreSqlContainer('postgres:18.7-alpine').start(),
    new GenericContainer('redis:8.12.2-alpine')
      .withExposedPorts(6379)
      .withWaitStrategy(Wait.forLogMessage('Ready to accept connections'))
      .start(),
  ]);
  services = connectServices(
    {
      DATABASE_URL: postgres.getConnectionUri(),
      REDIS_URL: `redis://${redis.getHost()}:${String(redis.getMappedPort(6379))}`,
    },
    () => undefined,
  );
});

afterAll(async () => {
  await services.close();
  await Promise.all([postgres.stop(), redis.stop()]);
});

it('reports real services as up, then names each one that stops', async () => {
  const app = buildApp({ checks: services.checks });
  const checks = async () => (await app.inject('/health/ready')).json<{ checks: unknown }>().checks;

  await vi.waitFor(async () => {
    expect(await checks()).toEqual({ postgres: 'up', redis: 'up' });
  }, 5_000);

  await redis.stop();
  expect(await checks()).toEqual({ postgres: 'up', redis: 'down' });

  await postgres.stop();
  expect(await checks()).toEqual({ postgres: 'down', redis: 'down' });
});
