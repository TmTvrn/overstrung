// What the bot has to know to play here. The shape of this is in ./index.js.
import { hyp, turn } from '../../../shared/math.js';
import { onFloor } from '../../../shared/arena.js';
import { inGale } from '../../../sim/enemies/shamisen/fan.js';
import { TUNE } from '../../../sim/tuning.js';
import { nearestOnString, stringOf } from '../../../sim/strings/wire.js';
import { clear, coming } from '../planning.js';

const BIG = ['daruma', 'kasa', 'lion'];
const HELPLESS = ['down', 'flipped', 'pinned', 'nod', 'sneeze'];
const CHARGES = { roll: 'daruma', ride: 'kasa', lunge: 'lion', stab: 'fan' };

export const shamisen = {
  perceive(E, W, M) {
    const { p } = E;
    E.gust = E.rush = E.bitten = null;
    E.coals = W.shots.filter(q => q.lies && hyp(q.x - p.x, q.z - p.z) < 4);
    E.shots = E.shots.filter(q => !q.lies);
    E.hot = E.hot.filter(h => !h.q.lies);
    for (const f of W.enemies) {
      if (f.dead) continue;
      const ready = f.modeT > M.react;
      if (f.kind === 'top' && !f.ghost && f.calm <= 0) {
        if (f.mode === 'wind' && ready) E.charge ||= f;
        else if (f.mode === 'roll' && hyp(f.vx, f.vz) > 3.2) E.roller ||= coming(p, f, 0.35);
      }
      if (f.kind === 'fan' && f.mode === 'blow') E.gust = f;
      if (CHARGES[f.mode] === f.kind || (f.kind === 'lion' && f.mode === 'pounce')) E.rush = f;
      if (f.kind === 'lion' && f.mode === 'bite') E.bitten = f;
      if (BIG.includes(f.kind) && (f.mode === 'clack' || f.mode === 'lean' || f.mode === 'aim') && ready)
        E.spitter = f.kind === 'lion' && f.hp === 2 ? E.spitter : f;
    }
  },
  feet(E, M, G, push) {
    const { p, rush, gust, coals, W } = E;
    if (rush) {
      // off its line, whichever side I am on
      const nx = -Math.sin(rush.face),
        nz = Math.cos(rush.face),
        off = (p.x - rush.x) * nx + (p.z - rush.z) * nz;
      push(G, nx, nz, (off * 3 - p.x * nx * 0.3 - p.z * nz * 0.3 > 0 ? 1 : -1) * 5);
    }
    if (gust && inGale(W, gust, p.x, p.z)) push(G, -Math.sin(gust.face), Math.cos(gust.face), M.orbit * 4);
    for (const q of coals) {
      const d = hyp(p.x - q.x, p.z - q.z) || 1;
      if (d < 2.2) push(G, p.x - q.x, p.z - q.z, (2.2 - d) * 4);
    }
  },
  ripe: f => BIG.includes(f.kind) || f.mode === 'sleep' || f.kind === 'lantern',
  hands(E, M, G) {
    const { W, p, bitten, rush } = E;
    // Shut into a corner with nothing left to divide: over to the other side.
    if (W.percent !== M.percent || !W.territory) [M.percent, M.since] = [W.percent, W.t];
    else if (W.t - M.since > 9 && p.mode === 'free' && p.cool <= 0) {
      [G.dash, G.fire] = [true, false];
      [G.gx, G.gz] = [-p.x, -p.z];
      M.since += 1.5;
      return;
    }
    const near = rush && hyp(rush.x - p.x, rush.z - p.z);
    if (rush && p.mode === 'free' && near < 4.2 && p.cool <= 0 && M.rnd() < 0.1 + 0.25 * M.skill) {
      const a = rush.face,
        side = (p.x - rush.x) * -Math.sin(a) + (p.z - rush.z) * Math.cos(a) > 0 ? 1 : -1;
      G.dash = M.snap = true;
      G.gx = -Math.sin(a) * side;
      G.gz = Math.cos(a) * side;
      if (!onFloor(p.x + G.gx * 2, p.z + G.gz * 2)) [G.gx, G.gz] = [-G.gx, -G.gz];
      G.fire = false;
      return;
    }
    if (!bitten || bitten.modeT < M.react) return tail(E, M, G);
    const s = stringOf(W, bitten.prey);
    if (!s || !M.can('draw')) return;
    if (p.string === s.id) {
      // Haul: straight away from it.
      const a = Math.atan2(p.z - bitten.z, p.x - bitten.x);
      G.gx = Math.cos(a);
      G.gz = Math.sin(a);
      G.look = a + Math.PI;
      G.fire = true;
      G.dash = false;
    } else if (p.mode === 'free') {
      const n = nearestOnString(p.x, p.z, s);
      G.gx = n.x - p.x;
      G.gz = n.z - p.z;
      G.look = Math.atan2(bitten.z - p.z, bitten.x - p.x);
      G.fire = n.d < TUNE.grab - 0.1 && !M.fire;
      G.dash = false;
    }
  },
  worth(f) {
    if (BIG.includes(f.kind)) return HELPLESS.includes(f.mode) ? 3 : f.kind === 'lion' && f.mode === 'clack' ? 9 : 2;
    if (f.kind === 'fan') return f.mode === 'blow' || f.mode === 'aim' ? 0 : 6;
    if (f.kind === 'top') return f.yours > 0 ? -20 : f.rev > 0.5 && f.stun <= 0 ? 1 : 8;
    if (f.kind === 'lantern') return 7;
    return undefined;
  },
};

/** The Lion's cloth is lying there to be strung. */
function tail({ W, p }, M, G) {
  const f = W.enemies.find(o => o.kind === 'lion' && !o.ghost && !o.dead && o.hp < 3 && o.mode === 'skid');
  if (!f || p.mode !== 'free' || M.fire || p.stagger > 0 || !M.can('corner')) return;
  const [x, z] = [f.cloth[6], f.cloth[7]];
  const d = hyp(x - p.x, z - p.z);
  if (d > 6) return;
  const along = Math.atan2(f.cloth[3] - f.cloth[9], f.cloth[2] - f.cloth[8]);
  const aim = Math.abs(turn(M.aim, along)) < Math.PI / 2 ? along : along + Math.PI;
  G.look = aim;
  G.gx = x - p.x;
  G.gz = z - p.z;
  if (d < 1.6 && Math.abs(turn(M.aim, aim)) < 0.5 && clear(W, p.x, p.z, M.aim)) {
    G.fire = M.rnd() > M.lapse;
    M.why = 'corner';
    M.rest = 0.3;
  }
}
