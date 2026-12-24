/** A thrown ball, drawn: it stays against the front of the wire that throws it until the wire is straight, then closes on where
    the rules have it. The rules come first: whatever it could hit, it is back with them by then. */
import { clamp, smooth } from '../../shared/math.js';
import { MODES } from './wire-geometry.js';

const BLEND = 0.12, // seconds from leaving the wire to the truth
  RIDE = 0.2, // about as long as the wire takes to run home,
  LONGEST = 0.35, // and as long as it is ever waited for
  TICK = 1 / 60,
  NEAR = 0.1; // how far either side its slope is felt

/** It has just left the string it was held by: note where it sits, along the string and off it. */
export function launch(c, q, W, clock) {
  c.flying = c.riding = false;
  for (let i = 0; i < W.strings.length; i++) {
    const s = W.strings[i];
    if (s.id !== c.held) continue;
    const ux = (s.b[0] - s.a[0]) / s.L,
      uz = (s.b[1] - s.a[1]) / s.L,
      // the side it is thrown toward
      k = -uz * q.vx + ux * q.vz < 0 ? -1 : 1,
      x = c.x - s.a[0],
      z = c.z - s.a[1];
    c.string = s.id;
    c.along0 = x * ux + z * uz;
    c.across = k * (z * ux - x * uz);
    c.perp = c.toH;
    c.at = clock;
    c.hurry = 0;
    c.flying = c.riding = true;
  }
}

/** Seconds, from where the rules have it, until it could hit something. */
function soonest(q, W) {
  const speed = Math.sqrt(q.vx * q.vx + q.vz * q.vz) || 1,
    ux = q.vx / speed,
    uz = q.vz / speed;
  let soon = 1e9;
  for (let i = 0; i < W.enemies.length; i++) {
    const f = W.enemies[i];
    if (f.ghost) continue;
    const along = (f.x - q.x) * ux + (f.z - q.z) * uz,
      aside = Math.abs((f.x - q.x) * uz - (f.z - q.z) * ux),
      reach = f.r + q.r + 0.1;
    if (along > -reach && aside < reach + 0.8) soon = Math.min(soon, Math.max(0, along - reach) / speed);
  }
  return soon;
}

const turn = (x, round) => 0.5 * (x + Math.sqrt(x * x + round * round));

/** How far the drawn wire stands off the straight line, `p` along it, toward side `k`. The same sum the card does (wire-geometry.js). */
function front(wire, s, p, k) {
  const c = wire.last,
    ux = (s.b[0] - s.a[0]) / s.L,
    uz = (s.b[1] - s.a[1]) / s.L,
    x0 = c[3] - c[0],
    z0 = c[5] - c[2],
    x1 = c[6] - c[3],
    z1 = c[8] - c[5],
    x2 = c[9] - c[6],
    z2 = c[11] - c[8],
    l0 = Math.sqrt(x0 * x0 + z0 * z0) || 1e-4,
    l1 = Math.sqrt(x1 * x1 + z1 * z1),
    l2 = Math.sqrt(x2 * x2 + z2 * z2) || 1e-4,
    // where the two corners and the far end are, along the straight line
    pa = (c[0] - s.a[0]) * ux + (c[2] - s.a[1]) * uz,
    pm = pa + x0 * ux + z0 * uz,
    pn = pm + x1 * ux + z1 * uz,
    pb = pn + x2 * ux + z2 * uz,
    len = l0 + l1 + l2,
    u =
      p < pm
        ? ((p - pa) / (pm - pa || 1)) * l0
        : p < pn
          ? l0 + ((p - pm) / (pn - pm || 1)) * l1
          : l0 + l1 + ((p - pn) / (pb - pn || 1)) * l2,
    // across the string: of the start, and of each run
    n = (x, z) => z * ux - x * uz,
    d0 = n(x0, z0) / l0,
    d2 = n(x2, z2) / l2,
    d1 = l1 > 1e-3 ? n(x1, z1) / l1 : d0,
    t = clamp(u / len),
    th = Math.PI * t;
  let off = n(c[0] - s.a[0], c[2] - s.a[1]) + d0 * u + (d1 - d0) * turn(u - l0, wire.round);
  off += (d2 - d1) * turn(u - l0 - l1, wire.round);
  for (let i = 0; i < MODES; i++) off += wire.off[i] * Math.sin((i + 1) * th);
  const [width, bellies, phase, together] = wire.sway;
  off +=
    width *
    phase *
    0.36 *
    (0.75 * (Math.sin(bellies * th) * (1 - together) + Math.sin(th) * together) + 0.2 * Math.sin(th));
  return off * k;
}

/** Move the picture's copy of a thrown shot. */
export function fly(c, q, W, strings, clock) {
  const age = clock - c.at,
    soon = soonest(q, W);
  // in a hurry: something is closer than the show would take
  if (q.spent > 0 || soon <= TICK) c.hurry = 1;
  else if (age + soon < RIDE + BLEND) c.hurry = Math.max(c.hurry, smooth(age / (age + soon)));
  let x = q.x,
    z = q.z;
  if (c.riding) {
    const wire = strings.live.get(c.string);
    let s = null;
    for (let i = 0; i < W.strings.length; i++) if (W.strings[i].id === c.string) s = W.strings[i];
    if (wire && s && s.mode === 'set') {
      const ux = (s.b[0] - s.a[0]) / s.L,
        uz = (s.b[1] - s.a[1]) / s.L,
        k = -uz * q.vx + ux * q.vz < 0 ? -1 : 1,
        slope = (front(wire, s, c.along0 + NEAR, k) - front(wire, s, c.along0 - NEAR, k)) / (NEAR * 2);
      // pushed, never drawn back
      c.across = Math.max(c.across, front(wire, s, c.along0, k) + c.perp * Math.sqrt(1 + slope * slope));
      x = s.a[0] + ux * c.along0 - uz * k * c.across;
      z = s.a[1] + uz * c.along0 + ux * k * c.across;
    }
    // straight, taken hold of again, or gone: off it goes
    if (!wire || !s || s.mode !== 'set' || !wire.snapping || wire.bow * wire.deep <= 0 || age > LONGEST) {
      c.riding = false;
      c.freed = clock;
      c.dx = (wire && s ? x : c.x) - q.x;
      c.dz = (wire && s ? z : c.z) - q.z;
    }
    q.riding = c.riding;
  }
  if (!c.riding) {
    const k = (clock - c.freed) / BLEND,
      left = k < 1 ? 1 - smooth(k) : 0;
    x = q.x + c.dx * left;
    z = q.z + c.dz * left;
    if (!left) c.flying = false;
  }
  q.x += (x - q.x) * (1 - c.hurry);
  q.z += (z - q.z) * (1 - c.hurry);
}
