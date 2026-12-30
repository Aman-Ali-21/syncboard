import { randomUUID } from 'node:crypto';
import {
  boardSummarySchema,
  errorSchema,
  inviteSchema,
  snapshotSchema,
  type Operation,
  type Role,
  type User,
} from '@syncboard/protocol';
import type { LightMyRequestResponse } from 'fastify';
import type { TestApi, TestClient } from './api.js';

export interface Person {
  client: TestClient;
  user: User;
}

export const signUp = async (api: TestApi, name: string): Promise<Person> => {
  const client = api.client();
  return { client, user: await client.signUp(name) };
};

export const createBoard = async (owner: Person): Promise<string> =>
  boardSummarySchema.parse((await owner.client.post('/boards', { name: 'Board' })).json()).id;

export const createInvite = async (owner: Person, boardId: string, role: Role): Promise<string> =>
  inviteSchema.parse((await owner.client.post(`/boards/${boardId}/invites`, { role })).json())
    .token;

export const join = async (owner: Person, boardId: string, guest: Person, role: Role) =>
  guest.client.post('/invites/accept', { token: await createInvite(owner, boardId, role) });

type Change = Operation extends infer O ? (O extends Operation ? Omit<O, 'opId'> : never) : never;

export const send = (person: Person, boardId: string, change: Change) =>
  person.client.post(`/boards/${boardId}/ops`, { opId: randomUUID(), ...change });

export const snapshot = async (person: Person, boardId: string) =>
  snapshotSchema.parse((await person.client.get(`/boards/${boardId}/snapshot`)).json());

/** Status and error code, for example `409 archived`. Just the status when the request worked. */
export const outcome = (response: LightMyRequestResponse): string => {
  const status = String(response.statusCode);
  return response.statusCode < 400
    ? status
    : `${status} ${errorSchema.parse(response.json()).error.code}`;
};
