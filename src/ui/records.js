/** What you have managed before, by difficulty, and what you have already been taught. Kept in the browser; if it won't keep things,
    they are remembered until the page closes. */
import { BOSS_START } from '../shared/tour.js';
const PLACE = 'overstrung.records';
// Shorter tours and retries used the same room names but different start offsets.
// Keep their old scores and unlocks without racing against their times.
export const tourRecord = (level, start = 0) => `tour${BOSS_START + 1}.from${start}.${level}`;
/** Which way is better, and whether only a win counts. An encore is never won, and there longer is better. */
const BETTER = {
  wave: {},
  score: {},
  time: { less: true, won: true },
  hurts: { less: true, won: true },
  trapped: {},
  parries: {},
  best: {},
};

export class Records {
  constructor() {
    this.all = { best: {}, won: {}, taught: [] };
    try {
      const kept = JSON.parse(localStorage.getItem(PLACE));
      if (kept?.best && kept.won && Array.isArray(kept.taught)) this.all = kept;
    } catch {
      /* nothing kept, or nothing readable */
    }
  }
  keep() {
    try {
      localStorage.setItem(PLACE, JSON.stringify(this.all));
    } catch {
      /* until the page closes, then */
    }
  }
  best(level) {
    return this.all.best[level] || {};
  }
  get farthest() {
    return this.all.farthest || 0;
  }
  reach(stop) {
    if (stop <= this.farthest) return;
    this.all.farthest = stop;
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
