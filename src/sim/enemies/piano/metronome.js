// The Metronome. Its rod lies flat and sweeps the floor on the beat. String between beats. If the rod runs into a string you are
// holding, you have it by the arm: haul it out of time and the front drops open.
// The second time, its key falls out and runs. It folds its arm away and waits; shut the key in, and it runs down with the front open.
// The fourth time there is nothing left to keep time with, and it comes after you itself: loose.js.
import { killEnemy, hurtPlayer, mend, lands } from '../../combat.js';
import { FLOOR, depthInside } from '../../../shared/arena.js';
import { clamp, hyp, lerp } from '../../../shared/math.js';
import { segmentCrossing, nearestOnSegment } from '../../geometry.js';
import { shoot } from '../../shoot.js';
import { BEAT, DT } from '../../tuning.js';
import { stringEnd, stringSegments, dropString, stringOf, isTaut } from '../../strings/wire.js';
import { become, kindOf } from '../behaviour.js';
import { LOOSE, lie, rock, shutLying, tearLoose } from './loose.js';
import { spawnEnemy } from '../spawn.js';

const HOME = { x: -0.8, z: -4.7, from: -11 }; // it slides out of the dark at the back
const ASIDE = { step: 0.2, back: 2 }; // looking for a place to stand: units at a time, and how much dearer it is to come forward than to go aside
const ENDS = [0.12, Math.PI - 0.12]; // where the rod rests, radians
const REACH = 12;
const SHARE = 16; // health a phase
const PHASES = 4;
const OPEN = 5; // longest the front stays open
const COUGHS = [0.7, 2.5]; // when, while open, the works cough up lead: something to throw back
const HURRY = 0.5; // the rest before a stroke that comes straight back
const WIND = 0.5; // how long it draws back before a stroke: your warning
const HAUL = 0.8; // seconds of hard pulling to open it
const STRUGGLE = 3; // seconds before it tears free
const MARBLE = 9; // least seconds between two marbles shaken out of the case
const DYING = 5;
const FOLD = 0.7; // seconds to put the rod away
const DROP = 1; // when the key falls out
const SPIT = { every: 3.2, first: 3, count: 4 }; // lead, while the key is out: enough to throw back
const DOWN = 0.9; // seconds from the key's last note to the front falling open

/** Where it stands on this floor, [x, z]: home, if there are boards there, and else the nearest that has them under the whole of the case. An
    encore brings it to floors with a wall jutting in just where it would be. */
function stand(r) {
  const room = r - 0.05; // the stop it was built for is exactly wide enough
  if (depthInside(HOME.x, HOME.z) >= room) return [HOME.x, HOME.z];
  let least = Infinity;
  let best = [HOME.x, HOME.z];
  for (let dz = 0; HOME.z + dz < 1; dz += ASIDE.step)
    for (let x = -FLOOR.half; x <= FLOOR.half; x += ASIDE.step) {
      const far = Math.abs(x - HOME.x) + dz * ASIDE.back;
      if (far >= least || depthInside(x, HOME.z + dz) < room) continue;
      least = far;
      best = [x, HOME.z + dz];
    }
  return best;
}

