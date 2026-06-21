export { streamPromisesResults };

type PromiseMap = Record<string, Promise<unknown>>;

type YieldedPair<M extends PromiseMap> = {
  [K in keyof M]: { key: K; result: Awaited<M[K]> };
}[keyof M];

/**
 * Yields `{ key, result }` pairs as each promise settles, in completion order.
 * The input is a plain object so each key acts as a discriminant tag.
 *
 * @example
 * const results = genMerge3({
 *   user:    fetchUser(),          // Promise<User>
 *   profile: fetchProfile(),       // Promise<Profile>
 *   posts:   fetchPosts(),         // Promise<Post[]>
 * });
 *
 * for await (const { key, result } of results) {
 *   if (key === "user")    // result is User
 *   if (key === "profile") // result is Profile
 *   if (key === "posts")   // result is Post[]
 * }
 */
async function* streamPromisesResults<M extends PromiseMap>(
  promises: M,
): AsyncGenerator<YieldedPair<M>> {
  const map = new Map(
    Object.entries(promises).map(([k, p]) => [
      k,
      p.then((result) => ({ key: k, result })),
    ]),
  );

  while (map.size) {
    const { key, result } = await Promise.race(map.values());
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
    yield { key, result } as YieldedPair<M>;
    map.delete(key);
  }
}
