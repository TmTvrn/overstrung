/** A stop is behind you: here is what it was worth, over the next one's curtain. */
import { TOUR } from '../../shared/tour.js';
import { createElement, Fade } from '../dom.js';
import { RANKS, Stopwatch, medal } from '../medals.js';
import { clock, lost } from '../words/figures.js';
import { TEXT } from '../words/index.js';

const HANGS = 2.6; // seconds

export class Prize {
  constructor(root, records, hear) {
    Object.assign(this, { records, hear });
    this.watch = new Stopwatch();
    this.fade = new Fade(createElement('div', 'ov-prize', root), 0.25, 0.4);
    this.fresh();
  }
  fresh() {
    this.watch.reset();
    this.cleared = []; // tonight's stops, and what each was worth
    this.left = 0;
    this.fade.cut(0);
  }
  update(F, level, dt) {
    const done = this.watch.see(F);
    if (done && !F.review) {
      const { stop, time, hurts } = done;
      const earned = this.records.clear(level, TOUR[stop].id, { time, hurts });
      this.cleared.push({ ...done, ...earned });
      // The last of a night is given out with the report.
      if (F.mode === 'play') this.give(earned.medal, done);
    }
    if (this.left && !(this.left = Math.max(0, this.left - dt))) this.fade.want = 0;
    if (F.mode !== 'play') this.fade.want = 0;
    this.fade.step(dt);
  }
  give(rank, { stop, time, hurts }) {
    const { element } = this.fade;
    element.replaceChildren(medal(rank, stop));
    const words = createElement('div', '', element);
    createElement('b', '', words, `${TOUR[stop].name}, ${TEXT.cards.ranks[rank].toLowerCase()}`);
    createElement('span', '', words, `${clock(time)}, ${lost(hurts)}`);
    this.fade.want = 1;
    this.left = HANGS;
    this.hear('medal', RANKS.indexOf(rank) / (RANKS.length - 1));
  }
}
