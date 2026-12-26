// What the bot has to know to play here. The shape of this is in ./index.js.
import { figureAt } from '../../../sim/enemies/fiddle/skates.js';
import { hyp, turn } from '../../../shared/math.js';
import { nearestOnSegment, createSpot } from '../../../sim/geometry.js';
import { nearestOnString, stringOf } from '../../../sim/strings/wire.js';
import { DOME } from '../../../sim/enemies/fiddle/globe.js';
import { weightAt } from '../../../sim/enemies/fiddle/cuckoo.js';

const SPOT = createSpot();
const noticed = (W, M, f) => Math.floor(f.born * 7 + W.t / 3) % 10 >= M.lapse * 10;
const dash = (G, M, x, z) => {
  G.dash = M.snap = true;
  G.gx = x;
  G.gz = z;
};
const BUSY = { icicle: 'hang drop', mitten: 'aim clap slap', skates: 'aim cut', bird: 'aim swoop perch' };

export const fiddle = {
  perceive(E, W, M) {
    E.cold = []; // whatever of theirs I had better keep an eye on, up in the air or not
    for (const f of W.enemies) {
      if (f.dead || !noticed(W, M, f)) continue;
      if (f.kind === 'cuckoo') E.clock = f;
      else if (f.kind === 'globe' && (f.lid === 'up' || f.jar) && f.lidT > M.react) E.cold.push(f);
      else if (f.kind === 'nutcracker' && f.mode === 'bite' && f.modeT > M.react) E.cold.push(f);
      else if (BUSY[f.kind]?.includes(f.mode) && f.modeT > M.react) E.cold.push(f);
    }
    if (E.spitter && ['mitten', 'icicle', 'skates', 'bird'].includes(E.spitter.kind)) E.spitter = undefined; // nothing in that to catch
  },
  feet(E, M, G, push) {
    const { W, p } = E,
      ready = p.cool <= 0 && M.can('move');
    for (const f of E.cold) MINDS[f.kind](f, W, p, M, G, push, ready);
    if (E.clock) clock(E.clock, p, M, G, push, ready);
  },
  worth(f) {
    if (f.kind === 'cuckoo') return f.mode === 'open' || f.mode === 'spent' ? 1 : f.mode === 'house' ? -4 : 6;
    if (f.kind === 'mitten') return f.mode === 'stung' || f.mode === 'reel' || f.full ? 9 : 2;
    if (f.kind === 'icicle') return 7;
    if (f.kind === 'snowman') return f.head ? 6 : 8;
    if (f.kind === 'bird') return f.mode === 'perch' ? 8 : 2;
    if (f.kind === 'globe' || f.kind === 'skates') return 0;
    return undefined;
  },
  ripe: f =>
    f.kind === 'globe' ||
    f.kind === 'skates' ||
    f.kind === 'nutcracker' ||
    f.kind === 'bird' ||
    (f.kind === 'mitten' && f.mode === 'stung') ||
    (f.kind === 'snowman' && !f.head) ||
    (f.kind === 'cuckoo' && (f.mode === 'open' || f.mode === 'spent')),
};

