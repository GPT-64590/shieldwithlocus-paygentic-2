import { describe, it, expect } from 'vitest';
import { RingBuffer } from '../../src/detection/buffer.js';

describe('RingBuffer', () => {
  it('stores up to capacity lines', () => {
    const b = new RingBuffer({ capacity: 3, windowMs: 1_000_000 });
    b.push({ ts: 1, line: 'a' });
    b.push({ ts: 2, line: 'b' });
    b.push({ ts: 3, line: 'c' });
    b.push({ ts: 4, line: 'd' });
    expect(b.snapshot().map((e) => e.line)).toEqual(['b', 'c', 'd']);
  });

  it('drops entries older than windowMs', () => {
    const b = new RingBuffer({ capacity: 100, windowMs: 1_000 });
    const base = 100_000;
    b.push({ ts: base, line: 'old' });
    b.push({ ts: base + 500, line: 'medium' });
    b.push({ ts: base + 1_500, line: 'fresh' });
    b.prune(base + 1_500);
    expect(b.snapshot().map((e) => e.line)).toEqual(['medium', 'fresh']);
  });

  it('counts matches per category within window', () => {
    const b = new RingBuffer({ capacity: 100, windowMs: 60_000 });
    b.push({ ts: 1, line: 'x', categoryHits: ['rce_probe'] });
    b.push({ ts: 2, line: 'y', categoryHits: ['rce_probe', 'malware_deploy'] });
    b.push({ ts: 3, line: 'z', categoryHits: ['scanner_probe'] });
    const counts = b.countByCategory(3);
    expect(counts.rce_probe).toBe(2);
    expect(counts.malware_deploy).toBe(1);
    expect(counts.scanner_probe).toBe(1);
  });
});
