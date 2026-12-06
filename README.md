# insane-react-pwa

A React + TypeScript + Vite PWA template with Material UI, the frontend of the [insane-node-rest-api](https://github.com/lucasdee/insane-node-rest-api) template: users register, log in, see their profile, and manage their own items, a minimal example to replace with your own domain.

Author: lucasdee

## Start a project from this template

This repository is a GitHub template, made to be used with [insane-node-rest-api](https://github.com/lucasdee/insane-node-rest-api), its backend; start your API from that template first. Below, `myapp-api` and `myapp-pwa` stand for your two repositories, checked out next to each other.

1. Create your repository from the template (or use **Use this template** on GitHub), then install:

   ```bash
   gh repo create myapp-pwa --template lucasdee/insane-react-pwa --public --clone
   cd myapp-pwa
   npm install
   ```

2. Point it at your API:
   - `.github/workflows/ci.yml`: in both the `api-types` and `e2e` jobs, `repository: lucasdee/insane-node-rest-api` becomes your API's repository, and the folder names `insane-node-rest-api` and `insane-react-pwa` in `path`, `working-directory` and `cache-dependency-path` become yours. The checkout has no token, so your API's repository must be public, or add a `token` to it.
   - The default API folder `../insane-node-rest-api` in `scripts/sync-api-types.mjs`, `scripts/e2e-local.mjs` and `playwright.config.ts` (or set `API_TYPES_SRC` and `API_DIR`).
   - Then `npm run types:sync` copies your API's types.

3. Rename the app:
   - `name`, `description` and `author` in `package.json`, then `npm install` to update `package-lock.json`.
   - The name users see: the `<title>` in `index.html`, the manifest's `name`, `short_name`, `description` and colours in `vite.config.ts`, the app bar in `src/components/AppLayout.tsx`, the title and tagline in `src/pages/HomePage.tsx`, and the tests that expect them (`AppLayout.test.tsx`, `HomePage.test.tsx`).
   - `REFRESH_LOCK` in `src/api/session.ts`, before your first deploy. After that, keep its name: tabs on the old and the new build must share the lock, or both refresh at once, the API sees a refresh token used twice, and it ends the login.
   - The end-to-end database in `e2e/compose.yml`: its compose project `name`, and its port 3307 if another project on your machine uses it (change the default there and in `scripts/e2e-local.mjs`, or set `E2E_DB_PORT`).
   - The icons in `public/`: `logo.svg` (also the favicon), `logo192.png` and `logo512.png`. `logo512.png` is the maskable icon, so keep what matters inside its central 80%.
   - This README, `CLAUDE.md`, the comments and messages that name the API, and the copyright holder in `LICENSE`.

   Afterwards, `git grep -n insane` finds nothing.

4. Optionally, create `.env` from `.env.example` to set `VITE_API_URL` (see [Connecting to the API](#connecting-to-the-api)).

5. Replace the items example with your own domain, after doing so in the API:
   - `src/api/items.ts`, `src/hooks/useItems.ts`, `src/pages/ItemsPage.tsx` and `src/pages/ItemEditorPage.tsx`, the routes in `src/App.tsx`, the app bar link in `AppLayout.tsx` and the one on `ProfilePage.tsx`,
   - `validateItem` in `src/utils/validation.ts`, and the item texts on the home page and in `DeleteAccountDialog.tsx`,
   - the item handlers in `src/test/handlers.ts`, the unit tests, `e2e/items*.spec.ts`, `e2e/support/items.ts` and `apiAs(…).createItem` in `e2e/support/api.ts`,
   - [Features](#features) and Project structure in this README, and "What this is" and the item rules in `CLAUDE.md`.

   Keep the rules `CLAUDE.md` lists under "Invariants", such as the unsaved-changes guard on forms and one message for 403 and 404.

## Quick start

Prerequisites: Node.js 26 and npm.

Install dependencies and start the dev server:

```bash
npm install
cp .env.example .env   # optional: the API URL defaults to http://localhost:3000
npm run dev
```

The app talks to a running insane-node-rest-api (see [Connecting to the API](#connecting-to-the-api)).

Build and preview production output:

```bash
npm run build
npm run preview
```

Run tests and coverage:

```bash
npm run test
npm run test:coverage
```

Lint and format:

```bash
npm run lint
npm run format
npm run format:check
```

## Features

- Home screen, registration, login and a profile page, with routes only signed-in users can open
- Themes, picked on the profile page: System (the browser's light or dark, and the default; it follows the system when that changes), Light, Dark and Extra dark (pure black for OLED screens, with surfaces set apart by thin borders instead of a lighter tint). The choice is remembered on the device (in `localStorage`), and `index.html` applies it before the app loads, so a dark theme doesn't flash white
- Account deletion from the profile page, after confirming with your password: it deletes your items and sessions, then signs you out
- Items, a minimal example of data that belongs to one user: a list, newest first, where users land after logging in or registering, and an editor (`/items/new`, `/items/<uuid>`) to create, change and delete them (after confirming). Someone else's item and a missing one get the same message, as the API answers 403 for both
- Unsaved changes: leaving the new-item page or an item's editor with changes that aren't saved (by Cancel, a link, or the browser's Back and Forward) asks first whether to keep editing or discard them; reloading or closing the tab gets the browser's own prompt, and Log out asks too ("Discard and log out"). Saving or deleting the item doesn't ask. A save that fails, for example while offline, keeps the changes in the form
- React + TypeScript powered by Vite
- Material UI (MUI) for UI components
- Progressive Web App support via `vite-plugin-pwa`
- Service worker registration and runtime caching
- Custom install prompt UI, and an offline notice shown over the current page, which keeps the page and any unsaved changes

## Connecting to the API

- `VITE_API_URL` (in `.env`, see `.env.example`) is the API's base URL. It defaults to `http://localhost:3000`.
- The API's `CORS_ORIGIN` must be this app's origin: `http://localhost:5173` for `npm run dev`.
- Sessions use a short-lived access token, kept in memory only, and a refresh-token cookie (`HttpOnly`, `SameSite=Strict`, path `/auth`) set by the API. The cookie is only sent when the app and the API are on the same site: use the same host name for both (`localhost`, not `127.0.0.1`), and in production put the API on a subdomain of the app's domain (see [Deploying](#deploying)).
- `src/api/session.ts` refreshes the access token before it expires, or when a request gets a 401, and retries that request once. Refreshes are shared within a tab and serialized across tabs with a Web Lock, because the API rotates the refresh token on every use. A reload restores the session from the cookie.
- API responses are never cached by the service worker.

### API types

The request and response types in `src/api/types.ts` come from `src/api/generated/api.ts`, a copy of the backend's committed `generated/api.ts` (generated from its OpenAPI spec). Don't edit it. After the backend API changes, copy it again and commit the result:

```bash
npm run types:sync                              # from ../insane-node-rest-api
API_TYPES_SRC=/path/to/api.ts npm run types:sync # from another checkout
```

## PWA details

- Service worker registration: `src/main.tsx` (uses `virtual:pwa-register`).
- Install prompt: `src/components/InstallPrompt.tsx` implements a custom UI using the `beforeinstallprompt` event.
- Offline notice: `src/hooks/useOnlineStatus.ts` follows the browser's `online`/`offline` events, and `App.tsx` shows `src/components/Offline.tsx` over the page while offline. The page stays mounted, so unsaved changes (such as an open item edit) survive the connection dropping; saving while offline shows a "Cannot reach the server" error and keeps the form.
- Icons & manifest: the PWA manifest is configured in `vite.config.ts` (via `VitePWA`). `public/logo.svg` (also the favicon), `public/logo192.png` and `public/logo512.png` are placeholders to replace with your own icon. `logo512.png` is also the maskable icon, so keep what matters inside its central 80%.

Open DevTools → Application to inspect the registered service worker and cached resources.

## Deploying

The app is a static site: `npm run build` writes it to `dist/`. On hosting with Apache or LiteSpeed (typical shared hosting with Node support), deploy the API as its own Node app on a subdomain:

| Part | Address (example)       | What runs there                                    |
| ---- | ----------------------- | -------------------------------------------------- |
| App  | `https://myapp.com`     | the contents of `dist/`, in the domain's web root  |
| API  | `https://api.myapp.com` | insane-node-rest-api, as a Node app                |

1. API: set `NODE_ENV=production` (the refresh cookie is then `Secure`, so both need HTTPS) and `CORS_ORIGIN=https://myapp.com`.
2. App: build with the API's address, e.g. `VITE_API_URL=https://api.myapp.com` in `.env.production.local`. It is built into the code, so changing it needs a new build. Upload the contents of `dist/`, including the hidden `.htaccess`.

The two are different hosts of one site, so the browser still sends the refresh-token cookie (`SameSite=Strict`). The API must be on a subdomain of the app's domain: on another domain the cookie isn't sent and sessions don't last.

`dist/.htaccess` (copied from `public/.htaccess`) needs `mod_rewrite` and `AllowOverride FileInfo`, both usual on shared hosting:

- Page URLs such as `/items/<uuid>` exist only in the app, so any path that isn't a file answers with `index.html` and the router shows the page: links, reloads and shared links all work. A missing file in `assets/` stays a 404.
- `index.html` and `sw.js` are sent with `Cache-Control: no-cache`, so browsers check them on every visit and a new release reaches users. The files in `assets/` have a hash in their names and can be cached.

The app must be at the root of its domain: under a subfolder it would also need Vite's `base` and the router's `basename`.

## Project structure (key files)

- `package.json` — scripts and dependencies
- `vite.config.ts` — plugin and PWA configuration
- `index.html` — app entry, with a script that applies the stored theme before the app loads
- `src/main.tsx` — app bootstrap (theme, React Query, a data router so pages can block navigation, auth) and SW registration
- `src/App.tsx` — routes
- `src/hooks/useUnsavedChangesGuard.ts`, `src/components/UnsavedChangesDialog.tsx` — asking before leaving a form with unsaved changes; `src/hooks/unsavedChangesContext.ts` lets the app bar's Log out ask too
- `src/api/` — API client, session handling and generated types
- `src/theme/` — the theme preference (`ThemePreferenceProvider`, `useThemePreference`), stored in `localStorage`, and the MUI themes it picks from (`createAppTheme`)
- `src/components/ThemeSwitch.tsx` — the theme switch on the profile page
- `src/auth/` — auth state (`AuthProvider`, `useAuth`) and route guards
- `src/pages/` — home, login, register, profile, item list and item editor pages
- `src/hooks/useItems.ts`, `src/api/items.ts` — React Query hooks and API calls for items
- `src/hooks/useNotice.tsx` — the message shown after a save or delete, passed in the location state
- `src/utils/validation.ts` — form checks mirroring the API's rules
- `src/components/InstallPrompt.tsx` — custom PWA install UI
- `src/components/Offline.tsx` — offline notice, shown over the page
- `src/components/LoadingSpinner.tsx`, `src/components/LoadError.tsx` — a page's loading spinner, and the error with Retry when its data can't be loaded
- `src/hooks/useOnlineStatus.ts` — online/offline hook
- `e2e/`, `playwright.config.ts` — end-to-end tests with Playwright; `scripts/e2e-local.mjs` runs them against a database in Docker
- `public/` — static assets and PWA icons; `public/.htaccess` — Apache/LiteSpeed settings for the built app (see [Deploying](#deploying))

## Testing

Unit tests are powered by Vitest, React Testing Library and user-event. They live in `test/` folders next to the code; setup is in `src/setupTests.ts`. Requests go to an [MSW](https://mswjs.io) server (`src/test/server.ts`) whose handlers in `src/test/handlers.ts` behave like the API, so no backend is needed; override them per test with `server.use(...)`. `renderWithProviders` (`src/test/renderWithProviders.tsx`) renders with the theme provider, React Query, a router and the auth provider. jsdom has no `matchMedia`, so the system theme is light in tests unless one stubs it with `stubSystemColorScheme` (`src/test/matchMedia.ts`). Coverage must stay at 90% or more.

```bash
npm run test
npm run test:ui   # interactive UI for Vitest
```

### End-to-end tests

The tests in `e2e/` drive the app in Chromium against a real insane-node-rest-api, with [Playwright](https://playwright.dev). They catch what the MSW-backed unit tests can't: the refresh-token cookie, real API responses, and timing in a real browser.

Prerequisites:

- insane-node-rest-api checked out next to this repo (or set `API_DIR` to its folder), with `npm install` run there and its `.env` set up. Its `CORS_ORIGIN` must be `http://localhost:5173`.
- The browser, once: `npx playwright install chromium`.
- For `test:e2e:local`: Docker.

```bash
npm run test:e2e:local       # against a throwaway database in Docker (recommended)
npm run test:e2e             # against the database in the API's .env
npm run test:e2e:ui          # Playwright's UI mode, to run and debug single tests
npx playwright show-report   # the HTML report of the last run, with traces of failures
npm run test:e2e:cleanup     # deletes test users a stopped run left behind (see below)
```

`npm run test:e2e:local` (`scripts/e2e-local.mjs`) starts the MariaDB in `e2e/compose.yml`, the same database CI uses. It applies the API's migrations, runs Playwright with the API pointed at it, and removes the database again. The data lives in memory, so every run starts from an empty database and leaves nothing behind. It takes Playwright's arguments, such as `npm run test:e2e:local -- e2e/auth.spec.ts` or `-- --ui`, and `-- --keep-db` keeps the database running for the next run. The database listens on `127.0.0.1:3307` (`E2E_DB_PORT`). The rest of the API's settings, such as the JWT secrets, still come from its `.env`.

- Playwright starts the API (`npm run dev` in `API_DIR`, with `RATE_LIMIT_ENABLED=false`) and this app's dev server on port 5173. With `npm run test:e2e`, it uses servers that are already running, so start an API you run yourself with `RATE_LIMIT_ENABLED=false`, or the per-IP limits on register and login stop the tests. `npm run test:e2e:local` always starts its own API, and stops if port 3000 is taken.
- Every test registers its own users, named `e2e_…`, through the API, and deletes them afterwards, one at a time, even when it fails. Their passwords follow from their usernames, so run the tests against a test database only.
- Only a run that is stopped halfway (Ctrl+C, a crash) leaves users behind, and only in the database of `npm run test:e2e`. `npm run test:e2e:cleanup` (`e2e/cleanup.ts`) deletes them, with their items, through the API at `E2E_API_URL`. Start that API first, with `RATE_LIMIT_ENABLED=false`, since every user costs a login. It lists the `e2e_` users it can't sign in as, such as ones made before passwords followed from usernames.
- A test also fails on browser problems its assertions don't check: console errors, uncaught exceptions, failed requests, and API responses of 400 and above. Tests allow the ones they expect with `errors.allow(...)` (see `e2e/fixtures.ts`).
- Fixtures (`e2e/fixtures.ts`): `newUser` (a unique user, for tests that register through the UI), `createUser` (registered through the API), `pageFor(user)` (a page in its own browser context, signed in through the API), and `errors`.
- CI: the `e2e` job in `.github/workflows/ci.yml` runs the suite on every push to `main` and every pull request, once the `check` job (lint, build, unit tests) has passed. It checks out insane-node-rest-api's `main` next to this repo, builds it, migrates a throwaway MariaDB, and uploads the HTML report and traces when a test fails.
- Environment variables: `API_DIR` (default `../insane-node-rest-api`), `E2E_API_CMD` (default `npm run dev`), `E2E_API_URL` (default `http://localhost:3000`), `E2E_WORKERS` (default 2 locally).

## Development notes

- ESLint and Prettier are configured; use `npm run lint` and `npm run format` to keep code consistent.
- TypeScript project references are configured (`tsconfig.app.json`, `tsconfig.node.json`, `tsconfig.e2e.json`).

## Contributing

Contributions are welcome. Please open an issue to discuss changes, then submit a pull request. Include reasonable tests and update docs where applicable.

## License

This project is covered by the LICENSE file in the repository.
