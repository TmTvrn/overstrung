// The Skates, mini boss of the Scroll: a pair of ice skates hung up by their laces, who go out by themselves. They cut figures, and the first thing
// they show you is the figure: a ring round you and a ring beside it, scratched on the floor. Be out of the ring before it closes, or the ice goes
// from under you. A wire in their way they go through; but no blade is meant for wire, and the second one takes the edge off.
//   Blunt, they catch, and go over with their feet in the air: that is when to shut them in. A wire laid across at the last instant, or one in
//   your hands, does it at once.
//   Twice, and their laces come undone. Then they are a left one and a right one, and each has a figure of its own in mind.
import { hurtPlayer } from '../../combat.js';
import { depthInside, keepIn, sees, wayTo } from '../../../shared/arena.js';
import { clamp, hyp } from '../../../shared/math.js';
import { DT, TUNE } from '../../tuning.js';
import { dropString, isTaut, nearestOnString } from '../../strings/wire.js';
import { TELL, become, face, go, lands, mayStrike } from '../behaviour.js';
import { spill } from './icicle.js';
import { leapTo, leaping } from '../leap.js';
import { spawnEnemy } from '../spawn.js';

const GLIDE = 5.4;
const RINGS = { pair: 2.75, one: 2.1, least: 1.5 }; // how big a ring they cut, together and apart
const SHOW = 1.5; // the figure is scratched out this much longer than any other warning
const CUT = 11.2; // units a second, round it
const EDGE = 0.72; // how near a wire has to be to a blade
const WIRES = 2; // before a pair of them is blunt; one of them by itself takes one
const DOWN = 3.7; // seconds with their feet in the air
const REST = [0.9, 1.5];
const LEAP = 0.9;
const TURN = Math.PI * 2;

export const skates = {
  r: 1.3,
  hp: 3,
  weight: 2.6,
  steady: true,
  trapOnly: true,
  cold: true,
  flies: f => f.mode === 'vault',
  init(W, f) {
    f.single = 0; // -1 the left one, 1 the right one, 0 the two of them
    f.figX = f.figZ = 0; // where the two rings touch
    f.figA = 0; // which way the first of them lies from there
    f.figR = RINGS.pair;
    f.figS = 0; // 0..2, how much of it is cut
    f.shown = 0; // 0..1, how much of it is scratched
    f.blunt = 0;
    f.wind = 0;
    f.leap = 0;
    f.lost = false;
    f.more = 0; // figures to follow straight on
    f.lie = DOWN;
    f.turn = W.rand() < 0.5 ? -1 : 1;
    f.wait = 1.4;
    become(f, 'glide');
  },
  hit(W, f, dmg, dir, by) {
    f.stun = 0;
    if (f.ghost || f.lost) return 0;
    if (by === 'chord') {
      if (f.mode === 'spill') {
        f.lost = f.hp > 1;
        return 1;
      }
      // On their feet they saw their way round the walls, and that is no better for them.
      f.shown = 0;
      W.events.push({ type: 'skatessaw', enemy: f.id, x: f.x, z: f.z });
      dull(W, f);
      return 0;
    }
    f.vx += Math.cos(dir) * 4;
    f.vz += Math.sin(dir) * 4;
    W.events.push({ type: 'skatesting', enemy: f.id, x: f.x, z: f.z });
    return 0;
  },
  /** Frozen to the floor, and still trying to go. */
  chill(W, f) {
    over(W, f);
  },
  step(W, f) {
    if (f.lost) return apart(W, f);
    if (f.mode === 'vault') {
      if (leaping(W, f, LEAP)) rested(W, f, 0.7);
      return;
    }
    MIND[f.mode]?.(W, f);
  },
};
function rested(W, f, k = 1) {
  f.shown = f.figS = 0;
  f.turn *= -1;
  f.wait = W.rand(REST[0], REST[1]) * W.rules.rest * k * (f.single ? 1.5 : 1);
  become(f, 'glide');
}

