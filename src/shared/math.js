/** The arithmetic everything else is written in. */
export const TAU = Math.PI * 2;

export const clamp = (v, low = 0, high = 1) => (v < low ? low : v > high ? high : v);
export const lerp = (a, b, k) => a + (b - a) * k;
/** Ease in and out, from 0 to 1. */
export const smooth = k => {
  k = clamp(k);
  return k * k * (3 - 2 * k);
};
/** Math.hypot is careful about overflow and costs an allocation for it. Nothing here is that big. */
export const hyp = (x, z) => Math.sqrt(x * x + z * z);

/** Signed shortest way round from one angle to another. */
export function turn(from, to) {
  const d = (to - from) % TAU;
  return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d;
}
/** Ease toward a goal by the same amount at any frame rate. */
export const damp = (v, to, rate, dt) => to + (v - to) * Math.exp(-rate * dt);
export const dampAngle = (a, to, rate, dt) => a + turn(a, to) * (1 - Math.exp(-rate * dt));
