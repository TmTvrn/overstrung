/** The tuner's report: what you did, set against the best you have done, and one word stamped across it. */
import { make } from './dom.js';
import { Do } from './rows.js';
import { WORDS } from './words.js';

const words = WORDS.results;
export const clock = seconds => {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const upTo = (named, n) => named[Object.keys(named).find(most => n <= most)];

/** `W.tally`, or as much of it as there is. */
export function runOf(W) {
  const { time = W.t, chords, parries, best, hurts } = W.tally || {};
  return { wave: W.encore ? W.wave : undefined, time, chords, parries, best, hurts };
}
const UNKNOWN = 1; // turns lost, when nobody counted
export function verdict({ won, encore, run, wave }) {
  if (encore) return upTo(words.encored, wave);
  return won ? upTo(words.won, run.hurts ?? UNKNOWN) : upTo(words.lost, wave);
}

export class Results {
  /** report: { won, encore, wave, run, before, fresh } */
  constructor(ui, report) {
    Object.assign(this, { ui, report });
  }
  build(paper) {
    const { ui, report } = this;
    const { run, before, fresh, won, encore } = report;
    make('h2', 'ov-head', paper, words.head);
    const table = make('dl', 'ov-table', paper);
    for (const k of ['wave', 'time', 'chords', 'parries', 'best', 'hurts']) {
      if (run[k] === undefined) continue;
      const print = k === 'time' ? clock : String;
      make('dt', '', table, words[k]);
      const beaten = fresh.includes(k);
      const old = before[k] === undefined ? '' : `${words.yours} ${print(before[k])}`;
      make('dd', beaten ? 'ov-fresh' : 'ov-old', table, beaten ? words.fresh : old);
      make('dd', 'ov-figure', table, print(run[k]));
    }
    const stamp = make('div', `ov-stamp ${won || encore ? '' : 'is-lost'}`, paper);
    make('span', '', stamp, verdict(report));
    this.stamp = stamp;
    const box = make('div', 'ov-rows ov-narrow', paper);
    const rows = [new Do(box, words.again, () => ui.act.restart?.())];
    if (ui.records.wonAny && !encore) rows.push(new Do(box, words.encore, () => ui.act.start?.({ encore: true })));
    rows.push(new Do(box, words.title, () => ui.act.quit?.()));
    return { box, rows };
  }
}
