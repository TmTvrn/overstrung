/** What a stop is worth, by how you got through it. Nothing here is kept: a medal is only a way of looking at the records. */
import { STOP_LENGTH, TOUR, stopAt } from '../shared/tour.js';
import { createSvg } from './dom.js';

/** From nothing up. They are what strings are wound with. */
export const RANKS = ['', 'copper', 'silver', 'gold'];
/** Seconds for a stop's four encounters, without losing a turn of wire: about what a good player takes on a good night. */
export const PAR = {
  soundboard: 90,
  hammers: 90,
  keys: 90,
  pedals: 125,
  concert: 150,
  koa: 90,
  pegs: 105,
  soundhole: 130,
  drum: 125,
  plectrum: 125,
  path: 170,
  cutaway: 95,
  trapeze: 130,
  shag: 120,
  bouts: 110,
  scroll: 130,
  case: 150,
};
const FEW = 2; // turns lost, and it is silver still

export function medalOf(id, { time, hurts, clean }) {
  if (time === undefined) return '';
  if (clean !== undefined && clean <= PAR[id]) return 'gold';
  return hurts <= FEW ? 'silver' : 'copper';
}

/** Watches a run go by and says when a stop is behind you, and how it went. Also the two things worth telling afterwards. */
export class Stopwatch {
  constructor() {
    this.reset();
  }
  reset() {
    this.stop = -1; // where you are, or nowhere yet
    this.time = this.hurts = 0; // the run's, as you arrived
    this.trap = { most: 0, stop: -1 }; // most shut in by one trap
    this.throw = { most: 0, stop: -1 }; // most struck by one throw
    this.passed = []; // what `through` has returned so far
  }
  /** One picture's worth. Returns { stop, time, hurts } once, when you have got through it. */
  see(F) {
    let done = null;
    const T = F.tally;
    if (!T) return done;
    for (let i = 0; i < F.heard.length; i++) {
      const e = F.heard[i];
      if (e.type === 'chord' && e.enemies?.length > this.trap.most) {
        this.trap.most = e.enemies.length;
        this.trap.stop = this.stop;
      }
      if (F.encore || F.road) continue; // their waves are nobody's stops
      if (e.type === 'wave') {
        // Begun in the middle, a stop has no time worth keeping.
        if ((e.n - 1) % STOP_LENGTH) continue;
        done = this.through(T) || done;
        this.stop = stopAt(e.n);
        this.time = T.time;
        this.hurts = T.hurts;
      } else if (e.type === 'won') done = this.through(T) || done;
    }
    if (T.best > this.throw.most) {
      this.throw.most = T.best;
      this.throw.stop = this.stop;
    }
    return done;
  }
  through(T) {
    if (this.stop < 0) return null;
    const done = { stop: this.stop, time: T.time - this.time, hurts: T.hurts - this.hurts };
    this.passed.push(done);
    this.stop = -1;
    return done;
  }
}

/** The thing itself: a disc on a scrap of ribbon, struck with the number of the stop and a tuning fork. */
export function medal(rank, stop) {
  const { instrument, n } = TOUR[stop];
  const svg = createSvg('svg', { viewBox: '0 0 40 52', class: `ov-medal is-${rank || 'none'}` });
  svg.innerHTML = `<path class="ribbon" d="M11 0h18l-4 18h-10z"/><path class="stripe" d="M18 0h4l-.8 18h-2.4z"/>
    <circle class="rim" cx="20" cy="33" r="17"/><circle class="face" cx="20" cy="33" r="14"/>
    <path class="fork" d="M15 21v8a5 5 0 0 0 10 0v-8M20 34v3"/><text x="20" y="44.4" text-anchor="middle">${instrument + 1}–${n}</text>
    <path class="shine" d="M8.5 27a13 13 0 0 1 8-6.6"/>`;
  return svg;
}
