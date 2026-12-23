/** The first thing you see: the name in gold on the soundboard, and under it what you can do. */
import { Leaf, lay } from './lettering.js';
import { make, Fade } from './dom.js';
import { Menu } from './menu.js';
import { Do, Choose } from './rows.js';
import { WORDS } from './words.js';
import { clock } from './results.js';

const words = WORDS.title;
const LAST = 6.5; // depth on the floor of the end of the list, clear of the rim
const PITCH = 1.15; // and of each line

export class Title {
  constructor(ui, floor) {
    this.ui = ui;
    this.name = new Leaf(floor, 'ov-title', -3.1, { again: 6.8 });
    this.name.write(WORDS.name);
    this.fade = new Fade(make('div', 'ov-list', floor), 0.5, 0.25);
    this.build();
  }
  /** Built again each time it is shown: winning adds a line. */
  build() {
    const { ui } = this;
    const list = this.fade.element;
    list.replaceChildren();
    const { settings, records } = ui;
    const best = make('span', 'ov-best');
    const farthest = make('span', 'ov-best is-near');
    const showBest = () => {
      const { time } = records.best(settings.level);
      const { wave } = records.best(`encore.${settings.level}`);
      farthest.textContent = wave ? `${WORDS.results.farthest} ${wave}` : '';
      best.textContent = time ? `${WORDS.results.yours} ${clock(time)}` : '';
    };
    this.level = new Choose(list, WORDS.options.rows.level[0], Object.entries(WORDS.options.level), {
      get: () => settings.level,
      set: v => {
        ui.act.set?.('level', v);
        showBest();
      },
    });
    this.level.element.append(best);
    showBest();
    const rows = [new Do(list, words.play, () => ui.act.start?.())];
    if (records.wonAny) {
      const encore = new Do(list, words.encore, () => ui.act.start?.({ encore: true }));
      encore.element.append(farthest);
      rows.push(encore);
    }
    rows.push(this.level);
    rows.push(new Do(list, words.how, () => ui.show('how')));
    rows.push(new Do(list, words.options, () => ui.show('options')));
    for (const row of rows) list.append(row.element);
    lay(list, LAST - (rows.length * PITCH) / 2);
    this.menu = new Menu(list, rows, { hear: ui.hear });
    this.menu.mark(true);
  }
  /** `from`: the card just put away, whose line you come back to. */
  show(on, from) {
    if (on && !this.on) {
      this.build();
      this.menu.focus(this.menu.named(words[from]), true);
    }
    this.on = on;
    this.name.want = this.fade.want = on ? 1 : 0;
  }
  move(dt) {
    this.name.move(dt);
    this.fade.step(dt);
    if (this.fade.shown) this.menu.move(dt);
  }
}
