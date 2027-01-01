/** The places on the tour. The rules say which one you are in; this has it ready, takes the lights down, changes the set and brings them
    up again. Each has a floor of its own shape (src/shared/arena.js) and all share one
    camera. How each is photographed is in blender/areas.py. */
import { TOUR } from '../shared/tour.js';
import { loadArea } from './assets.js';
import { bareBoards } from './rendering/bare-boards.js';
import { LOOKS } from './instruments/index.js';

const HOME = 'soundboard';
const LATE = '-finale';
const GIVE_UP = 3; // times it is asked for before the fight goes on without it
// seconds
const DOWN = 0.4;
const UP = 0.9;
const DARK = 0.1; // how much of the lamp stays on you in between

export class Areas {
  /** `change(area)` puts one on the stage; `letGo(set)` takes away what one was built of. */
  constructor(change, letGo) {
    this.change = change;
    this.letGo = letGo;
    this.sets = {}; // the ones that have arrived
    this.asked = {};
    this.failed = {};
    this.near = 0; // whose places are kept ready: an instrument, by its number
    this.shown = HOME;
    this.up = null; // the set that is on the stage: for a place whose own comes late it may be the second
    this.lit = 1;
  }
  look(id = this.shown) {
    return LOOKS[id];
  }
  add(id, area) {
    const was = this.sets[id];
    this.sets[id] = area;
    if (id === HOME) this.up ||= area; // the stage is opened with it
    if (was && was !== this.up) this.release(was); // what is still up is let go when it comes down
  }
  /** Asked for once; after a stumble, again the next time somebody wants it. */
  fetch(id) {
    if (this.sets[id] && !this.sets[id].bare) return Promise.resolve();
    return (this.asked[id] ||= this.load(id).then(
      area => this.add(id, area),
      () => {
        this.failed[id] = (this.failed[id] || 0) + 1;
        if (this.failed[id] < GIVE_UP) this.asked[id] = null;
        // By another light the same place will do; but its walls it has to have.
        else if (!id.endsWith(LATE) && !this.sets[id]) this.add(id, bareBoards(id, this.sets[HOME]));
      },
    ));
  }
  async load(id) {
    if (!id.endsWith(LATE)) return loadArea(id);
    const same = id.slice(0, -LATE.length);
    await this.fetch(same);
    if (!this.sets[same] || this.sets[same].bare) throw new Error(`${same} is missing`);
    return loadArea(id, this.sets[same]);
  }
  /** Every place of one instrument, one after another, the one that is wanted first. Those of the others are let go: a photograph is
      large, and there are too many to keep. */
  travel(instrument, first = HOME) {
    const ours = TOUR.filter(stop => stop.instrument === instrument).flatMap(({ id }) => [id, id + LATE]);
    this.near = instrument;
    return this.keep(first, ours);
  }
  /** The road goes from one instrument to another at every stop: the place you are in, and the next, while you fight in this one. */
  follow({ stops, stop }) {
    const [here, next] = [stops[stop].id, stops[stop + 1]?.id];
    return this.keep(here, next ? [here, next] : [here, here + LATE]);
  }
  async keep(first, ours) {
    this.wanted = ours;
    // Given up on in the last game, it is asked for again in this one.
    for (const id of ours)
      if (this.failed[id] >= GIVE_UP) {
        this.failed[id] = 0;
        this.asked[id] = null;
      }
    for (const id in this.sets)
      if (id !== HOME && id !== this.shown && !ours.includes(id)) {
        const gone = this.sets[id];
        delete this.sets[id];
        this.asked[id] = null;
        this.release(gone);
      }
    for (const id of [first, ...ours]) {
      if (this.wanted !== ours) return; // changed their mind
      if (LOOKS[id]) await this.fetch(id);
    }
  }
  release({ photo, paint, env, set }) {
    photo.dispose();
    env.dispose();
    if (Object.values(this.sets).some(other => other.set === set)) return; // the same place by another light is still wanted
    paint.dispose();
    this.letGo(set);
  }
  fetchAll() {
    return this.travel(this.near);
  }
  /** Is there anything to stand on yet? A night waits in the dark for its first place, but not for ever. */
  has(id) {
    return !LOOKS[id] || !!this.sets[id] || this.failed[id] >= GIVE_UP;
  }
  /** Every picture. Returns how far up the lights are, 0 to 1. A place that hasn't arrived is waited for with the lights on. */
  pose(wanted, finale, dt) {
    let id = LOOKS[wanted] ? wanted : HOME;
    if (finale && LOOKS[id + LATE] && !(this.failed[id + LATE] >= GIVE_UP)) id += LATE;
    const next = this.sets[id];
    if (next && next !== this.up) {
      if (this.cut || this.waited) this.lit = 0;
      else this.lit = Math.max(0, this.lit - dt / DOWN);
      if (!this.lit) {
        this.shown = id;
        const was = this.up;
        this.up = next;
        this.change(next);
        if (!Object.values(this.sets).includes(was)) this.release(was);
        if (this.cut && !this.waited) this.lit = 1;
        this.waited = false;
      }
    } else {
      if (!next) this.fetch(id);
      this.waited = !this.has(id) && (this.cut || this.waited);
      this.lit = this.waited ? 0 : Math.min(1, this.lit + dt / UP);
    }
    if (!this.waited) this.cut = false;
    const k = this.lit * this.lit * (3 - 2 * this.lit);
    return DARK + (1 - DARK) * k;
  }
  /** A new game begins where it begins: no curtain. */
  reset() {
    this.cut = true;
    this.waited = false;
    this.lit = 1;
  }
}
