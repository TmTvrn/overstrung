// Things lost in the piano. Each is one idea about string:
//   thimble  - shot worth catching           marble - a cannonball, if you are holding when it arrives
//   scissors - the end of your best string   metronome (boss.js) - all of it, on the beat
import { keepIn, near, hurt, shoot, hyp, clamp, lerp, stringOf, letGo, sound } from './core.js';
import { metronome } from './boss.js';

const TAU = Math.PI * 2;
/** Signed shortest way round from one angle to another. */
export const turn = (from, to) => {
  const d = (to - from) % TAU;
  return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d;
};
const face = (f, a, rate, dt) => {
  f.face += clamp(turn(f.face, a), -rate * dt, rate * dt);
};
const go = (f, a, v, k = 0.1) => {
  f.vx = lerp(f.vx, Math.cos(a) * v, k);
  f.vz = lerp(f.vz, Math.sin(a) * v, k);
};
export const become = (f, mode) => {
  f.mode = mode;
  f.modeT = 0;
};
/** The wire as it lies now: one leg, or two if it is drawn. */
export const legs = s =>
  s.mode === 'hold'
    ? [
        [s.a, s.bend],
        [s.bend, s.b],
      ]
    : [[s.a, s.b]];
export const nearest = (x, z, s) =>
  legs(s)
    .map(l => near(x, z, ...l))
    .sort((a, b) => a[0] - b[0])[0];
export const taut = s => s && (s.mode === 'set' || s.mode === 'hold');

/** Threats take turns: two may overlap, but never begin together. And nothing starts on you while the rod is on its way. */
function mayStrike(W, gap = 0.7) {
  const boss = W.foes.find(f => f.kind === 'metronome');
  if (
    W.t < (W.strikeAt || 0) ||
    (boss && !(boss.mode === 'open' || (boss.mode === 'sweep' && boss.resting && boss.rest < 0.2)))
  )
    return false;
  W.strikeAt = W.t + gap;
  return true;
}

/** A standing string stops a body, and bows a little where it leans. */
export function blocked(W, f) {
  for (const s of W.strings)
    if (s.mode === 'set') {
      const n = near(f.x, f.z, s.a, s.b),
        gap = f.r * 0.7;
      if (n[0] >= gap) continue;
      const nx = (f.x - n[2]) / (n[0] || 1),
        nz = (f.z - n[3]) / (n[0] || 1);
      f.x += nx * (gap - n[0]);
      f.z += nz * (gap - n[0]);
      s.at = n[1];
      s.amp = Math.max(s.amp, 0.08);
      return s;
    }
  return null;
}

// ── Thimble ─────────────────────────────────────────────────────────────────
export const SPIT = { wind: 0.7, count: 3, gap: 0.12, speed: 8, rest: [1.5, 2.4] },
  REEL = 1.7;
