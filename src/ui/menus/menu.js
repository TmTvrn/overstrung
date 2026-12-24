/** A list you walk down. One line always has the focus, however you got there: keys, stick or pointer. */
import { Underline } from './underline.js';

const SETTLE = 180; // ms: a held key says 'pick' over and over; only the first counts

export class Menu {
  /** `hear(name, k)` plays a sound; `told(row)` is called when the focus moves. */
  constructor(element, rows, { hear, told }) {
    Object.assign(this, { element, rows, hear, told });
    this.at = 0;
    this.picked = 0;
    this.wire = new Underline(element);
    const plain = rows.every(row => row.element.getAttribute('role') === 'menuitem');
    element.setAttribute('role', plain ? 'menu' : 'group'); // a menu may not have a slider in it
    for (const row of rows) {
      const { element: e } = row;
      // Only a pointer that really moves takes the focus; a list sliding in under a resting one doesn't.
      e.addEventListener('pointermove', ev => (ev.movementX || ev.movementY) && this.focus(row));
      e.addEventListener('pointerdown', ev => {
        ev.preventDefault(); // or the browser gives the button a focus of its own, and Enter presses it twice
        this.focus(row);
        row.press?.(ev);
      });
      e.addEventListener('click', ev => {
        if (row.drags) return;
        this.focus(row);
        this.pick(ev);
      });
    }
  }
  /** Read where the lines are. Only ever called as a menu opens or the lettering changes size. */
  measure(em) {
    for (const row of this.rows) row.measure(em);
    this.mark(true);
  }
  named(label) {
    return this.rows.find(row => row.label.textContent === label);
  }
  get row() {
    return this.rows[this.at];
  }
  mark(still) {
    for (const row of this.rows) row.element.classList.toggle('is-on', row === this.row);
    if (this.row.wire) this.wire.go(this.row.wire, still);
    this.told?.(this.row);
  }
  focus(row, still) {
    const i = this.rows.indexOf(row);
    if (i < 0 || i === this.at) return;
    this.at = i;
    this.mark(still);
    if (!still) this.hear('move', 1 - i / Math.max(1, this.rows.length - 1));
  }
  input(word) {
    const n = this.rows.length;
    if (word === 'up' || word === 'down') this.focus(this.rows[(this.at + (word === 'up' ? n - 1 : 1)) % n]);
    else if (word === 'left' || word === 'right') this.turn(word === 'left' ? -1 : 1);
    else if (word === 'first' || word === 'last') this.end(word === 'first' ? -1 : 1);
    else if (word === 'pick') this.pick();
  }
  turn(way) {
    this.turned(this.row.turn?.(way));
  }
  /** As far as it goes: a scale to its end, or else the list to its own. */
  end(way) {
    if (this.row.end) this.turned(this.row.end(way));
    else this.focus(this.rows[way < 0 ? 0 : this.rows.length - 1]);
  }
  /** `k`: how far along the line now is, or undefined if it had nowhere to go. */
  turned(k) {
    if (k === undefined) return;
    this.wire.pluck(0.5);
    this.hear('move', k);
  }
  pick() {
    const now = performance.now();
    const held = now - this.picked < SETTLE;
    this.picked = now;
    if (held) return;
    if (!this.row.pick) return this.turn(1);
    this.wire.pluck(1.4);
    this.hear(this.row.turn ? 'move' : 'pick', 0.5);
    this.row.pick();
  }
  move(dt) {
    this.wire.move(dt);
    for (const row of this.rows) row.move?.(dt);
  }
}
