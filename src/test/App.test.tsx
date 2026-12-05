import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import App from '../App';
import useOnlineStatus from '../hooks/useOnlineStatus';
import { TEST_PASSWORD, mockApi, seedItem } from './handlers';
import { expireSession } from '../api/session';
import { renderWithProviders } from './renderWithProviders';

vi.mock('../hooks/useOnlineStatus', () => ({ default: vi.fn(() => true) }));

const location = () => screen.getByTestId('location');

afterEach(() => {
  vi.mocked(useOnlineStatus).mockReturnValue(true);
});

describe('App', () => {
  it('shows an offline notice over the page without a connection', async () => {
    vi.mocked(useOnlineStatus).mockReturnValue(false);

    renderWithProviders(<App />);

    expect(screen.getByRole('alert')).toHaveTextContent('You’re offline.');
    expect(await screen.findByRole('link', { name: 'Log in' })).toBeInTheDocument();
  });

  it('keeps unsaved changes while the connection drops and comes back', async () => {
    // The real hook, so the browser's offline and online events drive it.
    const actual = await vi.importActual<typeof import('../hooks/useOnlineStatus')>(
      '../hooks/useOnlineStatus',
    );
    vi.mocked(useOnlineStatus).mockImplementation(actual.default);
    mockApi.session = true;
    const item = seedItem({ title: 'Groceries', content: 'Milk' });
    const { user } = renderWithProviders(<App />, { route: `/items/${item.uuid}` });
    await screen.findByRole('heading', { name: 'Edit item' });
    await user.type(screen.getByLabelText('Title'), ' and more');
    await user.type(screen.getByLabelText('Content'), ' and eggs');

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('You’re offline.');
    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('Groceries and more');
    expect(screen.getByLabelText('Content')).toHaveValue('Milk and eggs');
  });

  it('shows the home screen with login and register buttons', async () => {
    renderWithProviders(<App />);

    expect(await screen.findByRole('link', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Register' })).toBeInTheDocument();
  });

  it('shows the profile by default after logging in from the home screen', async () => {
    const { user } = renderWithProviders(<App />);

    await user.click(await screen.findByRole('link', { name: 'Log in' }));
    await user.type(screen.getByLabelText('Username'), 'alice');
    await user.type(screen.getByLabelText('Password'), TEST_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Alice Liddell' })).toBeInTheDocument();
    expect(location()).toHaveTextContent('/profile');
  });

  it('sends a signed-in user from the home screen to their profile', async () => {
    mockApi.session = true;
    renderWithProviders(<App />);

    expect(await screen.findByRole('heading', { name: 'Alice Liddell' })).toBeInTheDocument();
    expect(location()).toHaveTextContent('/profile');
  });

  it('asks an anonymous visitor of a protected page to log in, then shows that page', async () => {
    const { user } = renderWithProviders(<App />, { route: '/profile' });

    await screen.findByRole('heading', { name: 'Log in' });
    expect(location()).toHaveTextContent('/login');
    await user.type(screen.getByLabelText('Username'), 'alice');
    await user.type(screen.getByLabelText('Password'), TEST_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Alice Liddell' })).toBeInTheDocument();
    expect(location()).toHaveTextContent('/profile');
  });

  it('asks to log in again when the session expires, then returns to the page', async () => {
    mockApi.session = true;
    const { user } = renderWithProviders(<App />, { route: '/profile' });
    await screen.findByRole('heading', { name: 'Alice Liddell' });

    act(() => expireSession());

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.getByText('Your session has expired. Please log in again.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Username'), 'alice');
    await user.type(screen.getByLabelText('Password'), TEST_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Alice Liddell' })).toBeInTheDocument();
    expect(location()).toHaveTextContent('/profile');
  });

  it('logs in, opens the items, creates one and sees it in the list', async () => {
    const { user } = renderWithProviders(<App />, { route: '/login' });

    await user.type(await screen.findByLabelText('Username'), 'alice');
    await user.type(screen.getByLabelText('Password'), TEST_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    await user.click(await screen.findByRole('link', { name: 'Items' }));
    expect(await screen.findByText('No items yet')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'New item' }));
    await user.type(await screen.findByLabelText('Title'), 'First item');
    await user.type(screen.getByLabelText('Content'), 'Hello there');
    await user.click(screen.getByRole('button', { name: 'Create item' }));

    const card = await screen.findByRole('article', { name: 'First item' });
    expect(card).toHaveTextContent('Hello there');
    expect(location()).toHaveTextContent(/^\/items$/);
  });

  it('deletes the account from the profile and returns to the home screen', async () => {
    mockApi.session = true;
    const { user } = renderWithProviders(<App />, { route: '/profile' });

    await user.click(await screen.findByRole('button', { name: 'Delete account' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Password/), TEST_PASSWORD);
    await user.click(within(dialog).getByRole('button', { name: 'Delete account' }));

    expect(
      await screen.findByText('Your account and your items have been deleted.'),
    ).toBeInTheDocument();
    expect(location()).toHaveTextContent(/^\/$/);
    expect(screen.getByRole('link', { name: 'Log in' })).toBeInTheDocument();
    expect(mockApi.accountDeleted).toBe(true);
  });

  it('sends unknown paths to the home screen', async () => {
    renderWithProviders(<App />, { route: '/no/such/page' });

    expect(await screen.findByRole('link', { name: 'Register' })).toBeInTheDocument();
    expect(location()).toHaveTextContent(/^\/$/);
  });
});
