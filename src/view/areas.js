/** The places in the piano. The rules say which one you are in; this has it ready, takes the lights down, changes the set and brings them
    up again. All share one floor and one camera. How each is photographed is in blender/areas.py. */
import * as THREE from 'three';
import { loadArea } from './assets.js';
import { damp } from '../shared/math.js';

const HOME = 'soundboard';
/** What a photograph can't hold. `gloss`: how much of a mirror the floor is, against lacquer. `shade`: what is left of the picture where
    somebody's shadow falls, which is the colour of everything but the lamp. `beam`: the lamp's light hanging in the dust. */
const LOOK = {
  soundboard: { gloss: 1, shade: [0.17, 0.2, 0.27], beam: [1, 0.62, 0.3] },
  hammers: { gloss: 0, shade: [0.24, 0.3, 0.27], beam: [0.9, 0.8, 0.5] },
  keys: { gloss: 1, shade: [0.24, 0.22, 0.25], beam: [0.34, 0.55, 1] },
  pedals: { gloss: 0.35, shade: [0.27, 0.27, 0.27], beam: [0.5, 0.85, 0.75] },
  concert: { gloss: 1.8, shade: [0.32, 0.22, 0.22], beam: [1, 0.72, 0.45] },
  // The same places by another light, for the last fight in them.
  'keys-finale': { gloss: 1, shade: [0.2, 0.19, 0.26], beam: [0, 0, 0] }, // the candle is on the other side
  'concert-finale': { gloss: 1.8, shade: [0.24, 0.24, 0.42], beam: [2.2, 2.1, 1.9] },
};
export const AREAS = Object.keys(LOOK);
const LATE = '-finale';
// seconds
const DOWN = 0.4;
const UP = 0.9;
const DARK = 0.1; // how much of the lamp stays on you in between

export class Areas {
  /** `change(area)` puts one on the stage. */
  constructor(change) {
    this.change = change;
    this.sets = {}; // the ones that have arrived
    this.asked = {};
    this.shown = HOME;
    this.lit = 1;
  }
  look(id = this.shown) {
    return LOOK[id];
  }
  add(id, area) {
    this.sets[id] = area;
  }
  /** Asked for once; after a stumble, again the next time somebody wants it. */
  fetch(id) {
    if (this.sets[id]) return Promise.resolve();
    return (this.asked[id] ||= this.load(id).then(
      area => this.add(id, area),
      () => (this.asked[id] = null),
    ));
  }
  async load(id) {
    if (!id.endsWith(LATE)) return loadArea(id);
    const same = id.slice(0, -LATE.length);
    await this.fetch(same);
    if (!this.sets[same]) throw new Error(`${same} is missing`);
    return loadArea(id, this.sets[same]);
  }
  /** The rest of them, one after another, while the title is up. */
  async fetchAll() {
    for (const id of AREAS) await this.fetch(id);
  }
  /** Every picture. Returns how far up the lights are, 0 to 1. A place that hasn't arrived is waited for with the lights on. */
  pose(wanted, finale, dt) {
    let id = LOOK[wanted] ? wanted : HOME;
    if (finale && LOOK[id + LATE]) id += LATE;
    if (id !== this.shown && this.sets[id]) {
      if (this.cut) this.lit = 0;
      else this.lit = Math.max(0, this.lit - dt / DOWN);
      if (!this.lit) {
        this.shown = id;
        this.change(this.sets[id]);
        if (this.cut) this.lit = 1;
      }
    } else {
      if (id !== this.shown) this.fetch(id);
      this.lit = Math.min(1, this.lit + dt / UP);
    }
    this.cut = false;
    const k = this.lit * this.lit * (3 - 2 * this.lit);
    return DARK + (1 - DARK) * k;
  }
  /** A new game begins where it begins: no curtain. */
  reset() {
    this.cut = true;
    this.lit = 1;
  }
}

