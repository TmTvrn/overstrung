/** On the way to another instrument: a card on dark felt, while the next place is put up behind it. One press and it is out of the way, as soon
    as there is somewhere to be. */
import { createElement, Fade } from '../dom.js';
import { motion } from '../calm.js';
import { Spring } from '../../shared/motion.js';
import { fillIn, TEXT } from '../words/index.js';
import { postcard } from './postcard.js';

const LONG = 3.6; // seconds it lies there if nobody presses anything: long enough to read it
const LEAST = 0.45; // a press that was meant for the menu isn't meant for this

export class Journey {
  /** ready: is the next place up? names: what the buttons are called. */
  constructor(root, { ready, names, hear }) {
    Object.assign(this, { ready, names, hear });
    this.element = createElement('div', 'ov-journey', root);
    this.fade = new Fade(this.element, 0.18, 0.3);
    this.table = createElement('div', 'ov-felt', this.element);
    this.foot = createElement('p', 'ov-onward', this.element);
    this.drop = new Spring(170, 19);
    this.turn = new Spring(70, 9);
    this.on = false;
  }
  start(stop) {
    this.on = true;
    this.age = 0;
    this.pressed = false;
    this.card = postcard(stop);
    this.table.replaceChildren(this.card);
    this.foot.textContent = '';
    this.fade.cut(1);
    this.drop.x = motion.calm ? 0 : 1;
    this.drop.v = 0;
    this.turn.x = motion.calm ? 0 : 1;
    this.turn.v = 0;
    this.landed = false;
    this.place();
  }
  /** Somebody would rather get on. */
  press() {
    if (this.age > LEAST) this.pressed = true;
  }
  stop() {
    this.on = false;
    this.fade.cut(0);
    this.table.replaceChildren();
  }
  place() {
    const { drop, turn } = this;
    // Thrown on to the table: from nearer to us and turned, and it slides a little as it stops.
    this.card.style.transform = `translate(${(turn.x * 14).toFixed(2)}em, ${(drop.x * -9).toFixed(2)}em) rotate(${(-2.6 + turn.x * 16).toFixed(2)}deg) scale(${(1 + drop.x * 0.42).toFixed(3)})`;
  }
  /** False once it has made way. */
  step(dt) {
    if (!this.on) {
      if (this.fade.step(dt) && !this.fade.shown) this.table.replaceChildren();
      return false;
    }
    this.age += Math.min(dt, 0.05);
    this.drop.step(dt);
    this.turn.step(dt);
    this.place();
    if (!this.landed && this.age > 0.1) {
      this.landed = true;
      this.hear('card');
      this.stamped = false;
    }
    if (!this.stamped && this.age > 0.4) {
      this.stamped = true;
      this.card.classList.add('is-stamped');
      this.hear('stamp');
    }
    const up = this.ready();
    if (up && !this.foot.textContent && this.age > 1) this.foot.textContent = fillIn(TEXT.cards.onward, this.names());
    if (up && (this.pressed || this.age > LONG)) {
      this.on = false;
      this.fade.want = 0;
    }
    return this.on;
  }
}
