/** A rest in the music. */
import { make } from './dom.js';
import { Do } from './rows.js';
import { WORDS } from './words.js';

const words = WORDS.pause;

export class Pause {
  constructor(ui) {
    this.ui = ui;
  }
  build(paper) {
    const { ui } = this;
    make('h2', 'ov-head', paper, words.head);
    make('p', 'ov-under', paper, words.under);
    const box = make('div', 'ov-rows ov-narrow', paper);
    const rows = [
      new Do(box, words.resume, () => ui.act.resume?.()),
      new Do(box, words.how, () => ui.show('how')),
      new Do(box, words.options, () => ui.show('options')),
      new Do(box, words.restart, () => ui.act.restart?.()),
      new Do(box, words.quit, () => ui.act.quit?.()),
    ];
    return { box, rows, foot: WORDS.foot.resume };
  }
}
