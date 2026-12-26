/** Every setting, on four pages of one card. A change is made as you make it: you see it behind the card, or hear it. */
import { createElement } from '../dom.js';
import { Action, Choice, Slider, Tabs, KeyBinding } from './menu-items.js';
import { DEFAULT_KEYS } from '../../shared/default-keys.js';
import { TEXT, fillIn } from '../words/index.js';
import { keyName } from '../words/input-names.js';

const words = TEXT.options;
const list = named => Object.entries(named);
const sizes = Object.keys(words.text)
  .map(Number)
  .sort((a, b) => a - b)
  .map(v => [v, words.text[v]]);
/** Give `what` this key. If another action had it, that one takes the key given up: nothing is ever left without one. */
export function rebind(keys, what, code) {
  const next = Object.fromEntries(Object.entries(keys).map(([k, codes]) => [k, codes.slice()]));
  const old = next[what][0];
  if (old === code) return { next, traded: null };
  const other = Object.keys(next).find(k => k !== what && next[k].includes(code));
  if (other) next[other][next[other].indexOf(code)] = old;
  next[what] = [code, ...next[what].slice(1).filter(c => c !== code)];
  return { next, traded: other || null };
}

let last = 'picture'; // the page it was left on, and opens at

export class Options {
  constructor(ui, page = last) {
    this.ui = ui;
    this.page = last = page;
    this.asking = null;
    this.before = null; // the keys as they were, while they can still be had back
  }
  // ── the lines ─────────────────────────────────────────────────────────────
  named(id) {
    return { name: words.rows[id][0], note: words.rows[id][1] };
  }
  bound(key) {
    const { ui } = this;
    return { get: () => ui.settings[key], set: v => ui.act.set(key, v) };
  }
  add(id, make) {
    const { name, note } = this.named(id);
    const row = make(name);
    row.note = note;
    this.rows.push(row);
    return row;
  }
  slide(id, least) {
    this.add(id, name => new Slider(this.box, name, { least, ...this.bound(id) })).dragged = k =>
      this.ui.hear('move', k);
  }
  choose(id, choices, bound = this.bound(id)) {
    return this.add(id, name => new Choice(this.box, name, choices, bound));
  }
  flag(id, bound) {
    this.choose(
      id,
      [
        [false, words.off],
        [true, words.on],
      ],
      bound,
    );
  }

  // ── the pages ─────────────────────────────────────────────────────────────
  picture() {
    this.choose('quality', list(words.quality));
    this.slide('sharpness', 0.5);
    this.flag('full', {
      get: () => !!document.fullscreenElement,
      set: () => this.ui.act.fullscreen()?.catch?.(() => {}),
    });
    if (this.ui.settings.text !== undefined) this.choose('text', sizes);
    this.flag('stats');
  }
  sound() {
    for (const id of ['master', 'music', 'effects']) this.slide(id, 0);
    this.choose('strings', list(words.strings));
    this.rows.at(-1).element.classList.add('is-apart');
  }
  hands() {
    this.keyRows = {};
    for (const what in words.keys) {
      const row = new KeyBinding(this.box, words.keys[what], () => this.ask(what));
      row.note = words.rows.keys[1];
      this.rows.push(row);
      this.keyRows[what] = row;
    }
    this.reset = this.add('defaults', name => new Action(this.box, name, () => this.putBack()));
    this.reset.element.classList.add('is-apart');
    this.showKeys();
  }
  play() {
    const level = this.choose('level', list(words.level));
    level.said = () => {
      const what = words.levels[this.ui.settings.level];
      return this.ui.under === 'pause' ? `${what} ${words.rows.level[1]}` : what;
    };
    this.flag('hints');
    // how it feels
    this.slide('shake', 0);
    this.rows.at(-1).element.classList.add('is-apart');
    this.slide('flashes', 0);
    this.flag('rumble');
  }

  /** Fills the card and returns its lines. */
  build(paper) {
    createElement('h2', 'ov-head', paper, words.head);
    this.rows = [];
    this.box = createElement('div', 'ov-rows', paper);
    const pages = new Tabs(this.box, words.pages, key => this.ui.turnTo(new Options(this.ui, key)));
    pages.show(this.page);
    this.rows.push(pages);
    this[this.page]();
    const foot = [
      ['back', TEXT.foot.back],
      ['turn', TEXT.foot.turn],
    ];
    return { box: this.box, rows: this.rows, foot };
  }
  /** From anywhere on the page. If you were among the lines you land on the first of the new ones, not on the names of the pages. */
  turnPage(way) {
    const { ui } = this;
    const all = Object.keys(words.pages);
    const to = (all.indexOf(this.page) + way + all.length) % all.length;
    const among = ui.menu.at > 0;
    ui.turnTo(new Options(ui, all[to]));
    if (among) ui.menu.focus(ui.menu.rows[1], true);
    ui.hear('move', to / (all.length - 1));
  }
  /** Settings changed, here or elsewhere. */
  refresh() {
    for (const row of this.rows) if (row instanceof Choice || row instanceof Slider) row.show();
  }

  // ── changing a key ────────────────────────────────────────────────────────
  showKeys() {
    const { keys } = this.ui.settings;
    for (const what in this.keyRows) this.keyRows[what].show(keys[what].map(keyName));
  }
  setKeys(keys) {
    this.ui.act.set('keys', keys);
    this.showKeys();
  }
  /** All the keys as they came; and, until something else is changed, back again. */
  putBack() {
    this.cancel();
    const { keys } = this.ui.settings;
    const { before } = this;
    const next = before || structuredClone(DEFAULT_KEYS);
    if (!before && JSON.stringify(next) === JSON.stringify(keys)) return;
    this.setKeys(next);
    this.canUndo(before ? null : keys);
    this.ui.note();
  }
  canUndo(keys) {
    this.before = keys;
    const { name, note } = this.named(keys ? 'undo' : 'defaults');
    this.reset.label.textContent = name;
    this.reset.note = note;
  }
  ask(what) {
    this.cancel();
    this.asking = what;
    this.keyRows[what].ask(words.press);
    this.ui.note(what === 'pause' ? words.anyKey : words.waiting); // Esc is a fair choice for Pause
  }
  /** Every key comes here while one is being chosen. */
  key(code) {
    const what = this.asking;
    if (!what) return false;
    this.asking = null;
    if (code === 'Escape' && what !== 'pause') {
      this.showKeys();
      this.ui.note();
      this.ui.hear('back');
      return true;
    }
    const { next, traded } = rebind(this.ui.settings.keys, what, code);
    this.setKeys(next);
    this.canUndo(null);
    this.ui.hear('pick');
    this.ui.note(traded && fillIn(words.traded, { key: keyName(code), other: words.keys[traded] }));
    return true;
  }
  cancel() {
    if (!this.asking) return false;
    this.asking = null;
    this.showKeys();
    this.ui.note();
    return true;
  }
}
