import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthStore } from '../state/auth-store';
import { environment } from '../../../environments/environment';

/** Adds the Keycloak access token to backend API requests and re-authenticates on 401. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const apiBase = environment.baseUrl.replace(/\/$/, '');
  const isApiRequest = request.url === apiBase || request.url.startsWith(`${apiBase}/`);
  if (!isApiRequest) {
    return next(request);
  }

  const authStore = inject(AuthStore);
  const router = inject(Router);
  const { token, sessionKey } = authStore.authSession();
  const authenticatedRequest = token
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;

  return next(authenticatedRequest).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !!sessionKey &&
        authStore.authSession().sessionKey === sessionKey
      ) {
        authStore.login(router.url);
      }

      return throwError(() => error);
    }),
  );
};
