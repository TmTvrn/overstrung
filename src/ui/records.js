/** What you have managed before, by difficulty, and what you have already been taught. Kept in the browser; if it won't keep things,
    they are remembered until the page closes. */
import { RANKS, medalOf } from './medals.js';
import { starsIn } from './star.js';
import { FINISHES, finishOf } from '../shared/finishes.js';
import { BOSS_START, INSTRUMENTS, TOUR, firstStop } from '../shared/tour.js';
const PLACE = 'overstrung.records';
// Earlier records predate multi-round territory and its scoring bonuses.
// Keep their old scores and unlocks without racing against their times.
export const tourRecord = (level, start = 0) => `tour${BOSS_START + 1}.rounds.from${start}.${level}`;
export const encoreRecord = (level, instrument = 0) => `encore${instrument || ''}.${level}`;
/** `day`: today's road has a best of its own, until tomorrow. */
export const roadRecord = (level, day = 0) => (day ? `day${day}.${level}` : `road.${level}`);
/** Which way is better, and whether only a win counts. An encore is never won, and there longer is better. */
const BETTER = {
  wave: {},
  stops: {},
  score: {},
  time: { less: true, won: true },
  hurts: { less: true, won: true },
  trapped: {},
  parries: {},
  best: {},
};

const isBook = v => !!v && typeof v === 'object' && !Array.isArray(v);
/** What came later than the rest: an older save has none of it, and one that somebody has been at may have anything. Whatever isn't what it
    should be is left out, and the rest is kept. */
const LATER = {
  farthest: v => Number.isInteger(v) && v >= 0,
  stops: isBook,
  etudes: isBook,
  found: v => Array.isArray(v),
  reel: v => typeof v === 'string',
  finishes: v => Array.isArray(v),
  bowed: v => v === true || Number.isInteger(v), // how many instruments there were when it was seen; once it was a yes or no
};
function sound(kept) {
  for (const name in LATER) if (name in kept && !LATER[name](kept[name])) delete kept[name];
  return kept;
}

