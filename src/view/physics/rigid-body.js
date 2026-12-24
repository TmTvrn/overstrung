/** How one hard thing falls, knocks, rolls and comes to rest. Contact points against the boards, a soft band of felt at the rim, and round-about
 *  bumps between things. All plain numbers: nothing here makes rubbish. */
import { EDGES } from '../../shared/arena.js';

export const STEP = 1 / 120;
const G = 38,
  FELT = 0.55, // the felt starts this far inside the outline as far as a rolling thing can tell
  FASTEST = 40, // radians a second
  ASLEEP = 0.35; // seconds of stillness before it is left alone

/** What each material does when it lands: how much it bounces, how it grips, how soon rolling stops. */
export const MATERIALS = {
  lead: { bounce: 0.22, grip: 0.45, roll: 1.1 },
  steel: { bounce: 0.42, grip: 0.32, roll: 0.9 },
  brass: { bounce: 0.36, grip: 0.36, roll: 0.9 },
  wood: { bounce: 0.24, grip: 0.62, roll: 1.8 },
  glass: { bounce: 0.3, grip: 0.24, roll: 1 },
};

// Numbers handed back by a function are boxed, and boxes are rubbish: these are handed over here instead.
export const hardestHit = new Float64Array(1); // the hardest it hit anything in its last step
const m = new Float64Array(9), // how the body being moved is turned
  arm = new Float64Array(3), // where the boards are touching it, from its middle
  skin = new Float64Array(2), // bounce and grip, just there
  mass = new Float64Array(1); // what heft() worked out
function turned(q) {
  const { x, y, z, w } = q;
  m[0] = 1 - 2 * (y * y + z * z);
  m[1] = 2 * (x * y - z * w);
  m[2] = 2 * (x * z + y * w);
  m[3] = 2 * (x * y + z * w);
  m[4] = 1 - 2 * (x * x + z * z);
  m[5] = 2 * (y * z - x * w);
  m[6] = 2 * (x * z - y * w);
  m[7] = 2 * (y * z + x * w);
  m[8] = 1 - 2 * (x * x + y * y);
}

/** How hard it is to budge a point r from the middle along n: one over the effective mass. */
function heft(b, nx, ny, nz) {
  const rx = arm[0],
    ry = arm[1],
    rz = arm[2],
    tx = ry * nz - rz * ny,
    ty = rz * nx - rx * nz,
    tz = rx * ny - ry * nx,
    x = m[0] * tx + m[3] * ty + m[6] * tz,
    y = m[1] * tx + m[4] * ty + m[7] * tz,
    z = m[2] * tx + m[5] * ty + m[8] * tz;
  mass[0] = 1 + (x * x) / b.I.x + (y * y) / b.I.y + (z * z) / b.I.z;
}
function push(b, jx, jy, jz) {
  b.v.x += jx;
  b.v.y += jy;
  b.v.z += jz;
  const rx = arm[0],
    ry = arm[1],
    rz = arm[2],
    tx = ry * jz - rz * jy,
    ty = rz * jx - rx * jz,
    tz = rx * jy - ry * jx,
    x = (m[0] * tx + m[3] * ty + m[6] * tz) / b.I.x,
    y = (m[1] * tx + m[4] * ty + m[7] * tz) / b.I.y,
    z = (m[2] * tx + m[5] * ty + m[8] * tz) / b.I.z;
  b.w.x += m[0] * x + m[1] * y + m[2] * z;
  b.w.y += m[3] * x + m[4] * y + m[5] * z;
  b.w.z += m[6] * x + m[7] * y + m[8] * z;
}

/** The boards push up at the point in `arm`. */
function touch(b) {
  const { v, w } = b,
    rx = arm[0],
    ry = arm[1],
    rz = arm[2],
    vx = v.x + w.y * rz - w.z * ry,
    vy = v.y + w.z * rx - w.x * rz,
    vz = v.z + w.x * ry - w.y * rx;
  if (vy >= 0) return;
  heft(b, 0, 1, 0);
  const jn = (-(1 + (vy < -1.1 ? skin[0] : 0)) * vy) / mass[0],
    slide = Math.sqrt(vx * vx + vz * vz);
  let jx = 0,
    jz = 0;
  if (slide > 1e-4) {
    const x = vx / slide,
      z = vz / slide;
    heft(b, x, 0, z);
    const jt = Math.min(skin[1] * jn, slide / mass[0]);
    jx = -x * jt;
    jz = -z * jt;
  }
  push(b, jx, jn, jz);
  if (-vy > hardestHit[0]) hardestHit[0] = -vy;
}

