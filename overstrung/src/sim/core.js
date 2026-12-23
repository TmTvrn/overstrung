// The heart of it: you, your strings, the shot they catch, and the spaces they close.
// Pure rules. No drawing, no sound, no clock but its own. See CONTRACT.md for the shape of W.
import { ARENA } from './arena.js';
import { stepFoes, KINDS } from './foes.js';
import { stepWaves } from './waves.js';

export const DT = 1 / 60;
export const TUNE = {
  speed: 7.8,
  accel: 60,
  r: 0.72,
  hp: 5,
  mercy: 1.5,
  wire: 46, // how fast each end flies
  most: 3, // strings you may have standing
  grab: 1.15, // reach for taking hold of a standing string
  depth: [1.4, 5.2], // least and most you can draw one back; longer strings bend deeper
  bend: 0.36, // ...as a share of its length
  swing: 0.7, // how far off square you can aim it, radians
  throw: [11, 36], // speed of what you let go, from a twitch to a full draw
  seat: 0.85, // the crook rides this far in front of your hands
  hold: 12, // most it can carry
  bat: 1.2, // a standing string returns shot this much faster
  wear: 0.34, // how much each return tires it
  dash: 0.17,
  dashSpeed: 25,
  dashCool: 0.75,
  tuned: 55, // a space this small rings (the floor is about 320)
  again: 0.6, // least time between two rings of one space, so each one counts
};

// ── Small geometry ──────────────────────────────────────────────────────────
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t,
  hyp = Math.hypot;
/** How far from (x,z) along the unit direction (dx,dz) to the rim. */
export function toRim(x, z, dx, dz) {
  let best = 1e9;
  for (let i = 0; i < ARENA.length; i++) {
    const [ax, az] = ARENA[i],
      [bx, bz] = ARENA[(i + 1) % ARENA.length],
      ex = bx - ax,
      ez = bz - az,
      den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((ax - x) * ez - (az - z) * ex) / den,
      u = ((ax - x) * dz - (az - z) * dx) / den;
    if (t > 1e-6 && u >= -1e-6 && u <= 1 + 1e-6 && t < best) best = t;
  }
  return best;
}
/** Push a round body back inside the rim. Returns the inward normal if it was touching. */
export function keepIn(b, r = b.r) {
  let hit = null;
  for (let i = 0; i < ARENA.length; i++) {
    const [ax, az] = ARENA[i],
      [bx, bz] = ARENA[(i + 1) % ARENA.length],
      L = hyp(bx - ax, bz - az);
    let nx = -(bz - az) / L,
      nz = (bx - ax) / L;
    if (nx * -ax + nz * -az < 0) {
      nx = -nx;
      nz = -nz;
    }
    const d = (b.x - ax) * nx + (b.z - az) * nz;
    if (d < r) {
      b.x += nx * (r - d);
      b.z += nz * (r - d);
      hit = [nx, nz];
    }
  }
  return hit;
}
/** Nearest point on segment a-b: [distance, t, x, z, side]. */
export function near(x, z, a, b) {
  const ex = b[0] - a[0],
    ez = b[1] - a[1],
    L2 = ex * ex + ez * ez || 1e-9,
    t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / L2, 0, 1),
    px = a[0] + ex * t,
    pz = a[1] + ez * t;
  return [hyp(x - px, z - pz), t, px, pz, Math.sign(ex * (z - a[1]) - ez * (x - a[0])) || 1];
}
export const area = P =>
  Math.abs(
    P.reduce((s, [x, z], i) => {
      const [u, v] = P[(i + 1) % P.length];
      return s + x * v - u * z;
    }, 0),
  ) / 2;
export const inside = (x, z, P) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if (P[i][1] > z !== P[j][1] > z && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0])
      c = !c;
  return c;
};

