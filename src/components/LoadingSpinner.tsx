import type { FC } from 'react';
import { Box, CircularProgress } from '@mui/material';

type Props = {
  /** What is loading, as screen readers announce it, e.g. "Loading items". */
  label: string;
};

/** A spinner centred in the page's content while its data loads. */
const LoadingSpinner: FC<Props> = ({ label }) => (
  <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
    <CircularProgress aria-label={label} />
  </Box>
);

export default LoadingSpinner;
