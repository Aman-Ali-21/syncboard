import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { runMigrations } from './migrate.js';

let postgres: StartedPostgreSqlContainer;

beforeAll(async () => {
  postgres = await new PostgreSqlContainer('postgres:18.7-alpine').start();
});

afterAll(async () => {
  await postgres.stop();
});

it('migrates an empty database and changes nothing when run again', async () => {
  const url = postgres.getConnectionUri();
  const appliedMigrations = async () => {
    const client = new pg.Client({ connectionString: url });
    await client.connect();
    const { rows } = await client.query<{ hash: string }>(
      'select hash from drizzle.__drizzle_migrations order by id',
    );
    await client.end();
    return rows;
  };

  await runMigrations(url);
  const first = await appliedMigrations();
  expect(first.length).toBeGreaterThan(0);

  await runMigrations(url);
  expect(await appliedMigrations()).toEqual(first);
});
