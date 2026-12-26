/** The menus are played on the same piano. `k`, 0 to 1, is how far down the list or along the scale you are. */
import { above } from '../scale.js';

const FROM = 57;
const lane = 'ui';

export const MENU_EVENTS = {
  move(a, k) {
    a.note('wire', above(FROM, Math.round(k * 8)), { vol: 0.24, lp: 3200, hold: 0.12, lane });
  },
  pick(a) {
    a.note('wire', 62, { vol: 0.34, lp: 6000, hold: 0.3, lane });
    a.note('wire', 69, { at: a.now + 0.035, vol: 0.24, lp: 6000, hold: 0.35, lane });
    a.one('biteWood', { vol: 0.16, lane });
  },
  back(a) {
    a.note('wire', 57, { vol: 0.26, lp: 1500, hold: 0.09, fall: 2, tau: 0.05, lane });
    a.one('thup', { vol: 0.34, lane });
  },
  start(a) {
    [38, 50, 57, 62, 69].forEach((n, i) =>
      a.note('wire', n, { at: a.now + i * 0.032, vol: 0.34 - i * 0.03, lp: 5000, hold: 0.7, x: i * 3 - 6, lane }),
    );
  },
  /** The card arriving, and the stamp coming down on it. */
  card(a) {
    a.one('card', { vol: 0.5, rate: a.vary(), lane });
  },
  /** A medal is hung up. `k`: how good a one. */
  medal(a, k) {
    a.one('thimble', { vol: 0.3, rate: 1.5 + 0.3 * k, hold: 0.2, lane });
    for (let i = 0; i <= k * 3; i++)
      a.note('wire', above(69, i * 2), { at: a.now + 0.05 + i * 0.07, vol: 0.24, lp: 5200, hold: 0.5, lane });
  },
  stamp(a) {
    a.one('stamp', { vol: 1.8, lane });
  },
};
