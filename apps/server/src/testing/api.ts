import { userSchema, type User } from '@syncboard/protocol';
import type { FastifyInstance, InjectOptions, LightMyRequestResponse } from 'fastify';
import { inject, vi } from 'vitest';
import { registerApi } from '../api.js';
import { buildApp } from '../app.js';
import { runMigrations } from '../db/migrate.js';
import { connectServices, type Services } from '../services.js';
import { createTestDatabase } from './database.js';

export const APP_ORIGIN = 'http://localhost:5173';

/** A browser as the server sees it: it sends the app's origin and keeps cookies. */
export class TestClient {
  readonly #app: FastifyInstance;
  cookies: Record<string, string> = {};

  constructor(app: FastifyInstance) {
    this.#app = app;
  }

  async send(options: InjectOptions): Promise<LightMyRequestResponse> {
    const response = await this.#app.inject({
      ...options,
      cookies: this.cookies,
      headers: { origin: APP_ORIGIN, ...options.headers },
    });
    for (const { name, value } of response.cookies) this.cookies[name] = value;
    return response;
  }

  async signUp(name: string): Promise<User> {
    const email = `${name.toLowerCase()}@example.com`;
    const response = await this.post('/auth/sign-up', { email, name, password: 'correct horse' });
    return userSchema.parse(response.json());
  }

  get = (url: string) => this.send({ method: 'GET', url });
  post = (url: string, payload?: object) =>
    this.send({ method: 'POST', url, ...(payload ? { payload } : {}) });
  patch = (url: string, payload: object) => this.send({ method: 'PATCH', url, payload });
  delete = (url: string) => this.send({ method: 'DELETE', url });
}

export interface TestApi {
  app: FastifyInstance;
  services: Services;
  client: () => TestClient;
  close: () => Promise<void>;
}

/** The complete API on a new database and the shared Redis. */
export async function startTestApi(appOrigin = APP_ORIGIN): Promise<TestApi> {
  const databaseUrl = await createTestDatabase();
  await runMigrations(databaseUrl);
  // Files that run at the same time use different Redis databases, so counters never mix.
  const redisUrl = `${inject('redisUrl')}/${process.env['VITEST_POOL_ID'] ?? '0'}`;
  const services = connectServices(
    { DATABASE_URL: databaseUrl, REDIS_URL: redisUrl },
    () => undefined,
  );
  await vi.waitFor(() => services.checks.redis(), 5_000);
  const app = buildApp({ checks: services.checks });
  await registerApi(app, { ...services, appOrigin });
  return {
    app,
    services,
    client: () => new TestClient(app),
    close: async () => {
      await app.close();
      await services.close();
    },
  };
}