const thimble = {
  r: 0.95,
  hp: 4,
  init(W, f) {
    f.tilt = 0;
    f.wait = W.rand(0.5, 1.2);
    f.turn = W.rand() < 0.5 ? -1 : 1;
    f.shy = 0;
  },
  // lead only dents it, but sends it skidding back toward the rim with its legs in the air: now box it in
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    if (by === 'chord') dmg *= 3;
    else if (by === 'shot' && dmg < 4) dmg = 1;
    if (dmg < f.hp) {
      if (f.mode !== 'reel') {
        f.vx = Math.cos(dir) * 9;
        f.vz = Math.sin(dir) * 9;
      }
      become(f, 'reel');
      f.tilt = 0;
    }
    return dmg;
  },
  step(W, f, dt) {
    const p = W.player,
      d = hyp(p.x - f.x, p.z - f.z),
      at = Math.atan2(p.z - f.z, p.x - f.x);
    f.shy -= dt;
    if (f.mode === 'walk') {
      f.tilt = Math.max(0, f.tilt - dt * 4);
      face(f, at, 5, dt);
      // it sees the string drawn on it, and scuttles; but only so often, and never once it has begun to spit
      const S = p.mode === 'hold' && stringOf(W, p.string),
        off = S ? turn(Math.atan2(S.dir[1], S.dir[0]), at + Math.PI) : 9;
      if (S && S.pull > 0.3 && f.shy <= 0 && Math.abs(off) < 0.22) {
        f.shy = 1.7;
        f.turn = off < 0 ? 1 : -1;
      }
      if (f.shy > 1.2) go(f, at + (f.turn * Math.PI) / 2, 6, 0.25);
      else {
        let a = d > 9 ? at + f.turn * 0.5 : d < 6 ? at + Math.PI - f.turn * 0.6 : at + f.turn * 1.45;
        const mate = W.foes.find(o => o !== f && !o.ghost && hyp(o.x - f.x, o.z - f.z) < 3);
        if (mate) a = Math.atan2(f.z - mate.z, f.x - mate.x);
        go(f, a, 2.7);
      }
      if ((f.wait -= dt) <= 0 && d > 3 && f.shy < 1.2 && mayStrike(W)) become(f, 'aim');
    } else if (f.mode === 'aim') {
      go(f, 0, 0, 0.2);
      f.tilt = Math.min(1, f.modeT / (SPIT.wind - 0.1));
      if (f.modeT < SPIT.wind - 0.2) face(f, at, 5, dt);
      if (f.modeT >= SPIT.wind) {
        become(f, 'spit');
        f.left = SPIT.count;
      }
    } else if (f.mode === 'spit') {
      go(f, 0, 0, 0.2);
      f.tilt = Math.max(0, 1 - f.modeT * 1.5);
      if (f.left > 0 && f.modeT >= (SPIT.count - f.left) * SPIT.gap) {
        const k = SPIT.count - f.left--,
          c = Math.cos(f.face),
          n = Math.sin(f.face);
        shoot(W, f.x + c * 1.1, f.z + n * 1.1, f.face + (k - 1) * 0.07, SPIT.speed, { from: f.id });
        W.emit('spit', { foe: f.id, x: f.x + c, z: f.z + n, dir: f.face });
        f.vx -= c * 1.5;
        f.vz -= n * 1.5;
      }
      if (f.modeT > 0.75) {
        become(f, 'walk');
        f.wait = W.rand(...SPIT.rest);
        if (W.rand() < 0.5) f.turn *= -1;
      }
    } else {
      go(f, 0, 0, 0.045);
      if (f.modeT > REEL) {
        become(f, 'walk');
        f.wait = Math.max(f.wait, 0.5);
      }
    }
  },
};

