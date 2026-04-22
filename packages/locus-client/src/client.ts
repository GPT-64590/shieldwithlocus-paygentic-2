const DEFAULT_BACKOFF_MS = [1000, 3000, 9000]; // 3 retries on 5xx

export interface LocusClientOptions {
  baseUrl: string;
  /** Supplies a fresh JWT on each call. Allows refresh without client recreation. */
  getToken: () => Promise<string>;
  /** Retry backoff in ms per attempt. Defaults to [1000, 3000, 9000]. */
  backoffMs?: number[];
  /** Optional user-agent suffix for observability. */
  userAgent?: string;
}

export class LocusClient {
  private readonly baseUrl: string;
  private readonly getToken: () => Promise<string>;
  private readonly backoffMs: number[];
  private readonly userAgent?: string;

  constructor(opts: LocusClientOptions) {
    this.baseUrl = opts.baseUrl.replace(/\/$/, '');
    this.getToken = opts.getToken;
    this.backoffMs = opts.backoffMs ?? DEFAULT_BACKOFF_MS;
    this.userAgent = opts.userAgent;
  }

  /**
   * Low-level request. Adds auth header, retries on 5xx with backoff, returns raw Response.
   * Throws after exhausting retries. Does NOT retry 4xx; caller handles those.
   */
  async request(path: string, init: RequestInit = {}): Promise<Response> {
    const url = `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
    const token = await this.getToken();
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(this.userAgent ? { 'User-Agent': this.userAgent } : {}),
      ...(init.headers as Record<string, string> | undefined),
    };

    let attempt = 0;
    while (true) {
      const res = await fetch(url, { ...init, headers });
      if (res.status < 500) return res;
      if (attempt >= this.backoffMs.length) {
        throw new Error(`Locus API ${res.status} after ${attempt + 1} attempts: ${url}`);
      }
      await new Promise((r) => setTimeout(r, this.backoffMs[attempt]));
      attempt++;
    }
  }

  async json<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await this.request(path, init);
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}: ${await res.text()}`);
    return (await res.json()) as T;
  }
}
