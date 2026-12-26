// The Wah, the mini boss of the Trapeze: a rocking pedal that is all mouth. Heel down it goes waa, and everything on the floor slides toward
// it. Toe down it goes wow, and everything slides away, along with whatever it had just swallowed. So the floor is a tide, and it takes its
// friends as well as you: string across the way and see who is left on which side. A wire stops the wind, and one in your hands is
// something to hold on to. A friend that comes too near is swallowed, and comes out again head first, at you.
// Feed it on the waa and it chokes. Shut in it loses heart, and hops over to the other arm.
import { hurtPlayer, killEnemy } from '../../combat.js';
import { keepIn, sees, wayTo } from '../../../shared/arena.js';
import { clamp, hyp } from '../../../shared/math.js';
import { soundRun } from '../../../shared/shelter.js';
import { shoot } from '../../shots.js';
import { spawnEnemy } from '../spawn.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike, lands } from '../behaviour.js';
import { isTaut, stringOf } from '../../strings/wire.js';

const WALK = 2;
const LEAN = 1.45; // the warning is this many times the usual one
const WAA = 1.5; // seconds in
const TURN = 0.4; // seconds between in and out
const WOW = 0.75; // seconds out
const TIDE = { in: 6.4, out: 9.5, them: 6, shot: 26, reach: 14 }; // units a second close to; `shot`: units a second, a second
const ROUNDS = [1, 2, 2]; // times it rocks before it is out of breath, by layers lost
const SPEW = { least: 3, most: 7, gap: 0.24, speed: 9 };
const PANT = 2;
const CHOKE = 2.8;
const REST = [1.3, 2];
const HOP = 0.95; // seconds over the wire
const SNACKS = ['thimble', 'valve', 'bobbin']; // what it likes, and what it sends for when it has had to move
const SPAT = { speed: 17, daze: 1.5 };
const ARMS = [-9.3, 9.3]; // the two arms of the tailpiece: where it comes down, whichever is the farther
const ARM_Z = 3.6;

