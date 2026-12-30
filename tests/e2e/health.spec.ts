import { expect, test } from '@playwright/test';

test('the status page reports every service as running', async ({ page }) => {
  await page.goto('/status');
  await expect(page.getByRole('heading', { name: 'All services running' })).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveText([
    /Server\s*Up/,
    /Postgres\s*Up/,
    /Redis\s*Up/,
  ]);
});
