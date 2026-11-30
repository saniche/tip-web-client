import { TestBed } from '@angular/core/testing';
import { EventTypes, OidcClientNotification, OidcSecurityService, PublicEventsService } from 'angular-auth-oidc-client';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from './auth-store';

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, String(value)),
  };
}

describe('AuthStore', () => {
  let accessToken: string;
  let claims: Record<string, unknown> | null;
  let events: Subject<OidcClientNotification<unknown>>;
  let oidc: {
    isAuthenticated$: BehaviorSubject<{ isAuthenticated: boolean }>;
    checkAuth: ReturnType<typeof vi.fn>;
    getAccessToken: ReturnType<typeof vi.fn>;
    getPayloadFromIdToken: ReturnType<typeof vi.fn>;
    authorize: ReturnType<typeof vi.fn>;
    logoffAndRevokeTokens: ReturnType<typeof vi.fn>;
  };

  function createStore(): AuthStore {
    TestBed.configureTestingModule({
      providers: [
        { provide: OidcSecurityService, useValue: oidc },
        { provide: PublicEventsService, useValue: { registerForEvents: () => events } },
      ],
    });
    return TestBed.inject(AuthStore);
  }

  beforeEach(() => {
    accessToken = 'access-1';
    claims = { sub: 'user-1', sid: 'sid-1', email: ' user@example.test ', name: 'Ada Lovelace' };
    events = new Subject();
    oidc = {
      isAuthenticated$: new BehaviorSubject<{ isAuthenticated: boolean }>({ isAuthenticated: false }),
      checkAuth: vi.fn(() => of({ isAuthenticated: true })),
      getAccessToken: vi.fn(() => of(accessToken)),
      getPayloadFromIdToken: vi.fn(() => of(claims)),
      authorize: vi.fn(),
      logoffAndRevokeTokens: vi.fn(() => of(null)),
    };
    vi.stubGlobal('sessionStorage', memoryStorage());
    vi.stubGlobal('localStorage', memoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  it('maps the ID token claims to the session once authenticated', async () => {
    const store = createStore();

    await expect(store.ensureAuthenticated()).resolves.toBe(true);
    expect(store.isAuthenticated()).toBe(true);
    expect(store.authSession()).toEqual({
      token: 'access-1',
      sessionKey: 'sid-1',
      user: { email: 'user@example.test', name: 'Ada Lovelace' },
    });
  });

  it('checks the Keycloak session only once per page load', async () => {
    const store = createStore();
    await Promise.all([store.ensureAuthenticated(), store.Refresh()]);
    expect(oidc.checkAuth).toHaveBeenCalledOnce();
  });

  it('keeps the session key stable when the access token is refreshed', async () => {
    const store = createStore();
    await store.ensureAuthenticated();

    accessToken = 'access-2';
    events.next({ type: EventTypes.NewAuthenticationResult });
    await vi.waitFor(() => expect(store.authSession().token).toBe('access-2'));
    expect(store.authSession().sessionKey).toBe('sid-1');
  });

  it('falls back to subject and auth time when the token has no sid', async () => {
    claims = { sub: 'user-1', auth_time: 1700000000, email: 'user@example.test', preferred_username: 'ada' };
    const store = createStore();
    await store.ensureAuthenticated();

    expect(store.authSession().sessionKey).toBe('user-1:1700000000');
    expect(store.authSession().user).toEqual({ email: 'user@example.test', name: 'ada' });
  });

  it('treats a token without an email claim as signed out', async () => {
    claims = { sub: 'user-1', sid: 'sid-1' };
    const store = createStore();

    await expect(store.ensureAuthenticated()).resolves.toBe(false);
    expect(store.authSession()).toEqual({ token: null, sessionKey: null, user: null });
  });

  it('reports signed out when the session check fails', async () => {
    oidc.checkAuth.mockReturnValue(throwError(() => new Error('discovery failed')));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = createStore();

    await expect(store.ensureAuthenticated()).resolves.toBe(false);
    expect(store.isAuthenticated()).toBe(false);
  });

  it('remembers a safe return URL and redirects to Keycloak sign-in', () => {
    const store = createStore();
    store.login('/profiles?tab=cv');

    expect(oidc.authorize).toHaveBeenCalledExactlyOnceWith();
    expect(store.consumeReturnUrl()).toBe('/profiles?tab=cv');
    expect(store.consumeReturnUrl()).toBeNull();
  });

  it.each(['https://evil.example', '//evil.example', '/auth/callback', 'profiles'])(
    'ignores the unsafe return URL %s',
    (url) => {
      const store = createStore();
      store.login(url);
      expect(store.consumeReturnUrl()).toBeNull();
    },
  );

  it('opens the Keycloak registration page', () => {
    const store = createStore();
    store.register('/dashboard');

    expect(oidc.authorize).toHaveBeenCalledExactlyOnceWith(undefined, { customParams: { prompt: 'create' } });
  });

  it('clears the session and ends the Keycloak session on logout', async () => {
    const store = createStore();
    await store.ensureAuthenticated();

    store.logout();

    expect(store.isAuthenticated()).toBe(false);
    expect(oidc.logoffAndRevokeTokens).toHaveBeenCalledOnce();
  });

  it('removes the token stored by the previous login flow', () => {
    sessionStorage.setItem('auth_state', '{"token":"old"}');
    localStorage.setItem('auth_state', '{"token":"older"}');

    createStore();

    expect(sessionStorage.getItem('auth_state')).toBeNull();
    expect(localStorage.getItem('auth_state')).toBeNull();
  });
});
