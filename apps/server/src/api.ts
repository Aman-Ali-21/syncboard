import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import type { FastifyInstance } from 'fastify';
import type { Redis } from 'ioredis';
import { authRoutes } from './auth/routes.js';
import { Sessions } from './auth/sessions.js';
import { boardRoutes } from './boards/routes.js';
import type { Db } from './db/client.js';
import { useErrorResponses } from './http/errors.js';
import { requireSameOrigin } from './http/same-origin.js';

export interface ApiDeps {
  db: Db;
  redis: Redis;
  /** Where the web app is served, for example https://syncboard.example. */
  appOrigin: string;
}

export async function registerApi(app: FastifyInstance, deps: ApiDeps): Promise<void> {
  useErrorResponses(app);
  requireSameOrigin(app, deps.appOrigin);
  // Accept JSON only. Plain forms on other sites cannot send it.
  app.removeContentTypeParser('text/plain');
  // Answers are personal and change often, so no cache may keep them.
  app.addHook('onSend', (_request, reply, _payload, done) => {
    if (!reply.hasHeader('cache-control')) reply.header('cache-control', 'no-store');
    done();
  });
  await app.register(helmet);
  await app.register(cookie);

  const sessions = new Sessions(deps.db, deps.appOrigin);
  authRoutes(app, { ...deps, sessions });
  boardRoutes(app, { ...deps, sessions });
}