const AT = { x: 0.5, z: 0.5, a: 0.5 };
/** Where the blade is, `s` of the way through a figure: 0..1 round the first ring and 1..2 round the second. And which way it points. Scratch. */
export function figureAt(f, s, out = AT) {
  const second = s >= 1 ? 1 : 0,
    side = second ? -1 : 1,
    way = f.turn * side,
    a = f.figA + (second ? 0 : Math.PI) + way * (s - second) * TURN;
  out.x = f.figX + Math.cos(f.figA) * f.figR * side + Math.cos(a) * f.figR;
  out.z = f.figZ + Math.sin(f.figA) * f.figR * side + Math.sin(a) * f.figR;
  out.a = a + (way * Math.PI) / 2;
  return out;
}
/** Somewhere there is room for it, with the first ring about you. */
function plan(W, f) {
  const p = W.player;
  let best = -Infinity;
  const want = f.single ? RINGS.one : RINGS.pair,
    from = Math.atan2(f.z - p.z, f.x - p.x);
  for (let r = want; r >= RINGS.least && best < 0; r -= 0.4)
    for (let i = 0; i < 12; i++) {
      const a = from + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 6),
        spot = { x: p.x + p.vx * 0.15, z: p.z + p.vz * 0.15, r: r + 0.9 };
      keepIn(spot);
      const was = [f.figX, f.figZ, f.figA, f.figR];
      f.figX = spot.x - Math.cos(a) * r;
      f.figZ = spot.z - Math.sin(a) * r;
      f.figA = a;
      f.figR = r;
      let least = 9;
      for (let k = 0; k < 16; k++) {
        const q = figureAt(f, (k / 16) * 2);
        least = Math.min(least, depthInside(q.x, q.z) - 0.75);
      }
      const score = least < 0 ? least : 1 + least * 0.1 - i * 0.05;
      if (score > best) best = score;
      else [f.figX, f.figZ, f.figA, f.figR] = was;
    }
}

const MIND = {
  /** Long easy strokes, round about you. */
  glide(W, f) {
    const p = W.player,
      at = Math.atan2(p.z - f.z, p.x - f.x),
      d = hyp(p.x - f.x, p.z - f.z),
      seen = sees(f.x, f.z, p.x, p.z),
      way = seen ? at + f.turn * (d < 5 ? 2.1 : d > 8 ? 0.6 : 1.5) : wayTo(f.x, f.z, p.x, p.z);
    go(f, way + 0.45 * Math.sin(f.modeT * 3.4), GLIDE * (0.8 + 0.2 * Math.sin(f.modeT * 6.8)), 0.06);
    if (hyp(f.vx, f.vz) > 0.8) face(f, Math.atan2(f.vz, f.vx), 6);
    f.wait -= DT;
    if (f.wait > 0 || !mayStrike(W, f.single ? 0.9 : 1.5)) return;
    begin(W, f);
  },
  /** Here is what it is going to be. */
  aim(W, f) {
    const wind = TELL * SHOW * W.rules.tell * (f.more < 0 ? 0.72 : 1),
      dx = f.figX - f.x,
      dz = f.figZ - f.z,
      d = hyp(dx, dz) || 1,
      left = wind - f.modeT;
    f.wind = Math.min(1, f.modeT / wind);
    f.shown = Math.min(1, f.modeT / (wind * 0.7));
    // Round to where it begins, and there just as it does.
    const v = Math.min(16, d / Math.max(0.06, left * 0.7));
    go(f, Math.atan2(dz, dx), d < 0.2 ? 0 : v, 0.3);
    face(f, d < 0.7 ? figureAt(f, 0).a : Math.atan2(dz, dx), 10);
    if (left > 0) return;
    f.figS = 0;
    f.shown = 1;
    f.wind = 0;
    f.hot = 0;
    become(f, 'cut');
    W.events.push({ type: 'skatesgo', enemy: f.id, x: f.x, z: f.z });
  },
  cut(W, f) {
    const p = W.player,
      was = f.figS;
    f.figS = Math.min(2, was + (CUT * W.rules.shot ** 0.5 * DT) / (TURN * f.figR));
    const q = figureAt(f, f.figS);
    f.vx = clamp((q.x - f.x) / DT, -26, 26);
    f.vz = clamp((q.z - f.z) / DT, -26, 26);
    f.face = q.a;
    f.hot = Math.max(0, (f.hot || 0) - DT);
    for (const s of W.strings) {
      if (s.mode === 'gone') continue;
      const n = nearestOnString(f.x, f.z, s);
      if (n.d > EDGE) continue;
      if (s.mode === 'hold' || s.mode === 'fly' || s.age < TUNE.fresh || s.old) {
        s.amp = 1;
        W.events.push({ type: 'skatessnag', enemy: f.id, x: n.x, z: n.z, string: s.id });
        lands(W, 0.09);
        return over(W, f);
      }
      dropString(W, s, n.x, n.z);
      if (dull(W, f)) return;
    }
    if (p.mode !== 'dash' && f.hot <= 0 && hyp(p.x - f.x, p.z - f.z) < f.r * 0.85 + p.r) {
      f.hot = 0.6;
      hurtPlayer(W, f.x, f.z);
    }
    if (was < 1 && f.figS >= 1) closeRing(W, f, 1);
    if (f.figS < 2) return;
    closeRing(W, f, -1);
    if (f.more > 0) {
      f.more = -1;
      return begin(W, f, true);
    }
    rested(W, f);
  },
  /** On their backs, with their blades going round. */
  spill(W, f) {
    f.shown = Math.max(0, f.shown - DT * 3);
    go(f, 0, 0, 0.06);
    f.face += DT * 5 * f.turn * clamp(1.4 - f.modeT);
    if (f.modeT < f.lie) return;
    f.blunt = 0;
    rested(W, f);
  },
  reel(W, f) {
    rested(W, f);
  },
};

