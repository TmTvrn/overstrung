/** The book of études: eight to an instrument, on two facing pages. What a piece asks for is written out underneath as you come to it, and at
    the foot is what your stars have bought your reel. */
import { BOOKS } from '../../sim/etudes/index.js';
import { FINISHES, finishOf } from '../../shared/finishes.js';
import { INSTRUMENTS } from '../../shared/tour.js';
import { ETUDES, PIECES } from '../words/etudes.js';
import { createElement } from '../dom.js';
import { TEXT, fillIn } from '../words/index.js';
import { printReel } from './reel-print.js';
import { printStars } from '../star.js';
import { Action, Choice, Tabs } from './menu-items.js';

const PAGE = 4; // pieces

/** The furthest one of those you have been to that there is any music for. */
const lastBook = instrument => {
  while (!BOOKS[instrument].length) instrument--;
  return instrument;
};

export class Etudes {
  /** `at`: the piece whose line you begin on. */
  constructor(ui, instrument = lastBook(ui.records.instrument), at = '') {
    Object.assign(this, { ui, instrument, at });
  }
  get open() {
    return INSTRUMENTS.slice(0, this.ui.records.instrument + 1).filter((_, i) => BOOKS[i].length);
  }
  build(paper) {
    const { ui, instrument, open } = this;
    const { records } = ui;
    createElement('h2', 'ov-head', paper, ETUDES.head);
    const all = BOOKS.reduce((n, book) => n + book.length, 0) * 3;
    createElement('p', 'ov-under', paper, `${ETUDES.under}. ${records.stars} ${ETUDES.of} ${all} stars`);
    const box = createElement('div', 'ov-rows', paper);
    const rows = [];
    if (open.length > 1) {
      const names = Object.fromEntries(open.map(({ id, name }) => [id, name]));
      const pages = new Tabs(box, names, id => {
        const to = INSTRUMENTS.findIndex(i => i.id === id);
        ui.turnTo(new Etudes(ui, to));
      });
      pages.show(INSTRUMENTS[instrument].id);
      rows.push(pages);
    }
    const spread = createElement('div', 'ov-spread', box);
    this.lines = BOOKS[instrument].map((piece, i) => {
      const row = new Action(spread, PIECES[piece.id].name, () => ui.act.start({ etude: piece.id }));
      row.piece = piece.id;
      row.element.style.order = (i % PAGE) * 2 + (i >= PAGE ? 1 : 0);
      row.element.dataset.n = i + 1;
      row.element.classList.toggle('is-boss', !!piece.finale);
      printStars(createElement('span', 'ov-pips', row.element), records.etude(piece.id));
      row.said = () => this.tell(piece.id);
      // Across to the facing page.
      row.turn = way => {
        const to = this.lines[i + way * PAGE];
        if (to) ui.menu.focus(to);
      };
      return row;
    });
    rows.push(...this.lines, this.reel(box));
    this.page = createElement('div', 'ov-piece', paper);
    this.asked = createElement('p', 'ov-asked', this.page);
    this.marks = createElement('div', 'ov-marks', this.page);
    const foot = [
      ['back', TEXT.foot.back],
      ['pick', ETUDES.foot.play],
    ];
    if (open.length > 1) foot.push(['turn', TEXT.foot.turn]);
    return { box, rows, foot };
  }
  /** Called once it is down: back on the line you came from, or on the first piece you haven't done. */
  opened() {
    const { menu, records } = this.ui;
    const row = this.lines.find(line => line.piece === this.at) || this.lines.find(line => !records.etude(line.piece));
    menu.focus(row || this.lines[0], true);
  }
  reel(box) {
    const { ui } = this;
    const { records } = ui;
    const have = FINISHES.filter(one => one.stars <= records.stars);
    const choice = new Choice(
      box,
      ETUDES.reel,
      have.map(({ id }) => [id, ETUDES.finishes[id][0]]),
      {
        get: () => records.reel,
        set: id => {
          ui.act.wear(id);
          this.print.replaceWith((this.print = printReel(finishOf(id))));
          ui.note();
        },
      },
    );
    choice.element.classList.add('is-apart', 'ov-reel');
    this.print = printReel(finishOf(records.reel));
    choice.label.after(this.print);
    choice.said = () => {
      const next = FINISHES[have.length];
      const left = next && next.stars - records.stars;
      this.write(ETUDES.finishes[records.reel][1], [
        next ? `${ETUDES.finishes[next.id][0]}: ${left} ${left === 1 ? ETUDES.one : ETUDES.more}` : '',
      ]);
      return '';
    };
    return choice;
  }
  /** What a piece is about, and what each star wants. */
  tell(id) {
    if (!this.page) return '';
    const { line, well, best } = PIECES[id];
    const got = this.ui.records.etude(id);
    this.write(line, [well, best], got);
    return '';
  }
  write(line, marks, got = null) {
    if (!this.page) return;
    this.asked.textContent = line;
    this.marks.replaceChildren(
      ...marks.map((words, i) => {
        const mark = createElement('span', 'ov-mark');
        if (got !== null) {
          const pips = printStars(mark, got & (2 << i) ? 7 : 0);
          pips[1].remove();
          pips[2].remove();
        }
        mark.append(words);
        return mark;
      }),
    );
  }
  turnPage(way) {
    const { ui, open } = this;
    const to = (this.instrument + way + open.length) % open.length;
    ui.turnTo(new Etudes(ui, to));
    ui.hear('move', open.length > 1 ? to / (open.length - 1) : 0);
  }
  key(code) {
    const id = this.ui.menu?.row.piece;
    if (code !== 'KeyH' || !id || !this.ui.mayHear(id)) return false;
    this.ui.act.hear(id);
    return true;
  }
}

