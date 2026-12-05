import { http, HttpResponse } from 'msw';
import { API_URL } from '../config';
import type {
  AuthResponse,
  DeleteAccountRequest,
  Item,
  ItemCreateRequest,
  ItemUpdateRequest,
  LoginRequest,
  RegisterRequest,
  User,
  UserSummary,
} from '../api/types';

/** The full URL of an API path, for `http.get(api('/users/me'), ...)`. */
export const api = (path: string) => `${API_URL}${path}`;

export const TEST_PASSWORD = 'secret123';

export const testUser: User = {
  uuid: '11111111-1111-4111-8111-111111111111',
  username: 'alice',
  email: 'alice@example.com',
  displayName: 'Alice Liddell',
  role: 'USER',
  createdAt: '2026-01-15T10:00:00.000Z',
};

export const otherUsers: UserSummary[] = [
  { uuid: '22222222-2222-4222-8222-222222222222', username: 'bob', displayName: 'Bob Builder' },
  { uuid: '33333333-3333-4333-8333-333333333333', username: 'carol', displayName: null },
];

const MINUTE = 60_000;

let issued = 0;

/** An AuthResponse with a fresh token, valid for `minutes`. */
export const authResponse = (minutes = 5): AuthResponse => ({
  accessToken: `access-token-${++issued}`,
  accessTokenExpiresOn: Date.now() + minutes * MINUTE,
  refreshTokenExpiresOn: Date.now() + 7 * 24 * 60 * MINUTE,
});

/**
 * State of the fake API. `session` stands for a valid refresh-token cookie: while it
 * is set, /auth/refresh succeeds. Tests change it directly, e.g. to start signed in.
 */
export const mockApi = {
  session: false,
  user: { ...testUser } as User,
  password: TEST_PASSWORD,
  /** Access tokens the fake API accepts. */
  validTokens: new Set<string>(),
  /** The signed-in user's items. Anyone else's are as good as missing: the API answers 403. */
  items: [] as Item[],
  /** Set once `DELETE /users/me` succeeded. */
  accountDeleted: false,
};

let itemCount = 0;

/** Adds an item to the signed-in user's list, created on day n of 2026 unless given. */
export const seedItem = (
  overrides: Partial<Pick<Item, 'title' | 'content' | 'createdAt' | 'updatedAt'>> = {},
): Item => {
  const n = ++itemCount;
  const createdAt = overrides.createdAt ?? new Date(Date.UTC(2026, 0, n)).toISOString();
  const item: Item = {
    uuid: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    title: `Item ${n}`,
    content: `Content of item ${n}`,
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
  mockApi.items.push(item);
  return item;
};

export const resetMockApi = () => {
  mockApi.session = false;
  mockApi.user = { ...testUser };
  mockApi.password = TEST_PASSWORD;
  mockApi.validTokens.clear();
  mockApi.items = [];
  mockApi.accountDeleted = false;
  itemCount = 0;
};

const issueTokens = () => {
  mockApi.session = true;
  const auth = authResponse();
  mockApi.validTokens.add(auth.accessToken);
  return HttpResponse.json(auth);
};

const isAuthorized = (request: Request) => {
  const token = request.headers.get('Authorization')?.replace(/^Bearer /, '');
  return !!token && mockApi.validTokens.has(token);
};

const unauthorized = (message = 'Invalid token') => HttpResponse.json({ message }, { status: 401 });

const forbidden = (message: string) => HttpResponse.json({ message }, { status: 403 });

export const NO_ACCESS = 'Item not found or you do not have access to it';

const findItem = (uuid: unknown) => mockApi.items.find((item) => item.uuid === uuid);

/** Handlers for every endpoint the app calls, behaving like the real API. */
export const handlers = [
  http.post(api('/auth/register'), async ({ request }) => {
    const body = (await request.json()) as RegisterRequest;
    mockApi.user = {
      ...testUser,
      username: body.username,
      // Like the API: stored lowercased in Unicode NFC.
      email: body.email.normalize('NFC').toLowerCase(),
      displayName: body.displayName ?? null,
    };
    mockApi.password = body.password;
    return HttpResponse.json(mockApi.user, { status: 201 });
  }),

  http.post(api('/auth/login'), async ({ request }) => {
    const { username, password } = (await request.json()) as LoginRequest;
    if (username !== mockApi.user.username || password !== mockApi.password) {
      return unauthorized('Invalid credentials');
    }
    return issueTokens();
  }),

  http.post(api('/auth/refresh'), () =>
    mockApi.session ? issueTokens() : unauthorized('No refresh token in cookie'),
  ),

  http.post(api('/auth/logout'), () => {
    if (!mockApi.session) return unauthorized('No refresh token in cookie');
    mockApi.session = false;
    mockApi.validTokens.clear();
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(api('/users/me'), ({ request }) =>
    isAuthorized(request) ? HttpResponse.json(mockApi.user) : unauthorized(),
  ),

  // Like the API: checks the password, then deletes the account and all its sessions.
  http.delete(api('/users/me'), async ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    const { password } = (await request.json()) as DeleteAccountRequest;
    if (password !== mockApi.password) return forbidden('Incorrect password');
    mockApi.accountDeleted = true;
    mockApi.session = false;
    mockApi.validTokens.clear();
    mockApi.items = [];
    return new HttpResponse(null, {
      status: 204,
      headers: { 'Set-Cookie': 'refreshToken=; Path=/auth; Max-Age=0' },
    });
  }),

  // Like the API: newest first.
  http.get(api('/items'), ({ request }) =>
    isAuthorized(request)
      ? HttpResponse.json([...mockApi.items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
      : unauthorized(),
  ),

  http.post(api('/items'), async ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    const { title, content } = (await request.json()) as ItemCreateRequest;
    const now = new Date().toISOString();
    const item = seedItem({ title, content, createdAt: now, updatedAt: now });
    return HttpResponse.json(item, { status: 201 });
  }),

  http.get(api('/items/:itemUuid'), ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const item = findItem(params.itemUuid);
    return item ? HttpResponse.json(item) : forbidden(NO_ACCESS);
  }),

  http.patch(api('/items/:itemUuid'), async ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const item = findItem(params.itemUuid);
    if (!item) return forbidden(NO_ACCESS);
    const { title, content } = (await request.json()) as ItemUpdateRequest;
    // Like the API: a body without changes saves nothing and keeps updatedAt.
    if (title === undefined && content === undefined) return HttpResponse.json(item);
    Object.assign(item, {
      ...(title !== undefined && { title }),
      ...(content !== undefined && { content }),
      updatedAt: new Date().toISOString(),
    });
    return HttpResponse.json(item);
  }),

  http.delete(api('/items/:itemUuid'), ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const item = findItem(params.itemUuid);
    if (!item) return forbidden(NO_ACCESS);
    mockApi.items = mockApi.items.filter((other) => other !== item);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(api('/users'), ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    const search = new URL(request.url).searchParams.get('search')?.toLowerCase() ?? '';
    return HttpResponse.json(
      otherUsers.filter(
        // Like the API, both ignore case.
        (u) =>
          u.username.toLowerCase().includes(search) ||
          (u.displayName ?? '').toLowerCase().includes(search),
      ),
    );
  }),
];
