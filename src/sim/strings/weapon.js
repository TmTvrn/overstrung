// Your weapon: fire a string, hold it, draw it, let it loose.
import { hitEnemy, lands } from '../combat.js';
import { ENEMIES } from '../enemies/registry.js';
import { clamp, hyp, lerp, turn } from '../../shared/math.js';
import { insidePolygon, nearestOnSegment } from '../geometry.js';
import { DT, TUNE } from '../tuning.js';
import { shoot } from '../shoot.js';
import { createString, stringEnd, dropString } from './wire.js';

/** How a throw leaves: so many abreast, so far apart, each this much further round than the next (radians). */
const RANK = { most: 4, gap: 0.62, open: 0.02 };
const SLACK = 0.3; // drawn further than this, a string no longer closes anything off
const FULL = 0.8; // and further than this, catgut has all it can take
const LEAST = 0.25; // nearer the straight line than this it is not drawn at all

/** How many of your own may stand. */
export const wiresOf = W => TUNE.most + (W.fittings.sparepeg || 0) - (W.fittings.longscale || 0);

export function fireString(W) {
  const p = W.player;
  // No cutting an empty floor before the next group has landed.
  if (W.territory) {
    if (W.secured || !W.enemies.length || W.enemies.some(f => f.ghost || f.enter > 0)) return;
  } else makeRoom(W);
  const s = createString(W, p.x, p.z, p.aim);
  W.strings.push(s);
  p.mode = 'fire';
  p.string = s.id;
  p.draw = 0;
  W.events.push({ type: 'fire', x: p.x, z: p.z, aim: p.aim, string: s.id });
}
/** You own so many. One more lets go of the oldest. */
export function makeRoom(W) {
  let oldest = null;
  let up = 0;
  for (const s of W.strings) {
    if (s.mode === 'gone' || s.old) continue;
    up++;
    if (s.mode === 'set') oldest ||= s;
  }
  if (up < wiresOf(W) || !oldest) return;
  // with a fuse in it, even one you let go of parts in the middle
  if (W.fittings.shortfuse)
    dropString(W, oldest, lerp(oldest.a[0], oldest.b[0], 0.5), lerp(oldest.a[1], oldest.b[1], 0.5));
  else dropString(W, oldest);
}

export function stepStrings(W) {
  for (const s of W.strings) {
    s.age += DT;
    s.amp *= Math.exp(-DT * 2.1);
    if (s.mode === 'gone') s.gone += DT;
    else if (s.mode === 'fly') fly(W, s);
    else if (s.mode === 'hold') {
      if (!W.pressing) releaseString(W, s);
    } else if (s.old) {
      if (s.last && (s.last -= DT) <= 0) dropString(W, s);
    } else if (s.wear >= 1 || rattledOut(s)) dropString(W, s, lerp(s.a[0], s.b[0], s.at), lerp(s.a[1], s.b[1], s.at));
  }
}

/** Buzzing, it shakes itself to bits. */
const rattledOut = s => s.buzz > 0 && (s.buzz -= DT) <= 0;

function fly(W, s) {
  const p = W.player;
  const a = s.la;
  const b = s.lb;
  const reach = (W.territory ? TUNE.fence : TUNE.wire) * DT;
  s.la = Math.min(1, a + reach / s.A);
  s.lb = Math.min(1, b + reach / s.B);
  if (s.la === 1 && a < 1) W.events.push({ type: 'bite', string: s.id, end: 'a', x: s.a[0], z: s.a[1] });
  if (s.lb === 1 && b < 1) W.events.push({ type: 'bite', string: s.id, end: 'b', x: s.b[0], z: s.b[1] });
  // a body in the way cuts it; shot does not, so stringing at the last instant is a parry
  for (const f of W.enemies) {
    if (f.ghost) continue;
    const n = nearestOnSegment(f.x, f.z, stringEnd(s, 0), stringEnd(s, 1));
    if (n.d >= f.r * 0.6) continue;
    p.stagger = 0.22;
    dropString(W, s, n.x, n.z);
    return;
  }
  if (s.la < 1 || s.lb < 1) return;
  s.amp = 0.3;
  s.mode = 'set';
  W.dirty = true;
  if (p.string !== s.id) return;
  if (W.pressing && !W.territory) s.mode = p.mode = 'hold';
  else {
    p.mode = 'free';
    p.string = 0;
  }
}

/** Your hands have the middle. Where you stand is how far it is drawn. */
export function drawString(W, s) {
  const p = W.player;
  const ex = (s.b[0] - s.a[0]) / s.L;
  const ez = (s.b[1] - s.a[1]) / s.L;
  const most = clamp(s.L * TUNE.bend, TUNE.depth[0], TUNE.depth[1]);
  let along = (p.x - s.a[0]) * ex + (p.z - s.a[1]) * ez;
  let off = (p.x - s.a[0]) * -ez + (p.z - s.a[1]) * ex;
  const lo = Math.min(1.2, s.L * 0.3);
  if (along < lo || along > s.L - lo) {
    const k = clamp(along, lo, s.L - lo) - along;
    p.x += ex * k;
    p.z += ez * k;
    along += k;
  }
  const side = off < 0 ? -1 : 1;
  if (Math.abs(off) > most) {
    const k = (most - Math.abs(off)) * side;
    p.x += -ez * k;
    p.z += ex * k;
    off = most * side;
  }
  const seat = Math.min(TUNE.seat, Math.abs(off)) * -side;
  s.bend[0] = p.x + -ez * seat;
  s.bend[1] = p.z + ex * seat;
  s.at = along / s.L;
  s.pull = clamp((Math.abs(off) - LEAST) / (most - LEAST), 0, 1);
  p.draw = s.pull;
  if (s.pull > SLACK && !s.drawn) s.drawn = W.dirty = true;
  // drawing sets how hard, aiming sets where: a bow, within a swing either side of square
  const ax = Math.cos(p.aim);
  const az = Math.sin(p.aim);
  const face = Math.abs(off) < LEAST ? Math.sign(ez * ax - ex * az) || 1 : side;
  s.square = Math.atan2(-ex * face, ez * face);
  const d = Math.atan2(Math.sin(p.aim - s.square), Math.cos(p.aim - s.square));
  const t = s.square + clamp(d, -TUNE.swing, TUNE.swing);
  s.dir[0] = Math.cos(t);
  s.dir[1] = Math.sin(t);
}

