import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { friendlyError } from '../errors';
import { HEALTH_NOT_RESPONDING, HealthTimeoutError, withTimeout } from './timeout';

describe('withTimeout', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('passes through a value that arrives in time', async () => {
    await expect(withTimeout(Promise.resolve(42), 1000)).resolves.toBe(42);
  });

  it('passes through an error that arrives in time', async () => {
    await expect(withTimeout(Promise.reject(new Error('nope')), 1000)).rejects.toThrow('nope');
  });

  it('rejects when the promise never settles', async () => {
    const never = new Promise<number>(() => {});
    const result = withTimeout(never, 1000);
    vi.advanceTimersByTime(1000);
    await expect(result).rejects.toBeInstanceOf(HealthTimeoutError);
  });

  it('clears its timer once settled', async () => {
    await withTimeout(Promise.resolve('ok'), 1000);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('shows people what to do, not a connection error', () => {
    expect(friendlyError(new HealthTimeoutError())).toBe(HEALTH_NOT_RESPONDING);
  });
});
