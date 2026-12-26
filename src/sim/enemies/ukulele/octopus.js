// The Octopus: a rubber bath toy with eight suckers and one idea. It lives behind the pegs. You see it look over the edge, and then it is up and in
// beside a peg, with a mouthful of ink. A trap standing empty stays armed, so string the bay it is peeping into and let it jump in by
// itself. Left on the floor it goes for the nearest of your wires, takes hold, and pulls until it comes away; shake the wire and it lets
// go with all eight, and sits there. Its own ink in its eyes does as much. Three traps, and each time it is away over the side,
// and the wiser for it: next it looks over one edge and comes up at another, and lands with a splash.
import { FLOOR, keepIn, sees, wayTo } from '../../../shared/arena.js';
import { hyp, lerp } from '../../../shared/math.js';
import { dropString, nearestOnString, stringOf } from '../../strings/wire.js';
import { shoot } from '../../shoot.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';
import { lands } from '../../combat.js';
import { AMMO } from '../../ammo.js';
import { ENEMIES } from '../registry.js';

const DENS = [-9.4, 0, 9.4].flatMap(x => [
  [x, -1],
  [x, 1],
]); // a bay beside each peg, along the back and along the front
const OUT = 1.5; // units beyond the wall that it hides,
const IN = 1.75; // and inside it, that it comes down
const PEEP = 1.7; // seconds it looks over the edge
const HOP = 0.55;
const INK = { shots: 5, open: 0.33, speed: 9.4 };
const ABOUT = 3.4; // seconds it spends on the floor before it has had enough
const GRAB = { reach: 3.4, for: [0, 1.2, 1.5, 1.9], walk: 3 }; // units; seconds, by how many traps it has left in it
const SPLASH = { drops: 8, speed: 5.6 };
const SHAKEN = 0.45;
const SILLY = 2.7; // seconds it sits there with stars round its head

export const octopus = {
  r: 1.45,
  hp: 3,
  weight: 2.6,
  trapOnly: true,
  big: true,
  flies: f => f.ghost,
  init(W, f) {
    f.den = 1;
    f.leap = 0; // 0..1 over the edge
    f.show = 0; // 0..1 how far it is looking over it
    f.wind = 0; // 0..1 mouthful of ink
    f.grip = 0; // 0..1 how nearly it has the wire away
    f.prey = 0; // the wire it has hold of
    f.gripX = f.gripZ = 0;
    f.fromX = f.toX = f.x;
    f.fromZ = f.toZ = f.z;
    f.lost = false;
    f.feint = 0; // times it has looked over an edge and thought better of it
    f.about = 0;
    f.wait = 0.6;
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost || f.lost) return 0;
    if (by === 'chord') {
      f.lost = f.hp > 1;
      return 1;
    }
    f.vx += Math.cos(dir) * 5;
    f.vz += Math.sin(dir) * 5;
    W.events.push({ type: 'octoboing', enemy: f.id, x: f.x, z: f.z });
    if (f.mode !== 'reel') silly(f, by === 'arrow' || by === 'whip' ? SILLY * 0.7 : SILLY * 0.5);
    return 0;
  },
  step(W, f) {
    const p = W.player,
      at = Math.atan2(p.z - f.z, p.x - f.x);
    if (f.lost) return goHome(W, f, true);
    if (f.mode === 'hide') {
      f.show = 0;
      f.vx = f.vz = 0;
      // Between two looks it doesn't wait its turn: that was one of them already.
      if (f.feint ? f.modeT > 0.3 : f.modeT > 0.75 * W.rules.rest && mayStrike(W, 1.6)) peep(W, f);
    } else if (f.mode === 'peep') {
      const wind = PEEP * W.rules.tell;
      f.vx = f.vz = 0;
      f.show = Math.min(1, (f.modeT / wind) * 3);
      face(f, at, 9);
      if (f.feint < octopus.hp - f.hp) {
        // Down again, and up somewhere else.
        if (f.modeT < wind * 0.55) return;
        f.feint++;
        return become(f, 'hide');
      }
      if (f.modeT < wind) return;
      f.feint = 0;
      hop(W, f, f.x, innerZ(f), 'in');
    } else if (f.mode === 'in' || f.mode === 'out') over(W, f);
    else if (f.mode === 'aim') {
      const wind = TELL * 1.25 * W.rules.tell;
      go(f, 0, 0, 0.2);
      if (f.modeT < wind - 0.2) face(f, at, 7);
      f.wind = Math.min(1, f.modeT / wind);
      if (f.modeT < wind) return;
      if (sees(f.x, f.z, p.x, p.z)) squirt(W, f);
      f.wind = 0;
      become(f, 'walk');
    } else if (f.mode === 'walk') prowl(W, f, at);
    else if (f.mode === 'grab') pull(W, f);
    else {
      f.wind = f.grip = 0;
      go(f, 0, 0, 0.1);
      if (f.modeT < f.silly && f.modeT < SILLY) return;
      become(f, 'walk');
      f.about = Math.max(f.about, ABOUT - 1.4);
    }
  },
};