/** Let go: it snaps straight, throws back whatever it had, and stays standing. */
export function releaseString(W, s) {
  const p = W.player;
  const pull = s.pull;
  const speed = lerp(TUNE.throw[0], TUNE.throw[1], pull ** 0.8);
  const dir = steady(W, s.bend[0], s.bend[1], Math.atan2(s.dir[1], s.dir[0]), speed);
  // whatever stands inside the V gets the string across the back of it
  if (pull > 0.2) {
    const V = [s.a, s.bend, s.b];
    for (const f of W.enemies) if (!f.ghost && insidePolygon(f.x, f.z, V)) hitEnemy(W, f, 1, dir, 'whip');
  }
  const snaps = W.fittings.catgut && pull > FULL && s.loads > 0;
  const count = throwLoad(W, s, dir, speed, snaps);
  W.events.push({ type: 'loose', string: s.id, x: s.bend[0], z: s.bend[1], power: pull, count, dir });
  s.mode = 'set';
  s.amp = Math.max(0.15, pull);
  s.bend[0] = lerp(s.a[0], s.b[0], s.at);
  s.bend[1] = lerp(s.a[1], s.b[1], s.at);
  s.pull = 0;
  s.loads = 0;
  if (p.mode === 'hold') p.mode = 'free';
  p.string = 0;
  p.draw = 0;
  if (s.drawn) W.dirty = true; // straight again, it closes off whatever is beside it
  s.drawn = false;
  if (count && pull > 0.5) lands(W, 0.03 + 0.01 * Math.min(count, 5));
  if (snaps) dropString(W, s, s.bend[0], s.bend[1]);
}
/** A throw that would only just miss is turned until it only just hits. One that would hit, or miss by more, is left alone. */
function steady(W, x, z, dir, speed) {
  let least = W.rules.assist;
  let nudge = 0;
  for (const f of W.enemies) {
    if (f.ghost || ENEMIES[f.kind].shut?.(f)) continue;
    const d = hyp(f.x - x, f.z - z) || 1;
    const t = d / speed;
    const off = turn(dir, Math.atan2(f.z + f.vz * t - z, f.x + f.vx * t - x));
    const miss = Math.abs(off) - Math.asin(Math.min(1, (f.r * 0.8) / d));
    if (miss <= 0) return dir;
    if (miss >= least) continue;
    least = miss;
    nudge = off > 0 ? miss : -miss;
  }
  return dir + nudge;
}
/** Everything in the crook leaves together, a rank at a time, abreast and opening a little. Returns how many. */
function throwLoad(W, s, dir, speed, through) {
  let count = 0;
  for (const q of W.shots) if (q.held === s.id) count++;
  // A trap pays for one whole volley. An empty snap keeps it in reserve.
  const charged = count > 0 && W.overdrive;
  if (charged) {
    W.overdrive = W.spare;
    W.spare = false;
    W.events.push({ type: 'overdrive', string: s.id, x: s.bend[0], z: s.bend[1], dir });
  }
  const volley = { hits: 0, x: s.bend[0], z: s.bend[1] };
  let i = 0;
  for (const q of W.shots) {
    if (q.held !== s.id) continue;
    const rank = Math.floor(i / RANK.most);
    const wide = Math.min(RANK.most, count - rank * RANK.most);
    const place = (i % RANK.most) - (wide - 1) / 2;
    const a = dir + place * RANK.open;
    const v = speed * (q.heavy ? 0.8 : 1);
    const back = 0.4 - rank * RANK.gap;
    q.held = 0;
    if (charged || through) q.charged = true;
    if (s.buzz > 0) q.fierce = true;
    q.mine = true;
    q.vx = Math.cos(a) * v;
    q.vz = Math.sin(a) * v;
    q.age = 0;
    q.bounced = 0;
    q.banked = false;
    q.volley = volley;
    q.x = s.bend[0] + Math.cos(dir) * back - Math.sin(dir) * place * RANK.gap;
    q.z = s.bend[1] + Math.sin(dir) * back + Math.cos(dir) * place * RANK.gap;
    i++;
  }
  if (count && W.fittings.nutcracker) crack(W, volley);
  return count;
}

const CRACK = 0.2; // radians the outer pieces go off at
/** Each into three, and each piece weighs next to nothing. What is too big to crack, or does something of its own, is let by. */
function crack(W, volley) {
  const many = W.shots.length;
  for (let i = 0; i < many; i++) {
    const q = W.shots[i];
    if (q.volley !== volley || q.heavy || (q.ammo && q.ammo !== 'gear' && q.ammo !== 'bolt')) continue;
    q.chip = true;
    const speed = hyp(q.vx, q.vz);
    const at = Math.atan2(q.vz, q.vx);
    for (const side of [-1, 1])
      shoot(W, q.x, q.z, at + side * CRACK, speed, {
        mine: true,
        chip: true,
        ammo: q.ammo,
        charged: q.charged,
        fierce: q.fierce,
        volley,
      });
  }
}
