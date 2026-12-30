import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startTestApi, type TestApi } from '../testing/api.js';
import { CHANGES_PER_USER } from './routes.js';
import { createBoard, outcome, send, signUp, snapshot, type Person } from '../testing/board.js';

let api: TestApi;
let owner: Person;
let boardId: string;
let listId: string;
let cardId: string;

const apply = async (change: Parameters<typeof send>[2], board = boardId) =>
  outcome(await send(owner, board, change));

const createList = async (title: string, position: string, board = boardId) => {
  const id = randomUUID();
  expect(await apply({ type: 'list.create', payload: { id, title, position } }, board)).toBe('204');
  return id;
};
const createCard = async (title: string, position: string, list = listId) => {
  const id = randomUUID();
  expect(await apply({ type: 'card.create', payload: { id, listId: list, title, position } })).toBe(
    '204',
  );
  return id;
};

beforeAll(async () => {
  api = await startTestApi();
  owner = await signUp(api, 'Owner');
});

beforeEach(async () => {
  await api.services.redis.flushdb();
  boardId = await createBoard(owner);
  listId = await createList('To do', 'V');
  cardId = await createCard('First', 'V');
});

afterAll(() => api.close());

describe('operations', () => {
  it('creates lists and cards in position order', async () => {
    await createList('Before', 'A');
    await createCard('Second', 'a');
    await createCard('Zeroth', 'B');
    const { lists, cards } = await snapshot(owner, boardId);
    expect(lists.map((list) => list.title)).toEqual(['Before', 'To do']);
    expect(cards.map((card) => card.title)).toEqual(['Zeroth', 'First', 'Second']);
  });

  it('renames the board and a list', async () => {
    await apply({ type: 'board.rename', payload: { name: 'Plans' } });
    await apply({ type: 'list.rename', payload: { id: listId, title: 'Doing' } });
    const { board, lists } = await snapshot(owner, boardId);
    expect([board.name, lists[0]?.title]).toEqual(['Plans', 'Doing']);
  });

  it('changes only the edited field and raises the version', async () => {
    await apply({ type: 'card.edit', payload: { id: cardId, description: 'Details' } });
    await apply({ type: 'card.edit', payload: { id: cardId, title: 'Renamed' } });
    expect((await snapshot(owner, boardId)).cards).toEqual([
      { id: cardId, listId, title: 'Renamed', description: 'Details', position: 'V', version: 3 },
    ]);
  });

  it('moves lists and cards', async () => {
    const done = await createList('Done', 'W');
    await apply({ type: 'list.move', payload: { id: done, position: 'A' } });
    await apply({ type: 'card.move', payload: { id: cardId, listId: done, position: 'k' } });
    const { lists, cards } = await snapshot(owner, boardId);
    expect(lists.map((list) => list.title)).toEqual(['Done', 'To do']);
    expect(cards[0]).toMatchObject({ listId: done, position: 'k', version: 2 });
  });

  it('hides archived cards and refuses to change them', async () => {
    await apply({ type: 'card.archive', payload: { id: cardId } });
    expect((await snapshot(owner, boardId)).cards).toEqual([]);
    const changes = [
      { type: 'card.edit', payload: { id: cardId, title: 'Late' } },
      { type: 'card.move', payload: { id: cardId, listId, position: 'W' } },
      { type: 'card.archive', payload: { id: cardId } },
    ] as const;
    for (const change of changes) expect(await apply(change)).toBe('409 archived');
  });

  it('hides an archived list with its cards and freezes both', async () => {
    const other = await createList('Other', 'W');
    const otherCard = await createCard('Other card', 'V', other);
    await apply({ type: 'list.archive', payload: { id: listId } });
    const { lists, cards } = await snapshot(owner, boardId);
    expect(lists.map((list) => list.id)).toEqual([other]);
    expect(cards.map((card) => card.id)).toEqual([otherCard]);

    const changes = [
      { type: 'list.rename', payload: { id: listId, title: 'Late' } },
      { type: 'card.edit', payload: { id: cardId, title: 'Late' } },
      { type: 'card.move', payload: { id: cardId, listId: other, position: 'W' } },
      { type: 'card.move', payload: { id: otherCard, listId, position: 'W' } },
      {
        type: 'card.create',
        payload: { id: randomUUID(), listId, title: 'Late', position: 'W' },
      },
    ] as const;
    for (const change of changes) expect(await apply(change)).toBe('409 archived');
  });

  it('cannot reach lists and cards on another board', async () => {
    const second = await createBoard(owner);
    const secondList = await createList('Second', 'V', second);
    const changes = [
      { type: 'card.edit', payload: { id: cardId, title: 'Stolen' } },
      { type: 'list.archive', payload: { id: listId } },
      { type: 'card.move', payload: { id: cardId, listId: secondList, position: 'V' } },
    ] as const;
    for (const change of changes) expect(await apply(change, second)).toBe('404 target_missing');
    expect(
      await apply({
        type: 'card.move',
        payload: { id: cardId, listId: secondList, position: 'V' },
      }),
    ).toBe('404 target_missing');
    expect((await snapshot(owner, boardId)).cards[0]?.title).toBe('First');
  });

  it('refuses an id that is already used', async () => {
    expect(
      await apply({ type: 'list.create', payload: { id: listId, title: 'Copy', position: 'W' } }),
    ).toBe('409 id_taken');
    expect(
      await apply({
        type: 'card.create',
        payload: { id: cardId, listId, title: 'Copy', position: 'W' },
      }),
    ).toBe('409 id_taken');
  });

  it('limits how fast one person can make changes', async () => {
    const [key] = await api.services.redis.keys(`rate:${CHANGES_PER_USER.name}:*`);
    await api.services.redis.set(key ?? '', CHANGES_PER_USER.max, 'KEEPTTL');
    const change = { type: 'list.archive', payload: { id: listId } } as const;
    expect(await apply(change)).toBe('429 too_many_attempts');
  });

  it('keeps every one of many edits made at the same time', async () => {
    const outcomes = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        apply({ type: 'card.edit', payload: { id: cardId, title: `Edit ${String(i)}` } }),
      ),
    );
    expect(new Set(outcomes)).toEqual(new Set(['204']));
    expect((await snapshot(owner, boardId)).cards[0]?.version).toBe(21);
  });
});