// ── World ───────────────────────────────────────────────────────────────────
export function createWorld({ seed = 1, wave = 0 } = {}) {
  let s = seed | 0;
  const W = {
    t: 0,
    tick: 0,
    mode: 'play',
    wave,
    hitstop: 0,
    id: 1,
    rand(a = 0, b = 1) {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return a + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (b - a);
    },
    player: {
      x: 0,
      z: 3,
      vx: 0,
      vz: 0,
      aim: -Math.PI / 2,
      r: TUNE.r,
      hp: TUNE.hp,
      maxHp: TUNE.hp,
      safe: 1,
      mode: 'free',
      string: 0,
      draw: 0,
      dash: 0,
      cool: 0,
      dx: 0,
      dz: 0,
      arrow: false,
      stagger: 0,
      stride: 0,
    },
    strings: [],
    shots: [],
    foes: [],
    cells: [],
    events: [],
    held: false,
    pressing: false,
    dirty: false,
  };
  W.emit = (type, o = {}) => W.events.push({ type, ...o });
  W.cells = cut(W);
  return W;
}
export const stringOf = (W, id) => W.strings.find(s => s.id === id);
const live = s => s.mode === 'set' || s.mode === 'hold';
/** The straight runs of wire a string is made of right now. */
const legs = s =>
  s.mode === 'hold'
    ? [
        [s.a, s.bend],
        [s.bend, s.b],
      ]
    : s.mode === 'fly'
      ? [laid(s)]
      : [[s.a, s.b]];
const laid = s => [
  [lerp(s.o[0], s.a[0], s.la), lerp(s.o[1], s.a[1], s.la)],
  [lerp(s.o[0], s.b[0], s.lb), lerp(s.o[1], s.b[1], s.lb)],
];

/** input: { mx, mz: -1..1, aim: radians, fire: held, dash: pressed this tick } */
export function step(W, input) {
  W.events.length = 0;
  if (W.hitstop > 0) {
    W.hitstop -= DT;
    W.queued = W.queued || input.dash;
    return W;
  }
  if (W.queued) {
    input = { ...input, dash: true };
    W.queued = false;
  }
  W.t += DT;
  W.tick++;
  W.pressing = input.fire;
  if (W.mode === 'play') movePlayer(W, input);
  else {
    W.player.vx *= 0.9;
    W.player.vz *= 0.9;
  }
  moveStrings(W);
  stepWaves(W, DT);
  stepFoes(W, DT);
  keepIn(W.player); // a big body may have shoved you
  moveShots(W);
  ringCells(W);
  W.foes = W.foes.filter(f => !f.dead);
  W.shots = W.shots.filter(s => !s.dead);
  W.strings = W.strings.filter(s => s.mode !== 'gone' || s.gone < 1.2);
  W.held = input.fire;
  return W;
}

