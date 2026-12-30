import { signInSchema, signUpSchema, type User } from '@syncboard/protocol';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { Redis } from 'ioredis';
import type { Db } from '../db/client.js';
import { users } from '../db/schema.js';
import { HttpError } from '../http/errors.js';
import { countAttempt } from '../http/rate-limit.js';
import { hashPassword, verifyPassword } from './passwords.js';
import type { Sessions } from './sessions.js';

const QUARTER_HOUR = 15 * 60;
export const SIGN_UP_PER_ADDRESS = { name: 'sign-up-ip', max: 30, windowSeconds: QUARTER_HOUR };
export const SIGN_IN_PER_ADDRESS = { name: 'sign-in-ip', max: 50, windowSeconds: QUARTER_HOUR };
export const SIGN_IN_PER_EMAIL = { name: 'sign-in-email', max: 10, windowSeconds: QUARTER_HOUR };

interface AuthDeps {
  db: Db;
  redis: Redis;
  sessions: Sessions;
}

export function authRoutes(app: FastifyInstance, { db, redis, sessions }: AuthDeps): void {
  app.post('/auth/sign-up', async (request, reply): Promise<User> => {
    await countAttempt(redis, SIGN_UP_PER_ADDRESS, request.ip);
    const { email, name, password } = signUpSchema.parse(request.body);
    const [user] = await db
      .insert(users)
      .values({ email, name, passwordHash: await hashPassword(password) })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id, email: users.email, name: users.name });
    if (!user)
      throw new HttpError(409, 'email_taken', 'An account with this email already exists.');
    await sessions.start(user.id, reply);
    reply.code(201);
    return user;
  });

  app.post('/auth/sign-in', async (request, reply): Promise<User> => {
    await countAttempt(redis, SIGN_IN_PER_ADDRESS, request.ip);
    const { email, password } = signInSchema.parse(request.body);
    await countAttempt(redis, SIGN_IN_PER_EMAIL, email);
    const [user] = await db.select().from(users).where(eq(users.email, email));
    const correct = await verifyPassword(password, user?.passwordHash);
    if (!user || !correct) {
      throw new HttpError(401, 'wrong_credentials', 'The email or password is wrong.');
    }
    await sessions.start(user.id, reply);
    return { id: user.id, email: user.email, name: user.name };
  });

  app.post('/auth/sign-out', async (request, reply) => {
    await sessions.end(request, reply);
    return reply.code(204).send();
  });

  app.get('/auth/me', (request) => sessions.requireUser(request));
}