export const wah = {
  r: 1.75,
  hp: 3,
  weight: 4,
  trapOnly: true,
  flies: f => f.mode === 'vault',
  init(W, f) {
    f.swell = 0; // 0..1, tipping back
    f.rock = 0; // -1 heel down, mouth open; 1 toe down
    f.pull = 0; // 1 in, -1 out: how hard the wind blows
    f.fed = 0; // what it has swallowed
    f.meal = ''; // and who
    f.round = 0;
    f.leap = 0;
    f.fromX = f.toX = f.x;
    f.fromZ = f.toZ = f.z;
    f.lost = false;
    f.wait = 1.4;
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost || f.lost) return 0;
    if (by === 'chord') {
      f.lost = f.hp > 1;
      return 1;
    }
    if (f.mode === 'waa' || (f.mode === 'aim' && f.swell > 0.5)) {
      become(f, 'choke');
      f.pull = 0;
      lands(W, 0.07);
      W.events.push({ type: 'wahchoke', enemy: f.id, x: f.x, z: f.z });
      return 0;
    }
    f.vx += Math.cos(dir) * 3.5;
    f.vz += Math.sin(dir) * 3.5;
    W.events.push({ type: 'bump', x: f.x, z: f.z, heavy: true, speed: 8 });
    return 0;
  },
  step(W, f) {
    const p = W.player,
      at = Math.atan2(p.z - f.z, p.x - f.x),
      seen = sees(f.x, f.z, p.x, p.z);
    if (f.lost) return vault(W, f);
    if (f.mode === 'vault') return fly(W, f);
    if (f.mode === 'walk') {
      calm(f, 5);
      face(f, at, 2.6);
      go(f, seen ? at : wayTo(f.x, f.z, p.x, p.z), WALK * (0.6 + 0.4 * Math.sin(f.modeT * 6)), 0.1);
      f.wait -= DT;
      if (f.wait > 0 || !seen || !mayStrike(W, 1.8)) return;
      f.round = 0;
      become(f, 'aim');
    } else if (f.mode === 'aim') {
      const wind = TELL * LEAN * W.rules.tell;
      go(f, 0, 0, 0.2);
      face(f, at, 3);
      f.swell = Math.min(1, f.modeT / wind);
      f.rock = -f.swell;
      if (f.modeT < wind) return;
      become(f, 'waa');
      W.events.push({ type: 'wahwaa', enemy: f.id, x: f.x, z: f.z });
    } else if (f.mode === 'waa') {
      go(f, 0, 0, 0.2);
      face(f, at, 1.4);
      f.rock = -1;
      f.pull = Math.min(1, f.pull + DT * 3.4);
      if (blow(W, f)) return;
      if (f.modeT >= WAA) become(f, 'turn');
    } else if (f.mode === 'turn') {
      // Shut, cheeks full. Now is when to be behind something.
      f.pull = 0;
      f.rock = Math.min(0.35, f.rock + DT * 6);
      face(f, at, 3);
      if (f.modeT < TURN * W.rules.tell) return;
      become(f, 'wow');
      spew(W, f);
    } else if (f.mode === 'wow') {
      f.rock = 1;
      f.pull = -Math.max(0, 1 - f.modeT / WOW);
      blow(W, f);
      if (f.modeT < WOW) return;
      f.pull = 0;
      if (++f.round < ROUNDS[f.maxHp - f.hp]) {
        become(f, 'aim');
        f.modeT = TELL * LEAN * W.rules.tell * 0.45;
      } else become(f, 'pant');
    } else {
      // Out of breath, choking, or knocked silly.
      go(f, 0, 0, 0.1);
      calm(f, 2.5);
      if (f.modeT < (f.mode === 'choke' ? CHOKE : f.mode === 'pant' ? PANT : 1)) return;
      f.wait = f.wait > 0 ? f.wait : W.rand(REST[0], REST[1]) * W.rules.rest;
      become(f, 'walk');
    }
  },
  /** Whoever came with it goes when it goes. */
  fall(W, f) {
    for (const o of W.enemies)
      if (o !== f && !o.dead && !o.ghost) killEnemy(W, o, Math.atan2(o.z - f.z, o.x - f.x), 'chord');
  },
};

function calm(f, k) {
  f.pull = 0;
  f.swell = Math.max(0, f.swell - DT * k);
  f.rock -= clamp(f.rock, -DT * k, DT * k);
}
/** Is there nothing between them but air? */
const open = (W, f, o, d) => soundRun(W.strings, f.x, f.z, (o.x - f.x) / d, (o.z - f.z) / d, d) >= d;
const BITE = 0.25; // this near, it has you

