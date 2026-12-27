const RETRY_DELAYS_MS: readonly number[] = [0, 2_000, 5_000, 10_000, 20_000];
const MAX_RETRY_DELAY_MS = 30_000;
const RETRY_JITTER_MS = 2_000;

/**
 * Backoff for reconnecting: right away, then 2, 5, 10 and 20 seconds, then every 30 seconds for
 * as long as it takes. Jitter spreads clients out so a restarted server isn't hit all at once.
 */
export function nextRetryDelay(
  previousAttempts: number,
  random: () => number = Math.random,
): number {
  if (previousAttempts === 0) {
    return 0;
  }
  const base = RETRY_DELAYS_MS[previousAttempts] ?? MAX_RETRY_DELAY_MS;
  return base + Math.floor(random() * RETRY_JITTER_MS);
}