const innerZ = f => f.edge * (FLOOR.near - IN);

function silly(f, long) {
  f.silly = long;
  f.prey = 0;
  f.wind = f.grip = 0;
  become(f, 'reel');
}

/** Somewhere it wasn't, and not right on top of you. */
function peep(W, f) {
  const p = W.player;
  let best = null,
    most = -Infinity;
  for (let i = 0; i < DENS.length; i++) {
    if (i === f.den) continue;
    const [x, edge] = DENS[i],
      d = hyp(p.x - x, p.z - edge * 5.4),
      score = W.rand(0, 5) - Math.abs(d - 7) * 0.7 - (d < 3.5 ? 20 : 0);
    if (score > most) [best, most] = [i, score];
  }
  f.den = best;
  f.edge = DENS[best][1];
  f.x = DENS[best][0];
  f.z = f.edge * (FLOOR.near + OUT);
  f.face = f.edge > 0 ? -Math.PI / 2 : Math.PI / 2;
  become(f, 'peep');
  W.events.push({ type: 'octopeep', enemy: f.id, x: f.x, z: f.z });
}
function hop(W, f, x, z, mode) {
  f.fromX = f.x;
  f.fromZ = f.z;
  f.toX = x;
  f.toZ = z;
  f.ghost = true;
  f.vx = f.vz = 0;
  become(f, mode);
  W.events.push({ type: 'octohop', enemy: f.id, x: f.x, z: f.z });
}
function over(W, f) {
  f.leap = Math.min(1, f.modeT / HOP);
  f.x = lerp(f.fromX, f.toX, f.leap);
  f.z = lerp(f.fromZ, f.toZ, f.leap);
  f.vx = f.vz = 0;
  f.show = 1;
  if (f.leap < 1) return;
  f.leap = 0;
  if (f.mode === 'out') return become(f, 'hide');
  f.ghost = false;
  f.about = 0;
  f.again = false;
  keepIn(f);
  become(f, 'aim');
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 9, heavy: true });
  if (f.hp < octopus.hp) splash(W, f);
}
/** In with a splash: slow, and all round. There is a gap between any two of them. */
function splash(W, f) {
  const turn = W.rand(0, 1);
  for (let i = 0; i < SPLASH.drops; i++) {
    const a = ((i + turn) / SPLASH.drops) * Math.PI * 2;
    shoot(W, f.x + Math.cos(a) * f.r, f.z + Math.sin(a) * f.r, a, SPLASH.speed * W.rules.shot, {
      from: f.id,
      ammo: 'ink',
    });
  }
  W.events.push({ type: 'inksplat', x: f.x, z: f.z });
}
/** Over the side. `trapped`: out of a trap, and a sucker short. */
function goHome(W, f, trapped) {
  if (trapped) {
    f.lost = false;
    W.events.push({ type: 'vault', enemy: f.id, x: f.x, z: f.z, hp: f.hp });
  }
  f.prey = f.grip = f.wind = 0;
  // By the nearest bay on this side of any peg.
  let best = 0,
    least = Infinity;
  for (let i = 0; i < DENS.length; i++) {
    const d = hyp(DENS[i][0] - f.x, DENS[i][1] * 6 - f.z);
    if (d < least) [best, least] = [i, d];
  }
  f.den = best;
  f.edge = DENS[best][1];
  hop(W, f, DENS[best][0], f.edge * (FLOOR.near + OUT), 'out');
}

