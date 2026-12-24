/** Seeded chance (mulberry32): the same seed always deals the same numbers. Returns (a = 0, b = 1) => somewhere from a to b. */
export function seededRandom(seed) {
  let s = seed | 0;
  return (a = 0, b = 1) => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return a + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (b - a);
  };
}