export const metronome = {
  r: 2.3,
  hp: SHARE * PHASES,
  weight: Infinity,
  fixed: true,
  shut: f => f.mode !== 'open',
  /** All but the moment its rod has come to rest. */
  alone: f => f.mode !== 'open' && !(f.mode === 'sweep' && f.resting && f.rest < 0.2),
  init(W, f) {
    const phase = W.encore ? 2 : 1; // you have met; it does not start from the beginning
    const [x, z] = stand(f.r);
    Object.assign(f, {
      mode: 'enter',
      x,
      z: HOME.from,
      home: z, // how far out it comes
      keep: true,
      phase,
      hp: SHARE * (PHASES + 1 - phase),
      maxHp: SHARE * (PHASES + 1 - phase),
      // for the view
      lift: 1, // 1 = rod upright in the case, 0 = flat on the floor
      door: 0, // 0..1 open
      droop: 0, // 0..1 as it dies
      bob: 0.25, // where the weight is along the rod
      reach: REACH + Math.abs(x - HOME.x), // standing aside, it still gets to the far corner
      arm: ENDS[0],
      armV: 0,
      // keeping time
      beat: 0,
      side: 0, // which end it rests at, or is leaving
      resting: true,
      rest: 0,
      late: false, // walking back to its end after losing the beat
      from: ENDS[0], // where this stroke began,
      u: 0, // and how much of it is done
      double: false, // this stroke will come straight back
      hurry: false, // this is it coming straight back
      fired: true, // it has spat in this rest
      nextMarble: 0,
      dropped: false, // its key is out
      nextSpit: 0,
      // caught
      snag: 0, // the string that has it
      haul: 0, // 0..1 how nearly it is open
      burst: 0, // coughs so far
      beaten: false, // this phase is spent
      flat: false, // lying on its face (loose.js)
      down: 0,
      // dying
      swing: 0,
      ticks: 0,
    });
  },
  /** Shut, nothing hurts it. Open, no blow carries over into the next phase. */
  hit(W, f, dmg, dir, by) {
    if (f.phase === PHASES && f.mode !== 'dying') {
      if (by !== 'chord' && by !== 'fall') rock(W, f, dmg, dir);
      else if (f.flat) {
        if (shutLying(W, f)) f.beaten = true;
        return SHARE / 2;
      }
      return 0;
    }
    if (f.mode !== 'open') {
      if (by === 'shot' && f.mode !== 'dying')
        W.events.push({ type: 'bump', x: f.x, z: f.z + 2, speed: 14, heavy: true });
      return 0;
    }
    const floor = SHARE * (PHASES - f.phase);
    dmg = Math.min(dmg, f.hp - floor);
    if (f.hp - dmg <= floor) f.beaten = true;
    return dmg;
  },
  step(W, f) {
    const was = f.arm;
    f.stun = 0;
    f.door = clamp(f.door + (f.mode === 'open' || f.mode === 'dying' ? 5 : -3) * DT, 0, 1);
    if (f.beaten && f.phase === PHASES) next(W, f);
    MODES[f.mode](W, f);
    f.armV = (f.arm - was) / DT;
    standAside(W.player, f);
  },
};
const MODES = { enter, sweep, keyless, rundown, jammed, open, dying, ...LOOSE };

/** You cannot walk through it. */
function standAside(p, f) {
  const dx = p.x - f.x;
  const dz = p.z - f.z;
  const d = hyp(dx, dz) || 1;
  const gap = f.r + p.r * 0.7;
  if (d >= gap || p.mode === 'dash' || f.mode === 'topple') return;
  p.x += (dx / d) * (gap - d);
  p.z += (dz / d) * (gap - d);
}

function enter(W, f) {
  f.z = lerp(HOME.from, f.home, 1 - (1 - clamp(f.modeT / 1.8, 0, 1)) ** 3);
  const v = clamp((f.modeT - 1.8) / 0.9, 0, 1);
  f.lift = 1 - v * v * (3 - 2 * v);
  f.bob = lerp(0.8, 0.25, f.lift);
  if (f.modeT <= 2.9) return;
  if (f.phase === 2) return loseKey(f);
  become(f, 'sweep');
  W.events.push({ type: 'tick', enemy: f.id, side: 0, phase: f.phase });
}

function sweep(W, f) {
  f.bob = lerp(f.bob, 0.8 - (f.phase - 1) * 0.15, 0.05); // the weight climbs in, and it quickens
  if (f.resting) rest(W, f);
  else stroke(W, f);
}

function rest(W, f) {
  const beat = BEAT[f.phase];
  const home = ENDS[f.side];
  const need = f.hurry ? HURRY : beat.rest;
  if (f.late) {
    f.arm += clamp(home - f.arm, -1.6 * DT, 1.6 * DT);
    if (Math.abs(f.arm - home) < 0.02) f.late = false;
    else f.rest = Math.min(f.rest, need - WIND - 0.1);
  }
  f.rest += DT;
  if (!f.late) {
    // it draws back a hand's breadth, and shivers if it means to come straight back
    const w = clamp((f.rest - (need - WIND)) / WIND, 0, 1);
    const back = (f.side ? 1 : -1) * 0.11 * Math.sin((w * Math.PI) / 2);
    f.arm = lerp(f.arm, home + back, 0.2) + (f.double && w > 0 ? Math.sin(f.rest * 70) * 0.012 : 0);
  }
  if (!f.fired && f.rest > 0.48) {
    f.fired = true;
    fan(W, f, beat.fan, 0.8, 7.5);
  }
  // in the third phase it shakes a marble out of the case, and in a while another
  if (f.phase === 3 && f.rest > 0.2 && W.t > f.nextMarble && !kindOf(W, 'marble')) {
    f.nextMarble = W.t + MARBLE;
    spawnEnemy(W, 'marble', f.x + (W.player.x > f.x ? -5 : 5), f.z + 1.5);
  }
  if (f.rest >= need && !f.late) {
    f.resting = false;
    f.u = 0;
    f.from = f.arm;
  }
}

