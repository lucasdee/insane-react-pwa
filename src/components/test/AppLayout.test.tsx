import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import { api, mockApi, seedItem } from '../../test/handlers';
import { renderWithProviders } from '../../test/renderWithProviders';

const renderSignedIn = async () => {
  mockApi.session = true;
  const result = renderWithProviders(<AppRoutes />, { route: '/profile' });
  await screen.findByRole('heading', { name: 'Alice Liddell' });
  return result;
};

describe('AppLayout', () => {
  it('shows the app bar with navigation above the page', async () => {
    await renderSignedIn();

    expect(screen.getByRole('banner')).toHaveTextContent('insane-react-pwa');
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveClass('active');
    expect(screen.getByRole('link', { name: 'Items' })).not.toHaveClass('active');
    expect(screen.getByRole('main')).toContainElement(
      screen.getByRole('heading', { name: 'Alice Liddell' }),
    );
  });

  it('navigates to the items', async () => {
    const { user } = await renderSignedIn();

    await user.click(screen.getByRole('link', { name: 'Items' }));

    expect(await screen.findByRole('heading', { name: 'My items' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Items' })).toHaveClass('active');
  });

  it('logs out and returns to the home screen', async () => {
    const { user } = await renderSignedIn();

    await user.click(screen.getByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('link', { name: 'Register' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
    expect(mockApi.session).toBe(false);
  });

  describe('with unsaved changes in a form', () => {
    const renderEditing = async () => {
      mockApi.session = true;
      const item = seedItem({ title: 'Groceries' });
      const result = renderWithProviders(<AppRoutes />, { route: `/items/${item.uuid}` });
      await result.user.type(await screen.findByLabelText('Title'), ' and more');
      return result;
    };

    it('asks before logging out, and keeps the changes on Keep editing', async () => {
      const { user } = await renderEditing();

      await user.click(screen.getByRole('button', { name: 'Log out' }));
      const dialog = screen.getByRole('dialog', { name: 'Discard unsaved changes?' });
      await user.click(within(dialog).getByRole('button', { name: 'Keep editing' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(screen.getByLabelText('Title')).toHaveValue('Groceries and more');
      expect(mockApi.session).toBe(true);
    });

    it('logs out after the changes are discarded', async () => {
      const { user } = await renderEditing();

      await user.click(screen.getByRole('button', { name: 'Log out' }));
      await user.click(screen.getByRole('button', { name: 'Discard and log out' }));

      expect(await screen.findByRole('link', { name: 'Register' })).toBeInTheDocument();
      expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
      expect(mockApi.session).toBe(false);
    });
  });

  it('returns to the home screen even when the logout request fails', async () => {
    server.use(http.post(api('/auth/logout'), () => HttpResponse.error()));
    const { user } = await renderSignedIn();

    await user.click(screen.getByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('link', { name: 'Register' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
  });
});
