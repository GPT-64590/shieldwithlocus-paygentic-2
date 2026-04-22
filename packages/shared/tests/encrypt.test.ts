import { describe, it, expect } from 'vitest';
import { encrypt, decrypt } from '../src/encrypt.js';

const KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('encrypt / decrypt', () => {
  it('roundtrips a short plaintext', () => {
    const ciphertext = encrypt('hello world', KEY);
    expect(decrypt(ciphertext, KEY)).toBe('hello world');
  });

  it('produces different ciphertexts for the same plaintext (fresh IV)', () => {
    const a = encrypt('same', KEY);
    const b = encrypt('same', KEY);
    expect(a).not.toBe(b);
  });

  it('formats as iv:tag:ciphertext (3 hex segments)', () => {
    const out = encrypt('x', KEY);
    const parts = out.split(':');
    expect(parts).toHaveLength(3);
    for (const p of parts) expect(p).toMatch(/^[0-9a-f]+$/);
  });

  it('decrypt fails on tampered ciphertext', () => {
    const out = encrypt('secret', KEY);
    const [iv, tag, ct] = out.split(':');
    const tampered = `${iv}:${tag}:${ct!.replace(/.$/, (c) => (c === 'a' ? 'b' : 'a'))}`;
    expect(() => decrypt(tampered, KEY)).toThrow();
  });

  it('decrypt fails on wrong key', () => {
    const out = encrypt('secret', KEY);
    const wrongKey = 'f'.repeat(64);
    expect(() => decrypt(out, wrongKey)).toThrow();
  });

  it('rejects non-64-char key', () => {
    expect(() => encrypt('x', 'short')).toThrow();
  });
});