// ── You ─────────────────────────────────────────────────────────────────────
function movePlayer(W, I) {
  const p = W.player,
    press = I.fire && !W.held;
  p.safe = Math.max(0, p.safe - DT);
  p.cool = Math.max(0, p.cool - DT);
  p.stagger = Math.max(0, p.stagger - DT);
  let mx = I.mx,
    mz = I.mz;
  const m = hyp(mx, mz);
  if (m > 1) {
    mx /= m;
    mz /= m;
  }
  if (p.mode !== 'fire' && p.mode !== 'dash') p.aim = I.aim;
  let S = p.string && stringOf(W, p.string);
  if (p.mode === 'hold' && (!S || S.mode !== 'hold')) {
    p.mode = 'free';
    p.string = 0;
    p.draw = 0;
  }

  if (I.dash && p.cool <= 0 && p.mode !== 'fire' && p.stagger <= 0) {
    let dx = mx,
      dz = mz,
      arrow = false,
      speed = TUNE.dashSpeed;
    if (p.mode === 'hold') {
      const pull = S.pull;
      if (pull > 0.25) {
        [dx, dz] = S.dir;
        arrow = true;
        speed = lerp(24, 42, pull);
      }
      loose(W, S);
    } else if (hyp(dx, dz) < 0.1) {
      dx = Math.cos(p.aim);
      dz = Math.sin(p.aim);
    }
    const L = hyp(dx, dz) || 1;
    Object.assign(p, {
      mode: 'dash',
      string: 0,
      draw: 0,
      dash: arrow ? 0.26 : TUNE.dash,
      cool: TUNE.dashCool,
      dx: dx / L,
      dz: dz / L,
      arrow,
      dashSpeed: speed,
      struck: [],
    });
    W.emit('dash', { x: p.x, z: p.z, dir: Math.atan2(dz, dx), arrow });
  } else if (press && p.mode === 'free' && p.stagger <= 0) {
    const reach = W.strings
      .filter(s => s.mode === 'set')
      .map(s => [near(p.x, p.z, s.a, s.b)[0], s])
      .filter(q => q[0] < TUNE.grab)
      .sort((a, b) => a[0] - b[0])[0];
    if (reach) {
      const s = reach[1];
      s.mode = 'hold';
      p.mode = 'hold';
      p.string = s.id;
      W.emit('pluck', { string: s.id, x: p.x, z: p.z, amp: 0.12 });
    } else fireString(W);
  }

  S = p.string && stringOf(W, p.string); // it may have just changed hands
  let speed = TUNE.speed,
    tx,
    tz;
  if (p.mode === 'dash') {
    p.dash -= DT;
    tx = p.vx = p.dx * p.dashSpeed;
    tz = p.vz = p.dz * p.dashSpeed;
    p.safe = Math.max(p.safe, 0.12);
    if (p.arrow)
      for (const f of W.foes)
        if (!f.ghost && !p.struck.includes(f.id) && hyp(f.x - p.x, f.z - p.z) < f.r + 0.9) {
          p.struck.push(f.id);
          hitFoe(W, f, 3, Math.atan2(p.dz, p.dx), 'arrow');
        }
    if (p.dash <= 0) {
      p.mode = 'free';
      p.vx *= 0.3;
      p.vz *= 0.3;
    }
  } else {
    if (p.mode === 'fire' || p.stagger > 0) speed = 0;
    if (p.mode === 'hold') speed *= lerp(0.86, 0.34, S.pull ** 1.6);
    tx = mx * speed;
    tz = mz * speed;
    const a = Math.min(1, (TUNE.accel * DT) / TUNE.speed);
    p.vx += (tx - p.vx) * a * 1.6;
    p.vz += (tz - p.vz) * a * 1.6;
  }
  const ox = p.x,
    oz = p.z;
  p.x += p.vx * DT;
  p.z += p.vz * DT;
  keepIn(p);
  if (p.mode === 'hold') draw(W, S);
  // walking or dashing through a standing string sounds it
  for (const s of W.strings)
    if (s.mode === 'set' && s.id !== p.string) {
      const was = near(ox, oz, s.a, s.b)[4],
        now = near(p.x, p.z, s.a, s.b);
      if (was !== now[4]) {
        const hard = p.mode === 'dash';
        s.amp = Math.max(s.amp, hard ? 0.6 : 0.16);
        s.at = now[1];
        W.emit('pluck', { string: s.id, x: now[2], z: now[3], amp: hard ? 0.6 : 0.16 });
        if (hard) sound(W, s, 1);
      }
    }
  const v = hyp(p.vx, p.vz);
  if (p.mode !== 'dash' && v > 1) {
    p.stride += v * DT;
    if (p.stride > 1.1) {
      p.stride = 0;
      W.emit('step', { x: p.x, z: p.z });
    }
  }
}

function fireString(W) {
  const p = W.player,
    ux = -Math.sin(p.aim),
    uz = Math.cos(p.aim),
    A = toRim(p.x, p.z, -ux, -uz),
    B = toRim(p.x, p.z, ux, uz),
    L = A + B;
  const standing = W.strings.filter(s => s.mode === 'set');
  if (standing.length >= TUNE.most) letGo(W, standing[0]);
  const s = {
    id: W.id++,
    a: [p.x - ux * A, p.z - uz * A],
    b: [p.x + ux * B, p.z + uz * B],
    o: [p.x, p.z],
    mode: 'fly',
    la: 0,
    lb: 0,
    A,
    B,
    L,
    bend: [p.x, p.z],
    at: A / L,
    pull: 0,
    dir: [Math.cos(p.aim), Math.sin(p.aim)],
    amp: 0,
    note: pitch(L),
    loads: 0,
    wear: 0,
    age: 0,
    gone: 0,
    cut: null,
  };
  W.strings.push(s);
  p.mode = 'fire';
  p.string = s.id;
  p.draw = 0;
  W.emit('fire', { x: p.x, z: p.z, aim: p.aim, string: s.id });
}
/** Half the length, an octave up, always in D minor pentatonic: nothing you do is a wrong note. */
function pitch(L) {
  const want = 38 + 12 * Math.log2(24 / clamp(L, 2, 24));
  let best = 38;
  for (let o = 0; o < 5; o++)
    for (const n of [0, 3, 5, 7, 10]) {
      const m = 38 + o * 12 + n;
      if (Math.abs(m - want) < Math.abs(best - want)) best = m;
    }
  return best;
}
export function letGo(W, s, at = null) {
  if (s.mode === 'gone') return;
  s.mode = 'gone';
  s.gone = 0;
  s.cut = at;
  for (const q of W.shots)
    if (q.held === s.id) {
      q.held = 0;
      q.vx = q.vz = 0;
      q.dead = true;
    }
  if (W.player.string === s.id) {
    W.player.string = 0;
    W.player.draw = 0;
    if (W.player.mode !== 'dash') W.player.mode = 'free';
  }
  W.emit(at ? 'cut' : 'gone', { string: s.id, ...(at ? { x: at[0], z: at[1] } : {}) });
  W.dirty = true;
}

