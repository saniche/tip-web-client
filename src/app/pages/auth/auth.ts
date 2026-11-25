import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AuthStore } from '../../core/state/auth-store';

@Component({
  imports: [RouterLink],
  selector: 'app-auth',
  styleUrl: './auth.scss',
  templateUrl: './auth.html',
})
export class Auth {
  private readonly authStore = inject(AuthStore);
  private readonly returnUrl = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((params) => params.get('returnUrl') ?? '/dashboard')),
    { initialValue: '/dashboard' },
  );

  protected readonly isAuthenticated = this.authStore.isAuthenticated;
  protected readonly auth = this.authStore.authSession;

  protected signIn(): void {
    this.authStore.login(this.returnUrl());
  }

  protected createAccount(): void {
    this.authStore.register(this.returnUrl());
  }
}
