// How it went, for the end of the night.
import { GOAL } from '../shared/tour.js';
import { applause } from './places/concert.js';
import { DT } from './tuning.js';

export const createTally = () => ({
  time: 0, // seconds played
  score: 0,
  streak: 0, // trap finishes without losing a turn
  chords: 0,
  trapped: 0, // enemies a trap finished
  parries: 0,
  charms: 0,
  tricks: 0,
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
    else if ((e.type === 'die' && e.by === 'chord') || e.type === 'vault') {
      if (e.type === 'die') T.trapped++;
      T.streak = Math.min(5, T.streak + 1);
      T.score += e.points = 200 * T.streak * applause(W, e.x, e.z); // `points`: what is written on the floor
      if (!W.overdrive) {
        W.overdrive = true;
        W.spare = !!W.fittings.twinbarrel;
        W.events.push({ type: 'charged', x: e.x, z: e.z });
      } else if (W.fittings.twinbarrel) W.spare = true;
    } else if (e.type === 'die' && e.by !== 'end' && e.by !== 'territory')
      T.score += e.points = 100 * applause(W, e.x, e.z);
    else if (e.type === 'trick') T.score += e.points *= applause(W, e.x, e.z);
    else if (e.type === 'claimed') {
      // Pay for overshooting the target and keeping a group in one pocket.
      W.floorBonus = 25 * Math.max(0, e.percent - GOAL) + 250 * Math.max(0, (e.bunched || 1) - 1);
      T.score += GOAL * 10 + W.floorBonus;
    } else if (e.type === 'won') T.score += 2000;
    else if (e.type === 'twang') T.parries += e.parry ? 1 : 0;
    else if (e.type === 'catch') T.catches++;
    else if (e.type === 'loose') T.loosed += e.count;
    else if (e.type === 'hurt') {
      T.hurts++;
      T.streak = 0;
    }
}
