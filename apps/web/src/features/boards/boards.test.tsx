import { screen, within } from '@testing-library/react';
import type { Role, Snapshot } from '@syncboard/protocol';
import { afterEach, describe, expect, it } from 'vitest';
import { ANN, closeApp, failure, noContent, openApp } from '../../testing/app';

afterEach(closeApp);

const id = (n: number) => `0198a000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const BOARD = id(1);
const [TODO, DONE] = [id(2), id(3)];
const card = (n: number, listId: string, title: string, position: string, description = '') => ({
  id: id(n),
  listId,
  title,
  description,
  position,
  version: 1,
});

const snapshotFor = (role: Role): Snapshot => ({
  board: { id: BOARD, name: 'Launch', role },
  lists: [
    { id: TODO, title: 'To do', position: 'V' },
    { id: DONE, title: 'Done', position: 'W' },
  ],
  cards: [
    card(4, TODO, 'Write copy', 'V', 'Two pages'),
    card(5, TODO, 'Book venue', 'W'),
    card(6, DONE, 'Pick date', 'V'),
  ],
});

const OPS = `POST /boards/${BOARD}/ops`;
const SNAPSHOT = `GET /boards/${BOARD}/snapshot`;
const openBoard = (role: Role, ops = noContent) =>
  openApp(`/b/${BOARD}`, {
    'GET /auth/me': () => Response.json(ANN),
    [SNAPSHOT]: () => Response.json(snapshotFor(role)),
    [OPS]: ops,
  });

describe('board list', () => {
  const me = { 'GET /auth/me': () => Response.json(ANN) };

  it('shows a loading state, then your boards with your role', async () => {
    let answer: (response: Response) => void = () => undefined;
    openApp('/', {
      ...me,
      'GET /boards': () => new Promise<Response>((resolve) => (answer = resolve)),
    });
    await screen.findByRole('heading', { name: 'Your boards' });
    expect(screen.getByRole('status').textContent).toBe('Loading…');
    answer(Response.json([{ id: BOARD, name: 'Launch', role: 'viewer' }]));
    const link = await screen.findByRole('link', { name: /Launch\s*Viewer/ });
    expect(link.getAttribute('href')).toBe(`/b/${BOARD}`);
  });

  it('explains what to do without boards', async () => {
    openApp('/', { ...me, 'GET /boards': () => Response.json([]) });
    expect(await screen.findByText(/You have no boards yet/)).toBeTruthy();
  });

  it('recovers from an error', async () => {
    const { user, server } = openApp('/', {
      ...me,
      'GET /boards': () => Promise.reject(new TypeError('Failed to fetch')),
    });
    expect((await screen.findByRole('alert')).textContent).toMatch(/Could not reach SyncBoard/);
    server.set('GET /boards', () => Response.json([]));
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/You have no boards yet/)).toBeTruthy();
  });
});

describe('board', () => {
  it('shows viewers the content but no way to change it', async () => {
    const { user } = openBoard('viewer');
    await screen.findByRole('heading', { name: 'Launch' });
    expect(screen.queryByRole('textbox')).toBe(null);
    const names = () => screen.getAllByRole('button').map((button) => button.textContent);
    expect(names()).toEqual(['Members', 'Write copyTwo pages', 'Book venue', 'Pick date']);

    await user.click(screen.getByRole('button', { name: /Write copy/ }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByText('Two pages')).toBeTruthy();
    expect(dialog.getAllByRole('button').map((button) => button.textContent)).toEqual(['Close']);
  });

  it('lets owners rename the board, but not editors', async () => {
    openBoard('editor');
    await screen.findByRole('heading', { name: 'Launch' });
    expect(screen.queryByRole('button', { name: 'Rename' })).toBe(null);
    closeApp();
    openBoard('owner');
    expect(await screen.findByRole('button', { name: 'Rename' })).toBeTruthy();
  });

  it('sends only the field that was edited', async () => {
    const { user, bodiesOf } = openBoard('editor');
    await user.click(await screen.findByRole('button', { name: /^Write copy/ }));
    const title = screen.getByLabelText('Title');
    await user.clear(title);
    await user.type(title, 'Write text');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await expect.poll(() => screen.queryByRole('dialog')).toBe(null);
    expect(bodiesOf(OPS)).toEqual([
      {
        opId: expect.any(String) as string,
        type: 'card.edit',
        payload: { id: id(4), title: 'Write text' },
      },
    ]);
  });

  it('moves a card to a chosen place in another list', async () => {
    const { user, bodiesOf } = openBoard('editor');
    await user.click(await screen.findByRole('button', { name: 'Move Write copy' }));
    await user.selectOptions(screen.getByLabelText('List'), 'Done');
    await user.selectOptions(screen.getByLabelText('Position'), '1: before “Pick date”');
    await user.click(screen.getByRole('button', { name: 'Move card' }));
    await expect.poll(() => bodiesOf(OPS).length).toBe(1);
    const [{ type, payload }] = bodiesOf(OPS) as [
      { type: string; payload: { listId: string; position: string } },
    ];
    expect([type, payload.listId]).toEqual(['card.move', DONE]);
    expect(payload.position < 'V').toBe(true);
  });

  it('explains when someone else archived the card first, and shows the new state', async () => {
    const message = 'This card is archived and can no longer be changed.';
    const { user, server } = openBoard('editor', () => failure(409, 'archived', message));
    await user.click(await screen.findByRole('button', { name: /^Write copy/ }));
    await user.type(screen.getByLabelText('Title'), '!');
    const next = snapshotFor('editor');
    server.set(SNAPSHOT, () => Response.json({ ...next, cards: next.cards.slice(1) }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByRole('alert')).textContent).toContain(message);
    expect(screen.queryByRole('dialog')).toBe(null);
    expect(screen.queryByText('Write copy')).toBe(null);
  });

  it('keeps your text when a change could not be sent', async () => {
    const { user } = openBoard('editor', () => {
      throw new TypeError('Failed to fetch');
    });
    await user.click(await screen.findByRole('button', { name: /^Book venue/ }));
    await user.type(screen.getByLabelText('Title'), ' today');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Could not reach SyncBoard/);
    expect(screen.getByLabelText('Title')).toHaveProperty('value', 'Book venue today');
  });

  it('says so when the board does not exist or is not yours', async () => {
    openApp(`/b/${BOARD}`, {
      'GET /auth/me': () => Response.json(ANN),
      [SNAPSHOT]: () => failure(404, 'not_found', 'Not found.'),
    });
    expect(await screen.findByRole('heading', { name: 'Board not found' })).toBeTruthy();
  });
});
