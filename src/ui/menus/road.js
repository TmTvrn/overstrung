/** The road, before you set out: what it is, how far you have been, and every part you have ever picked up on it. */
import { FITTING_KINDS } from '../../shared/fitting-drawings.js';
import { roadRecord } from '../records.js';
import { createElement } from '../dom.js';
import { Action, Choice } from './menu-items.js';
import { printFitting } from './fitting-print.js';
import { TEXT } from '../words/index.js';

const words = TEXT.road;
/** The day where you are, as a number: 20261226. It is the seed of the road everybody has today. */
export function today(now = new Date()) {
  return now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
}
const far = best => `${words.stop} ${best.stops}   ·   ${best.score}`;

export class Road {
  constructor(ui) {
    this.ui = ui;
  }
  build(paper) {
    const { ui } = this;
    const { records, settings } = ui;
    const known = kind => records.open || records.found.includes(kind);
    createElement('h2', 'ov-head', paper, words.head);
    createElement('p', 'ov-under', paper, words.under);
    const box = createElement('div', 'ov-rows', paper);
    const line = (name, note, best, day) => {
      const row = new Action(box, name, () => ui.act.start({ road: true, day }));
      row.note = note;
      if (best.stops) createElement('span', 'ov-far', row.element, far(best));
      return row;
    };
    const day = today();
    const rows = [
      line(words.go, words.about, records.best(roadRecord(settings.level)), 0),
      line(words.today, words.todayIs, records.best(roadRecord(settings.level, day)), day),
    ];
    const shelf = createElement('div', 'ov-shelf', paper);
    const prints = FITTING_KINDS.map(kind => printFitting(kind, shelf, known(kind)));
    let at = FITTING_KINDS.findIndex(known);
    const found = FITTING_KINDS.filter(known).length;
    const choices = FITTING_KINDS.map(kind => [kind, known(kind) ? words.parts[kind][0] : words.unknown]);
    const parts = new Choice(box, `${words.shelf}   ${found} / ${FITTING_KINDS.length}`, choices, {
      get: () => FITTING_KINDS[Math.max(0, at)],
      set: kind => {
        at = FITTING_KINDS.indexOf(kind);
        light();
        ui.note();
      },
    });
    parts.said = () => (known(FITTING_KINDS[Math.max(0, at)]) ? words.parts[parts.get()][1] : words.notYet);
    const light = () => prints.forEach((print, i) => print.classList.toggle('is-on', i === Math.max(0, at)));
    prints.forEach((print, i) =>
      print.addEventListener('pointerenter', () => {
        ui.menu?.focus(parts, true);
        parts.to(i);
        ui.note();
      }),
    );
    light();
    rows.push(parts);
    return { box, rows, foot: [['back', TEXT.foot.back]] };
  }
}
