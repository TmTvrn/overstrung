/** What is seen of a beach besides its photographs. The shape of this is in ./index.js. */
import { Euler, Quaternion } from 'three';
import { DOWN } from '../camera.js';
import { GLASS, WHITE, col, cols } from '../colours.js';
import { STREAK } from '../effects/sprites.js';
import { Coconut, Husk } from '../characters/ukulele/coconut.js';
import { bowlShape, coconutModel, huskModel, inkShape } from '../characters/ukulele/coconut-model.js';
import { Conch } from '../characters/ukulele/conch.js';
import { conchModel } from '../characters/ukulele/conch-model.js';
import { Gecko } from '../characters/ukulele/gecko.js';
import { geckoModel, tailShape } from '../characters/ukulele/gecko-model.js';
import { Hermit } from '../characters/ukulele/hermit.js';
import { hermitModel, shellShape } from '../characters/ukulele/hermit-model.js';
import { Jelly } from '../characters/ukulele/jelly.js';
import { jellyModel } from '../characters/ukulele/jelly-model.js';
import { Octopus } from '../characters/ukulele/octopus.js';
import { octopusModel } from '../characters/ukulele/octopus-model.js';
import { Puffer } from '../characters/ukulele/puffer.js';
import { pufferModel } from '../characters/ukulele/puffer-model.js';

const HUSK = cols('#6b3d1e', '#fff6e6'),
  VINYL = cols('#ff6a4d', '#23c4c0'),
  SHELL = cols('#ffe9c9', '#e0874a'),
  INK = cols('#3a1450', '#6a2494'),
  LEAF = cols('#4fc22e', '#d8ec7a');
const SLIP = cols('#2f7dff', '#ffe169');
const SKY = col('#7fb4ff');
const LAGOON = col('#58e6d8'),
  NOON = col('#ffd68a'),
  VIOLET = col('#9b5bd0');
const turn = new Quaternion(),
  euler = new Euler();

/** Clapped under half a coconut, and going nowhere. */
function capped(W, f, effects) {
  const left = f.capped - W.t,
    down = Math.min(1, (3 - Math.min(3, left)) * 6),
    k = f.r * 2.25 * (left < 0.2 ? 1 + (0.2 - left) * 1.5 : 1),
    jolt = Math.max(0, Math.sin(W.t * 13 + f.id)) ** 3;
  turn.setFromEuler(euler.set(Math.PI + 0.12 * jolt, W.t * 0.4, 0.14 * Math.sin(W.t * 9)));
  effects.oddments.bowl.put(f.x, k * 0.32 + 0.16 * jolt + (1 - down) * 2, f.z, k, k * 1.15, k, turn, WHITE, 0, 0.85);
}