// ── Marble ──────────────────────────────────────────────────────────────────
// Always the same entry in W.foes. While a string has it, it is a ghost riding a heavy shot (f.shot = shot id, shot.foe = foe id).
// So a view draws the foe from first to last, and never a shot with `heavy`.
export const ROLL = { cruise: 6, charge: 13, wind: 0.6, rest: [2, 3.2] };
const marble = {
  r: 0.95,
  hp: 4,
  rolls: true,
  init(W, f) {
    f.spin = 0;
    f.held = 0;
    f.shot = 0;
    f.mode = 'roll';
    f.wait = W.rand(1, 1.8);
    const a = W.rand(0.4, 2.7);
    f.vx = Math.cos(a) * ROLL.cruise;
    f.vz = Math.sin(a) * ROLL.cruise;
  },
  hit: (W, f, dmg, dir, by) => (f.ghost ? 0 : by === 'chord' ? dmg * 2 : dmg),
  step(W, f, dt) {
    const p = W.player,
      at = Math.atan2(p.z - f.z, p.x - f.x),
      v = hyp(f.vx, f.vz);
    f.calm = Math.max(0, (f.calm || 0) - dt); // just let go of: it can't hurt whoever was holding it
    if (f.mode === 'wind') {
      // stops dead and spins on the spot, facing you
      f.vx *= 0.86;
      f.vz *= 0.86;
      f.spin += dt * lerp(4, 30, f.modeT / ROLL.wind);
      if (f.modeT < ROLL.wind - 0.15) f.face = at;
      if (f.modeT >= ROLL.wind) {
        become(f, 'roll');
        f.vx = Math.cos(f.face) * ROLL.charge;
        f.vz = Math.sin(f.face) * ROLL.charge;
        f.wait = W.rand(...ROLL.rest);
      }
      return;
    }
    if (v < 0.1) {
      f.vx = Math.cos(at);
      f.vz = Math.sin(at);
    } else {
      const n = lerp(v, ROLL.cruise, Math.min(1, (v > ROLL.cruise ? 0.35 : 2) * dt)) / v;
      f.vx *= n;
      f.vz *= n;
    }
    f.spin += (v * dt) / f.r;
    f.face = Math.atan2(f.vz, f.vx);
    if ((f.wait -= dt) <= 0 && mayStrike(W, 0.9)) become(f, 'wind');
  },
  after(W, f, dt, rim) {
    if (rim) {
      const d = f.vx * rim[0] + f.vz * rim[1];
      if (d < 0) {
        W.emit('bump', { x: f.x, z: f.z, speed: hyp(f.vx, f.vz), heavy: true });
        f.vx -= 2 * d * rim[0];
        f.vz -= 2 * d * rim[1];
      }
    }
    const ox = f.x - f.vx * dt,
      oz = f.z - f.vz * dt;
    for (const s of W.strings) {
      if (!taut(s)) continue;
      const n = nearest(f.x, f.z, s),
        over = legs(s).some(l => {
          const w = near(f.x, f.z, ...l);
          return w[4] !== near(ox, oz, ...l)[4] && w[1] > 0 && w[1] < 1;
        });
      if (n[0] > 0.6 && !over) continue;
      if (s.mode === 'hold') return caught(W, f, s);
      const out = over ? -1 : 1,
        nx = ((f.x - n[2]) / (n[0] || 1)) * out,
        nz = ((f.z - n[3]) / (n[0] || 1)) * out,
        d = f.vx * nx + f.vz * nz;
      if (d >= 0) continue;
      const v = hyp(f.vx, f.vz);
      f.vx -= 2 * d * nx;
      f.vz -= 2 * d * nz;
      f.x = n[2] + nx * 0.65;
      f.z = n[3] + nz * 0.65;
      s.amp = Math.max(s.amp, clamp(v / 12, 0.4, 1));
      s.at = n[1];
      s.wear += v > 9 ? 0.5 : 0.3;
      W.emit('bump', { x: f.x, z: f.z, speed: v, heavy: true });
      W.emit('pluck', { string: s.id, x: n[2], z: n[3], amp: s.amp });
      sound(W, s, 1);
      break;
    }
  },
  /** Riding a string, or thrown by one. */
  ride(W, f, dt) {
    const q = W.shots.find(q => q.id === f.shot);
    if (q) {
      if (!q.held && f.mode === 'held') become(f, 'thrown');
      const dx = q.x - f.x,
        dz = q.z - f.z;
      Object.assign(f, { x: q.x, z: q.z, vx: dx / dt, vz: dz / dt, held: q.held });
      f.spin += hyp(dx, dz) / f.r;
      if (f.mode === 'thrown') f.face = Math.atan2(q.vz, q.vx);
      return;
    }
    // spent, or the string went out from under it: it is a marble on the floor again
    const thrown = f.mode === 'thrown',
      a = Math.atan2(-f.z, -f.x);
    Object.assign(f, {
      ghost: false,
      shot: 0,
      held: 0,
      calm: 0.8,
      wait: W.rand(1.6, 2.4),
      vx: Math.cos(a) * 4,
      vz: Math.sin(a) * 4,
    });
    keepIn(f);
    become(f, 'roll');
    if (thrown) {
      f.hp -= 2;
      f.hurt = 1;
      if (f.hp <= 0) {
        f.dead = true;
        W.emit('die', { foe: f.id, kind: f.kind, x: f.x, z: f.z, dir: a, by: 'throw' });
      }
    }
  },
};
function caught(W, f, s) {
  const p = W.player,
    q = shoot(W, f.x, f.z, 0, 0, { r: f.r, heavy: true, held: s.id, foe: f.id });
  s.loads++;
  s.amp = 0.6;
  p.vx += f.vx * 0.35;
  p.vz += f.vz * 0.35;
  W.hitstop = Math.max(W.hitstop, 0.05);
  Object.assign(f, { ghost: true, shot: q.id, held: s.id });
  become(f, 'held');
  W.emit('catch', { string: s.id, x: f.x, z: f.z, count: s.loads, heavy: true });
}

