// How it went, for the end of the night.
import { DT } from './tuning.js';

export const createTally = () => ({
  time: 0, // seconds played
  chords: 0,
  trapped: 0, // enemies a trap finished
  parries: 0,
  catches: 0,
  loosed: 0, // shots sent back
  hurts: 0,
  best: 0, // most hits landed by one throw (kept by shots.js, as they land)
});

/** Adds up what this tick said. */
export function countEvents(W) {
  const T = W.tally;
  if (W.mode === 'play') T.time += DT;
  for (const e of W.events)
    if (e.type === 'chord') T.chords++;
    else if (e.type === 'die') T.trapped += e.by === 'chord' ? 1 : 0;
    else if (e.type === 'twang') T.parries += e.parry ? 1 : 0;
    else if (e.type === 'catch') T.catches++;
    else if (e.type === 'loose') T.loosed += e.count;
    else if (e.type === 'hurt') T.hurts++;
}
