// For drawing floors.
export const round = v => Math.round(v * 1000) / 1000; // the same numbers on every machine
export const mirrored = half => [...half, ...half.toReversed().map(([x, z]) => [round(-x), z])];
/** Points at `n` even steps from 0 to 1, both ends included. */
export const curve = (n, at) => Array.from({ length: n + 1 }, (_, i) => at(i / n).map(round));
/** The same again below: from an edge that runs along the back, left to right, the whole of a floor that is alike back and front. */
export const doubled = back => [...back.map(([x, z]) => [x, round(-z)]), ...back.toReversed()];
/** 0 at `a`, 1 at `b`, and no corners on the way. */
export const ease = (a, b, v) => {
  const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
