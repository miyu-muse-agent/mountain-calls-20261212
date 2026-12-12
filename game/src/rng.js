// rng.js — seeded randomness. One seed builds the whole pass and sets the one quest,
// so a run can be shared as "?seed=12" and replayed tile for tile.

// mulberry32: tiny, fast, good enough for a mountain.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ri = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1)); // inclusive int
export const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
export const chance = (rng, p) => rng() < p;

// Hash a word seed ("pine") into a number, so ?seed=pine also works.
export function seedFromText(text) {
  if (/^\d+$/.test(text)) return Number(text) % 100000;
  let h = 2166136261;
  for (const ch of text) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return (h >>> 0) % 100000;
}
