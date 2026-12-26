/** The characters: who is on, what has just happened to them, and what becomes of them after. Each acts for itself in its own file. */
import { damp } from '../../shared/math.js';
import { finishOf } from '../../shared/finishes.js';
import { insidePolygon } from '../../shared/polygon.js';
import { RigTemplate, Rig } from './rig.js';
import { Debris } from './debris.js';
import { onLens, readIris } from './eye.js';
import { Player } from './player/index.js';
import { Bobbin, Fork, Bell } from './piano/workbench.js';
import { spool, tuningFork, handbell } from './piano/workbench-model.js';
import { Thimble } from './piano/thimble.js';
import { Marble, onFront } from './piano/marble.js';
import { Scissors } from './piano/scissors.js';
import { Cushion } from './piano/pincushion.js';
import { Bunny } from './piano/bunny.js';
import { Moth } from './piano/moth.js';
import { moth } from './piano/moth-model.js';
import { dustBunny } from './piano/bunny-model.js';
import { Cymbal } from './piano/cymbal.js';
import { cymbals } from './piano/cymbal-model.js';
import { Mother } from './piano/mother.js';
import { dustMother } from './piano/mother-model.js';
import { Key } from './piano/key.js';
import { Metronome } from './piano/metronome.js';
import { RIM_LIGHT } from './materials.js';
import { heightOf } from '../../sim/places/bodies.js';
import * as abroad from '../instruments/index.js';

export const MODELS = ['tuner', 'thimble', 'marble', 'scissors', 'cushion', 'metronome', 'bits'];

/** Of the Tuner: the frame, the rim of the lens, and the two cheeks of the reel, but not the wire between them. */
const CHEEK = 0.3;
const isBrass = (x, part) => part === 'body' || part === 'lens' || (part === 'reel' && Math.abs(x) > CHEEK);

/* `ready`: how many to have made before the curtain, enough that none is ever made in play. */
const ROLES = {
  tuner: { Act: Player, look: { edge: 1, bright: 1.18 }, eye: onLens, coat: isBrass, ready: 1 },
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
  metronome: { Act: Metronome, look: { front: 0.12 }, ready: 1 },
  ...abroad.ROLES,
};

/** Seconds until the nth of them jumps. */
const startOf = (n, many, breath) => (many > 1 ? (n / (many - 1)) * (breath - 0.1) : 0.02);
const shutIn = (cells, id) => {
  for (let i = 0; i < cells.length; i++) if (cells[i].tuned && cells[i].enemies.includes(id)) return true;
  return false;
};
/** What the floor has done with it: thrown it up, taken it down, or had a hammer on it. Over whatever it thinks it is doing itself. */
function handled(p, f, W) {
  const { root } = p;
  if (f.toss) {
    const high = heightOf(f.toss);
    const k = f.toss.t / f.toss.seconds;
    root.position.y += high;
    // Head over heels, once, and on its feet again.
    if (high > 0 && f.toss.high > 1.6) root.rotation.x += Math.PI * 2 * k * k * (3 - 2 * k);
  } else if (f.stands > W.t) {
    // A fork with its prongs in the wood sticks up, and hums.
    root.rotation.z += 0.09 * Math.sin(W.t * 90) * Math.min(1, f.stands - W.t);
  }
  if (f.flat > W.t) {
    // Flat as a coin; and then it remembers what shape it was, too well.
    const left = f.flat - W.t;
    const k = left > 0.45 ? 1 : left / 0.45;
    const tall = 1 - 0.74 * k - (left < 0.45 ? 0.22 * Math.sin(k * Math.PI * 2.5) * (1 - k) * -1 : 0);
    root.scale.set(p.size * (1 + 0.42 * k), p.size * tall, p.size * (1 + 0.42 * k));
    p.flattened = true;
  } else if (p.flattened) {
    root.scale.setScalar(p.size);
    p.flattened = false;
  }
}
const BOW = 0.62; // radians, the lowest anybody goes at the end of the night
const FACING_US = Math.PI / 2;

