/** Small helpers for a page that is touched as rarely as possible. */
import { clamp, smooth } from '../shared/math.js';

export function createElement(tag, className, parent, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  parent?.append(e);
  return e;
}
export const SVG = 'http://www.w3.org/2000/svg';
export function createSvg(tag, attributes, parent) {
  const e = document.createElementNS(SVG, tag);
  for (const name in attributes) e.setAttribute(name, attributes[name]);
  parent?.append(e);
  return e;
}

/** Something that comes and goes. It writes to its element only while it is on the way. */
export class Fade {
  constructor(element, rise = 0.3, fall = rise) {
    Object.assign(this, { element, rise, fall, want: 0, shown: 0 });
    element.style.opacity = 0;
    element.style.visibility = 'hidden';
  }
  /** True while it is moving. */
  step(dt) {
    if (this.shown === this.want) return false;
    const was = this.shown;
    this.shown = clamp(was + (this.want ? dt / this.rise : -dt / this.fall));
    const { style } = this.element;
    style.opacity = smooth(this.shown);
    if (!was !== !this.shown) style.visibility = this.shown ? 'visible' : 'hidden';
    return true;
  }
  cut(shown) {
    this.want = shown;
    this.shown = 1 - shown;
    this.step(1e6);
  }
}
