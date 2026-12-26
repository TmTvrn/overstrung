/** What the floors get up to, as it is seen. What they do is in src/sim/places; here each has the same name and a file of its own, and says what it is made of:
      shapes   by name: { shape(), each, colour, metal, rough }: small models, many of a kind at a time, in the one material all small solid things share
      begin(v)           what it remembers between pictures, in `v`
      pose(v, P, kit, W) every picture. P is W.place
      tells, begins, hits, ends (kit, e, W, v)   on the event of that name
    The boards themselves are moved by floor.js, through kit.floor. */
import * as THREE from 'three';
import { damp } from '../../shared/math.js';
import { Chunks } from '../effects/chunks.js';
import { KIND, PLACE } from './floor.js';
import { bouts } from './bouts.js';
import { velvet } from './case.js';
import { concert } from './concert.js';
import { cutaway } from './cutaway.js';
import { drum } from './drum.js';
import { hammers } from './hammers.js';
import { keys } from './keys.js';
import { koa } from './koa.js';
import { path } from './path.js';
import { pedals } from './pedals.js';
import { pegs } from './pegs.js';
import { plectrum } from './plectrum.js';
import { scroll } from './scroll.js';
import { shag } from './shag.js';
import { soundboard } from './soundboard.js';
import { soundhole } from './soundhole.js';
import { trapeze } from './trapeze.js';

const VIEWS = {
  soundboard,
  hammers,
  keys,
  pedals,
  concert,
  koa,
  pegs,
  soundhole,
  drum,
  plectrum,
  path,
  cutaway,
  trapeze,
  shag,
  bouts,
  scroll,
  case: velvet,
};
const SAYS = { placetell: 'tells', placeon: 'begins', placehit: 'hits', placeoff: 'ends' };

const WHITE = new THREE.Color(1, 1, 1);
const turn = new THREE.Quaternion();
const euler = new THREE.Euler();

export class Places {
  constructor(stage, scene, effects) {
    this.stage = stage;
    this.effects = effects;
    this.made = {};
    this.list = [];
    for (const view of Object.values(VIEWS))
      for (const [name, made] of Object.entries(view.shapes || {})) {
        if (this.made[name]) continue; // two floors may share one
        const { shape, each = 1, colour = WHITE, metal = 0, rough = 0.6 } = made;
        const one = { chunks: new Chunks(scene, shape(), effects.fittings.solid, { each }), colour, metal, rough };
        this.made[name] = one;
        this.list.push(one.chunks);
      }
    this.dt = 0;
    this.t = 0;
    this.reset();
  }
  reset() {
    this.v = null;
    this.id = '';
    this.roll = 0;
    this.night = 0; // how far the lights have gone down, for whoever is on the floor
    PLACE.place.value.set(0, 0, 0, 0);
    PLACE.doing.value.set(0, 0, 0, 0);
    PLACE.also.value.set(0, 0, 0, 0);
    for (const c of this.list) c.clear();
  }
  get lights() {
    return this.stage.lights;
  }
  get camera() {
    return this.stage.camera;
  }

  /** One of its models, here, for this picture. Turned about its own x, then y, then z. */
  put(name, x, y, z, k, rx = 0, ry = 0, rz = 0, order = 'YXZ') {
    this.stretch(name, x, y, z, k, k, k, rx, ry, rz, order);
  }
  stretch(name, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, order = 'YXZ') {
    const { chunks, colour, metal, rough } = this.made[name];
    chunks.put(x, y, z, sx, sy, sz, turn.setFromEuler(euler.set(rx, ry, rz, order)), colour, metal, rough);
  }
  /** Tell the boards what they are doing. */
  floor(x, z, a = 0, b = 0, c = 0, d = 0) {
    PLACE.place.value.set(KIND[this.id] || 0, x, z, this.t);
    PLACE.doing.value.set(a, b, c, d);
  }
  also(a, b, c = 0, d = 0) {
    PLACE.also.value.set(a, b, c, d);
  }

  pose(W, dt) {
    for (const c of this.list) c.begin();
    const P = W.place;
    if (this.id !== (P?.id || '')) {
      this.reset();
      this.id = P?.id || '';
      this.v = {};
      VIEWS[this.id]?.begin?.(this.v);
    }
    this.dt = dt;
    this.t += dt;
    this.lean = this.night = 0;
    if (P) VIEWS[this.id].pose(this.v, P, this, W);
    // The camera goes over with the floor, a little.
    this.roll = damp(this.roll, this.lean, 9, dt);
    this.camera.roll = this.roll * this.camera.shake;
    for (const c of this.list) c.flush(0);
  }
  on(e, W) {
    const what = SAYS[e.type];
    if (what && e.place === this.id) VIEWS[this.id][what]?.(this, e, W, this.v);
  }
}
