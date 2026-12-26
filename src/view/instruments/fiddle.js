/** What is seen of a cabin besides its photographs. The shape of this is in ./index.js. */
import * as THREE from 'three';
import { HEIGHT } from '../../shared/arena.js';
import { WHITE, col, cols } from '../colours.js';
import { DOWN } from '../camera.js';
import { stained } from '../effects/chunks.js';
import { GLEAM } from '../effects/sprites.js';
import { Bird } from '../characters/fiddle/bird.js';
import { Cuckoo } from '../characters/fiddle/cuckoo.js';
import { clockHand, cuckooClock, woodenBird } from '../characters/fiddle/cuckoo-model.js';
import { Globe } from '../characters/fiddle/globe.js';
import { snowGlobe } from '../characters/fiddle/globe-model.js';
import { Icicle } from '../characters/fiddle/icicle.js';
import { hanger, rime, shard, sheetOfIce } from '../characters/fiddle/icicle-model.js';
import { Mitten } from '../characters/fiddle/mitten.js';
import { mittenPair } from '../characters/fiddle/mitten-model.js';
import { Nutcracker } from '../characters/fiddle/nutcracker.js';
import { soldier, walnut } from '../characters/fiddle/nutcracker-model.js';
import { Skates } from '../characters/fiddle/skates.js';
import { pairOfSkates } from '../characters/fiddle/skates-model.js';
import { Snowman } from '../characters/fiddle/snowman.js';
import { PALETTE, headPieces, snowPerson } from '../characters/fiddle/snowman-model.js';

const COLD = new THREE.Color(0.45, 0.8, 1.3),
  GOLD = col('#ffc864'),
  SNOWY = col('#f1f6fb'),
  WHITES = cols('#f4f8fc', '#dcebf6', '#bfe0f2'),
  ICE = cols('#d9f2ff', '#9ad6f2', '#ffffff'),
  SHELL = cols('#9a6234', '#c08a54', '#e8cfa4'),
  WOOL = cols('#d2303a', '#f4ead8', '#2f8a68'),
  STEEL = cols('#f2f6fa', '#c9d6e2'),
  TOYS = cols('#f0be55', '#c22d34', '#1f6a55', '#f3f8fd'),
  turn = new THREE.Quaternion(),
  euler = new THREE.Euler();
const ALL = Math.PI;

/** A head lies along +x, as everything that is thrown does. */
const loneHead = () =>
  stained(headPieces().map(([g, c, x, y, z]) => [g.translate(x, y, z).rotateY(DOWN), new THREE.Color(PALETTE[c])]));

/** Frozen where they stand, and looking out over the top of it. */
function iced(W, f, effects) {
  const own = fiddle.oddments.rime,
    left = f.iced - W.t,
    grown = Math.min(1, (W.t - f.icedAt) * 9 + 0.15),
    going = left < 0.5 ? Math.sin(W.t * 70) * 0.05 * (1 - left * 2) : 0,
    k = f.r * 1.02 * (0.7 + 0.3 * grown);
  turn.setFromEuler(euler.set(0, f.id * 1.3 + going, 0));
  effects.oddments.rime.put(f.x, 0, f.z, k, f.r * grown * 1.15, k, turn, own.colour, own.metal, own.rough);
}

