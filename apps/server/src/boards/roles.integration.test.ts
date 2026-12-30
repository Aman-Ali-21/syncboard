import { randomUUID } from 'node:crypto';
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startTestApi, type TestApi } from '../testing/api.js';
import { createBoard, join, outcome, send, signUp, type Person } from '../testing/board.js';

type Actor = 'owner' | 'editor' | 'viewer' | 'outsider' | 'visitor';

interface Fixture {
  boardId: string;
  memberId: string;
  listId: string;
  cardId: string;
}

let api: TestApi;
let people: Record<Exclude<Actor, 'visitor'>, Person>;
let member: Person;

beforeAll(async () => {
  api = await startTestApi();
  const [owner, editor, viewer, outsider, extra] = await Promise.all(
    ['Owner', 'Editor', 'Viewer', 'Outsider', 'Member'].map((name) => signUp(api, name)),
  );
  if (!owner || !editor || !viewer || !outsider || !extra) throw new Error('Missing person');
  people = { owner, editor, viewer, outsider };
  member = extra;
});

beforeEach(() => api.services.redis.flushdb());

afterAll(() => api.close());

async function createFixture(): Promise<Fixture> {
  const { owner, editor, viewer } = people;
  const boardId = await createBoard(owner);
  await join(owner, boardId, editor, 'editor');
  await join(owner, boardId, viewer, 'viewer');
  await join(owner, boardId, member, 'viewer');
  const [listId, cardId] = [randomUUID(), randomUUID()];
  await send(owner, boardId, {
    type: 'list.create',
    payload: { id: listId, title: 'List', position: 'V' },
  });
  await send(owner, boardId, {
    type: 'card.create',
    payload: { id: cardId, listId, title: 'Card', position: 'V' },
  });
  return { boardId, memberId: member.user.id, listId, cardId };
}

type Action = (who: Person, fixture: Fixture) => Promise<LightMyRequestResponse>;

const READ: [string, Action][] = [
  ['open the board', ({ client }, f) => client.get(`/boards/${f.boardId}/snapshot`)],
  ['see the members', ({ client }, f) => client.get(`/boards/${f.boardId}/members`)],
];

const EDIT: [string, Action][] = [
  [
    'create a list',
    (who, f) =>
      send(who, f.boardId, {
        type: 'list.create',
        payload: { id: randomUUID(), title: 'New', position: 'W' },
      }),
  ],
  [
    'rename a list',
    (who, f) =>
      send(who, f.boardId, { type: 'list.rename', payload: { id: f.listId, title: 'New' } }),
  ],
  [
    'move a list',
    (who, f) =>
      send(who, f.boardId, { type: 'list.move', payload: { id: f.listId, position: 'X' } }),
  ],
  [
    'archive a list',
    (who, f) => send(who, f.boardId, { type: 'list.archive', payload: { id: f.listId } }),
  ],
  [
    'create a card',
    (who, f) =>
      send(who, f.boardId, {
        type: 'card.create',
        payload: { id: randomUUID(), listId: f.listId, title: 'New', position: 'W' },
      }),
  ],
  [
    'edit a card',
    (who, f) =>
      send(who, f.boardId, { type: 'card.edit', payload: { id: f.cardId, title: 'New' } }),
  ],
  [
    'move a card',
    (who, f) =>
      send(who, f.boardId, {
        type: 'card.move',
        payload: { id: f.cardId, listId: f.listId, position: 'X' },
      }),
  ],
  [
    'archive a card',
    (who, f) => send(who, f.boardId, { type: 'card.archive', payload: { id: f.cardId } }),
  ],
];

const MANAGE: [string, Action][] = [
  [
    'rename the board',
    (who, f) => send(who, f.boardId, { type: 'board.rename', payload: { name: 'New' } }),
  ],
  [
    'invite someone',
    ({ client }, f) => client.post(`/boards/${f.boardId}/invites`, { role: 'viewer' }),
  ],
  [
    'change a role',
    ({ client }, f) =>
      client.patch(`/boards/${f.boardId}/members/${f.memberId}`, { role: 'editor' }),
  ],
  [
    'remove a member',
    ({ client }, f) => client.delete(`/boards/${f.boardId}/members/${f.memberId}`),
  ],
];

const OK = expect.stringMatching(/^20[014]$/) as string;
const FORBIDDEN = '403 forbidden';
const HIDDEN = '404 not_found';
const SIGNED_OUT = '401 signed_out';

describe.each([
  { actions: READ, owner: OK, editor: OK, viewer: OK },
  { actions: EDIT, owner: OK, editor: OK, viewer: FORBIDDEN },
  { actions: MANAGE, owner: OK, editor: FORBIDDEN, viewer: FORBIDDEN },
])('roles', ({ actions, owner, editor, viewer }) => {
  it.each(actions)('checks who can %s', async (_name, action) => {
    const shared = await createFixture();
    // An allowed action changes the board, so it gets a board of its own.
    const attempt = async (who: Person, expected?: string) =>
      outcome(await action(who, expected === OK ? await createFixture() : shared));
    const visitor: Person = { client: api.client(), user: people.outsider.user };
    expect({
      owner: await attempt(people.owner, owner),
      editor: await attempt(people.editor, editor),
      viewer: await attempt(people.viewer, viewer),
      outsider: await attempt(people.outsider),
      visitor: await attempt(visitor),
    }).toEqual({ owner, editor, viewer, outsider: HIDDEN, visitor: SIGNED_OUT });
  });
});

it('gives an outsider the same answer for a real, a missing and a malformed board', async () => {
  const { client } = people.outsider;
  const { boardId } = await createFixture();
  const answers = await Promise.all(
    [boardId, randomUUID(), 'nonsense'].map((id) => client.get(`/boards/${id}/snapshot`)),
  );
  expect(new Set(answers.map((answer) => `${String(answer.statusCode)} ${answer.body}`)).size).toBe(
    1,
  );
});

it('lists only your own boards, with your role', async () => {
  const [ann, bob] = await Promise.all([signUp(api, 'Ann'), signUp(api, 'Bob')]);
  const boardId = await createBoard(ann);
  await createBoard(ann);
  await join(ann, boardId, bob, 'editor');
  expect((await bob.client.get('/boards')).json()).toEqual([
    { id: boardId, name: 'Board', role: 'editor' },
  ]);
});
