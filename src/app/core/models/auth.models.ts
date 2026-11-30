export interface AuthSession {
  /** Current Keycloak access token; rotates on every refresh. */
  token: string | null;
  user: User | null;
  /** Identifies one Keycloak login; unchanged by token refresh. */
  sessionKey: string | null;
}

export interface User {
  email: string;
  name: string | null;
}
