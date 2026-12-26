// The bot with nothing in its hands: keep room, keep off the wall, and decide when to string.
import { EDGES, wayTo } from '../../shared/arena.js';
import { clamp, hyp, lerp, turn } from '../../shared/math.js';
import { nearestOnSegment, createSpot } from '../../sim/geometry.js';
import { DT, TUNE } from '../../sim/tuning.js';
import { nearestOnString, stringOf } from '../../sim/strings/wire.js';
import { value } from './perception.js';
import { soundRun } from '../../shared/shelter.js';
import { clear, findBox, shuts } from './planning.js';

/** Writes what it wants into G (gx, gz, look, fire, dash). */
export function decideRoaming(E, M, G) {
  M.held = 0;
  M.plan = null;
  feet(E, M, G);
  G.look = regard(E, G.look);
  const wire = wireToHand(E);
  if (wire && wire.d < 3.5 && M.can('catch')) push(G, wire.x - E.p.x, wire.z - E.p.z, 3.5);
  const reach = wire && wire.d < TUNE.grab - 0.1;
  const steady = reach || M.box || Math.abs(turn(M.aim, G.look)) < 0.3;
  const ready = !M.fire && M.rest <= 0 && E.p.stagger <= 0 && steady;
  let fire = ready && M.can('catch') && toCatch(E, M, wire, reach);
  if (ready && !fire && M.thinkT <= 0 && M.can('attack')) fire = toAttack(E, M);
  fire = boxing(E, M, G, fire);
  // Nothing on the floor and a moth overhead: put a wire out for it, or it comes for you.
  if (ready && !fire && !E.enemies.length && E.moth && !E.W.strings.some(s => s.mode === 'set' && !s.old)) {
    fire = true;
    M.plan = 'corner';
  }
  dodge(E, M, G, fire);
  if (fire && M.rnd() < M.lapse) {
    fire = false;
    M.rest = 0.45;
  } // thumbs
  G.fire = fire;
  if (fire) M.why = M.plan || 'catch';
}

function push(G, x, z, k) {
  const L = hyp(x, z) || 1;
  G.gx += (x / L) * k;
  G.gz += (z / L) * k;
}
const byDistance = p => (a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z);

function feet(E, M, G) {
  const { p, enemies, boss, mark, hot, roller, swoop, mum } = E;
  const f = mark || enemies.slice().sort(byDistance(p))[0];
  if (f) {
    const d = hyp(f.x - p.x, f.z - p.z);
    const a = Math.atan2(f.z - p.z, f.x - p.x);
    const home = boss ? 2.4 : 0.6; // room behind you is what a draw is made of
    const way = wayTo(p.x, p.z, f.x, f.z);
    push(G, Math.cos(way), Math.sin(way), clamp((d - (f.kind === 'metronome' ? 8 : 7)) * 0.35, -1, 1));
    push(G, -Math.sin(a) * M.orbit, Math.cos(a) * M.orbit, 0.75);
    push(G, -p.x, home - p.z, clamp(hyp(p.x * 0.6, p.z - home) * 0.3, 0, 1.2));
  } else push(G, -p.x, 2 - p.z, clamp(hyp(p.x, p.z - 2) * 0.2, 0, 0.7));
  for (const o of enemies) {
    const d = hyp(o.x - p.x, o.z - p.z);
    const room = o.kind === 'scissors' ? 5 : o.kind === 'metronome' ? 4.5 : 3.4;
    if (d < room) push(G, p.x - o.x, p.z - o.z, (room - d) * 1.1);
  }
  for (const { ax, az, nx, nz, ex, ez, length } of EDGES) {
    const d = (p.x - ax) * nx + (p.z - az) * nz;
    const t = ((p.x - ax) * ex + (p.z - az) * ez) / length ** 2;
    if (d > 0 && d < 4 && t > 0 && t < 1) push(G, nx, nz, (4 - d) * 0.6);
  }
  if ((Math.abs(p.x) > 8 || Math.abs(p.z) > 5) && M.rnd() < 0.02) M.orbit *= -1;
  if (!M.tap || boss)
    for (const h of hot) if (h.t < 0.9 && h.t > 0.02) push(G, -h.mx || -h.q.vz, -h.mz || h.q.vx, (0.9 - h.t) * 1.6);
  if (swoop) {
    // Off its line, to the side I am on already, or the side with the more floor.
    const nx = -Math.sin(swoop.face),
      nz = Math.cos(swoop.face),
      off = (p.x - swoop.x) * nx + (p.z - swoop.z) * nz;
    push(G, nx, nz, (off * 3 - p.x * nx - p.z * nz > 0 ? 1 : -1) * 4);
  }
  if (mum) push(G, p.x - mum.x, p.z - mum.z, 6);
  // It is going to fall on me: sideways, whichever side I am on already.
  if (boss && ((boss.mode === 'lean' && boss.modeT > M.react) || boss.mode === 'topple')) {
    const off = -(p.x - boss.x) * Math.sin(boss.face) + (p.z - boss.z) * Math.cos(boss.face);
    push(G, -Math.sin(boss.face), Math.cos(boss.face), (off > 0 ? 1 : -1) * 7);
  }
  for (const c of E.W.charms) if (!hot.length) push(G, c.x - p.x, c.z - p.z, 2.6);
  if (E.W.road?.parts.length) shop(E, M, G);
  E.ways?.feet?.(E, M, G, push);
  if (roller && roller.t < 0.9) push(G, -roller.mx || -roller.q.vz, -roller.mz || roller.q.vx, 2.4);
}

