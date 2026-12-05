import { beforeEach, describe, expect, it } from 'vitest';
import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import {
  itemKey,
  itemsKey,
  useCreateItem,
  useDeleteItem,
  useItemQuery,
  useItemsQuery,
  useUpdateItem,
} from '../useItems';
import { mockApi, seedItem } from '../../test/handlers';
import { createTestQueryClient } from '../../test/renderWithProviders';
import type { Item } from '../../api/types';

let queryClient: QueryClient;

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

beforeEach(() => {
  mockApi.session = true;
  queryClient = createTestQueryClient();
});

describe('item query keys', () => {
  it('start an item’s key with the list’s, so refetching the list refetches open items', () => {
    expect(itemKey('abc')).toEqual([...itemsKey, 'abc']);
  });
});

describe('useItemsQuery', () => {
  it('loads the user’s items', async () => {
    const item = seedItem({ title: 'Groceries' });

    const { result } = renderHook(() => useItemsQuery(), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual([item]));
  });
});

describe('useItemQuery', () => {
  it('loads one item', async () => {
    const item = seedItem({ title: 'Groceries' });

    const { result } = renderHook(() => useItemQuery(item.uuid), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual(item));
  });
});

describe('item mutations', () => {
  /** Puts the list and the item in the cache, as pages showing them would. */
  const cacheItem = async (item: Item) => {
    await queryClient.fetchQuery({ queryKey: itemsKey, queryFn: () => [item] });
    await queryClient.fetchQuery({ queryKey: itemKey(item.uuid), queryFn: () => item });
  };

  it('useCreateItem creates an item and marks the list stale', async () => {
    const existing = seedItem();
    await cacheItem(existing);
    const { result } = renderHook(() => useCreateItem(), { wrapper });

    await act(() => result.current.mutateAsync({ title: 'New', content: 'Things' }));

    expect(mockApi.items).toHaveLength(2);
    expect(queryClient.getQueryState(itemsKey)?.isInvalidated).toBe(true);
  });

  it('useUpdateItem saves the changes and marks the list and the item stale', async () => {
    const item = seedItem({ title: 'Before' });
    await cacheItem(item);
    const { result } = renderHook(() => useUpdateItem(), { wrapper });

    await act(() =>
      result.current.mutateAsync({ itemUuid: item.uuid, changes: { title: 'After' } }),
    );

    expect(mockApi.items[0].title).toBe('After');
    expect(queryClient.getQueryState(itemsKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(itemKey(item.uuid))?.isInvalidated).toBe(true);
  });

  it('useDeleteItem drops the item from the cached list and forgets its own query', async () => {
    const item = seedItem();
    const other = seedItem();
    await queryClient.fetchQuery({ queryKey: itemsKey, queryFn: () => [item, other] });
    await queryClient.fetchQuery({ queryKey: itemKey(item.uuid), queryFn: () => item });
    const { result } = renderHook(() => useDeleteItem(), { wrapper });

    await act(() => result.current.mutateAsync(item.uuid));

    expect(mockApi.items).toEqual([other]);
    expect(queryClient.getQueryData(itemsKey)).toEqual([other]);
    expect(queryClient.getQueryState(itemKey(item.uuid))).toBeUndefined();
  });

  it('useDeleteItem leaves an empty cache as it is', async () => {
    const item = seedItem();
    const { result } = renderHook(() => useDeleteItem(), { wrapper });

    await act(() => result.current.mutateAsync(item.uuid));

    expect(queryClient.getQueryData(itemsKey)).toBeUndefined();
  });
});
