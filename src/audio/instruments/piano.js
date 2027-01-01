/** What is heard inside the piano: a sewing box and a clockmaker's drawer, let loose on spruce. The shape of this is in ./index.js. */
import { BEAT } from '../../sim/tuning.js';
import { clamp } from '../../shared/math.js';
import { run, scatter, settle, tell } from '../figures.js';
import { above } from '../scale.js';

const GEAR = 4; // damage the open Metronome takes for each gear it drops
const COCKED = 0.5; // seconds before its arm moves that it draws back
const COG = 0.085; // seconds between the teeth of its escapement
const BREATH = 0.16; // seconds, and close enough together to be one

/** Steel and walnut, all at once. */
function clatter(a, x, z) {
  a.one('shear', { vol: 0.42, rate: 0.8, hold: 0.3, x, z });
  a.one('knock', { vol: 0.5, x, z });
  a.one('shear', { at: a.now + 0.045, vol: 0.24, rate: 1.12, hold: 0.16, x, z });
  a.one('lead', { at: a.now + 0.045, vol: 0.35, x, z });
}
const soft = (a, x, z) => a.one('thump', { vol: 0.22, rate: 1.9, x, z });
/** The pins take the weight, one, two, three. */
const lean = (a, { x, z }, rate) =>
  run(a, 'pin', 3, { gap: 0.11, vol: 0.36, swell: 0.05, rate, up: 0.16 * (rate / 0.7), x, z, lane: 'tell' });
/** Every `stride` units on the floor. */
function paced(seen, stride) {
  if (seen.gone <= stride) return false;
  seen.gone = 0;
  return true;
}
const struck = {
  bobbin: (a, o) => a.one('biteWood', o),
  fork: (a, o) => a.one('shear', { ...o, rate: 1.3, hold: 0.18 }),
  bell: (a, o) => a.one('thimble', { ...o, rate: 0.55 }),
  cymbal: (a, o) => a.one('shear', { ...o, rate: 0.75, hold: 0.3 }),
  mother: (a, o) => a.one('thump', { ...o, vol: o.vol * 1.2, rate: 0.95 }),
  marble: (a, o) => a.one('glass', o),
  scissors: (a, o) => a.one('shear', { ...o, hold: 0.4 }),
  thimble: (a, o) => a.one('thimble', o),
  metronome(a, o) {
    a.one('knock', { ...o, vol: o.vol * 1.2 });
    a.one('tick', { ...o, rate: 0.7 });
  },
};

