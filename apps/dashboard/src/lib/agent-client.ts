import { env } from './env';

/** Server-side fetch wrapper to the agent service. NEVER call from a client component. */
export async function agentGet<T>(path: string): Promise<T> {
  const base = env.AGENT_INTERNAL_URL.replace(/\/$/, '');
  const url = `${base}${path.startsWith('/') ? path : `/${path}`}`;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`agent GET ${path} → ${res.status}`);
  return (await res.json()) as T;
}

export async function agentPost<T>(path: string, body?: unknown): Promise<T> {
  const base = env.AGENT_INTERNAL_URL.replace(/\/$/, '');
  const url = `${base}${path.startsWith('/') ? path : `/${path}`}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`agent POST ${path} → ${res.status}`);
  return (await res.json()) as T;
}