/** The tide, either way. True if it has got you. */
function blow(W, f) {
  const p = W.player,
    into = f.pull > 0,
    { reach } = TIDE;
  const d = hyp(p.x - f.x, p.z - f.z) || 1;
  if (p.mode !== 'dash' && !(p.mode === 'hold' && isTaut(stringOf(W, p.string))) && open(W, f, p, d)) {
    const k = (into ? TIDE.in : TIDE.out) * f.pull * clamp(1.15 - d / reach) * DT;
    p.x -= ((p.x - f.x) / d) * k;
    p.z -= ((p.z - f.z) / d) * k;
    keepIn(p);
    if (into && d < f.r + p.r + BITE && hurtPlayer(W, f.x, f.z)) {
      f.pull = 0;
      become(f, 'pant');
      return true;
    }
  }
  for (const o of W.enemies) {
    if (o === f || o.ghost || o.dead || o.enter > 0) continue;
    const far = hyp(o.x - f.x, o.z - f.z) || 1;
    if (into && !f.meal && far < f.r + o.r + 0.7 && SNACKS.includes(o.kind)) {
      f.meal = o.kind;
      o.dead = true;
      W.events.push({ type: 'wahgulp', enemy: f.id, x: o.x, z: o.z });
      continue;
    }
    if ((into && far < f.r + o.r + 0.5) || !open(W, f, o, far)) continue;
    const k = TIDE.them * f.pull * clamp(1.2 - far / reach) * DT;
    o.x -= ((o.x - f.x) / far) * k;
    o.z -= ((o.z - f.z) / far) * k;
    keepIn(o);
  }
  for (const q of W.shots) {
    if (q.held || q.spent || q.dead) continue;
    const far = hyp(q.x - f.x, q.z - f.z) || 1;
    if (far > reach || !open(W, f, q, far)) continue;
    const k = TIDE.shot * f.pull * clamp(1.2 - far / reach) * DT;
    q.vx -= ((q.x - f.x) / far) * k;
    q.vz -= ((q.z - f.z) / far) * k;
    if (into && !q.mine && far < f.r) {
      q.dead = true;
      f.fed++;
    }
  }
  return false;
}
/** Back it all comes, and three of its own. */
function spew(W, f) {
  const n = Math.min(SPEW.most, SPEW.least + f.maxHp - f.hp + f.fed);
  f.fed = 0;
  spitOut(W, f, f.face);
  for (let i = 0; i < n; i++) {
    const a = f.face + (i - (n - 1) / 2) * SPEW.gap;
    shoot(W, f.x + Math.cos(a) * f.r, f.z + Math.sin(a) * f.r, a, SPEW.speed * W.rules.shot, { from: f.id });
  }
  W.events.push({ type: 'wahwow', enemy: f.id, x: f.x, z: f.z, dir: f.face });
}

/** Head first, and seeing stars. */
function spitOut(W, f, dir) {
  if (!f.meal) return;
  const o = spawnEnemy(W, f.meal, f.x + Math.cos(dir) * (f.r + 1.2), f.z + Math.sin(dir) * (f.r + 1.2));
  f.meal = '';
  o.enter = 0;
  o.ghost = false;
  o.stun = SPAT.daze;
  o.vx = Math.cos(dir) * SPAT.speed;
  o.vz = Math.sin(dir) * SPAT.speed;
  W.events.push({ type: 'wahspat', enemy: o.id, x: o.x, z: o.z, dir });
}
/** Over the wire, to the other arm. */
function vault(W, f) {
  f.lost = false;
  spitOut(W, f, f.face);
  let here = 0;
  for (const o of W.enemies) if (o !== f && !o.dead) here++;
  // It does not like to eat alone.
  if (here < 2) spawnEnemy(W, SNACKS[f.hp % SNACKS.length], 0, -2);
  const spot = { x: ARMS[f.x < 0 ? 1 : 0], z: W.area === 'trapeze' ? ARM_Z : 0, r: f.r + 0.4 };
  keepIn(spot);
  f.fromX = f.x;
  f.fromZ = f.z;
  f.toX = spot.x;
  f.toZ = spot.z;
  f.vx = f.vz = f.swell = f.pull = f.rock = 0;
  f.ghost = true;
  f.face = Math.atan2(f.toZ - f.z, f.toX - f.x);
  become(f, 'vault');
  W.events.push({ type: 'vault', enemy: f.id, x: f.x, z: f.z, hp: f.hp });
}
function fly(W, f) {
  f.leap = Math.min(1, f.modeT / HOP);
  f.x = f.fromX + (f.toX - f.fromX) * f.leap;
  f.z = f.fromZ + (f.toZ - f.fromZ) * f.leap;
  f.vx = f.vz = 0;
  if (f.leap < 1) return;
  f.leap = 0;
  f.ghost = false;
  f.wait = W.rand(REST[0], REST[1]) * 0.6 * W.rules.rest;
  become(f, 'pant');
  f.modeT = PANT - 0.7; // it comes down ready
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 14, heavy: true });
}