export const piano = {
  meets: {
    metronome: (a, x, z) => a.one('gears', { vol: 0.3, rate: 0.7, x, z }),
  },
  lands: {
    key: (a, x, z) => run(a, 'pin', 2, { gap: 0.09, vol: 0.4, rate: 0.6, x, z }),
    cushion(a, x, z) {
      a.one('thump', { vol: 0.5, rate: 1.3, x, z });
      run(a, 'pin', 3, { after: 0.02, gap: 0.023, vol: 0.15, x, z });
    },
    thimble(a, x, z) {
      a.one('thimble', { vol: 0.34, rate: 0.9, hold: 0.09, x, z });
      a.one('lead', { vol: 0.34, x, z });
      run(a, 'pin', 4, { after: 0.02, gap: 0.023, vol: 0.2, loose: 0.2, x, z });
    },
    bunny: soft,
    moth: soft,
    mother(a, x, z) {
      a.one('thump', { vol: 0.75, rate: 0.62, x, z });
      a.one('air', { at: a.now + 0.03, vol: 0.42, rate: 0.7, x, z });
    },
    cymbal(a, x, z) {
      a.one('shear', { vol: 0.34, rate: 0.62, hold: 0.25, x, z });
      a.one('thump', { vol: 0.35, rate: 1.2, x, z });
    },
    bobbin: (a, x, z) => run(a, 'biteWood', 2, { gap: 0.09, vol: 0.45, swell: -0.23, x, z }),
    fork(a, x, z) {
      a.one('thump', { vol: 0.3, x, z });
      struck.fork(a, { vol: 0.42, x, z });
    },
    bell(a, x, z) {
      a.one('thump', { vol: 0.55, x, z });
      struck.bell(a, { vol: 0.42, x, z });
    },
    marble(a, x, z) {
      a.one('glass', { vol: 0.55, rate: 0.72, x, z });
      a.one('thump', { vol: 0.62, x, z });
      a.one('glass', { at: a.now + 0.15, vol: 0.24, rate: 0.75, x, z });
      a.one('glass', { at: a.now + 0.23, vol: 0.12, rate: 0.76, x, z });
    },
    scissors: clatter,
    metronome: clatter,
  },
  falls: {
    // Only a trap ends these two, so their own small noises wait for the chord to be heard first.
    cushion: (a, x, z) => a.one('whip', { at: a.now + 0.15, vol: 0.3, x, z, rank: 2 }),
    key(a, x, z) {
      // running down: each tick later than the last, over 0.6 s
      [0, 0.06, 0.15, 0.27, 0.43, 0.6].forEach((after, i) =>
        a.one('tick', { at: a.now + 0.15 + after, vol: 0.5 - i * 0.05, rate: 1.6 - i * 0.12, x, z, rank: 2 }),
      );
    },
    thimble(a, x, z) {
      a.one('thimble', { vol: 0.5, rate: 0.85, x, z, rank: 2 });
      scatter(a, 'pin', 6, { after: 0.08, long: 0.6, vol: 0.3, x, z });
      settle(a, 'thimble', 7, {
        after: 0.2,
        gap: 0.17,
        quicken: 0.2,
        vol: 0.24,
        fade: 0.84,
        rate: 1.05,
        hold: 0.07,
        x,
        z,
      });
    },
    marble(a, x, z) {
      a.one('glass', { vol: 0.7, rate: 0.8, x, z, rank: 2 });
      settle(a, 'glass', 7, { after: 0.16, gap: 0.2, quicken: 0.26, vol: 0.4, fade: 0.72, rate: 0.95, x, z });
    },
    /** Dropped plates, going round and round on their edges. */
    cymbal(a, x, z) {
      a.one('shear', { vol: 0.42, rate: 0.55, hold: 0.6, x, z, rank: 2 });
      settle(a, 'thimble', 9, {
        after: 0.35,
        gap: 0.2,
        quicken: 0.2,
        vol: 0.26,
        fade: 0.86,
        rate: 0.62,
        hold: 0.09,
        x,
        z,
      });
    },
    /** Its wings come down one after another. */
    moth(a, x, z) {
      a.one('air', { vol: 0.32, rate: a.vary(0.1) * 1.4, x, z, rank: 2 });
      scatter(a, 'step', 4, { after: 0.35, long: 0.8, vol: 0.14, x, z });
    },
    /** All that dust, let go at once, and then what she had been keeping in it. */
    mother(a, x, z) {
      a.one('thump', { vol: 0.7, rate: 0.7, x, z, rank: 3 });
      a.one('air', { vol: 0.6, rate: 0.55, x, z, rank: 3 });
      a.one('air', { at: a.now + 0.12, vol: 0.4, rate: 0.9, x, z, rank: 2 });
      settle(a, 'biteWood', 5, { after: 0.4, gap: 0.16, quicken: 0.26, vol: 0.32, fade: 0.76, rate: 1.5, x, z });
      a.one('pin', { at: a.now + 0.62, vol: 0.4, rate: 0.7, x, z });
    },
    /** Lint goes with a puff and nothing more. */
    bunny(a, x, z) {
      a.one('air', { vol: 0.3, rate: a.vary(0.12) * 1.8, x, z, rank: 2 });
      a.one('thump', { vol: 0.2, rate: 2.2, x, z });
    },
    bobbin: (a, x, z) =>
      settle(a, 'biteWood', 4, { after: 0.12, gap: 0.13, quicken: 0.3, vol: 0.35, fade: 0.76, rate: 1.2, x, z }),
    fork: (a, x, z) => a.one('shear', { at: a.now + 0.14, vol: 0.44, rate: 1.3, fall: 4, x, z }),
    bell(a, x, z) {
      a.one('thimble', { at: a.now + 0.15, vol: 0.55, rate: 0.48, x, z, rank: 2 });
      a.one('lead', { at: a.now + 0.4, vol: 0.3, x, z });
    },
    scissors(a, x, z) {
      a.one('snip', { vol: 0.5, rate: 0.8, x, z, rank: 2 });
      a.one('shear', { at: a.now + 0.16, vol: 0.5, rate: 0.72, x: x - 1, z, rank: 2 });
      a.one('shear', { at: a.now + 0.33, vol: 0.38, rate: 0.93, x: x + 2, z });
      scatter(a, 'pin', 3, { after: 0.42, long: 0.35, vol: 0.3, x, z });
    },
    metronome(a, x, z) {
      const at = a.now;
      a.one('crack', { vol: 0.95, x, z, rank: 3 });
      a.one('clunk', { at: at + 0.22, vol: 0.7, x, z, rank: 3 });
      a.one('gears', { at: at + 0.3, vol: 0.5, x, z, rank: 3 });
      a.one('crack', { at: at + 0.7, vol: 0.55, rate: 0.75, x: x + 3, z, rank: 3 });
      a.one('thump', { at: at + 0.72, vol: 0.8, x, z, rank: 3 });
      a.one('shear', { at: at + 1.05, vol: 0.3, rate: 0.6, x: x - 4, z, rank: 2 });
      scatter(a, 'pin', 9, { after: 0.5, long: 1.5, vol: 0.36, x, z });
    },
  },
  struck,
  shrugs: {
    scissors(a, x, z) {
      a.one('shear', { vol: 0.34, rate: 0.9, hold: 0.25, x, z });
      a.one('lead', { vol: 0.3, x, z });
    },
    bell: (a, x, z) => a.one('thimble', { vol: 0.35, rate: 0.55, hold: 0.05, x, z }),
    metronome(a, x, z) {
      a.one('knock', { vol: 0.4, x, z });
      a.one('tick', { vol: 0.3, rate: 0.8, x, z });
    },
  },
  events: {
    /** The lid comes off a captain: a cork, and a smaller, higher salute each time. */
    hatch(a, { x, z, enemy }, W) {
      const f = W.enemies.find(o => o.id === enemy);
      const root = f?.nest ? 57 : 69;
      a.one('thup', { vol: 0.7, rate: 1.7, x, z, rank: 3 });
      a.one('thimble', { at: a.now + 0.04, vol: 0.5, rate: f?.nest ? 1.2 : 1.7, x, z, rank: 2 });
      [0, 2, 4].forEach((k, i) =>
        a.note('felt', above(root, k), {
          at: a.now + 0.1 + i * 0.08,
          vol: 0.28,
          lp: 5000,
          hold: 0.2,
          x,
          z,
          lane: 'tell',
        }),
      );
    },
    /** Shop! */
    service(a, { x, z }) {
      for (let i = 0; i < 5; i++)
        a.note('felt', above(86, 0), {
          at: a.now + i * 0.085,
          vol: 0.3 - i * 0.03,
          lp: 9000,
          hold: 0.5,
          x,
          z,
          lane: 'tell',
        });
      a.one('shear', { vol: 0.4, rate: 1.9, hold: 0.5, x, z, rank: 3 });
    },
    /** From the top, and faster. */
    movement(a, { x, z }) {
      run(a, 'tick', 4, { gap: 0.15, vol: 0.55, rate: 1.4, ...tell(x, z, 3) });
      a.note('felt', above(50, 0), { at: a.now + 0.6, vol: 0.4, lp: 4000, hold: 0.8, x, z, lane: 'tell' });
    },
    boing(a, { x, z }) {
      a.one('spang', { vol: 0.4, rate: 0.62, hold: 0.35, x, z, rank: 2 });
      a.one('thump', { vol: 0.45, rate: 1.4, x, z, rank: 2 });
    },
    /** Swallowed. */
    eaten(a, { x, z }) {
      a.one('thump', { vol: 0.5, rate: 1.5, x, z, rank: 3 });
      a.one('thump', { at: a.now + 0.13, vol: 0.6, rate: 0.9, x, z, rank: 3 });
      a.one('air', { vol: 0.35, rate: 1.7, x, z, rank: 2 });
    },
    /** Two plates meeting: the smack, the wash over it, and the floor. */
    crash(a, { x, z }) {
      const loud = tell(x, z, 3);
      a.one('shear', { ...loud, vol: 0.75, rate: 0.5, hold: 0.9 });
      a.one('shear', { ...loud, at: a.now + 0.02, vol: 0.45, rate: 0.78, hold: 0.6 });
      a.one('glass', { ...loud, vol: 0.3, rate: 0.55 });
      a.one('thump', { ...loud, vol: 0.5, rate: 0.9 });
      a.mixer.clear(3000, 0.35, 8, 2);
      a.score.stir(0.2);
    },
    /** Through a wire it is short and bright. On nothing, two big blades knock together. */
    snip(a, { string, x, z }) {
      const [vol, rate] = string ? [0.6, 1.35] : [0.45, 0.8];
      a.one('snip', { ...tell(x, z), vol, rate: rate * a.vary(0.04) });
      a.mixer.clear(2600, 0.2, 8, 2);
    },
    /** The wrong answer: lead sinking into stuffing. */
    stick(a, { x, z }) {
      if (a.apart('stick', 0.03)) a.one('thup', { vol: 0.35, rate: 0.7, x, z });
    },
    puff(a, { x, z }) {
      a.one('thump', { vol: 0.4, x, z });
      a.one('whip', { vol: 0.2, x, z });
    },
    /** The boss's key falling out. Where it lands is heard when it gets there. */
    key: (a, { x, z }) => run(a, 'tick', 3, { gap: 0.07, vol: 0.6, up: 0.3, ...tell(x, z) }),
    tick(a, { side = 0, phase = 1, enemy }) {
      const x = (a.enemies.get(enemy)?.x || 0) + (side > 0 ? 5 : -5);
      a.one(side > 0 ? 'tick' : 'tock', { vol: 0.74 + phase * 0.05, x, lane: 'tell', rank: 3 });
      a.mixer.clear(1300, 0.13);
    },
    jam(a, { enemy, string }) {
      const { x = 0, z = 0 } = a.enemies.get(enemy) || {};
      a.one('clunk', { vol: 0.85, x, z, rank: 3 });
      a.one('creak', { vol: 0.3, rate: 0.5, x, z });
      // The escapement goes on trying, a tooth at a time: nothing of yours sounds like that, and what it has caught on is a wire you hold.
      run(a, 'tick', 4, { after: 0.09, gap: 0.075, vol: 0.3, fade: 0.9, rate: 0.7, up: -0.05, ...tell(x, z) });
      const strained = { vol: 0.38, fall: -3, tau: 0.25, lp: 2500, hold: 0.9, x, z, lane: 'wire', rank: 3, grit: 0.5 };
      a.speak(string, a.note('wire', a.deep(string), strained));
      a.mixer.dip(0.4, 0.6);
    },
    open(a, { x, z }) {
      run(a, 'creak', 3, { gap: 0.035, vol: 0.3, rate: 1.9, up: 0.25, x, z });
      // In the lane for warnings, or it would be held down with everything it is meant to be heard over.
      a.one('slab', { ...tell(x, z, 3), at: a.now + 0.13, vol: 0.62 });
      a.one('gears', { at: a.now + 0.16, vol: 0.55, x, z, rank: 2 });
      a.mixer.clear(3000, 0.25, 6, 2);
      a.mixer.dip(0.5, 0.4);
      a.score.stir(0.5);
    },
    /** Timber. Going over, and not on purpose if it was a wire that did it. */
    topple(a, { x, z, oops }) {
      run(a, 'creak', 5, { gap: 0.06, vol: 0.55, swell: 0.06, rate: oops ? 1.7 : 1.1, up: -0.12, ...tell(x, z, 3) });
      a.mixer.clear(500, 0.35, 8, 3); // creaking timber lies just where the wires do
      if (oops) a.one('spang', { vol: 0.4, rate: 0.8, x, z, rank: 2 });
    },
    slam(a, { x, z, feet }) {
      a.one('slab', { vol: feet ? 0.7 : 1, rate: feet ? 0.9 : 0.7, x, z, rank: 3 });
      a.one('thump', { vol: 0.9, rate: 0.55, x, z, rank: 3 });
      a.one('gears', { at: a.now + 0.05, vol: 0.5, rate: 0.8, x, z, rank: 2 });
      if (feet) return;
      a.one('crack', { vol: 0.6, rate: 0.8, x, z, rank: 2 });
      scatter(a, 'pin', 6, { after: 0.15, long: 0.8, vol: 0.3, x, z });
      a.mixer.dip(0.4, 0.4);
      a.mixer.clear(700, 0.25, 9, 3);
    },
  },
  lasting: {
    thimble(a, f, was, dt, seen) {
      if (paced(seen, 0.3)) {
        seen.gone = -a.dice() * 0.12;
        a.one('pin', { vol: 0.09 + a.dice() * 0.07, rate: a.vary(0.12), x: f.x, z: f.z, rank: 0 });
      }
      // Tipping back to spit.
      if (f.mode !== 'aim' || was === 'aim') return;
      a.mixer.clear(2600, 0.32);
      lean(a, f, 0.7);
    },
    /** Squashing down before it puffs: the thimble's warning, an octave lower. */
    cushion(a, f, was) {
      if (f.mode !== 'squash' || was === 'squash') return;
      a.mixer.clear(1300, 0.32);
      lean(a, f, 0.35);
    },
    /** It ticks as it runs, so you hear it tiring. */
    key(a, f, was, dt, seen) {
      if (f.mode !== 'run') seen.gone = 0;
      else if (seen.gone > 0.8) {
        seen.gone %= 0.8; // never a burst to catch up
        a.one('tick', { vol: 0.12, x: f.x, z: f.z, rank: 0 });
      }
    },
    /** Paws: barely there, but for the one gathering itself to jump at you. */
    bunny(a, { mode, pounce, size, x, z }, was) {
      if (mode === was) return;
      if (mode === 'wind' && pounce) {
        a.mixer.clear(1300, 0.3);
        run(a, 'thump', 3, { gap: 0.13, vol: 0.3, swell: 0.08, rate: 1.5, up: 0.25, x, z, lane: 'tell' });
      } else if (mode === 'sit' && was === 'leap')
        a.one('step', { vol: 0.08 + 0.05 * size, rate: a.vary(0.12) * (1.5 - 0.25 * size), x, z, rank: 0 });
    },
    /** Wings, quickening when it draws back to dive. What it does to a string, the string says for itself. */
    moth(a, { mode, x, z }, was) {
      if (mode === was) return;
      if (mode === 'wind') {
        a.mixer.clear(1500, 0.3);
        for (let i = 0; i < 6; i++)
          a.one('air', {
            at: a.now + i * (0.12 - i * 0.008),
            vol: 0.14 + i * 0.05,
            rate: 2 + i * 0.12,
            x,
            z,
            lane: 'tell',
          });
      } else if (mode === 'chew') a.one('biteWood', { vol: 0.24, rate: 1.7, x, z, rank: 2 });
      else if (mode === 'reel' || mode === 'sit') a.one('thump', { vol: 0.26, rate: 1.7, x, z });
    },
    /** Opening: a hiss that climbs until the plates meet. */
    cymbal(a, { mode, x, z }, was) {
      if (mode === was || mode !== 'aim') return;
      a.mixer.clear(2600, 0.5);
      run(a, 'shear', 5, { gap: 0.17, vol: 0.12, swell: 0.05, rate: 0.7, up: 0.13, hold: 0.12, x, z, lane: 'tell' });
    },
    /** She fills up in three long gulps, each deeper. Then one breath after another. */
    mother(a, { mode, draw, x, z }, was, dt, seen) {
      if (mode === 'aim' && was !== 'aim') {
        a.mixer.clear(900, 0.6);
        run(a, 'air', 3, { gap: 0.28, vol: 0.2, swell: 0.1, rate: 1.1, up: -0.15, x, z, lane: 'tell' });
      }
      if (mode !== 'breathe') return;
      seen.breath = (was === mode ? seen.breath : 0) - dt;
      if (seen.breath > 0) return;
      seen.breath = BREATH;
      a.one('air', { vol: 0.2 + 0.24 * draw, rate: a.vary(0.08) * (0.62 + 0.3 * draw), x, z, lane: 'tell' });
    },
    scissors(a, { mode, x, z }, was, dt, seen) {
      if (paced(seen, 1)) a.one('shear', { vol: 0.12, rate: 1.5 * a.vary(), hold: 0.05, x, z });
      if (mode !== 'open' || was === 'open') return;
      a.one('blades', { ...tell(x, z), vol: 0.46 });
      a.mixer.clear(4200, 0.3, 6, 2);
    },
    // A spool unwinds, tines ring, the bell sounds lower before its broad fan.
    bobbin(a, { mode, x, z }, was) {
      if (mode !== 'aim' || was === 'aim') return;
      // In three tugs. One long whirr is your own reel running out.
      run(a, 'zip', 3, { gap: 0.085, vol: 0.9, rate: 0.8, up: 0.12, hold: 0.035, ...tell(x, z) });
      a.mixer.clear(1500, 0.26, 8, 2);
    },
    fork(a, { mode, x, z }, was) {
      if (mode !== 'aim' || was === 'aim') return;
      a.one('shear', { ...tell(x, z), vol: 0.48, rate: 1.3 });
      a.mixer.clear(1500, 0.26, 8, 2);
    },
    bell(a, { mode, clapper, x, z }, was) {
      if (mode !== 'aim' || was === 'aim') return;
      a.one('thimble', { ...tell(x, z), vol: 0.6, rate: clapper ? 0.85 : 0.55, hold: 0.45 });
      a.mixer.clear(800, 0.26, 8, 2);
    },
    /** Rolling at you is louder than rolling. */
    marble(a, { held, x, z }, was, dt, seen, { player }) {
      if (held || seen.went >= 1) return;
      const dx = player.x - x;
      const dz = player.z - z;
      const near = 1 - clamp(Math.sqrt(dx * dx + dz * dz) / 12);
      a.lasting.roll(clamp(seen.went / Math.max(dt, 1e-3) / 9, 0, 1.3) * (0.75 + 0.5 * near), x);
    },
    metronome(a, f, was, dt, seen) {
      const { mode, hp, phase, side, x, z } = f;
      a.lasting.swing(clamp(Math.abs(f.armV || 0) / 3));
      if (mode === 'enter') a.lasting.roll(0.24, x); // walnut feet dragging over spruce
      // A gear drops out of the open case. The blow that ends a phase shuts it in the same tick, so `was` counts too.
      const gears = Math.ceil(hp / GEAR);
      if (gears < seen.gears && (mode === 'open' || was === 'open'))
        run(a, 'pin', seen.gears - gears, { gap: 0.07, vol: 0.3, rate: 0.7, x, z });
      seen.gears = gears;
      if (was === 'enter' && mode !== 'enter') {
        a.one('clunk', { vol: 0.6, rate: 0.8, x, z });
        a.one('thump', { vol: 0.6, x, z });
      }
      if (mode === 'open' && (seen.cog = (seen.cog || 0) + dt) > COG) {
        // the escapement, naked
        seen.cog = 0;
        const beat = (seen.teeth = (seen.teeth ?? -1) + 1) % 4;
        a.one('pin', { vol: beat ? 0.13 : 0.24, rate: 0.62 + beat * 0.05, x, z });
      }
      // The arm draws back before every stroke, and you can hear the spring take it.
      const cocked = mode === 'sweep' && f.resting && f.rest > (BEAT[phase]?.rest ?? 1e9) - COCKED;
      if (cocked && !seen.cocked) {
        a.mixer.clear(1100, 0.4, 14, 7);
        run(a, 'creak', 4, {
          gap: 0.1,
          vol: 0.8,
          swell: 0.05,
          rate: 1.05,
          up: 0.14,
          ...tell(x + (side ? -6 : 6), z),
        });
      }
      seen.cocked = cocked;
    },
  },
  stings: {
    mother: { from: 38, steps: [0, 1, 0, 3], gap: 0.13 }, // short of breath
    metronome: { from: 38, steps: [0, 0, 0, 5], gap: 0.25 }, // in time, naturally
  },
  score: {
    roots: [26, 26, 34, 34, 31, 31, 33, 33], // D, B flat, G, A: all of them sit under D minor pentatonic
    run: [38, 45, 50, 45, 53, 45, 50, 48],
    tune: [
      62, 0, 65, 0, 69, 0, 67, 0, 65, 0, 62, 60, 62, 0, 0, 0, 74, 0, 69, 0, 72, 0, 69, 67, 65, 0, 67, 65, 62, 0, 0, 0,
    ],
    tempo: [63, 76, 92, 104],
    roll: { with: ['thump', 'thup'], rate: 1.15, vol: 0.2, gap: 0.13, quicken: 0.07 }, // felt mallets on the case
    carry: { note: 1, bows: 1, last: 1 },
  },
};
