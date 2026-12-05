import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import { NO_ACCESS, api, mockApi, seedItem } from '../../test/handlers';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { ItemCreateRequest, ItemUpdateRequest } from '../../api/types';

beforeEach(() => {
  mockApi.session = true;
});

const location = () => screen.getByTestId('location');
const title = () => screen.getByLabelText('Title');
const content = () => screen.getByLabelText('Content');
const unsavedDialog = () => screen.findByRole('dialog', { name: 'Discard unsaved changes?' });
const noDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

/** Records the bodies sent with `method` to `path`; the default handler still answers. */
const capture = <T,>(method: 'post' | 'patch', path: string) => {
  const bodies: T[] = [];
  server.use(
    http[method](api(path), async ({ request }) => {
      bodies.push((await request.clone().json()) as T);
      return undefined;
    }),
  );
  return bodies;
};

describe('ItemEditorPage for a new item', () => {
  const renderNew = async () => {
    const result = renderWithProviders(<AppRoutes />, { route: '/items/new' });
    await screen.findByRole('heading', { name: 'New item' });
    return result;
  };

  const create = () => screen.getByRole('button', { name: 'Create item' });

  it('checks the fields before sending anything', async () => {
    const bodies = capture<ItemCreateRequest>('post', '/items');
    const { user } = await renderNew();

    await user.click(create());

    expect(screen.getByText(/title that is at least 3/)).toBeInTheDocument();
    expect(screen.getByText(/content that is at least 3/)).toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it('clears a field’s error once it is edited', async () => {
    const { user } = await renderNew();
    await user.click(create());

    await user.type(title(), 'P');

    expect(screen.queryByText(/title that is at least 3/)).not.toBeInTheDocument();
    expect(screen.getByText(/content that is at least 3/)).toBeInTheDocument();
  });

  it('creates the item, trimmed, and returns to the list with a confirmation', async () => {
    const bodies = capture<ItemCreateRequest>('post', '/items');
    const { user } = await renderNew();

    await user.type(title(), '  Weekend plan ');
    await user.type(content(), 'Hike{Enter}Read  ');
    await user.click(create());

    expect(await screen.findByText('Created “Weekend plan”')).toBeInTheDocument();
    expect(location()).toHaveTextContent(/^\/items$/);
    expect(await screen.findByRole('article', { name: 'Weekend plan' })).toBeInTheDocument();
    expect(bodies).toEqual([{ title: 'Weekend plan', content: 'Hike\nRead' }]);
    await noDialog();
  });

  it('shows field errors from the API on the fields', async () => {
    server.use(
      http.post(api('/items'), () =>
        HttpResponse.json(
          { message: 'Validation failed', details: { 'body.title': { message: 'From the API' } } },
          { status: 422 },
        ),
      ),
    );
    const { user } = await renderNew();

    await user.type(title(), 'Plan');
    await user.type(content(), 'Things');
    await user.click(create());

    expect(await screen.findByText('From the API')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows other errors above the form and keeps what was entered', async () => {
    server.use(http.post(api('/items'), () => HttpResponse.error()));
    const { user } = await renderNew();

    await user.type(title(), 'Plan');
    await user.type(content(), 'Things');
    await user.click(create());

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server');
    expect(location()).toHaveTextContent('/items/new');
    expect(title()).toHaveValue('Plan');
  });

  it('goes back to the list on Cancel without asking when nothing was entered', async () => {
    const { user } = await renderNew();

    await user.click(screen.getByRole('link', { name: 'Cancel' }));

    expect(await screen.findByRole('heading', { name: 'My items' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks before discarding what was entered, and keeps it on Keep editing', async () => {
    const { user } = await renderNew();
    await user.type(title(), 'Draft');

    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    await user.click(within(await unsavedDialog()).getByRole('button', { name: 'Keep editing' }));

    await noDialog();
    expect(title()).toHaveValue('Draft');
    expect(location()).toHaveTextContent('/items/new');

    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    await user.click(
      within(await unsavedDialog()).getByRole('button', { name: 'Discard changes' }),
    );

    expect(await screen.findByRole('heading', { name: 'My items' })).toBeInTheDocument();
  });

  it('does not count spaces alone as changes', async () => {
    const { user } = await renderNew();
    await user.type(title(), '   ');

    await user.click(screen.getByRole('link', { name: 'Cancel' }));

    expect(await screen.findByRole('heading', { name: 'My items' })).toBeInTheDocument();
  });
});

describe('ItemEditorPage for an existing item', () => {
  const renderEdit = async (itemUuid: string) => {
    const result = renderWithProviders(<AppRoutes />, { route: `/items/${itemUuid}` });
    await screen.findByRole('heading', { name: 'Edit item' });
    return result;
  };

  const save = () => screen.getByRole('button', { name: 'Save changes' });

  it('shows a spinner, then the item in the form', async () => {
    const item = seedItem({ title: 'Groceries', content: 'Milk' });
    renderWithProviders(<AppRoutes />, { route: `/items/${item.uuid}` });

    expect(await screen.findByRole('progressbar', { name: 'Loading item' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Edit item' })).toBeInTheDocument();
    expect(title()).toHaveValue('Groceries');
    expect(content()).toHaveValue('Milk');
  });

  it('saves the changes and returns to the list with a confirmation', async () => {
    const item = seedItem({ title: 'Groceries', content: 'Milk' });
    const bodies = capture<ItemUpdateRequest>('patch', `/items/${item.uuid}`);
    const { user } = await renderEdit(item.uuid);

    await user.type(content(), ' and eggs ');
    await user.click(save());

    expect(await screen.findByText('Saved “Groceries”')).toBeInTheDocument();
    expect(location()).toHaveTextContent(/^\/items$/);
    expect(bodies).toEqual([{ title: 'Groceries', content: 'Milk and eggs' }]);
    expect(await screen.findByRole('article', { name: 'Groceries' })).toHaveTextContent(
      'Milk and eggs',
    );
  });

  it.each([
    ['403', 403],
    ['404', 404],
  ])('says so on a %s, without telling a missing item from someone else’s', async (_, status) => {
    server.use(
      http.get(api('/items/:itemUuid'), () =>
        HttpResponse.json({ message: NO_ACCESS }, { status }),
      ),
    );
    renderWithProviders(<AppRoutes />, { route: '/items/not-mine' });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This item doesn’t exist, or you don’t have access to it.',
    );
    expect(screen.queryByLabelText('Title')).not.toBeInTheDocument();
  });

  it('shows other load errors with a retry button', async () => {
    const item = seedItem({ title: 'Groceries' });
    server.use(http.get(api('/items/:itemUuid'), () => HttpResponse.error(), { once: true }));
    const { user } = renderWithProviders(<AppRoutes />, { route: `/items/${item.uuid}` });

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the item.');
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('heading', { name: 'Edit item' })).toBeInTheDocument();
    expect(title()).toHaveValue('Groceries');
  });

  it('asks before the top bar leaves with changes, and keeps them on Keep editing', async () => {
    const item = seedItem({ title: 'Groceries' });
    const { user } = await renderEdit(item.uuid);
    await user.type(title(), ' and more');

    await user.click(screen.getByRole('link', { name: 'Items' }));
    await user.click(within(await unsavedDialog()).getByRole('button', { name: 'Keep editing' }));

    await noDialog();
    expect(title()).toHaveValue('Groceries and more');
    expect(location()).toHaveTextContent(`/items/${item.uuid}`);
  });

  it('does not ask once the changes are undone', async () => {
    const item = seedItem({ title: 'Groceries' });
    const { user } = await renderEdit(item.uuid);
    await user.type(title(), 'X');
    await user.type(title(), '{Backspace}');

    await user.click(screen.getByRole('link', { name: 'Items' }));

    expect(await screen.findByRole('heading', { name: 'My items' })).toBeInTheDocument();
  });

  it('has the browser ask before a reload or a closed tab loses the changes', async () => {
    const item = seedItem({ title: 'Groceries' });
    const { user } = await renderEdit(item.uuid);
    const unload = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(unload()).toBe(false);

    await user.type(title(), ' and more');

    expect(unload()).toBe(true);
  });

  it('keeps the changes and keeps asking when saving fails without a connection', async () => {
    const item = seedItem({ title: 'Groceries' });
    server.use(http.patch(api('/items/:itemUuid'), () => HttpResponse.error()));
    const { user } = await renderEdit(item.uuid);
    await user.type(title(), ' and more');

    await user.click(save());

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server');
    expect(title()).toHaveValue('Groceries and more');
    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    expect(await unsavedDialog()).toBeInTheDocument();
  });

  it('shows the API’s message when the item is gone by the time it is saved', async () => {
    const item = seedItem({ title: 'Groceries' });
    const { user } = await renderEdit(item.uuid);
    mockApi.items = [];
    await user.type(title(), ' and more');

    await user.click(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(NO_ACCESS);
    expect(title()).toHaveValue('Groceries and more');
  });
});

describe('ItemEditorPage deleting', () => {
  const renderEdit = async (itemUuid: string) => {
    const result = renderWithProviders(<AppRoutes />, { route: `/items/${itemUuid}` });
    await screen.findByRole('heading', { name: 'Edit item' });
    return result;
  };

  const openDeleteDialog = async (user: Awaited<ReturnType<typeof renderEdit>>['user']) => {
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    return screen.getByRole('dialog', { name: 'Delete “Groceries”?' });
  };

  it('deletes the item after confirming, then returns to the list', async () => {
    const item = seedItem({ title: 'Groceries' });
    const { user } = await renderEdit(item.uuid);

    const dialog = await openDeleteDialog(user);
    expect(dialog).toHaveTextContent('This can’t be undone.');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Deleted “Groceries”')).toBeInTheDocument();
    expect(location()).toHaveTextContent(/^\/items$/);
    expect(await screen.findByText('No items yet')).toBeInTheDocument();
    expect(mockApi.items).toEqual([]);
  });

  it('does not ask about unsaved changes when deleting', async () => {
    const item = seedItem({ title: 'Groceries' });
    const { user } = await renderEdit(item.uuid);
    await user.type(title(), ' and more');

    const dialog = await openDeleteDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Deleted “Groceries”')).toBeInTheDocument();
    expect(
      screen.queryByRole('dialog', { name: 'Discard unsaved changes?' }),
    ).not.toBeInTheDocument();
  });

  it('keeps the item when deleting is cancelled', async () => {
    const item = seedItem({ title: 'Groceries' });
    const { user } = await renderEdit(item.uuid);

    const dialog = await openDeleteDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await noDialog();
    expect(mockApi.items).toEqual([item]);
    expect(location()).toHaveTextContent(`/items/${item.uuid}`);
  });

  it('shows why deleting failed in the dialog', async () => {
    const item = seedItem({ title: 'Groceries' });
    const { user } = await renderEdit(item.uuid);
    mockApi.items = [];

    const dialog = await openDeleteDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(NO_ACCESS);
    expect(location()).toHaveTextContent(`/items/${item.uuid}`);
  });
});
