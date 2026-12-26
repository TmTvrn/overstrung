// Shag. All that nylon, and everybody shuffling about on it. It gathers: the pile stands up in one place and crackles, for a good second, and then it
// jumps, to the nearest wire. That wire is live for a while. It bites whoever leans on it, and whatever you throw through it goes on as lightning, and it
// would like to bite you too; go through it at a dash and it has gone to earth. With no wire near, it takes the nearest body. Don't be that.
import { depthInside } from '../../shared/arena.js';
import { hyp } from '../../shared/math.js';
import { spill } from '../enemies/hollow/amp.js';
import { crackle } from '../enemies/ukulele/jelly.js';
import { nearestOnString } from '../strings/wire.js';
import { light, stands, strike, strikeYou } from './bodies.js';

const LEAP = 7; // units it can jump to a wire
const BODY = 3.4; // ...and to somebody
const LIVE = 3.8; // seconds
const GRACE = 0.6; // of which you have this long to step back from it
const NOBODY = -1; // whose a live wire is, if it is the rug's

export const shag = {
  tell: 1.6,
  on: LIVE,
  rest: [7, 11],
  shows: 0.5,
  init(P) {
    P.string = 0; // the wire that has it
    P.toX = P.toZ = 0; // where it jumped
  },
  /** By a wire of yours, if there is one, and there is somebody to lean on it. */
  pick(W, P) {
    const p = W.player;
    let most = -Infinity;
    for (let i = 0; i < 12; i++) {
      const x = W.odds(-9.5, 9.5);
      const z = W.odds(-5, 5);
      if (depthInside(x, z) < 1.2) continue;
      let n = W.odds() - (hyp(x - p.x, z - p.z) < 2.6 ? 2 : 0);
      for (const s of W.strings) if (s.mode === 'set' && !s.old) n += Math.max(0, 1.4 - nearestOnString(x, z, s).d / 3);
      for (const f of W.enemies) if (stands(f)) n += Math.max(0, 0.8 - hyp(x - f.x, z - f.z) / 6);
      if (n > most) [most, P.x, P.z] = [n, x, z];
    }
  },
  begins(W, P) {
    const p = W.player;
    P.string = 0;
    let near = LEAP;
    for (const s of W.strings) {
      if (s.mode !== 'set' || s.old || s.live > W.t) continue;
      const n = nearestOnString(P.x, P.z, s);
      if (n.d >= near) continue;
      near = n.d;
      P.string = s.id;
      P.toX = n.x;
      P.toZ = n.z;
    }
    let who = 0;
    if (P.string) {
      const s = W.strings.find(o => o.id === P.string);
      s.live = W.t + LIVE;
      s.liveBy = NOBODY;
      (s.bitten ||= []).length = 0;
      s.amp = Math.max(s.amp, 0.6);
    } else {
      let body = null;
      near = BODY;
      for (const f of W.enemies) {
        const d = hyp(f.x - P.x, f.z - P.z) - f.r;
        if (stands(f) && d < near) [body, near] = [f, d];
      }
      const you = hyp(p.x - P.x, p.z - P.z);
      P.toX = P.x;
      P.toZ = P.z;
      if (you < near && p.mode !== 'dash') {
        P.toX = p.x;
        P.toZ = p.z;
        strikeYou(W, P.x, P.z, 12);
      } else if (body) {
        who = body.id;
        P.toX = body.x;
        P.toZ = body.z;
        jolt(W, body, P);
      }
    }
    W.events.push({
      type: 'placehit',
      place: 'shag',
      x: P.toX,
      z: P.toZ,
      fromX: P.x,
      fromZ: P.z,
      enemy: who,
      string: P.string,
    });
  },
  runs(W, P) {
    const s = P.string && W.strings.find(o => o.id === P.string);
    if (!s || !(s.live > W.t) || s.liveBy !== NOBODY) return P.t > 0.5;
    s.howl = 0; // whatever it was working up to has gone up in sparks
    crackle(W, s, !P.gentle && P.t > GRACE);
    // It had its lead in that.
    for (const f of W.enemies)
      if (f.kind === 'amp' && !f.dead && (f.mode === 'wired' || f.mode === 'reach') && f.lead === s.id) {
        s.live = 0;
        W.events.push({ type: 'ampjolt', enemy: f.id, string: s.id, x: f.leadX, z: f.leadZ, toX: f.x, toZ: f.z });
        spill(W, f);
        return true;
      }
    return false;
  },
  ends(W, P) {
    for (const s of W.strings) if (s.liveBy === NOBODY) s.live = 0;
    P.string = 0;
  },
};
function jolt(W, f, P) {
  if (f.kind === 'amp') return f.mode === 'walk' || f.mode === 'aim' ? spill(W, f, 2.6) : undefined;
  strike(W, f, 1, Math.atan2(f.z - P.z, f.x - P.x), light(f) ? 6 : 0, 1.6);
}
