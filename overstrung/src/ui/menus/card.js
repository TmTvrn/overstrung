/** The tuner's card: stiff printed paper on a copper wire, let down in front of you. Pause, options, how to play and the report are all
    written on it. It has weight: it swings in, and settles, and gives a little when you press on it. */
import { clamp } from '../../shared/math.js';
import { Spring } from '../../shared/motion.js';
import { createElement } from '../dom.js';
import { motion } from '../calm.js';

const UP = -58; // em, out of sight
const TILT = 7; // degrees it leans back, so it hangs in the room and not on the glass
const ROOM = 38.5; // em of paper there is room for: allowing for the lean, its foot is then seen 2.25 em above the picture's
const SIDES = 9.5; // em left clear, both together; the lean makes the foot of the paper wider than its top
const SWING = 0.06; // degrees of sway for each em a second it is moving
const FADE = 0.15; // seconds to come or go, for whoever has asked for less motion

export class Card {
  constructor(root) {
    this.element = createElement('div', 'ov-hang', root);
    this.wire = createElement('div', 'ov-hung', this.element);
    createElement('div', 'ov-shadow', this.element);
    this.paper = createElement('section', 'ov-card', this.element);
    createElement('div', 'ov-eyelet', this.element);
    this.drop = new Spring(150, 17, UP);
    this.sway = new Spring(60, 5);
    this.up = false;
    this.shown = 0; // how much of it there is; only less motion ever shows a part
    this.element.style.visibility = 'hidden';
  }
  show(on) {
    if (on === this.up) return;
    this.up = on;
    if (!on) return;
    this.element.style.visibility = 'visible';
    this.sway.v = motion.calm ? 0 : 34;
  }
  /** However large the lettering and whatever the shape of the window, the whole of it is in the picture. `wide`: the picture's, in em. */
  fit(em, wide) {
    const { paper } = this;
    const k = Math.min(1, (ROOM * em) / paper.offsetHeight, ((wide - SIDES) * em) / paper.offsetWidth);
    paper.style.transform = k < 1 ? `scale(${k.toFixed(4)})` : '';
  }
  /** A page turned, or a stamp brought down: it feels it. */
  nudge(by) {
    if (!motion.calm) this.sway.v += by;
  }
  move(dt) {
    if (motion.calm) {
      this.appear(dt);
      return;
    }
    const { drop, sway } = this;
    if (this.shown < 1) this.fade(1);
    drop.to = this.up ? 0 : UP;
    if (drop.settled && sway.settled && !sway.to) return;
    drop.step(this.up ? dt : dt * 1.7);
    sway.to = this.up && !drop.settled ? -drop.v * SWING * 0.2 : 0;
    sway.step(dt);
    this.place();
    if (!this.up && drop.x < UP + 1) this.away();
  }
  /** Less motion: it is simply there, and then it simply isn't. */
  appear(dt) {
    const { drop, sway, up } = this;
    if (up && (drop.x || sway.x)) {
      if (drop.x === UP) this.shown = 0;
      drop.rest();
      sway.rest();
      this.place();
    }
    if (drop.x === UP || this.shown === (up ? 1 : 0)) return;
    this.fade(clamp(this.shown + (up ? dt : -dt) / FADE));
    if (!this.shown) this.away();
  }
  fade(shown) {
    this.shown = shown;
    this.element.style.opacity = shown;
  }
  place() {
    this.element.style.transform = `translateY(${this.drop.x.toFixed(3)}em) rotateX(${TILT}deg) rotateZ(${(this.sway.x - 0.35).toFixed(3)}deg)`;
  }
  away() {
    this.drop.rest(UP);
    this.sway.rest();
    this.element.style.visibility = 'hidden';
  }
}
