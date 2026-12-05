import { useState, type FC, type FormEvent } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import UnsavedChangesDialog from '../components/UnsavedChangesDialog';
import { useCreateItem, useDeleteItem, useItemQuery, useUpdateItem } from '../hooks/useItems';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { errorMessage, fieldErrors, hasStatus } from '../api/errors';
import { hasErrors, validateItem, type FieldErrors, type ItemValues } from '../utils/validation';
import type { Item } from '../api/types';
import type { NoticeState } from '../hooks/useNotice';

/**
 * Creates an item (`/items/new`) or edits one (`/items/:itemUuid`), then returns to the list
 * with a notice. Asks before leaving with unsaved changes.
 */
const ItemEditorPage: FC = () => {
  const { itemUuid } = useParams();

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Paper sx={{ p: { xs: 3, sm: 4 } }}>
        {itemUuid ? <ItemLoader key={itemUuid} itemUuid={itemUuid} /> : <ItemEditor />}
      </Paper>
    </Container>
  );
};

/**
 * Loads the item to edit. Once it has loaded, the editor stays even when a later refetch
 * fails, so the user's changes aren't thrown away; saving then says what went wrong.
 */
const ItemLoader: FC<{ itemUuid: string }> = ({ itemUuid }) => {
  const { data: item, isPending, error, refetch, isRefetching } = useItemQuery(itemUuid);

  if (isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress aria-label='Loading item' />
      </Box>
    );
  }

  if (!item) {
    // The API answers 403 for missing items too, so it doesn't reveal which exist.
    return hasStatus(error, 403, 404) ? (
      <Alert severity='warning'>This item doesn’t exist, or you don’t have access to it.</Alert>
    ) : (
      <Alert
        severity='error'
        action={
          <Button color='inherit' size='small' onClick={() => refetch()} loading={isRefetching}>
            Retry
          </Button>
        }
      >
        Could not load the item. {errorMessage(error)}
      </Alert>
    );
  }

  return <ItemEditor item={item} />;
};

const EMPTY: ItemValues = { title: '', content: '' };

/** The form, for a new item when `item` is left out. */
const ItemEditor: FC<{ item?: Item }> = ({ item }) => {
  const navigate = useNavigate();
  const createItem = useCreateItem();
  const updateItem = useUpdateItem();
  const initial: ItemValues = item ? { title: item.title, content: item.content } : EMPTY;
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors<keyof ItemValues>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  // Compared as they would be saved, so added spaces alone don't count as changes.
  const dirty =
    values.title.trim() !== initial.title.trim() ||
    values.content.trim() !== initial.content.trim();
  const guard = useUnsavedChangesGuard(dirty);

  /** Returns to the list after a save or delete, which needs no asking. */
  const leave = (notice: string) => {
    const state: NoticeState = { notice };
    guard.allowNavigation();
    navigate('/items', { state });
  };

  const set = (field: keyof ItemValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const invalid = validateItem(values);
    setErrors(invalid);
    setFormError(null);
    if (hasErrors(invalid)) return;

    const checked = { title: values.title.trim(), content: values.content.trim() };
    setSaving(true);
    try {
      if (item) {
        await updateItem.mutateAsync({ itemUuid: item.uuid, changes: checked });
        leave(`Saved “${checked.title}”`);
      } else {
        await createItem.mutateAsync(checked);
        leave(`Created “${checked.title}”`);
      }
    } catch (error) {
      // The changes stay in the form, so the user can try again, e.g. once back online.
      const invalidFields = fieldErrors(error);
      setErrors(invalidFields);
      if (!hasErrors(invalidFields)) setFormError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack direction='row' spacing={2} sx={{ justifyContent: 'space-between', mb: 2 }}>
        <Typography variant='h5' component='h1'>
          {item ? 'Edit item' : 'New item'}
        </Typography>
        {item && (
          <Button
            color='error'
            startIcon={<DeleteOutlinedIcon />}
            onClick={() => setConfirmingDelete(true)}
            sx={{ flexShrink: 0, alignSelf: 'flex-start' }}
          >
            Delete
          </Button>
        )}
      </Stack>
      <Stack component='form' spacing={2} noValidate onSubmit={submit}>
        {formError && <Alert severity='error'>{formError}</Alert>}
        <TextField
          label='Title'
          autoFocus={!item}
          value={values.title}
          onChange={(event) => set('title', event.target.value)}
          error={!!errors.title}
          helperText={errors.title}
        />
        <TextField
          label='Content'
          multiline
          minRows={4}
          value={values.content}
          onChange={(event) => set('content', event.target.value)}
          error={!!errors.content}
          helperText={errors.content}
        />
        <Stack direction='row' spacing={1} sx={{ justifyContent: 'flex-end' }}>
          <Button component={RouterLink} to='/items'>
            Cancel
          </Button>
          <Button type='submit' variant='contained' loading={saving}>
            {item ? 'Save changes' : 'Create item'}
          </Button>
        </Stack>
      </Stack>
      {item && (
        <DeleteItemDialog
          item={confirmingDelete ? item : null}
          onClose={() => setConfirmingDelete(false)}
          onDeleted={() => leave(`Deleted “${item.title}”`)}
        />
      )}
      <UnsavedChangesDialog {...guard.dialog} />
    </>
  );
};

type DeleteProps = {
  /** The item to delete; the dialog is open while this is set. */
  item: Item | null;
  onClose: () => void;
  onDeleted: () => void;
};

/** Asks before deleting an item. */
const DeleteItemDialog: FC<DeleteProps> = ({ item, onClose, onDeleted }) => (
  <Dialog open={item !== null} onClose={onClose} fullWidth maxWidth='xs'>
    {/* Mounted only while open, so an error from an earlier attempt doesn't come back. */}
    {item && <DeleteItemConfirm item={item} onClose={onClose} onDeleted={onDeleted} />}
  </Dialog>
);

const DeleteItemConfirm: FC<DeleteProps & { item: Item }> = ({ item, onClose, onDeleted }) => {
  const deleteItem = useDeleteItem();

  return (
    <>
      <DialogTitle>Delete “{item.title}”?</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {deleteItem.isError && <Alert severity='error'>{errorMessage(deleteItem.error)}</Alert>}
          <DialogContentText>This can’t be undone.</DialogContentText>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          color='error'
          variant='contained'
          loading={deleteItem.isPending}
          onClick={() => deleteItem.mutate(item.uuid, { onSuccess: onDeleted })}
        >
          Delete
        </Button>
      </DialogActions>
    </>
  );
};

export default ItemEditorPage;
