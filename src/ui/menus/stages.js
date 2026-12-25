import { STOP_LENGTH, TOUR } from '../../shared/tour.js';
import { createElement } from '../dom.js';
import { Action } from './menu-items.js';
import { TEXT } from '../text.js';

export class Stages {
  constructor(ui) {
    this.ui = ui;
  }
  build(paper) {
    const { ui } = this;
    const { records, settings } = ui;
    const words = TEXT.stages;
    createElement('h2', 'ov-head', paper, words.head);
    createElement('p', 'ov-under', paper, words.under);
    const box = createElement('div', 'ov-rows ov-narrow', paper);
    const rows = TOUR.slice(0, records.farthest + 1).map((stop, index) => {
      const row = new Action(box, '1–' + (index + 1) + '   ' + stop.name, () =>
        ui.act.start({ wave: index * STOP_LENGTH }),
      );
      row.note = words[stop.id];
      return row;
    });
    if (records.wonAny) {
      const encore = new Action(box, TEXT.title.encore, () => ui.act.start({ encore: true }));
      const { wave } = records.best('encore.' + settings.level);
      encore.element.classList.add('is-apart');
      encore.note = wave ? TEXT.results.farthest + ' ' + wave : words.encore;
      rows.push(encore);
    }
    return { box, rows, foot: [['back', TEXT.foot.back]] };
  }
}