// ── Strings ─────────────────────────────────────────────────────────────────
function moveStrings(W) {
  const p = W.player;
  for (const s of W.strings) {
    s.age += DT;
    s.amp *= Math.exp(-DT * 2.1);
    if (s.mode === 'gone') {
      s.gone += DT;
      continue;
    }
    if (s.mode === 'fly') {
      const was = [s.la, s.lb];
      s.la = Math.min(1, s.la + (TUNE.wire * DT) / s.A);
      s.lb = Math.min(1, s.lb + (TUNE.wire * DT) / s.B);
      if (s.la === 1 && was[0] < 1) W.emit('bite', { string: s.id, end: 'a', x: s.a[0], z: s.a[1] });
      if (s.lb === 1 && was[1] < 1) W.emit('bite', { string: s.id, end: 'b', x: s.b[0], z: s.b[1] });
      const [A, B] = laid(s);
      // a body in the way cuts it; shot does not, so stringing at the last instant is a parry
      const by = W.foes.find(f => !f.ghost && near(f.x, f.z, A, B)[0] < f.r * 0.6);
      if (by) {
        const n = near(by.x, by.z, A, B);
        p.stagger = 0.22;
        letGo(W, s, [n[2], n[3]]);
        continue;
      }
      if (s.la === 1 && s.lb === 1) {
        s.amp = 0.3;
        W.dirty = true;
        if (W.pressing && p.string === s.id) {
          s.mode = 'hold';
          p.mode = 'hold';
        } else {
          s.mode = 'set';
          if (p.string === s.id) {
            p.mode = 'free';
            p.string = 0;
          }
        }
      }
    } else if (s.mode === 'hold') {
      if (!W.pressing) loose(W, s);
    } else if (s.wear >= 1) letGo(W, s, [lerp(s.a[0], s.b[0], s.at), lerp(s.a[1], s.b[1], s.at)]);
  }
}
/** Your hands have the middle. Where you stand is how far it is drawn. */
function draw(W, s) {
  const p = W.player,
    ex = (s.b[0] - s.a[0]) / s.L,
    ez = (s.b[1] - s.a[1]) / s.L,
    most = clamp(s.L * TUNE.bend, ...TUNE.depth);
  let along = (p.x - s.a[0]) * ex + (p.z - s.a[1]) * ez,
    off = (p.x - s.a[0]) * -ez + (p.z - s.a[1]) * ex;
  const lo = Math.min(1.2, s.L * 0.3);
  if (along < lo || along > s.L - lo) {
    const k = clamp(along, lo, s.L - lo) - along;
    p.x += ex * k;
    p.z += ez * k;
    along += k;
  }
  const side = Math.sign(off) || 1;
  if (Math.abs(off) > most) {
    const k = (most - Math.abs(off)) * side;
    p.x += -ez * k;
    p.z += ex * k;
    off = most * side;
  }
  const seat = Math.min(TUNE.seat, Math.abs(off)) * -side;
  s.bend = [p.x + -ez * seat, p.z + ex * seat];
  s.at = along / s.L;
  s.pull = clamp((Math.abs(off) - 0.25) / (most - 0.25), 0, 1);
  p.draw = s.pull;
  // drawing sets how hard, aiming sets where: a bow, within a swing either side of square
  const ax = Math.cos(p.aim),
    az = Math.sin(p.aim),
    face = Math.abs(off) < 0.25 ? Math.sign(ez * ax - ex * az) || 1 : side;
  s.square = Math.atan2(-ex * face, ez * face);
  const d = Math.atan2(Math.sin(p.aim - s.square), Math.cos(p.aim - s.square)),
    t = s.square + clamp(d, -TUNE.swing, TUNE.swing);
  s.dir = [Math.cos(t), Math.sin(t)];
}
function loose(W, s) {
  const p = W.player,
    [dx, dz] = s.dir,
    pull = s.pull,
    mine = W.shots.filter(q => q.held === s.id),
    speed = lerp(...TUNE.throw, pull ** 0.8);
  // whatever stands inside the V gets the string across the back of it
  if (pull > 0.2)
    for (const f of W.foes)
      if (!f.ghost && inside(f.x, f.z, [s.a, s.bend, s.b])) hitFoe(W, f, 1, Math.atan2(dz, dx), 'whip');
  mine.forEach((q, i) => {
    const a = Math.atan2(dz, dx) + (i - (mine.length - 1) / 2) * 0.07,
      v = speed * (1 - (i % 3) * 0.04) * (q.heavy ? 0.8 : 1);
    Object.assign(q, {
      held: 0,
      mine: true,
      vx: Math.cos(a) * v,
      vz: Math.sin(a) * v,
      age: 0,
      bounced: 0,
      x: s.bend[0] + dx * 0.4,
      z: s.bend[1] + dz * 0.4,
    });
  });
  W.emit('loose', {
    string: s.id,
    x: s.bend[0],
    z: s.bend[1],
    power: pull,
    count: mine.length,
    dir: Math.atan2(dz, dx),
  });
  s.mode = 'set';
  s.amp = Math.max(0.15, pull);
  s.bend = [lerp(s.a[0], s.b[0], s.at), lerp(s.a[1], s.b[1], s.at)];
  s.pull = 0;
  s.loads = 0;
  if (p.mode === 'hold') p.mode = 'free';
  p.string = 0;
  p.draw = 0;
  if (pull > 0.15) {
    sound(W, s, pull > 0.6 ? 2 : 1);
    if (mine.length && pull > 0.5) W.hitstop = Math.max(W.hitstop, 0.035);
  }
}

