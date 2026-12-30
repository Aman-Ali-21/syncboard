import pg from 'pg';
import { expect, it } from 'vitest';
import { createTestDatabase } from '../testing/database.js';
import { runMigrations } from './migrate.js';

it('migrates an empty database and changes nothing when run again', async () => {
  const url = await createTestDatabase();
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
