import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { useNotice } from '../useNotice';
import { renderWithProviders } from '../../test/renderWithProviders';

/** A page that shows a notice when its button is clicked. */
const Page = () => {
  const { showNotice, snackbar } = useNotice();
  return (
    <>
      <button onClick={() => showNotice('Copied')}>Copy</button>
      {snackbar}
    </>
  );
};

describe('useNotice', () => {
  it('shows a notice passed in the location state', async () => {
    renderWithProviders(<Page />, {
      route: { pathname: '/items', state: { notice: 'Saved “Plan”' } },
      withoutAuth: true,
    });

    expect(await screen.findByText('Saved “Plan”')).toBeInTheDocument();
  });

  it('shows a notice the page asks for', async () => {
    const { user } = renderWithProviders(<Page />, { withoutAuth: true });

    await user.click(screen.getByRole('button', { name: 'Copy' }));

    expect(await screen.findByText('Copied')).toBeInTheDocument();
  });

  it('keeps the notice on a click elsewhere, and closes it on Escape', async () => {
    const { user } = renderWithProviders(<Page />, { withoutAuth: true });
    await user.click(screen.getByRole('button', { name: 'Copy' }));
    await screen.findByText('Copied');

    await user.click(document.body);
    expect(screen.getByText('Copied')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByText('Copied')).not.toBeInTheDocument());
  });
});
