// The Dust Mother: everything the family ever swept up, in three layers. She lumbers after you, stops, and breathes in: you, and any of her
// young she can see. The young go back on as a layer. A wire stops the draught, so what you string between them is what beats her. Shut in, she loses
// a layer, leaves two young in the trap and goes over the wire to the far end of the floor. Something thrown down her throat makes her choke.
import { hurtPlayer, killEnemy } from '../../combat.js';
import { keepIn, sees, wayTo } from '../../../shared/arena.js';
import { soundRun } from '../../../shared/shelter.js';
import { clamp, hyp } from '../../../shared/math.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';
import { isTaut, stringOf } from '../../strings/wire.js';
import { spawnEnemy } from '../spawn.js';

const LAYERS = [1.25, 1.6, 1.95]; // how big she is with one left, two, all three
const WALK = 1.8; // units a second
const SWELL = 1.4; // the warning is this many times the usual one
const BREATH = 2.4; // seconds she breathes in
const PULL = { you: 6.2, young: 5.6, reach: 15 }; // units a second close to her, fading to nothing at `reach`
const PANT = 2.2; // seconds she has to get it back afterwards
const CHOKE = 2.6; // seconds with something in her throat
const REST = [2.4, 3.4];
const LEAP = 0.95; // seconds over the wire
const ENDS = [-8.2, 8.2]; // where she comes down, whichever is the farther
const HELPINGS = 1; // times she can grow back, so that it always comes to an end
const LITTER = 4; // most young about at once
const SHED = 1.1; // seconds before a blow can knock another out of her
const YOUNG = 1; // the size of them

export const mother = {
  r: LAYERS[2],
  hp: LAYERS.length,
  weight: 4,
  trapOnly: true,
  flies: f => f.mode === 'vault',
  init(W, f) {
    f.swell = 0; // 0..1, filling up
    f.draw = 0; // 0..1, how hard she is breathing in
    f.leap = 0; // 0..1, over the wire
    f.fromX = f.toX = f.x;
    f.fromZ = f.toZ = f.z;
    f.full = 0; // seconds until she can shed again
    f.helpings = HELPINGS;
    f.lost = false; // a layer has just come off her
    f.wait = 1.6;
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost || f.lost) return 0;
    if (by === 'chord') {
      f.lost = f.hp > 1;
      return 1; // a layer at a time, however well it is done
    }
    if (f.mode === 'breathe' && by === 'shot') {
      become(f, 'choke');
      f.draw = 0;
      W.events.push({ type: 'choke', enemy: f.id, x: f.x, z: f.z });
    } else if (f.full <= 0 && litter(W) < LITTER) {
      f.full = SHED;
      drop(W, f, dir);
    }
    f.vx += Math.cos(dir) * 3;
    f.vz += Math.sin(dir) * 3;
    W.events.push({ type: 'bump', x: f.x, z: f.z, heavy: true, speed: 6 });
    return 0;
  },
  step(W, f) {
    const p = W.player,
      dx = p.x - f.x,
      dz = p.z - f.z,
      at = Math.atan2(dz, dx),
      seen = sees(f.x, f.z, p.x, p.z);
    f.full = Math.max(0, f.full - DT);
    if (f.lost) return vault(W, f);
    if (f.mode === 'vault') return fly(W, f);
    if (f.mode !== 'breathe') f.draw = Math.max(0, f.draw - DT * 4);
    if (f.mode === 'walk') {
      f.swell = Math.max(0, f.swell - DT * 3);
      face(f, at, 2.4);
      go(f, seen ? at : wayTo(f.x, f.z, p.x, p.z), WALK * (0.7 + 0.3 * Math.sin(f.modeT * 5)), 0.08);
      f.wait -= DT;
      if (f.wait <= 0 && (seen || litter(W)) && mayStrike(W, 1.6)) become(f, 'aim');
    } else if (f.mode === 'aim') {
      const wind = TELL * SWELL * W.rules.tell;
      go(f, 0, 0, 0.2);
      face(f, at, 3);
      f.swell = Math.min(1, f.modeT / wind);
      if (f.modeT < wind) return;
      become(f, 'breathe');
      W.events.push({ type: 'breathe', enemy: f.id, x: f.x, z: f.z });
    } else if (f.mode === 'breathe') {
      go(f, 0, 0, 0.2);
      face(f, at, 1.2);
      f.draw = Math.min(1, f.draw + DT * 3);
      breathe(W, f);
      if (f.mode === 'breathe' && f.modeT >= BREATH) become(f, 'pant');
    } else {
      // Out of breath, choking or knocked silly.
      go(f, 0, 0, 0.1);
      f.swell = Math.max(0, f.swell - DT * 2);
      if (f.modeT < (f.mode === 'choke' ? CHOKE : PANT)) return;
      become(f, 'walk');
      f.wait = f.wait > 0 ? f.wait : W.rand(REST[0], REST[1]) * W.rules.rest;
    }
  },
  /** With her goes the family: without her they are only dust. */
  fall(W) {
    for (const o of W.enemies) if (o.kind === 'bunny' && !o.dead) killEnemy(W, o, 0, 'chord');
  },
};

