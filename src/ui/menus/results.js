/** The tuner's report: what you did, set against the best you have done, and one word stamped across it. */
import { createElement } from '../dom.js';
import { INSTRUMENTS, STOP_LENGTH, TOUR, startOf, stopAt } from '../../shared/tour.js';
import { Action } from './menu-items.js';
import { TEXT } from '../text.js';

const words = TEXT.results;
export const clock = seconds => {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const upTo = (named, n) => named[Object.keys(named).find(most => n <= most)];

/** `W.tally`, or as much of it as there is. */
export function runOf(W) {
  const { time = W.t, score, trapped, parries, best, hurts } = W.tally || {};
  return { wave: W.encore ? W.wave : undefined, time, score, trapped, parries, best, hurts };
}
const UNKNOWN = 1; // turns lost, when nobody counted
export function verdict({ won, encore, run, wave, instrument = 0 }) {
  if (encore) return upTo(words.encored, wave);
  return won ? upTo(words.won, run.hurts ?? UNKNOWN) : upTo(words.lost, wave - startOf(instrument));
}

export class Results {
  /** report: { won, encore, wave, run, before, fresh } */
  constructor(ui, report) {
    Object.assign(this, { ui, report });
  }
  build(paper) {
    const { ui, report } = this;
    const { run, before, fresh, won, encore } = report;
    createElement('h2', 'ov-head', paper, words.head);
    const table = createElement('dl', 'ov-table', paper);
    for (const k of ['wave', 'score', 'time', 'trapped', 'parries', 'best', 'hurts']) {
      if (run[k] === undefined) continue;
      const print = k === 'time' ? clock : String;
      createElement('dt', '', table, words[k]);
      const beaten = fresh.includes(k);
      const old = before[k] === undefined ? '' : `${words.yours} ${print(before[k])}`;
      createElement('dd', beaten ? 'ov-fresh' : 'ov-old', table, beaten ? words.fresh : old);
      createElement('dd', 'ov-figure', table, print(run[k]));
    }
    const stamp = createElement('div', `ov-stamp ${won || encore ? '' : 'is-lost'}`, paper);
    createElement('span', '', stamp, verdict(report));
    this.stamp = stamp;
    const box = createElement('div', 'ov-rows', paper);
    if (ui.practice) {
      const rows = [new Action(box, TEXT.pause.restart, () => ui.act.restart())];
      return { box, rows, foot: [['back', TEXT.pause.quit]] };
    }
    const rows = [];
    const { instrument } = report;
    const stop = stopAt(report.wave);
    const next = INSTRUMENTS[instrument + 1];
    if (won && next)
      rows.push(new Action(box, `${words.next} ${next.name}`, () => ui.act.start({ wave: startOf(instrument + 1) })));
    if (!won && !encore && TOUR[stop].n > 1)
      rows.push(new Action(box, 'Retry ' + TOUR[stop].name, () => ui.act.start({ wave: stop * STOP_LENGTH })));
    rows.push(
      new Action(box, words.again, () => ui.act.start(encore ? { encore, instrument } : { wave: startOf(instrument) })),
    );
    if (ui.records.beaten(instrument) && !encore)
      rows.push(new Action(box, words.encore, () => ui.act.start({ encore: true, instrument })));
    return { box, rows, foot: [['back', TEXT.pause.quit]] };
  }
}