/** One step. `struck` then says how hard it hit something, so a knock can raise dust. */
export function stepBody(b) {
  const { p, q, v, w } = b;
  v.y -= G * STEP;
  turned(q);
  hardestHit[0] = 0;
  let edge = 1e9,
    deep = 0,
    touching = 0;
  for (const e of EDGES) {
    const d = (p.x - e.ax) * e.nx + (p.z - e.az) * e.nz - b.r * 0.7;
    if (d < edge) edge = d;
    if (d >= 0) continue;
    p.x -= e.nx * d;
    p.z -= e.nz * d;
    const vn = v.x * e.nx + v.z * e.nz;
    if (vn >= 0) continue;
    // Felt gives, and takes most of the blow.
    v.x -= 1.22 * vn * e.nx;
    v.z -= 1.22 * vn * e.nz;
    w.y *= 0.8;
    hardestHit[0] = Math.max(hardestHit[0], -vn * 0.4);
  }
  const felt = edge < FELT;
  skin[0] = b.stuff.bounce * (felt ? 0.4 : 1);
  skin[1] = b.stuff.grip * (felt ? 1.8 : 1);
  if (b.ball) {
    if (p.y < b.r + 0.002) {
      deep = b.r - p.y;
      touching = 1;
      arm[0] = arm[2] = 0;
      arm[1] = -b.r;
      touch(b);
    }
  } else if (p.y < b.reach + 0.02)
    // Twice over, so a flat side lands flat instead of on the corner that happened to be first.
    for (let n = 0; n < 2; n++)
      for (let i = 0; i < b.pts.length; i += 3) {
        const x = b.pts[i],
          y = b.pts[i + 1],
          z = b.pts[i + 2],
          ry = m[3] * x + m[4] * y + m[5] * z,
          low = -(p.y + ry);
        if (low <= -0.003) continue;
        if (!n) {
          deep = Math.max(deep, low);
          touching++;
        }
        arm[0] = m[0] * x + m[1] * y + m[2] * z;
        arm[1] = ry;
        arm[2] = m[6] * x + m[7] * y + m[8] * z;
        touch(b);
      }
  p.y += deep * 0.6;
  if (touching) rolling(b, felt);
  const fast = Math.sqrt(w.x * w.x + w.y * w.y + w.z * w.z);
  if (fast > FASTEST) {
    w.x *= FASTEST / fast;
    w.y *= FASTEST / fast;
    w.z *= FASTEST / fast;
  }
  p.x += v.x * STEP;
  p.y += v.y * STEP;
  p.z += v.z * STEP;
  rotate(q, w, STEP);
  const quiet = touching && v.x * v.x + v.y * v.y + v.z * v.z < 0.16 && fast < 0.9;
  b.still = quiet ? b.still + STEP : 0;
  if (b.still > ASLEEP) {
    b.asleep = true;
    v.x = v.y = v.z = w.x = w.y = w.z = 0;
  }
}
/** Rolling slows steadily rather than by a share, so things stop instead of creeping. Felt stops them three times as soon. */
function rolling(b, felt) {
  const { v, w } = b,
    speed = Math.sqrt(v.x * v.x + v.z * v.z),
    less = b.stuff.roll * (felt ? 3.5 : 1) * STEP,
    k = speed > 1e-4 ? Math.max(0, 1 - less / speed) : 0,
    damp = b.ball ? 0.996 : 0.978;
  v.x *= k;
  v.z *= k;
  w.x *= b.ball ? k : damp;
  w.y *= damp;
  w.z *= b.ball ? k : damp;
}
/** Turn a quaternion by a spin (radians a second) held for t seconds. */
export function rotate(q, w, t) {
  const x = w.x * t * 0.5,
    y = w.y * t * 0.5,
    z = w.z * t * 0.5,
    qx = q.x,
    qy = q.y,
    qz = q.z,
    qw = q.w,
    nx = qx + x * qw + y * qz - z * qy,
    ny = qy + y * qw + z * qx - x * qz,
    nz = qz + z * qw + x * qy - y * qx,
    nw = qw - x * qx - y * qy - z * qz,
    l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
  q.set(nx * l, ny * l, nz * l, nw * l);
}

/** Two things knock together, as if both were round. The heavier gives less. */
export function collide(a, b) {
  const x = b.p.x - a.p.x,
    y = b.p.y - a.p.y,
    z = b.p.z - a.p.z,
    near = a.girth + b.girth,
    d2 = x * x + y * y + z * z;
  if (d2 >= near * near || d2 < 1e-8) return;
  const d = Math.sqrt(d2),
    nx = x / d,
    ny = y / d,
    nz = z / d,
    share = b.heavy / (a.heavy + b.heavy),
    vn = (b.v.x - a.v.x) * nx + (b.v.y - a.v.y) * ny + (b.v.z - a.v.z) * nz;
  if (vn > -0.3) return; // leaning on each other is not a blow
  const j = -1.3 * vn;
  a.v.x -= nx * j * share;
  a.v.y -= ny * j * share;
  a.v.z -= nz * j * share;
  b.v.x += nx * j * (1 - share);
  b.v.y += ny * j * (1 - share);
  b.v.z += nz * j * (1 - share);
  wake(a);
  wake(b);
}
export function wake(b) {
  b.asleep = false;
  b.still = 0;
}

/** Something big that nothing here can stop goes past: things ahead of it are carried along, things beside it are nudged clear. */
export function pushAside(b, x, z, reach, vx, vz) {
  const dx = b.p.x - x,
    dz = b.p.z - z,
    near = reach + b.girth * 0.7,
    d2 = dx * dx + dz * dz;
  if (d2 >= near * near || b.p.y > 1.4) return;
  const d = Math.sqrt(d2) + 1e-4,
    nx = dx / d,
    nz = dz / d,
    vn = (vx - b.v.x) * nx + (vz - b.v.z) * nz;
  if (vn < 0.4) return;
  wake(b);
  b.v.x += nx * vn * 1.15;
  b.v.z += nz * vn * 1.15;
  b.v.y += vn * 0.1;
  // It is caught low, so it tips over the way it is sent.
  b.w.x += nz * vn * 1.6;
  b.w.z -= nx * vn * 1.6;
}
