import { canApply, operationSchema, type Operation } from '@syncboard/protocol';
import { and, eq, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { boards, cards, lists } from '../db/schema.js';
import { HttpError } from '../http/errors.js';
import { forbidden, lockBoard, type Transaction } from './access.js';

const missing = (what: string) =>
  new HttpError(404, 'target_missing', `This ${what} does not exist on this board.`);
const archived = (what: string) =>
  new HttpError(409, 'archived', `This ${what} is archived and can no longer be changed.`);
const idTaken = () => new HttpError(409, 'id_taken', 'This id is already in use.');

async function requireActiveList(tx: Transaction, boardId: string, listId: string) {
  const [list] = await tx
    .select({ archivedAt: lists.archivedAt })
    .from(lists)
    .where(and(eq(lists.boardId, boardId), eq(lists.id, listId)));
  if (!list) throw missing('list');
  if (list.archivedAt) throw archived('list');
}

async function requireActiveCard(tx: Transaction, boardId: string, cardId: string) {
  const [card] = await tx
    .select({ archivedAt: cards.archivedAt, listId: cards.listId })
    .from(cards)
    .where(and(eq(cards.boardId, boardId), eq(cards.id, cardId)));
  if (!card) throw missing('card');
  if (card.archivedAt) throw archived('card');
  // Archiving a list also hides and freezes the cards in it.
  await requireActiveList(tx, boardId, card.listId);
}

type ListChange = Partial<typeof lists.$inferInsert>;
type CardChange = Partial<Omit<typeof cards.$inferInsert, 'version'>>;

async function updateList(tx: Transaction, boardId: string, id: string, change: ListChange) {
  await requireActiveList(tx, boardId, id);
  await tx.update(lists).set(change).where(eq(lists.id, id));
}

async function updateCard(tx: Transaction, boardId: string, id: string, change: CardChange) {
  await requireActiveCard(tx, boardId, id);
  await tx
    .update(cards)
    .set({ ...change, version: sql`${cards.version} + 1` })
    .where(eq(cards.id, id));
}

async function change(tx: Transaction, boardId: string, { type, payload }: Operation) {
  switch (type) {
    case 'board.rename':
      await tx.update(boards).set({ name: payload.name }).where(eq(boards.id, boardId));
      return;
    case 'list.create': {
      const created = await tx
        .insert(lists)
        .values({ ...payload, boardId })
        .onConflictDoNothing()
        .returning({ id: lists.id });
      if (created.length === 0) throw idTaken();
      return;
    }
    case 'list.rename':
      return updateList(tx, boardId, payload.id, { title: payload.title });
    case 'list.move':
      return updateList(tx, boardId, payload.id, { position: payload.position });
    case 'list.archive':
      return updateList(tx, boardId, payload.id, { archivedAt: new Date() });
    case 'card.create': {
      await requireActiveList(tx, boardId, payload.listId);
      const created = await tx
        .insert(cards)
        .values({ ...payload, boardId })
        .onConflictDoNothing()
        .returning({ id: cards.id });
      if (created.length === 0) throw idTaken();
      return;
    }
    case 'card.edit': {
      const { id, ...fields } = payload;
      return updateCard(tx, boardId, id, fields);
    }
    case 'card.move':
      await requireActiveList(tx, boardId, payload.listId);
      return updateCard(tx, boardId, payload.id, {
        listId: payload.listId,
        position: payload.position,
      });
    case 'card.archive':
      return updateCard(tx, boardId, payload.id, { archivedAt: new Date() });
  }
}

/** The only way board content changes. Phase 2 assigns the sequence number and logs here. */
export async function applyOperation(
  db: Db,
  userId: string,
  boardId: string,
  input: unknown,
): Promise<void> {
  await db.transaction(async (tx) => {
    // Membership comes first, so outsiders learn nothing from validation messages.
    const { role } = await lockBoard(tx, boardId, userId);
    const operation = operationSchema.parse(input);
    if (!canApply(role, operation.type)) throw forbidden();
    await change(tx, boardId, operation);
  });
}
