// The whole state of a game, and one tick of it. The shape of W is in docs/architecture.md.
import { stepTerritory } from './territory.js';
import { STOP_LENGTH, TOUR, instrumentAt } from '../shared/tour.js';
import { seededRandom } from '../shared/random.js';
import { FLOOR, keepIn, useFloor } from '../shared/arena.js';
import { stepEnemies } from './enemies/index.js';
import { createPlayer, bufferInput, stepPlayer } from './player.js';
import { stepShots } from './shots.js';
import { letGo, stepSpaces } from './strings/chords.js';
import { findSpaces } from './strings/spaces.js';
import { lendHand } from './strings/old.js';
import { stepStrings } from './strings/weapon.js';
import { CHARMS, stepCharms } from './charms.js';
import { countEvents, createTally } from './tally.js';
import { DT, LEVELS, ROAD } from './tuning.js';
import { openPlace, stepPlaces } from './places/index.js';
import { drawRoad, harden } from './road/index.js';
import { stepFittings } from './road/fittings.js';
import { areaOf, openLane, stepWaves } from './waves.js';
import { judge, openEtude } from './etudes/index.js';

const FADE = 1.2; // seconds a fallen string is kept, for whoever is drawing it

/** level: 'gentle', 'true' or 'fierce'. wave: begin after that many of them. encore: no boss to beat, no end, and harder every wave,
    on whichever `instrument` you like. road: true, or what nextLap says (road/index.js): nine stops from anywhere.
    etude: the id of one, and tries: how many times running you have begun it (etudes/). */
export function createWorld({
  seed = 1,
  wave = 0,
  level = 'true',
  encore = false,
  instrument = 0,
  road,
  etude,
  tries,
} = {}) {
  const way = road ? drawRoad(seed, road === true ? {} : road) : null;
  const night = way ? way.stops[0].instrument : encore ? instrument : instrumentAt(wave + 1);
  const rules = { ...(LEVELS[level] || LEVELS.true) }; // a copy: an encore tightens its own
  const easy = { ...rules }; // as the level has it, for the road to work from
  if (!way) for (const name in ROAD[night]) rules[name] *= ROAD[night][name];
  const W = {
    t: 0,
    tick: 0,
    mode: 'play',
    wave,
    startWave: wave,
    finale: !way && !encore && (wave + 1) % STOP_LENGTH === 0,
    instrument: night,
    area: TOUR[0].id,
    claimed: [],
    percent: 0,
    territory: false,
    round: 0, // one-based on territory boards
    rounds: 0,
    floorBonus: 0,
    secured: false,
    overdrive: false,
    spare: false, // and another behind it (road/fittings.js)
    shield: false,
    level,
    encore,
    road: way,
    fittings: {}, // brass parts by kind, and how many of each: only ever found on the road
    seam: { on: false, x: 0, z: 0 }, // where the dash you are in began, if it is to be sewn
    playing: { fermata: 0, forte: 0, dacapo: 0 }, // charms, and the seconds left of each
    marcato: 0, // lead waiting for the next string you hold
    charms: [],
    place: null, // what the floor itself is up to (places/)
    hitstop: 0,
    tally: road?.tally ? { ...road.tally } : createTally(),
    player: createPlayer(rules.hp),
    strings: [],
    shots: [],
    enemies: [],
    cells: [],
    events: [],
    // for the rules alone
    rules,
    easy,
    id: 1, // the next free one
    rand: seededRandom(seed), // the only chance there is
    odds: seededRandom(seed ^ 0x91ace), // the places' own, for the same reason
    luck: seededRandom(seed ^ 0x5eed), // the charms' own, so that finding one changes nobody's mind
    deck: CHARMS.slice(),
    owed: 3, // trapped ones since the last charm: the first of a game always leaves one
    held: false, // fire was down when last looked at
    pressing: false, // fire is down this tick
    dirty: false, // a string went up or came down: the floor wants cutting again
    strikeAt: 0, // nobody may begin an attack before this
    script: { groups: [], group: 0, wait: 1, fresh: true }, // where waves.js has got to
  };
  W.area = areaOf(W, wave + 1);
  useFloor(W.area);
  [W.player.x, W.player.z] = FLOOR.home;
  if (way) {
    for (const kind of way.order) W.fittings[kind] = (W.fittings[kind] || 0) + 1;
    harden(W);
  } else if (!wave && !encore) openLane(W); // only the piano has a string from before you
  W.cells = findSpaces(W);
  openPlace(W);
  if (etude) openEtude(W, etude, tries);
  return W;
}
/** input: { mx, mz: -1..1, aim: radians, fire: held, dash: pressed this tick } */
export function step(W, input) {
  W.events.length = 0;
  useFloor(W.area);
  bufferInput(W, input);
  if (W.hitstop > 0) {
    W.hitstop -= DT;
    return W;
  }
  W.t += DT;
  W.tick++;
  W.pressing = input.fire;
  letGo(W);
  const p = W.player;
  if (W.mode === 'play') stepPlayer(W, input);
  else {
    p.vx *= 0.9;
    p.vz *= 0.9;
  }
  stepStrings(W);
  stepWaves(W);
  stepEnemies(W);
  if (!W.etude) stepPlaces(W); // a little piece is exact, and its floor keeps still
  keepIn(p); // a big body may have shoved you
  stepShots(W);
  if (!W.etude) lendHand(W); // there it is all about finding the way yourself
  if (W.territory) stepTerritory(W);
  else stepSpaces(W);
  stepFittings(W);
  if (W.etude) judge(W);
  else stepCharms(W);
  sweepUp(W);
  countEvents(W);
  return W;
}

function sweepUp(W) {
  let n = 0;
  for (const f of W.enemies) if (!f.dead) W.enemies[n++] = f;
  W.enemies.length = n;
  n = 0;
  for (const q of W.shots) if (!q.dead) W.shots[n++] = q;
  W.shots.length = n;
  n = 0;
  for (const s of W.strings) if (s.mode !== 'gone' || s.gone < FADE) W.strings[n++] = s;
  W.strings.length = n;
}