export const fiddle = {
  looks: {
    bouts: { gloss: 0.9, shade: [0.24, 0.19, 0.2], beam: [1, 0.6, 0.3], metal: [1, 0.72, 0.36], cheer: 2 },
    scroll: { gloss: 1.1, shade: [0.24, 0.3, 0.44], beam: [0.7, 0.8, 1], metal: [0.8, 0.9, 1], cheer: 1.6 },
    case: { gloss: 0, shade: [0.2, 0.26, 0.44], beam: [0.5, 0.75, 1], metal: [0.95, 0.75, 0.4], cheer: 2.4 },
  },
  roles: {
    nutcracker: { Act: Nutcracker, ready: 3, build: soldier, look: { edge: 0.4 } },
    mitten: { Act: Mitten, ready: 4, build: mittenPair, look: { edge: 0.24 } },
    icicle: { Act: Icicle, ready: 3, build: hanger, look: { edge: 0.6 } },
    snowman: { Act: Snowman, ready: 2, build: snowPerson, look: { edge: 0.3 } },
    globe: { Act: Globe, ready: 1, build: snowGlobe, look: { edge: 0.36 } },
    skates: { Act: Skates, ready: 2, build: pairOfSkates, look: { edge: 0.36 } },
    cuckoo: { Act: Cuckoo, ready: 1, build: cuckooClock, look: { edge: 0.34 } },
    bird: { Act: Bird, ready: 1, build: woodenBird, look: { edge: 0.4 } },
  },
  breakups: {
    nutcracker: { out: 6, up: 8, spill: [['chip', 3, 0.8]], from: 1, tall: 1 },
    mitten: { out: 3, up: 7, spill: [['chip', 1, 0.5]], from: 0.7, tall: 0.3 },
    icicle: { out: 6, up: 7, spill: [['chip', 1, 0.4]], from: 0.8, tall: 0.6 },
    snowman: { out: 4, up: 6, spill: [['chip', 2, 0.5]], from: 0.8, tall: 0.8 },
    globe: { out: 3, up: 7, spill: [['screwbit', 4, 1.2]], from: 1, tall: 1 },
    skates: { out: 5, up: 9, spill: [['screwbit', 4, 1.2]], from: 0.7, tall: 0.6 },
    cuckoo: {
      out: 5,
      up: 10,
      spill: [
        ['gear', 9, 1.4],
        ['spring', 4, 1.4],
        ['screwbit', 6, 1.3],
        ['chip', 6, 1.2],
      ],
      from: 1.4,
      tall: 2.4,
    },
    bird: { out: 3, up: 7, spill: [['gear', 1, 0.7]], from: 0.7, tall: 0.3 },
  },
  lies: { nutcracker: 2, mitten: 1.4, icicle: 0.8, snowman: 1.8, globe: 3, skates: 3, bird: 1.5 },
  oddments: {
    walnut: {
      shape: walnut,
      colour: col('#a86f3c'),
      metal: 0,
      rough: 0.55,
      size: 0.95,
      spins: 9,
      lies: 0.4,
    },
    hand: {
      shape: () => clockHand(true).translate(0, -0.42, -0.025).rotateZ(-DOWN).rotateX(-DOWN).scale(1.15, 1.6, 1.15),
      colour: col('#f7c65e'),
      metal: 0.9,
      rough: 0.24,
      size: 1.3,
      spins: 13,
      lies: 0.1,
    },
    head: { shape: loneHead, colour: WHITE, metal: 0, rough: 0.9, size: 1, spins: 0, lies: 0.52 },
    ice: {
      shape: shard,
      colour: col('#a9def6'),
      metal: 0.15,
      rough: 0.08,
      size: 1.05,
      spins: 0,
      lies: 0.2,
    },
    // These two nobody throws. One is what they slip on, and the other is what grows up round you.
    sheet: { shape: sheetOfIce, colour: col('#a8d4ea'), metal: 0.35, rough: 0.06 },
    rime: {
      shape: () => stained(rime().map(g => [g, WHITE])),
      colour: col('#b5e4f8'),
      metal: 0.12,
      rough: 0.08,
    },
  },
  plights: { iced },
  gels: cols('#5fffb4', '#5fa8ff', '#b48cff', '#ffd68a'), // the sky's own, and a lamp left on
  stage: {
    nutcrack({ camera }, e) {
      camera.shove(DOWN, 2.6);
      camera.rattle(0.25);
    },
    nutrattle({ camera }) {
      camera.rattle(0.3);
    },
    mittenclap({ camera }) {
      camera.shove(DOWN, 3);
      camera.rattle(0.3);
    },
    icicledrop({ camera }) {
      camera.shove(DOWN, 1.8);
      camera.rattle(0.14);
    },
    icicleice({ lights }, e) {
      lights.flash(e.x, 1.4, e.z, 4, 0.35, COLD);
    },
    snowmanhead({ camera }, e) {
      camera.shove(e.dir ?? 0, 1.6);
    },
    globesnow({ lights, camera }, e) {
      lights.flash(e.x, 2.4, e.z, 5, 0.6, COLD);
      camera.breath.v += 0.6;
      camera.rattle(0.35);
    },
    globedown({ camera }) {
      camera.shove(DOWN, 4);
      camera.rattle(0.45);
    },
    globetip({ camera }) {
      camera.shove(DOWN, 3);
      camera.rattle(0.3);
    },
    skatesring({ lights, camera }, e) {
      lights.flash(e.x, 1, e.z, 3.5, 0.3, COLD);
      camera.shove(DOWN, 2);
    },
    skatesover({ camera }) {
      camera.shove(DOWN, 3.5);
      camera.rattle(0.35);
    },
    cuckoothrow({ camera }, e) {
      camera.shove(e.dir, 2);
    },
    cuckoostop({ lights, camera }, e) {
      lights.flash(e.x, 2.4, e.z, 8, 0.5, GOLD);
      camera.shove(DOWN, 5);
      camera.rattle(0.6);
    },
    cuckoostrike({ lights, camera }, e) {
      lights.flash(e.x, 2, e.z, e.twelve ? 3 + e.n * 0.35 : 3.5, 0.3, GOLD);
      camera.shove(DOWN, e.twelve ? 1.6 + e.n * 0.2 : 2.4);
      camera.rattle(e.twelve ? 0.16 + e.n * 0.03 : 0.25);
    },
    cuckoosnag({ camera }) {
      camera.shove(DOWN, 5);
      camera.rattle(0.6);
    },
    cuckooopen({ camera }) {
      camera.shove(DOWN, 4);
      camera.rattle(0.3);
    },
    cuckoobird({ camera }) {
      camera.breath.v += 0.8;
    },
    cuckoomidnight({ camera }) {
      camera.breath.v += 1.2;
    },
    cuckoospent({ lights, camera }, e) {
      lights.flash(e.x, 3, e.z, 9, 0.7, GOLD);
      camera.shove(DOWN, 6);
      camera.rattle(0.8);
    },
    cuckooknell({ lights, camera }, e) {
      lights.flash(e.x, 2.4, e.z, e.last ? 13 : 3 + e.n, e.last ? 1.4 : 0.4, GOLD);
      camera.breath.v += e.last ? 2 : 0.5;
      camera.rattle(e.last ? 0.9 : 0.14);
    },
  },
  effects: {
    nutbite(effects, e) {
      effects.flecks(e.x, 1, e.z, 4, 3, 0, ALL, SHELL, 0);
    },
    nutcrack(effects, e) {
      effects.flash(e.x, 0.9, e.z, 0.9, 0.7);
      effects.sparks(e.x, e.z, 12, 8);
    },
    nutrattle(effects, e) {
      effects.flash(e.x, 1.6, e.z, 1.2, 0.8);
      effects.flecks(e.x, 1.9, e.z, 14, 6, 0, ALL, TOYS, 0);
    },
    nutsplit(effects, e) {
      effects.flecks(e.x, 0.9, e.z, 9, 6, e.dir, 1, SHELL, 0);
      effects.sparks(e.x, e.z, 5, 5);
    },
    mittenclap(effects, e) {
      effects.flash(e.x, 1.1, e.z, 1.6, 0.8);
      effects.flecks(e.x, 1.2, e.z, 26, 5, 0, ALL, WOOL, 0);
      for (let i = 0; i < 12; i++) effects.gust(e.x, e.z, (i / 12) * ALL * 2, 0.1, 1, 6, 0.5, 0.12);
    },
    mittencatch(effects, e) {
      effects.smoke(e.x, e.z, 3, 1.6, 1, 0.34, 0.1);
    },
    mittenwire(effects, e) {
      effects.flecks(e.x, 1, e.z, 12, 4, 0, ALL, WOOL, 0);
    },
    icicleup(effects, e) {
      effects.gust(e.x, e.z, 0, ALL, 6, 3, 0.4, 0.1);
      effects.flecks(e.x, 0.4, e.z, 6, 4, 0, ALL, ICE, -1);
    },
    icicledrop(effects, e) {
      effects.flecks(e.x, 0.3, e.z, 9, 6, 0, ALL, ICE, -1);
      effects.smoke(e.x, e.z, 5, 2.6, 0.1, 0.42, 0.12);
    },
    iciclesnap(effects, e) {
      effects.flash(e.x, 1, e.z, 1.1, 0.9);
      effects.flecks(e.x, 0.9, e.z, 24, 8, 0, ALL, ICE, -1);
    },
    icicleburst(effects, e) {
      effects.flash(e.x, 1, e.z, 1.4, 0.9);
      effects.flecks(e.x, 1, e.z, 26, 9, 0, ALL, ICE, -1);
    },
    icicleice(effects, e) {
      effects.smoke(e.x, e.z, 7, 2, 0.6, 0.55, 0.16);
    },
    icicleslip(effects, e) {
      effects.gust(e.x, e.z, e.dir, 0.4, 4, 5, 0.35, 0.1);
    },
    snowmanthrow(effects, e) {
      effects.flecks(e.x + Math.cos(e.dir), 1, e.z + Math.sin(e.dir), 4, 3, e.dir, 0.8, WHITES, 0);
    },
    snowmanhead(effects, e) {
      effects.flecks(e.x, 2.2, e.z, 16, 6, e.dir, 1, WHITES, 0);
      effects.smoke(e.x, e.z, 4, 2, 2, 0.4, 0.14);
    },
    snowmansplat(effects, e) {
      effects.flecks(e.x, 0.9, e.z, e.big ? 26 : 12, e.big ? 8 : 5, 0, ALL, WHITES, 0);
      effects.smoke(e.x, e.z, e.big ? 8 : 4, 2.4, 0.8, 0.45, 0.16);
    },
    snowmanwhole(effects, e) {
      effects.flecks(e.x, 2.4, e.z, 8, 4, 0, ALL, WHITES, 0);
    },
    globesnow(effects, e) {
      effects.flash(e.x, 2, e.z, 2.4, 0.8, 0.2);
      for (let i = 0; i < 20; i++) effects.gust(e.x, e.z, (i / 20) * ALL * 2, 0.1, 1, 13, 0.8, 0.14);
      effects.flecks(e.x, 2.4, e.z, 40, 10, 0, ALL, WHITES, 0);
    },
    globelift(effects, e) {
      effects.smoke(e.x, e.z, 6, 2.6, 1.4, 0.5, 0.14);
    },
    globedown(effects, e) {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * ALL * 2;
        effects.gust(e.x + Math.cos(a) * 1.7, e.z + Math.sin(a) * 1.7, a, 0.1, 1, 5, 0.45, 0.13);
      }
      effects.sparks(e.x, e.z, 14, 8);
    },
    globetip(effects, e) {
      effects.sparks(e.x, e.z, 16, 7);
      effects.smoke(e.x, e.z, 6, 2.6, 0.3, 0.5, 0.12);
    },
    globecrack(effects, e) {
      effects.flash(e.x, 2, e.z, 1.4, 0.9);
      effects.flecks(e.x, 2.2, e.z, 16, 6, 0, ALL, ICE, -1);
    },
    skatesring(effects, e) {
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * ALL * 2;
        effects.flecks(e.x + Math.cos(a) * e.r, 0.2, e.z + Math.sin(a) * e.r, 2, 4, a, 0.6, ICE, -1);
      }
      effects.smoke(e.x, e.z, 8, 4, 0.1, 0.6, 0.12);
    },
    skatesblunt(effects, e) {
      effects.sparks(e.x, e.z, 16, 9);
      effects.flecks(e.x, 0.3, e.z, 8, 6, 0, ALL, STEEL);
    },
    skatesover(effects, e) {
      effects.smoke(e.x, e.z, 8, 3.4, 0.2, 0.55, 0.13);
      effects.flecks(e.x, 0.4, e.z, 14, 7, 0, ALL, ICE, -1);
    },
    skatesundone(effects, e) {
      effects.flash(e.x, 1.6, e.z, 1.4, 0.8);
      effects.flecks(e.x, 1.6, e.z, 12, 6, 0, ALL, WOOL, 0);
    },
    cuckoohand(effects, e) {
      effects.sparks(e.x, e.z, 6, 5, 0, 0, 1.8);
    },
    cuckoostop(effects, e) {
      effects.flash(e.x, 2, e.z, 2.2, 1, 0.16);
      effects.sparks(e.x, e.z, 30, 11, 0, 0, 2);
      effects.flecks(e.x, 2, e.z, 16, 7, 0, ALL, TOYS);
    },
    cuckoostrike(effects, e) {
      effects.flash(e.x, 2.2, e.z, 1.6, 0.6, 0.12);
      for (let i = 0; i < 12; i++) effects.gust(e.x, e.z, e.dir + (i / 12) * ALL * 2, 0.06, 1, 6, 0.4, 0.09);
    },
    cuckoosnag(effects, e) {
      effects.flash(e.x, 1, e.z, 1.5, 0.9);
      effects.sparks(e.x, e.z, 26, 10);
    },
    cuckooopen(effects, e) {
      effects.smoke(e.x, e.z, 8, 3, 2.6, 0.6, 0.12);
      effects.flecks(e.x, 3.2, e.z, 18, 7, 0, ALL, TOYS, 0);
    },
    cuckoobird(effects, e) {
      effects.flash(e.x, 3, e.z, 1.6, 0.8);
      effects.flecks(e.x, 3.2, e.z, 24, 7, 0, ALL, WHITES, 0);
    },
    cuckoocall(effects, e) {
      effects.gust(e.x, e.z, e.dir, 0.5, 6, 6, 0.4, 0.12);
    },
    cuckoofall(effects, e) {
      effects.flash(e.x, 1, e.z, 1.1, 0.8);
      effects.flecks(e.x, 1.2, e.z, 16, 6, 0, ALL, TOYS, 0);
    },
    cuckoocaught(effects, e) {
      effects.flash(e.x, 1, e.z, 1.8, 0.9);
      effects.flecks(e.x, 1.2, e.z, 26, 8, 0, ALL, TOYS, 0);
    },
    cuckoospent(effects, e) {
      effects.flash(e.x, 3, e.z, 3, 1, 0.24);
      effects.flecks(e.x, 3.2, e.z, 44, 11, 0, ALL, TOYS);
      effects.sparks(e.x, e.z, 30, 12, 0, 0, 3);
      effects.smoke(e.x, e.z, 12, 5, 2, 0.7, 0.12);
    },
    cuckooknell(effects, e) {
      effects.smoke(e.x, e.z, e.last ? 14 : 4, e.last ? 7 : 2.6, 0.4, 0.5, 0.12);
      if (!e.last) return;
      effects.flash(e.x, 2.4, e.z, 4, 1, 0.4);
      effects.sparks(e.x, e.z, 44, 13, 0, 0.4, 2.4);
      effects.flecks(e.x, 3.4, e.z, 40, 10, 0, ALL, WHITES, 0);
    },
    cuckoosong(effects, e) {
      effects.gleam({ x: e.x, y: 1.6, z: e.z }, 0.6, 0.6);
    },
  },
  ammo: {
    /** A snowball. Anybody's. */
    snow(q, x, z, fresh, effects) {
      const k = q.r * 1.15 * (1 - 0.5 * fresh);
      turn.setFromEuler(euler.set(q.age * 5, q.id, q.age * 3));
      effects.lead.put(x, HEIGHT, z, k, k * 0.94, k * 1.04, turn, SNOWY, 0, 0.95);
      effects.shade(x, z, 0.34);
      if (!q.held) effects.wisp('snowball', 1 / 60, 5, x, z, 0.4, HEIGHT, 0.22, 0.1);
    },
    /** One flake of a good many. */
    flake(q, x, z, fresh, effects) {
      const k = 0.36 * (1 - 0.5 * fresh);
      for (let i = 0; i < 3; i++) {
        turn.setFromEuler(euler.set(0.35, q.id + q.age * 2.4 + (i * ALL) / 3, 0));
        effects.lead.put(x, HEIGHT, z, k, 0.05, 0.065, turn, SNOWY, 0, 0.6);
      }
      effects.air.put(GLEAM, x, HEIGHT, z, 0, 0, 0, COLD, 0.35, 0.5, 1);
      effects.shade(x, z, 0.32);
    },
    slick(q, x, z, fresh, effects) {
      turn.setFromEuler(euler.set(0, q.id * 1.9, 0));
      const { sheet } = effects.oddments;
      if (q.r > 0.05) sheet.put(x, 0, z, q.r, 1, q.r, turn, fiddle.oddments.sheet.colour, 0.35, 0.06);
    },
  },
};
