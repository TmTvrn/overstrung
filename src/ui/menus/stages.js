/** The tour, a page to an instrument: where you may begin. */
import { INSTRUMENTS, STOP_LENGTH, firstStop } from '../../shared/tour.js';
import { encoreRecord } from '../records.js';
import { createElement } from '../dom.js';
import { Action, Tabs } from './menu-items.js';
import { TEXT } from '../words/index.js';
import { RANKS, medal } from '../medals.js';
import { clock } from './results.js';
import { goal, lost } from './album.js';

const words = TEXT.stages;

export class Stages {
  constructor(ui, instrument = ui.records.instrument) {
    this.ui = ui;
    this.instrument = instrument;
  }
  /** Those that are open. */
  get open() {
    return INSTRUMENTS.slice(0, this.ui.records.instrument + 1);
  }
  build(paper) {
    const { ui, instrument, open } = this;
    const { records, settings } = ui;
    createElement('h2', 'ov-head', paper, words.head);
    const box = createElement('div', 'ov-rows', paper);
    const rows = [];
    if (open.length > 1) {
      const names = Object.fromEntries(open.map(({ id, name }) => [id, name]));
      const pages = new Tabs(box, names, id =>
        ui.turnTo(
          new Stages(
            ui,
            INSTRUMENTS.findIndex(i => i.id === id),
          ),
        ),
      );
      pages.show(INSTRUMENTS[instrument].id);
      rows.push(pages);
    }
    createElement('p', 'ov-under', box, words.places[instrument]);
    const first = firstStop(instrument);
    INSTRUMENTS[instrument].stops.forEach((stop, i) => {
      if (first + i > records.farthest) return;
      const row = new Action(box, `${instrument + 1}–${i + 1}   ${stop.name}`, () =>
        ui.act.start({ wave: (first + i) * STOP_LENGTH }),
      );
      row.note = words[stop.id];
      const rank = records.medal(settings.level, stop.id);
      if (rank) {
        // Once you have been through it you know what to do there, so it says how well you have done it instead.
        const { time, hurts } = records.stop(settings.level, stop.id);
        row.element.append(medal(rank, first + i));
        row.note = `${clock(time)}, ${lost(hurts)}. ${rank === RANKS.at(-1) ? '' : goal(stop.id)}`;
      }
      rows.push(row);
    });
    if (records.beaten(instrument)) {
      const encore = new Action(box, TEXT.title.encore, () => ui.act.start({ encore: true, instrument }));
      const { wave } = records.best(encoreRecord(settings.level, instrument));
      encore.element.classList.add('is-apart');
      encore.note = wave ? TEXT.results.farthest + ' ' + wave : words.encore;
      rows.push(encore);
    }
    const foot = [['back', TEXT.foot.back]];
    if (open.length > 1) foot.push(['turn', TEXT.foot.turn]);
    return { box, rows, foot };
  }
  turnPage(way) {
    const { ui, open } = this;
    const to = (this.instrument + way + open.length) % open.length;
    const among = ui.menu.at > 0;
    ui.turnTo(new Stages(ui, to));
    if (among) ui.menu.focus(ui.menu.rows[1], true);
    ui.hear('move', open.length > 1 ? to / (open.length - 1) : 0);
  }
}
