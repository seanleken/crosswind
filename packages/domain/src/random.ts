/** The engine's only source of chance. The same seed always gives the same sequence. */
export interface Random {
  /** At least 0 and below 1. */
  next(): number;
}

/** Mulberry32: small, fast and repeatable. Not for secrets. */
export function createRandom(seed: number): Random {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError(`A seed is a whole number from 0 to 4294967295, not ${String(seed)}`);
  }
  let state = seed;
  return {
    next() {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

/** A shuffled copy. */
export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const keyed = items.map((item) => ({ item, key: random.next() }));
  return keyed.sort((a, b) => a.key - b.key).map(({ item }) => item);
}

/** A copy in random order in which heavier items tend to come first. */
export function weightedOrder<T>(items: readonly { item: T; weight: number }[], random: Random): T[] {
  return items
    .filter(({ weight }) => weight > 0)
    .map(({ item, weight }) => ({ item, key: Math.log(1 - random.next()) / weight }))
    .sort((a, b) => b.key - a.key)
    .map(({ item }) => item);
}
