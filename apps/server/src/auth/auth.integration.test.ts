import { errorSchema, userSchema } from '@syncboard/protocol';
import { sql } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sessions, users } from '../db/schema.js';
import { startTestApi, type TestApi } from '../testing/api.js';
import { SIGN_IN_PER_EMAIL } from './routes.js';

let api: TestApi;

beforeAll(async () => {
  api = await startTestApi();
});

afterAll(() => api.close());

beforeEach(async () => {
  await api.services.db.delete(users);
  await api.services.redis.flushall();
});

const ann = { email: 'ann@example.com', name: 'Ann', password: 'correct horse' };
const credentials = { email: ann.email, password: ann.password };
const errorCode = (response: LightMyRequestResponse) =>
  errorSchema.parse(response.json()).error.code;

const signedUp = async () => {
  const client = api.client();
  expect((await client.post('/auth/sign-up', ann)).statusCode).toBe(201);
  return client;
};

describe('sign up', () => {
  it('creates an account and signs in', async () => {
    const client = api.client();
    const response = await client.post('/auth/sign-up', { ...ann, email: 'Ann@Example.com' });
    expect(response.statusCode).toBe(201);
    const user = userSchema.parse(response.json());
    expect(user).toMatchObject({ email: ann.email, name: ann.name });
    expect((await client.get('/auth/me')).json()).toEqual(user);
  });

  it('refuses an email that is already used', async () => {
    await signedUp();
    const response = await api.client().post('/auth/sign-up', ann);
    expect([response.statusCode, errorCode(response)]).toEqual([409, 'email_taken']);
  });

  it('names invalid fields without repeating their values', async () => {
    const response = await api.client().post('/auth/sign-up', { ...ann, password: 'hunter2' });
    expect(response.statusCode).toBe(400);
    expect(errorSchema.parse(response.json()).error.fields).toEqual(['password']);
    expect(response.body).not.toContain('hunter2');
  });

  it('stores neither the password nor the session token', async () => {
    const client = await signedUp();
    const stored = JSON.stringify([
      await api.services.db.select().from(users),
      await api.services.db.select().from(sessions),
    ]);
    expect(client.cookies['session']).toHaveLength(43);
    expect(stored).not.toContain(client.cookies['session']);
    expect(stored).not.toContain(ann.password);
  });
});

describe('sign in', () => {
  it('accepts the right password', async () => {
    await signedUp();
    const client = api.client();
    expect((await client.post('/auth/sign-in', credentials)).statusCode).toBe(200);
    expect((await client.get('/auth/me')).statusCode).toBe(200);
  });

  it('answers the same for a wrong password and an unknown email', async () => {
    await signedUp();
    const wrong = await api.client().post('/auth/sign-in', { ...credentials, password: 'wrong' });
    const unknown = await api
      .client()
      .post('/auth/sign-in', { ...credentials, email: 'nobody@example.com' });
    expect([wrong.statusCode, errorCode(wrong)]).toEqual([401, 'wrong_credentials']);
    expect(unknown.statusCode).toBe(401);
    expect(unknown.body).toBe(wrong.body);
  });

  it('blocks more guesses for one email, even with the right password', async () => {
    await signedUp();
    const attempts = await Promise.all(
      Array.from({ length: SIGN_IN_PER_EMAIL.max }, () =>
        api.client().post('/auth/sign-in', { ...credentials, password: 'wrong' }),
      ),
    );
    expect(new Set(attempts.map((attempt) => attempt.statusCode))).toEqual(new Set([401]));
    const response = await api.client().post('/auth/sign-in', credentials);
    expect([response.statusCode, errorCode(response)]).toEqual([429, 'too_many_attempts']);
  });
});

describe('sessions', () => {
  it('refuses a visitor who is not signed in', async () => {
    const response = await api.client().get('/auth/me');
    expect([response.statusCode, errorCode(response)]).toEqual([401, 'signed_out']);
  });

  it('refuses an expired session', async () => {
    const client = await signedUp();
    await api.services.db.update(sessions).set({ expiresAt: sql`now() - interval '1 second'` });
    expect((await client.get('/auth/me')).statusCode).toBe(401);
  });

  it('ends the session on the server when signing out', async () => {
    const client = await signedUp();
    const token = client.cookies['session'] ?? '';
    expect((await client.post('/auth/sign-out')).statusCode).toBe(204);
    const thief = api.client();
    thief.cookies = { session: token };
    expect((await thief.get('/auth/me')).statusCode).toBe(401);
  });

  it('hides the cookie from scripts, and requires HTTPS when the app uses it', async () => {
    const response = await api.client().post('/auth/sign-up', ann);
    expect(response.cookies).toEqual([
      expect.objectContaining({ name: 'session', httpOnly: true, sameSite: 'Lax', path: '/' }),
    ]);

    const origin = 'https://syncboard.example';
    const secureApi = await startTestApi(origin);
    const secure = await secureApi
      .client()
      .send({ method: 'POST', url: '/auth/sign-up', payload: ann, headers: { origin } });
    await secureApi.close();
    expect(secure.cookies).toEqual([
      expect.objectContaining({ name: '__Host-session', secure: true, httpOnly: true }),
    ]);
  });
});

describe('requests from other sites', () => {
  it.each([
    ['another origin', { origin: 'https://evil.example' }],
    ['no origin', {}],
  ])('refuses a change with %s', async (_name, headers) => {
    const response = await api.app.inject({
      method: 'POST',
      url: '/auth/sign-up',
      payload: ann,
      headers,
    });
    expect([response.statusCode, errorCode(response)]).toEqual([403, 'wrong_origin']);
  });

  it('refuses a body that is not JSON', async () => {
    const response = await api.client().send({
      method: 'POST',
      url: '/auth/sign-up',
      payload: JSON.stringify(ann),
      headers: { 'content-type': 'text/plain' },
    });
    expect(response.statusCode).toBe(415);
  });
});

it('refuses sign-in when attempts cannot be counted', async () => {
  const other = await startTestApi();
  other.services.redis.disconnect();
  const response = await other.client().post('/auth/sign-in', credentials);
  await other.close();
  expect(response.statusCode).toBe(503);
});
