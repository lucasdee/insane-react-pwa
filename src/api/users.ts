import { authFetch } from './session';
import type { DeleteAccountRequest, User } from './types';

export const getMe = () => authFetch<User>('/users/me');

/**
 * Deletes the signed-in user's account after checking their password, with their items
 * and sessions. A wrong password is a 403.
 */
export const deleteMe = (password: string) =>
  authFetch<void>('/users/me', {
    method: 'DELETE',
    body: { password } satisfies DeleteAccountRequest,
  });
