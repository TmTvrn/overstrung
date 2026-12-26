/** One sitting at the game: which world is running, what the menus may do to it, and one frame from input to picture. */
import { createWorld, nextLap, step, DT } from '../sim/index.js';
import { Interpolation } from './interpolation.js';

/** An empty room, for the title. */
const quiet = () => {
  const W = createWorld({ seed: 1 });
  W.mode = 'title';
  W.enemies = [];
  return W;
};

export class Session {
  constructor({ stage, ui, input, rumble, settings }) {
    Object.assign(this, { stage, ui, input, rumble, settings });
    this.sound = null;
    this.paused = false;
    this.stale = true; // while paused, draw only when something has changed
    this.enter(quiet());
  }

  // ── Worlds ────────────────────────────────────────────────────────────────
  enter(W) {
    this.W = W;
    W.over = 0;
    this.interpolation = new Interpolation();
    this.interpolation.take(W);
    this.paused = false;
    this.stage.reset();
    this.sound?.reset();
    this.sound?.pause(false);
  }
  /** seed, and wave are for the tools; players only ever choose encore, or the road: true, or what is carried into its next lap.
      `day`: today's road, the same for everybody, whose seed is the day. */
  start({ seed, wave = 0, encore = false, instrument = 0, road = null, day = 0 } = {}) {
    seed ??= day || (Math.random() * 1e9) | 0;
    this.input.release();
    this.last = { wave, encore, instrument, road: !!road, day };
    this.enter(createWorld({ seed, wave, encore, instrument, road, level: this.settings.now.level }));
    this.W.day = day;
    if (road) this.follow();
    else this.stage.areas.travel(this.W.instrument, this.W.area);
    this.ui.title(false);
    this.ui.show('play');
    this.sound?.ui('start');
  }
  /** Have the next stop of the road ready before it is reached. */
  follow() {
    this.stop = this.W.road.stop;
    this.stage.areas.follow(this.W.road);
  }
  /** Won, and on round again with everything you wear. */
  goOn() {
    const { W } = this;
    this.start({ seed: W.road.seed, road: nextLap(W), day: W.day });
  }
  restart() {
    this.start(this.last);
  }
  quit() {
    this.enter(quiet());
    this.ui.title(true);
    this.ui.show('title');
  }
  pause(on = !this.paused) {
    if (this.W.mode !== 'play' || on === this.paused) return false;
    this.paused = on;
    this.stale = true;
    this.input.release();
    this.sound?.pause(on);
    this.ui.show(on ? 'pause' : 'play');
    return true;
  }

  // ── What the player says ──────────────────────────────────────────────────
  onDevice(device) {
    this.ui.useDevice(device);
  }
  onKey(code) {
    return this.ui.key(code);
  }
  /** True if the word was used up and shouldn't also move you. */
  onWord(word) {
    this.wake?.();
    if (word === 'pause') return this.pause();
    if (word !== 'any') return !!this.ui.input(word);
    return this.W.mode !== 'play' || this.paused;
  }

  // ── One frame ─────────────────────────────────────────────────────────────
  /** `given`: input from a bot, in place of the player's. */
  tick(given) {
    const { W } = this;
    if (!this.stage.areas.has(W.area)) return; // the lights aren't up yet
    if (W.mode === 'title') W.t += DT;
    else {
      step(W, given || this.input.read(W.player));
      if (W.mode !== 'play') W.over += DT;
      this.rumble.hear(W.events, W.player);
      if (W.road && W.road.stop !== this.stop) this.follow();
    }
    this.interpolation.take(W);
    this.sound?.hear(W, DT);
  }
  /** k: how far between the last two ticks; dt: seconds since the last picture. */
  pose(k, dt) {
    const F = this.interpolation.show(this.W, k);
    this.stage.pose(F, dt);
    F.offered = this.stage.effects.chalk.offer; // how plainly a trap is marked out in front of you: a hint speaks of it
    F.forecast = this.stage.effects.chalk.trap?.forecast;
    this.ui.update(F, dt);
    this.interpolation.done();
  }
  draw(k, dt) {
    if (!this.paused) {
      this.pose(k, dt);
      this.stage.render();
      return;
    }
    this.ui.update(this.interpolation.F, dt, true);
    if (!this.stale) return;
    this.stale = false;
    this.stage.pose(this.interpolation.show(this.W, k), 0);
    this.stage.render();
  }
}
