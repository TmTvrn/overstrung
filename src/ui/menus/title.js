/** The first thing you see: the name in gold on the soundboard, and under it what you can do. */
import { GoldLettering, layOnFloor } from '../hud/lettering.js';
import { createElement, Fade } from '../dom.js';
import { Menu } from './menu.js';
import { Action, Choice } from './menu-items.js';
import { TEXT } from '../words/index.js';
import { tourRecord } from '../records.js';
import { clock } from '../words/figures.js';
import { INSTRUMENTS, startOf } from '../../shared/tour.js';

const words = TEXT.title;
const HIGH = -3.1; // and of the name, over the first night's list,
const SHORT = 4; // which is so many lines
const MANY = 7; // and more than this are set closer
const PUSHED = 0.45;
const LAST = 6.4; // depth on the floor of the foot of the list, clear of the rim

export class Title {
  constructor(ui, floor) {
    this.ui = ui;
    this.name = new GoldLettering(floor, 'ov-title', HIGH, { again: 6.8 });
    this.name.element.style.left = '11.4em'; // its left edge over the list's, clear of the old string
    this.name.write(TEXT.name);
    this.fade = new Fade(createElement('div', 'ov-list', floor), 0.5, 0.25);
    layOnFloor(this.fade.element, LAST, 'foot');
    this.build();
  }
  /** Built again each time it is shown: reaching the Hammers adds a line. */
  build() {
    const { ui } = this;
    const list = this.fade.element;
    list.replaceChildren();
    const { settings, records } = ui;
    // What you have managed is said beside what would better it, not beside the difficulty it was managed at.
    const best = createElement('span', 'ov-best');
    const start = startOf(records.instrument);
    const showBest = () => {
      const { time } = records.best(tourRecord(settings.level, start));
      best.textContent = time
        ? `${TEXT.results.yours} ${clock(time)}`
        : records.instrument
          ? INSTRUMENTS[records.instrument].name
          : '';
    };
    this.level = new Choice(list, TEXT.options.rows.level[0], Object.entries(TEXT.options.level), {
      get: () => settings.level,
      set: v => {
        ui.act.set('level', v);
        showBest();
      },
    });
    showBest();
    const rows = [];
    if (ui.practice) {
      for (const { name, wave } of ui.practice) rows.push(new Action(list, name, () => ui.act.start({ wave })));
    } else {
      const play = new Action(list, words.play, () => ui.act.start({ wave: start }));
      play.element.append(best);
      rows.push(play);
      if (records.farthest || records.wonAny) {
        rows.push(new Action(list, words.stages, () => ui.show('stages')));
        rows.push(new Action(list, words.etudes, () => ui.show('etudes')));
        rows.push(new Action(list, words.cards, () => ui.show('cards')));
        if (records.bowed) rows.push(new Action(list, words.bows, () => ui.act.bows(() => ui.act.quit())));
      }
    }
    if (!ui.practice && records.beaten(0)) rows.push(new Action(list, words.road, () => ui.show('road')));
    rows.push(this.level);
    rows.push(new Action(list, words.how, () => ui.show('how')));
    rows.push(new Action(list, words.options, () => ui.show('options')));
    for (const row of rows) list.append(row.element);
    list.classList.toggle('is-long', rows.length > MANY);
    // A longer list pushes the name up the floor.
    layOnFloor(this.name.element, HIGH - PUSHED * Math.max(0, rows.length - SHORT));
    ui.night.element.classList.toggle('is-abroad', records.at > 0);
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
