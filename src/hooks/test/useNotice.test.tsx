import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { useNotice } from '../useNotice';
import { renderWithProviders } from '../../test/renderWithProviders';

/** A page that shows the notice passed to it. */
const Page = () => {
  const { snackbar } = useNotice();
  return snackbar;
};

const renderWithNotice = () =>
  renderWithProviders(<Page />, {
    route: { pathname: '/items', state: { notice: 'Saved “Plan”' } },
    withoutAuth: true,
  });

describe('useNotice', () => {
  it('shows a notice passed in the location state', async () => {
    renderWithNotice();

    expect(await screen.findByText('Saved “Plan”')).toBeInTheDocument();
  });

  it('shows nothing without a notice', () => {
    renderWithProviders(<Page />, { withoutAuth: true });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps the notice on a click elsewhere, and closes it on Escape', async () => {
    const { user } = renderWithNotice();
    await screen.findByText('Saved “Plan”');

    await user.click(document.body);
    expect(screen.getByText('Saved “Plan”')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByText('Saved “Plan”')).not.toBeInTheDocument());
  });
});
