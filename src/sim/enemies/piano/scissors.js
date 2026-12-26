// The Scissors: stalk upright on their points and cut strings. The end of your best one.
import { wayTo } from '../../../shared/arena.js';
import { shoot } from '../../shots.js';
import { hurtPlayer } from '../../combat.js';
import { clamp, hyp, turn } from '../../../shared/math.js';
import { nearestOnSegment, createSpot } from '../../geometry.js';
import { DT } from '../../tuning.js';
import { dropString, nearestOnString, stringOf, isTaut } from '../../strings/wire.js';
import { become, face, go, mayStrike } from '../behaviour.js';

const SNIP = { open: 0.95, lock: 0.3, shut: 0.14, end: 0.3, stuck: 1.15, reel: 1.2, reach: 1.9, bite: 1.1 };
const WALK = { speed: 3.3, turn: 1.9 };
const NEAR_YOU = 3.6; // closer than this, it forgets the strings and comes for you

export const scissors = {
  r: 1,
  hp: 8,
  weight: 1.6,
  init(W, f) {
    f.gape = 0;
    f.prey = 0;
    f.forYou = false; // it is you it is after just now, not the prey
    f.mode = 'stalk';
    f.wait = 0.8;
    f.stride = 0;
    f.stung = 0; // what it has taken since it last opened
    f.bit = false; // these blades have closed on something
  },
  // shut, it is a steel bar and shot rings off it; open, you are hitting the pivot
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    if (by === 'chord') dmg *= 4 / 3; // two traps break it
    const open = by === 'chord' || f.mode === 'open' || f.mode === 'stuck' || f.mode === 'reel';
    if (!open) return dmg * 0.5;
    if (f.mode !== 'reel' && (f.stung += dmg) >= 2) {
      become(f, 'reel');
      f.stung = 0;
      f.vx = Math.cos(dir) * 7;
      f.vz = Math.sin(dir) * 7;
    }
    return dmg * 1.5;
  },
  step(W, f) {
    f.wait -= DT;
    if (f.mode === 'stalk') stalk(W, f);
    else if (f.mode === 'open') open(W, f);
    else if (f.mode === 'snip') snip(W, f);
    else {
      // stuck: points in the boards. reel: knocked open.
      f.vx *= 0.85;
      f.vz *= 0.85;
      f.gape = f.mode === 'reel' ? 0.7 + 0.2 * Math.sin(f.modeT * 22) : 0;
      if (f.modeT > SNIP[f.mode]) {
        become(f, 'stalk');
        f.wait = W.rand(0.6, 1.1) * W.rules.rest;
        f.prey = 0;
      }
    }
  },
};

function stalk(W, f) {
  const p = W.player;
  f.gape = Math.max(0.06, f.gape - DT * 3);
  let s = stringOf(W, f.prey);
  const inTheWay = stringOf(W, f.leans);
  const rescue = f.champion && bellWire(W, f);
  if (inTheWay) s = inTheWay;
  else if (rescue) s = rescue;
  else if (!isTaut(s) || f.wait < -4) s = choose(W, f);
  f.prey = s ? s.id : 0;
  let gx = p.x;
  let gz = p.z;
  let gap = hyp(p.x - f.x, p.z - f.z);
  f.forYou = !s || (!inTheWay && !rescue && gap <= NEAR_YOU);
  if (!f.forYou) {
    const n = nearestOnString(f.x, f.z, s);
    gap = n.d;
    gx = n.x;
    gz = n.z;
  }
  const a = wayTo(f.x, f.z, gx, gz);
  const off = Math.abs(turn(f.face, a));
  face(f, a, WALK.turn * 1.5);
  f.stride += DT;
  // it goes on its points, in lunges
  const pace = gap > 1.4 ? WALK.speed * (0.45 + 0.9 * Math.abs(Math.sin(f.stride * 5))) * (off > 1 ? 0.3 : 1) : 0;
  go(f, f.face, pace, 0.15);
  if (f.wait <= 0 && gap < 2.6 && off < 0.5 && mayStrike(W, 0.8)) {
    become(f, 'open');
    f.stung = 0;
  }
}
/** The brass shears cut the nearest side of the Bell's trap, even when baited. */
function bellWire(W, f) {
  const bell = W.enemies.find(o => o.kind === 'bell' && !o.dead);
  if (!bell) return;
  const trap = W.cells.find(c => c.tuned && c.enemies.includes(bell.id));
  if (!trap) return;
  let best;
  let near = Infinity;
  for (const id of trap.strings) {
    const s = stringOf(W, id);
    if (!isTaut(s)) continue;
    const gap = nearestOnString(f.x, f.z, s).d;
    if (gap < near) {
      best = s;
      near = gap;
    }
  }
  return best;
}

