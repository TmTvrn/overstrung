/** The game driven by hand, one tick at a time, for the tools: film, benchmark, checks. */
import { createPilot } from '../sim/pilot.js';

export function filmed({ game, stage, ui, fit }) {
  let pilot = null;
  return {
    stage,
    ui,
    fit,
    get W() {
      return game.W;
    },
    start({ seed, wave = 0, skill = 0.85, title = false, encore = false }) {
      if (title) game.quit();
      else game.start({ seed, wave, encore });
      pilot = createPilot({ skill, seed });
    },
    tick() {
      game.tick(game.W.mode === 'title' ? null : pilot(game.W));
      return game.W.events;
    },
    pose(dt) {
      game.pose(1, dt);
    },
    show() {
      stage.render();
    },
    /** For the benchmark, which times the two halves of `pose` apart. */
    see() {
      return game.blend.show(game.W, 1);
    },
    seen() {
      game.blend.done();
    },
  };
}
