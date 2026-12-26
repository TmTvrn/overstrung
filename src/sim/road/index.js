// The road: another way to play. Nine stops drawn from every instrument there is, never the same one twice running, a different nine for
// every seed. Two or three encounters at each, somebody larger at the third and the sixth, and one of the four great ones at the end. Between
// stops the floor goes quiet, three brass parts lie on it, and you walk over to one of them (fittings.js).
// All that is only true on the road is in W.road, which on the tour is null.
//   seed       what it was drawn from
//   lap        0, and one more each time round
//   stops      nine of { id, instrument, n, wave }: its floor, whose it is, which it is from 1, and the wave its first encounter is
//   bill       the encounters, one after another: { name, groups, stop, territory?, finale? }
//   stop       which stop you are at, from 0
//   order      the fittings in the order you picked them up
//   parts      what lies there to choose from: { id, kind, x, z, age, near, ready }
//   chosen     the stop has been paid for, and the next may begin
import { depthInside } from '../../shared/arena.js';
import { hyp } from '../../shared/math.js';
import { seededRandom } from '../../shared/random.js';
import { INSTRUMENTS, TOUR } from '../../shared/tour.js';
import { mend } from '../combat.js';
import { NIGHTS } from '../instruments/index.js';
import { marbles } from '../marbles.js';
import { DT } from '../tuning.js';
import { HEADLINERS, writeEncounter } from './casting.js';
import { threeOf } from './fittings.js';

export const STOPS = 9;
const SMALL = [2, 5]; // the stops, from 0, that end with somebody larger
/** How hard each floor is to fight on, by how many walls it lends you. */
const EASY = ['soundboard', 'koa', 'drum', 'cutaway', 'hammers', 'keys'];
const MIDDLING = ['pegs', 'plectrum', 'trapeze', 'pedals'];
const FENCED = 0.5; // how often a lap has a floor to divide in it, at each of the two places it might

/** How it gets harder, from the first stop to the last, and then again for each lap. As in LEVELS: tell and rest shorter, shot faster. */
const CLIMB = {
  purse: [4.9, 10.4, 10],
  crowd: [4, 6, 3],
  rest: [0.78, 0.58, -0.16],
  tell: [1, 0.84, -0.12],
  shot: [1.08, 1.18, 0.17],
};
const PACKED = 8; // more than this and nobody could say what hit them
const LEAST = { rest: 0.36, tell: 0.62 };
const climb = ([from, to, lap], road, stop) => from + ((to - from) * stop) / (STOPS - 1) + lap * road.lap;

/** `lap` and what you had on you come from the last one, if this isn't the first. */
export function drawRoad(seed, { lap = 0, order = [] } = {}) {
  const chance = seededRandom((seed ^ 0x70ad) + lap * 7919);
  const stops = drawStops(chance);
  const road = {
    seed,
    lap,
    stops,
    bill: [],
    stop: 0,
    order: order.slice(),
    parts: [],
    chosen: !lap, // a second lap starts with a part, for having won the first
    laid: false,
    chance,
  };
  const used = new Set();
  stops.forEach((stop, i) => {
    stop.wave = road.bill.length;
    for (const wave of writeStop(chance, road, i, used)) road.bill.push({ ...wave, stop: i });
  });
  return road;
}

const pick = (chance, list) => list[Math.floor(chance(0, list.length))];

/** Easy floors first. The last is the great one's own: that is where the lights are. */
function drawStops(chance) {
  const last = Math.floor(chance(0, INSTRUMENTS.length));
  const home = INSTRUMENTS[last].stops.at(-1).id;
  const whose = id => TOUR.find(stop => stop.id === id).instrument;
  for (;;) {
    const left = new Set(TOUR.map(stop => stop.id));
    left.delete(home);
    const ids = [];
    for (let i = 0; i < STOPS - 1; i++) {
      const before = i ? whose(ids[i - 1]) : -1;
      const after = i === STOPS - 2 ? last : -1;
      const fits = [...left].filter(id => whose(id) !== before && whose(id) !== after);
      const grade = i < 3 ? EASY : i < 5 ? [...EASY, ...MIDDLING] : null;
      const right = grade ? fits.filter(id => grade.includes(id)) : fits.filter(id => !EASY.includes(id));
      const id = pick(chance, right.length ? right : fits);
      if (!id) break;
      left.delete(id);
      ids.push(id);
    }
    if (ids.length < STOPS - 1) continue; // painted into a corner: draw again
    ids.push(home);
    return ids.map((id, i) => ({
      id,
      name: TOUR.find(stop => stop.id === id).name,
      instrument: whose(id),
      n: i + 1,
      wave: 0,
    }));
  }
}

