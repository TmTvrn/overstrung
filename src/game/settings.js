/** What the player has chosen. One plain object, saved in the browser, checked on the way in so an old or broken save never breaks the game. */
import { DEFAULT_KEYS } from '../shared/default-keys.js';

const share = (otherwise, least = 0) => ({ otherwise, check: v => typeof v === 'number' && v >= least && v <= 1 });
const flag = otherwise => ({ otherwise, check: v => typeof v === 'boolean' });
const one = (...choices) => ({ otherwise: choices[0], check: v => choices.includes(v) });
const isKeys = v =>
  !!v &&
  Object.keys(DEFAULT_KEYS).every(
    k => Array.isArray(v[k]) && v[k].length > 0 && v[k].every(c => typeof c === 'string'),
  );

const SHAPE = {
  quality: one('auto', 'low', 'medium', 'high', 'ultra'),
  sharpness: share(1, 0.5),
  shake: share(1),
  flashes: share(1),
  master: share(0.9),
  music: share(0.8),
  effects: share(1),
  strings: one('live', 'classic', 'hybrid', 'first'), // the last two only from the address bar: audio/physical/controller.js
  rumble: flag(true),
  hints: flag(true),
  stats: flag(false),
  level: one('true', 'gentle', 'fierce'),
  text: one(1, 1.2, 1.4), // lettering, times its usual size
  keys: { otherwise: DEFAULT_KEYS, check: isKeys },
};
const PLACE = 'overstrung.settings';

export const defaults = () =>
  structuredClone(Object.fromEntries(Object.entries(SHAPE).map(([k, s]) => [k, s.otherwise])));

export class Settings {
  /** `fixed` wins over what was saved and is never saved itself: the film tool and the address bar use it.
      `usual`: what suits this computer better than our defaults, for whatever the player hasn't chosen. */
  constructor(fixed = {}, usual = {}) {
    this.now = { ...defaults(), ...usual };
    this.fixed = fixed;
    this.told = [];
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(PLACE));
    } catch {
      /* private browsing, or never saved */
    }
    for (const from of [saved, fixed])
      for (const k in SHAPE) if (from && SHAPE[k].check(from[k])) this.now[k] = structuredClone(from[k]);
  }
  /** Calls `f(settings)` now, and again whenever something changes. */
  tell(f) {
    this.told.push(f);
    f(this.now);
  }
  set(key, value) {
    if (!SHAPE[key]?.check(value)) return false;
    this.now[key] = value;
    delete this.fixed[key];
    try {
      localStorage.setItem(PLACE, JSON.stringify({ ...this.now, ...this.unsaved() }));
    } catch {
      /* it still holds until the page closes */
    }
    for (const f of this.told) f(this.now);
    return true;
  }
  unsaved() {
    return Object.fromEntries(Object.keys(this.fixed).map(k => [k, undefined]));
  }
}
