import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createItem, deleteItem, getItem, listItems, updateItem } from '../api/items';
import type { Item, ItemUpdateRequest } from '../api/types';

export const itemsKey = ['items'] as const;
/** One item. It starts with `itemsKey`, so refetching the items refetches it too. */
export const itemKey = (itemUuid: string) => [...itemsKey, itemUuid] as const;

/** The signed-in user's items, newest first. */
export const useItemsQuery = () => useQuery({ queryKey: itemsKey, queryFn: listItems });

/** One of the signed-in user's items. */
export const useItemQuery = (itemUuid: string) =>
  useQuery({ queryKey: itemKey(itemUuid), queryFn: () => getItem(itemUuid) });

/** Refetches the list and every open item. */
const useInvalidateItems = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: itemsKey });
};

export const useCreateItem = () => {
  const invalidate = useInvalidateItems();
  return useMutation({ mutationFn: createItem, onSuccess: invalidate });
};

export const useUpdateItem = () => {
  const invalidate = useInvalidateItems();
  return useMutation({
    mutationFn: ({ itemUuid, changes }: { itemUuid: string; changes: ItemUpdateRequest }) =>
      updateItem(itemUuid, changes),
    onSuccess: invalidate,
  });
};

/**
 * Deletes an item. It leaves the cached list right away and its own query is dropped, so a
 * page still showing it doesn't refetch it and get a 403; the list is then refetched
 * without waiting, so callers can navigate away at once.
 */
export const useDeleteItem = () => {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateItems();
  return useMutation({
    mutationFn: deleteItem,
    onSuccess: (_data, itemUuid) => {
      queryClient.setQueryData<Item[]>(itemsKey, (items) =>
        items?.filter((item) => item.uuid !== itemUuid),
      );
      queryClient.removeQueries({ queryKey: itemKey(itemUuid) });
      void invalidate();
    },
  });
};
