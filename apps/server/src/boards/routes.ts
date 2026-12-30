import {
  acceptInviteSchema,
  changeRoleSchema,
  createBoardSchema,
  createInviteSchema,
  type BoardSummary,
  type Invite,
  type Member,
  type Snapshot,
} from '@syncboard/protocol';
import { and, asc, eq, isNull } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Redis } from 'ioredis';
import type { Sessions } from '../auth/sessions.js';
import type { Db } from '../db/client.js';
import { boards, cards, lists, memberships } from '../db/schema.js';
import { countAttempt } from '../http/rate-limit.js';
import { requireMember } from './access.js';
import { acceptInvite, changeRole, createInvite, listMembers, removeMember } from './members.js';
import { applyOperation } from './operations.js';

export const CHANGES_PER_USER = { name: 'changes', max: 300, windowSeconds: 60 };

interface BoardDeps {
  db: Db;
  redis: Redis;
  sessions: Sessions;
}

interface BoardParams {
  Params: { boardId: string };
}
interface MemberParams {
  Params: { boardId: string; userId: string };
}

export function boardRoutes(app: FastifyInstance, { db, redis, sessions }: BoardDeps): void {
  /** For every route that writes: the signed-in user, after counting the change. */
  const requireWriter = async (request: FastifyRequest) => {
    const user = await sessions.requireUser(request);
    await countAttempt(redis, CHANGES_PER_USER, user.id);
    return user;
  };

  app.get('/boards', async (request): Promise<BoardSummary[]> => {
    const user = await sessions.requireUser(request);
    return db
      .select({ id: boards.id, name: boards.name, role: memberships.role })
      .from(memberships)
      .innerJoin(boards, eq(boards.id, memberships.boardId))
      .where(eq(memberships.userId, user.id))
      .orderBy(asc(boards.name), asc(boards.id));
  });

  app.post('/boards', async (request, reply): Promise<BoardSummary> => {
    const user = await requireWriter(request);
    const { name } = createBoardSchema.parse(request.body);
    const board = await db.transaction(async (tx) => {
      const [created] = await tx.insert(boards).values({ name }).returning();
      if (!created) throw new Error('Board was not created');
      await tx.insert(memberships).values({ boardId: created.id, userId: user.id, role: 'owner' });
      return created;
    });
    reply.code(201);
    return { ...board, role: 'owner' };
  });

  app.get<BoardParams>('/boards/:boardId/snapshot', async (request): Promise<Snapshot> => {
    const user = await sessions.requireUser(request);
    return db.transaction(
      async (tx) => {
        const board = await requireMember(tx, request.params.boardId, user.id);
        const activeLists = and(eq(lists.boardId, board.id), isNull(lists.archivedAt));
        return {
          board,
          lists: await tx
            .select({ id: lists.id, title: lists.title, position: lists.position })
            .from(lists)
            .where(activeLists)
            .orderBy(asc(lists.position), asc(lists.id)),
          cards: await tx
            .select({
              id: cards.id,
              listId: cards.listId,
              title: cards.title,
              description: cards.description,
              position: cards.position,
              version: cards.version,
            })
            .from(cards)
            .innerJoin(lists, eq(lists.id, cards.listId))
            .where(and(activeLists, isNull(cards.archivedAt)))
            .orderBy(asc(cards.position), asc(cards.id)),
        };
      },
      // Lists and cards must come from the same moment.
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  });

  app.post<BoardParams>('/boards/:boardId/ops', async (request, reply) => {
    const user = await requireWriter(request);
    await applyOperation(db, user.id, request.params.boardId, request.body);
    return reply.code(204).send();
  });

  app.get<BoardParams>('/boards/:boardId/members', async (request): Promise<Member[]> => {
    const user = await sessions.requireUser(request);
    const board = await requireMember(db, request.params.boardId, user.id);
    return listMembers(db, board.id);
  });

  app.patch<MemberParams>('/boards/:boardId/members/:userId', async (request, reply) => {
    const user = await requireWriter(request);
    const { boardId, userId } = request.params;
    await changeRole(db, user.id, boardId, userId, () => changeRoleSchema.parse(request.body).role);
    return reply.code(204).send();
  });

  app.delete<MemberParams>('/boards/:boardId/members/:userId', async (request, reply) => {
    const user = await requireWriter(request);
    await removeMember(db, user.id, request.params.boardId, request.params.userId);
    return reply.code(204).send();
  });

  app.post<BoardParams>('/boards/:boardId/invites', async (request, reply): Promise<Invite> => {
    const user = await requireWriter(request);
    reply.code(201);
    return createInvite(
      db,
      user.id,
      request.params.boardId,
      () => createInviteSchema.parse(request.body).role,
    );
  });

  app.post('/invites/accept', async (request): Promise<{ boardId: string }> => {
    const user = await requireWriter(request);
    const { token } = acceptInviteSchema.parse(request.body);
    return { boardId: await acceptInvite(db, user.id, token) };
  });
}
