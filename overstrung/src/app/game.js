/** One sitting at the game: which world is running, what the menus may do to it, and one frame from hands to picture. */
import { createWorld, step, DT } from '../sim/core.js';
import { Blend } from './blend.js';

const GRACE = 1.2; // after an ending, a key pressed in the fight shouldn't skip it

/** An empty room, for the title. */
const quiet = () => {
  const W = createWorld({ seed: 1 });
  W.mode = 'title';
  W.foes = [];
  return W;
};

export class Game {
  constructor({ stage, ui, hands, rumble, settings }) {
    Object.assign(this, { stage, ui, hands, rumble, settings });
    this.sound = null;
    this.paused = false;
    this.stale = true; // while paused, draw only when something has changed
    this.enter(quiet());
  }

  // ── Worlds ────────────────────────────────────────────────────────────────
  enter(W) {
    this.W = W;
    W.over = 0;
    this.blend = new Blend();
    this.blend.take(W);
    this.paused = false;
    this.stage.reset();
    this.sound?.reset();
    this.sound?.pause?.(false);
  }
  /** seed, wave and pilot are for the tools; players only ever choose encore. */
  start({ seed = (Math.random() * 1e9) | 0, wave = 0, encore = false } = {}) {
    this.hands?.release();
    this.last = { wave, encore };
    this.enter(createWorld({ seed, wave, encore, level: this.settings.now.level }));
    this.ui.title(false);
    this.ui.show?.('play');
    this.sound?.ui?.('start');
  }
  restart() {
    this.start(this.last);
  }
  quit() {
    this.enter(quiet());
    this.ui.title(true);
    this.ui.show?.('title');
  }
  pause(on = !this.paused) {
    if (this.W.mode !== 'play' || on === this.paused) return false;
    this.paused = on;
    this.stale = true;
    this.hands.release();
    this.sound?.pause?.(on);
    this.ui.show?.(on ? 'pause' : 'play');
    return true;
  }

  // ── Words from the hands ──────────────────────────────────────────────────
  /** True if the word was used up and shouldn't also move you. */
  say(word) {
    if (word.startsWith('device:')) return this.ui.device?.(word.slice(7));
    if (word.startsWith('key:')) return !!this.ui.key?.(word.slice(4));
    this.wake?.();
    if (word === 'pause') return this.pause();
    if (word !== 'any') return !!this.ui.input?.(word);
    if (this.W.mode === 'play') return this.paused;
    if (!this.ui.input && (this.W.mode === 'title' || this.W.over > GRACE)) this.start();
    return true;
  }

  // ── One frame ─────────────────────────────────────────────────────────────
  tick(input) {
    const { W } = this;
    if (W.mode === 'title') W.t += DT;
    else {
      step(W, input || this.hands.read(W.player));
      if (W.mode !== 'play') W.over += DT;
      this.rumble?.hear(W.events, W.player);
    }
    this.blend.take(W);
    this.sound?.hear(W, DT);
  }
  /** k: how far between the last two ticks; dt: seconds since the last picture. */
  pose(k, dt) {
    const F = this.blend.show(this.W, k);
    this.stage.pose(F, dt);
    this.ui.update(F, dt);
    this.blend.done();
  }
  draw(k, dt) {
    if (!this.paused) {
      this.pose(k, dt);
      this.stage.render();
      return;
    }
    this.ui.update(this.blend.F, dt, true);
    if (!this.stale) return;
    this.stale = false;
    this.stage.pose(this.blend.show(this.W, k), 0);
    this.stage.render();
  }
}
