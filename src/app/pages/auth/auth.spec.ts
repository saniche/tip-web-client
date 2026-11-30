import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthSession } from '../../core/models/auth.models';
import { AuthStore } from '../../core/state/auth-store';
import { Auth } from './auth';

describe('Auth', () => {
  const auth = {
    isAuthenticated: signal(false),
    authSession: signal<AuthSession>({ token: null, sessionKey: null, user: null }),
    login: vi.fn(),
    register: vi.fn(),
  };

  beforeEach(() => {
    auth.isAuthenticated.set(false);
    auth.login.mockClear();
    auth.register.mockClear();
    TestBed.configureTestingModule({
      imports: [Auth],
      providers: [provideRouter([{ path: 'auth', component: Auth }]), { provide: AuthStore, useValue: auth }],
    });
  });

  async function render(url = '/auth') {
    await TestBed.inject(Router).navigateByUrl(url);
    const fixture = TestBed.createComponent(Auth);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function button(element: HTMLElement, label: string): HTMLButtonElement {
    const match = [...element.querySelectorAll('button')].find((b) => b.textContent?.includes(label));
    if (!match) throw new Error(`No "${label}" button`);
    return match;
  }

  it('signs in through Keycloak and returns to the requested page', async () => {
    const element = await render('/auth?returnUrl=%2Fprofiles');
    button(element, 'Sign in').click();
    expect(auth.login).toHaveBeenCalledExactlyOnceWith('/profiles');
  });

  it('defaults the return page to the dashboard', async () => {
    const element = await render();
    button(element, 'Sign in').click();
    expect(auth.login).toHaveBeenCalledExactlyOnceWith('/dashboard');
  });

  it('opens Keycloak account creation', async () => {
    const element = await render();
    button(element, 'Create a new account').click();
    expect(auth.register).toHaveBeenCalledExactlyOnceWith('/dashboard');
  });

  it('shows the signed-in user instead of the sign-in actions', async () => {
    auth.isAuthenticated.set(true);
    auth.authSession.set({ token: 't', sessionKey: 's', user: { email: 'user@example.test', name: null } });
    const element = await render();
    expect(element.textContent).toContain('user@example.test');
    expect(element.querySelector('button')).toBeNull();
  });
});
