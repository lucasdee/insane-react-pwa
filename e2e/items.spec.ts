import { expect, test } from './fixtures';
import { apiAs } from './support/api';
import { expectNoDialog, gotoItems, itemCard, openItem } from './support/items';

const NO_ACCESS = 'This item doesn’t exist, or you don’t have access to it.';

test.describe('creating items', () => {
  test('an empty list invites you to create your first item, which is then listed', async ({
    createUser,
    pageFor,
  }) => {
    const page = await pageFor(await createUser('alice'));
    await gotoItems(page);
    await expect(page.getByText('No items yet')).toBeVisible();

    await page.getByRole('link', { name: 'Create your first item' }).click();
    await page.getByLabel('Title').fill('Groceries');
    await page.getByLabel('Content').fill('Milk\nEggs');
    await page.getByRole('button', { name: 'Create item' }).click();

    await expect(page.getByText('Created “Groceries”')).toBeVisible();
    await expect(page).toHaveURL(/\/items$/);
    await expect(itemCard(page, 'Groceries')).toContainText('Milk');
    await page.reload();
    await expect(itemCard(page, 'Groceries')).toBeVisible();
  });

  test('the form checks title and content before sending', async ({ createUser, pageFor }) => {
    const page = await pageFor(await createUser('alice'));
    await page.goto('/items/new');

    await page.getByLabel('Title').fill('ab');
    await page.getByRole('button', { name: 'Create item' }).click();

    await expect(
      page.getByText('Please provide a title that is at least 3 characters long'),
    ).toBeVisible();
    await expect(
      page.getByText('Please provide content that is at least 3 characters long'),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/items\/new$/);
  });

  test('the newest item comes first', async ({ request, createUser, pageFor }) => {
    const alice = await createUser('alice');
    const api = await apiAs(request, alice);
    await api.createItem({ title: 'First', content: 'Older' });
    await api.createItem({ title: 'Second', content: 'Newer' });
    const page = await pageFor(alice);

    await gotoItems(page);

    await expect(page.getByRole('article').getByRole('heading')).toHaveText(['Second', 'First']);
  });
});

test.describe('editing and deleting items', () => {
  test('saving changes returns to the list, which shows them', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    await (await apiAs(request, alice)).createItem({ title: 'Groceries', content: 'Milk' });
    const page = await pageFor(alice);
    await gotoItems(page);
    await openItem(page, 'Groceries');
    await expect(page.getByLabel('Content')).toHaveValue('Milk');

    await page.getByLabel('Content').fill('Milk and eggs');
    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page.getByText('Saved “Groceries”')).toBeVisible();
    await expect(itemCard(page, 'Groceries')).toContainText('Milk and eggs');
  });

  test('deleting asks first, and Cancel keeps the item', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    await (await apiAs(request, alice)).createItem({ title: 'Groceries', content: 'Milk' });
    const page = await pageFor(alice);
    await gotoItems(page);
    await openItem(page, 'Groceries');

    await page.getByRole('button', { name: 'Delete' }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete “Groceries”?' });
    await expect(dialog.getByText('This can’t be undone.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expectNoDialog(page);
    await gotoItems(page);
    await expect(itemCard(page, 'Groceries')).toBeVisible();

    await openItem(page, 'Groceries');
    await page.getByRole('button', { name: 'Delete' }).click();
    await dialog.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByText('Deleted “Groceries”')).toBeVisible();
    await expect(page).toHaveURL(/\/items$/);
    await expect(page.getByText('No items yet')).toBeVisible();
  });
});

test.describe('another user', () => {
  test('neither lists your items nor opens them', async ({
    request,
    errors,
    createUser,
    pageFor,
  }) => {
    const [alice, bob] = await Promise.all([createUser('alice'), createUser('bob')]);
    const item = await (
      await apiAs(request, alice)
    ).createItem({ title: 'Alice’s item', content: 'Hers' });
    errors.allow(new RegExp(`^\\[bob\\] GET /items/${item.uuid} -> 403$`));
    const page = await pageFor(bob, 'bob');

    await gotoItems(page);
    await expect(page.getByText('No items yet')).toBeVisible();
    await page.goto(`/items/${item.uuid}`);

    await expect(page.getByText(NO_ACCESS)).toBeVisible();
    await expect(page.getByLabel('Title')).toHaveCount(0);
  });
});
