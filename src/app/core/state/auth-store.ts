import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EventTypes, OidcSecurityService, PublicEventsService } from 'angular-auth-oidc-client';
import { filter, firstValueFrom, merge } from 'rxjs';
import { AuthSession, User } from '../models/auth.models';

const RETURN_URL_STORAGE_KEY = 'tip.auth.returnUrl';
const LEGACY_AUTH_STORAGE_KEY = 'auth_state';

interface IdTokenClaims {
  sub?: string;
  sid?: string;
  auth_time?: number;
  email?: string;
  name?: string;
  preferred_username?: string;
}

const EMPTY_SESSION: AuthSession = { token: null, user: null, sessionKey: null };

/**
 * Facade over the Keycloak OIDC client. Components, guards and stores depend on this
 * class only, so the rest of the app is unaware of the OIDC library.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly oidc = inject(OidcSecurityService);
  private readonly session = signal<AuthSession>(EMPTY_SESSION);
  private authCheck: Promise<boolean> | null = null;

  readonly authSession = this.session.asReadonly();
  readonly isAuthenticated = computed(() => !!this.session().token && !!this.session().user);

  constructor() {
    clearLegacySession();

    const destroyRef = inject(DestroyRef);
    const events = inject(PublicEventsService)
      .registerForEvents()
      .pipe(
        filter((event) =>
          [
            EventTypes.NewAuthenticationResult,
            EventTypes.TokenExpired,
            EventTypes.IdTokenExpired,
            EventTypes.SilentRenewFailed,
          ].includes(event.type),
        ),
      );
    merge(this.oidc.isAuthenticated$, events)
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => void this.syncSession());
  }

  /**
   * Restores the session (or completes the code exchange on /auth/callback) once per
   * page load and resolves with the authentication state.
   */
  ensureAuthenticated(): Promise<boolean> {
    this.authCheck ??= firstValueFrom(this.oidc.checkAuth())
      .then(async (result) => {
        await this.syncSession();
        return result.isAuthenticated && this.isAuthenticated();
      })
      .catch((error: unknown) => {
        console.error('Unable to check the authentication session', error);
        this.session.set(EMPTY_SESSION);
        return false;
      });
    return this.authCheck;
  }

  /** Kept for existing callers; same as {@link ensureAuthenticated}. */
  Refresh(): Promise<boolean> {
    return this.ensureAuthenticated();
  }

  /** Redirects to the Keycloak sign-in page and returns to `returnUrl` afterwards. */
  login(returnUrl?: string): void {
    saveReturnUrl(returnUrl);
    this.oidc.authorize();
  }

  /** Redirects to the Keycloak account creation page. */
  register(returnUrl?: string): void {
    saveReturnUrl(returnUrl);
    this.oidc.authorize(undefined, { customParams: { prompt: 'create' } });
  }

  /** Ends the Keycloak session and returns to the app origin. */
  logout(): void {
    this.session.set(EMPTY_SESSION);
    this.authCheck = null;
    this.oidc.logoffAndRevokeTokens().subscribe({
      error: (error: unknown) => console.error('Unable to sign out from Keycloak', error),
    });
  }

  /** Returns, then forgets, the in-app URL saved before the sign-in redirect. */
  consumeReturnUrl(): string | null {
    try {
      const url = sessionStorage.getItem(RETURN_URL_STORAGE_KEY);
      sessionStorage.removeItem(RETURN_URL_STORAGE_KEY);
      return isSafeReturnUrl(url) ? url : null;
    } catch {
      return null;
    }
  }

  private async syncSession(): Promise<void> {
    const [token, claims] = await Promise.all([
      firstValueFrom(this.oidc.getAccessToken()),
      firstValueFrom(this.oidc.getPayloadFromIdToken()) as Promise<IdTokenClaims | null>,
    ]);
    const user = toUser(claims);
    if (!token || !user || !claims) {
      this.session.set(EMPTY_SESSION);
      return;
    }
    const current = this.session();
    const sessionKey = toSessionKey(claims);
    if (current.token === token && current.sessionKey === sessionKey) return;
    this.session.set({ token, user, sessionKey });
  }
}

function toUser(claims: IdTokenClaims | null): User | null {
  const email = claims?.email?.trim();
  if (!email) return null;
  return { email, name: claims?.name ?? claims?.preferred_username ?? null };
}

/** Stable for the whole Keycloak login, unlike the access token, which rotates on refresh. */
function toSessionKey(claims: IdTokenClaims): string | null {
  if (claims.sid) return claims.sid;
  if (claims.sub) return `${claims.sub}:${claims.auth_time ?? ''}`;
  return null;
}

function isSafeReturnUrl(url: string | null | undefined): url is string {
  return !!url && url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/auth');
}

function saveReturnUrl(returnUrl: string | undefined): void {
  try {
    if (isSafeReturnUrl(returnUrl)) {
      sessionStorage.setItem(RETURN_URL_STORAGE_KEY, returnUrl);
    } else {
      sessionStorage.removeItem(RETURN_URL_STORAGE_KEY);
    }
  } catch (error: unknown) {
    console.error('Unable to remember the return URL', error);
  }
}

/** Removes the token the pre-Keycloak client kept in browser storage. */
function clearLegacySession(): void {
  for (const storage of [globalThis.sessionStorage, globalThis.localStorage]) {
    try {
      storage?.removeItem(LEGACY_AUTH_STORAGE_KEY);
    } catch {
      // Storage may be unavailable (privacy mode); nothing to clean up then.
    }
  }
}