function begin(W, f, again) {
  plan(W, f);
  f.shown = f.figS = 0;
  if (!again) f.more = f.hp === 2 && !f.single ? 1 : 0;
  become(f, 'aim');
  W.events.push({ type: 'skatesplan', enemy: f.id, x: f.figX, z: f.figZ });
}
/** All the way round, and what is inside it drops. */
function closeRing(W, f, side) {
  const p = W.player,
    x = f.figX + Math.cos(f.figA) * f.figR * side,
    z = f.figZ + Math.sin(f.figA) * f.figR * side;
  W.events.push({ type: 'skatesring', enemy: f.id, x, z, r: f.figR });
  spill(W, x, z, f.figR * 0.75, 3.6);
  if (p.mode !== 'dash' && hyp(p.x - x, p.z - z) < f.figR - 0.35) hurtPlayer(W, x, z);
  for (const o of W.enemies)
    if (o !== f && !o.dead && !o.ghost && o.kind !== 'skates' && hyp(o.x - x, o.z - z) < f.figR)
      o.stun = Math.max(o.stun, 1.4);
}
/** One more nick in the blade. True if that was one too many. */
function dull(W, f) {
  f.blunt++;
  W.events.push({ type: 'skatesblunt', enemy: f.id, x: f.x, z: f.z, n: f.blunt });
  if (f.blunt < (f.single ? 1 : WIRES)) return false;
  over(W, f);
  return true;
}
function over(W, f) {
  f.wind = 0;
  f.more = 0;
  f.blunt = WIRES;
  f.vx *= 0.35;
  f.vz *= 0.35;
  become(f, 'spill');
  W.events.push({ type: 'skatesover', enemy: f.id, x: f.x, z: f.z });
}
/** One lighter; and then the bow comes undone. */
function apart(W, f) {
  f.lost = false;
  f.blunt = 0;
  f.shown = f.figS = 0;
  if (f.hp === 1 && !f.single) {
    f.single = -1;
    f.r = 0.95;
    const o = spawnEnemy(W, 'skates', f.x, f.z);
    Object.assign(o, { single: 1, r: 0.95, hp: 1, enter: 0, turn: -f.turn, wait: 2.6 });
    leapTo(W, o, f.x > 0 ? f.x - 9 : f.x + 9, -3.4, 'skatesundone');
  }
  leapTo(W, f, f.x > 0 ? -7.5 : 7.5, W.rand(1, 4));
}
