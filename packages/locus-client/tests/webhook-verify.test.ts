import { describe, it, expect } from 'vitest';
import { createHmac } from 'node:crypto';
import { verifyWebhookSignature } from '../src/webhook-verify.js';

const SECRET = 'wh_secret_xyz';
const BODY = '{"event":"deployment.healthy","id":"d1"}';

function sign(body: string, secret: string): string {
  return createHmac('sha256', secret).update(body).digest('hex');
}

describe('verifyWebhookSignature', () => {
  it('accepts a valid signature', () => {
    const sig = sign(BODY, SECRET);
    expect(verifyWebhookSignature(BODY, sig, SECRET)).toBe(true);
  });

  it('rejects a tampered body', () => {
    const sig = sign(BODY, SECRET);
    expect(verifyWebhookSignature(BODY + 'x', sig, SECRET)).toBe(false);
  });

  it('rejects a different signature', () => {
    expect(verifyWebhookSignature(BODY, 'deadbeef', SECRET)).toBe(false);
  });

  it('rejects the wrong secret', () => {
    const sig = sign(BODY, 'other_secret');
    expect(verifyWebhookSignature(BODY, sig, SECRET)).toBe(false);
  });

  it('timing-safe (different-length signatures return false, no throw)', () => {
    expect(verifyWebhookSignature(BODY, 'short', SECRET)).toBe(false);
  });
});
