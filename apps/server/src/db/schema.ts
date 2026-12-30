import { sql } from 'drizzle-orm';
import {
  check,
  customType,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

// Position keys must sort by byte, as they do in JavaScript, whatever the database locale is.
const positionKey = customType<{ data: string }>({ dataType: () => 'text COLLATE "C"' });

const id = () =>
  uuid()
    .primaryKey()
    .default(sql`uuidv7()`);
const time = (name: string) => timestamp(name, { withTimezone: true });

export const role = pgEnum('role', ['owner', 'editor', 'viewer']);

export const users = pgTable(
  'users',
  {
    id: id(),
    email: text().notNull().unique(),
    name: text().notNull(),
    passwordHash: text('password_hash').notNull(),
  },
  (table) => [check('users_email_lower_case', sql`${table.email} = lower(${table.email})`)],
);

export const sessions = pgTable(
  'sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: time('expires_at').notNull(),
  },
  (table) => [index().on(table.userId)],
);

export const boards = pgTable('boards', { id: id(), name: text().notNull() });

const boardId = () =>
  uuid('board_id')
    .notNull()
    .references(() => boards.id, { onDelete: 'cascade' });

export const memberships = pgTable(
  'memberships',
  {
    boardId: boardId(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: role().notNull(),
  },
  (table) => [primaryKey({ columns: [table.boardId, table.userId] }), index().on(table.userId)],
);

export const lists = pgTable(
  'lists',
  {
    id: id(),
    boardId: boardId(),
    title: text().notNull(),
    position: positionKey().notNull(),
    archivedAt: time('archived_at'),
  },
  // Lets cards reference a list and its board together.
  (table) => [unique().on(table.boardId, table.id)],
);

export const cards = pgTable(
  'cards',
  {
    id: id(),
    boardId: boardId(),
    listId: uuid('list_id').notNull(),
    title: text().notNull(),
    description: text().notNull().default(''),
    position: positionKey().notNull(),
    version: integer().notNull().default(1),
    archivedAt: time('archived_at'),
  },
  (table) => [
    index().on(table.boardId, table.listId),
    // A card can only be in a list on its own board.
    foreignKey({
      name: 'cards_list_on_same_board',
      columns: [table.boardId, table.listId],
      foreignColumns: [lists.boardId, lists.id],
    }),
  ],
);

export const invites = pgTable(
  'invites',
  {
    tokenHash: text('token_hash').primaryKey(),
    boardId: boardId(),
    role: role().notNull(),
    expiresAt: time('expires_at').notNull(),
  },
  (table) => [index().on(table.boardId)],
);
