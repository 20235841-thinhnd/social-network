/** Configuration for a bucket that refills continuously over time. */
export interface TokenBucketPolicy {
  capacity: number;
  refillTokensPerSecond: number;
}

/** State saved after a decision. Timestamps are Unix milliseconds. */
export interface TokenBucketState {
  tokens: number;
  updatedAtMs: number;
}

export interface TokenBucketDecision {
  allowed: boolean;
  state: TokenBucketState;
  /** Seconds until one token is available; zero when the request is allowed. */
  retryAfterSeconds: number;
}

/**
 * Calculate one request's result without reading or writing storage.
 * A missing state represents a new, initially full bucket.
 */
export function consumeToken(
  policy: TokenBucketPolicy,
  previous: TokenBucketState | null,
  nowMs: number
): TokenBucketDecision {
  const { capacity, refillTokensPerSecond } = policy;
  if (!Number.isSafeInteger(capacity) || capacity < 1) {
    throw new RangeError('Token bucket capacity must be a positive integer.');
  }
  if (!Number.isFinite(refillTokensPerSecond) || refillTokensPerSecond <= 0) {
    throw new RangeError('Token bucket refill rate must be positive and finite.');
  }
  if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
    throw new RangeError('Current time must be a non-negative integer in milliseconds.');
  }
  if (
    previous &&
    (!Number.isFinite(previous.tokens) ||
      previous.tokens < 0 ||
      !Number.isSafeInteger(previous.updatedAtMs) ||
      previous.updatedAtMs < 0)
  ) {
    throw new RangeError('Invalid token bucket state.');
  }

  // Do not credit the same period twice if the clock moves backwards.
  const effectiveNowMs = Math.max(nowMs, previous?.updatedAtMs ?? nowMs);
  const elapsedSeconds = previous ? (effectiveNowMs - previous.updatedAtMs) / 1000 : 0;
  const available = Math.min(
    capacity,
    (previous?.tokens ?? capacity) + elapsedSeconds * refillTokensPerSecond
  );
  const allowed = available >= 1;

  return {
    allowed,
    state: { tokens: allowed ? available - 1 : available, updatedAtMs: effectiveNowMs },
    retryAfterSeconds: allowed
      ? 0
      : Math.ceil((effectiveNowMs - nowMs) / 1000 + (1 - available) / refillTokensPerSecond),
  };
}
