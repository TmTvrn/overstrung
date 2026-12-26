// The Glass Jelly: a fisherman's float that washed in with its ropes still on it and a light inside. It drifts to the nearest wire, takes hold, and
// makes it live. Leave a live wire alone: it bites whoever stands at it or has it in their hands. But it bites them too, whoever leans on it,
// and anything you throw through it comes out the other side as lightning. Dash through one and it is spent. With no wire to feed, the jelly
// lights up and stings the floor all round itself. A wire between you and it stops that; break the jelly, and its wires go dark.
import { rimAt, sees, wayTo } from '../../../shared/arena.js';
import { hitEnemy, hurtPlayer } from '../../combat.js';
import { hyp, turn } from '../../../shared/math.js';
import { soundRun } from '../../../shared/shelter.js';
import { isTaut, nearestOnString } from '../../strings/wire.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike, lands } from '../behaviour.js';

const DRIFT = 3; // units a second, in the middle of a stroke
const STROKE = 3.4; // radians a second: how often it pulses
const LIVE = 4.2; // seconds a wire stays live
const TOUCH = 0.75; // units from a live wire at which it has you
const STING = { near: 3.3, reach: 3.7 };
const DARK = 1.5; // seconds after either, before it has any light again
const REST = [1.2, 2];

export const jelly = {
  r: 1.15,
  hp: 3,
  weight: 1.1,
  trapOnly: true, // near enough
  init(W, f) {
    f.wind = 0; // 0..1, lighting up
    f.zap = 0; // 1 fades to 0, just after
    f.prey = 0; // the wire it is making live, while it does
    f.wait = W.rand(1, 1.7);
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    f.vx += Math.cos(dir) * 6;
    f.vz += Math.sin(dir) * 6;
    if (by !== 'chord' && f.mode === 'aim') become(f, 'dark');
    return by === 'chord' ? dmg * 2 : Math.min(dmg, 2);
  },
  step(W, f) {
    const p = W.player,
      at = Math.atan2(p.z - f.z, p.x - f.x),
      d = hyp(p.x - f.x, p.z - f.z);
    f.zap = Math.max(0, f.zap - DT * 3);
    f.wait -= DT;
    if (f.mode === 'walk') {
      f.wind = 0;
      const s = nearestDead(W, f);
      let way = sees(f.x, f.z, p.x, p.z) ? at : wayTo(f.x, f.z, p.x, p.z);
      if (s) {
        const n = nearestOnString(f.x, f.z, s);
        way = Math.atan2(n.z - f.z, n.x - f.x);
        if (n.d < f.r + 0.35 && f.wait <= 0) {
          f.prey = s.id;
          return become(f, 'aim');
        }
      }
      const stroke = Math.max(0, Math.sin(f.modeT * STROKE)) ** 2;
      go(f, way + 0.4 * Math.sin(f.modeT * 0.9 + f.id), DRIFT * (0.35 + stroke), 0.07);
      const { d: deep, nx, nz } = rimAt(f.x, f.z);
      if (deep < f.r + 0.4) {
        f.vx += nx * 0.12;
        f.vz += nz * 0.12;
      }
      face(f, at, 2.5);
      if (f.wait <= 0 && !s && d < STING.near && mayStrike(W, 1)) {
        f.prey = 0;
        become(f, 'aim');
      }
    } else if (f.mode === 'aim') {
      const wind = TELL * (f.prey ? 1.5 : 1.25) * W.rules.tell,
        s = f.prey ? stringBy(W, f.prey) : null;
      go(f, 0, 0, 0.12);
      f.wind = Math.min(1, f.modeT / wind);
      if (f.prey && !isTaut(s)) return become(f, 'walk');
      if (f.modeT < wind) return;
      if (s) enliven(W, f, s);
      else sting(W, f);
      f.wind = 0;
      f.zap = 1;
      become(f, 'dark');
    } else {
      f.wind = 0;
      go(f, at + Math.PI + turn(at, Math.atan2(-f.z, -f.x)) * 0.3, 1.1, 0.04);
      if (f.modeT < DARK * W.rules.rest) return;
      f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
      become(f, 'walk');
    }
  },
  after(W, f) {
    for (const s of W.strings) if (s.liveBy === f.id && s.live > W.t) crackle(W, s);
  },
  fall(W, f) {
    for (const s of W.strings) if (s.liveBy === f.id) s.live = 0;
  },
};

function stringBy(W, id) {
  for (const s of W.strings) if (s.id === id) return s;
  return null;
}
/** The nearest one of yours that has nothing in it yet. */
function nearestDead(W, f) {
  let best = null,
    least = Infinity;
  for (const s of W.strings) {
    if (s.mode !== 'set' || s.old || s.live > W.t) continue;
    const { d } = nearestOnString(f.x, f.z, s);
    if (d < least) [best, least] = [s, d];
  }
  return best;
}

function enliven(W, f, s) {
  s.live = W.t + LIVE;
  s.liveBy = f.id;
  (s.bitten ||= []).length = 0;
  s.bitten.push(f.id);
  s.amp = Math.max(s.amp, 0.3);
  const n = nearestOnString(f.x, f.z, s);
  W.events.push({ type: 'jellylive', enemy: f.id, string: s.id, x: n.x, z: n.z });
}

/** What a live wire does, a tick of it. `bites`: you, as well. */
export function crackle(W, s, bites = true) {
  const p = W.player;
  if (!isTaut(s)) {
    s.live = 0;
    return;
  }
  const you = nearestOnString(p.x, p.z, s).d;
  if (bites && you < TOUCH) {
    // At a dash you are through it before it knows, and it has gone to earth.
    const { x, z } = p;
    if (p.mode !== 'dash' && !hurtPlayer(W, x + 0.01, z)) return;
    s.live = 0;
    lands(W, 0.04);
    W.events.push({ type: 'jellyearth', x, z, string: s.id });
    return;
  }
  for (const f of W.enemies) {
    if (f.dead || f.ghost || s.bitten.includes(f.id)) continue;
    if (nearestOnString(f.x, f.z, s).d > f.r + 0.15) continue;
    s.bitten.push(f.id);
    f.stun = Math.max(f.stun, 1.6);
    hitEnemy(W, f, 1, Math.atan2(f.z - p.z, f.x - p.x), 'zap');
    W.events.push({ type: 'discharge', x: f.x, z: f.z, dir: 0, arcs: [] });
  }
  for (const q of W.shots) {
    if (!q.mine || q.held || q.spent || q.charged || q.age < 0.02) continue;
    const speed = hyp(q.vx, q.vz) * DT;
    if (nearestOnString(q.x, q.z, s).d > speed * 0.6 + 0.3) continue;
    q.charged = true;
    W.events.push({ type: 'jellyspark', x: q.x, z: q.z, dir: Math.atan2(q.vz, q.vx) });
  }
}

/** All round itself, as far as the nearest wire each way. */
function sting(W, f) {
  const p = W.player,
    dx = p.x - f.x,
    dz = p.z - f.z,
    d = hyp(dx, dz) || 1;
  W.events.push({ type: 'jellysting', enemy: f.id, x: f.x, z: f.z, reach: STING.reach });
  if (d > STING.reach || p.mode === 'dash') return;
  const held = p.mode === 'hold' ? 0.4 : 0;
  if (soundRun(W.strings, f.x, f.z, dx / d, dz / d, d + held) >= d + held) hurtPlayer(W, f.x, f.z);
}
