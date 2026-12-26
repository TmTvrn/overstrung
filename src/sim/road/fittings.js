// The fittings: brass parts for the reel, found on the road (index.js) and worn until it ends. Each one changes what a thing you already do
// is worth, so that the third you pick up depends on the first two. What you wear is W.fittings, by kind: how many of it.
//   sparepeg     one more wire may stand (twice over)
//   longscale    far bigger traps, and one wire fewer to make them with
//   silk         whoever touches a wire of yours wades
//   bumper       a standing wire kicks whoever walks into it, and tires of it
//   shortfuse    a wire that parts goes off along its whole length
//   catgut       a full draw goes through everybody, and then the wire parts
//   stitch       a dash leaves a wire where it went
//   plectrum     dash through your own wire, and it spits lead
//   spur         as the arrow, every hit gives you the dash back
//   nutcracker   what you throw leaves in three small pieces
//   lodestone    their lead bends toward the wire in your hands
//   snail        while you draw, what they have thrown crawls
//   pigeon    what you parry goes straight to somebody, and out the other side
//   anchor     a trap drags the neighbours against its wires
//   clapper      spring a trap, and all your other wires spit lead
//   twinbarrel   a trap loads overdrive twice
//   plate        everyone trapped leaves a charm
//   piggy       two in one trap is worth a turn of wire
import { hitEnemy, mend } from '../combat.js';
import { depthInside } from '../../shared/arena.js';
import { hyp } from '../../shared/math.js';
import { ENEMIES } from '../enemies/registry.js';
import { nearestOnSegment } from '../geometry.js';
import { shoot } from '../shots.js';
import { DT } from '../tuning.js';
import { makeRoom } from '../strings/weapon.js';
import { createString, stringOf } from '../strings/wire.js';

/** `rare`: not on every road. `most`: how many of it the reel has room for. `not`: what it can't be worn with. */
export const FITTINGS = {
  sparepeg: { most: 2 },
  longscale: { rare: true },
  silk: { not: 'bumper' },
  bumper: { not: 'silk' },
  shortfuse: {},
  catgut: {},
  stitch: { rare: true },
  plectrum: {},
  spur: {},
  nutcracker: {},
  lodestone: {},
  snail: {},
  pigeon: {},
  anchor: {},
  clapper: { rare: true },
  twinbarrel: {},
  plate: { rare: true },
  piggy: { rare: true },
};
const RARE = 0.4; // how often a rare one is laid out, against the others

/** Three to choose from, no two alike, and none that you have no room for. */
export function threeOf(W, chance) {
  const bag = Object.keys(FITTINGS).filter(k => {
    const { most = 1, not } = FITTINGS[k];
    return (W.fittings[k] || 0) < most && !(not && W.fittings[not]);
  });
  const three = [];
  while (three.length < 3 && bag.length) {
    let left = chance(
      0,
      bag.reduce((n, k) => n + weight(k), 0),
    );
    let i = 0;
    while (i < bag.length - 1 && (left -= weight(bag[i])) > 0) i++;
    three.push(bag.splice(i, 1)[0]);
  }
  return three;
}
const weight = kind => (FITTINGS[kind].rare ? RARE : 1);

const BANG = { reach: 1.9, dmg: 2, kick: 9 };
const STRUM = { shots: 3, open: 0.16, speed: 25, wear: 0.2 };
const DRAG = { reach: 5.5, speed: 15, stun: 1.1 };
/** The great ones have their own ways of being moved. */
const GREAT = ['dice', 'kasa'];
const light = f => ENEMIES[f.kind].weight <= 2 && !GREAT.includes(f.kind);
const STITCH = 2; // a dash shorter than this has nothing to sew
export const PULL = { reach: 6.5, turn: 5.5 }; // units, and radians a second: a lodestone

/** After everything has moved: what the tick's own events set off. A bang may cut another wire, so the list can grow as it is read. */
export function stepFittings(W) {
  const { fittings } = W;
  if (W.mode !== 'play' || W.territory) return; // a fence is only a fence
  if (fittings.stitch) sew(W);
  let trapped = 0;
  for (let i = 0; i < W.events.length; i++) {
    const e = W.events[i];
    if (e.type === 'cut' && fittings.shortfuse) goOff(W, e);
    else if (e.type === 'chord' && e.cause === 'close') {
      if (fittings.anchor) drag(W, e);
      if (fittings.clapper) answer(W, e);
    } else if (e.type === 'die' && e.by === 'chord') trapped++;
  }
  if (trapped > 1 && fittings.piggy) mend(W);
}

/** All along it, if it had landed: one cut on its way out was never made fast to anything. */
function goOff(W, e) {
  const s = stringOf(W, e.string);
  if (!s || s.old || s.la < 1 || s.lb < 1) return;
  W.events.push({ type: 'fuse', x: e.x, z: e.z, a: s.a, b: s.b });
  W.hitstop = Math.max(W.hitstop, 0.04);
  for (const f of W.enemies) {
    if (f.ghost || f.dead) continue;
    const n = nearestOnSegment(f.x, f.z, s.a, s.b);
    if (n.d > BANG.reach + f.r) continue;
    const dir = Math.atan2(f.z - n.z, f.x - n.x);
    if (!ENEMIES[f.kind].fixed) {
      f.vx += Math.cos(dir) * BANG.kick;
      f.vz += Math.sin(dir) * BANG.kick;
    }
    hitEnemy(W, f, BANG.dmg, dir, 'fuse');
  }
  for (const q of W.shots)
    if (!q.mine && !q.held && !q.lies && nearestOnSegment(q.x, q.z, s.a, s.b).d < BANG.reach) q.dead = true;
}

