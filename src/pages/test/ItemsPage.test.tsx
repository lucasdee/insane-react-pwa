import { beforeEach, describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import { api, mockApi, seedItem } from '../../test/handlers';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { NoticeState } from '../../hooks/useNotice';

beforeEach(() => {
  mockApi.session = true;
});

const renderItems = (state?: NoticeState) =>
  renderWithProviders(<AppRoutes />, { route: { pathname: '/items', state } });

describe('ItemsPage', () => {
  it('shows a spinner, then the items newest first', async () => {
    seedItem({ title: 'Older', createdAt: '2026-01-01T00:00:00.000Z' });
    seedItem({ title: 'Newer', content: 'Fresh', createdAt: '2026-02-01T00:00:00.000Z' });
    renderItems();

    expect(await screen.findByRole('progressbar', { name: 'Loading items' })).toBeInTheDocument();
    const cards = await screen.findAllByRole('article');
    expect(cards.map((card) => within(card).getByRole('heading').textContent)).toEqual([
      'Newer',
      'Older',
    ]);
    expect(cards[0]).toHaveTextContent('Fresh');
    expect(cards[0]).toHaveTextContent('Updated');
  });

  it('offers creating an item when there are none', async () => {
    const { user } = renderItems();

    expect(await screen.findByText('No items yet')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Create your first item' }));

    expect(await screen.findByRole('heading', { name: 'New item' })).toBeInTheDocument();
  });

  it('links to the new item page', async () => {
    renderItems();

    expect(await screen.findByRole('link', { name: 'New item' })).toHaveAttribute(
      'href',
      '/items/new',
    );
  });

  it('opens an item in the editor', async () => {
    const item = seedItem({ title: 'Groceries' });
    const { user } = renderItems();

    await user.click(await screen.findByRole('link', { name: /Groceries/ }));

    expect(await screen.findByRole('heading', { name: 'Edit item' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(`/items/${item.uuid}`);
  });

  it('shows an error with a retry button when loading fails', async () => {
    server.use(http.get(api('/items'), () => HttpResponse.error(), { once: true }));
    seedItem({ title: 'Groceries' });
    const { user } = renderItems();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your items.');
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('article', { name: 'Groceries' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows a notice passed by another page', async () => {
    renderItems({ notice: 'Deleted “Groceries”' });

    expect(await screen.findByText('Deleted “Groceries”')).toBeInTheDocument();
  });
});
