/** One sitting at the game: which world is running, what the menus may do to it, and one frame from input to picture. */
import { Bows, Title } from './theatre.js';
import { createWorld, nextLap, step, DT } from '../sim/index.js';
import { firstStop, stopAt } from '../shared/tour.js';
import { Interpolation } from './interpolation.js';

export class Session {
  constructor({ stage, ui, input, rumble, settings }) {
    Object.assign(this, { stage, ui, input, rumble, settings });
    this.sound = null;
    this.paused = false;
    this.stale = true; // while paused, draw only when something has changed
    this.perform(new Title(0));
  }

  // ── Worlds ────────────────────────────────────────────────────────────────
  /** `again`: the same piece from the top, so the music plays on. */
  enter(W, again = false) {
    this.W = W;
    W.over = 0;
    this.interpolation = new Interpolation();
    this.interpolation.take(W);
    this.paused = false;
    this.stage.reset();
    if (again) this.sound?.again();
    else this.sound?.reset();
    this.hands = null;
    this.sound?.pause(false);
  }
  /** Nobody is playing: somebody else is on. */
  perform(act) {
    this.enter(act.W);
    this.act = act;
  }
  /** seed, and wave are for the tools; players only ever choose encore, or the road: true, or what is carried into its next lap.
      `day`: today's road, the same for everybody, whose seed is the day. */
  start({ seed, wave = 0, encore = false, instrument = 0, road = null, day = 0, etude = '' } = {}) {
    if (etude) return this.play(etude);
    seed ??= day || (Math.random() * 1e9) | 0;
    this.input.release();
    this.last = { wave, encore, instrument, road: !!road, day };
    this.enter(createWorld({ seed, wave, encore, instrument, road, level: this.settings.now.level }));
    this.W.day = day;
    if (road) this.follow();
    else {
      this.stage.areas.travel(this.W.instrument, this.W.area);
      // Somewhere else than last time: a card for the way there.
      const here = this.W.instrument || 0;
      if ((this.been ?? 0) !== here) this.ui.travel(encore ? firstStop(here) : stopAt(wave + 1));
      this.been = here;
    }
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
  /** An étude. `hands`: somebody else's, to hear it played. Another go at the one you are on is ready at once: nothing is let down, and nothing
      is waited for. */
  play(etude, { hands = null } = {}) {
    const again = this.last?.etude === etude && this.W.etude?.id === etude;
    const tries = again && !this.W.etude.heard ? this.last.tries + 1 : 0;
    this.last = { etude, tries };
    if (again) this.input.lift();
    else this.input.release();
    this.enter(createWorld({ seed: 1, etude, tries: hands ? 0 : tries }), again);
    this.W.etude.heard = !!hands;
    this.hands = hands && hands(this.W);
    if (!again) this.stage.areas.travel(this.W.instrument, this.W.area);
    this.ui.title(false);
    if (!again) this.sound?.ui('start');
  }
  /** As whoever wrote it would play it. */
  async hear(etude) {
    const { W, ui } = this;
    const { screen } = ui;
    const asked = (this.asked = {});
    const { COMPOSER, Hands } = await import('./composer/index.js');
    // You didn't wait: you have gone somewhere else, or shut the book, or asked for another, or it has begun already.
    if (this.W !== W || ui.screen !== screen || this.asked !== asked) return;
    this.play(etude, { hands: W => new Hands(W, COMPOSER[etude]) });
  }
  /** Back to the book, open at the piece you were on. */
  book() {
    const { etude } = this.last;
    this.quit();
    this.ui.book(etude);
  }
  restart() {
    this.start(this.last);
  }
  quit() {
    const { at } = this.ui.records;
    this.perform(new Title(at));
    this.stage.areas.travel(this.W.instrument, this.W.area);
    this.ui.title(true);
    this.ui.show('title');
  }
  /** Everybody back on, one line after another. `then`: what happens once they have gone. */
  bows(then) {
    this.input.release();
    this.perform(new Bows());
    this.stage.areas.fetch(this.W.area).then(() => this.stage.areas.fetch(this.W.area + '-finale'));
    this.ui.bow(then);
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
  onLost() {
    this.pause(true);
  }
  onKey(code) {
    return this.ui.key(code);
  }
  /** True if the word was used up and shouldn't also move you. */
  onWord(word) {
    this.wake?.();
    if (this.ui.asked(word)) return true;
    if (this.ui.away) {
      this.ui.journey.press();
      return true;
    }
    if (this.ui.screen === 'bows') return this.ui.input(word);
    if (word === 'pause') return this.pause();
    if (word !== 'any') return !!this.ui.input(word);
    if (this.W.etude && this.ui.screen === 'play') return false; // lost it, but whoever is walking may as well be walking
    return this.W.mode !== 'play' || this.paused;
  }

  // ── One frame ─────────────────────────────────────────────────────────────
  /** `given`: input from a bot, in place of the player's. */
  tick(given) {
    const { W } = this;
    if (!this.stage.areas.has(W.area) || this.ui.away) return; // the lights aren't up yet, or you aren't there
    if (W.mode === 'title') this.act.step();
    else {
      step(W, given || (this.hands ? this.hands.read() : this.input.read(W.player)));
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
    this.sound?.expect(F.offered, this.stage.effects.chalk.trap?.pocket.inside.length, dt);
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
