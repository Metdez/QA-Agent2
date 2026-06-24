export { debounce };
/**
 * Wraps a function with a debounce mechanism.
 * The wrapped function will only be called after the specified delay
 * has elapsed since the last invocation.
 *
 * @param fn - The function to debounce.
 * @param delayMs - The debounce delay in milliseconds.
 * @returns A debounced version of the provided function with a `cancel` method to clear any pending call.
 */
const debounce = <TArgs extends unknown[]>(
  fn: (...args: TArgs) => void,
  delayMs: number,
): ((...args: TArgs) => void) & { cancel: () => void } => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const debounced = (...args: TArgs): void => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => {
      timeoutId = undefined;
      fn(...args);
    }, delayMs);
  };

  /** Cancels any pending invocation. */
  debounced.cancel = (): void => {
    clearTimeout(timeoutId);
    timeoutId = undefined;
  };

  return debounced;
};
