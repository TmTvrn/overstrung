/** The kinds of line a menu can have. Each is a real button, so a pointer and a screen reader know it for one. `turn(way)` answers left
    and right and returns 0..1, how far along it now is, for the note it plays; undefined if there was nowhere to go. */
import { clamp } from '../../shared/math.js';
import { Spring } from '../../shared/motion.js';
import { createElement } from '../dom.js';

class Row {
  constructor(parent, name, className = '') {
    this.element = createElement('button', `ov-row ${className}`, parent);
    this.element.type = 'button';
    this.element.tabIndex = -1;
    this.element.setAttribute('role', 'menuitem');
    this.label = createElement('span', 'ov-label', this.element, name);
  }
}

/** Does something. */
export class Action extends Row {
  constructor(parent, name, pick, className) {
    super(parent, name, className);
    this.pick = pick;
  }
}

/** One of a few words. `choices`: [[value, word], ...]. */
export class Choice extends Row {
  constructor(parent, name, choices, { get, set, note }) {
    super(parent, name);
    Object.assign(this, { choices, get, set, note });
    const box = createElement('span', 'ov-choice', this.element);
    this.less = createElement('i', 'ov-less', box);
    this.word = createElement('span', 'ov-word', box);
    this.more = createElement('i', 'ov-more', box);
    this.show();
  }
  get at() {
    return Math.max(
      0,
      this.choices.findIndex(([value]) => value === this.get()),
    );
  }
  show() {
    const { at } = this;
    this.word.textContent = this.choices[at][1];
    this.less.classList.toggle('is-end', at === 0);
    this.more.classList.toggle('is-end', at === this.choices.length - 1);
  }
  press(event) {
    this.back = event.target === this.less;
  }
  turn(way) {
    const to = clamp(this.at + way, 0, this.choices.length - 1);
    if (to === this.at) return undefined;
    this.set(this.choices[to][0]);
    this.show();
    return to / (this.choices.length - 1);
  }
  /** Picking goes on to the next, and round again. */
  pick() {
    if (this.back) this.turn(-1);
    else if (this.turn(1) === undefined) {
      this.set(this.choices[0][0]);
      this.show();
    }
    this.back = false;
  }
}

/** How much: a brass weight on a printed scale. */
export class Slider extends Row {
  constructor(parent, name, { least = 0, get, set }) {
    super(parent, name);
    Object.assign(this, { least, get, set, drags: true, steps: Math.round((1 - least) * 10) });
    const box = createElement('span', 'ov-scale', this.element);
    this.line = createElement('span', 'ov-line-scale', box);
    for (let i = 0; i <= this.steps; i++)
      createElement('i', 'ov-tick', this.line).style.left = `${(i / this.steps) * 100}%`;
    this.rail = createElement('span', 'ov-rail', this.line);
    this.weight = createElement('span', 'ov-weight', this.rail);
    this.number = createElement('span', 'ov-number', box);
    this.spring = new Spring(700, 38);
    this.show();
    this.spring.rest(this.k);
    this.place();
  }
  get k() {
    return (this.get() - this.least) / (1 - this.least);
  }
  show() {
    this.number.textContent = Math.round(this.get() * 10);
  }
  place() {
    this.rail.style.transform = `translateX(${(this.spring.x * 100).toFixed(2)}%)`;
  }
  move(dt) {
    this.spring.to = this.k;
    if (this.spring.settled) return;
    this.spring.step(dt);
    this.place();
  }
  to(step) {
    const next = clamp(step, 0, this.steps);
    if (next === Math.round(this.k * this.steps)) return undefined;
    this.set(Math.round((this.least + (next / this.steps) * (1 - this.least)) * 100) / 100);
    this.show();
    return next / this.steps;
  }
  turn(way) {
    return this.to(Math.round(this.k * this.steps) + way);
  }
  /** Take hold of the weight, or put it down anywhere along the scale. */
  press(event) {
    if (!event.target.closest('.ov-scale')) return;
    const { left, width } = this.line.getBoundingClientRect();
    const drag = e => {
      const k = this.to(Math.round(((e.clientX - left) / width) * this.steps));
      if (k !== undefined) this.dragged?.(k);
    };
    const done = () => {
      removeEventListener('pointermove', drag);
      removeEventListener('pointerup', done);
      removeEventListener('pointercancel', done);
    };
    addEventListener('pointermove', drag);
    addEventListener('pointerup', done);
    addEventListener('pointercancel', done);
    drag(event);
  }
}

/** The page turner: the names of the pages along the top of the card. */
export class Tabs extends Row {
  constructor(parent, names, turnTo) {
    super(parent, '', 'ov-pages');
    this.turnTo = turnTo;
    this.keys = Object.keys(names);
    this.tabs = this.keys.map(key => createElement('span', 'ov-page', this.element, names[key]));
    this.at = 0;
  }
  show(key) {
    this.at = this.keys.indexOf(key);
    this.tabs.forEach((tab, i) => tab.classList.toggle('is-open', i === this.at));
  }
  press(event) {
    this.hit = this.tabs.indexOf(event.target);
  }
  turn(way) {
    const to = this.at + way;
    if (to < 0 || to >= this.keys.length) return undefined;
    this.turnTo(this.keys[to]);
    return to / (this.keys.length - 1);
  }
  pick() {
    const to = this.hit >= 0 ? this.hit : (this.at + 1) % this.keys.length;
    this.hit = -1;
    this.turnTo(this.keys[to]);
  }
}

/** A key you can change. */
export class KeyBinding extends Row {
  constructor(parent, name, pick) {
    super(parent, name);
    this.pick = pick;
    this.caps = createElement('span', 'ov-caps', this.element);
  }
  show(names) {
    this.element.classList.remove('is-waiting');
    this.caps.replaceChildren(...names.map(name => createElement('kbd', '', null, name)));
  }
  ask(words) {
    this.element.classList.add('is-waiting');
    this.caps.replaceChildren(createElement('em', '', null, words));
  }
}
