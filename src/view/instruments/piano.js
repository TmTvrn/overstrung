/** What is seen of the workshop besides its photographs. The shape of this is in ./index.js. */
import { SIZE } from '../../shared/arena.js';
import { DOWN } from '../camera.js';
import { AMBER, BRASS, GLASS, GOLD, PALE, cols } from '../colours.js';
import { bolt, gear } from '../effects/ammo.js';
import { Bobbin, Fork, Bell } from '../characters/piano/workbench.js';
import { spool, tuningFork, handbell } from '../characters/piano/workbench-model.js';
import { Thimble } from '../characters/piano/thimble.js';
import { Marble, onFront } from '../characters/piano/marble.js';
import { Scissors } from '../characters/piano/scissors.js';
import { Cushion } from '../characters/piano/pincushion.js';
import { Bunny } from '../characters/piano/bunny.js';
import { Moth } from '../characters/piano/moth.js';
import { moth } from '../characters/piano/moth-model.js';
import { dustBunny } from '../characters/piano/bunny-model.js';
import { Cymbal } from '../characters/piano/cymbal.js';
import { cymbals } from '../characters/piano/cymbal-model.js';
import { Mother } from '../characters/piano/mother.js';
import { dustMother } from '../characters/piano/mother-model.js';
import { Key } from '../characters/piano/key.js';
import { Metronome } from '../characters/piano/metronome.js';

