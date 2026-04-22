import { describe, it, expect, vi, beforeEach } from 'vitest';
import { exchangeKeyForJwt, whoami } from '../src/auth.js';

describe('exchangeKeyForJwt', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('POSTs apiKey to /auth/exchange and returns token', async () => {
    fetchMock.mockResolvedValue(
      new Response('{"token":"jwt_abc","expiresAt":"2026-05-20T00:00:00Z"}', { status: 200 })
    );
    const out = await exchangeKeyForJwt('https://api', 'claw_xyz');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api/auth/exchange',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ apiKey: 'claw_xyz' }),
      })
    );
    expect(out.token).toBe('jwt_abc');
  });

  it('throws on 401', async () => {
    fetchMock.mockResolvedValue(new Response('bad key', { status: 401 }));
    await expect(exchangeKeyForJwt('https://api', 'claw_bad')).rejects.toThrow(/401/);
  });
});

describe('whoami', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('GETs /auth/whoami with Bearer token', async () => {
    fetchMock.mockResolvedValue(
      new Response('{"userId":"u1","workspaceId":"w1","email":"a@b.c"}', { status: 200 })
    );
    const out = await whoami('https://api', 'jwt');
    expect(fetchMock).toHaveBeenCalled();
    const [, init] = fetchMock.mock.calls[0];
    expect(init.method ?? 'GET').toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt');
    expect(out.workspaceId).toBe('w1');
  });
});
