// A tiny seeded generator (mulberry32) so the screenshot scenes and the
// obstacle patterns are reproducible: same seed, same farm, every time.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick one entry of a list with the rng, and a float inside [min, max).
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// Roll a chance in [0, 1): true about `p` of the time.
export function chance(rng, p) {
  return rng() < p;
}
