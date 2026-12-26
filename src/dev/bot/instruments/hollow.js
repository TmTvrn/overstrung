// What the bot has to know to play here. The shape of this is in ./index.js.
import { clamp, hyp } from '../../../shared/math.js';
import { soundRun } from '../../../shared/shelter.js';
import { nearestOnString, stringOf } from '../../../sim/strings/wire.js';
import { createSpot } from '../../../sim/geometry.js';

const SPOT = createSpot();
const noticed = (W, M, f) => Math.floor(f.born * 7 + W.t / 3) % 10 >= M.lapse * 10;
const dash = (G, M, x, z) => {
  G.dash = M.snap = true;
  G.gx = x;
  G.gz = z;
};

export const hollow = {
  perceive(E, W, M) {
    E.toads = []; // rings of sound on their way to me
    for (const f of E.enemies) {
      if (f.ring > 0 && noticed(W, M, f)) E.toads.push(f);
      if (f.kind === 'valve' && noticed(W, M, f) && (f.mode === 'rush' || (f.mode === 'aim' && f.modeT > M.react)))
        if (!E.charge || hyp(f.x - E.p.x, f.z - E.p.z) < hyp(E.charge.x - E.p.x, E.charge.z - E.p.z)) E.charge = f;
      if (f.kind === 'wah' && noticed(W, M, f) && (f.mode === 'waa' || (f.mode === 'aim' && f.modeT > M.react)))
        E.mum = f;
      if (f.kind === 'amp') E.amp = f;
    }
    if (E.spitter?.kind === 'fuzz' || E.spitter?.kind === 'valve') E.spitter = undefined; // nothing in that to catch
  },
  feet(E, M, G, push) {
    const { W, p, amp } = E;
    // Current: round it, or, with a dash to spare, straight through it.
    for (const s of W.strings) {
      if (!s.cable || s.mode !== 'set') continue;
      const n = nearestOnString(p.x, p.z, s, SPOT);
      if (n.d < 2) push(G, p.x - n.x, p.z - n.z, (2 - n.d) * 5);
      if (n.d < 3 && n.t > 0.05 && n.t < 0.95 && p.cool <= 0 && M.can('move') && M.rnd() < 0.03 + 0.05 * M.skill)
        return dash(G, M, n.x - p.x, n.z - p.z);
    }
    for (const f of E.enemies) if (f.kind === 'jack' && f.mode === 'run') laid(f, p, G, push);
    for (const f of E.toads) {
      const dx = p.x - f.ringX,
        dz = p.z - f.ringZ,
        d = hyp(dx, dz) || 1,
        left = d - f.ring;
      if (left < 0 || left > 1.3 || p.cool > 0 || !M.can('move')) continue;
      if (soundRun(W.strings, f.ringX, f.ringZ, dx / d, dz / d, d) < d) continue; // there is a wire between us
      if (M.rnd() < 0.12 + 0.2 * M.skill) return dash(G, M, -dx, -dz);
    }
    for (const f of E.enemies) {
      const d = hyp(f.x - p.x, f.z - p.z);
      if (f.kind === 'fuzz' && d < 5) push(G, p.x - f.x, p.z - f.z, (5 - d) * 1.6);
      if (f.kind === 'valve' && f.heat > 0.6 && d < 5) push(G, p.x - f.x, p.z - f.z, (5 - d) * 1.2);
    }
    if (amp) feedback(E, M, G, push);
  },
  worth(f) {
    if (f.kind === 'amp') return f.mode === 'open' || f.mode === 'flee' || f.mode === 'hollow' ? 1 : 7;
    if (f.kind === 'dice') return f.mode === 'snag' ? 1 : 2;
    if (f.kind === 'wah') return f.mode === 'waa' ? 9 : f.mode === 'choke' || f.mode === 'pant' ? 1 : 2.5;
    if (f.kind === 'valve') return f.mode === 'soot' ? 8 : 5;
    return undefined;
  },
  /** Worth shutting in, whether it is hurt or not. */
  ripe: f => f.kind === 'dice' || f.kind === 'wah' || f.kind === 'fuzz' || (f.kind === 'amp' && f.mode !== 'hollow'),
};
/** Out of the way of something running with a cable behind it. */
function laid(f, p, G, push) {
  const dx = f.bx - f.ax,
    dz = f.bz - f.az,
    L = hyp(dx, dz) || 1,
    off = ((p.x - f.ax) * -dz + (p.z - f.az) * dx) / L;
  if (Math.abs(off) < 2) push(G, (-dz / L) * (off < 0 ? -1 : 1), (dx / L) * (off < 0 ? -1 : 1), 4);
}
/** Hush what howls, and send back what it plugs in. */
function feedback({ W, p, amp }, M, G, push) {
  const wired = amp.mode === 'wired' && amp.modeT > M.react * 2 && stringOf(W, amp.lead);
  if (wired && wired.mode === 'set') {
    const n = nearestOnString(p.x, p.z, wired, SPOT);
    push(G, n.x - p.x, n.z - p.z, 5);
    if (n.d < 2.6 && n.d > 0.1 && p.cool <= 0 && M.rnd() < 0.1 * M.skill) return dash(G, M, n.x - p.x, n.z - p.z);
  }
  let loud = null;
  for (const s of W.strings)
    if (s.mode === 'set' && !s.old && s.howl > 0.45 + 0.25 * M.lapse && (!loud || s.howl > loud.howl)) loud = s;
  if (!loud) return;
  const n = nearestOnString(p.x, p.z, loud, SPOT),
    late = loud.howl > 0.86 && n.d > 1;
  push(G, n.x - p.x, n.z - p.z, late ? -3 : clamp(loud.howl * 7, 0, 5.5));
}
