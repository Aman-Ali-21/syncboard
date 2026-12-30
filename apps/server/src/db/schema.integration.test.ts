import { asc } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase } from '../testing/database.js';
import { createDb, type Db } from './client.js';
import { runMigrations } from './migrate.js';
import { boards, cards, lists, users } from './schema.js';

let pool: pg.Pool;
let db: Db;

beforeAll(async () => {
  const url = await createTestDatabase();
  await runMigrations(url);
  pool = new pg.Pool({ connectionString: url });
  db = createDb(pool);
});

afterAll(async () => {
  await pool.end();
});

const createBoardWithList = async () => {
  const [board] = await db.insert(boards).values({ name: 'Board' }).returning();
  if (!board) throw new Error('No board');
  const [list] = await db
    .insert(lists)
    .values({ boardId: board.id, title: 'List', position: 'V' })
    .returning();
  if (!list) throw new Error('No list');
  return { boardId: board.id, listId: list.id };
};

const violates = (constraint: string) =>
  expect.objectContaining({ cause: expect.objectContaining({ constraint }) as unknown }) as unknown;

describe('database rules', () => {
  it('refuses a second account with the same email', async () => {
    const user = { email: 'ann@example.com', name: 'Ann', passwordHash: 'x' };
    await db.insert(users).values(user);
    await expect(db.insert(users).values(user)).rejects.toEqual(violates('users_email_unique'));
  });

  it('refuses an email that is not lower case', async () => {
    const user = { email: 'Bob@example.com', name: 'Bob', passwordHash: 'x' };
    await expect(db.insert(users).values(user)).rejects.toEqual(violates('users_email_lower_case'));
  });

  it('refuses a card in a list on another board', async () => {
    const first = await createBoardWithList();
    const second = await createBoardWithList();
    const card = { boardId: first.boardId, title: 'Card', position: 'V' };
    await db.insert(cards).values({ ...card, listId: first.listId });
    await expect(db.insert(cards).values({ ...card, listId: second.listId })).rejects.toEqual(
      violates('cards_list_on_same_board'),
    );
  });

  it('sorts position keys the way JavaScript does', async () => {
    const { boardId, listId } = await createBoardWithList();
    const positions = ['a', 'Z', '0z', 'B', 'zz', '9', 'b1'];
    await db
      .insert(cards)
      .values(positions.map((position) => ({ boardId, listId, title: 'Card', position })));
    const rows = await db.select().from(cards).orderBy(asc(cards.position));
    const sorted = rows.filter((row) => row.boardId === boardId).map((row) => row.position);
    expect(sorted).toEqual([...positions].sort());
  });
});
