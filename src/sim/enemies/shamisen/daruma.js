// Daruma: a great round papier-mache fellow with lead in his seat. Nothing keeps him down. He begins with no eyes, so he goes by ear: he
// rolls at the last wire that sounded, and any wire you pluck calls him. Each trap paints him an eye, and with one he can see you, and comes twice; with
// two, three times. Nobody can push him over, but a wire across his path trips him, and he lies there rocking long enough to be shut in.
import { hurtPlayer } from '../../combat.js';
import { sees, wayTo } from '../../../shared/arena.js';
import { hyp } from '../../../shared/math.js';
import { shoot } from '../../shots.js';
import { stringOf } from '../../strings/wire.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike, lands } from '../behaviour.js';
import { leapTo, leaping } from '../leap.js';

const WALK = 2.5; // units a second, in hops
const ROCK = 1.35; // his warning is this many times the usual one
const ROLL = { speed: 14, eyed: 15.5, for: 1.5 };
const DOWN = { trip: 3.3, wall: 1.35, up: 0.45 }; // seconds he lies there: tripped, or only stopped by a wall; and the last of it he spends coming up
const REST = [0.6, 1.1];
const LEAP = 0.95;
const HEARS = ['pluck', 'bite', 'loose', 'fire']; // what sounds a wire
const CHIPS = { many: 5, apart: 0.36, speed: 7.5 }; // red lacquer off his nose, when he meets a wall with his eyes open

export const daruma = {
  r: 1.8,
  hp: 3,
  weight: 6,
  trapOnly: true,
  flies: f => f.mode === 'vault',
  init(W, f) {
    f.rock = 0; // 0..1, leaning back to roll
    f.tumble = 0; // radians rolled, since he set off
    f.leap = 0;
    f.fromX = f.toX = f.x;
    f.fromZ = f.toZ = f.z;
    f.lost = false; // a trap has just closed on him
    f.tripped = false;
    f.again = 0; // more rolls to come before he rests
    f.atX = 0; // where he thinks you are
    f.atZ = 3;
    f.wait = 1.4;
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost || f.lost) return 0;
    if (by === 'chord') {
      // Caught on his feet he only goes over. Caught on his back, or rung again while he is, it costs him.
      if (f.mode !== 'down' && f.mode !== 'reel') {
        f.tripped = true;
        become(f, 'down');
        lands(W, 0.07);
        W.events.push({ type: 'darumaDown', enemy: f.id, x: f.x, z: f.z, tripped: true });
        return 0;
      }
      f.lost = f.hp > 1;
      return 1;
    }
    // On his back he slides. On his feet he only rocks.
    const push = f.mode === 'down' ? 7 : 2;
    f.vx += Math.cos(dir) * push;
    f.vz += Math.sin(dir) * push;
    W.events.push({ type: 'darumaRock', enemy: f.id, x: f.x, z: f.z, dir });
    return 0;
  },
  step(W, f) {
    if (f.lost) {
      f.lost = false;
      leapTo(W, f, f.x > 0 ? -4.5 : 4.5, W.rand(-1.5, 1.5));
      return;
    }
    if (f.mode === 'vault') {
      if (!leaping(W, f, LEAP)) return;
      become(f, 'walk');
      f.wait = 0.9 * W.rules.rest;
      return;
    }
    listen(W, f);
    const at = Math.atan2(f.atZ - f.z, f.atX - f.x);
    if (f.mode === 'walk') {
      f.rock = Math.max(0, f.rock - DT * 4);
      f.tripped = false;
      face(f, at, 3.4);
      const way = sees(f.x, f.z, f.atX, f.atZ) ? at : wayTo(f.x, f.z, f.atX, f.atZ);
      go(f, way, hyp(f.atX - f.x, f.atZ - f.z) > 2 ? WALK * (0.5 + Math.max(0, Math.sin(f.modeT * 7))) : 0, 0.12);
      f.wait -= DT;
      if (f.wait <= 0 && mayStrike(W, 1.4)) {
        f.again = f.maxHp - f.hp;
        become(f, 'aim');
      }
    } else if (f.mode === 'aim') {
      const wind = TELL * ROCK * W.rules.tell * (f.hurry ? 0.7 : 1);
      go(f, 0, 0, 0.2);
      if (f.modeT < wind - 0.18) face(f, at, 7);
      f.rock = Math.min(1, f.modeT / wind);
      if (f.modeT < wind) return;
      become(f, 'roll');
      f.tumble = 0;
      f.rock = 0;
      W.events.push({ type: 'darumaRoll', enemy: f.id, x: f.x, z: f.z, dir: f.face });
    } else if (f.mode === 'roll') roll(W, f);
    else {
      // On his back, rocking ('reel' is the same, with a trap still ringing in his ears). He always comes up again.
      go(f, 0, 0, 0.045);
      if (f.modeT < (f.tripped ? DOWN.trip : DOWN.wall)) return;
      f.hurry = f.again > 0;
      if (f.hurry) {
        f.again--;
        return become(f, 'aim');
      }
      become(f, 'walk');
      f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
    }
  },
  after(W, f, rim) {
    if (f.mode !== 'roll') return;
    const s = f.leans && stringOf(W, f.leans);
    if (s) {
      // Over the wire he goes, nose first; and it takes a good deal out of the wire.
      if (!s.old) s.wear += 0.5;
      s.amp = 1;
      f.tripped = true;
      over(W, f, 0.35);
    } else if (rim && f.modeT > 0.1) {
      if (f.hp < f.maxHp) chips(W, f);
      over(W, f, 0.4);
    }
  },
};

