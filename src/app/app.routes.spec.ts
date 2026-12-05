import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from './app.routes';
import { authGuard } from './core/guards/auth.guard';
import { AuthStore } from './core/state/auth-store';

@Component({ template: '' })
class RouteTestPage {}

const publicPaths = ['', 'dashboard', 'normalized-jobs', 'auth', 'auth/callback', 'auth/register', '**'];
const protectedUrls = [
  '/profile',
  '/profiles',
  '/profiles/new',
  '/profiles/profile-1',
  '/profiles/profile-1/edit',
  '/jobs/interests',
  '/normalize-job',
  '/normalized-jobs/job-1',
  '/matching-session',
  '/matching-reports',
  '/matching-reports/report-1',
  '/applications',
  '/applications/new',
  '/applications/application-1',
  '/tailoring-session?jobId=job-1',
  '/tailored-cvs',
  '/tailored-cvs/new/job/job-1',
  '/tailored-cvs/new/report/report-1',
  '/tailored-cvs/request-1',
  '/tailored-cvs/request-1/documents/document-1',
];

describe('route authentication policy', () => {
  const auth = {
    ensureAuthenticated: vi.fn(() => Promise.resolve(false)),
    login: vi.fn(),
    register: vi.fn(),
  };
  let router: Router;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    auth.ensureAuthenticated.mockReset().mockResolvedValue(false);
    auth.login.mockClear();
    auth.register.mockClear();
    const testRoutes: Routes = routes.map((route) =>
      route.redirectTo !== undefined
        ? route
        : { ...route, component: RouteTestPage, loadComponent: undefined },
    );
    TestBed.configureTestingModule({
      providers: [provideRouter(testRoutes), { provide: AuthStore, useValue: auth }],
    });
    router = TestBed.inject(Router);
    harness = await RouterTestingHarness.create();
  });

  it('requires the existing guard on every feature route except the public pages', () => {
    for (const route of routes) {
      if (publicPaths.includes(route.path ?? '')) {
        expect(route.canActivate ?? [], route.path).not.toContain(authGuard);
      } else {
        expect(route.canActivate, route.path).toContain(authGuard);
      }
    }
  });

  it('places profile creation before the profile detail route', () => {
    expect(routes.findIndex((route) => route.path === 'profiles/new'))
      .toBeLessThan(routes.findIndex((route) => route.path === 'profiles/:id'));
  });

  it('allows public pages and preserves dashboard redirects while signed out', async () => {
    for (const url of ['/dashboard', '/normalized-jobs', '/auth', '/auth/callback']) {
      await harness.navigateByUrl(url, RouteTestPage);
      expect(router.url).toBe(url);
    }
    for (const url of ['/', '/unknown']) {
      await harness.navigateByUrl(url, RouteTestPage);
      expect(router.url).toBe('/dashboard');
    }
  });

  it('sends protected destinations to Keycloak sign-in with the original URL', async () => {
    for (const url of protectedUrls) {
      auth.login.mockClear();
      await harness.navigateByUrl('/dashboard', RouteTestPage);
      await harness.navigateByUrl(url);
      expect(router.url).toBe('/dashboard');
      expect(auth.login).toHaveBeenCalledExactlyOnceWith(url);
    }
  });

  it('opens Keycloak account creation from the register route', async () => {
    await harness.navigateByUrl('/dashboard', RouteTestPage);
    await harness.navigateByUrl('/auth/register');
    expect(auth.register).toHaveBeenCalledOnce();
    expect(router.url).toBe('/dashboard');
  });

  it('allows authenticated users to reach every protected destination', async () => {
    auth.ensureAuthenticated.mockResolvedValue(true);
    for (const url of protectedUrls) {
      await harness.navigateByUrl(url, RouteTestPage);
      expect(router.url).toBe(url);
    }
  });
});
