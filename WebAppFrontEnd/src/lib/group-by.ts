export const groupBy = <T, K>(
  items: readonly T[],
  keyFn: (item: T) => K,
): Map<K, T[]> =>
  items.reduce((acc, item) => {
    const key = keyFn(item);
    const bucket = acc.get(key);
    if (bucket) bucket.push(item);
    else acc.set(key, [item]);
    return acc;
  }, new Map<K, T[]>());