/** Blind, he turns to whatever wire spoke last. With an eye, to you. */
function listen(W, f) {
  const p = W.player;
  if (f.hp < f.maxHp) {
    f.atX = p.x;
    f.atZ = p.z;
    return;
  }
  for (const e of W.events)
    if (HEARS.includes(e.type)) {
      f.atX = e.x;
      f.atZ = e.z;
      if (f.mode !== 'roll' && f.mode !== 'down') f.wait = Math.min(f.wait, 0.5);
    }
  // Footsteps carry, but only so far.
  if (hyp(p.vx, p.vz) > 3 && hyp(p.x - f.x, p.z - f.z) < 6) {
    f.atX = p.x;
    f.atZ = p.z;
  }
}

function roll(W, f) {
  const p = W.player,
    v = (f.hp < f.maxHp ? ROLL.eyed : ROLL.speed) * W.rules.shot ** 0.5;
  f.vx = Math.cos(f.face) * v;
  f.vz = Math.sin(f.face) * v;
  f.tumble += (v * DT) / f.r;
  if (p.mode !== 'dash' && hyp(p.x - f.x, p.z - f.z) < f.r + p.r * 0.7 + 0.1 && hurtPlayer(W, f.x, f.z))
    return over(W, f, 0.2);
  if (f.modeT > ROLL.for) over(W, f, 0.5);
}
function over(W, f, back) {
  if (f.mode === 'down') return;
  f.vx = -Math.cos(f.face) * back * 9;
  f.vz = -Math.sin(f.face) * back * 9;
  become(f, 'down');
  lands(W, 0.07);
  W.events.push({ type: 'darumaDown', enemy: f.id, x: f.x, z: f.z, tripped: f.tripped });
}
/** Off his nose and straight at you: something to catch. */
function chips(W, f) {
  const p = W.player,
    at = Math.atan2(p.z - f.z, p.x - f.x);
  if (!sees(f.x, f.z, p.x, p.z)) return;
  for (let i = 0; i < CHIPS.many; i++) {
    const a = at + (i - (CHIPS.many - 1) / 2) * CHIPS.apart;
    shoot(W, f.x + Math.cos(a) * f.r, f.z + Math.sin(a) * f.r, a, CHIPS.speed * W.rules.shot, { from: f.id });
  }
}
