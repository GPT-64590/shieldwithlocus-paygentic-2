import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Verify a Locus webhook delivery's `X-Locus-Signature` header.
 * Returns true iff the HMAC-SHA256 hex digest matches. Timing-safe.
 */
export function verifyWebhookSignature(body: string, signature: string, secret: string): boolean {
  const expected = createHmac('sha256', secret).update(body).digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(signature, 'hex');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
