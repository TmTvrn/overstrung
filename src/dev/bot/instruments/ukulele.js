// What the bot has to know to play here. The shape of this is in ./index.js.
import { hyp } from '../../../shared/math.js';
import { nearestOnString } from '../../../sim/strings/wire.js';
import { coming } from '../planning.js';

const ROLLERS = { coconut: 'roll', hermit: 'slide', conch: 'spin', husk: 'walk' };
const WINDS = { coconut: 'aim', hermit: 'aim', conch: 'wind' };

/** Now and then a thing is simply not noticed, as in ../perception.js. */
const seen = (W, M) => f => Math.floor(f.born * 7 + W.t / 3) % 10 >= M.lapse * 10;

export const ukulele = {
  perceive(E, W, M) {
    const { p, enemies } = E,
      { react } = M,
      noticed = seen(W, M);
    let soon = null;
    for (const f of enemies) {
      if (WINDS[f.kind] && f.mode === WINDS[f.kind] && f.modeT > react && noticed(f)) E.charge ||= f;
      if (ROLLERS[f.kind] === f.mode) {
        const pass = coming(p, f, 0.5);
        if (!pass) continue;
        if (hyp(f.vx, f.vz) > 7 && noticed(f)) E.charge ||= f;
        if (!soon || pass.t < soon.t) soon = pass;
      }
      // The horn wants a wire between us, as her breath did.
      if (f.kind === 'conch' && noticed(f) && ((f.mode === 'aim' && f.modeT > react) || f.mode === 'blow')) E.mum = f;
    }
    E.roller ||= soon;
    // Whoever is lighting up, or has a mouthful, is not somebody to go and stand by.
    if (E.spitter?.kind === 'jelly' || E.spitter === E.charge || E.spitter === E.mum) E.spitter = undefined;
  },
  feet(E, M, G, push) {
    const { W, p } = E,
      noticed = seen(W, M);
    for (const f of W.enemies) {
      if (f.dead || f.modeT < M.react || !noticed(f)) continue;
      const dx = p.x - f.x,
        dz = p.z - f.z,
        d = hyp(dx, dz);
      if (f.kind === 'puffer' && (f.mode === 'leap' || f.mode === 'squat')) {
        // Out from under, once it is on its way.
        const x = f.mode === 'leap' ? f.toX : f.x,
          z = f.mode === 'leap' ? f.toZ : f.z,
          near = hyp(p.x - x, p.z - z);
        if (near < 4) push(G, p.x - x || 0.1, p.z - z, (4 - near) * 3);
      } else if (f.kind === 'jelly' && f.mode === 'aim' && !f.prey && d < 5) push(G, dx, dz, 6);
      else if (f.kind === 'octopus' && f.mode === 'peep' && d < 6) push(G, dx, dz, 2);
    }
    for (const s of W.strings) {
      if (!(s.live > W.t)) continue;
      const n = nearestOnString(p.x, p.z, s);
      if (n.d < 2.2) push(G, p.x - n.x, p.z - n.z, (2.2 - n.d) * 5);
    }
  },
  worth(f) {
    if (f.kind === 'gecko' && f.road > 0) return 2;
    if (f.kind === 'octopus' || f.kind === 'puffer') return f.air > 0.8 ? 7 : 2;
    if (f.kind === 'conch') return f.dress === 'hat' || f.mode === 'aim' ? 12 : 2;
    if (f.kind === 'hermit' && !f.bare) return 3;
  },
  /** Worth shutting in now, though nothing has hurt it yet. */
  ripe: f =>
    (f.kind === 'puffer' && (f.mode === 'flat' || f.mode === 'walk')) ||
    f.kind === 'octopus' ||
    f.kind === 'coconut' ||
    f.kind === 'jelly' ||
    (f.kind === 'conch' && (f.mode === 'pant' || f.dress === 'bare')),
};
