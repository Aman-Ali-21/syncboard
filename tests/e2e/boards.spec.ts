import { randomUUID } from 'node:crypto';
import { expect, test, type Browser, type Page } from '@playwright/test';

async function newPerson(browser: Browser, name: string, address = '/'): Promise<Page> {
  // A context of its own is a separate browser: no shared cookies.
  const page = await (await browser.newContext()).newPage();
  await page.goto(address);
  await page.getByRole('link', { name: 'Create an account' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(`${name.toLowerCase()}-${randomUUID()}@example.com`);
  await page.getByLabel('Password').fill('correct horse battery');
  await page.getByRole('button', { name: 'Create account' }).click();
  return page;
}

async function createBoard(page: Page, name: string, lists: string[]) {
  await page.getByLabel('New board name').fill(name);
  await page.getByRole('button', { name: 'Create board' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  for (const list of lists) {
    await page.getByLabel('New list name').fill(list);
    await page.getByRole('button', { name: 'Add list' }).click();
    await expect(page.getByRole('region', { name: list })).toBeVisible();
  }
}

async function addCard(page: Page, list: string, title: string) {
  await page.getByRole('button', { name: `Add a card to ${list}` }).click();
  await page.getByLabel('Card title').fill(title);
  await page.getByRole('button', { name: 'Add card' }).click();
  await expect(card(page, list, title)).toBeVisible();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
}

const card = (page: Page, list: string, title: string) =>
  page.getByRole('region', { name: list }).getByRole('button', { name: title, exact: true });

async function createInviteLink(owner: Page, role: 'editor' | 'viewer') {
  await owner.getByRole('button', { name: 'Members' }).click();
  await owner.getByLabel('They can join as').selectOption(role);
  await owner.getByRole('button', { name: 'Create invite link' }).click();
  const link = await owner.getByLabel('Invite link').inputValue();
  await owner.getByRole('button', { name: 'Close' }).click();
  return link;
}

test('an owner, an editor and a viewer share a board', async ({ browser }) => {
  const owner = await newPerson(browser, 'Olivia');
  await createBoard(owner, 'Launch plan', ['To do', 'Done']);
  await addCard(owner, 'To do', 'Write copy');

  const editorLink = await createInviteLink(owner, 'editor');
  const editor = await newPerson(browser, 'Edgar', editorLink);
  await editor.getByRole('button', { name: 'Join board' }).click();
  await expect(editor.getByRole('heading', { name: 'Launch plan' })).toBeVisible();
  await expect(editor.getByRole('button', { name: 'Rename' })).toHaveCount(0);

  await editor.getByRole('button', { name: 'Move Write copy' }).click();
  await editor.getByLabel('List', { exact: true }).selectOption('Done');
  await editor.getByRole('button', { name: 'Move card' }).click();
  await expect(card(editor, 'Done', 'Write copy')).toBeVisible();

  const viewer = await newPerson(browser, 'Vera', await createInviteLink(owner, 'viewer'));
  await viewer.getByRole('button', { name: 'Join board' }).click();
  await expect(viewer.getByText('View only')).toBeVisible();
  await expect(card(viewer, 'Done', 'Write copy')).toBeVisible();
  await expect(viewer.getByRole('button', { name: /Add|Edit|Move|Rename/ })).toHaveCount(0);

  // Hiding buttons is not protection. The server must refuse the viewer too.
  const boardId = new URL(viewer.url()).pathname.split('/').at(-1) ?? '';
  const refused = await viewer.request.post(`/boards/${boardId}/ops`, {
    headers: { origin: new URL(viewer.url()).origin },
    data: { opId: randomUUID(), type: 'board.rename', payload: { name: 'Taken over' } },
  });
  expect(refused.status()).toBe(403);

  // The editor's link was used, so nobody else can join with it.
  await viewer.goto(editorLink);
  await viewer.getByRole('button', { name: 'Join board' }).click();
  await expect(viewer.getByRole('alert')).toContainText('already used');

  await owner.reload();
  await expect(card(owner, 'Done', 'Write copy')).toBeVisible();
  await owner.getByRole('button', { name: 'Members' }).click();
  await owner.getByRole('button', { name: 'Remove Edgar' }).click();
  await owner.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(owner.getByText('Edgar')).toHaveCount(0);
  await editor.reload();
  await expect(editor.getByRole('heading', { name: 'Board not found' })).toBeVisible();
});

test('a card can be moved with the keyboard on a 360 px screen', async ({ browser }) => {
  const page = await newPerson(browser, 'Kim');
  await page.setViewportSize({ width: 360, height: 640 });
  await createBoard(page, 'Small screen', ['To do', 'Done']);
  await addCard(page, 'To do', 'Call the bank');

  const move = page.getByRole('button', { name: 'Move Call the bank' });
  await move.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(move).toBeFocused();

  await page.keyboard.press('Enter');
  await page.getByLabel('List', { exact: true }).focus();
  await page.keyboard.press('D');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(card(page, 'Done', 'Call the bank')).toBeVisible();

  const overflows = await page.evaluate<boolean>(
    'document.documentElement.scrollWidth > window.innerWidth',
  );
  expect(overflows).toBe(false);
});
