// Who lives in the Cuckoo. It has never had anything to sit on but a wooden shelf the width of itself, and here you are putting up wire. It sits
// on whichever of yours is nearest, and calls, and the cold comes when it is called. Ring the wire under it and it falls off, seeing stars.
// With no wire to sit on it comes for you instead; and one put in its way at the last moment has it down as well.
import { hurtPlayer } from '../../combat.js';
import { keepIn } from '../../../shared/arena.js';
import { clamp, hyp } from '../../../shared/math.js';
import { shoot } from '../../shots.js';
import { DT } from '../../tuning.js';
import { isTaut, nearestOnString, stringOf } from '../../strings/wire.js';
import { TELL, become, face, lands } from '../behaviour.js';
import { bereft } from './cuckoo.js';
import { spawnEnemy } from '../spawn.js';

const FLY = 9;
const CALL = { wind: 1.35, first: 1.1, again: 2.3, n: 5, gap: 0.3, speed: 8 };
const STAY = 3; // calls from one wire before it tries another
const SWOOP = { wind: 1.1, speed: 17, past: 6 };
const DIZZY = 4; // seconds
const COLD = 2; // most icicles it will call at once

export const bird = {
  r: 0.85,
  hp: 1,
  weight: 0.7,
  steady: true,
  trapOnly: true,
  cold: true,
  flies: f => f.mode !== 'dizzy',
  init(W, f) {
    f.home = 0; // whose
    f.cross = false; // it has been shut in once already, and says everything sooner
    f.keep = true;
    f.on = 0; // the wire it sits on, or is on its way to
    f.at = 0.5; // how far along
    f.high = 1; // 0..1
    f.wind = 0;
    f.calls = 0;
    f.toX = f.x;
    f.toZ = f.z;
    f.fall = 0;
    f.face = Math.PI / 2;
    f.wait = 1.4;
    become(f, 'fly');
  },
  hit(W, f, dmg, dir, by) {
    f.stun = 0;
    if (f.ghost || f.mode === 'free' || f.mode === 'home') return 0;
    if (by !== 'chord') {
      if (f.mode !== 'dizzy') tumble(W, f, 0.75);
      f.vx = Math.cos(dir) * 5;
      f.vz = Math.sin(dir) * 5;
      return 0;
    }
    // Home, in a hurry.
    W.events.push({ type: 'cuckoocaught', enemy: f.id, x: f.x, z: f.z });
    f.ghost = true;
    bereft(W, f.home);
    become(f, 'home');
    return 1;
  },
  step(W, f) {
    MIND[f.mode](W, f, Math.atan2(W.player.z - f.z, W.player.x - f.x));
  },
};

function to(f, x, z, v) {
  const dx = x - f.x,
    dz = z - f.z,
    d = hyp(dx, dz) || 1,
    k = Math.min(v, d / DT);
  f.vx += ((dx / d) * k - f.vx) * (d < 1 ? 0.6 : 0.12);
  f.vz += ((dz / d) * k - f.vz) * (d < 1 ? 0.6 : 0.12);
  if (d > 0.3) face(f, Math.atan2(dz, dx), 9);
  return d;
}
/** Not the one it was just rung off, if there is another. */
function wire(W, f) {
  let best = null,
    least = Infinity;
  for (const s of W.strings) {
    if (s.mode !== 'set' || s.old || s.L < 3) continue;
    const d = hyp((s.a[0] + s.b[0]) / 2 - f.x, (s.a[1] + s.b[1]) / 2 - f.z) + (s.id === f.was ? 30 : 0);
    if (d < least) [best, least] = [s, d];
  }
  return best;
}
/** As near the middle of it as leaves it somewhere to fall. */
function seat(s, f) {
  f.toX = s.a[0] + (s.b[0] - s.a[0]) * f.at;
  f.toZ = s.a[1] + (s.b[1] - s.a[1]) * f.at;
}
function rung(W, s) {
  for (const e of W.events)
    if (
      e.string === s.id &&
      ((e.type === 'loose' && e.power > 0.15) || (e.type === 'pluck' && e.amp >= 0.55 && W.player.mode === 'dash'))
    )
      return true;
  return false;
}
function tumble(W, f, k = 1) {
  f.ghost = false;
  f.was = f.on;
  f.on = 0;
  f.wind = 0;
  f.long = DIZZY * k * W.rules.tell;
  f.vx *= 0.2;
  f.vz *= 0.2;
  become(f, 'dizzy');
  lands(W, 0.07);
  W.events.push({ type: 'cuckoofall', enemy: f.id, x: f.x, z: f.z });
}

