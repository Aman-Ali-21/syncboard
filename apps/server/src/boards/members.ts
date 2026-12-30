import type { Invite, Member, Role } from '@syncboard/protocol';
import { and, asc, eq, gt, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { createToken, hashToken } from '../auth/tokens.js';
import type { Db } from '../db/client.js';
import { invites, memberships, users } from '../db/schema.js';
import { HttpError } from '../http/errors.js';
import { forbidden, lockBoard, requireMember, type Transaction } from './access.js';

const INVITE_DAYS = 7;

export const listMembers = (db: Db, boardId: string): Promise<Member[]> =>
  db
    .select({ userId: users.id, name: users.name, role: memberships.role })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(eq(memberships.boardId, boardId))
    .orderBy(asc(users.name), asc(users.id));

const membership = (boardId: string, userId: string) =>
  and(eq(memberships.boardId, boardId), eq(memberships.userId, userId));

async function requireTarget(tx: Transaction, boardId: string, userId: string) {
  const id = z.uuid().safeParse(userId);
  const [member] = id.success
    ? await tx.select().from(memberships).where(membership(boardId, id.data))
    : [];
  if (!member) throw new HttpError(404, 'target_missing', 'This person is not on this board.');
  return member;
}

/** Call with the board locked, or two owners could remove each other at the same moment. */
async function requireAnotherOwner(tx: Transaction, boardId: string, userId: string) {
  const [other] = await tx
    .select({ userId: memberships.userId })
    .from(memberships)
    .where(
      and(
        eq(memberships.boardId, boardId),
        eq(memberships.role, 'owner'),
        ne(memberships.userId, userId),
      ),
    )
    .limit(1);
  if (!other) {
    throw new HttpError(
      409,
      'last_owner',
      'A board needs an owner. Make someone else owner first.',
    );
  }
}

export async function changeRole(
  db: Db,
  actorId: string,
  boardId: string,
  targetId: string,
  parseRole: () => Role,
): Promise<void> {
  await db.transaction(async (tx) => {
    const actor = await lockBoard(tx, boardId, actorId);
    if (actor.role !== 'owner') throw forbidden();
    const role = parseRole();
    const target = await requireTarget(tx, boardId, targetId);
    if (target.role === 'owner' && role !== 'owner') {
      await requireAnotherOwner(tx, boardId, targetId);
    }
    await tx.update(memberships).set({ role }).where(membership(boardId, targetId));
  });
}

/** Owners can remove anyone. Everyone can remove themselves, which is how you leave a board. */
export async function removeMember(
  db: Db,
  actorId: string,
  boardId: string,
  targetId: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    const actor = await lockBoard(tx, boardId, actorId);
    if (actor.role !== 'owner' && targetId !== actorId) throw forbidden();
    const target = await requireTarget(tx, boardId, targetId);
    if (target.role === 'owner') await requireAnotherOwner(tx, boardId, targetId);
    await tx.delete(memberships).where(membership(boardId, targetId));
  });
}

export async function createInvite(
  db: Db,
  actorId: string,
  boardId: string,
  parseRole: () => Role,
): Promise<Invite> {
  const actor = await requireMember(db, boardId, actorId);
  if (actor.role !== 'owner') throw forbidden();
  const token = createToken();
  const [invite] = await db
    .insert(invites)
    .values({
      boardId,
      role: parseRole(),
      tokenHash: hashToken(token),
      expiresAt: sql`now() + make_interval(days => ${INVITE_DAYS})`,
    })
    .returning({ expiresAt: invites.expiresAt });
  if (!invite) throw new Error('Invite was not created');
  return { token, expiresAt: invite.expiresAt.toISOString() };
}

/** Joins the board and uses up the link. Someone already on the board keeps their role and the link. */
export async function acceptInvite(db: Db, userId: string, token: string): Promise<string> {
  return db.transaction(async (tx) => {
    // Locked, so two people opening the same link cannot both get in.
    const [invite] = await tx
      .select()
      .from(invites)
      .where(and(eq(invites.tokenHash, hashToken(token)), gt(invites.expiresAt, sql`now()`)))
      .for('update');
    if (!invite) {
      throw new HttpError(404, 'invite_invalid', 'This invite has expired or was already used.');
    }
    const joined = await tx
      .insert(memberships)
      .values({ boardId: invite.boardId, userId, role: invite.role })
      .onConflictDoNothing()
      .returning({ userId: memberships.userId });
    if (joined.length > 0) await tx.delete(invites).where(eq(invites.tokenHash, invite.tokenHash));
    return invite.boardId;
  });
}
