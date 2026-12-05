// The API's request and response types, generated from its OpenAPI spec
// (see scripts/sync-api-types.mjs). Nothing here is written by hand.
import type { Api } from './generated/api';

export type {
  AuthResponse,
  DeleteAccountRequest,
  Item,
  ItemCreateRequest,
  ItemUpdateRequest,
  LoginRequest,
  RegisterRequest,
  User,
  UserSummary,
} from './generated/api';

type GeneratedApi = Api<unknown>;

/** Query parameters of `GET /users`. */
export type UserSearchQuery = NonNullable<Parameters<GeneratedApi['users']['searchUsers']>[0]>;
