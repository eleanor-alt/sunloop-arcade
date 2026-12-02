// A tiny seeded random number generator (mulberry32), so a screenshot scene
// staged with a seed always plays out the same way, while a live game seeds
// from the clock. Every roll the game makes goes through one of these.

/** Make a generator from an unsigned 32-bit seed. */
export function makeRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A roll in [min, max). */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one element of an array. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}
