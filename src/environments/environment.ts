export const environment = {
  production: false,
  baseUrl: 'http://localhost:8000/api/v1',
  auth: {
    authority: 'http://localhost:8080/realms/job-process',
    clientId: 'job-process-web',
    scope: 'openid profile email',
  },
};
