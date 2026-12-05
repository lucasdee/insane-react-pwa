import { authFetch } from './session';
import type { Item, ItemCreateRequest, ItemUpdateRequest } from './types';

const itemPath = (itemUuid: string) => `/items/${encodeURIComponent(itemUuid)}`;

/** The signed-in user's items, newest first. */
export const listItems = () => authFetch<Item[]>('/items');

export const createItem = (body: ItemCreateRequest) =>
  authFetch<Item>('/items', { method: 'POST', body });

/** One of the signed-in user's items. Someone else's, or a missing one, is a 403. */
export const getItem = (itemUuid: string) => authFetch<Item>(itemPath(itemUuid));

/** Changes an item's title and content; fields left out stay as they are. */
export const updateItem = (itemUuid: string, body: ItemUpdateRequest) =>
  authFetch<Item>(itemPath(itemUuid), { method: 'PATCH', body });

export const deleteItem = (itemUuid: string) =>
  authFetch<void>(itemPath(itemUuid), { method: 'DELETE' });