// ── Won ground ──────────────────────────────────────────────────────────────
const ACROSS = 256;
const DEEP = 160;
const HALF = [13, 8.125]; // units, from the middle to the picture's edge
const SPREAD = 34; // units a second: how fast the shine runs out over it
const FADE = 7; // a second, once it has got there
const FRONT = 5; // units: how soft the edge of it is as it goes

/** Which of the floor is yours, as a small picture the boards' shader reads. It runs out from where you stood when you won it. */
export class Ground {
  constructor() {
    const c = (this.canvas = document.createElement('canvas'));
    c.width = ACROSS;
    c.height = DEEP;
    this.pen = c.getContext('2d', { willReadFrequently: true });
    this.wanted = new Uint8Array(ACROSS * DEEP);
    this.now = new Float32Array(ACROSS * DEEP);
    this.bytes = new Uint8Array(ACROSS * DEEP);
    this.texture = new THREE.DataTexture(this.bytes, ACROSS, DEEP, THREE.RedFormat);
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;
    this.texture.unpackAlignment = 1;
    this.texture.needsUpdate = true;
    this.half = new THREE.Vector2(...HALF);
    this.reset();
  }
  reset() {
    this.last = null;
    this.moving = false;
    this.contest = 0; // 0 to 1: is this a floor to be won at all
    this.reach = 0;
    this.from = [0, 0];
    this.wanted.fill(0);
    this.now.fill(0);
    this.bytes.fill(0);
    this.texture.needsUpdate = true;
  }
  pose({ claimed, territory, player }, dt) {
    this.contest = damp(this.contest, territory ? 1 : 0, 3, dt);
    const list = territory ? claimed : null;
    if (list !== this.last) this.draw(list, player);
    if (this.moving) this.spread(dt);
  }
  draw(list, { x, z }) {
    this.last = list;
    this.moving = true;
    this.reach = 0;
    this.from[0] = x;
    this.from[1] = z;
    const { pen } = this;
    pen.clearRect(0, 0, ACROSS, DEEP);
    pen.beginPath();
    for (const poly of list || []) {
      poly.forEach(([px, pz], i) => {
        const u = ((px / HALF[0]) * 0.5 + 0.5) * ACROSS;
        const v = ((pz / HALF[1]) * 0.5 + 0.5) * DEEP;
        if (i) pen.lineTo(u, v);
        else pen.moveTo(u, v);
      });
      pen.closePath();
    }
    pen.fill();
    const { data } = pen.getImageData(0, 0, ACROSS, DEEP);
    // Each the mean of its neighbours: a slanting edge drawn this small would show its steps under the wire.
    for (let i = ACROSS + 1; i < this.wanted.length - ACROSS - 1; i++) {
      let sum = 0;
      for (let j = -ACROSS; j <= ACROSS; j += ACROSS) for (let n = -1; n < 2; n++) sum += data[(i + j + n) * 4 + 3];
      this.wanted[i] = sum / 9;
    }
  }
  spread(dt) {
    this.reach += SPREAD * dt;
    const { now, wanted, bytes, from, reach } = this;
    const k = Math.min(1, FADE * dt);
    let left = reach < 30 + FRONT;
    for (let j = 0, i = 0; j < DEEP; j++) {
      const dz = ((j + 0.5) / DEEP - 0.5) * 2 * HALF[1] - from[1];
      for (let n = 0; n < ACROSS; n++, i++) {
        const gap = wanted[i] / 255 - now[i];
        if (!gap) continue;
        const dx = ((n + 0.5) / ACROSS - 0.5) * 2 * HALF[0] - from[0];
        const near = (reach - Math.sqrt(dx * dx + dz * dz)) / FRONT;
        if (near <= 0) continue;
        if (Math.abs(gap) < 0.01) now[i] = wanted[i] / 255;
        else {
          now[i] += gap * k * Math.min(1, near);
          left = true;
        }
        bytes[i] = now[i] * 255;
      }
    }
    this.moving = left;
    this.texture.needsUpdate = true;
  }
}
