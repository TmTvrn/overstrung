/** Lettering as a piano maker does it: gold leaf with a black keyline, laid straight on the soundboard, a little of it worn away.
    The glint that crosses it is a second, brighter copy seen through a narrow slot; slot and copy are only ever moved, never redrawn. */
import { createElement, Fade } from '../dom.js';
import { motion } from '../calm.js';
import { FLOOR } from '../../shared/arena.js';
import { down, LEAN } from './perspective.js';

const SLOT = 1.1; // em, how wide the glint is
const PACE = 24; // em a second
const SLANT = -14; // degrees

const wear = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="420"><filter id="w" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".16 .3" numOctaves="3" seed="9" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 8 0 0 0 -1.75"/></filter><rect width="420" height="420" filter="url(#w)"/></svg>`;
export const WEAR = `url("data:image/svg+xml,${encodeURIComponent(wear)}")`;

const paper = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480"><filter id="p" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".012 .016" numOctaves="5" seed="4" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .36 0 0 0 0 .2 0 0 0 0 .07 1.1 0 0 0 -.6"/></filter><filter id="f" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".7 .22" numOctaves="2" seed="7" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .28 0 0 0 0 .15 0 0 0 0 .06 .7 0 0 0 -.27"/></filter><rect width="480" height="480" filter="url(#p)"/><rect width="480" height="480" filter="url(#f)"/></svg>`;
/** Old card: foxed, and with a fibre to it. */
export const PAPER = `url("data:image/svg+xml,${encodeURIComponent(paper)}")`;

/** The plane everything in this file is written on. */
export function layFloor(root) {
  const floor = createElement('div', 'ov-floor', root);
  floor.style.transform = `rotateX(${LEAN}deg)`;
  return floor;
}
/** Put an element on the floor, its middle at depth z, or its foot. Its own lettering must be the page's size, or its em isn't ours. */
export function layOnFloor(element, z, by = 'middle') {
  element.style.transform = `translate(-50%, ${by === 'foot' ? -100 : -50}%) translateY(${down(z).toFixed(3)}em)`;
}

/** One line of gold. `again`: seconds between glints, or 0 for one as it arrives. */
export class GoldLettering extends Fade {
  constructor(floor, style, z, { rise = 0.7, fall = 0.5, again = 0 } = {}) {
    super(createElement('div', 'ov-line', floor), rise, fall);
    layOnFloor(this.element, z);
    this.gold = createElement('span', `ov-leaf ${style}`, this.element);
    this.slot = createElement('span', 'ov-glint', this.element);
    this.bright = createElement('span', `ov-leaf ov-bright ${style}`, this.slot);
    this.slot.ariaHidden = 'true';
    this.again = again;
    this.glint = 0;
    this.wide = 0;
  }
  write(words) {
    for (const e of [this.gold, this.bright]) {
      e.textContent = words;
      e.dataset.t = words;
    }
    this.wide = 0;
    this.glint = 0;
  }
  /** A big word is not faded in. It comes down on the floor from a little above it. */
  slap() {
    if (!this.want || this.down === this.shown) return;
    this.down = this.shown;
    const from = motion.calm ? 0 : 0.5 * (1 - this.shown) ** 2;
    this.gold.style.transform = from ? `scale(${(1 + from).toFixed(3)})` : '';
  }
  move(dt) {
    this.step(dt);
    if (!this.shown) {
      this.glint = 0;
      return;
    }
    this.glint += dt;
    if (this.again && this.glint > this.again) this.glint = 0;
    const x = (this.glint - 0.25) * PACE;
    if (!this.wide) this.wide = this.gold.offsetWidth / parseFloat(getComputedStyle(this.element).fontSize);
    const on = !motion.calm && x > -SLOT && x < this.wide + SLOT;
    if (on !== this.lit) {
      this.lit = on;
      this.slot.style.visibility = on ? '' : 'hidden';
    }
    if (!on) return;
    this.slot.style.transform = `translateX(calc(${x.toFixed(2)} * var(--u))) skewX(${SLANT}deg)`;
    this.bright.style.transform = `skewX(${-SLANT}deg) translateX(calc(${(-x).toFixed(2)} * var(--u)))`;
  }
}

// The broad lines sit above each rim. When both are occupied, fold the
// words into a narrower patch to one side of the reel on the near edge.
const FRONT = 1,
  BACK = 2,
  LEFT = 4,
  RIGHT = 8;
const preferLeft = [FRONT, BACK, LEFT, RIGHT];
const preferRight = [FRONT, BACK, RIGHT, LEFT];
function occupied({ x, z, r = 1 }) {
  const pad = Math.max(1.4, r);
  let mask = 0;
  if (Math.abs(x) < 8.4 + pad) {
    if (z + pad > 4.4) mask |= FRONT;
    if (z - pad < -4.5) mask |= BACK;
  }
  if (z + pad > 2.7) {
    if (x - pad < -2) mask |= LEFT;
    if (x + pad > 2) mask |= RIGHT;
  }
  return mask;
}

/** Plain words on the floor, with their foot at depth z so a second line goes above the first. */
export class PlainLettering extends Fade {
  constructor(floor, style, z) {
    super(createElement('div', 'ov-line', floor), 0.4, 0.3);
    layOnFloor(this.element, z, 'foot');
    this.near = z;
    this.slot = FRONT;
    this.span = createElement('div', style, this.element);
    this.words = '';
  }
  /** Stay put until a body reaches the words. No measuring the page in the middle of a fight. */
  makeRoom(player, enemies) {
    if (!this.want) return;
    let busy = occupied(player) | (FLOOR.print ? 0 : BACK) | (FLOOR.title < 4 ? FRONT : 0);
    for (const f of enemies) if (!f.dead) busy |= occupied(f);
    if (this.shown && this.slot && !(busy & this.slot)) return;

    const places = player.x >= 0 ? preferLeft : preferRight;
    const slot = places.find(place => !(busy & place));
    if (slot === this.slot) return;
    this.slot = slot;
    this.span.hidden = !slot;
    if (!slot) return; // Give a crowded board back to the players until a patch clears.
    this.span.style.maxWidth = slot === LEFT || slot === RIGHT ? 'calc(20 * var(--u))' : '';
    this.element.style.left = slot === LEFT ? '-16.5em' : slot === RIGHT ? '16.5em' : '';
    layOnFloor(this.element, slot === BACK ? -5.6 : this.near, 'foot');
  }
  write(words) {
    if (words !== this.words) this.span.textContent = this.words = words;
  }
}
