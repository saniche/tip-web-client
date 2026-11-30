import { provideRouter, Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { vi } from 'vitest';
import { App } from './app';
import { routes } from './app.routes';
import { AuthStore } from './core/state/auth-store';

describe('App', () => {
  beforeEach(async () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes),
        { provide: AuthStore, useValue: {
          ensureAuthenticated: vi.fn(() => Promise.resolve(false)),
          login: vi.fn(),
          logout: vi.fn(),
          isAuthenticated: signal(false),
          authSession: signal({ token: null, sessionKey: null, user: null }),
        } },
      ],
    }).compileComponents();
  });

  describe('App session actions', () => {
    async function renderShell(isAuthenticated: boolean) {
      const auth = {
        ensureAuthenticated: vi.fn(() => Promise.resolve(isAuthenticated)),
        login: vi.fn(),
        logout: vi.fn(),
        isAuthenticated: signal(isAuthenticated),
        authSession: signal({ token: 't', sessionKey: 's', user: { email: 'user@example.test', name: null } }),
      };
      TestBed.overrideProvider(AuthStore, { useValue: auth });
      const fixture = TestBed.createComponent(App);
      fixture.detectChanges();
      const button = fixture.nativeElement.querySelector('.app-shell__session button') as HTMLButtonElement;
      return { auth, button };
    }

    it('ends the Keycloak session on logout', async () => {
      const { auth, button } = await renderShell(true);
      button.click();
      expect(auth.logout).toHaveBeenCalledOnce();
    });

    it('signs in through Keycloak and returns to the current page', async () => {
      const { auth, button } = await renderShell(false);
      expect(button.textContent).toContain('Login');
      button.click();
      expect(auth.login).toHaveBeenCalledExactlyOnceWith(TestBed.inject(Router).url);
    });
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the shell navigation', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.app-shell__brand')?.textContent).toContain('Talent Intelligent Platform');
    expect(compiled.textContent).toContain('Dashboard');
    expect(compiled.textContent).toContain('Login');
    expect(compiled.textContent).toContain('Jobs');
    expect(compiled.textContent).toContain('Job Matching');
    expect(compiled.textContent).toContain('Applications');
    expect(compiled.querySelectorAll('nav[aria-label="Primary"]')).toHaveLength(1);
    expect(compiled.querySelector('[aria-label="Workflow status"]')).toBeNull();
    expect(compiled.querySelector('.app-shell__session')).toBeTruthy();
  });
});