function squirt(W, f) {
  const shots = INK.shots + (octopus.hp - f.hp); // it has started to take this personally
  for (let i = 0; i < shots; i++) {
    const a = f.face + (i - (shots - 1) / 2) * INK.open;
    shoot(W, f.x + Math.cos(a) * f.r, f.z + Math.sin(a) * f.r, a, INK.speed * W.rules.shot, {
      from: f.id,
      ammo: 'ink',
    });
  }
  W.events.push({ type: 'octoink', enemy: f.id, x: f.x, z: f.z, dir: f.face });
}

/** About the floor on its suckers, for the nearest wire; and with none to pull at, after you. */
function prowl(W, f, at) {
  const p = W.player;
  f.about += DT;
  let best = null,
    least = Infinity;
  for (const s of W.strings) {
    if (s.mode !== 'set' || s.old) continue;
    const { d } = nearestOnString(f.x, f.z, s);
    if (d < least) [best, least] = [s, d];
  }
  if (best && least < GRAB.reach) {
    const n = nearestOnString(f.x, f.z, best);
    f.prey = best.id;
    f.gripX = n.x;
    f.gripZ = n.z;
    f.grip = 0;
    become(f, 'grab');
    W.events.push({ type: 'octograb', enemy: f.id, string: best.id, x: n.x, z: n.z });
    return;
  }
  if (f.about > ABOUT) return goHome(W, f, false);
  // Half way through, whatever is left in its cheeks.
  if (!f.again && f.about > ABOUT * 0.45 && mayStrike(W, 0.9)) {
    f.again = true;
    return become(f, 'aim');
  }
  let way = at;
  if (best) {
    const n = nearestOnString(f.x, f.z, best);
    way = Math.atan2(n.z - f.z, n.x - f.x);
  } else if (!sees(f.x, f.z, p.x, p.z)) way = wayTo(f.x, f.z, p.x, p.z);
  face(f, way, 5);
  go(f, way, GRAB.walk * (0.6 + 0.4 * Math.sin(f.modeT * 7)), 0.12);
}
function pull(W, f) {
  const s = stringOf(W, f.prey);
  go(f, 0, 0, 0.3);
  if (!s || s.mode === 'gone' || s.mode === 'fly') {
    f.grip = f.prey = 0;
    return become(f, 'walk');
  }
  // Shaken, or in your hands: it was leaning on that.
  if (s.mode === 'hold' || s.amp > SHAKEN) {
    lands(W, 0.06);
    W.events.push({ type: 'octoslip', enemy: f.id, x: f.x, z: f.z });
    f.vx = (f.x - f.gripX) * 1.6;
    f.vz = (f.z - f.gripZ) * 1.6;
    return silly(f, SILLY);
  }
  face(f, Math.atan2(f.gripZ - f.z, f.gripX - f.x), 9);
  f.grip = f.modeT / (GRAB.for[f.hp] * W.rules.tell);
  s.at = nearestOnString(f.gripX, f.gripZ, s).t;
  s.amp = Math.max(s.amp, 0.1 + 0.24 * f.grip);
  if (f.grip < 1) return;
  dropString(W, s, f.gripX, f.gripZ);
  f.grip = f.prey = 0;
  f.about += 1;
  become(f, 'walk');
}

const SPLAT = { reach: 2.7, for: 1.7 };
AMMO.ink = {
  /** In the eyes, and not only of whoever it hits. */
  hit(W, q, first) {
    W.events.push({ type: 'inksplat', x: q.x, z: q.z });
    for (const f of W.enemies) {
      const kind = ENEMIES[f.kind];
      if (f.dead || f.ghost || kind.fixed || kind.rolls) continue;
      if (f !== first && hyp(f.x - first.x, f.z - first.z) > SPLAT.reach) continue;
      f.inked = W.t + SPLAT.for;
      if (f.kind === 'octopus') silly(f, SILLY);
      else f.stun = Math.max(f.stun, SPLAT.for);
    }
  },
};
