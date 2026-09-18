/**
 * In-memory access-token holder (5–15 min JWT, never persisted).
 *
 * The axios request interceptor reads this synchronously, which avoids both
 * localStorage (XSS-readable) and a store -> api -> client -> store circular
 * import. The Pinia auth store is the sole writer (login / refresh / logout).
 * Refresh itself travels in the httpOnly `gons.refresh` cookie, so this
 * module never touches cookies.
 */
let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}
