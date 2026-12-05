import { expect, type Page } from '@playwright/test';

/** Opens the item list from the app bar, as a user would. */
export const gotoItems = async (page: Page) => {
  await page.goto('/profile');
  await page.getByRole('banner').getByRole('link', { name: 'Items' }).click();
  await expect(page.getByRole('heading', { name: 'My items' })).toBeVisible();
};

/** The item's card in the list. */
export const itemCard = (page: Page, title: string) =>
  page.getByRole('article', { name: title, exact: true });

/** Opens the item from its card in the list. */
export const openItem = async (page: Page, title: string) => {
  await itemCard(page, title).getByRole('link').click();
  await expect(page.getByRole('heading', { name: 'Edit item' })).toBeVisible();
};

/** The dialog that asks before unsaved changes are discarded. */
export const unsavedDialog = (page: Page) =>
  page.getByRole('dialog', { name: 'Discard unsaved changes?' });

/** Waits until no dialog is open. */
export const expectNoDialog = (page: Page) => expect(page.getByRole('dialog')).toHaveCount(0);
