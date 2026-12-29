/** What is seen of Japan besides its photographs. The shape of this is in ./index.js. */
import { DOWN } from '../camera.js';
import { AMBER, BRASS, GLASS, col, cols } from '../colours.js';
import { Daruma } from '../characters/shamisen/daruma.js';
import { darumaDoll } from '../characters/shamisen/daruma-model.js';
import { Fan } from '../characters/shamisen/fan.js';
import { foldingFan } from '../characters/shamisen/fan-model.js';
import { Kasa } from '../characters/shamisen/kasa.js';
import { umbrella } from '../characters/shamisen/kasa-model.js';
import { Lantern } from '../characters/shamisen/lantern.js';
import { paperLantern } from '../characters/shamisen/lantern-model.js';
import { Lion } from '../characters/shamisen/lion.js';
import { lionHead } from '../characters/shamisen/lion-model.js';
import { Top } from '../characters/shamisen/top.js';
import { spinningTop } from '../characters/shamisen/top-model.js';
import { drop, ember, jingle, star } from '../effects/ammo.js';

const PALE = col('#fff0d8'),
  PETALS = cols('#ffb7c9', '#fff3f0'),
  PAPER = cols('#e8452a', '#fff1d6'),
  RAIN = cols('#6fd0ff', '#dff6ff');
const ROUND = Math.PI;