/** The one in your hands first, then the one doing the most: closing off a space, or near you. */
function choose(W, f) {
  const p = W.player;
  let best = null;
  let most = -Infinity;
  for (const s of W.strings) {
    if (!isTaut(s)) continue;
    let closes = 0;
    for (const c of W.cells) if (c.tuned && c.strings.includes(s.id)) closes++;
    const worth =
      (s.mode === 'hold' ? 9 : 0) +
      closes * 4 -
      nearestOnString(p.x, p.z, s).d * 0.4 -
      nearestOnString(f.x, f.z, s).d * 0.5;
    if (worth <= most) continue;
    most = worth;
    best = s;
  }
  return best;
}

function open(W, f) {
  const wind = SNIP.open * W.rules.tell;
  go(f, f.face + Math.PI, 0.7 * (1 - f.modeT), 0.15);
  f.gape = clamp(1 - (1 - f.modeT / 0.6) ** 3, 0, 1);
  if (f.modeT < wind - SNIP.lock) {
    const p = W.player;
    const s = stringOf(W, f.prey);
    let a = Math.atan2(p.z - f.z, p.x - f.x);
    if (isTaut(s) && !f.forYou) {
      const n = nearestOnString(f.x, f.z, s);
      a = Math.atan2(n.z - f.z, n.x - f.x);
    }
    face(f, a, WALK.turn);
  }
  if (f.modeT < wind) return;
  become(f, 'snip');
  f.bit = false;
  f.vx = Math.cos(f.face) * 15;
  f.vz = Math.sin(f.face) * 15;
}

const ROOT = [0.5, 0.5];
const TIP = [0.5, 0.5];
const AT_ROOT = createSpot();
function snip(W, f) {
  const p = W.player;
  f.gape = Math.max(0, 1 - f.modeT / 0.1);
  f.vx *= 0.88;
  f.vz *= 0.88;
  ROOT[0] = f.x;
  ROOT[1] = f.z;
  TIP[0] = f.x + Math.cos(f.face) * SNIP.reach;
  TIP[1] = f.z + Math.sin(f.face) * SNIP.reach;
  if (f.modeT < SNIP.shut) {
    for (const s of W.strings) if (isTaut(s)) bite(W, f, s);
    if (nearestOnSegment(p.x, p.z, ROOT, TIP).d < 0.6 + p.r * 0.7 && hurtPlayer(W, f.x, f.z)) closed(W, f, 0, p.x, p.z);
  } else if (!f.bit) closed(W, f, 0, TIP[0], TIP[1]);
  if (f.modeT > SNIP.end) become(f, 'stuck');
}
function bite(W, f, s) {
  const root = nearestOnString(ROOT[0], ROOT[1], s, AT_ROOT);
  const tip = nearestOnString(TIP[0], TIP[1], s);
  const n = tip.d < root.d ? tip : root;
  if (n.d >= SNIP.bite) return;
  const { x, z } = n;
  closed(W, f, s.id, x, z);
  // Each severed end carries a tooth away from the cut. Step off the
  // line or lay a crossing wire to steal them. A missed snip fires nothing.
  if (f.champion) {
    const a = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
    for (const dir of [a, a + Math.PI]) {
      shoot(W, x, z, dir, 7 * W.rules.shot, { from: f.id, ammo: 'gear' });
    }
  }
  dropString(W, s, x, z);
}
function closed(W, f, string, x, z) {
  f.bit = true;
  W.events.push({ type: 'snip', enemy: f.id, string, x, z });
}
