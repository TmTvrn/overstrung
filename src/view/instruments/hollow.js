/** What is seen of a van besides its photographs. The shape of this is in ./index.js. */
import * as THREE from 'three';
import { HEIGHT } from '../../shared/arena.js';
import { DOWN } from '../camera.js';
import { BRASS, GLASS, col, cols } from '../colours.js';
import { GLEAM } from '../effects/sprites.js';
import { Amp } from '../characters/hollow/amp.js';
import { combo } from '../characters/hollow/amp-model.js';
import { Dice } from '../characters/hollow/dice.js';
import { fuzzyDie } from '../characters/hollow/dice-model.js';
import { Fuzz } from '../characters/hollow/fuzz.js';
import { pileShape, stompToad } from '../characters/hollow/fuzz-model.js';
import { Jack } from '../characters/hollow/jack.js';
import { plug } from '../characters/hollow/jack-model.js';
import { Valve } from '../characters/hollow/valve.js';
import { glassValve } from '../characters/hollow/valve-model.js';
import { Wah } from '../characters/hollow/wah.js';
import { rocker } from '../characters/hollow/wah-model.js';

const AMBER = col('#ff8a30'),
  ARC = col('#7fc4ff'),
  GOLD = col('#ffc060'),
  CHERRY = cols('#d8485e', '#f7d9cf', '#2f9d96'),
  GREEN = cols('#5fb52e', '#e8eef2'),
  CREAM = cols('#fff0cc', '#2fa39a', '#e9b35c'),
  EMBER = new THREE.Color(1, 0.42, 0.12),
  CLEAR = col('#ffd9b4'),
  SILVER = col('#eef4f7'),
  turn = new THREE.Quaternion(),
  euler = new THREE.Euler();

