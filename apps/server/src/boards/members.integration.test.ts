import type { Role } from '@syncboard/protocol';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { invites } from '../db/schema.js';
import { startTestApi, type TestApi } from '../testing/api.js';
import {
  createBoard,
  createInvite,
  join,
  outcome,
  signUp,
  snapshot,
  type Person,
} from '../testing/board.js';

let api: TestApi;
let owner: Person;
let guest: Person;
let other: Person;
let boardId: string;

beforeAll(async () => {
  api = await startTestApi();
  owner = await signUp(api, 'Owner');
  guest = await signUp(api, 'Guest');
  other = await signUp(api, 'Other');
});

beforeEach(async () => {
  boardId = await createBoard(owner);
});

afterAll(() => api.close());

const accept = async (person: Person, token: string) =>
  outcome(await person.client.post('/invites/accept', { token }));
const memberUrl = (person: Person) => `/boards/${boardId}/members/${person.user.id}`;
const setRole = async (actor: Person, target: Person, role: Role) =>
  outcome(await actor.client.patch(memberUrl(target), { role }));
const remove = async (actor: Person, target: Person) =>
  outcome(await actor.client.delete(memberUrl(target)));

describe('invites', () => {
  it('lets someone join once with the invited role', async () => {
    const token = await createInvite(owner, boardId, 'editor');
    expect(await accept(guest, token)).toBe('200');
    expect((await snapshot(guest, boardId)).board.role).toBe('editor');
    expect(await accept(other, token)).toBe('404 invite_invalid');
  });

  it('lets only one of two people use the same link at the same time', async () => {
    const token = await createInvite(owner, boardId, 'viewer');
    const outcomes = await Promise.all([accept(guest, token), accept(other, token)]);
    expect(outcomes.sort()).toEqual(['200', '404 invite_invalid']);
  });

  it('refuses expired and made-up links', async () => {
    const token = await createInvite(owner, boardId, 'viewer');
    await api.services.db.update(invites).set({ expiresAt: sql`now() - interval '1 second'` });
    expect(await accept(guest, token)).toBe('404 invite_invalid');
    expect(await accept(guest, 'made-up')).toBe('404 invite_invalid');
  });

  it('does not change the role of someone already on the board, or use up the link', async () => {
    const token = await createInvite(owner, boardId, 'viewer');
    expect(await accept(owner, token)).toBe('200');
    expect((await snapshot(owner, boardId)).board.role).toBe('owner');
    expect(await accept(guest, token)).toBe('200');
  });

  it('does not store the link, and cannot create an owner', async () => {
    const token = await createInvite(owner, boardId, 'viewer');
    expect(JSON.stringify(await api.services.db.select().from(invites))).not.toContain(token);
    const response = await owner.client.post(`/boards/${boardId}/invites`, { role: 'owner' });
    expect(outcome(response)).toBe('400 invalid_input');
  });
});

describe('members', () => {
  it('applies a new role to the next request', async () => {
    await join(owner, boardId, guest, 'viewer');
    expect(await setRole(owner, guest, 'editor')).toBe('204');
    expect((await snapshot(guest, boardId)).board.role).toBe('editor');
  });

  it('shuts a removed member out immediately', async () => {
    await join(owner, boardId, guest, 'editor');
    expect(await remove(owner, guest)).toBe('204');
    expect(outcome(await guest.client.get(`/boards/${boardId}/snapshot`))).toBe('404 not_found');
  });

  it('lets anyone leave, but not remove others', async () => {
    await join(owner, boardId, guest, 'viewer');
    await join(owner, boardId, other, 'viewer');
    expect(await remove(guest, other)).toBe('403 forbidden');
    expect(await remove(guest, guest)).toBe('204');
  });

  it('keeps the last owner', async () => {
    expect(await remove(owner, owner)).toBe('409 last_owner');
    expect(await setRole(owner, owner, 'viewer')).toBe('409 last_owner');
  });

  it('keeps one owner when two owners remove each other at the same time', async () => {
    await join(owner, boardId, guest, 'viewer');
    await setRole(owner, guest, 'owner');
    const outcomes = await Promise.all([remove(owner, guest), remove(guest, owner)]);
    // The second one is no longer a member by the time it gets its turn.
    expect(outcomes.sort()).toEqual(['204', '404 not_found']);
  });

  it('reports someone who is not on the board', async () => {
    expect(await setRole(owner, guest, 'editor')).toBe('404 target_missing');
    expect(outcome(await owner.client.delete(`/boards/${boardId}/members/nonsense`))).toBe(
      '404 target_missing',
    );
  });
});
