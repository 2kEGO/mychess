/** The same "random" numbers in every run, so a test always gives the same result. */
export function dice(seed = 1): () => number {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}
