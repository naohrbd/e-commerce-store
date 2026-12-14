import "server-only";
import { ApiError } from "@/lib/server/http";

/**
 * Fixed-window in-memory limiter. Good enough for a single instance / dev.
 * On serverless or multi-instance deployments, swap the Map for a shared
 * store (e.g. Upstash Redis) — the call sites don't need to change.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 10_000) sweep(now);
    return;
  }

  bucket.count += 1;
  if (bucket.count > limit) {
    const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
    throw new ApiError(429, "rate_limited", `Too many requests. Try again in ${retryAfter}s.`, {
      retryAfter,
    });
  }
}

function sweep(now: number) {
  for (const [key, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(key);
}