const MIND = {
  fly(W, f, at) {
    const p = W.player;
    f.ghost = true;
    f.high = Math.min(1, f.high + DT * 2.5);
    f.wait -= DT;
    const s = stringOf(W, f.on);
    if (s && s.mode === 'set') {
      seat(s, f);
      if (to(f, f.toX, f.toZ, FLY) > 0.25 || f.modeT < 0.6) return;
      f.calls = 0;
      f.ghost = false;
      f.wait = CALL.first * W.rules.rest;
      become(f, 'perch');
      s.amp = Math.max(s.amp, 0.3);
      W.events.push({ type: 'cuckooperch', enemy: f.id, x: f.x, z: f.z, string: s.id });
      return;
    }
    // Round and round over your head.
    f.on = 0;
    to(f, p.x + Math.cos(f.modeT * 1.7) * 4.6, p.z + Math.sin(f.modeT * 1.7) * 3.6, FLY);
    if (f.wait > 0) return;
    const next = wire(W, f);
    if (next) {
      f.on = next.id;
      f.at = W.rand(0.38, 0.62);
      f.modeT = 0;
    } else {
      f.face = at;
      f.ghost = false;
      become(f, 'aim');
      W.events.push({ type: 'cuckoostoop', enemy: f.id, x: f.x, z: f.z });
    }
  },
  perch(W, f, at) {
    const s = stringOf(W, f.on);
    f.high = Math.max(0.45, f.high - DT * 4);
    f.vx = f.vz = 0;
    if (!s || !isTaut(s)) {
      f.wait = 0.8;
      return become(f, 'fly');
    }
    if (rung(W, s)) return tumble(W, f);
    const n = nearestOnString(f.x, f.z, s);
    f.x = n.x;
    f.z = n.z;
    face(f, at, 6);
    f.wait -= DT;
    const wind = TELL * CALL.wind * W.rules.tell * (f.cross ? 0.82 : 1);
    f.wind = clamp(1 - f.wait / wind);
    if (f.wait > 0) return;
    f.wind = 0;
    call(W, f, at);
    f.wait = wind + (CALL.again - 1) * W.rules.rest * (f.cross ? 0.6 : 1);
    if (++f.calls < STAY) return;
    f.was = f.on;
    f.on = 0;
    f.wait = 0.9;
    become(f, 'fly');
  },
  aim(W, f, at) {
    const wind = TELL * SWOOP.wind * W.rules.tell;
    f.vx *= 0.85;
    f.vz *= 0.85;
    f.high = Math.max(0.6, f.high - DT);
    f.wind = Math.min(1, f.modeT / wind);
    if (f.modeT < wind - 0.2) face(f, at, 9);
    if (f.modeT < wind) return;
    f.wind = 0;
    f.fall = hyp(W.player.x - f.x, W.player.z - f.z) + SWOOP.past;
    become(f, 'swoop');
    W.events.push({ type: 'cuckooswoop', enemy: f.id, x: f.x, z: f.z, dir: f.face });
  },
  swoop(W, f) {
    const p = W.player,
      v = SWOOP.speed * W.rules.shot ** 0.5;
    f.high = Math.max(0.2, f.high - DT * 3);
    f.vx = Math.cos(f.face) * v;
    f.vz = Math.sin(f.face) * v;
    for (const s of W.strings) if (isTaut(s) && nearestOnString(f.x, f.z, s).d < 0.5) return tumble(W, f);
    if (p.mode !== 'dash' && hyp(p.x - f.x, p.z - f.z) < f.r * 0.7 + p.r * 0.8) hurtPlayer(W, f.x, f.z);
    f.fall -= v * DT;
    if (f.fall > 0) return;
    f.wait = 1.3 * W.rules.rest;
    become(f, 'fly');
  },
  /** On its back, with its feet going. */
  dizzy(W, f) {
    f.high = Math.max(0, f.high - DT * 4);
    f.vx *= 0.9;
    f.vz *= 0.9;
    if (f.modeT < f.long) return;
    f.wait = 1.2;
    become(f, 'fly');
  },
  home(W, f) {
    f.ghost = true;
    f.high = Math.min(1, f.high + DT * 3);
    let house = null;
    for (const o of W.enemies) if (o.id === f.home) house = o;
    if (!house || to(f, house.x, house.z, 20) < 0.8 || f.modeT > 1.6) f.dead = true;
  },
  /** Nobody's bird. It has a look at the place, and takes the best seat in it. */
  free(W, f) {
    f.ghost = true;
    if (!f.on) {
      const s = wire(W, f);
      f.on = s ? s.id : -1;
      f.at = 0.5;
      if (s) seat(s, f);
      else {
        const spot = { x: W.player.x + 2, z: W.player.z, r: 1 };
        keepIn(spot);
        f.toX = spot.x;
        f.toZ = spot.z;
      }
    }
    if (f.modeT < 1.6) {
      f.high = 1;
      to(f, W.player.x * 0.5 + Math.cos(f.modeT * 4) * 3, W.player.z * 0.5 + Math.sin(f.modeT * 4) * 3, 8);
      return;
    }
    if (to(f, f.toX, f.toZ, 7) > 0.2) return;
    f.vx = f.vz = 0;
    f.high = Math.max(f.on > 0 ? 0.45 : 0, f.high - DT * 2);
    face(f, Math.PI / 2, 5);
    if (f.sung) return;
    f.sung = true;
    W.events.push({ type: 'cuckoosong', enemy: f.id, x: f.x, z: f.z });
  },
};
/** Two notes. The cold comes to the first, and what the bird thinks of you to the second. */
function call(W, f, at) {
  let cold = 0;
  for (const o of W.enemies) if (o.kind === 'icicle' && !o.dead) cold++;
  const p = W.player,
    freeze = f.calls % 2 === 0 && cold < COLD;
  W.events.push({ type: 'cuckoocall', enemy: f.id, x: f.x, z: f.z, dir: at, cold: freeze });
  if (freeze) {
    const spot = { x: p.x + W.rand(-2.5, 2.5), z: p.z + W.rand(-2, 2), r: 1 };
    keepIn(spot);
    spawnEnemy(W, 'icicle', spot.x, spot.z);
    return;
  }
  for (let i = 0; i < CALL.n; i++) {
    const a = at + (i - (CALL.n - 1) / 2) * CALL.gap;
    shoot(W, f.x + Math.cos(a) * 0.6, f.z + Math.sin(a) * 0.6, a, CALL.speed * W.rules.shot, { from: f.id });
  }
}
