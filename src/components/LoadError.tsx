import type { FC } from 'react';
import { Alert, Button } from '@mui/material';
import { errorMessage } from '../api/errors';

type Props = {
  /** What could not be loaded, as a sentence, e.g. "Could not load your items." */
  message: string;
  /** The query's error; its message follows `message`. */
  error: unknown;
  onRetry: () => void;
  /** True while the retry runs, which shows a spinner on the button. */
  retrying: boolean;
};

/** Says a query failed and why, with a Retry button. */
const LoadError: FC<Props> = ({ message, error, onRetry, retrying }) => (
  <Alert
    severity='error'
    action={
      <Button color='inherit' size='small' onClick={onRetry} loading={retrying}>
        Retry
      </Button>
    }
  >
    {message} {errorMessage(error)}
  </Alert>
);

export default LoadError;
