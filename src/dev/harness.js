/** The game driven by hand, one tick at a time, for the tools: film, benchmark, checks. */
import { createBot } from './bot/index.js';

export function createHarness({ session, stage, ui, fit }) {
  let bot = null;
  return {
    stage,
    ui,
    fit,
    get W() {
      return session.W;
    },
    start({ seed, wave = 0, skill = 0.85, title = false, encore = false, instrument = 0, road = null, etude = '' }) {
      if (title) session.quit();
      else session.start({ seed, wave, encore, instrument, road, etude });
      bot = createBot({ skill, seed });
    },
    /** `given`: hands to use in place of the bot's. */
    tick(given) {
      session.tick(given || (session.W.mode === 'title' ? null : bot(session.W)));
      return session.W.events;
    },
    pose(dt) {
      session.pose(1, dt);
    },
    show() {
      stage.render();
    },
    /** For the benchmark, which times the two halves of `pose` apart. */
    see() {
      return session.interpolation.show(session.W, 1);
    },
    seen() {
      session.interpolation.done();
    },
  };
}