// ── Scissors ────────────────────────────────────────────────────────────────
export const SNIP = { open: 0.95, lock: 0.3, stuck: 1.15, speed: 3.3, turn: 1.9, reach: 1.9 };
const scissors = {
  r: 1,
  hp: 8,
  init(W, f) {
    f.gape = 0;
    f.prey = 0;
    f.mode = 'stalk';
    f.wait = 0.8;
    f.stride = 0;
    f.stung = 0;
  },
  // shut, it is a steel bar and shot rings off it; open, you are hitting the pivot
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    const open = by === 'chord' || f.mode === 'open' || f.mode === 'stuck' || f.mode === 'reel',
      d = dmg * (open ? 1.5 : 0.5);
    if (open && f.mode !== 'reel' && (f.stung += dmg) >= 2) {
      become(f, 'reel');
      f.stung = 0;
      f.vx = Math.cos(dir) * 7;
      f.vz = Math.sin(dir) * 7;
    }
    return d;
  },
  step(W, f, dt) {
    const p = W.player,
      dp = hyp(p.x - f.x, p.z - f.z);
    f.wait -= dt;
    if (f.mode === 'stalk') {
      f.gape = Math.max(0.06, f.gape - dt * 3);
      let s = stringOf(W, f.prey);
      if (!taut(s) || f.wait < -4) {
        // the one in your hands first, then the one doing the most: closing off a space, or near you
        const worth = s =>
          (s.mode === 'hold' ? 9 : 0) +
          W.cells.filter(c => c.tuned && c.strings.includes(s.id)).length * 4 -
          nearest(p.x, p.z, s)[0] * 0.4 -
          nearest(f.x, f.z, s)[0] * 0.5;
        s = W.strings.filter(taut).sort((a, b) => worth(b) - worth(a))[0];
        f.prey = s ? s.id : 0;
      }
      let gx = p.x,
        gz = p.z,
        gap = dp;
      if (s && dp > 3.6) {
        const n = nearest(f.x, f.z, s);
        [gap, , gx, gz] = n;
      }
      const a = Math.atan2(gz - f.z, gx - f.x),
        off = Math.abs(turn(f.face, a));
      face(f, a, SNIP.turn * 1.5, dt);
      f.stride += dt;
      go(
        f,
        f.face,
        gap > 1.4 ? SNIP.speed * (0.45 + 0.9 * Math.abs(Math.sin(f.stride * 5))) * (off > 1 ? 0.3 : 1) : 0,
        0.15,
      );
      if (f.wait <= 0 && gap < 2.6 && off < 0.5 && mayStrike(W, 0.8)) {
        become(f, 'open');
        f.stung = 0;
      }
    } else if (f.mode === 'open') {
      go(f, f.face + Math.PI, 0.7 * (1 - f.modeT), 0.15);
      f.gape = clamp(1 - (1 - f.modeT / 0.6) ** 3, 0, 1);
      if (f.modeT < SNIP.open - SNIP.lock) {
        const s = stringOf(W, f.prey);
        let a = Math.atan2(p.z - f.z, p.x - f.x);
        if (taut(s) && dp > 3.6) {
          const n = nearest(f.x, f.z, s);
          a = Math.atan2(n[3] - f.z, n[2] - f.x);
        }
        face(f, a, SNIP.turn, dt);
      }
      if (f.modeT >= SNIP.open) {
        become(f, 'snip');
        f.bit = false;
        f.vx = Math.cos(f.face) * 15;
        f.vz = Math.sin(f.face) * 15;
      }
    } else if (f.mode === 'snip') {
      f.gape = Math.max(0, 1 - f.modeT / 0.1);
      f.vx *= 0.88;
      f.vz *= 0.88;
      const root = [f.x, f.z],
        tip = [f.x + Math.cos(f.face) * SNIP.reach, f.z + Math.sin(f.face) * SNIP.reach];
      if (f.modeT < 0.14) {
        for (const s of W.strings)
          if (taut(s)) {
            const m = nearest(...tip, s),
              k = nearest(...root, s),
              h = m[0] < k[0] ? m : k;
            if (h[0] < 1.1) {
              W.emit('snip', { foe: f.id, string: s.id, x: h[2], z: h[3] });
              letGo(W, s, [h[2], h[3]]);
              f.bit = true;
            }
          }
        if (near(p.x, p.z, root, tip)[0] < 0.6 + p.r * 0.7 && hurt(W, f.x, f.z)) {
          f.bit = true;
          W.emit('snip', { foe: f.id, string: 0, x: p.x, z: p.z });
        }
      } else if (!f.bit) {
        f.bit = true;
        W.emit('snip', { foe: f.id, string: 0, x: tip[0], z: tip[1] });
      }
      if (f.modeT > 0.3) become(f, 'stuck');
    } else {
      // stuck: points in the boards. reel: knocked open.
      f.vx *= 0.85;
      f.vz *= 0.85;
      f.gape = f.mode === 'reel' ? 0.7 + 0.2 * Math.sin(f.modeT * 22) : 0;
      if (f.modeT > (f.mode === 'reel' ? 1.2 : SNIP.stuck)) {
        become(f, 'stalk');
        f.wait = W.rand(0.6, 1.1);
        f.prey = 0;
      }
    }
  },
};