// ── Shot ────────────────────────────────────────────────────────────────────
export function shoot(W, x, z, dir, speed, o = {}) {
  const q = {
    id: W.id++,
    x,
    z,
    vx: Math.cos(dir) * speed,
    vz: Math.sin(dir) * speed,
    r: 0.27,
    mine: false,
    held: 0,
    heavy: false,
    age: 0,
    bounced: 0,
    ...o,
  };
  W.shots.push(q);
  return q;
}
function moveShots(W) {
  const p = W.player;
  for (const q of W.shots) {
    q.age += DT;
    if (q.held) {
      // caught: it slides down the wire into the crook and sits there
      const s = stringOf(W, q.held);
      if (!s || s.mode !== 'hold') {
        q.dead = true;
        continue;
      }
      const k = W.shots.filter(o => o.held === s.id).indexOf(q),
        row = (k >> 1) * 0.48 + 0.14,
        w = (k % 2 ? 1 : -1) * 0.27,
        tx = s.bend[0] + s.dir[0] * row - s.dir[1] * w,
        tz = s.bend[1] + s.dir[1] * row + s.dir[0] * w;
      q.x += (tx - q.x) * 0.24;
      q.z += (tz - q.z) * 0.24;
      continue;
    }
    const ox = q.x,
      oz = q.z;
    q.x += q.vx * DT;
    q.z += q.vz * DT;
    if (!q.mine)
      for (const s of W.strings) {
        if (s.mode === 'gone') continue;
        const leg = legs(s).find(([a, b]) => {
          const m = near(q.x, q.z, a, b),
            w = near(ox, oz, a, b);
          return m[0] < q.r + 0.16 || (m[4] !== w[4] && m[1] > 0 && m[1] < 1 && m[0] < 1);
        });
        if (!leg) continue;
        const n = near(q.x, q.z, ...leg);
        if (s.mode === 'hold' && s.loads < TUNE.hold) {
          q.held = s.id;
          s.loads++;
          s.amp = Math.max(s.amp, 0.22);
          W.emit('catch', { string: s.id, x: n[2], z: n[3], count: s.loads });
        } else {
          const ex = leg[1][0] - leg[0][0],
            ez = leg[1][1] - leg[0][1],
            L = hyp(ex, ez),
            nx = -ez / L,
            nz = ex / L,
            d = q.vx * nx + q.vz * nz,
            v = hyp(q.vx, q.vz);
          q.vx = (q.vx - 2 * d * nx) * TUNE.bat;
          q.vz = (q.vz - 2 * d * nz) * TUNE.bat;
          q.x = n[2] - nx * Math.sign(d) * 0.4;
          q.z = n[3] - nz * Math.sign(d) * 0.4;
          q.mine = true;
          q.age = 0;
          s.amp = Math.max(s.amp, 0.5);
          s.at = n[1];
          const parry = s.mode === 'fly' || s.age < 0.45;
          if (parry) {
            q.vx *= 1.35;
            q.vz *= 1.35;
            q.fierce = true;
            W.hitstop = Math.max(W.hitstop, 0.03);
          } else s.wear += TUNE.wear;
          W.emit('twang', { string: s.id, x: n[2], z: n[3], speed: v * TUNE.bat, parry });
          if (live(s)) sound(W, s, 1);
        }
        break;
      }
    if (q.held || q.dead) continue;
    if (!q.mine && p.safe <= 0 && W.mode === 'play' && hyp(q.x - p.x, q.z - p.z) < q.r + p.r * 0.75 && !guarded(W, q)) {
      q.dead = true;
      hurt(W, q.x, q.z);
      continue;
    }
    if (q.mine) {
      const f = W.foes.find(
        f => !f.ghost && !(q.hit || []).includes(f.id) && hyp(q.x - f.x, q.z - f.z) < q.r + f.r + 0.1,
      );
      if (f) {
        const v = hyp(q.vx, q.vz);
        hitFoe(W, f, (q.heavy ? 4 : 1) * (v > 22 || q.fierce ? 2 : 1), Math.atan2(q.vz, q.vx), 'shot');
        if (q.heavy) (q.hit ||= []).push(f.id);
        else q.dead = true;
        continue;
      }
      for (const s of W.strings)
        if (s.mode === 'set' && q.age > 0.05) {
          const m = near(q.x, q.z, s.a, s.b),
            w = near(ox, oz, s.a, s.b);
          if (m[4] !== w[4]) {
            s.amp = Math.max(s.amp, 0.3);
            s.at = m[1];
            W.emit('pluck', { string: s.id, x: m[2], z: m[3], amp: 0.3 });
            sound(W, s, 1);
          }
        }
    }
    const e = keepIn(q);
    if (e) {
      const v = hyp(q.vx, q.vz),
        d = q.vx * e[0] + q.vz * e[1];
      W.emit('bump', { x: q.x, z: q.z, speed: v, heavy: q.heavy });
      if (q.mine && q.bounced++ < (q.heavy ? 3 : 1)) {
        q.vx = (q.vx - 2 * d * e[0]) * 0.75;
        q.vz = (q.vz - 2 * d * e[1]) * 0.75;
      } else q.dead = true;
    }
    if (q.age > 6) q.dead = true;
  }
}
/** A wire you are standing at meets the shot before you do, if the shot comes from the far side of it. */
function guarded(W, q) {
  const p = W.player,
    fx = Math.cos(p.aim),
    fz = Math.sin(p.aim);
  return W.strings.some(
    s =>
      s.mode !== 'gone' &&
      legs(s).some(l => {
        const m = near(p.x, p.z, ...l),
          n = near(q.x, q.z, ...l);
        if (m[0] > 1 || n[0] > 1.3 || (n[2] - q.x) * q.vx + (n[3] - q.z) * q.vz <= 0) return false;
        return m[0] < 0.2 ? q.vx * fx + q.vz * fz < 0 : m[4] !== n[4];
      }),
  );
}
export function hurt(W, x, z, dmg = 1) {
  const p = W.player;
  if (p.safe > 0 || W.mode !== 'play') return false;
  p.hp -= dmg;
  p.safe = TUNE.mercy;
  W.hitstop = 0.12;
  const d = hyp(p.x - x, p.z - z) || 1;
  p.vx += ((p.x - x) / d) * 9;
  p.vz += ((p.z - z) / d) * 9;
  W.emit('hurt', { x: p.x, z: p.z, hp: p.hp });
  if (p.hp <= 0) {
    W.mode = 'lost';
    const s = p.string && stringOf(W, p.string);
    if (s) letGo(W, s);
    W.emit('lost');
  }
  return true;
}
/** Every blow lands here. A kind may soften or refuse it with its own hit(). */
export function hitFoe(W, f, dmg, dir, by) {
  if (f.dead) return;
  const k = KINDS[f.kind];
  if (k.hit) dmg = k.hit(W, f, dmg, dir, by);
  if (!(dmg > 0)) return;
  f.hp -= dmg;
  f.hurt = 1;
  W.emit('hit', { foe: f.id, x: f.x, z: f.z, dmg, dir, by });
  if (f.hp <= 0 && !f.keep) {
    f.dead = true;
    W.hitstop = Math.max(W.hitstop, 0.05);
    W.emit('die', { foe: f.id, kind: f.kind, x: f.x, z: f.z, dir, by });
  }
}

