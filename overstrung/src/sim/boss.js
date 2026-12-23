// The Metronome. Its rod lies flat and sweeps the floor on the beat. String between beats. If the rod runs into a string you are
// holding, you have it by the arm: haul it out of time and the front drops open.
import { near, hurt, shoot, hyp, clamp, lerp, letGo, stringOf } from './core.js';
import { spawn, become, legs, taut } from './foes.js';

export const HOME = [-0.8, -4.7],
  ENDS = [0.12, Math.PI - 0.12],
  REACH = 12;
// seconds at rest, seconds to cross, shot in a fan
export const BEAT = [
  null,
  { rest: 1.35, swing: 1.6, fan: 5 },
  { rest: 1.2, swing: 1.35, fan: 6 },
  { rest: 1.05, swing: 1.15, fan: 7 },
];
export const SHARE = 16,
  OPEN = 5; // health per phase; longest the front stays open
const WIND = 0.5,
  HAUL = 0.8;
/** Where two segments cross, or null. */
function cross(a, b, c, d) {
  const rx = b[0] - a[0],
    rz = b[1] - a[1],
    sx = d[0] - c[0],
    sz = d[1] - c[1],
    k = rx * sz - rz * sx;
  if (Math.abs(k) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / k,
    u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / k;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + rx * t, a[1] + rz * t] : null;
}

export const metronome = {
  r: 2.3,
  hp: SHARE * 3,
  fixed: true,
  // for the view: `lift` 1 = rod upright in the case, 0 = flat on the floor. `door` 0..1. `droop` 0..1 as it dies. `double` = about to swing twice.
  init(W, f) {
    Object.assign(f, {
      mode: 'enter',
      x: HOME[0],
      z: -11,
      arm: ENDS[0],
      armV: 0,
      reach: REACH,
      lift: 1,
      bob: 0.25,
      beat: 0,
      phase: 1,
      side: 0,
      from: ENDS[0],
      u: 0,
      resting: true,
      rest: 0,
      haul: 0,
      keep: true,
      snag: 0,
      double: false,
      hurry: false,
      door: 0,
      droop: 0,
      fired: true,
      late: false,
      burst: 0,
      beaten: false,
      lost: 0,
    });
  },
  hit(W, f, dmg, dir, by) {
    if (f.mode !== 'open') {
      if (by === 'shot' && f.mode !== 'dying') W.emit('bump', { x: f.x, z: f.z + 2, speed: 14, heavy: true });
      return 0;
    }
    const floor = SHARE * (3 - f.phase);
    dmg = Math.min(dmg, f.hp - floor);
    if (f.hp - dmg <= floor) f.beaten = true;
    return dmg;
  },
  step(W, f, dt) {
    const p = W.player,
      was = f.arm;
    f.stun = 0;
    f.door = clamp(f.door + (f.mode === 'open' || f.mode === 'dying' ? 5 : -3) * dt, 0, 1);
    if (f.mode === 'enter') {
      f.z = lerp(-11, HOME[1], 1 - (1 - clamp(f.modeT / 1.8, 0, 1)) ** 3);
      const v = clamp((f.modeT - 1.8) / 0.9, 0, 1);
      f.lift = 1 - v * v * (3 - 2 * v);
      f.bob = lerp(0.8, 0.25, f.lift);
      if (f.modeT > 2.9) {
        become(f, 'sweep');
        W.emit('tick', { foe: f.id, side: 0, phase: 1 });
      }
    } else if (f.mode === 'sweep') sweep(W, f, dt);
    else if (f.mode === 'jammed') {
      const s = stringOf(W, f.snag);
      if (!s || s.mode !== 'hold')
        wait(f, 0.65); // you let it go, and it gathers itself
      else {
        const L = hyp(p.x - f.x, p.z - f.z) || 1;
        f.arm =
          lerp(f.arm, clamp(Math.atan2(s.bend[1] - f.z, s.bend[0] - f.x), 0, Math.PI), 0.12) +
          Math.sin(f.modeT * 60) * 0.012 * (1 - f.haul);
        s.amp = Math.max(s.amp, 0.35);
        p.vx += ((f.x - p.x) / L) * 7 * dt;
        p.vz += ((f.z - p.z) / L) * 7 * dt;
        f.haul = clamp(f.haul + (s.pull > 0.6 ? dt / HAUL : -dt * 0.4), 0, 1);
        if (f.haul >= 1) {
          become(f, 'open');
          f.burst = 0;
          f.beaten = false;
          f.snag = 0;
          W.hitstop = 0.12;
          W.emit('open', { foe: f.id, x: f.x, z: f.z });
        } else if (f.modeT > 3) {
          letGo(W, s, s.bend.slice());
          wait(f, 0.65);
        }
      }
    } else if (f.mode === 'open') {
      f.arm += Math.sin(W.t * 40) * 0.003;
      f.bob = lerp(f.bob, 0.35, 0.05);
      if (f.burst < 2 && f.modeT > [0.7, 2.5][f.burst]) {
        f.burst++;
        fan(W, f, 6, 0.75, 6.5);
      } // the works cough up lead: something to throw back
      if (f.beaten) next(W, f);
      else if (f.modeT > OPEN) wait(f, 1.4);
    } else dying(W, f, dt);
    f.armV = (f.arm - was) / dt;
    const dx = p.x - f.x,
      dz = p.z - f.z,
      d = hyp(dx, dz) || 1,
      gap = f.r + p.r * 0.7;
    if (d < gap && p.mode !== 'dash') {
      p.x += (dx / d) * (gap - d);
      p.z += (dz / d) * (gap - d);
    }
  },
};

