import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthStore } from '../../../core/state/auth-store';

/** Landing page for the Keycloak redirect: finishes sign-in and returns to the saved URL. */
@Component({
  imports: [RouterLink],
  selector: 'app-auth-callback',
  template: `
    <section class="text-center py-5" role="status" aria-live="polite">
      @if (failed()) {
        <p>Sign-in could not be completed.</p>
        <a class="btn btn-primary" routerLink="/auth">Try again</a>
      } @else {
        <p>Signing you in…</p>
      }
    </section>
  `,
})
export class AuthCallback implements OnInit {
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);

  protected readonly failed = signal(false);

  async ngOnInit(): Promise<void> {
    if (!(await this.authStore.ensureAuthenticated())) {
      this.failed.set(true);
      return;
    }
    await this.router.navigateByUrl(this.authStore.consumeReturnUrl() ?? '/dashboard', {
      replaceUrl: true,
    });
  }
}
