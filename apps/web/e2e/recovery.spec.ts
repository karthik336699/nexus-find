import { test, expect } from '@playwright/test';

test('ownership verification and PII-safe chat workflow', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Find What Matters.' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Explainable Match Breakdown' })).toBeVisible();

  await page.locator('.tabs button').nth(1).evaluate((element: HTMLElement) => element.click());
  await page.getByPlaceholder('Your private answer').fill('A silver star sticker is near the hinge');
  await expect(page.getByRole('button', { name: 'Verify ownership', exact: true })).toBeEnabled();
  await page.locator('.actions button.primary').evaluate((element: HTMLElement) => element.click());
  await expect(page.getByText('Ownership verified')).toBeVisible({ timeout: 10000 });

  await page.locator('.tabs button').nth(2).evaluate((element: HTMLElement) => element.click());
  await page.getByPlaceholder('Write a safe message…').fill('Meet near reception at owner@example.com');
  await page.locator('.chat-send button').evaluate((element: HTMLElement) => element.click());
  await expect(page.getByText(/email masked/)).toBeVisible();
});

test('item reporting and item explorer work', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.querySelector('.report-button')?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await expect(page.getByRole('heading', { name: 'Report an item' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Title' }).fill('Test silver laptop');
  await page.getByRole('textbox', { name: 'Description' }).fill('Test description for a silver laptop');
  await page.getByRole('button', { name: 'Submit report' }).evaluate((element: HTMLElement) => element.click());
  await expect(page.getByRole('heading', { name: 'Item explorer' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Test silver laptop/ }).first()).toBeVisible();
});

test('notifications and profile controls open', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Notifications' }).evaluate((element: HTMLElement) => element.click());
  await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).evaluate((element: HTMLElement) => element.click());
  await page.getByRole('button', { name: 'Profile' }).evaluate((element: HTMLElement) => element.click());
  await expect(page.getByRole('heading', { name: 'Your profile' })).toBeVisible();
});
