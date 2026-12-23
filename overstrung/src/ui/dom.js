/** Small helpers for a page that is touched as rarely as possible. */
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const ease = k => k * k * (3 - 2 * k);

export function make(tag, className, parent, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  parent?.append(e);
  return e;
}
export const SVG = 'http://www.w3.org/2000/svg';
export function draw(tag, attributes, parent) {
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
    style.opacity = ease(this.shown);
    if (!was !== !this.shown) style.visibility = this.shown ? 'visible' : 'hidden';
    return true;
  }
  cut(shown) {
    this.want = shown;
    this.shown = 1 - shown;
    this.step(1e6);
  }
}

/** A weight on a spring. Steps of any length land in the same place. */
export class Spring {
  constructor(stiff, damp, at = 0) {
    Object.assign(this, { stiff, damp, at, v: 0 });
  }
  step(to, dt) {
    const PACE = 1 / 240;
    for (let left = dt; left > 1e-6; left -= PACE) {
      const h = Math.min(PACE, left);
      this.v += ((to - this.at) * this.stiff - this.v * this.damp) * h;
      this.at += this.v * h;
    }
    if (Math.abs(to - this.at) < 1e-3 && Math.abs(this.v) < 1e-2) {
      this.at = to;
      this.v = 0;
    }
    return this.at;
  }
  get still() {
    return this.v === 0;
  }
}