// ── Spaces ──────────────────────────────────────────────────────────────────
/** The floor, cut along every standing string. A convex floor cut by straight lines is only ever convex pieces. */
function cut(W) {
  let P = [{ poly: ARENA, strings: [] }];
  for (const s of W.strings) {
    if (!live(s)) continue;
    const next = [],
      side = ([x, z]) => (s.b[0] - s.a[0]) * (z - s.a[1]) - (s.b[1] - s.a[1]) * (x - s.a[0]);
    for (const c of P) {
      const L = [],
        R = [],
        d = c.poly.map(side);
      c.poly.forEach((v, i) => {
        const j = (i + 1) % c.poly.length,
          w = c.poly[j];
        if (d[i] >= -1e-6) L.push(v);
        if (d[i] <= 1e-6) R.push(v);
        if ((d[i] > 1e-6 && d[j] < -1e-6) || (d[i] < -1e-6 && d[j] > 1e-6)) {
          const t = d[i] / (d[i] - d[j]),
            m = [lerp(v[0], w[0], t), lerp(v[1], w[1], t)];
          L.push(m);
          R.push(m);
        }
      });
      const split = L.length > 2 && R.length > 2 && area(L) > 0.05 && area(R) > 0.05;
      if (split) next.push({ poly: L, strings: [...c.strings, s.id] }, { poly: R, strings: [...c.strings, s.id] });
      else next.push(c);
    }
    P = next;
  }
  // keep only the strings a space actually touches
  return P.map(c => ({
    ...c,
    strings: c.strings.filter(id => {
      const s = stringOf(W, id);
      return c.poly.filter(([x, z]) => near(x, z, s.a, s.b)[0] < 1e-3).length > 1;
    }),
    area: area(c.poly),
    foes: [],
    tuned: false,
    ring: 0,
    rest: 0,
    key: '',
  }));
}
function ringCells(W) {
  const fresh = W.dirty;
  if (W.dirty) {
    const old = W.cells;
    W.cells = cut(W);
    W.dirty = false;
    for (const c of W.cells) {
      c.key = c.poly
        .map(v => v.map(n => n.toFixed(2)).join())
        .sort()
        .join('|');
      const o = old.find(o => o.key === c.key);
      if (o) {
        c.ring = o.ring;
        c.rest = o.rest;
        c.known = true;
      }
    }
  }
  for (const c of W.cells) {
    c.ring = Math.max(0, c.ring - DT * 1.4);
    c.rest = Math.max(0, c.rest - DT);
    c.foes = W.foes.filter(f => !f.ghost && !f.dead && inside(f.x, f.z, c.poly)).map(f => f.id);
    c.tuned = c.strings.length > 0 && c.area < TUNE.tuned && !inside(W.player.x, W.player.z, c.poly);
    if (fresh && !c.known && c.tuned && c.foes.length) chord(W, c, 1);
  }
}
/** A string has been struck: every small space it borders answers. */
export function sound(W, s, dmg) {
  for (const c of W.cells) if (c.tuned && c.foes.length && c.rest <= 0 && c.strings.includes(s.id)) chord(W, c, dmg);
}
function chord(W, c, dmg) {
  c.ring = 1;
  c.rest = TUNE.again;
  const notes = c.strings
    .map(id => stringOf(W, id))
    .filter(Boolean)
    .map(s => {
      s.amp = Math.max(s.amp, 0.7);
      return s.note;
    });
  W.emit('chord', { cell: W.cells.indexOf(c), notes, foes: c.foes.slice(), area: c.area });
  for (const id of c.foes) {
    const f = W.foes.find(f => f.id === id);
    if (f) {
      f.stun = Math.max(f.stun || 0, 0.9);
      hitFoe(W, f, dmg, Math.atan2(f.z, f.x), 'chord');
    }
  }
}
