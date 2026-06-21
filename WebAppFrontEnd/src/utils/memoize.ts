export { memoizeWithTtl };

/**
 * Wraps an async function with a TTL-based memoization cache.
 * Each unique set of arguments is cached for the specified duration from the
 * time the underlying function is first called (fixed expiration).
 * Rejected promises are not cached — the next call will retry the function.
 *
 * @param fn - The async function to memoize.
 * @param options.ttlMs - Time-to-live in milliseconds before a cache entry is evicted.
 * @param options.keyResolver - Optional function to generate a cache key from the arguments. Defaults to JSON.stringify.
 * @returns A memoized version of the provided function.
 */
const memoizeWithTtl = <TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => Promise<TResult>,
  options: {
    ttlMs: number;
    keyResolver?: (...args: TArgs) => string;
  },
): ((...args: TArgs) => Promise<TResult>) => {
  const cache = new Map<string, Promise<TResult>>();
  const { ttlMs } = options;
  const keyResolver =
    options.keyResolver ??
    ((...args: TArgs): string => {
      try {
        return JSON.stringify(args);
      } catch {
        throw new Error(
          "memoizeWithTtl: failed to serialize arguments. Provide a custom keyResolver.",
        );
      }
    });

  return (...args: TArgs): Promise<TResult> => {
    const key = keyResolver(...args);

    const cached = cache.get(key);
    if (cached) {
      return cached;
    }

    const value = fn(...args).catch((err) => {
      cache.delete(key);
      return Promise.reject(err);
    });

    cache.set(key, value);
    setTimeout(() => cache.delete(key), ttlMs);

    return value;
  };
};