function fan(W, f, n, spread, speed) {
  W.strikeAt = Math.max(W.strikeAt || 0, W.t + 1.1);
  const p = W.player,
    x = f.x,
    z = f.z + 2.4,
    a = Math.atan2(p.z - z, p.x - x);
  for (let i = 0; i < n; i++) shoot(W, x, z, a + (i / (n - 1) - 0.5) * spread, speed, { from: f.id });
  W.emit('spit', { foe: f.id, x, z, dir: a });
}
function jam(W, f, s, at) {
  become(f, 'jammed');
  f.snag = s.id;
  f.haul = 0;
  W.hitstop = Math.max(W.hitstop, 0.08);
  W.emit('jam', { foe: f.id, string: s.id, x: at[0], z: at[1] });
}
/** Out of time: the rod walks back to its nearer end, and only then does it wind up for the next stroke. */
function wait(f, s) {
  become(f, 'sweep');
  f.haul = 0;
  f.snag = 0;
  f.side = f.arm > Math.PI / 2 ? 1 : 0;
  f.resting = true;
  f.rest = BEAT[f.phase].rest - WIND - s;
  f.fired = true;
  f.late = true;
  f.hurry = f.double = false;
}
function next(W, f) {
  f.beaten = false;
  W.hitstop = 0.15;
  if (f.phase < 3) {
    f.phase++;
    W.emit('phase', { foe: f.id, n: f.phase });
    wait(f, 1.8);
    return;
  }
  become(f, 'dying');
  f.swing = 0;
  f.ticks = 0;
  for (const q of W.shots) if (!q.mine) q.dead = true;
  for (const o of W.foes)
    if (o !== f && !o.dead) {
      o.dead = true;
      W.emit('die', { foe: o.id, kind: o.kind, x: o.x, z: o.z, dir: Math.PI / 2, by: 'end' });
    }
}
function sweep(W, f, dt) {
  const p = W.player,
    B = BEAT[f.phase];
  f.bob = lerp(f.bob, 0.8 - (f.phase - 1) * 0.15, 0.05); // the weight climbs in, and it quickens
  if (f.resting) {
    const home = ENDS[f.side],
      need = f.hurry ? 0.5 : B.rest;
    if (f.late) {
      f.arm += clamp(home - f.arm, -1.6 * dt, 1.6 * dt);
      if (Math.abs(f.arm - home) < 0.02) f.late = false;
      else f.rest = Math.min(f.rest, need - WIND - 0.1);
    }
    f.rest += dt;
    const w = clamp((f.rest - (need - WIND)) / WIND, 0, 1); // it draws back a hand's breadth, and that is your warning
    if (!f.late)
      f.arm =
        lerp(f.arm, home + (f.side ? 1 : -1) * 0.11 * Math.sin((w * Math.PI) / 2), 0.2) +
        (f.double && w > 0 ? Math.sin(f.rest * 70) * 0.012 : 0);
    if (!f.fired && f.rest > 0.48) {
      f.fired = true;
      fan(W, f, B.fan, 0.8, 7.5);
    }
    // from the second phase it shakes a marble out of the case, and in a while another
    if (f.phase >= 2 && f.rest > 0.2 && W.t > f.lost && !W.foes.some(o => o.kind === 'marble')) {
      f.lost = W.t + 9;
      spawn(W, 'marble', f.x + (p.x > f.x ? -5 : 5), f.z + 1.5);
    }
    if (f.rest >= need && !f.late) {
      f.resting = false;
      f.u = 0;
      f.from = f.arm;
    }
    return;
  }
  const before = f.arm;
  f.u = Math.min(1, f.u + dt / B.swing);
  f.arm = lerp(f.from, ENDS[1 - f.side], (1 - Math.cos(f.u * Math.PI)) / 2);
  const root = [f.x, f.z],
    end = [f.x + Math.cos(f.arm) * f.reach, f.z + Math.sin(f.arm) * f.reach];
  for (const s of W.strings) {
    if (!taut(s)) continue;
    const h = legs(s)
      .map(l => cross(root, end, ...l))
      .find(Boolean);
    if (!h) continue;
    if (s.mode === 'hold') return jam(W, f, s, h);
    letGo(W, s, h);
  }
  if (p.mode !== 'dash') {
    const n = near(p.x, p.z, root, end),
      at = Math.atan2(p.z - f.z, p.x - f.x),
      over = hyp(p.x - f.x, p.z - f.z) < f.reach && at > Math.min(before, f.arm) && at < Math.max(before, f.arm);
    if (over || n[0] < 0.3 + p.r * 0.7) {
      const s = p.mode === 'hold' && stringOf(W, p.string);
      if (taut(s)) return jam(W, f, s, [n[2], n[3]]);
      hurt(W, n[2], n[3]);
    }
  } // wire in hand always catches it, whichever way you face
  if (f.u >= 1) {
    f.side = 1 - f.side;
    f.beat++;
    f.resting = true;
    f.rest = 0;
    W.emit('tick', { foe: f.id, side: f.side, phase: f.phase });
    // the third phase answers itself: every other stroke comes straight back, and it shivers first
    f.hurry = f.double;
    f.fired = f.hurry;
    f.double = f.phase === 3 && !f.hurry && f.beat % 2 === 0;
  }
}
/** It winds down: the ticks spread out, the rod swings less and less, and stops. */
function dying(W, f, dt) {
  const T = 5,
    u = clamp(f.modeT / T, 0, 1);
  f.swing += dt * lerp(5.5, 1.3, u);
  f.arm = lerp(f.arm, Math.PI / 2 + Math.sin(f.swing) * 0.9 * (1 - u) ** 1.3, 0.12);
  f.bob = lerp(f.bob, 1, 0.01);
  f.droop = u;
  W.player.safe = Math.max(W.player.safe, 0.2);
  const k = Math.floor(f.swing / Math.PI + 0.5);
  if (k > f.ticks && u < 0.95) {
    f.ticks = k;
    W.emit('tick', { foe: f.id, side: k & 1, phase: 0 });
  }
  if (f.modeT > T + 0.8) {
    f.dead = true;
    W.emit('die', { foe: f.id, kind: f.kind, x: f.x, z: f.z, dir: Math.PI / 2, by: 'end' });
    W.mode = 'won';
    W.emit('won');
  }
}