export const KINDS = { thimble, marble, scissors, metronome };

/** Drops in from above: harmless and untouchable until it lands (f.enter counts down to 0). */
export const DROP = 0.8;
export function spawn(W, kind, x, z) {
  const k = KINDS[kind],
    f = {
      id: W.id++,
      kind,
      x,
      z,
      vx: 0,
      vz: 0,
      r: k.r,
      face: Math.PI / 2,
      hp: k.hp,
      maxHp: k.hp,
      mode: 'walk',
      modeT: 0,
      stun: 0,
      hurt: 0,
      born: W.t,
      wait: 1,
      turn: 1,
      ghost: !k.fixed,
      enter: k.fixed ? 0 : DROP,
    };
  k.init(W, f);
  W.foes.push(f);
  return f;
}
export function stepFoes(W, dt) {
  const p = W.player;
  for (const f of [...W.foes]) {
    if (f.dead) continue;
    const k = KINDS[f.kind];
    f.modeT += dt;
    f.hurt = Math.max(0, f.hurt - dt * 4);
    if (k.fixed) {
      k.step(W, f, dt);
      continue;
    }
    if (f.enter > 0) {
      f.enter -= dt;
      if (f.enter > 0) continue;
      f.enter = 0;
      f.ghost = false;
      f.modeT = 0;
      W.emit('bump', { x: f.x, z: f.z, speed: 9, heavy: f.kind !== 'thimble' });
    }
    if (f.shot) {
      k.ride(W, f, dt);
      continue;
    }
    if (f.stun > 0) {
      f.stun -= dt;
      f.vx *= 0.88;
      f.vz *= 0.88;
      if (f.mode !== 'reel') {
        f.tilt = 0;
        if (k.rolls) become(f, 'roll');
        else if (f.mode !== 'stuck' && f.mode !== 'snip') become(f, 'reel');
      }
    } else k.step(W, f, dt);
    f.x += f.vx * dt;
    f.z += f.vz * dt;
    if (!k.rolls && f.mode !== 'snip') blocked(W, f);
    for (const o of W.foes)
      if (o.kind === 'metronome') {
        const dx = f.x - o.x,
          dz = f.z - o.z,
          d = hyp(dx, dz) || 1,
          gap = f.r + o.r;
        if (d < gap) {
          f.x = o.x + (dx / d) * gap;
          f.z = o.z + (dz / d) * gap;
          const v = (f.vx * dx + f.vz * dz) / d;
          if (v < 0) {
            f.vx -= (2 * v * dx) / d;
            f.vz -= (2 * v * dz) / d;
          }
        }
      }
    const rim = keepIn(f);
    k.after?.(W, f, dt, rim);
    if (f.ghost || p.mode === 'dash') continue;
    // a rolling marble or a closing blade hurts; anything else only shoulders you aside
    const dx = p.x - f.x,
      dz = p.z - f.z,
      d = hyp(dx, dz) || 1,
      gap = f.r + p.r * 0.7,
      S = p.mode === 'hold' && stringOf(W, p.string);
    // barely drawn, the wire lies against you: a marble from in front has met it before it meets you
    if (k.rolls && d < gap + 0.1 && taut(S) && dx * S.dir[0] + dz * S.dir[1] < 0) {
      caught(W, f, S);
      continue;
    }
    if (
      d < gap &&
      !(
        k.rolls &&
        f.mode === 'roll' &&
        !(f.calm > 0) &&
        hyp(f.vx, f.vz) > 3 &&
        hurt(W, f.x, f.z) &&
        ((f.vx *= -0.5), (f.vz *= -0.5), true)
      )
    ) {
      p.x += (dx / d) * (gap - d);
      p.z += (dz / d) * (gap - d);
      keepIn(p);
    }
  }
}