export class Characters {
  /** `rand` is the stage's seeded dice. */
  constructor(scene, bodies, glass, rand) {
    this.scene = scene;
    this.bodies = bodies;
    this.glass = glass;
    this.dice = rand;
    this.models = {}; // the stage fills this by name, then calls ready()
    this.plans = {};
    this.idle = {};
    this.enemies = [];
    this.picture = 0;
    this.plan = { on: 0, poly: null }; // the trap marked out just now, if one is: the stage says
    this.newGame = true; // the next picture is the first of a new game
  }
  setLights({ sky }) {
    RIM_LIGHT.sky.value.copy(sky);
  }
  ready() {
    for (const [who, { look, eye, coat, ready, off, build }] of Object.entries(ROLES)) {
      this.plans[who] = off
        ? RigTemplate.heap(this.models[off], [[who, 1, 1]])
        : new RigTemplate(build ? build() : this.models[who], look, eye, coat);
      this.idle[who] = Array.from({ length: ready }, () => this.make(who));
    }
    this.wrecks = new Debris(this.scene, this.bodies, this.glass, this.dice, this.models);
    this.tuner = this.enter('tuner', 0, 0, FACING_US);
  }
  make(who) {
    const rig = new Rig(this.plans[who]);
    if (who === 'tuner') readIris(this.plans[who], rig.dials);
    return new ROLES[who].Act(rig, this.dice);
  }
  enter(who, x, z, face) {
    const p = this.idle[who].pop() || this.make(who);
    p.begin(x, z, face);
    p.rig.enter(this.scene);
    return p;
  }
  leave(p) {
    p.rig.leave(this.scene);
    this.idle[p.who].push(p);
  }
  /** What your brass is done over in: a finish, by its name. */
  wear(id) {
    this.finish = id;
    this.tuner.rig.dials.coat.value.set(...finishOf(id).coat);
  }
  /** One of everything there is to draw, for the stage to draw once before the title so nothing stalls a fight. */
  samples() {
    const rigs = [this.tuner.rig, ...this.wrecks.all()];
    for (const crew of Object.values(this.idle)) for (const p of crew) rigs.push(p.rig);
    return rigs.map(rig => rig.mesh);
  }
  reset() {
    for (const p of this.enemies) this.leave(p);
    this.enemies.length = 0;
    this.wrecks.clear();
    this.leave(this.tuner);
    this.tuner = this.enter('tuner', 0, 0, FACING_US);
    this.newGame = true;
  }

  find(id) {
    for (let i = 0; i < this.enemies.length; i++) if (this.enemies[i].id === id) return this.enemies[i];
    return null;
  }
  on(e) {
    this.tuner.on(e);
    // They notice one after another, for as long as the breath is held. The band counts them in (audio/reactions/string-events.js).
    if (e.type === 'shut') {
      for (let i = 0; i < e.enemies.length; i++) {
        const p = this.find(e.enemies[i]);
        if (p) p.startled = -startOf(i, e.enemies.length, e.breath);
      }
      return;
    }
    const p = e.enemy && this.find(e.enemy);
    if (!p) return;
    if (e.type === 'hello') return p.greet();
    p.on(e);
    if (e.type === 'hit') {
      p.struck(e.dir, e.dmg);
      if (p.who === 'metronome') for (let n = p.lose(e.dmg); n--; ) this.wrecks.dropGear(p.x, p.z + 2.4);
    }
    if (e.type !== 'die') return;
    this.enemies.splice(this.enemies.indexOf(p), 1);
    p.root.updateMatrixWorld(true);
    this.wrecks.breakApart(p, e, this.tuner, () => this.leave(p));
  }

  /** You first: the wire leaves your hands, and what rides the wire has to be placed before the others are posed. */
  poseYou(W, dt, effects) {
    const w = W.player;
    if (this.newGame) {
      this.newGame = false;
      this.tuner.begin(w.x, w.z, w.aim);
    }
    if (dt > 0 || !this.tuner.posed) this.tuner.pose(W, dt, effects);
    else this.tuner.hold(effects);
    this.tuner.posed = true;
  }
  /** `real`: the room's own seconds, which run on when the fight is held. */
  poseOthers(W, dt, effects, real = dt) {
    const now = ++this.picture,
      plan = this.plan;
    for (let i = 0; i < W.enemies.length; i++) {
      const f = W.enemies[i];
      if (!ROLES[f.kind]) continue; // its model is still being made
      let p = this.find(f.id);
      if (!p) {
        p = this.enter(f.kind, f.x, f.z, f.face);
        p.id = f.id;
        if (f.kind === 'metronome') this.wrecks.makeWay(f.kind);
        this.enemies.push(p);
      }
      p.seen = now;
      effects.under = !!f.toss && heightOf(f.toss) < -0.2;
      if (dt > 0 || !p.posed) {
        p.calm();
        p.pose(f, W, dt, effects);
      } else p.hold(effects);
      effects.under = false;
      if (dt > 0) handled(p, f, W);
      if (f.bow) p.root.rotation.x += BOW * f.bow; // to the house, whichever way it is facing
      p.posed = true;
      const marked = plan.on && !f.ghost && plan.poly && insidePolygon(f.x, f.z, plan.poly);
      p.worry = damp(p.worry, marked ? 1 : 0, marked ? 5 : 9, dt);
      if (dt > 0) p.dread(W, f.id, real);
      p.caught = damp(p.caught, shutIn(W.cells, f.id) ? 1 : 0, 8, dt);
      if (p.caught > 0.01) p.root.position.x += Math.sin(W.t * 74 + f.id) * 0.035 * p.caught;
    }
    for (let i = this.enemies.length; i--; ) if (this.enemies[i].seen !== now) this.leave(this.enemies.splice(i, 1)[0]);
    this.wrecks.pose(dt);
  }

  /** Where the wire leaves your two nozzles. The same two vectors every time. */
  hands() {
    return this.tuner.hands;
  }
}