const litter = W => W.enemies.reduce((n, o) => n + (o.kind === 'bunny' && !o.dead ? 1 : 0), 0);
const strength = (f, d) => f.draw * clamp(1.15 - d / PULL.reach);

/** The draught, and whatever comes with it. */
function breathe(W, f) {
  const p = W.player,
    d = hyp(p.x - f.x, p.z - f.z) || 1;
  // A dash goes through it, and a wire in your hands is something to hold on to.
  if (p.mode !== 'dash' && !(p.mode === 'hold' && isTaut(stringOf(W, p.string))) && open(W, f, p, d)) {
    const k = PULL.you * strength(f, d) * DT;
    p.x -= ((p.x - f.x) / d) * k;
    p.z -= ((p.z - f.z) / d) * k;
    keepIn(p);
    if (d < f.r + p.r + 0.15 && hurtPlayer(W, f.x, f.z)) become(f, 'pant');
  }
  for (const o of W.enemies) {
    if (o.kind !== 'bunny' || o.ghost || o.dead) continue;
    const far = hyp(o.x - f.x, o.z - f.z) || 1;
    if (!open(W, f, o, far)) continue;
    if (far < f.r + o.r + 0.2) {
      if (f.hp >= f.maxHp || f.helpings === 0) continue;
      eat(W, f, o);
      break;
    }
    const k = PULL.young * strength(f, far) * DT;
    o.x -= ((o.x - f.x) / far) * k;
    o.z -= ((o.z - f.z) / far) * k;
  }
}
/** Is there nothing between them but air? */
function open(W, f, o, d) {
  return soundRun(W.strings, f.x, f.z, (o.x - f.x) / d, (o.z - f.z) / d, d) >= d;
}
function eat(W, f, o) {
  o.dead = true;
  f.hp++;
  f.helpings--;
  f.r = LAYERS[f.hp - 1];
  W.events.push({ type: 'eaten', enemy: f.id, young: o.id, x: o.x, z: o.z, hp: f.hp });
  become(f, 'pant');
}

/** One comes out of the middle of her, so that it is never on the other side of a wire from where she stood. */
function drop(W, f, dir) {
  const a = dir + W.rand(-0.6, 0.6),
    kid = spawnEnemy(W, 'bunny', f.x + Math.cos(a) * 0.2, f.z + Math.sin(a) * 0.2);
  kid.size = YOUNG;
  kid.r = 0.95;
  kid.enter = 0;
  kid.ghost = false;
  kid.safe = 0.35;
  kid.face = kid.goal = a;
  kid.vx = Math.cos(a) * 7;
  kid.vz = Math.sin(a) * 7;
  become(kid, 'leap');
  keepIn(kid);
}

/** Up out of the trap, a layer lighter. What came off is left behind in it. */
function vault(W, f) {
  f.lost = false;
  f.r = LAYERS[f.hp - 1];
  for (const side of [-1, 1]) if (litter(W) < LITTER) drop(W, f, f.face + side * 1.4);
  const x = ENDS[f.x < 0 ? 1 : 0],
    spot = { x, z: W.rand(-2, 2), r: f.r + 0.4 };
  keepIn(spot);
  f.fromX = f.x;
  f.fromZ = f.z;
  f.toX = spot.x;
  f.toZ = spot.z;
  f.vx = f.vz = f.swell = f.draw = 0;
  f.ghost = true;
  f.face = Math.atan2(f.toZ - f.z, f.toX - f.x);
  become(f, 'vault');
  W.events.push({ type: 'vault', enemy: f.id, x: f.x, z: f.z, hp: f.hp });
}
function fly(W, f) {
  f.leap = Math.min(1, f.modeT / LEAP);
  f.x = f.fromX + (f.toX - f.fromX) * f.leap;
  f.z = f.fromZ + (f.toZ - f.fromZ) * f.leap;
  f.vx = f.vz = 0;
  if (f.leap < 1) return;
  f.leap = 0;
  f.ghost = false;
  f.wait = W.rand(REST[0], REST[1]) * 0.6 * W.rules.rest;
  become(f, 'pant');
  f.modeT = PANT - 0.5; // she comes down ready
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 14, heavy: true });
}
