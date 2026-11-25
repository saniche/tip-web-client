import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthSession } from '../models/auth.models';
import { AuthStore } from '../state/auth-store';
import { authInterceptor } from './auth.interceptor';
import { environment } from '../../../environments/environment';

describe('authInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let session: AuthSession;
  let auth: { authSession: () => AuthSession; login: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    session = { token: 'access-1', sessionKey: 'sid-1', user: { email: 'user@example.test', name: null } };
    auth = { authSession: () => session, login: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthStore, useValue: auth },
        { provide: Router, useValue: { url: '/jobs/interests?company=Contoso' } },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
  });

  it('sends the Keycloak access token to the backend API', () => {
    const url = `${environment.baseUrl}/profile`;
    http.get(url).subscribe();
    const request = controller.expectOne(url);
    expect(request.request.headers.get('Authorization')).toBe('Bearer access-1');
    request.flush({});
  });

  it('sends no Authorization header when signed out', () => {
    session = { token: null, sessionKey: null, user: null };
    const url = `${environment.baseUrl}/jobs/normalized`;
    http.get(url).subscribe();
    const request = controller.expectOne(url);
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});
  });

  it('starts a new sign-in that returns to the current page on an API 401', () => {
    const url = `${environment.baseUrl}/jobs/interests`;
    http.get(url).subscribe({ error: () => {} });
    controller.expectOne(url).flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(auth.login).toHaveBeenCalledExactlyOnceWith('/jobs/interests?company=Contoso');
  });

  it('keeps the session when the token was refreshed while the request was in flight', () => {
    const url = `${environment.baseUrl}/profile`;
    http.get(url).subscribe();
    session = { ...session, token: 'access-2' };
    const request = controller.expectOne(url);
    expect(request.request.headers.get('Authorization')).toBe('Bearer access-1');
    request.flush({});
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('does not sign in again when a request from an older session returns 401', () => {
    const url = `${environment.baseUrl}/profile`;
    http.get(url).subscribe({ error: () => {} });
    session = { ...session, sessionKey: 'sid-2' };
    controller.expectOne(url).flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('does not send credentials or sign in for unrelated requests', () => {
    http.get('https://example.test/data').subscribe({ error: () => {} });
    const request = controller.expectOne('https://example.test/data');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.login).not.toHaveBeenCalled();
  });
});
