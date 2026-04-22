export interface ExchangeResponse {
  token: string;
  expiresAt?: string;
}

export interface WhoamiResponse {
  userId: string;
  workspaceId: string;
  email: string;
}

/**
 * Exchange a Locus `claw_` API key for a 30-day JWT.
 * Uses the `/auth/exchange` endpoint (POST, no auth header required).
 */
export async function exchangeKeyForJwt(
  baseUrl: string,
  apiKey: string,
): Promise<ExchangeResponse> {
  const res = await fetch(`${baseUrl.replace(/\/$/, '')}/auth/exchange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey }),
  });
  if (!res.ok) {
    throw new Error(`exchangeKeyForJwt: ${res.status} ${await res.text()}`);
  }
  return (await res.json()) as ExchangeResponse;
}

/**
 * Refresh an existing JWT. Requires the current valid JWT in the Authorization header.
 * The spec calls `/auth/refresh` with no body.
 */
export async function refreshJwt(baseUrl: string, jwt: string): Promise<ExchangeResponse> {
  const res = await fetch(`${baseUrl.replace(/\/$/, '')}/auth/refresh`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${jwt}` },
  });
  if (!res.ok) throw new Error(`refreshJwt: ${res.status} ${await res.text()}`);
  return (await res.json()) as ExchangeResponse;
}

/**
 * Validate a JWT and identify the workspace it belongs to.
 * Used during user onboarding to confirm the key is live and fetch workspace metadata.
 */
export async function whoami(baseUrl: string, jwt: string): Promise<WhoamiResponse> {
  const res = await fetch(`${baseUrl.replace(/\/$/, '')}/auth/whoami`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${jwt}` },
  });
  if (!res.ok) throw new Error(`whoami: ${res.status} ${await res.text()}`);
  return (await res.json()) as WhoamiResponse;
}
