import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { GenericContainer, Wait } from 'testcontainers';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  interface ProvidedContext {
    postgresUrl: string;
    redisUrl: string;
  }
}

/** Starts one Postgres and one Redis, shared by all integration test files. */
export default async function setup(project: TestProject) {
  const [postgres, redis] = await Promise.all([
    new PostgreSqlContainer('postgres:18.7-alpine').start(),
    new GenericContainer('redis:8.12.2-alpine')
      .withExposedPorts(6379)
      .withWaitStrategy(Wait.forLogMessage('Ready to accept connections'))
      .start(),
  ]);
  project.provide('postgresUrl', postgres.getConnectionUri());
  project.provide('redisUrl', `redis://${redis.getHost()}:${String(redis.getMappedPort(6379))}`);
  return async () => {
    await Promise.all([postgres.stop(), redis.stop()]);
  };
}
