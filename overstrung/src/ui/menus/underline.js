/** The mark on the line you are on: a copper wire drawn tight across the menu. It slides to where you go, and twangs. */
import { Spring } from '../../shared/motion.js';
import { createSvg, createElement } from '../dom.js';

const PITCH = 13; // turns a second; slow enough to see
const FADE = 6;
const LONG = 1000; // the drawing's own width; the page stretches it
const COATS = [
  ['ov-wire-shade', 0.42],
  ['ov-wire-dark', 0.3],
  ['ov-wire-copper', 0.2],
  ['ov-wire-light', 0.07],
];

export class Underline {
  constructor(parent) {
    this.element = createElement('div', 'ov-wire', parent);
    this.element.ariaHidden = 'true';
    const svg = createSvg('svg', { viewBox: `0 -100 ${LONG} 200`, preserveAspectRatio: 'none' }, this.element);
    this.paths = COATS.map(([className, width]) =>
      createSvg(
        'path',
        { class: className, style: `stroke-width:${width}em`, 'vector-effect': 'non-scaling-stroke' },
        svg,
      ),
    );
    this.y = new Spring(900, 46);
    this.to = null;
    this.swing = 0;
    this.t = 0;
    this.bend(0);
  }
  /** y in em from the top of the menu. */
  go(y, still) {
    if (y === this.to) return;
    if (this.to === null || still) this.y.rest(y);
    this.to = this.y.to = y;
    if (!still) this.pluck(1);
    this.place();
  }
  pluck(k) {
    this.swing = k;
    this.t = 0;
  }
  place() {
    this.element.style.transform = `translateY(${this.y.x.toFixed(3)}em)`;
  }
  bend(by) {
    const d = `M0 0Q${LONG / 2} ${by.toFixed(1)} ${LONG} 0`;
    for (const p of this.paths) p.setAttribute('d', d);
  }
  move(dt) {
    if (this.to === null) return;
    if (!this.y.settled) {
      this.y.step(dt);
      this.place();
    }
    if (!this.swing) return;
    this.t += dt;
    const k = this.swing * Math.exp(-this.t * FADE);
    if (k < 0.02) this.swing = 0;
    this.bend(this.swing ? 60 * k * Math.sin(this.t * PITCH * 2 * Math.PI) : 0);
  }
}
