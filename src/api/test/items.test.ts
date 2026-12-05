import { beforeEach, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { createItem, deleteItem, getItem, listItems, updateItem } from '../items';
import { ApiError } from '../errors';
import { server } from '../../test/server';
import { NO_ACCESS, api, mockApi, seedItem } from '../../test/handlers';

beforeEach(() => {
  mockApi.session = true;
});

describe('listItems', () => {
  it('returns the user’s items, newest first', async () => {
    const older = seedItem({ createdAt: '2026-01-01T00:00:00.000Z' });
    const newer = seedItem({ createdAt: '2026-02-01T00:00:00.000Z' });

    expect(await listItems()).toEqual([newer, older]);
  });
});

describe('createItem', () => {
  it('posts the item and returns it as created', async () => {
    const item = await createItem({ title: 'Plan', content: 'Do things' });

    expect(item).toMatchObject({ title: 'Plan', content: 'Do things' });
    expect(mockApi.items).toEqual([item]);
  });
});

describe('getItem', () => {
  it('returns the item', async () => {
    const item = seedItem({ title: 'Groceries' });

    expect(await getItem(item.uuid)).toEqual(item);
  });

  it('encodes the uuid', async () => {
    let path = '';
    server.use(
      http.get(api('/items/:itemUuid'), ({ request }) => {
        path = new URL(request.url).pathname;
        return HttpResponse.json({});
      }),
    );

    await getItem('a/b');

    expect(path).toBe('/items/a%2Fb');
  });

  it('rejects with the API’s 403 for an item that isn’t the user’s', async () => {
    await expect(getItem('not-mine')).rejects.toEqual(new ApiError(403, NO_ACCESS));
  });
});

describe('updateItem', () => {
  it('sends only the given fields and returns the changed item', async () => {
    const item = seedItem({ title: 'Groceries', content: 'Milk' });

    const updated = await updateItem(item.uuid, { content: 'Milk and eggs' });

    expect(updated).toMatchObject({ title: 'Groceries', content: 'Milk and eggs' });
  });
});

describe('deleteItem', () => {
  it('deletes the item', async () => {
    const item = seedItem();

    await deleteItem(item.uuid);

    expect(mockApi.items).toEqual([]);
  });
});
