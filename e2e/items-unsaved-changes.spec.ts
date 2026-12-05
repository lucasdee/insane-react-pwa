import { expect, test } from './fixtures';
import { apiAs } from './support/api';
import { expectNoDialog, gotoItems, itemCard, openItem, unsavedDialog } from './support/items';

const TITLE = 'Groceries';

test.describe('the item editor', () => {
  test('asks before the browser’s Back button discards an edit', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const item = await (await apiAs(request, alice)).createItem({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    await gotoItems(page);
    await openItem(page, TITLE);

    await page.getByLabel('Content').fill('Milk and eggs');
    await page.goBack();

    await unsavedDialog(page).getByRole('button', { name: 'Keep editing' }).click();
    await expectNoDialog(page);
    await expect(page).toHaveURL(new RegExp(`/items/${item.uuid}$`));
    await expect(page.getByLabel('Content')).toHaveValue('Milk and eggs');

    await page.goBack();
    await unsavedDialog(page).getByRole('button', { name: 'Discard changes' }).click();

    await expect(page.getByRole('heading', { name: 'My items' })).toBeVisible();
    await expect(itemCard(page, TITLE)).toContainText('Milk');
    await expect(itemCard(page, TITLE)).not.toContainText('eggs');
  });

  test('lets the user leave at once when nothing was changed, and after saving', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    await (await apiAs(request, alice)).createItem({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    await gotoItems(page);
    await openItem(page, TITLE);

    await page.getByRole('link', { name: 'Cancel' }).click();
    await expect(page.getByRole('heading', { name: 'My items' })).toBeVisible();
    await expectNoDialog(page);

    await openItem(page, TITLE);
    await page.getByLabel('Content').fill('Bread');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(`Saved “${TITLE}”`)).toBeVisible();
    await expectNoDialog(page);
  });

  test('has the browser ask before closing the tab with an edit', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    await (await apiAs(request, alice)).createItem({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    await gotoItems(page);
    await openItem(page, TITLE);
    await page.getByLabel('Content').fill('Milk and eggs');

    const prompt = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    const dialog = await prompt;

    expect(dialog.type()).toBe('beforeunload');
    await dialog.accept();
  });

  test('keeps an edit while the connection drops and comes back, then saves it', async ({
    request,
    createUser,
    pageFor,
    errors,
  }) => {
    // The save tried while offline never reaches the API.
    errors.allow(/request failed: PATCH \S+\/items\/\S+ net::ERR_INTERNET_DISCONNECTED$/);
    const alice = await createUser('alice');
    await (await apiAs(request, alice)).createItem({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    await gotoItems(page);
    await openItem(page, TITLE);
    await page.getByLabel('Content').fill('Milk and eggs');
    const offline = page.getByRole('alert').filter({ hasText: 'You’re offline.' });

    await page.context().setOffline(true);
    await expect(offline).toBeVisible();
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Cannot reach the server.', { exact: false })).toBeVisible();
    await expect(page.getByLabel('Content')).toHaveValue('Milk and eggs');

    await page.context().setOffline(false);
    await expect(offline).toHaveCount(0);
    await expect(page.getByLabel('Content')).toHaveValue('Milk and eggs');
    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page.getByText(`Saved “${TITLE}”`)).toBeVisible();
    await expect(itemCard(page, TITLE)).toContainText('Milk and eggs');
  });
});

test.describe('a new item', () => {
  test('asks before the top bar discards what was entered', async ({ createUser, pageFor }) => {
    const page = await pageFor(await createUser('alice'));
    await gotoItems(page);
    await page.getByRole('link', { name: 'New item' }).click();

    await page.getByLabel('Title').fill('Draft');
    await page.getByRole('banner').getByRole('link', { name: 'Items' }).click();

    await unsavedDialog(page).getByRole('button', { name: 'Keep editing' }).click();
    await expectNoDialog(page);
    await expect(page.getByLabel('Title')).toHaveValue('Draft');

    await page.getByRole('banner').getByRole('link', { name: 'Items' }).click();
    await unsavedDialog(page).getByRole('button', { name: 'Discard changes' }).click();

    await expect(page).toHaveURL(/\/items$/);
    await expect(page.getByText('No items yet')).toBeVisible();
  });
});

test.describe('logging out', () => {
  test('asks first with unsaved changes, and keeps them on Keep editing', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const item = await (await apiAs(request, alice)).createItem({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    await gotoItems(page);
    await openItem(page, TITLE);
    await page.getByLabel('Content').fill('Milk and eggs');
    const logOut = page.getByRole('button', { name: 'Log out' });

    await logOut.click();
    await unsavedDialog(page).getByRole('button', { name: 'Keep editing' }).click();
    await expectNoDialog(page);
    await expect(page).toHaveURL(new RegExp(`/items/${item.uuid}$`));
    await expect(page.getByLabel('Content')).toHaveValue('Milk and eggs');

    await logOut.click();
    await unsavedDialog(page).getByRole('button', { name: 'Discard and log out' }).click();

    await expect(page.getByRole('link', { name: 'Register' })).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  });
});
