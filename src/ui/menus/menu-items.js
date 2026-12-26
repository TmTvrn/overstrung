/** The kinds of line a menu can have. Each is a real button, so a pointer and a screen reader know it for one. `turn(way)` answers left
    and right and returns 0..1, how far along it now is, for the note it plays; undefined if there was nowhere to go. */
import { clamp } from '../../shared/math.js';
import { Spring } from '../../shared/motion.js';
import { motion } from '../calm.js';
import { createElement } from '../dom.js';

/** How far the lettering's ink reaches above and below the middle of a line, in its own em: an l's top, a y's tail. */
const RISES = 0.41;
const HANGS = 0.5;
const WIRE = 0.3; // em of the page, how thick the wire looks
const CLEAR = 0.1; // and the least there is between it and a tail, however large the lettering

class Row {
  constructor(parent, name, className = '') {
    this.element = createElement('button', `ov-row ${className}`, parent);
    this.element.type = 'button';
    this.element.tabIndex = -1;
    this.element.setAttribute('role', 'menuitem');
    this.label = createElement('span', 'ov-label', this.element, name);
  }
  /** Where the wire goes when this is the line you are on, in em of the page: a quarter of the way from this line's ink to the next one's,
      so that it plainly belongs to this one. */
  measure(em) {
    const { offsetTop, offsetHeight, offsetLeft, offsetWidth } = this.element;
    const letter = parseFloat(getComputedStyle(this.element).fontSize) / em;
    const tall = offsetHeight / em;
    const gap = Math.max(CLEAR, (tall - (RISES + HANGS) * letter - WIRE) / 4);
    this.wire = {
      y: offsetTop / em + tall / 2 + HANGS * letter + gap + WIRE / 2,
      x: offsetLeft / em,
      wide: offsetWidth / em,
    };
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
    const box = (this.box = createElement('span', 'ov-choice', this.element));
    this.way = 1;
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
  /** The left half goes back and the right half on. */
  press({ target, clientX }) {
    this.way = 1;
    this.arrow = target === this.less || target === this.more;
    if (!this.box.contains(target)) return;
    const { left, width } = this.box.getBoundingClientRect();
    if (clientX < left + width / 2) this.way = -1;
  }
  turn(way) {
    return this.to(this.at + way);
  }
  to(i) {
    const to = clamp(i, 0, this.choices.length - 1);
    if (to === this.at) return undefined;
    this.set(this.choices[to][0]);
    this.show();
    return to / (this.choices.length - 1);
  }
  /** Goes round again at the end, except from an arrow, which can be seen to be spent. */
  pick() {
    const { way, arrow } = this;
    this.way = 1;
    this.arrow = false;
    if (this.turn(way) === undefined && !arrow) this.to(way > 0 ? 0 : this.choices.length - 1);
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
    const { element } = this;
    element.setAttribute('role', 'slider');
    element.ariaLabel = name;
    element.ariaValueMin = Math.round(least * 10);
    element.ariaValueMax = 10;
    this.spring = new Spring(700, 38);
    this.show();
    this.spring.rest(this.k);
    this.place();
  }
  get k() {
    return (this.get() - this.least) / (1 - this.least);
  }
  show() {
    this.number.textContent = this.element.ariaValueNow = Math.round(this.get() * 10);
  }
  place() {
    this.rail.style.transform = `translateX(${(this.spring.x * 100).toFixed(2)}%)`;
  }
  move(dt) {
    this.spring.to = this.k;
    if (this.spring.settled) return;
    if (motion.calm) this.spring.rest(this.k);
    else this.spring.step(dt);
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
  end(way) {
    return this.to(way < 0 ? 0 : this.steps);
  }
  /** Take hold of the weight, or put it down anywhere along the scale. */
  press(event) {
    if (!event.target.closest('.ov-scale')) return;
    const { left, width } = this.line.getBoundingClientRect();
    const { classList } = this.element;
    classList.add('is-held');
    const drag = e => {
      const k = this.to(Math.round(((e.clientX - left) / width) * this.steps));
      if (k !== undefined) this.dragged?.(k);
    };
    const done = () => {
      classList.remove('is-held');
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
    this.element.setAttribute('role', 'tablist');
    this.element.classList.toggle('is-many', this.keys.length > 4);
    this.tabs = this.keys.map(key => createElement('span', 'ov-page', this.element, names[key]));
    for (const tab of this.tabs) tab.setAttribute('role', 'tab');
    this.at = 0;
    this.hit = -1;
  }
  show(key) {
    this.at = this.keys.indexOf(key);
    this.tabs.forEach((tab, i) => {
      tab.classList.toggle('is-open', i === this.at);
      tab.ariaSelected = i === this.at;
    });
  }
  /** Under the open page alone: it is the pages you are on, and this one of them. */
  measure(em) {
    const { element } = this;
    const tab = this.tabs[this.at];
    this.wire = {
      y: (element.offsetTop + tab.offsetTop + tab.offsetHeight) / em + WIRE,
      x: (element.offsetLeft + tab.offsetLeft) / em,
      wide: tab.offsetWidth / em,
    };
  }
  /** Between two of them it is the nearer. */
  press({ clientX }) {
    const away = this.tabs.map(tab => {
      const { left, right } = tab.getBoundingClientRect();
      return Math.max(left - clientX, clientX - right);
    });
    this.hit = away.indexOf(Math.min(...away));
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
