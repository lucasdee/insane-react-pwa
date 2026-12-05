import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { apiAs } from './support/api';
import { fillLoginForm } from './support/auth';
import { gotoItems, itemCard } from './support/items';

const NOTICE = 'Your account and your items have been deleted.';

/** Opens the profile page's "Delete account" dialog. */
const openDeleteDialog = async (page: Page) => {
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Delete account' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Delete your account?' })).toBeVisible();
  return dialog;
};

/** Opens the dialog, enters the password and confirms. Returns the dialog. */
const deleteAccountInUi = async (page: Page, password: string) => {
  const dialog = await openDeleteDialog(page);
  await dialog.getByLabel('Password').fill(password);
  await dialog.getByRole('button', { name: 'Delete account' }).click();
  return dialog;
};

test.describe('the delete dialog', () => {
  test('says what is deleted, and needs your password', async ({ createUser, pageFor }) => {
    const page = await pageFor(await createUser('alice'));

    const dialog = await openDeleteDialog(page);
    await expect(dialog.getByText('your items,')).toBeVisible();
    await expect(dialog.getByText('This can’t be undone.')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Delete account' })).toBeDisabled();

    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test('a wrong password keeps the account and its items', async ({
    request,
    errors,
    createUser,
    pageFor,
  }) => {
    errors.allow(/^\[alice\] DELETE \/users\/me -> 403$/);
    const alice = await createUser('alice');
    await (await apiAs(request, alice)).createItem({ title: 'Groceries', content: 'Milk' });
    const page = await pageFor(alice, 'alice');

    const dialog = await deleteAccountInUi(page, 'not-my-password');

    await expect(dialog.getByRole('alert').getByText('Incorrect password')).toBeVisible();
    await expect(page).toHaveURL(/\/profile$/);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    await gotoItems(page);
    await expect(itemCard(page, 'Groceries')).toBeVisible();
  });
});

test.describe('deleting your account', () => {
  test('signs you out for good', async ({ errors, createUser, pageFor }) => {
    errors.allow(/POST \/auth\/login -> 401$/);
    const alice = await createUser('alice');
    const page = await pageFor(alice);

    await deleteAccountInUi(page, alice.password);

    await expect(page.getByText(NOTICE)).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();

    // A reload starts without a session: the refresh cookie went with the account.
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login$/);
    await fillLoginForm(page, alice.username, alice.password);
    await expect(page.getByText('Invalid username or password.')).toBeVisible();
  });

  test('leaves other users’ items alone', async ({ request, createUser, pageFor }) => {
    const [alice, bob] = await Promise.all([createUser('alice'), createUser('bob')]);
    await (await apiAs(request, alice)).createItem({ title: 'Alice’s item', content: 'Hers' });
    await (await apiAs(request, bob)).createItem({ title: 'Bob’s item', content: 'His' });

    const page = await pageFor(alice, 'alice');
    await deleteAccountInUi(page, alice.password);
    await expect(page.getByText(NOTICE)).toBeVisible();

    const bobPage = await pageFor(bob, 'bob');
    await gotoItems(bobPage);
    await expect(bobPage.getByRole('article')).toHaveCount(1);
    await expect(itemCard(bobPage, 'Bob’s item')).toBeVisible();
  });
});
