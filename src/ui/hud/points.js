/** What a thing was worth, written on the floor where it was done. It comes up large, settles, and slides away from you as it fades.
    A trick has its name over the figure. There are only so many: the oldest is taken for the newest. */
import { clamp, smooth } from '../../shared/math.js';
import { depthInside } from '../../shared/arena.js';
import { createElement } from '../dom.js';
import { TEXT } from '../text.js';
import { across, down } from './perspective.js';

const MOST = 8;
const LASTS = { plain: 0.8, trick: 1.5 };
const APART = 2.4; // nearer than this to one just written, and it goes above it

export class Points {
  constructor(floor) {
    this.all = Array.from({ length: MOST }, () => {
      const at = createElement('div', 'ov-worth', floor); // an em here is the page's own, or the place would be out by its size
      const box = createElement('div', '', at);
      at.ariaHidden = 'true';
      box.style.visibility = 'hidden';
      return {
        at,
        box,
        name: createElement('span', 'ov-trick', box),
        sum: createElement('b', '', box),
        age: 9,
        for: 0,
      };
    });
    this.next = 0;
  }
  clear() {
    for (const p of this.all) this.away(p);
  }
  away(p) {
    if (!p.for) return;
    p.for = 0;
    p.box.style.visibility = 'hidden';
  }
  /** `trick`: the name of one, or nothing. */
  write(points, x, z, trick) {
    const p = this.all[this.next];
    this.next = (this.next + 1) % MOST;
    p.x = x;
    p.z = z - 0.9;
    for (const o of this.all)
      if (o !== p && o.for && o.age < 0.5 && Math.abs(o.x - x) < 4 && Math.abs(o.z - p.z) < APART) p.z = o.z - APART;
    if (depthInside(x, p.z) < -1) p.z = z + 1.6; // not up on the frame
    p.age = 0;
    p.for = trick ? LASTS.trick : LASTS.plain;
    p.name.textContent = trick ? TEXT.tricks[trick] : '';
    p.sum.textContent = points;
    p.box.className = trick ? 'is-trick' : '';
    p.box.style.visibility = 'visible';
  }
  move(dt) {
    for (const p of this.all) {
      if (!p.for) continue;
      p.age += dt;
      if (p.age >= p.for) {
        this.away(p);
        continue;
      }
      const up = clamp(p.age / 0.12, 0, 1),
        going = smooth(clamp((p.age - p.for + 0.4) / 0.4, 0, 1)),
        k = 0.6 + 0.4 * smooth(up) + 0.35 * Math.sin(Math.min(1, p.age / 0.26) * Math.PI);
      p.at.style.transform = `translate(${across(p.x).toFixed(2)}em, ${down(p.z - going * 0.8).toFixed(2)}em)`;
      p.box.style.opacity = up * (1 - going);
      p.box.style.transform = `translate(-50%, -50%) scale(${k.toFixed(3)})`;
    }
  }
}
