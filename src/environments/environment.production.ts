export const environment = {
  production: true,
  baseUrl: 'https://tip-api.saniche.dev/api/v1',
  auth: {
    // The realm name must match the realm created on the production Keycloak.
    authority: 'https://auth.saniche.dev/realms/job-process',
    clientId: 'job-process-web',
    scope: 'openid profile email',
  },
};