/** Three to choose from, and it has no idea what they are for. */
function shop({ W, p }, M, G) {
  const { parts } = W.road;
  if (!parts.some(c => c.id === M.fancy)) M.fancy = parts[Math.floor(M.rnd(0, parts.length))].id;
  const c = parts.find(o => o.id === M.fancy);
  G.gx = G.gz = 0;
  const way = c.ready ? wayTo(p.x, p.z, c.x, c.z) : Math.atan2(-c.z, -c.x || 1);
  push(G, Math.cos(way), Math.sin(way), 6);
  // round any of the others that are in the way
  for (const o of parts) {
    const d = hyp(p.x - o.x, p.z - o.z);
    if (o !== c && o.ready && d < 2.4) push(G, p.x - o.x, p.z - o.z, (2.4 - d) * 6);
  }
}

/** Face whatever is most urgent. */
function regard({ p, hot, charge, roller, spitter, boss, arm, mum }, otherwise) {
  const toward = o => Math.atan2(o.z - p.z, o.x - p.x);
  if (hot[0]) return Math.atan2(-hot[0].q.vz, -hot[0].q.vx);
  if (charge) return toward(charge);
  if (roller) return toward(roller.q);
  if (spitter) return toward(spitter);
  if (mum) return toward(mum);
  return boss && arm < 1.6 ? toward(boss) : otherwise;
}

/** A string already standing in the way is quicker to take hold of than to lay. */
function wireToHand({ W, p, hot, charge, spitter }) {
  const from = hot[0]?.q || charge || spitter;
  let best = null;
  if (from)
    for (const s of W.strings) {
      if (s.mode !== 'set') continue;
      const n = nearestOnString(p.x, p.z, s, createSpot());
      if (n.t <= 0.1 || n.t >= 0.9 || nearestOnSegment(from.x, from.z, s.a, s.b).side === n.side) continue;
      if (!best || n.d < best.d) best = n;
    }
  return best;
}

/** Is it time? Late for a parry, early for the lot. */
function toCatch({ W, p, hot, charge, roller, spitter, boss, arm, mum }, M, wire, reach) {
  const { rnd } = M;
  const h = hot[0];
  if (h || spitter) {
    if (W.t > M.volT) {
      M.tap = rnd() < (boss ? 0.4 : lerp(0.25, 0.6, M.skill)) && boss?.mode !== 'open';
      M.lead = M.tap ? rnd(0.08, 0.2) : rnd(0.32, 0.55);
    }
    M.volT = W.t + 0.4;
  }
  if (wire && wire.d < 3.5) M.tap = false;
  const wall = wire && !reach; // it will do the work without me
  const open = clear(W, p.x, p.z, M.aim);
  if (mum && (reach || (open && inDraught(W, p, mum)))) return true; // something to hold on to
  if (h && ((reach && !M.tap) || (h.t < M.lead && !wall && open))) {
    if (M.tap) M.plan = 'tap';
    return true;
  }
  if (charge && (reach || (!wall && open)) && (charge.mode !== 'wind' || charge.modeT > 0.36)) return true;
  if (roller && roller.t > 0.32 && roller.t < 0.75 && (reach || open)) {
    const at = Math.atan2(roller.q.z - p.z, roller.q.x - p.x);
    if (Math.abs(turn(M.aim, at)) < 0.5) return true;
  }
  if (boss && arm < 1.05 && arm > 0.3 && open) return true; // be holding when the arm comes round
  if (boss?.mode === 'open' && boss.modeT > 0.3 && open) return true;
  if (spitter && reach) return true;
  return !!spitter && !wall && !M.tap && !M.box && spitter.modeT > 0.45 && open && rnd() < 0.12;
}

/** Is there nothing between her and me? */
function inDraught(W, p, mum) {
  const dx = p.x - mum.x,
    dz = p.z - mum.z,
    d = hyp(dx, dz) || 1;
  return soundRun(W.strings, mum.x, mum.z, dx / d, dz / d, d) >= d;
}

