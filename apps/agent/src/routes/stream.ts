import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';

export const streamRoute = new Hono();

// In-memory fan-out. Dashboard subscribes; orchestrator pushes via publishEvent().
const subscribers = new Set<(ev: unknown) => void>();

/**
 * Ring buffer of the most recent `log_line` events, so the dashboard can show
 * history on page load instead of an empty terminal. Ephemeral (in-memory only,
 * cleared on agent restart) — fine for a live operator view; detection state
 * already persists in Postgres via incidents/audit_log.
 */
const LOG_BUFFER_SIZE = 500;
const logBuffer: Record<string, unknown>[] = [];

export function getRecentLogLines(limit = 200): Record<string, unknown>[] {
  const n = Math.max(1, Math.min(limit, LOG_BUFFER_SIZE));
  return logBuffer.slice(-n);
}

export function publishEvent(ev: Record<string, unknown>): void {
  if (ev?.type === 'log_line') {
    logBuffer.push(ev);
    if (logBuffer.length > LOG_BUFFER_SIZE) {
      logBuffer.splice(0, logBuffer.length - LOG_BUFFER_SIZE);
    }
  }
  for (const fn of subscribers) fn(ev);
}

streamRoute.get('/api/stream', (c) =>
  streamSSE(c, async (stream) => {
    const fn = (ev: unknown) => {
      stream.writeSSE({ data: JSON.stringify(ev) });
    };
    subscribers.add(fn);
    stream.onAbort(() => subscribers.delete(fn));
    // keepalive
    while (!stream.aborted) {
      await stream.sleep(30_000);
      await stream.writeSSE({ event: 'ping', data: 'keepalive' });
    }
  })
);

/**
 * Initial log history — called by the dashboard's LogTerminal on mount so a
 * reloaded tab sees the recent attack traffic instead of an empty panel.
 */
streamRoute.get('/api/logs/recent', (c) => {
  const limitParam = c.req.query('limit');
  const limit = limitParam ? parseInt(limitParam, 10) : 200;
  return c.json({ logs: getRecentLogLines(limit) });
});
