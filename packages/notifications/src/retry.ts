/** Exponential backoff with jitter: 30s, 1m, 2m, 4m, 8m … capped at 15 minutes. */
export function backoffSeconds(attempt: number, jitter = Math.random()): number {
  const base = Math.min(30 * 2 ** Math.max(0, attempt - 1), 900);
  return Math.round(base * (0.85 + jitter * 0.3));
}
export const MAX_ATTEMPTS = 5;
export function shouldRetry(attempt: number, retryable: boolean): boolean {
  return retryable && attempt < MAX_ATTEMPTS;
}
