import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { deleteMe, getMe } from '../users';
import { server } from '../../test/server';
import { TEST_PASSWORD, api, mockApi, testUser } from '../../test/handlers';
import { ApiError } from '../errors';

describe('getMe', () => {
  it('returns the signed-in user', async () => {
    mockApi.session = true;

    expect(await getMe()).toEqual(testUser);
  });
});

describe('deleteMe', () => {
  it('sends DELETE /users/me with the password in the body', async () => {
    mockApi.session = true;
    let body: unknown;
    server.use(
      http.delete(api('/users/me'), async ({ request }) => {
        body = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await expect(deleteMe(TEST_PASSWORD)).resolves.toBeUndefined();
    expect(body).toEqual({ password: TEST_PASSWORD });
  });

  it('rejects a wrong password with a 403, without refreshing and retrying', async () => {
    mockApi.session = true;
    let refreshes = 0;
    server.use(
      http.post(api('/auth/refresh'), () => {
        refreshes++;
        return undefined; // fall through to the default handler
      }),
    );

    const error = await deleteMe('wrong').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 403, message: 'Incorrect password' });
    // Only the initial refresh for the missing access token, none after the 403.
    expect(refreshes).toBe(1);
    expect(mockApi.accountDeleted).toBe(false);
  });
});