/** Whoever stands about is pulled up against it, and comes away reeling. */
function drag(W, e) {
  const c = W.cells[e.cell];
  if (!c) return;
  let x = 0;
  let z = 0;
  for (const v of c.poly) {
    x += v[0] / c.poly.length;
    z += v[1] / c.poly.length;
  }
  let many = 0;
  for (const f of W.enemies) {
    if (f.ghost || f.dead || !light(f) || e.enemies.includes(f.id)) continue;
    const d = hyp(x - f.x, z - f.z) || 1;
    if (d > DRAG.reach + f.r) continue;
    const dir = Math.atan2(z - f.z, x - f.x);
    hitEnemy(W, f, 1, dir, 'dragged');
    f.vx = Math.cos(dir) * DRAG.speed;
    f.vz = Math.sin(dir) * DRAG.speed;
    f.stun = Math.max(f.stun, DRAG.stun);
    many++;
  }
  if (many) W.events.push({ type: 'dragged', x, z });
}

/** The line a dash took, made fast at both ends. It counts as one of yours. */
function sew(W) {
  const p = W.player;
  const { seam } = W;
  for (const e of W.events)
    if (e.type === 'dash') {
      seam.on = true;
      seam.x = e.x;
      seam.z = e.z;
    }
  if (!seam.on || p.mode === 'dash') return;
  seam.on = false;
  const dx = p.x - seam.x;
  const dz = p.z - seam.z;
  if (hyp(dx, dz) < STITCH) return;
  const [x, z] = [seam.x + dx / 2, seam.z + dz / 2];
  if (depthInside(x, z) < 0.3) return;
  makeRoom(W);
  const s = createString(W, x, z, Math.atan2(dz, dx) - Math.PI / 2);
  W.strings.push(s);
  W.events.push({ type: 'stitch', string: s.id, x, z, dir: Math.atan2(dz, dx) });
}

/** You have dashed through a wire of yours: lead, from where you crossed it, at whoever is nearest. */
export function strum(W, s, x, z) {
  if (s.old || W.territory) return;
  const f = nearestTo(W, x, z);
  if (!f) return;
  const at = Math.atan2(f.z - z, f.x - x);
  const volley = { hits: 0 };
  for (let i = 0; i < STRUM.shots; i++)
    shoot(W, x, z, at + (i - (STRUM.shots - 1) / 2) * STRUM.open, STRUM.speed, { mine: true, chip: true, volley });
  s.wear += STRUM.wear;
  W.events.push({ type: 'strum', string: s.id, x, z, dir: at });
}

/** Whoever can be hit, and is nearest. */
export function nearestTo(W, x, z) {
  let best = null;
  let least = Infinity;
  for (const f of W.enemies) {
    if (f.ghost || f.dead) continue;
    const d = hyp(f.x - x, f.z - z);
    if (d >= least) continue;
    least = d;
    best = f;
  }
  return best;
}

/** The bell has been struck, and every wire that has no part in the trap answers. */
function answer(W, e) {
  const { strings } = W.cells[e.cell] || {};
  if (!strings) return;
  for (const s of W.strings)
    if (s.mode === 'set' && !strings.includes(s.id)) strum(W, s, (s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2);
}

const WADE = 0.38; // what is left of a walk, in silk
const STICKY = 0.75; // past its own size, how near a wire that is
/** How fast a body gets on, where it is: 1, unless there is silk about its ankles. */
export function wading(W, f) {
  if (!W.fittings.silk || W.territory) return 1;
  for (const s of W.strings)
    if (s.mode === 'set' && !s.old && nearestOnSegment(f.x, f.z, s.a, s.b).d < f.r + STICKY) return WADE;
  return 1;
}

const KICK = { speed: 13, stun: 0.4, rest: 0.8, wear: 0.2 };
/** Something leans on a wire with a spring in it. (nx, nz): away from the wire. */
export function kick(W, f, s, nx, nz) {
  if (!W.fittings.bumper || W.territory || s.old || !light(f) || W.t < (f.kicked || 0)) return;
  f.kicked = W.t + KICK.rest;
  f.vx = nx * KICK.speed;
  f.vz = nz * KICK.speed;
  f.stun = Math.max(f.stun, KICK.stun);
  s.amp = Math.max(s.amp, 0.8);
  s.wear += KICK.wear;
  W.events.push({ type: 'bumper', string: s.id, x: f.x - nx * f.r, z: f.z - nz * f.r, dir: Math.atan2(nz, nx) });
  hitEnemy(W, f, 1, Math.atan2(nz, nx), 'bumper');
}
