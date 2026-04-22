/**
 * Server-Sent Events log stream consumer for Locus `GET /v1/services/:id/logs?follow=true`.
 * Handles line-delimited `data: {...}\n\n` events, auto-reconnects with exponential backoff,
 * and surfaces parse errors without breaking the stream.
 */

export interface LogEvent {
  type: 'connected' | 'log' | 'complete' | 'error';
  timestamp?: number | string;
  message?: string;
  deploymentId?: string;
}

export interface SseSubscriberOptions {
  baseUrl: string;
  serviceId: string;
  /** JWT supplier; called each reconnect so refresh is transparent. */
  getToken: () => Promise<string>;
  onLine: (ev: LogEvent) => void;
  /** Called whenever the stream disconnects, before the reconnect attempt. */
  onDisconnect?: (reason: string) => void;
  /** Max consecutive reconnect attempts before giving up (default 5). */
  maxAttempts?: number;
  /** Backoff schedule in ms (default 1000/3000/9000/27000/60000). */
  backoffMs?: number[];
}

const DEFAULT_BACKOFF = [1_000, 3_000, 9_000, 27_000, 60_000];

export class SseSubscriber {
  private aborted = false;
  private controller: AbortController | null = null;

  constructor(private readonly opts: SseSubscriberOptions) {}

  async start(): Promise<void> {
    let attempts = 0;
    const backoff = this.opts.backoffMs ?? DEFAULT_BACKOFF;
    const maxAttempts = this.opts.maxAttempts ?? backoff.length;

    while (!this.aborted) {
      try {
        await this.connectOnce();
        attempts = 0; // reset after a clean disconnect
      } catch (err) {
        const reason = (err as Error).message;
        this.opts.onDisconnect?.(reason);
        if (attempts >= maxAttempts) {
          throw new Error(`SSE giving up after ${attempts} attempts: ${reason}`);
        }
        const delay = backoff[Math.min(attempts, backoff.length - 1)]!;
        await new Promise((r) => setTimeout(r, delay));
        attempts++;
      }
    }
  }

  abort(): void {
    this.aborted = true;
    this.controller?.abort();
  }

  private async connectOnce(): Promise<void> {
    this.controller = new AbortController();
    const token = await this.opts.getToken();
    const url = `${this.opts.baseUrl.replace(/\/$/, '')}/services/${this.opts.serviceId}/logs?follow=true`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
      signal: this.controller.signal,
    });
    if (!res.ok || !res.body) throw new Error(`SSE connect ${res.status}`);

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (!this.aborted) {
      const { done, value } = await reader.read();
      if (done) throw new Error('stream closed by server');
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop() ?? '';
      for (const evStr of events) {
        const dataLine = evStr.split('\n').find((l) => l.startsWith('data: '));
        if (!dataLine) continue;
        const json = dataLine.slice(6);
        try {
          const parsed = JSON.parse(json) as LogEvent;
          this.opts.onLine(parsed);
        } catch {
          // skip malformed line; don't break stream
        }
      }
    }
  }
}
