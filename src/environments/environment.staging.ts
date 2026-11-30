export const environment = {
  production: false,
  baseUrl: 'https://staging-api.tip.example.com/api',
  auth: {
    // TODO: replace with the staging Keycloak realm issuer URL.
    authority: 'https://staging-auth.tip.example.com/realms/job-process',
    clientId: 'job-process-web',
    scope: 'openid profile email',
  },
};