const ROOT = [0.5, 0.5];
const END = [0.5, 0.5];
function stroke(W, f) {
  const before = f.arm;
  f.u = Math.min(1, f.u + DT / BEAT[f.phase].swing);
  f.arm = lerp(f.from, ENDS[1 - f.side], (1 - Math.cos(f.u * Math.PI)) / 2);
  ROOT[0] = f.x;
  ROOT[1] = f.z;
  END[0] = f.x + Math.cos(f.arm) * f.reach;
  END[1] = f.z + Math.sin(f.arm) * f.reach;
  for (const s of W.strings) {
    const at = isTaut(s) ? meets(s) : null;
    if (!at) continue;
    if (s.mode === 'hold') return jam(W, f, s, at[0], at[1]);
    dropString(W, s, at[0], at[1]);
  }
  if (reachesYou(W.player, f, before)) {
    const p = W.player;
    const { x, z } = nearestOnSegment(p.x, p.z, ROOT, END);
    const s = p.mode === 'hold' ? stringOf(W, p.string) : null;
    if (isTaut(s)) return jam(W, f, s, x, z); // wire in hand always catches it, whichever way you face
    hurtPlayer(W, x, z);
  }
  if (f.u >= 1) land(W, f);
}
/** Where the rod runs into this string, if it does. */
function meets(s) {
  for (let i = 0; i < stringSegments(s); i++) {
    const at = segmentCrossing(ROOT, END, stringEnd(s, i), stringEnd(s, i + 1));
    if (at) return at;
  }
  return null;
}
function reachesYou(p, f, before) {
  if (p.mode === 'dash') return false;
  const at = Math.atan2(p.z - f.z, p.x - f.x);
  const over = at > Math.min(before, f.arm) && at < Math.max(before, f.arm) && hyp(p.x - f.x, p.z - f.z) < f.reach;
  return over || nearestOnSegment(p.x, p.z, ROOT, END).d < 0.3 + p.r * 0.7;
}
/** The end of a stroke: tick. */
function land(W, f) {
  f.side = 1 - f.side;
  f.beat++;
  f.resting = true;
  f.rest = 0;
  W.events.push({ type: 'tick', enemy: f.id, side: f.side, phase: f.phase });
  // the third phase answers itself: every other stroke comes straight back
  f.hurry = f.double;
  f.fired = f.hurry;
  f.double = f.phase === 3 && !f.hurry && f.beat % 2 === 0;
}

function jam(W, f, s, x, z) {
  become(f, 'jammed');
  f.snag = s.id;
  f.haul = 0;
  lands(W, 0.08);
  W.events.push({ type: 'jam', enemy: f.id, string: s.id, x, z });
}
function jammed(W, f) {
  const p = W.player;
  const s = stringOf(W, f.snag);
  if (!s || s.mode !== 'hold') return lose(f, 0.65); // you let it go, and it gathers itself
  const L = hyp(p.x - f.x, p.z - f.z) || 1;
  const pulled = clamp(Math.atan2(s.bend[1] - f.z, s.bend[0] - f.x), 0, Math.PI);
  f.arm = lerp(f.arm, pulled, 0.12) + Math.sin(f.modeT * 60) * 0.012 * (1 - f.haul);
  s.amp = Math.max(s.amp, 0.35);
  p.vx += ((f.x - p.x) / L) * 7 * DT;
  p.vz += ((f.z - p.z) / L) * 7 * DT;
  f.haul = clamp(f.haul + (s.pull > 0.6 ? DT / HAUL : -DT * 0.4), 0, 1);
  if (f.haul >= 1) {
    become(f, 'open');
    f.burst = 0;
    f.beaten = false;
    f.snag = 0;
    W.hitstop = 0.12;
    W.events.push({ type: 'open', enemy: f.id, x: f.x, z: f.z });
  } else if (f.modeT > STRUGGLE) {
    dropString(W, s, s.bend[0], s.bend[1]);
    lose(f, 0.65);
  }
}

