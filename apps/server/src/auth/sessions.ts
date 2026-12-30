import type { User } from '@syncboard/protocol';
import { and, eq, gt, lte, sql } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Db } from '../db/client.js';
import { sessions, users } from '../db/schema.js';
import { HttpError } from '../http/errors.js';
import { createToken, hashToken } from './tokens.js';

const SESSION_DAYS = 30;

export class Sessions {
  readonly #db: Db;
  readonly #cookieName: string;
  readonly #cookieOptions;

  constructor(db: Db, appOrigin: string) {
    const secure = appOrigin.startsWith('https:');
    this.#db = db;
    // Browsers accept a __Host- cookie only over HTTPS and never from another subdomain.
    this.#cookieName = secure ? '__Host-session' : 'session';
    this.#cookieOptions = { httpOnly: true, sameSite: 'lax', path: '/', secure } as const;
  }

  async start(userId: string, reply: FastifyReply): Promise<void> {
    const token = createToken();
    await this.#db
      .delete(sessions)
      .where(and(eq(sessions.userId, userId), lte(sessions.expiresAt, sql`now()`)));
    await this.#db.insert(sessions).values({
      userId,
      tokenHash: hashToken(token),
      expiresAt: sql`now() + make_interval(days => ${SESSION_DAYS})`,
    });
    reply.setCookie(this.#cookieName, token, {
      ...this.#cookieOptions,
      maxAge: SESSION_DAYS * 24 * 60 * 60,
    });
  }

  async end(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const token = request.cookies[this.#cookieName];
    if (token) await this.#db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
    reply.clearCookie(this.#cookieName, this.#cookieOptions);
  }

  /** Returns the signed-in user, or fails with 401. */
  async requireUser(request: FastifyRequest): Promise<User> {
    const token = request.cookies[this.#cookieName];
    if (token) {
      const [user] = await this.#db
        .select({ id: users.id, email: users.email, name: users.name })
        .from(sessions)
        .innerJoin(users, eq(users.id, sessions.userId))
        .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, sql`now()`)));
      if (user) return user;
    }
    throw new HttpError(401, 'signed_out', 'Sign in to continue.');
  }
}
