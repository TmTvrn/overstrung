/** Every setting, on four pages of one card. A change is made as you make it: you see it behind the card, or hear it. */
import { createElement } from '../dom.js';
import { Action, Choice, Slider, Tabs, KeyBinding } from './menu-items.js';
import { DEFAULT_KEYS } from '../../shared/default-keys.js';
import { TEXT, fillIn } from '../text.js';
import { keyName } from '../input-names.js';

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

export class Options {
  constructor(ui, page = 'picture') {
    this.ui = ui;
    this.page = page;
    this.asking = null;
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
    this.slide('shake', 0);
    this.slide('flashes', 0);
    this.flag('full', {
      get: () => !!document.fullscreenElement,
      set: () => this.ui.act.fullscreen()?.catch?.(() => {}),
    });
    if (this.ui.settings.text !== undefined) this.choose('text', sizes);
    this.flag('stats');
  }
  sound() {
    for (const id of ['master', 'music', 'effects']) this.slide(id, 0);
  }
  hands() {
    this.keyRows = {};
    for (const what in words.keys) {
      const row = new KeyBinding(this.box, words.keys[what], () => this.ask(what));
      row.note = words.rows.keys[1];
      this.rows.push(row);
      this.keyRows[what] = row;
    }
    this.add('defaults', name => new Action(this.box, name, () => this.setKeys(structuredClone(DEFAULT_KEYS))));
    this.flag('rumble');
    this.showKeys();
  }
  play() {
    const level = this.choose('level', list(words.level));
    level.said = () => words.levels[this.ui.settings.level];
    this.flag('hints');
  }

  /** Fills the card and returns its lines. */
  build(paper) {
    createElement('h2', 'ov-head', paper, words.head);
    this.rows = [];
    this.box = createElement('div', 'ov-rows', paper);
    const pages = new Tabs(this.box, words.pages, key => this.ui.turnTo(new Options(this.ui, key)));
    pages.show(this.page);
    pages.note = words.rows.page[1];
    this.rows.push(pages);
    this[this.page]();
    return { box: this.box, rows: this.rows, foot: TEXT.foot.back };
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
  ask(what) {
    this.asking = what;
    this.keyRows[what].ask(words.press);
    this.ui.note(words.waiting);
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