/** Go through that wire: somebody is on it. */
function twang(s, p, M, G, push, ready) {
  const n = nearestOnString(p.x, p.z, s, SPOT);
  push(G, n.x - p.x, n.z - p.z, 5);
  if (ready && n.d < 2.8 && n.d > 0.1 && n.t > 0.03 && n.t < 0.97 && M.rnd() < 0.12 * M.skill)
    dash(G, M, n.x - p.x, n.z - p.z);
}
/** Out from under. */
function under(x, z, wide, soon, p, M, G, push, ready) {
  const dx = p.x - x,
    dz = p.z - z,
    d = hyp(dx, dz) || 1;
  if (d < wide + 1.6) push(G, dx, dz, 5);
  if (soon && d < wide && ready && M.rnd() < 0.1 + 0.25 * M.skill) dash(G, M, dx || 1, dz);
}
const MINDS = {
  icicle(f, W, p, M, G, push, ready) {
    under(f.x, f.z, 1.5, f.wind > 0.7 || f.mode === 'drop', p, M, G, push, ready);
  },
  globe(f, W, p, M, G, push, ready) {
    if (f.jar) {
      if (ready && M.rnd() < 0.08 + 0.1 * M.skill) dash(G, M, p.x - f.lidX || 1, p.z - f.lidZ);
    } else under(f.lidX, f.lidZ, DOME + 0.2, f.lidT > 1, p, M, G, push, ready);
  },
  nutcracker(f, W, p, M, G, push, ready) {
    const s = stringOf(W, f.prey);
    if (s?.mode === 'set' && hyp(f.x - p.x, f.z - p.z) < 8) twang(s, p, M, G, push, ready);
  },
  mitten(f, W, p, M, G, push, ready) {
    // Off the line between the two of them.
    const nx = -Math.sin(f.face),
      nz = Math.cos(f.face),
      off = (p.x - f.x) * nx + (p.z - f.z) * nz,
      side = Math.abs(off) > 0.2 ? Math.sign(off) : p.x * nx + p.z * nz > 0 ? -1 : 1,
      d = hyp(p.x - f.x, p.z - f.z);
    push(G, nx * side, nz * side, 4);
    if (
      ready &&
      ((f.mode !== 'aim' && d < 4 && Math.abs(off) < 1.6) || (f.wind > 0.93 && d < 6)) &&
      M.rnd() < 0.05 + 0.2 * M.skill
    )
      dash(G, M, nx * side, nz * side);
  },
  skates(f, W, p, M, G, push, ready) {
    for (const side of [1, -1]) {
      const x = f.figX + Math.cos(f.figA) * f.figR * side,
        z = f.figZ + Math.sin(f.figA) * f.figR * side,
        d = hyp(p.x - x, p.z - z);
      if (d < f.figR + 1) {
        push(G, p.x - x, p.z - z, 4.5);
        if (f.mode === 'cut' && d < f.figR && ready && M.rnd() < 0.04 + 0.12 * M.skill) dash(G, M, p.x - x, p.z - z);
      }
    }
    if (f.mode !== 'cut') return;
    // Off the line it is still to cut, and over the blade if there is no time for that.
    for (let i = 1; i < 6; i++) {
      const s = f.figS + 0.07 * i;
      if (s > 2) return;
      const q = figureAt(f, s),
        dx = p.x - q.x,
        dz = p.z - q.z,
        d = hyp(dx, dz);
      if (d > 2.3) continue;
      push(G, dx, dz, 6);
      if (i < 4 && ready && M.rnd() < 0.05 + 0.2 * M.skill) dash(G, M, f.x - p.x, f.z - p.z);
      return;
    }
  },
  bird(f, W, p, M, G, push, ready) {
    if (f.mode === 'perch') {
      const s = stringOf(W, f.on);
      if (s) twang(s, p, M, G, push, ready);
      return;
    }
    const nx = -Math.sin(f.face),
      nz = Math.cos(f.face),
      off = (p.x - f.x) * nx + (p.z - f.z) * nz,
      side = off < 0 ? -1 : 1;
    push(G, nx * side, nz * side, 4);
    if (f.mode === 'swoop' && ready && Math.abs(off) < 1.4 && hyp(f.x - p.x, f.z - p.z) < 5 && M.rnd() < 0.2 * M.skill)
      dash(G, M, nx * side, nz * side);
  },
};
function clock(f, p, M, G, push, ready) {
  const dx = p.x - f.x,
    dz = p.z - f.z,
    d = hyp(dx, dz) || 1;
  if (f.mode === 'strike' || f.mode === 'midnight' || (f.mode === 'house' && f.wind > 0.2)) {
    // Where the hand points.
    const off = turn(Math.atan2(dz, dx), f.arm);
    push(G, -dz * off, dx * off, 5 * Math.min(1, Math.abs(off) * 2) * (0.4 + 0.6 * M.skill));
    if (d < 5) push(G, dx, dz, 1.5);
  }
  if (f.mode !== 'swing') return;
  const ball = weightAt(f),
    n = nearestOnSegment(p.x, p.z, [f.x, f.z], ball),
    reach = Math.max(f.paid + 1.6, 4);
  if (d < reach) push(G, dx, dz, 4);
  if (n.d < 1.9 && d < f.paid + 1.2 && ready && M.rnd() < 0.1 + 0.25 * M.skill) {
    // To meet it, and through.
    dash(G, M, ball[0] - p.x, ball[1] - p.z);
  }
}
