import { inject } from '@angular/core';
import { CanActivateFn } from '@angular/router';
import { AuthStore } from '../state/auth-store';

/** Lets signed-in users through; sends everyone else to Keycloak and back to `state.url`. */
export const authGuard: CanActivateFn = async (_route, state) => {
  const authStore = inject(AuthStore);
  if (await authStore.ensureAuthenticated()) {
    return true;
  }

  authStore.login(state.url);
  return false;
};

/** Route guard for /auth/register: opens the Keycloak account creation page. */
export const registerRedirectGuard: CanActivateFn = () => {
  inject(AuthStore).register();
  return false;
};