/** A piece finished: its stars, brought down one after another, and what to play next. */
export class EtudeDone {
  constructor(ui, { id, stars, before, fresh, came }) {
    Object.assign(this, { ui, id, stars, before, fresh, came });
  }
  build(paper) {
    const { ui, id, stars, before, fresh, came } = this;
    const { records } = ui;
    const words = PIECES[id];
    createElement('h2', 'ov-head', paper, words.name);
    const row = createElement('div', 'ov-given', paper);
    printStars(row, stars).forEach((star, i) => star.style.setProperty('--late', `${0.25 + i * 0.22}s`));
    const list = createElement('dl', 'ov-table ov-asks', paper);
    [ETUDES.well[1], words.well, words.best].forEach((what, i) => {
      const got = stars & (1 << i);
      const mark = createElement('dt', got ? 'is-got' : '', list);
      printStars(mark, got ? 7 : 0).forEach((star, k) => k && star.remove());
      mark.append(what);
      // Missed this time: is it yours already, and if not, how near were you?
      const old = before & (1 << i) ? ETUDES.had : fillIn(ETUDES.came, { n: came[i - 1] });
      createElement('dd', 'ov-old', list, got ? '' : old);
    });
    const box = createElement('div', 'ov-rows', paper);
    const rows = [];
    const next = this.next();
    const all = stars === 7;
    if (next) rows.push(new Action(box, `${ETUDES.next}: ${PIECES[next].name}`, () => ui.act.start({ etude: next })));
    const again = new Action(box, ETUDES.again, () => ui.act.restart());
    // With something left to get, that is what you are most likely after.
    if (all || !next) rows.push(again);
    else rows.unshift(again);
    if (fresh) {
      const [name] = ETUDES.finishes[fresh];
      const row = new Action(box, `${ETUDES.unlocked}: ${name}`, () => {
        ui.act.wear(fresh);
        row.element.classList.add('is-worn');
        ui.note(ETUDES.worn);
      });
      row.element.classList.add('ov-reel', 'is-apart');
      row.label.after(printReel(finishOf(fresh)));
      row.note = ETUDES.wear;
      rows.push(row);
    }
    rows.push(new Action(box, ETUDES.book, () => ui.act.book()));
    for (const { element } of rows) box.append(element);
    return { box, rows, foot: [['back', ETUDES.book]] };
  }
  /** The one after it in the book, or the first of the next book, if you have been there. */
  next() {
    const { records } = this.ui;
    const book = BOOKS.findIndex(pieces => pieces.some(piece => piece.id === this.id));
    const at = BOOKS[book].findIndex(piece => piece.id === this.id);
    return BOOKS[book][at + 1]?.id || (book < records.instrument && BOOKS[book + 1]?.[0]?.id) || '';
  }
}
