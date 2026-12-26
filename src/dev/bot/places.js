// What the bot makes of the floor it is on (sim/places/): where not to be standing when it goes off, and, when it has nothing better to do, how to
// have some good of it. It sees a warning as late as it sees anything, and now and then not at all.
import { EDGES } from '../../shared/arena.js';
import { hyp, turn } from '../../shared/math.js';
import { nearestOnString } from '../../sim/strings/wire.js';
import { createSpot } from '../../sim/geometry.js';
import { dropAt } from '../../sim/places/case.js';
import { keyAt } from '../../sim/places/keys.js';
import { wallAt } from '../../sim/places/plectrum.js';
import { HATCH } from '../../sim/places/path.js';

const SPOT = createSpot();
/** Which way out, how badly it is wanted, and how many seconds are left. */
const WAY = { x: 0, z: 0, k: 0, soon: 9 };
function away(p, x, z, room, soon, k = 3) {
  const d = hyp(p.x - x, p.z - z) || 0.1;
  if (d >= room) return;
  WAY.x += ((p.x - x) / d) * (room - d + 0.3) * k;
  WAY.z += ((p.z - z) / d) * (room - d + 0.3) * k;
  WAY.k = 1;
  WAY.soon = Math.min(WAY.soon, soon);
}

const FEARS = {
  soundboard({ W, p }) {
    for (const q of W.shots) {
      if (q.ammo !== 'castor' || !q.lies || hyp(q.vx, q.vz) < 4) continue;
      const along = (p.x - q.x) * q.vx + (p.z - q.z) * q.vz;
      const d = hyp(p.x - q.x, p.z - q.z);
      if (along > 0 && d < 5) away(p, q.x + q.vx * 0.25, q.z + q.vz * 0.25, 2.6, d / 9);
    }
  },
  hammers({ p }, P, left) {
    for (const o of P.falls) if (!o.down) away(p, o.x, o.z, 2.5, left + o.due);
  },
  keys({ p }, P, left) {
    if (P.mode !== 'tell' || keyAt(p.x) !== P.key || left > 0.9) return;
    WAY.x += (p.x < P.x ? -1 : 1) * (Math.abs(P.x) > 9 ? -Math.sign(P.x) * Math.sign(p.x - P.x) : 1) * 5;
    WAY.k = 1;
    WAY.soon = left + 0.4; // no harm in it, so no hurry
  },
  pegs({ p }, P, left) {
    if (P.mode === 'tell') away(p, P.x, P.z, 4, left);
  },
  drum({ p }, P, left) {
    if (P.mode === 'tell') away(p, P.x, P.z, 2.6, left);
  },
  soundhole({ p }, P, left) {
    const d = hyp(p.x, p.z);
    if (P.mode === 'tell' || P.t < 1.2 || d > 5) return;
    away(p, 0, 0, 5, P.long - P.t + (d > 2.6 ? 0.6 : 0), 4);
  },
  plectrum({ p }, P, left) {
    const deep = p.z * P.edge - (wallAt(p.x) - 4.1);
    if (deep < 0 || (P.mode === 'on' && (P.x - p.x) * P.way > 1)) return;
    WAY.z -= P.edge * (4 + deep * 2);
    WAY.k = 1;
    WAY.soon = left + Math.abs(P.x - p.x) / 12.5 - 0.15;
  },
  path({ p }, P) {
    if (P.part !== 'down') away(p, P.x, P.z, HATCH + 1, 2);
  },
  bouts({ p }, P, left) {
    const d = p.x - P.x;
    if (Math.abs(d) > 2.2 || (P.mode === 'on' && P.t > 1.9)) return;
    WAY.x += (Math.abs(P.x) > 8 ? -Math.sign(P.x) : Math.sign(d) || 1) * (2.6 - Math.abs(d)) * 3;
    WAY.k = 1;
    WAY.soon = left + 0.3;
  },
  case({ p }, P, left) {
    const deep = dropAt(p.x) + 0.9 - p.z;
    if (P.mode !== 'tell' || deep < 0) return;
    WAY.z += 4 + deep * 2;
    WAY.k = 1;
    WAY.soon = left;
  },
  shag({ W, p }, P, left) {
    if (P.mode === 'tell') {
      const s = W.strings.some(o => o.mode === 'set' && !o.old && nearestOnString(P.x, P.z, o, SPOT).d < 5);
      if (!s) away(p, P.x, P.z, 4.6, left);
      return;
    }
    for (const s of W.strings) {
      if (!(s.live > W.t)) continue;
      const n = nearestOnString(p.x, p.z, s, SPOT);
      if (n.d < 2.2) away(p, n.x, n.z, 2.2, 0.5 + n.d);
    }
  },
};

/** The last word on what the bot is about to do, once it has looked at the floor. */
export function mindTheFloor(E, M, G) {
  const { W, p } = E;
  const P = W.place;
  WAY.x = WAY.z = WAY.k = 0;
  WAY.soon = 9;
  if (!P || !M.can('move')) return;
  if (P.id !== 'soundboard') {
    if (P.mode === 'quiet' || (P.mode === 'tell' && P.t < M.react * 1.5)) return;
    if ((P.times * 7 + 3) % 10 < M.lapse * 8) return; // missed it altogether
  }
  FEARS[P.id]?.(E, P, P.mode === 'tell' ? P.long - P.t : -P.t);
  if (!WAY.k) {
    if (!E.hot.length && p.mode === 'free') enjoy(E, M, G, P);
    return;
  }
  // Not into a wall.
  for (const { ax, az, nx, nz } of EDGES) {
    const d = (p.x - ax) * nx + (p.z - az) * nz;
    if (d > 0 && d < 1.6 && WAY.x * nx + WAY.z * nz < 0) {
      WAY.x += nx * 2;
      WAY.z += nz * 2;
    }
  }
  if (p.mode === 'hold') {
    if (WAY.soon < 0.55 && !P.gentle) G.fire = false; // some other time
    return;
  }
  G.gx += WAY.x;
  G.gz += WAY.z;
  if (WAY.soon < 0.28 && WAY.soon > -0.1 && p.cool <= 0 && p.mode === 'free' && M.rnd() < 0.06 + 0.2 * M.skill) {
    G.dash = M.snap = true;
    G.gx = WAY.x;
    G.gz = WAY.z;
  }
}

function enjoy({ W, p, mark }, M, G, P) {
  const toward = (x, z, k) => {
    const d = hyp(x - p.x, z - p.z) || 1;
    G.gx += ((x - p.x) / d) * k;
    G.gz += ((z - p.z) / d) * k;
  };
  if (P.id === 'concert' && hyp(P.x - p.x, P.z - p.z) > 1.5) toward(P.x, P.z, 0.9);
  if (P.id !== 'soundboard' || !mark) return;
  for (const q of W.shots) {
    if (q.ammo !== 'castor' || !q.lies || hyp(q.vx, q.vz) > 4) continue;
    const d = hyp(q.x - p.x, q.z - p.z);
    if (d > 6) continue;
    // Round behind it, and then a good kick.
    const at = Math.atan2(mark.z - q.z, mark.x - q.x);
    if (
      d < 3.4 &&
      Math.abs(turn(at, Math.atan2(q.z - p.z, q.x - p.x))) < 0.2 &&
      p.cool <= 0 &&
      M.rnd() < 0.2 * M.skill
    ) {
      G.dash = M.snap = true;
      G.gx = q.x - p.x;
      G.gz = q.z - p.z;
      return;
    }
    toward(q.x - Math.cos(at) * 1.8, q.z - Math.sin(at) * 1.8, 1.6);
  }
}
