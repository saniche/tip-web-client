import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../core/state/auth-store';
import { AuthCallback } from './auth-callback';

describe('AuthCallback', () => {
  let auth: {
    ensureAuthenticated: ReturnType<typeof vi.fn>;
    consumeReturnUrl: ReturnType<typeof vi.fn>;
  };
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    auth = {
      ensureAuthenticated: vi.fn(() => Promise.resolve(true)),
      consumeReturnUrl: vi.fn(() => '/profiles'),
    };
    TestBed.configureTestingModule({
      imports: [AuthCallback],
      providers: [provideRouter([]), { provide: AuthStore, useValue: auth }],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });

  async function render() {
    const fixture = TestBed.createComponent(AuthCallback);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('returns to the page saved before sign-in', async () => {
    await render();
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/profiles', { replaceUrl: true });
  });

  it('falls back to the dashboard', async () => {
    auth.consumeReturnUrl.mockReturnValue(null);
    await render();
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/dashboard', { replaceUrl: true });
  });

  it('offers to try again when sign-in fails', async () => {
    auth.ensureAuthenticated.mockResolvedValue(false);
    const element = await render();
    expect(navigate).not.toHaveBeenCalled();
    expect(element.textContent).toContain('Sign-in could not be completed');
    expect(element.querySelector('a[href="/auth"]')).toBeTruthy();
  });
});
