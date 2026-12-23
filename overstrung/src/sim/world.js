// The whole state of a game, and one tick of it. The shape of W is in CONTRACT.md.
import { dice } from './dice.js';
import { keepIn } from './geometry.js';
import { stepFoes } from './foes.js';
import { createPlayer, notice, stepPlayer } from './player.js';
import { stepShots } from './shots.js';
import { cutFloor, stepSpaces } from './spaces.js';
import { stepStrings } from './strings.js';
import { count, createTally } from './tally.js';
import { DT, LEVELS } from './tuning.js';
import { stepWaves } from './waves.js';

const FADE = 1.2; // seconds a fallen string is kept, for whoever is drawing it

/** level: 'gentle', 'true' or 'fierce'. wave: begin after that many of them. encore: no boss to beat, no end, and harder every wave. */
export function createWorld({ seed = 1, wave = 0, level = 'true', encore = false } = {}) {
  const rules = { ...(LEVELS[level] || LEVELS.true) }; // a copy: an encore tightens its own
  const W = {
    t: 0,
    tick: 0,
    mode: 'play',
    wave,
    level,
    encore,
    hitstop: 0,
    tally: createTally(),
    player: createPlayer(rules.hp),
    strings: [],
    shots: [],
    foes: [],
    cells: [],
    events: [],
    // for the rules alone
    rules,
    id: 1, // the next free one
    rand: dice(seed), // the only chance there is
    held: false, // fire was down when last looked at
    pressing: false, // fire is down this tick
    dirty: false, // a string went up or came down: the floor wants cutting again
    strikeAt: 0, // nobody may begin an attack before this
    script: { groups: [], group: 0, wait: 1, fresh: true }, // where waves.js has got to
  };
  W.cells = cutFloor(W);
  return W;
}
/** input: { mx, mz: -1..1, aim: radians, fire: held, dash: pressed this tick } */
export function step(W, input) {
  W.events.length = 0;
  notice(W, input);
  if (W.hitstop > 0) {
    W.hitstop -= DT;
    return W;
  }
  W.t += DT;
  W.tick++;
  W.pressing = input.fire;
  const p = W.player;
  if (W.mode === 'play') stepPlayer(W, input);
  else {
    p.vx *= 0.9;
    p.vz *= 0.9;
  }
  stepStrings(W);
  stepWaves(W);
  stepFoes(W);
  keepIn(p); // a big body may have shoved you
  stepShots(W);
  stepSpaces(W);
  sweepUp(W);
  count(W);
  return W;
}

function sweepUp(W) {
  let n = 0;
  for (const f of W.foes) if (!f.dead) W.foes[n++] = f;
  W.foes.length = n;
  n = 0;
  for (const q of W.shots) if (!q.dead) W.shots[n++] = q;
  W.shots.length = n;
  n = 0;
  for (const s of W.strings) if (s.mode !== 'gone' || s.gone < FADE) W.strings[n++] = s;
  W.strings.length = n;
}
