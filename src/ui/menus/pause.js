/** A rest in the music. */
import { createElement } from '../dom.js';
import { Action } from './menu-items.js';
import { TEXT } from '../text.js';

const words = TEXT.pause;

export class Pause {
  constructor(ui) {
    this.ui = ui;
  }
  build(paper) {
    const { ui } = this;
    createElement('h2', 'ov-head', paper, words.head);
    createElement('p', 'ov-under', paper, words.under);
    const box = createElement('div', 'ov-rows ov-narrow', paper);
    const rows = [
      new Action(box, words.resume, () => ui.act.resume()),
      new Action(box, words.how, () => ui.show('how')),
      new Action(box, words.options, () => ui.show('options')),
      new Action(box, words.restart, () => ui.act.restart()),
      new Action(box, words.quit, () => ui.act.quit()),
    ];
    // The last two end your game, so they stand apart and say so.
    const [again, quit] = rows.slice(-2);
    again.element.classList.add('is-apart');
    again.note = quit.note = words.lost;
    return { box, rows, foot: [['back', TEXT.foot.resume]] };
  }
}
