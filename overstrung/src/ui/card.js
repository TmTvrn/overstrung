/** The tuner's card: stiff printed paper on a copper wire, let down in front of you. Pause, options, how to play and the report are all
    written on it. It has weight: it swings in, and settles, and gives a little when you press on it. */
import { make, Spring } from './dom.js';

const UP = -58; // em, out of sight
const TILT = 7; // degrees it leans back, so it hangs in the room and not on the glass
const ROOM = 39.2; // em from the top of the paper to the foot of the picture, allowing for the lean
const SIDES = 5; // em left clear, both together
const SWING = 0.06; // degrees of sway for each em a second it is moving

export class Card {
  constructor(root) {
    this.element = make('div', 'ov-hang', root);
    this.wire = make('div', 'ov-hung', this.element);
    make('div', 'ov-shadow', this.element);
    this.paper = make('section', 'ov-card', this.element);
    make('div', 'ov-eyelet', this.element);
    this.drop = new Spring(150, 17, UP);
    this.sway = new Spring(60, 5);
    this.up = false;
    this.calm = false;
    this.element.style.visibility = 'hidden';
  }
  /** `calm`: no swinging, for whoever has asked for less motion. */
  show(on) {
    if (on === this.up) return;
    this.up = on;
    if (on) {
      this.element.style.visibility = 'visible';
      this.sway.v = this.calm ? 0 : 34;
    }
  }
  /** However large the lettering and whatever the shape of the window, the whole of it is in the picture. `wide`: the picture's, in em. */
  fit(em, wide) {
    const { paper } = this;
    const k = Math.min(1, (ROOM * em) / paper.offsetHeight, ((wide - SIDES) * em) / paper.offsetWidth);
    paper.style.transform = k < 1 ? `scale(${k.toFixed(4)})` : '';
  }
  /** A page turned, or a stamp brought down: it feels it. */
  nudge(by) {
    if (!this.calm) this.sway.v += by;
  }
  move(dt) {
    const { drop, sway } = this;
    const to = this.up ? 0 : UP;
    if (drop.at === to && drop.still && sway.still && !sway.at) return;
    if (this.calm) {
      drop.at = to;
      drop.v = sway.v = sway.at = 0;
    } else {
      drop.step(to, this.up ? dt : dt * 1.7);
      sway.step(this.up ? -drop.v * SWING * 0.2 : 0, dt);
    }
    this.element.style.transform = `translateY(${drop.at.toFixed(3)}em) rotateX(${TILT}deg) rotateZ(${(sway.at - 0.35).toFixed(3)}deg)`;
    if (!this.up && drop.at < UP + 1) {
      drop.at = UP;
      drop.v = sway.v = sway.at = 0;
      this.element.style.visibility = 'hidden';
    }
  }
}