export const shamisen = {
  looks: {
    drum: { gloss: 0.15, shade: [0.32, 0.33, 0.38], beam: [0.7, 0.6, 0.45], metal: [1, 0.4, 0.24], cheer: 1.8, hop: 0 },
    plectrum: { gloss: 0.3, shade: [0.36, 0.38, 0.42], beam: [0.5, 0.48, 0.42], metal: [1, 0.72, 0.3], cheer: 1.6 },
    path: { gloss: 0.6, shade: [0.24, 0.22, 0.34], beam: [1, 0.6, 0.3], metal: [1, 0.62, 0.24], cheer: 2 },
  },
  roles: {
    top: { Act: Top, ready: 4, build: spinningTop, look: { edge: 0.42 } },
    daruma: { Act: Daruma, ready: 1, build: darumaDoll, look: { edge: 0.4 } },
    fan: { Act: Fan, ready: 2, build: foldingFan, look: { edge: 0.4 } },
    kasa: { Act: Kasa, ready: 1, build: umbrella, look: { edge: 0.36 } },
    lantern: { Act: Lantern, ready: 3, build: paperLantern, look: { edge: 0.3 } },
    lion: { Act: Lion, ready: 1, build: lionHead, look: { edge: 0.16 } },
  },
  breakups: {
    top: { out: 5, up: 8, spill: [['chip', 3, 0.9]], from: 0.8, tall: 0.3 },
    fan: { out: 5, up: 9, spill: [['chip', 5, 0.7]], from: 0.9, tall: 0.8 },
    lantern: { out: 3, up: 7, spill: [['chip', 4, 0.7]], from: 0.9, tall: 0.5 },
    // Everything anybody ever fed him.
    daruma: {
      out: 5,
      up: 9,
      spill: [
        ['shot', 8, 0.3],
        ['chip', 4, 1.2],
      ],
      from: 1.2,
      tall: 1,
    },
    kasa: { out: 6, up: 11, spill: [['chip', 7, 1.1]], from: 1.6, tall: 1.2 },
    lion: { out: 4, up: 8, spill: [['shot', 10, 0.32]], from: 1, tall: 1 },
  },
  lies: { top: 1.7, fan: 1.8, lantern: 1.2, daruma: 3, kasa: 3, lion: 5 },
  ammo: { drop, ember, jingle, star },
  gels: cols('#ff8a4a', '#ff86a8', '#8f9cff'),
  confetti: {
    tones: cols('#ffc4cf', '#ff9fb2', '#fff0ee', '#ffb7c4'),
    metal: 0,
    rough: 0.7,
    long: 0.19,
    wide: 0.13,
    falls: 2.3,
  }, // cherry
  stage: {
    darumaRoll({ camera }) {
      camera.rattle(0.2);
    },
    darumaDown({ camera }, e) {
      camera.shove(DOWN, e.tripped ? 4 : 2.5);
      camera.rattle(e.tripped ? 0.45 : 0.25);
    },
    kasaFlip({ camera, lights }, e) {
      camera.shove(e.dir, 4);
      camera.rattle(0.35);
      lights.flash(e.x, 1.4, e.z, 2.4, 0.25, PALE);
    },
    emberBurst({ lights, camera }, e) {
      lights.flash(e.x, 1.4, e.z, 5, 0.35, AMBER);
      camera.rattle(0.25);
    },
    emberDrop({ lights }, e) {
      lights.flash(e.x, 0.8, e.z, 1, 0.2, AMBER);
    },
    dropSplash({ camera }, e) {
      camera.shove(e.dir, 2.5);
    },
    lionClack({ camera }, e) {
      camera.shove(DOWN, 0.6 + 0.6 * e.n);
      camera.rattle(0.05 * e.n);
    },
    lionBite({ camera }) {
      camera.shove(DOWN, 3);
      camera.rattle(0.35);
    },
    lionPop({ camera, lights }, e) {
      camera.shove(DOWN, 5);
      camera.rattle(0.5);
      lights.flash(e.x, 1.6, e.z, 3.5, 0.3, PALE);
    },
    lionChase({ camera }) {
      camera.rattle(0.3);
    },
    lionPinned({ camera }) {
      camera.shove(DOWN, 3.5);
      camera.rattle(0.4);
    },
    lionSneeze({ camera }, e) {
      camera.shove(e.dir, 5);
      camera.rattle(0.4);
    },
    lionNod(stage) {
      stage.camera.breath.v += 1.2;
    },
  },
  effects: {
    topWhip(effects, e) {
      effects.sparks(e.x, e.z, 8, 6, 0, 0, 0.3);
      effects.smoke(e.x, e.z, 4, 2, 0.1, 0.35, 0.08);
    },
    topSkip(effects, e) {
      effects.sparks(e.x, e.z, 6, 5, 0, 0, 0.25);
    },
    topDizzy(effects, e) {
      effects.flash(e.x, 1.2, e.z, 0.8, 0.6, 0.07);
      effects.flecks(e.x, 1.4, e.z, 10, 4, 0, ROUND, BRASS);
    },
    topYours(effects, e) {
      effects.flash(e.x, 0.9, e.z, 1.2, 0.8, 0.09);
      effects.sparks(e.x, e.z, 14, 8, 0, 0, 0.4);
    },
    darumaRock(effects, e) {
      effects.smoke(e.x, e.z, 3, 1.2, 0.1, 0.4, 0.07);
    },
    darumaDown(effects, e) {
      effects.smoke(e.x, e.z, e.tripped ? 12 : 7, 4.4, 0.1, 0.7, 0.1);
      effects.splinters(e.x, e.z, e.tripped ? 10 : 5, 6);
      if (e.tripped) effects.flecks(e.x, 1.4, e.z, 14, 6, 0, ROUND, BRASS);
    },
    fanBlow(effects, e) {
      effects.gust(e.x, e.z, e.dir, 0.55, 12, 9, 0.5, 0.09);
      effects.flecks(e.x, 1.4, e.z, 12, 11, e.dir, 0.5, PETALS, 0);
    },
    fanTurn(effects, e) {
      effects.flash(e.x, 0.8, e.z, 0.7, 0.6, 0.07);
      effects.gust(e.x, e.z, e.dir, 0.5, 3, 3, 0.35, 0.08);
    },
    fanStab(effects, e) {
      effects.gust(e.x, e.z, e.dir + Math.PI, 0.5, 5, 4, 0.4, 0.08);
    },
    kasaWhirl(effects, e) {
      effects.flecks(e.x, 1.6, e.z, 26, 8, 0, ROUND, RAIN, 0);
    },
    fanOver(effects, e) {
      effects.smoke(e.x, e.z, 8, 3.4, 0.1, 0.5, 0.1);
      effects.flecks(e.x, 1.2, e.z, 18, 6, 0, Math.PI, BRASS);
    },
    kasaFloat(effects, e) {
      for (let i = 0; i < 8; i++) effects.gust(e.x, e.z, (i / 8) * Math.PI * 2, 0.2, 1, 5, 0.5, 0.1);
    },
    kasaRide(effects, e) {
      effects.gust(e.x, e.z, e.dir + Math.PI, 0.6, 9, 5, 0.5, 0.09);
    },
    kasaScrape(effects, e) {
      effects.fan(e.x, 0.5, e.z, e.dir + Math.PI, 0.5, 5, 9);
    },
    kasaFlip(effects, e) {
      effects.flash(e.x, 1.4, e.z, 1.2, 0.8, 0.09);
      effects.flecks(e.x, 1.8, e.z, 30, 8, 0, ROUND, RAIN, 0);
      effects.gust(e.x, e.z, e.dir + Math.PI, 1.4, 10, 5, 0.5, 0.09);
    },
    kasaPat(effects, e) {
      effects.flecks(e.x, 1.6, e.z, 6, 4, e.dir, 1, RAIN, 0);
    },
    dropSplash(effects, e) {
      effects.flecks(e.x, 0.8, e.z, 34, 9, e.dir, 1.5, RAIN, 0);
      effects.flash(e.x, 0.9, e.z, 0.8, 0.7, 0.07);
      effects.gust(e.x, e.z, e.dir, 1, 8, 5, 0.5, 0.09);
    },
    lanternLow(effects, e) {
      effects.smoke(e.x, e.z, 6, 2.2, 0.1, 0.5, 0.1);
    },
    emberDrop(effects, e) {
      effects.sparks(e.x, e.z, 6, 4, Math.cos(e.dir) * 0.5, Math.sin(e.dir) * 0.5, 0.6);
    },
    emberSinge(effects, e) {
      effects.sparks(e.x, e.z, 2, 2.4, 0, 0, 0.6);
      effects.smoke(e.x, e.z, 1, 0.6, 0.5, 0.25, 0.09);
    },
    emberOut(effects, e) {
      effects.smoke(e.x, e.z, 5, 1.4, 0.2, 0.4, 0.12);
    },
    // A chrysanthemum, as the firework makers have it.
    emberBurst(effects, e) {
      effects.flash(e.x, 1, e.z, 2, 1, 0.12);
      effects.sparks(e.x, e.z, 46, 13, 0, 0, 0.9);
      effects.wait = 0.07;
      effects.sparks(e.x, e.z, 20, 7, 0, 0, 1.4);
      effects.smoke(e.x, e.z, 6, 3, 0.4, 0.6, 0.1);
    },
    lionClack(effects, e) {
      effects.sparks(e.x, e.z, 3 * e.n, 4 + e.n, 0, 0, 1.4);
    },
    lionLunge(effects, e) {
      effects.gust(e.x, e.z, e.dir + Math.PI, 0.7, 12, 6, 0.6, 0.1);
    },
    lionPounce(effects, e) {
      effects.smoke(e.x, e.z, 9, 4, 0.1, 0.6, 0.1);
    },
    lionBite(effects, e) {
      effects.flash(e.x, 0.9, e.z, 1.2, 0.8, 0.09);
      effects.sparks(e.x, e.z, 18, 9);
    },
    lionPop(effects, e) {
      effects.flash(e.x, 1.4, e.z, 1.8, 0.9, 0.1);
      effects.flecks(e.x, 1.6, e.z, 26, 8, 0, ROUND, BRASS);
      effects.smoke(e.x, e.z, 10, 4, 0.1, 0.7, 0.1);
    },
    lionOut(effects, e) {
      effects.smoke(e.x, e.z, 9, 4, 0.1, 0.6, 0.1);
    },
    lionPinned(effects, e) {
      effects.flash(e.x, 0.8, e.z, 1.2, 0.8, 0.09);
      effects.sparks(e.x, e.z, 14, 7);
    },
    lionSneeze(effects, e) {
      effects.gust(e.x, e.z, e.dir, 0.4, 16, 10, 0.55, 0.11);
      effects.flecks(e.x, 1.4, e.z, 16, 12, e.dir, 0.35, GLASS, 0);
    },
    lionPat(effects, e) {
      effects.sparks(e.x, e.z, 3, 4, 0, 0, 1.4);
    },
    lionShake(effects, e) {
      effects.flecks(e.x, 1.6, e.z, 20, 8, 0, ROUND, BRASS);
      effects.smoke(e.x, e.z, 6, 3, 0.1, 0.5, 0.09);
    },
    lionWiser(effects, e) {
      effects.flecks(e.x, 2, e.z, 20, 7, 0, ROUND, PAPER, 0);
    },
    lionNod(effects, e) {
      effects.flecks(e.x, 2.2, e.z, 10, 3, 0, ROUND, PETALS, 0);
    },
  },
};
