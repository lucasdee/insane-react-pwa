import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Snackbar } from '@mui/material';

/** Location state another page can pass to show a message, e.g. after saving an item. */
export type NoticeState = { notice?: string };

/**
 * A short message in a Snackbar, passed by another page in the location state (see
 * `NoticeState`). Render `snackbar` once on the page.
 */
export const useNotice = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const stateNotice = (location.state as NoticeState | null)?.notice;
  const [notice, setNotice] = useState<string | null>(stateNotice ?? null);

  // Take over a message passed in and drop it from the history entry right away, so it
  // doesn't come back on reload or Back. Done here, not when the message closes: a
  // navigation then could undo one the user started meanwhile, e.g. to "New item".
  useEffect(() => {
    if (stateNotice) navigate(location.pathname, { replace: true, state: null });
  }, [stateNotice, location.pathname, navigate]);

  const closeNotice = (_event: unknown, reason?: string) => {
    // A click elsewhere shouldn't cut the message short; it still hides after a while.
    if (reason !== 'clickaway') setNotice(null);
  };

  const snackbar = (
    <Snackbar
      open={notice !== null}
      message={notice}
      autoHideDuration={4000}
      onClose={closeNotice}
    />
  );

  return { snackbar };
};
