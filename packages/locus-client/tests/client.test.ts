import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LocusClient } from '../src/client.js';

describe('LocusClient', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('includes Authorization: Bearer <token> header', async () => {
    fetchMock.mockResolvedValue(new Response('{"ok":true}', { status: 200 }));
    const c = new LocusClient({ baseUrl: 'https://api.example.com', getToken: async () => 'tok123' });
    await c.request('/test');
    expect(fetchMock).toHaveBeenCalled();
    const headers = fetchMock.mock.calls[0][1].headers;
    expect(headers.Authorization).toBe('Bearer tok123');
  });

  it('retries once on 500 with backoff', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response('fail', { status: 500 }))
      .mockResolvedValueOnce(new Response('{"ok":true}', { status: 200 }));
    const c = new LocusClient({
      baseUrl: 'https://x.example',
      getToken: async () => 't',
      backoffMs: [10],
    });
    const res = await c.request('/test');
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does NOT retry on 4xx', async () => {
    fetchMock.mockResolvedValueOnce(new Response('bad', { status: 400 }));
    const c = new LocusClient({ baseUrl: 'https://x.example', getToken: async () => 't' });
    const res = await c.request('/test');
    expect(res.status).toBe(400);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('throws after exhausting retries on 5xx', async () => {
    fetchMock.mockResolvedValue(new Response('fail', { status: 503 }));
    const c = new LocusClient({
      baseUrl: 'https://x.example',
      getToken: async () => 't',
      backoffMs: [1, 1, 1],
    });
    await expect(c.request('/test')).rejects.toThrow(/5\d\d/);
    expect(fetchMock).toHaveBeenCalledTimes(4); // initial + 3 retries
  });
});
