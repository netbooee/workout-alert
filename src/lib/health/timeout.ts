// Time limits for HealthKit calls. HealthKit hands results back through
// callbacks, and on some devices (notably iPad running an iPhone app) a
// callback can simply never arrive. Without a limit, a spinner waiting on it
// spins forever. No native imports, so this stays unit-testable.

/** How long to wait for the Health permission sheet to be answered. */
export const PERMISSION_TIMEOUT_MS = 45_000;
/** How long a single HealthKit query may take. */
export const QUERY_TIMEOUT_MS = 20_000;
/** Upper bound for a whole sync (permission + queries + upload). */
export const SYNC_TIMEOUT_MS = 120_000;

export const HEALTH_NOT_RESPONDING =
  'Apple Health didn’t respond. Open the Health app, make sure Sigamos has access, then try again.';

export class HealthTimeoutError extends Error {
  constructor(message = HEALTH_NOT_RESPONDING) {
    super(message);
    this.name = 'HealthTimeoutError';
  }
}

/**
 * Resolves or rejects like `promise`, but rejects with a HealthTimeoutError if
 * it hasn't settled within `ms`. The timer is always cleared.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new HealthTimeoutError()), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