function writeStop(chance, road, i, used) {
  const { id, instrument } = road.stops[i];
  const purse = climb(CLIMB.purse, road, i);
  const crowd = Math.min(PACKED, Math.round(climb(CLIMB.crowd, road, i)));
  const many = (i < 2 ? 2 : 3) + Math.min(2, road.lap);
  const mixed = groups => writeEncounter(chance, { n: i + road.lap * STOPS, purse, groups, crowd, used });
  if (i === STOPS - 1) {
    const { name, groups } = NIGHTS[instrument].waves.at(-1);
    return [mixed(many), { name, groups, finale: true }];
  }
  if (SMALL.includes(i)) {
    const who = HEADLINERS[SMALL.indexOf(i)].filter(h => (!h.only || h.only === id) && !used.has(h.name));
    const { name, groups } = pick(chance, who);
    used.add(name);
    // Second time round they have made friends.
    const friends = road.lap ? [mixed(1).groups[0]] : [];
    return [mixed(many), { name, groups: [...groups, ...friends] }];
  }
  const list = [mixed(2 + Math.min(1, road.lap)), mixed(many)];
  if ((i === 3 || i === 6) && chance() < FENCED)
    list[1] = {
      name: i === 3 ? 'Divide and Rule' : 'Share and Share Alike',
      territory: true,
      groups: marbles(2, i === 3 ? 3 : 4),
    };
  else if (i > 5) list.push(mixed(2));
  return list;
}

/** What to carry into the next lap: everything but the wounds. */
export const nextLap = W => ({ lap: W.road.lap + 1, order: W.road.order, tally: W.tally });

/** The rules at this stop, from what the level says. */
export function harden(W) {
  const { road, rules, easy } = W;
  for (const name of ['rest', 'tell', 'shot'])
    rules[name] = easy[name] * Math.max(LEAST[name] || 0, climb(CLIMB[name], road, road.stop));
}

/** Does this stop give you a turn of wire back? Every third does, and once is all you get on a second lap. */
export const rests = ({ lap, stop }) => (lap ? stop === 4 : stop % 3 === 0);

/** The next encounter, or nothing yet: a stop that has been won is paid for first. */
export function readBill(W) {
  const { road } = W;
  const wave = road.bill[W.wave];
  if (!wave) return null;
  road.stop = wave.stop;
  road.chosen = false;
  return wave;
}
/** Is there a choice to be made before anybody else comes? */
export function atCrossroads(W) {
  const { road } = W;
  const wave = road.bill[W.wave];
  return !!wave && (wave.stop !== road.stop || !W.wave) && !road.chosen;
}

const LAY = 1.1; // seconds after the last of them has gone
const REACH = 1.15; // from your middle to its
const ASIDE = 2.1; // one that comes down on top of you waits until you have stepped away
const PAID = 500;
const AWAY = 1.1; // seconds between the choice and the lights

/** One tick of the quiet between two stops. */
export function crossroads(W) {
  const { road, player: p } = W;
  const at = W.script;
  if (!road.laid) {
    road.pause = (road.pause || 0) + DT;
    if (road.pause < LAY) return;
    road.pause = 0;
    layOut(W);
    return;
  }
  for (const c of road.parts) {
    c.age += DT;
    const d = hyp(p.x - c.x, p.z - c.z);
    if (d > ASIDE) c.ready = true;
    c.near = d;
    if (c.ready && c.age > 0.5 && d < REACH) return take(W, c, at);
  }
}
function layOut(W) {
  const { road } = W;
  const kinds = threeOf(W, road.chance);
  for (const q of W.shots) if (!q.mine && !q.held) q.dead = true; // it is quiet
  if (W.wave) W.tally.score += PAID;
  road.laid = true;
  if (!kinds.length) {
    // The reel is full. It was a long road.
    mend(W);
    road.chosen = true;
    road.laid = false;
    return;
  }
  const spots = spotsFor(kinds.length);
  kinds.forEach((kind, i) => {
    const [x, z] = spots[i];
    road.parts.push({ id: W.id++, kind, x, z, age: -i * 0.16, near: 9, ready: false });
  });
  W.events.push({ type: 'parts', kinds, x: 0, z: 0 });
}
/** Left, middle and right, wherever this floor has room to walk round them. */
function spotsFor(many) {
  const at = many === 1 ? [0] : many === 2 ? [-4, 4] : [-7, 0, 7];
  return at.map(x => {
    let best = null;
    for (let z = -3.2; z <= 3.2; z += 0.4)
      for (let aside = -1.2; aside <= 1.2; aside += 0.4) {
        const room = Math.min(2.4, depthInside(x + aside, z)) * 4 - Math.abs(z + 0.4) - Math.abs(aside) * 0.6;
        if (!best || room > best.room) best = { room, x: x + aside, z };
      }
    return [best.x, best.z];
  });
}
function take(W, c, at) {
  const { road } = W;
  W.fittings[c.kind] = (W.fittings[c.kind] || 0) + 1;
  road.order.push(c.kind);
  for (const o of road.parts) if (o !== c) W.events.push({ type: 'partLeft', kind: o.kind, x: o.x, z: o.z });
  W.events.push({ type: 'fitted', kind: c.kind, x: c.x, z: c.z });
  road.parts.length = 0;
  road.laid = false;
  road.chosen = true;
  at.wait = AWAY;
}
