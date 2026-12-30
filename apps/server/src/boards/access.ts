import type { BoardSummary } from '@syncboard/protocol';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db/client.js';
import { boards, memberships } from '../db/schema.js';
import { HttpError } from '../http/errors.js';

export type Transaction = Parameters<Parameters<Db['transaction']>[0]>[0];

export const forbidden = () =>
  new HttpError(403, 'forbidden', 'Your role on this board does not allow that.');

// The same answer for a missing board and someone else's, so outsiders cannot tell them apart.
const boardNotFound = () => new HttpError(404, 'not_found', 'Not found.');

const parseBoardId = (value: string): string => {
  const result = z.uuid().safeParse(value);
  if (!result.success) throw boardNotFound();
  return result.data;
};

const findBoard = (db: Db | Transaction, boardId: string, userId: string) =>
  db
    .select({ id: boards.id, name: boards.name, role: memberships.role })
    .from(boards)
    .innerJoin(memberships, eq(memberships.boardId, boards.id))
    .where(and(eq(boards.id, parseBoardId(boardId)), eq(memberships.userId, userId)));

/** Returns the board and the user's current role on it, or fails with 404. */
export async function requireMember(
  db: Db | Transaction,
  boardId: string,
  userId: string,
): Promise<BoardSummary> {
  const [board] = await findBoard(db, boardId, userId);
  if (!board) throw boardNotFound();
  return board;
}

/**
 * Like `requireMember`, but holds the board until the transaction ends. Changes to one board
 * therefore happen one at a time, and a role cannot change halfway through.
 */
export async function lockBoard(
  tx: Transaction,
  boardId: string,
  userId: string,
): Promise<BoardSummary> {
  await tx
    .select({ id: boards.id })
    .from(boards)
    .where(eq(boards.id, parseBoardId(boardId)))
    .for('update');
  // Read after the lock is held, so a role change that was waiting before us is seen.
  return requireMember(tx, boardId, userId);
}