export const ukulele = {
  looks: {
    koa: { gloss: 0.5, shade: [0.4, 0.44, 0.48], beam: [0.25, 0.23, 0.18], metal: [1, 0.86, 0.6], cheer: 1.8 },
    pegs: { gloss: 0.7, shade: [0.34, 0.26, 0.3], beam: [1, 0.5, 0.24], metal: [0.95, 0.9, 1], cheer: 1.8, hop: 0 },
    soundhole: { gloss: 0.4, shade: [0.24, 0.26, 0.38], beam: [1, 0.5, 0.2], metal: [0.7, 0.95, 1], cheer: 2.2 },
  },
  roles: {
    gecko: { Act: Gecko, ready: 3, build: geckoModel, look: { edge: 0.26 } },
    coconut: { Act: Coconut, ready: 2, build: coconutModel, look: { edge: 0.26 } },
    husk: { Act: Husk, ready: 4, build: huskModel, look: { edge: 0.22 } },
    puffer: { Act: Puffer, ready: 1, build: pufferModel, look: { edge: 0.24 } },
    hermit: { Act: Hermit, ready: 3, build: hermitModel, look: { edge: 0.4 } },
    octopus: { Act: Octopus, ready: 1, build: octopusModel, look: { edge: 0.34 } },
    jelly: { Act: Jelly, ready: 2, build: jellyModel, look: { edge: 0.5 } },
    conch: { Act: Conch, ready: 1, build: conchModel, look: { edge: 0.26, front: 0.08 } },
  },
  /** What can be caught here and nowhere else. Drawn as the gears are: `rough` and `metal` as there, `size` and how it `spins`. */
  oddments: {
    shell: { shape: shellShape, colour: WHITE, metal: 0, rough: 0.4, size: 1.25, spins: 17, lies: 0.42 },
    bowl: { shape: bowlShape, colour: WHITE, metal: 0, rough: 0.85, size: 1.35, spins: 9, lies: 0.4896 },
    tail: { shape: tailShape, colour: WHITE, metal: 0, rough: 0.4, size: 1.15, spins: 13, lies: 0.3 },
    ink: { shape: inkShape, colour: col('#4b1a78'), metal: 0.1, rough: 0.12, size: 1, spins: 3, lies: 0.3 },
  },
  breakups: {
    gecko: { out: 4, up: 7, spill: [['shot', 1, 1]], from: 0.5, tall: 0 },
    coconut: { out: 5, up: 7, spill: [['chip', 5, 1]], from: 0.8, tall: 0.4 },
    husk: { out: 4, up: 7, spill: [['chip', 2, 0.8]], from: 0.5, tall: 0 },
    puffer: { out: 5, up: 12, spill: [['shot', 4, 1.2]], from: 0.8, tall: 0.6 },
    hermit: { out: 4, up: 9, spill: [['shot', 2, 1]], from: 0.5, tall: 0.2 },
    octopus: { out: 7, up: 10, spill: [['shot', 5, 1.2]], from: 0.8, tall: 0.8 },
    jelly: { out: 4, up: 6, spill: [['chip', 2, 0.6]], from: 1.2, tall: 0.4 },
    conch: { out: 7, up: 11, spill: [['shot', 12, 1.3]], from: 1, tall: 2 },
  },
  lies: { gecko: 1.2, coconut: 1, husk: 1, puffer: 2, hermit: 1.4, octopus: 1.8, jelly: 1.5 },
  plights: { capped },
  gels: cols('#ffb04a', '#ff6f91', '#5fd0ff'),
  confetti: {
    tones: cols('#fff4e2', '#ffd15c', '#ff7f8e', '#fff4e2'),
    metal: 0,
    rough: 0.7,
    long: 0.24,
    wide: 0.17,
    falls: 2.7,
  }, // plumeria
  stage: {
    geckoflung({ camera }, e) {
      camera.shove(e.dir, 2);
    },
    conchtide({ lights, camera }, e) {
      lights.flash(e.x * 0.8, 1.6, 0, 7, 1.4, LAGOON);
      camera.shove(0, -e.way * 3);
      camera.rattle(0.3);
    },
    geckowhole({ lights }, e) {
      lights.flash(e.x, 1.2, e.z, 3, 0.3, SKY);
    },
    geckotail({ camera, lights }, e) {
      camera.shove(DOWN, 4);
      camera.rattle(0.35);
      lights.flash(e.x, 1.2, e.z, 3, 0.3, SKY);
    },
    cococrack({ lights, camera }, e) {
      camera.rattle(0.3);
      camera.shove(DOWN, 2.5);
      lights.flash(e.x, 1.2, e.z, 2.6, 0.2, NOON);
    },
    bowlcap({ camera }) {
      camera.shove(DOWN, 2.4);
    },
    hermitout({ camera }, e) {
      camera.shove(e.dir, 2);
    },
    pufferpop({ camera, lights }, e) {
      camera.shove(e.dir, 5);
      camera.rattle(0.35);
      lights.flash(e.x, 1.4, e.z, 3, 0.25, NOON);
    },
    pufferjet({ camera }, e) {
      camera.shove(e.dir, 3);
      camera.rattle(0.2);
    },
    octohop({ camera }) {
      camera.shove(DOWN, 1.2);
    },
    octoslip({ camera }) {
      camera.shove(DOWN, 2);
    },
    jellylive({ lights }, e) {
      lights.flash(e.x, 1, e.z, 4, 0.5, LAGOON);
    },
    jellysting({ lights, camera }, e) {
      lights.flash(e.x, 1, e.z, 6, 0.4, LAGOON);
      camera.rattle(0.25);
    },
    jellyearth({ lights }, e) {
      lights.flash(e.x, 0.6, e.z, 3, 0.3, LAGOON);
    },
    inksplat({ lights }, e) {
      lights.flash(e.x, 0.8, e.z, 1.6, 0.3, VIOLET);
    },
    conchblow({ lights, camera }, e) {
      lights.flash(e.x, 1.4, e.z, e.small ? 3 : 5, 0.4, NOON);
      camera.shove(DOWN, e.small ? 2 : 4);
      camera.rattle(e.small ? 0.2 : 0.45);
    },
    conchcarom({ camera }) {
      camera.shove(0, 1.8);
    },
    conchcrack({ lights, camera }, e) {
      lights.flash(e.x, 1.6, e.z, 6, 0.5, NOON);
      camera.shove(DOWN, 6);
      camera.rattle(0.7);
    },
    conchbare({ lights, camera }, e) {
      lights.flash(e.x, 2, e.z, 7, 0.7, NOON);
      camera.shove(DOWN, 7);
      camera.rattle(0.8);
    },
  },
  effects: {
    geckolick(effects, e) {
      effects.sparks(e.x, e.z, 4, 2.5);
    },
    geckoflung(effects, e) {
      effects.flecks(e.x, 0.8, e.z, 8, 4, e.dir, 1, LEAF, 0);
      effects.gust(e.x, e.z, e.dir, 0.6, 3, 3, 0.35, 0.09);
    },
    geckowhole(effects, e) {
      effects.flash(e.x, 0.9, e.z, 1.1, 0.8, 0.1);
      effects.flecks(e.x, 0.8, e.z, 14, 4, 0, Math.PI, SLIP, 0);
    },
    geckotail(effects, e) {
      effects.flash(e.x, 0.9, e.z, 1.3, 0.8, 0.1);
      effects.flecks(e.x, 0.8, e.z, 22, 6, 0, Math.PI, SLIP, 0);
      effects.smoke(e.x, e.z, 7, 3, 0.1, 0.5, 0.1);
    },
    cococrack(effects, e) {
      effects.flash(e.x, 1, e.z, 1.1, 0.7, 0.09);
      effects.flecks(e.x, 1.1, e.z, 14, 6, 0, Math.PI, HUSK, 0);
      effects.splinters(e.x, e.z, 8, 5);
      effects.smoke(e.x, e.z, 5, 2.4, 0.2, 0.5, 0.1);
    },
    bowlcap(effects, e) {
      effects.smoke(e.x, e.z, 7, 3.4, 0.08, 0.45, 0.11);
      effects.flecks(e.x, 0.4, e.z, 10, 5, 0, Math.PI, HUSK, 0);
    },
    hermitout(effects, e) {
      effects.flecks(e.x, 0.9, e.z, 12, 5, e.dir, 1.6, SHELL, 0);
      effects.smoke(e.x, e.z, 4, 2.2, 0.2, 0.4, 0.09);
    },
    hermithome(effects, e) {
      effects.sparks(e.x, e.z, 6, 3);
      effects.smoke(e.x, e.z, 4, 1.8, 0.1, 0.4, 0.09);
    },
    pufferjump(effects, e, W) {
      const f = W.enemies.find(o => o.id === e.enemy);
      if (f) effects.smoke(f.x, f.z, 6, 3, 0.08, 0.5, 0.1);
    },
    pufferpop(effects, e) {
      effects.flash(e.x, 1.2, e.z, 1.6, 0.9, 0.12);
      effects.flecks(e.x, 1.3, e.z, 18, 7, e.dir + Math.PI, 1, VINYL, 0);
      effects.gust(e.x, e.z, e.dir + Math.PI, 0.5, 9, 7, 0.55, 0.12);
    },
    pufferjet(effects, e) {
      effects.gust(e.x, e.z, e.dir + Math.PI, 0.7, 10, 7, 0.5, 0.12);
      effects.smoke(e.x, e.z, 5, 2.6, 0.08, 0.45, 0.1);
    },
    pufferflat(effects, e) {
      effects.smoke(e.x, e.z, 7, 2.6, 0.06, 0.5, 0.1);
    },
    octopeep(effects, e) {
      effects.smoke(e.x, e.z, 5, 1.6, 0.3, 0.4, 0.12);
    },
    octohop(effects, e) {
      effects.smoke(e.x, e.z, 6, 2.6, 0.2, 0.45, 0.1);
    },
    octoink(effects, e) {
      const x = e.x + Math.cos(e.dir) * 1.3,
        z = e.z + Math.sin(e.dir) * 1.3;
      effects.flecks(x, 0.9, z, 16, 6, e.dir, 0.9, INK, 0);
      effects.gust(x, z, e.dir, 0.8, 3, 3, 0.35, 0.05);
    },
    octoslip(effects, e) {
      effects.sparks(e.x, e.z, 10, 5);
    },
    inksplat(effects, e) {
      effects.flecks(e.x, 1, e.z, 40, 7, 0, Math.PI, INK, 0);
      effects.flecks(e.x, 0.6, e.z, 16, 3, 0, Math.PI, INK, 0);
    },
    jellylive(effects, e, W) {
      const s = W.strings.find(o => o.id === e.string);
      effects.flash(e.x, 0.8, e.z, 1.4, 0.8, 0.12);
      if (s) effects.shed(s, 30, 2);
    },
    jellyspark(effects, e) {
      effects.fan(e.x, 0.8, e.z, e.dir, 0.6, 9, 13, 0.2);
    },
    jellyearth(effects, e) {
      effects.sparks(e.x, e.z, 22, 8);
    },
    jellysting(effects, e) {
      const now = effects.clock.value;
      // Crooked arms of light, as far out as it stings.
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + 0.2 * (i % 2),
          bend = a + (i % 3) * 0.12 - 0.12,
          near = e.reach * 0.5,
          x = e.x + Math.cos(bend) * near,
          z = e.z + Math.sin(bend) * near,
          fx = e.x + Math.cos(a) * e.reach,
          fz = e.z + Math.sin(a) * e.reach;
        effects.air.throw(STREAK, now, 0.2, x, 0.8, z, x - e.x, 0, z - e.z, LAGOON, 1.5, 0.08, 0, 0);
        effects.air.throw(STREAK, now, 0.2, fx, 0.7, fz, fx - x, 0, fz - z, LAGOON, 1.5, 0.07, 0, 0);
      }
      effects.flecks(e.x, 0.8, e.z, 8, 5, 0, Math.PI, GLASS, 0);
    },
    conchblow(effects, e) {
      effects.flash(e.x, 1.2, e.z, e.small ? 0.9 : 1.6, 0.9, 0.12);
      for (let i = 0; i < 10; i++) {
        const a = i * 0.628;
        effects.smoke(e.x + Math.cos(a) * 1.8, e.z + Math.sin(a) * 1.8, 1, e.small ? 1.6 : 2.6, 0.1, 0.5, 0.09);
      }
    },
    conchspin(effects, e) {
      for (let i = 0; i < 12; i++) effects.gust(e.x, e.z, (i / 12) * Math.PI * 2, 0.1, 1, 6, 0.6, 0.1);
    },
    conchcarom(effects, e) {
      effects.flecks(e.x, 0.9, e.z, 8, 6, 0, Math.PI, SHELL, 0);
      effects.sparks(e.x, e.z, 8, 7);
    },
    conchcrack(effects, e) {
      effects.flash(e.x, 1.4, e.z, 2.2, 1, 0.14);
      effects.flecks(e.x, 1.6, e.z, 36, 9, 0, Math.PI, SHELL, 0);
      effects.smoke(e.x, e.z, 10, 4, 0.2, 0.7, 0.11);
    },
    conchbare(effects, e) {
      effects.flash(e.x, 1.6, e.z, 3, 1, 0.18);
      effects.flecks(e.x, 1.8, e.z, 80, 12, 0, Math.PI, SHELL, 0);
      for (let i = 0; i < 16; i++) effects.gust(e.x, e.z, (i / 16) * Math.PI * 2, 0.1, 1, 8, 0.8, 0.11);
    },
    conchwash(effects, e) {
      effects.smoke(e.x, e.z, 8, 2.4, 0.1, 0.5, 0.13);
      effects.sparks(e.x, e.z, 8, 3);
    },
  },
};