export const piano = {
  looks: {
    soundboard: { gloss: 1, shade: [0.17, 0.2, 0.27], beam: [1, 0.62, 0.3], metal: [1, 0.66, 0.28], cheer: 3.2 },
    hammers: { gloss: 0, shade: [0.24, 0.3, 0.27], beam: [0.9, 0.8, 0.5], metal: [1, 0.76, 0.36], cheer: 1.6 },
    keys: { gloss: 1, shade: [0.24, 0.22, 0.25], beam: [0.34, 0.55, 1], metal: [1, 0.74, 0.38], cheer: 4.2, hop: 0 },
    pedals: {
      gloss: 0.35,
      shade: [0.27, 0.27, 0.27],
      beam: [0.5, 0.85, 0.75],
      metal: [1, 0.62, 0.36],
      cheer: 3.4,
      hop: 0,
    },
    concert: { gloss: 1.8, shade: [0.32, 0.22, 0.22], beam: [1, 0.72, 0.45], metal: [1, 0.66, 0.24], cheer: 1.6 },
    // The same places by another light, for the last fight in them.
    'keys-finale': { gloss: 1, shade: [0.2, 0.19, 0.26], beam: [0, 0, 0], metal: [1, 0.66, 0.26], cheer: 3.4, hop: 0 }, // the candle is on the other side
    'concert-finale': {
      gloss: 1.8,
      shade: [0.24, 0.24, 0.42],
      beam: [2.2, 2.1, 1.9],
      metal: [1, 0.76, 0.42],
      cheer: 1.8,
    },
  },
  roles: {
    bobbin: { Act: Bobbin, ready: 3, build: spool, look: { edge: 0.54 } },
    fork: { Act: Fork, ready: 3, build: tuningFork, look: { edge: 0.42 } },
    bell: { Act: Bell, ready: 1, build: handbell, look: { edge: 0.48 } },
    thimble: { Act: Thimble, ready: 6 },
    marble: { Act: Marble, look: { glass: true }, eye: onFront, ready: 3 },
    scissors: { Act: Scissors, ready: 2 },
    cushion: { Act: Cushion, ready: 2 },
    bunny: { Act: Bunny, ready: 6, build: dustBunny, look: { edge: 0.22 } },
    moth: { Act: Moth, ready: 3, build: moth, look: { edge: 0.3 } },
    cymbal: { Act: Cymbal, ready: 2, build: cymbals, look: { edge: 0.2 } },
    mother: { Act: Mother, ready: 1, build: dustMother, look: { edge: 0.24 } },
    key: { Act: Key, ready: 1, off: 'metronome' }, // no model of its own: the one in the case
    metronome: { Act: Metronome, look: { front: 0.12 }, ready: 1, alone: true },
  },
  breakups: {
    /* not a creature: the one gear the open Metronome drops for each quarter of what it has left to lose */
    gear: { out: 4, up: 7, spill: [['gear', 1, 1.5]], from: 2.2, tall: 0, ready: 8 },
    bobbin: { out: 5, up: 7, spill: [['gear', 2, 1.1]], from: 0.85, tall: 0.2 },
    fork: { out: 5, up: 8, spill: [['screwbit', 2, 1.2]], from: 0.6, tall: 0.3 },
    bell: { out: 6, up: 8, spill: [['gear', 4, 1.6]], from: 1, tall: 0.8 },
    thimble: { out: 6, up: 8, spill: [['shot', 3, SIZE.shot]], from: 0.9, tall: 0 },
    marble: { glass: '#2f7f6a' },
    scissors: { out: 6, up: 9, spill: [['screwbit', 1, 1.4]], from: 0.8, tall: 0.6 },
    cushion: { out: 5, up: 7, spill: [['chip', 6, 1.2]], from: 0.6, tall: 0.4 },
    bunny: { out: 3, up: 6, spill: [['chip', 1, 0.5]], from: 0.5, tall: 0 },
    moth: { out: 3, up: 7, spill: [['chip', 2, 0.6]], from: 1, tall: 0.3 },
    mother: {
      out: 6,
      up: 10,
      spill: [
        ['chip', 7, 1.2],
        ['screwbit', 2, 1.1],
        ['spring', 1, 0.8],
      ],
      from: 0.8,
      tall: 1.2,
    },
    cymbal: { out: 6, up: 9, spill: [['screwbit', 2, 1.3]], from: 0.8, tall: 0.4 },
    key: { out: 0.6, up: 3, spill: [['chip', 2, 1]], from: 0.5, tall: 0 }, // falls where it was
    metronome: {
      out: 7,
      up: 11,
      spill: [
        ['gear', 7, 1.6],
        ['spring', 3, 1.7],
        ['screwbit', 6, 1.5],
        ['chip', 12, 1.7],
      ],
      from: 0.8,
      tall: 4,
    },
  },
  ammo: { bolt, gear },
  lies: { scissors: 1.6, bobbin: 1.6, fork: 1.6, bell: 2.3, bunny: 0.7, moth: 0.9, cymbal: 2, mother: 3 },
  deaths: {
    marble(effects, e) {
      effects.flecks(e.x, 1, e.z, 46, 9, e.dir, 2.2, GLASS, -1);
      effects.flecks(e.x, 0.9, e.z, 18, 4, 0, Math.PI, GLASS, -1);
    },
    scissors(effects, e) {
      effects.splinters(e.x, e.z, 8, 6, Math.cos(e.dir), Math.sin(e.dir));
      effects.fan(e.x, 1.4, e.z, e.dir, 1.2, 16, 14, 0.4);
    },
  },
  gels: cols('#ffb25e', '#ff6a3a', '#ffe0a0'),
  // Gold leaf, and velvet.
  confetti: {
    tones: cols('#ffd98a', '#e3b45c', '#a8201c', '#7a1414'),
    metal: 0.7,
    rough: 0.34,
    long: 0.2,
    wide: 0.1,
    falls: 3.4,
  },
  stage: {
    snip({ lights }, e) {
      lights.flash(e.x, 1, e.z, 1.6, 0.14, AMBER);
    },
    eaten({ camera }) {
      camera.shove(DOWN, 2.5);
    },
    /** One comes out of another. */
    hatch({ lights, camera }, e) {
      camera.breath.v += 0.5;
      lights.flash(e.x, 1.6, e.z, 4, 0.35, PALE);
    },
    service({ lights, camera }, e) {
      lights.flash(e.x, 2, e.z, 4, 0.5, GOLD);
      camera.rattle(0.35);
    },
    movement({ lights, camera }, e) {
      lights.flash(e.x, 2, e.z, 5, 0.5, AMBER);
      camera.shove(DOWN, 3);
    },
    boing({ camera }) {
      camera.shove(DOWN, 1.6);
    },
    tick({ camera }, e) {
      camera.shove(0, (e.side || 1) * 0.8);
    },
    open({ lights, camera }, e) {
      lights.flash(e.x, 2, e.z + 2.6, 6, 0.6, GOLD);
      camera.shove(DOWN, 6);
      camera.rattle(0.75);
    },
    jam({ camera }) {
      camera.shove(0, 4);
      camera.rattle(0.4);
    },
    /** The case, all of it, flat on the floor. */
    slam({ lights, camera }, e) {
      camera.shove(DOWN, e.feet ? 6 : 10);
      camera.rattle(e.feet ? 0.7 : 1);
      camera.breath.v -= 1.2;
      lights.flash(e.x, 1.4, e.z, 5, 0.4, GOLD);
    },
    topple({ camera }) {
      camera.breath.v += 1.1;
    },
  },
  effects: {
    snip(effects, e) {
      effects.flash(e.x, 0.8, e.z, 0.8, 0.8, 0.07);
      effects.sparks(e.x, e.z, 10, 6);
    },
    hatch(effects, e) {
      effects.flash(e.x, 1.2, e.z, 1.7, 0.9, 0.12);
      effects.sparks(e.x, e.z, 22, 9, 0, 0, 1.6);
      effects.smoke(e.x, e.z, 6, 2.6, 0.4, 0.6, 0.1);
    },
    service(effects, e) {
      for (let i = 0; i < 12; i++) effects.gust(e.x, e.z, (i / 12) * Math.PI * 2, 0.2, 1, 7, 0.5, 0.08);
      effects.sparks(e.x, e.z, 14, 8, 0, 0, 1.4);
    },
    boing(effects, e) {
      effects.smoke(e.x, e.z, 7, 3, 0.1, 0.5, 0.1);
    },
    /** The case bursts: brass filings spray out of the works, the door throws a skirt of dust along the boards, and what was packed in there keeps trickling. */
    open(effects, e) {
      const x = e.x,
        z = e.z + 2,
        out = Math.PI / 2;
      effects.flash(x, 2, z, 2.6, 1, 0.16);
      effects.fan(x, 2.4, z, out, 0.9, 34, 15, 0.55);
      effects.flecks(x, 2.2, z, 26, 8, out, 1, BRASS);
      effects.splinters(x, z, 14, 7, 0, 1);
      effects.gust(x, z, out, 1.35, 12, 6, 0.65, 0.12);
      for (let i = 1; i < 7; i++) {
        effects.wait = i * 0.11;
        effects.flecks(x + (i % 3) - 1, 2.6, z - 0.2, 5, 2.6, out, 1.2, BRASS);
        effects.fan(x, 2.4, z - 0.2, out, 1.1, 3, 6, 0.4);
      }
    },
    jam(effects, e) {
      if (e.x === undefined) return;
      effects.flash(e.x, 0.8, e.z, 1.2, 0.8, 0.1);
      effects.sparks(e.x, e.z, 16, 8);
      effects.smoke(e.x, e.z, 3, 2, 0.2, 0.4, 0.09);
    },
    slam(effects, e) {
      const long = e.feet ? 0 : 6.6,
        c = Math.cos(e.dir),
        s = Math.sin(e.dir);
      effects.splinters(e.x, e.z, e.feet ? 6 : 18, 7, 0, 0);
      for (let i = 0; i <= 6; i++) {
        const at = (i / 6 - 0.5) * long,
          x = e.x + c * at,
          z = e.z + s * at;
        // out from under it, to both sides
        for (const side of [-1, 1]) {
          effects.gust(x - s * side * 1.6, z + c * side * 1.6, e.dir + (side * Math.PI) / 2, 0.5, 2, 6.5, 0.7, 0.12);
          if (e.feet) break;
        }
        effects.smoke(x, z, 2, 4.2, 0.15, 0.7, 0.12);
      }
    },
    topple(effects, e) {
      effects.smoke(e.x, e.z, 5, 2, 0.1, 0.5, 0.09);
    },
  },
};
