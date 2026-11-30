# Migrate web client authentication to Keycloak (OIDC Authorization Code + PKCE)

## Why

The backend API (`job-process-api`) now validates access tokens issued by Keycloak. Its own `POST /auth/login` and `POST /auth/register` endpoints are no longer the source of identity, so the client's local email/password flow no longer works.

The client currently:

- logs in through `POST /auth/login`,
- keeps the token in sessionStorage with a hardcoded 23-hour lifetime,
- has no token refresh.

## Keycloak client (already configured)

| Setting | Value |
| --- | --- |
| Realm / issuer (dev) | `http://localhost:8080/realms/job-process` |
| Client ID | `job-process-web` (public client) |
| Flow | Authorization Code + PKCE (`S256`); implicit and direct access grants disabled |
| Redirect URIs | `http://localhost:4200/*`, `http://127.0.0.1:4200/*` (and others) |
| Post-logout redirect URIs | `+` (same as redirect URIs) |
| Web origins | `+` |
| Audience mapper | adds `job-process-api` to the access token `aud` |

## Scope

- [ ] Add `angular-auth-oidc-client` and configure it for each environment:
  - authority (issuer)
  - `clientId: job-process-web`
  - `scope: openid profile email`
  - redirect to `/auth/callback`
  - refresh tokens and silent renew
- [ ] Replace the login form with a **Sign in** button that redirects to Keycloak.
- [ ] Replace the register form with a **Create account** button that opens the Keycloak signup page (`prompt=create`).
- [ ] Add a public `/auth/callback` route that completes the code exchange and returns the user to their original URL.
- [ ] Make logout end the Keycloak session (`post_logout_redirect_uri` = app origin).
- [ ] Interceptor:
  - attach the Keycloak access token to `environment.baseUrl` requests,
  - on a 401 for the current session, start a new login.
- [ ] Guard:
  - run an async `checkAuth` before routes that need a signed-in user,
  - preserve `returnUrl`.
- [ ] Take the user's identity (`email`, `name`) from ID token claims. Keep per-user local storage keyed by email so saved data isn't lost.
- [ ] Use a stable per-login `sessionKey` (from the `sid` claim) for the "stale response" checks in the stores. Otherwise every token refresh would discard in-flight responses.
- [ ] Remove `LocalAuthStore`, `TipApi.login` / `TipApi.register` and the unused auth models. Clear the legacy `auth_state` storage keys.
- [ ] Update unit tests and the README sections on authentication, browser storage, routes and API configuration.

## Acceptance criteria

- Login, logout and registration all go through Keycloak.
- API calls carry a Bearer token whose `aud` contains `job-process-api`.
- Tokens refresh without a page reload, and in-flight requests are not dropped when they do.
- Opening a protected route while signed out redirects to Keycloak and comes back to the original URL.
- `npm test -- --watch=false` and the production build pass in CI.

## Out of scope

- Keycloak realm and client configuration (already done).
- Role-based UI or authorization checks.
- Staging and production issuer URLs. These are placeholders until those Keycloak instances exist.

## Notes

- Self-registration requires **User registration** to be enabled on the `job-process` realm.