export class Records {
  constructor({ persistent = true } = {}) {
    this.all = { best: {}, won: {}, taught: [] };
    this.persistent = persistent;
    if (!persistent) return;
    try {
      const kept = JSON.parse(localStorage.getItem(PLACE));
      if (isBook(kept?.best) && isBook(kept.won) && Array.isArray(kept.taught)) this.all = sound(kept);
      // From before the finishes were written down. What they cost has gone up since, and nobody is to lose what they had.
      if (!this.all.finishes)
        this.all.finishes = FINISHES.filter(
          one => (one.once ?? one.stars) <= this.stars || one.id === this.all.reel,
        ).map(one => one.id);
    } catch {
      /* nothing kept, or nothing readable */
    }
  }
  keep() {
    if (!this.persistent) return;
    try {
      localStorage.setItem(PLACE, JSON.stringify(this.all));
    } catch {
      /* until the page closes, then */
    }
  }
  best(level) {
    return this.all.best[level] || {};
  }
  /** The last stop that is open. Whoever had beaten the piano before there was anywhere to go on to may go on. */
  get farthest() {
    if (this.open) return TOUR.length;
    return Math.max(this.all.farthest || 0, this.wonAny ? firstStop(1) : 0);
  }
  /** The last stop you have set foot on. */
  get at() {
    return Math.min(this.farthest, TOUR.length - 1);
  }
  /** The last instrument that is open. */
  get instrument() {
    return TOUR[Math.min(this.farthest, TOUR.length - 1)].instrument;
  }
  /** Has its boss been beaten? */
  beaten(instrument) {
    return this.farthest >= firstStop(instrument + 1);
  }
  reach(stop) {
    if (stop <= this.farthest) return;
    this.all.farthest = stop;
    this.keep();
  }
  // ── stop by stop ──────────────────────────────────────────────────────────
  /** The best you have done at a stop, by its id: { time, hurts, clean }. `clean` is the fastest without losing a turn of wire. */
  stop(level, id) {
    const kept = this.all.stops?.[level]?.[id];
    return kept && typeof kept === 'object' ? kept : {};
  }
  medal(level, id) {
    return medalOf(id, this.stop(level, id));
  }
  /** One got through. Returns what it earned, and whether that is better than what was hanging there. */
  clear(level, id, { time, hurts }) {
    const was = this.stop(level, id);
    const least = (a, b) => (a === undefined ? b : Math.min(a, b));
    const now = { time: least(was.time, time), hurts: least(was.hurts, hurts) };
    if (was.clean !== undefined || !hurts) now.clean = hurts ? was.clean : least(was.clean, time);
    this.all.stops = { ...this.all.stops, [level]: { ...this.all.stops?.[level], [id]: now } };
    this.keep();
    const medal = medalOf(id, { time, hurts, clean: hurts ? undefined : time });
    return { id, time, hurts, medal, better: RANKS.indexOf(medal) > RANKS.indexOf(medalOf(id, was)) };
  }
  // ── what is kept in the album ─────────────────────────────────────────────
  /** The stops whose card you have, in the order of the tour. Whoever was further than that before there were cards has theirs too. */
  get cards() {
    const last = Math.min(this.farthest, TOUR.length - 1);
    return TOUR.map((_, i) => i).filter(i => i <= last);
  }
  /** Have you seen the company take its bow? */
  get bowed() {
    return !!this.all.bowed;
  }
  /** All of it, that is: it has grown since some people saw it, and then this is not a number yet. */
  get met() {
    return this.all.bowed === INSTRUMENTS.length;
  }
  bow() {
    if (this.met) return;
    this.all.bowed = INSTRUMENTS.length;
    this.keep();
  }
  /** The brass parts you have ever picked up on the road. */
  get found() {
    return this.all.found || [];
  }
  find(kind) {
    if (this.found.includes(kind)) return;
    this.all.found = [...this.found, kind];
    this.keep();
  }
  // ── the études ────────────────────────────────────────────────────────────
  /** The stars a piece has given you: a bit for each. */
  etude(id) {
    return this.all.etudes?.[id] || 0;
  }
  /** Each star may be had on its own, so they add up from one go to another. */
  star(id, bits) {
    this.all.etudes = { ...this.all.etudes, [id]: this.etude(id) | bits };
    this.all.finishes = [...new Set([...(this.all.finishes || []), ...this.finishes.map(one => one.id)])];
    this.keep();
  }
  get stars() {
    return Object.values(this.all.etudes || {}).reduce((sum, bits) => sum + starsIn(bits), 0);
  }
  /** The finishes you have: what your stars come to, and any you were ever given, whatever it costs now. */
  get finishes() {
    const had = this.all.finishes || [];
    return FINISHES.filter(one => one.stars <= this.stars || had.includes(one.id));
  }
  /** What your reel is done over in: shared/finishes.js. */
  get reel() {
    return finishOf(this.all.reel).id;
  }
  set reel(id) {
    this.all.reel = id;
    this.keep();
  }
  won(level) {
    return !!this.all.won[level];
  }
  get wonAny() {
    return Object.keys(this.all.won).length > 0;
  }
  /** Returns the bests as they stood before, and which of them this run beat. */
  add(level, won, run) {
    const before = { ...this.best(level) };
    const fresh = [];
    const now = { ...before };
    for (const k in BETTER) {
      const v = run[k];
      if (typeof v !== 'number' || (BETTER[k].won && !won)) continue;
      const old = before[k];
      if (old !== undefined && !(BETTER[k].less ? v < old : v > old)) continue;
      now[k] = v;
      if (old !== undefined) fresh.push(k);
    }
    // Yesterday's road is gone, and nobody can go back to it.
    const day = /^day\d+/.exec(level)?.[0];
    if (day) for (const k in this.all.best) if (/^day\d/.test(k) && !k.startsWith(`${day}.`)) delete this.all.best[k];
    this.all.best[level] = now;
    if (won) this.all.won[level] = true;
    this.keep();
    return { before, fresh };
  }
  taught(name) {
    return this.all.taught.includes(name);
  }
  teach(name) {
    if (this.taught(name)) return;
    this.all.taught.push(name);
    this.keep();
  }
  forget() {
    this.all.taught = [];
    this.keep();
  }
}
