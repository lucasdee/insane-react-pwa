import { useId, type FC } from 'react';
import { Link as RouterLink } from 'react-router';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  CircularProgress,
  Container,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useItemsQuery } from '../hooks/useItems';
import { useNotice } from '../hooks/useNotice';
import { errorMessage } from '../api/errors';
import { formatDateTime } from '../utils/format';
import type { Item } from '../api/types';

/** The signed-in user's items, newest first; each opens in the editor. */
const ItemsPage: FC = () => {
  const { data: items, isPending, isError, error, refetch, isRefetching } = useItemsQuery();
  const { snackbar } = useNotice();

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Stack direction='row' sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant='h4' component='h1'>
          My items
        </Typography>
        <Button component={RouterLink} to='/items/new' variant='contained' startIcon={<AddIcon />}>
          New item
        </Button>
      </Stack>

      {isPending && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress aria-label='Loading items' />
        </Box>
      )}

      {isError && (
        <Alert
          severity='error'
          action={
            <Button color='inherit' size='small' onClick={() => refetch()} loading={isRefetching}>
              Retry
            </Button>
          }
        >
          Could not load your items. {errorMessage(error)}
        </Alert>
      )}

      {items?.length === 0 && (
        <Paper variant='outlined' sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant='h6' component='p' gutterBottom>
            No items yet
          </Typography>
          <Button component={RouterLink} to='/items/new' variant='outlined'>
            Create your first item
          </Button>
        </Paper>
      )}

      {items && items.length > 0 && (
        <Stack spacing={2}>
          {items.map((item) => (
            <ItemCard key={item.uuid} item={item} />
          ))}
        </Stack>
      )}

      {snackbar}
    </Container>
  );
};

const ItemCard: FC<{ item: Item }> = ({ item }) => {
  const titleId = useId();

  return (
    <Card variant='outlined' component='article' aria-labelledby={titleId}>
      <CardActionArea component={RouterLink} to={`/items/${item.uuid}`}>
        <CardContent>
          <Typography id={titleId} variant='h6' component='h2'>
            {item.title}
          </Typography>
          <Typography color='text.secondary' noWrap>
            {item.content}
          </Typography>
          <Typography variant='caption' color='text.secondary'>
            Updated {formatDateTime(item.updatedAt)}
          </Typography>
        </CardContent>
      </CardActionArea>
    </Card>
  );
};

export default ItemsPage;
