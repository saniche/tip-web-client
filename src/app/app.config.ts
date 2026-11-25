import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { LogLevel, provideAuth } from 'angular-auth-oidc-client';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { authInterceptor } from './core/api/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideRouter(routes),
    provideAuth({
      config: {
        authority: environment.auth.authority,
        clientId: environment.auth.clientId,
        scope: environment.auth.scope,
        responseType: 'code',
        redirectUrl: `${window.location.origin}/auth/callback`,
        postLogoutRedirectUri: window.location.origin,
        useRefreshToken: true,
        silentRenew: true,
        renewTimeBeforeTokenExpiresInSeconds: 30,
        ignoreNonceAfterRefresh: true,
        // Keycloak issues refresh tokens for the standard flow without `offline_access`;
        // requesting it would create long-lived offline sessions instead.
        disableRefreshTokenOfflineAccessScopeWarning: true,
        triggerAuthorizationResultEvent: true,
        logLevel: environment.production ? LogLevel.Error : LogLevel.Warn,
      },
    }),
  ],
};
