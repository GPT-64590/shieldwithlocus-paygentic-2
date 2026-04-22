import type { IocCategory } from '@shield/shared';

export interface BufferEntry {
  ts: number; // millisecond epoch
  line: string;
  stream?: 'stdout' | 'stderr';
  categoryHits?: IocCategory[];
}

export interface BufferOptions {
  capacity: number; // max entries regardless of age
  windowMs: number; // entries older than (now - windowMs) are pruned
}

/**
 * Per-service sliding window of recent log lines and their category hits.
 * Backing array is a circular buffer for O(1) push. Pruning by age is O(n)
 * but rare; called explicitly before severity evaluation.
 */
export class RingBuffer {
  private readonly buf: BufferEntry[] = [];
  constructor(private readonly opts: BufferOptions) {}

  push(entry: BufferEntry): void {
    this.buf.push(entry);
    if (this.buf.length > this.opts.capacity) this.buf.shift();
  }

  prune(nowMs: number): void {
    const cutoff = nowMs - this.opts.windowMs;
    while (this.buf.length > 0 && this.buf[0]!.ts < cutoff) this.buf.shift();
  }

  snapshot(): BufferEntry[] {
    return [...this.buf];
  }

  /**
   * Count matches per category within the last `withinMs` milliseconds.
   * If omitted, counts over the whole buffer.
   */
  countByCategory(nowMs: number, withinMs?: number): Record<string, number> {
    const cutoff = withinMs !== undefined ? nowMs - withinMs : 0;
    const out: Record<string, number> = {};
    for (const e of this.buf) {
      if (e.ts < cutoff) continue;
      for (const c of e.categoryHits ?? []) out[c] = (out[c] ?? 0) + 1;
    }
    return out;
  }
}
