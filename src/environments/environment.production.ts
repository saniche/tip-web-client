export const environment = {
  production: true,
  baseUrl: 'https://tip-api.domain.dev/api/v1',
  auth: {
    // TODO: replace with the production Keycloak realm issuer URL.
    authority: 'https://auth.domain.dev/realms/job-process',
    clientId: 'job-process-web',
    scope: 'openid profile email',
  },
};
