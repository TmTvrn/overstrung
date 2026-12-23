/** Fixed ticks for the rules, a picture whenever the screen wants one. */
import { DT } from '../sim/index.js';

const LONGEST = 0.1; // after a stall, carry on from here; don't race to catch up
const MOST = 5; // ticks in one picture, so a slow machine slows down and never spirals
const NEAR = 0.0004; // a frame this close to a whole number of ticks is one: screens report their clock with a little jitter

export class GameLoop {
  /** tick(): one step of the rules. draw(k, dt): the picture, k of the way from the last tick but one to the last. */
  constructor(tick, draw) {
    this.tick = tick;
    this.draw = draw;
    this.owed = 0;
    this.last = 0;
    this.running = false;
    this.next = this.next.bind(this);
  }
  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.next);
  }
  next(now) {
    requestAnimationFrame(this.next);
    let dt = Math.min(LONGEST, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const whole = Math.round(dt / DT) * DT;
    if (whole > 0 && Math.abs(dt - whole) < NEAR) dt = whole;
    this.owed = Math.min(this.owed + dt, MOST * DT);
    while (this.owed >= DT - 1e-9) {
      this.tick();
      this.owed -= DT;
    }
    this.draw(Math.min(1, Math.max(0, this.owed / DT)), dt);
  }
}