function loseKey(f) {
  become(f, 'keyless');
  f.dropped = false;
  f.beat = 0;
  f.nextSpit = SPIT.first;
  f.resting = true;
  f.hurry = f.double = false;
}
/** The rod goes up into the case and only ticks. The floor is yours, and so is the key, if you can shut it in. */
function keyless(W, f) {
  const up = clamp(f.modeT / FOLD, 0, 1);
  f.lift = Math.max(f.lift, up * up * (3 - 2 * up));
  // still keeping time, a hand's breadth each way, and a tick at each end as ever
  const bar = f.modeT / (BEAT[2].rest + BEAT[2].swing);
  f.arm = Math.PI / 2 + Math.cos(bar * Math.PI) * 0.12 * f.lift;
  if (Math.floor(bar) > f.beat) {
    f.beat++;
    f.side = 1 - f.side;
    W.events.push({ type: 'tick', enemy: f.id, side: f.side, phase: f.phase });
  }
  f.bob = lerp(f.bob, 0.25, 0.05);
  if (!f.dropped) {
    if (f.modeT < DROP) return;
    f.dropped = true;
    const x = f.x + (W.player.x > f.x ? -4 : 4);
    spawnEnemy(W, 'key', x, f.z + 1);
    W.events.push({ type: 'key', enemy: f.id, x, z: f.z + 1 });
    return;
  }
  if (!kindOf(W, 'key')) {
    become(f, 'rundown');
    mend(W); // it winds you up as well
    return;
  }
  if (f.modeT < f.nextSpit) return;
  f.nextSpit = f.modeT + SPIT.every * W.rules.rest;
  fan(W, f, SPIT.count, 0.7, 6.5);
}
function rundown(W, f) {
  const down = clamp(f.modeT / DOWN, 0, 1);
  f.lift = 1 - down * down;
  if (down < 1) return;
  f.burst = 0;
  f.beaten = false;
  become(f, 'open');
  W.hitstop = 0.12;
  W.events.push({ type: 'open', enemy: f.id, x: f.x, z: f.z });
}

function open(W, f) {
  f.arm += Math.sin(W.t * 40) * 0.003;
  f.bob = lerp(f.bob, 0.35, 0.05);
  if (f.burst < COUGHS.length && f.modeT > COUGHS[f.burst]) {
    f.burst++;
    fan(W, f, 6, 0.75, 6.5);
  }
  if (f.beaten) next(W, f);
  else if (f.modeT > OPEN) f.phase === 2 ? loseKey(f) : lose(f, 1.4);
}

function fan(W, f, n, spread, speed) {
  W.strikeAt = Math.max(W.strikeAt, W.t + 1.1);
  const p = W.player;
  const x = f.x;
  const z = f.z + 2.4;
  const dir = Math.atan2(p.z - z, p.x - x);
  for (let i = 0; i < n; i++) shoot(W, x, z, dir + (i / (n - 1) - 0.5) * spread, speed * W.rules.shot, { from: f.id });
  W.events.push({ type: 'spit', enemy: f.id, x, z, dir });
}

/** Out of time: the rod walks back to its nearer end, and only then does it wind up for the next stroke. */
function lose(f, seconds) {
  become(f, 'sweep');
  f.haul = 0;
  f.snag = 0;
  f.side = f.arm > Math.PI / 2 ? 1 : 0;
  f.resting = true;
  f.rest = BEAT[f.phase].rest - WIND - seconds;
  f.fired = true;
  f.late = true;
  f.hurry = f.double = false;
}

/** A phase is spent: the next, or the end of it. */
function next(W, f) {
  f.beaten = false;
  W.hitstop = 0.15;
  if (f.phase < PHASES) {
    f.phase++;
    W.events.push({ type: 'phase', enemy: f.id, n: f.phase });
    if (f.phase === PHASES) return tearLoose(W, f);
    return f.phase === 2 ? loseKey(f) : lose(f, 1.8);
  }
  become(f, 'dying');
  for (const q of W.shots) if (!q.mine) q.dead = true;
  for (const o of W.enemies) if (o !== f && !o.dead) killEnemy(W, o, Math.PI / 2, 'end');
}

/** It winds down: the ticks spread out, the rod swings less and less, and stops. */
function dying(W, f) {
  const u = clamp(f.modeT / DYING, 0, 1);
  f.swing += DT * lerp(5.5, 1.3, u);
  f.arm = lerp(f.arm, Math.PI / 2 + Math.sin(f.swing) * 0.9 * (1 - u) ** 1.3, 0.12);
  f.bob = lerp(f.bob, 1, 0.01);
  f.droop = u;
  // It gets up once more, turns to the house, and stands there as it was made to, wagging slower and slower.
  if (f.down > 0) lie(f, Math.max(0, f.down - DT * 0.8));
  else f.face += (Math.PI / 2 - f.face) * 0.05;
  W.player.safe = Math.max(W.player.safe, 0.2);
  const k = Math.floor(f.swing / Math.PI + 0.5);
  if (k > f.ticks && u < 0.95) {
    f.ticks = k;
    W.events.push({ type: 'tick', enemy: f.id, side: k & 1, phase: 0 });
  }
  if (f.modeT <= DYING + 0.8) return;
  killEnemy(W, f, Math.PI / 2, 'end');
  if (W.encore) return;
  W.mode = 'won';
  W.events.push({ type: 'won' });
}
