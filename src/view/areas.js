/** The places in the piano. The rules say which one you are in; this has it ready, takes the lights down, changes the set and brings them
    up again. Each has a floor of its own shape (src/shared/arena.js) and all share one
    camera. How each is photographed is in blender/areas.py. */
import { loadArea } from './assets.js';

const HOME = 'soundboard';
/** What a photograph can't hold. `gloss`: how much of a mirror the floor is, against lacquer. `shade`: what is left of the picture where
    somebody's shadow falls, which is the colour of everything but the lamp. `beam`: the lamp's light hanging in the dust. `metal`: what is let into ground you win. `cheer`: how
    much brighter what shines there gets for a good play. `hop`: 0 where what stands about lies over the floor as well, and would bend. */
const LOOK = {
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
