import { FLOOR, toRim } from './arena.js';

/** How far sound gets from (x, z) along the unit vector (ux, uz), up to `far`, before a wire stops it, or a wall. The rules ask it of you, and the
    picture asks it of every part of the ring, so what you see break is what broke. */
export function soundRun(strings, x, z, ux, uz, far) {
  if (!FLOOR.convex) far = Math.min(far, toRim(x, z, ux, uz));
  for (let i = 0; i < strings.length; i++) {
    const s = strings[i];
    if (s.mode === 'set') far = until(x, z, ux, uz, far, s.a, s.b);
    else if (s.mode === 'hold') far = until(x, z, ux, uz, until(x, z, ux, uz, far, s.a, s.bend), s.bend, s.b);
  }
  return far;
}
function until(x, z, ux, uz, far, a, b) {
  const ex = b[0] - a[0],
    ez = b[1] - a[1],
    k = ux * ez - uz * ex;
  if (Math.abs(k) < 1e-9) return far;
  const ax = a[0] - x,
    az = a[1] - z,
    along = (ax * ez - az * ex) / k,
    where = (ax * uz - az * ux) / k;
  return along >= 0 && along < far && where >= 0 && where <= 1 ? along : far;
}
