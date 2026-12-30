import { drizzle } from 'drizzle-orm/node-postgres';
import type pg from 'pg';

export const createDb = (pool: pg.Pool) => drizzle(pool);
export type Db = ReturnType<typeof createDb>;
