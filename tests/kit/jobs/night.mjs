/** The piano from the first wave to the last, or to wherever it ends. */
import { createBot } from '../../../src/dev/bot/index.js';
import { createWorld, step } from '../../../src/sim/index.js';
import { TOUR_TICKS } from '../../../tools/tour-limit.mjs';

export default function night({ seed, skill, rooted }) {
  const W = createWorld({ seed });
  const bot = createBot({ skill, seed });
  for (let i = 0; i < TOUR_TICKS && W.mode === 'play'; i++) {
    const input = bot(W);
    step(W, rooted ? { ...input, mx: 0, mz: 0, dash: false } : input);
  }
  return { won: W.mode === 'won', time: W.t };
}