/** Nothing to answer: string up and go through somebody. */
function toAttack({ W, p, mark, hot, spitter, charge }, M) {
  const { rnd } = M;
  M.thinkT = rnd(0.35, 0.9);
  if (M.box || !M.can('arrow') || !mark) return false;
  const helpless = ['spit', 'reel', 'stuck', 'open'].includes(mark.mode) || mark.stun > 0.3;
  if (!helpless && rnd() >= 0.25) return false;
  if (
    (value(mark) <= 2 && M.can('corner')) ||
    hot.length ||
    spitter ||
    charge ||
    hyp(mark.x - p.x, mark.z - p.z) >= 9.5
  )
    return false;
  if (!clear(W, p.x, p.z, M.aim) || rnd() >= 0.7) return false;
  M.plan = 'arrow';
  return true;
}

/** Boxing in: pick the place, go there, square up, cut. */
function boxing(E, M, G, fire) {
  const { W, p, enemies, hot, charge } = E;
  const { rnd, can } = M;
  if (can('corner') && (M.boxT -= DT) < 0) {
    M.boxT = 0.18;
    if ((M.moodT -= DT) < 0) {
      M.moodT = rnd(2, 5);
      M.mood = rnd() < 0.3;
    }
    // hurt things first
    const ripe =
      M.mood ||
      W.strings.some(s => s.old && !s.last) ||
      !can('catch') ||
      enemies.some(
        f =>
          E.ways?.ripe?.(f) ||
          f.kind === 'bell' ||
          f.kind === 'mother' ||
          f.kind === 'cushion' ||
          f.kind === 'key' ||
          f.flat ||
          (f.kind !== 'metronome' && (f.hp < f.maxHp || f.stun > 0)),
      );
    M.box = ripe && !charge && !(hot[0]?.t < 0.7) ? findBox(W, M.aim) : null;
  }
  if (M.box && !fire && !(M.tap && hot.length)) {
    const b = M.box;
    if (hyp(b.x - p.x, b.z - p.z) > 0.25) {
      const way = wayTo(p.x, p.z, b.x, b.z);
      push(G, Math.cos(way), Math.sin(way), 5);
    }
    G.look = b.aim;
    const free = !W.strings.some(s => s.mode === 'set' && nearestOnString(p.x, p.z, s).d < TUNE.grab);
    if (!M.fire && M.rest <= 0 && p.stagger <= 0 && free && shuts(W, p.x, p.z, M.aim) && clear(W, p.x, p.z, M.aim)) {
      fire = true;
      M.plan = 'corner';
      M.box = null;
      M.rest = 0.3;
    }
  }
  // something still shut in: strike a string beside it on the way past
  if (!can('corner') || p.cool > 0 || fire || hot.length) return fire;
  const cage = W.cells.find(c => c.tuned && c.rest <= 0 && c.enemies.length);
  for (const id of cage?.strings || []) {
    const s = stringOf(W, id);
    if (!s || s.mode !== 'set') continue;
    const n = nearestOnString(p.x, p.z, s);
    if (n.d >= 3 || n.d <= 0.2 || n.t <= 0.05 || n.t >= 0.95 || rnd() >= 0.06) continue;
    dash(M, G, n.x - p.x, n.z - p.z);
    break;
  }
  return fire;
}

function dash(M, G, x = G.gx, z = G.gz) {
  G.dash = M.snap = true;
  G.gx = x;
  G.gz = z;
}
/** Feet, when hands are no answer. */
function dodge({ W, p, boss, arm, hot, roller, blade, mum }, M, G, fire) {
  const { rnd } = M;
  if (p.cool <= 0 && M.can('move')) {
    const close = (hot[0] && !M.tap && hot[0].miss < 0.7 && hot[0].t < 0.2) || (roller && roller.t < 0.22);
    if (arm < 0.13 && (boss.beat * 7) % 10 >= M.lapse * 9) {
      const a = Math.atan2(p.z - boss.z, p.x - boss.x);
      const k = -Math.sign(boss.armV || 1);
      dash(M, G, -Math.sin(a) * k, Math.cos(a) * k);
    } else if (!fire && close && rnd() < lerp(0.08, 0.4, M.skill)) {
      const { vx, vz } = (hot[0] || roller).q;
      const side = Math.sign(-vz * G.gx + vx * G.gz) || 1;
      dash(M, G, -vz * side, vx * side);
    } else if (!fire && mum?.mode === 'breathe' && hyp(mum.x - p.x, mum.z - p.z) < 6 && inDraught(W, p, mum))
      dash(M, G, p.x - mum.x, p.z - mum.z);
  }
  if (blade && blade.mode === 'open' && hyp(blade.x - p.x, blade.z - p.z) < 3.6) {
    push(G, p.x - blade.x, p.z - blade.z, 4);
    if (blade.modeT > 0.75 && p.cool <= 0 && rnd() < 0.3) dash(M, G);
  }
}