export const hollow = {
  looks: {
    cutaway: { gloss: 0.6, shade: [0.28, 0.22, 0.22], beam: [1, 0.58, 0.28], metal: [1, 0.86, 0.62], cheer: 1.8 },
    trapeze: { gloss: 0.4, shade: [0.26, 0.28, 0.36], beam: [0.9, 0.45, 0.4], metal: [0.95, 0.95, 0.9], cheer: 1.8 },
    shag: { gloss: 0, shade: [0.26, 0.2, 0.4], beam: [1, 0.5, 0.4], metal: [1, 0.7, 0.3], cheer: 2.4 },
  },
  roles: {
    valve: { Act: Valve, ready: 5, build: glassValve, look: { edge: 0.42 } },
    dice: { Act: Dice, ready: 2, build: fuzzyDie, look: { edge: 0.3 } },
    jack: { Act: Jack, ready: 3, build: plug, look: { edge: 0.42 } },
    wah: { Act: Wah, ready: 1, build: rocker, look: { edge: 0.34 } },
    fuzz: { Act: Fuzz, ready: 2, build: stompToad, look: { edge: 0.36 } },
    amp: { Act: Amp, ready: 1, build: combo, look: { edge: 0.3 } },
  },
  breakups: {
    valve: { out: 7, up: 9, spill: [['chip', 3, 0.7]], from: 0.8, tall: 0.6 },
    dice: { out: 4, up: 8, spill: [['shot', 6, 0.42]], from: 0.9, tall: 0.4 },
    jack: { out: 6, up: 8, spill: [['screwbit', 2, 1.1]], from: 0.7, tall: 0.3 },
    wah: {
      out: 6,
      up: 9,
      spill: [
        ['shot', 6, 0.42],
        ['spring', 1, 1],
        ['screwbit', 3, 1.2],
      ],
      from: 0.8,
      tall: 0.8,
    },
    fuzz: { out: 5, up: 8, spill: [['screwbit', 2, 1.2]], from: 0.7, tall: 0.4 },
    amp: {
      out: 5,
      up: 9,
      spill: [
        ['spring', 3, 1.3],
        ['gear', 3, 1.1],
        ['screwbit', 5, 1.3],
        ['chip', 6, 1.3],
      ],
      from: 1,
      tall: 2,
    },
  },
  // Nobody throws this one. It is what a Fuzz sits in.
  oddments: { pile: { shape: pileShape, colour: col('#a02c5c'), metal: 0, rough: 1 } },
  lies: { valve: 0.9, jack: 1.4, dice: 3, wah: 3, fuzz: 1.7 },
  gels: cols('#ff7a2a', '#ff4fae', '#38d6c4', '#a45cff'),
  confetti: {
    tones: cols('#ff8a2a', '#ff5fa2', '#2fc0b4', '#ffe05c'),
    metal: 0,
    rough: 0.6,
    long: 0.22,
    wide: 0.16,
    falls: 3,
  }, // whatever was in the van
  stage: {
    valverush({ camera }, e) {
      camera.shove(e.dir ?? 0, 1);
    },
    valveburst({ lights, camera }, e) {
      lights.flash(e.x, 1.6, e.z, 7, 0.4, AMBER);
      camera.shove(DOWN, 4);
      camera.rattle(0.5);
    },
    diceshow({ camera }, e) {
      camera.shove(DOWN, 1 + e.n * 0.25);
    },
    dicetwin({ lights, camera }, e) {
      lights.flash(e.x, 2, e.z, 6, 0.6, ARC);
      camera.breath.v += 0.8;
      camera.rattle(0.35);
    },
    wahgulp({ camera }) {
      camera.shove(DOWN, 2.4);
    },
    dicesnag({ camera }) {
      camera.shove(DOWN, 3);
      camera.rattle(0.25);
    },
    jacklive({ lights, camera }, e) {
      lights.flash(e.x, 1, e.z, 4, 0.3, ARC);
      camera.rattle(0.2);
    },
    jackyank({ lights, camera }, e) {
      lights.flash(e.x, 1, e.z, 4, 0.25, ARC);
      camera.shove(DOWN, 3);
    },
    jacktrip({ camera }) {
      camera.shove(DOWN, 2);
    },
    wahwow({ camera }, e) {
      camera.shove(e.dir, 4.5);
      camera.rattle(0.35);
    },
    wahchoke({ camera }) {
      camera.shove(DOWN, 3);
      camera.rattle(0.3);
    },
    fuzzstamp({ lights, camera }, e) {
      lights.flash(e.x, 1, e.z, 3.5, 0.3, AMBER);
      camera.shove(DOWN, 3.5);
      camera.rattle(0.35);
    },
    ampstrum({ lights, camera }, e) {
      lights.flash(e.x, 1.6, e.z, 3.5, 0.25, GOLD);
      camera.shove(e.dir, 3);
      camera.rattle(0.2);
    },
    amphowl({ lights, camera }, e) {
      lights.flash(e.x, 1, e.z, 4, 0.3, AMBER);
      camera.rattle(0.4);
    },
    ampjolt({ lights, camera }, e) {
      lights.flash(e.toX, 2, e.toZ, 8, 0.5, GOLD);
      camera.shove(DOWN, 6);
      camera.rattle(0.7);
    },
    ampdive({ camera }) {
      camera.shove(-DOWN, 3);
    },
    ampopen({ camera }) {
      camera.shove(DOWN, 4);
      camera.rattle(0.3);
    },
    ampnote({ lights, camera }, e) {
      lights.flash(e.x, 2, e.z, e.last ? 12 : 3, e.last ? 1.2 : 0.3, GOLD);
      camera.breath.v += e.last ? 2 : 0.5;
      camera.rattle(e.last ? 0.9 : 0.1);
    },
  },
  effects: {
    valverush(effects, e) {
      effects.smoke(e.x, e.z, 5, 2.4, 0.3, 0.45, 0.1);
      effects.sparks(e.x, e.z, 10, 6);
    },
    valveburst(effects, e) {
      effects.flash(e.x, 1, e.z, e.reach * 0.75, 1.1, 0.14);
      effects.flecks(e.x, 1, e.z, 34, 9, 0, Math.PI, GLASS, -1);
      effects.sparks(e.x, e.z, 22, 11);
      // As far as it reaches, so that you learn how far that is.
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        effects.gust(e.x + Math.cos(a) * 0.6, e.z + Math.sin(a) * 0.6, a, 0.12, 1, e.reach * 2.9, 0.5, 0.14);
      }
    },
    dicethud(effects, e) {
      effects.smoke(e.x, e.z, 3, 1.8, 0.1, 0.36, 0.08);
    },
    diceshow(effects, e) {
      effects.smoke(e.x, e.z, 4, 2.2, 0.1, 0.42, 0.09);
      effects.flecks(e.x, 1.6, e.z, 4 + e.n * 2, 3, 0, Math.PI, CHERRY, 0);
    },
    diceflip(effects, e) {
      effects.flash(e.x, 1.6, e.z, 0.9, 0.7);
      effects.sparks(e.x, e.z, 8, 5);
    },
    dicetwin(effects, e) {
      for (let i = 0; i < 12; i++) effects.gust(e.x, e.z, (i / 12) * Math.PI * 2, 0.1, 1, 6, 0.6, 0.11);
      effects.flecks(e.x, 3, e.z, 40, 7, 0, Math.PI, CHERRY, 0);
    },
    wahgulp(effects, e) {
      effects.smoke(e.x, e.z, 7, 2.6, 0.5, 0.5, 0.12);
      effects.splinters(e.x, e.z, 4, 4);
    },
    wahspat(effects, e) {
      effects.gust(e.x, e.z, e.dir, 0.4, 6, 8, 0.5, 0.12);
    },
    fuzzgulp(effects, e) {
      effects.sparks(e.x, e.z, 5, 3);
    },
    fuzzburp(effects, e) {
      effects.gust(e.x, e.z, e.dir, 0.5, 7, 7, 0.6, 0.12);
      effects.fan(e.x, 1, e.z, e.dir, 0.5, 6, 8);
    },
    dicesnag(effects, e) {
      effects.flash(e.x, 0.9, e.z, 1, 0.7);
      effects.flecks(e.x, 0.9, e.z, 16, 5, 0, Math.PI, CHERRY, 0);
    },
    jackplug(effects, e) {
      effects.fan(e.x, 0.8, e.z, Math.atan2(-e.z, -e.x), 1.2, 8, 7);
    },
    jackrun(effects, e) {
      effects.gust(e.x, e.z, (e.dir ?? 0) + Math.PI, 0.7, 5, 3, 0.4, 0.09);
    },
    jacklive(effects, e) {
      effects.flash(e.x, 0.8, e.z, 1.2, 0.8);
      effects.sparks(e.x, e.z, 14, 8);
    },
    jackbite(effects, e) {
      effects.flash(e.x, 0.9, e.z, 0.9, 0.7);
      effects.sparks(e.x, e.z, 10, 7);
    },
    jackyank(effects, e) {
      effects.flash(e.x, 0.9, e.z, 1.3, 0.9);
      effects.sparks(e.x, e.z, 18, 9);
    },
    jacktrip(effects, e) {
      effects.smoke(e.x, e.z, 5, 2.6, 0.1, 0.45, 0.1);
      effects.sparks(e.x, e.z, 8, 5);
    },
    wahwow(effects, e) {
      effects.gust(e.x + Math.cos(e.dir) * 2, e.z + Math.sin(e.dir) * 2, e.dir, 0.8, 12, 7, 0.6, 0.12);
      effects.fan(e.x, 1, e.z, e.dir, 0.7, 10, 11, 0.3);
    },
    wahchoke(effects, e) {
      effects.flash(e.x, 1.2, e.z, 1.3, 0.7);
      effects.smoke(e.x, e.z, 7, 3, 0.8, 0.5, 0.12);
      effects.flecks(e.x, 1.2, e.z, 12, 6, 0, Math.PI, BRASS);
    },
    fuzzcroak(effects, e) {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        effects.gust(e.x + Math.cos(a), e.z + Math.sin(a), a, 0.1, 1, 6, 0.42, 0.12);
      }
    },
    fuzzstamp(effects, e) {
      effects.flash(e.x, 0.9, e.z, 1.5, 0.9, 0.12);
      effects.smoke(e.x, e.z, 7, 3.2, 0.1, 0.5, 0.1);
      effects.flecks(e.x, 0.6, e.z, 10, 5, 0, Math.PI, GREEN, 0);
    },
    fuzzhop(effects, e) {
      effects.smoke(e.x, e.z, 5, 2.4, 0.1, 0.45, 0.1);
    },
    ampstrum(effects, e) {
      const x = e.x + Math.cos(e.dir) * 1.8,
        z = e.z + Math.sin(e.dir) * 1.8;
      effects.flash(x, 1.3, z, 1.6, 0.8, 0.1);
      effects.gust(x, z, e.dir, 0.9, 9, 5, 0.5, 0.1);
    },
    amphowl(effects, e) {
      const x = Math.cos(e.dir),
        z = Math.sin(e.dir);
      for (let i = -3; i <= 3; i++) {
        const k = (i / 7) * e.long;
        effects.flash(e.x + x * k, 0.8, e.z + z * k, 0.7, 0.7);
        effects.sparks(e.x + x * k, e.z + z * k, 5, 8);
      }
    },
    ampwired(effects, e) {
      effects.flash(e.x, 0.9, e.z, 0.8, 0.7);
      effects.sparks(e.x, e.z, 10, 6);
    },
    /** All the way back up the lead, a spark at a time, and out of the top. */
    ampjolt(effects, e) {
      for (let i = 0; i <= 8; i++) {
        effects.wait = i * 0.018;
        const x = e.x + ((e.toX - e.x) * i) / 8,
          z = e.z + ((e.toZ - e.z) * i) / 8;
        effects.flash(x, 0.9, z, 0.7 + i * 0.08, 0.9);
        effects.sparks(x, z, 4, 7);
      }
      effects.wait = 0.16;
      effects.flash(e.toX, 2, e.toZ, 2.6, 1, 0.16);
      effects.sparks(e.toX, e.toZ, 26, 11, 0, 0, 2);
    },
    ampopen(effects, e) {
      effects.smoke(e.x, e.z, 8, 3, 2, 0.6, 0.12);
      effects.flecks(e.x, 2.4, e.z, 14, 6, 0, Math.PI, CREAM, 0);
    },
    ampvalves(effects, e) {
      effects.smoke(e.x, e.z, 9, 4, 1, 0.6, 0.12);
      effects.sparks(e.x, e.z, 18, 9, 0, 0, 1.6);
    },
    ampnote(effects, e) {
      effects.smoke(e.x, e.z, e.last ? 12 : 3, e.last ? 7 : 2.4, 0.4, 0.5, 0.1);
      if (!e.last) return;
      effects.flash(e.x, 2, e.z, 4, 1, 0.4);
      effects.sparks(e.x, e.z, 40, 13, 0, 0.4, 2);
    },
  },
  ammo: {
    /** A valve in your hands, or on its way out of them: glass, silver at the front, and more light in it the less time there is. */
    hot(q, x, z, fresh, effects) {
      const near = q.mine ? 1 : q.near || 0,
        face = q.held ? q.face : Math.atan2(q.vz, q.vx),
        roll = q.held ? 0 : q.age * 12,
        beat = q.held ? 0.5 + 0.5 * Math.sin(q.age * (8 + 30 * near)) : 1,
        c = Math.cos(face),
        s = Math.sin(face),
        k = 1 + 0.16 * near * beat;
      turn.setFromEuler(euler.set(roll, -face, 0));
      effects.lead.put(x, HEIGHT, z, 0.44 * k, 0.33 * k, 0.33 * k, turn, CLEAR, 0, 0.1);
      effects.lead.put(x + c * 0.27 * k, HEIGHT, z + s * 0.27 * k, 0.22 * k, 0.23 * k, 0.23 * k, turn, SILVER, 1, 0.18);
      effects.lead.put(x - c * 0.4 * k, HEIGHT, z - s * 0.4 * k, 0.14, 0.27 * k, 0.27 * k, turn, BRASS[0], 1, 0.3);
      effects.air.put(GLEAM, x, HEIGHT + 0.25, z, 0, 0, 0, EMBER, 1 + (1.6 + 2 * near) * beat, 0.42 + 0.3 * near, 1);
      effects.air.put(GLEAM, x, HEIGHT + 0.25, z, 0, 0, 0, EMBER, 0.14 + 0.3 * near * beat, 1.5 + 0.8 * near, 1);
      effects.shade(x, z, 0.5);
    },
  },
};
