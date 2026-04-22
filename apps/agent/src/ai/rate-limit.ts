/**
 * Sliding-window rate limiter for the Gemini report pipeline.
 *
 * Keeps a timestamp per successful acquire and prunes entries older than the
 * window. A call is admitted only if we have fewer than `max` timestamps in
 * the window. In-memory per process — fine for a single-agent hackathon
 * deployment; a real multi-node setup would back this with Redis.
 */

export class RateLimiter {
  private readonly timestamps: number[] = [];

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
  ) {}

  tryAcquire(now = Date.now()): boolean {
    const cutoff = now - this.windowMs;
    while (this.timestamps.length > 0 && this.timestamps[0]! < cutoff) {
      this.timestamps.shift();
    }
    if (this.timestamps.length >= this.max) return false;
    this.timestamps.push(now);
    return true;
  }

  /** Number of acquires still available in the current window. */
  remaining(now = Date.now()): number {
    const cutoff = now - this.windowMs;
    const used = this.timestamps.filter((t) => t >= cutoff).length;
    return Math.max(0, this.max - used);
  }
}

// Shared instance for the AI analyst pipeline. 60 reports/hour is plenty
// headroom for a demo (~1/min sustained) without burning API budget during
// crawler-hit pages or someone mashing the Simulate button.
export const reportRateLimiter = new RateLimiter(60, 60 * 60 * 1000);
