import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../state/auth-store';
import { authGuard, registerRedirectGuard } from './auth.guard';

describe('authGuard', () => {
  let auth: {
    ensureAuthenticated: ReturnType<typeof vi.fn>;
    login: ReturnType<typeof vi.fn>;
    register: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    auth = {
      ensureAuthenticated: vi.fn(() => Promise.resolve(false)),
      login: vi.fn(),
      register: vi.fn(),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AuthStore, useValue: auth }] });
  });

  function runGuard() {
    return TestBed.runInInjectionContext(() =>
      authGuard(new ActivatedRouteSnapshot(), { url: '/jobs/interests' } as RouterStateSnapshot),
    );
  }

  it('allows access once the Keycloak session is restored', async () => {
    auth.ensureAuthenticated.mockResolvedValue(true);

    await expect(runGuard()).resolves.toBe(true);
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('sends signed-out users to Keycloak with the requested URL', async () => {
    await expect(runGuard()).resolves.toBe(false);
    expect(auth.login).toHaveBeenCalledExactlyOnceWith('/jobs/interests');
  });

  it('opens the Keycloak sign-up page for the register route', () => {
    const result = TestBed.runInInjectionContext(() =>
      registerRedirectGuard(new ActivatedRouteSnapshot(), {} as RouterStateSnapshot),
    );
    expect(result).toBe(false);
    expect(auth.register).toHaveBeenCalledOnce();
  });
});
