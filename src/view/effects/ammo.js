/** What the shamisen's creatures throw, where that isn't lead. Yours or theirs shows as it does with lead: theirs are cold and come out small, yours are warm. */
import * as T from 'three';
import { HEIGHT } from '../../shared/arena.js';
import { smooth } from '../../shared/math.js';
import { GLEAM } from './sprites.js';

const Q = new T.Quaternion(),
  E = new T.Euler();
const RAIN = new T.Color('#4fc3ff'),
  SWEET = new T.Color('#c9f3ff'),
  GOLD = new T.Color('#ffc545'),
  COAL = new T.Color('#4a1a10'),
  HOT = new T.Color('#ff5a14'),
  FLAME = new T.Color(3.4, 1.15, 0.22),
  WATER = new T.Color(0.35, 0.8, 1.2);

const along = q => (q.held ? q.face : Math.atan2(q.vz, q.vx));
const size = (q, fresh) => (0.35 + 0.65 * smooth(1 - fresh)) * (q.spent > 0 ? Math.max(0.01, 1 - q.spent * 2) : 1);

/** Rain: a fat drop, longer the faster it goes. */
export function drop(q, x, z, fresh, effects) {
  const k = size(q, fresh) * (q.mine ? 1.15 : 1),
    v = Math.min(1, Math.sqrt(q.vx * q.vx + q.vz * q.vz) / 22),
    long = 0.32 * (1 + 0.8 * v),
    wobble = 1 + 0.12 * Math.sin(q.age * 21 + q.id);
  Q.setFromEuler(E.set(0, -along(q), 0));
  effects.lead.put(
    x,
    HEIGHT,
    z,
    long * k,
    0.29 * k * wobble,
    (0.29 * k) / wobble,
    Q,
    q.mine || q.held ? SWEET : RAIN,
    0.05,
    0.08,
  );
  effects.air.put(GLEAM, x, HEIGHT + 0.1, z, 0, 0, 0, WATER, 0.16, 0.75 * k, 1);
  effects.shade(x, z, 0.34 * k);
}
/** A bell off the lion's collar, tumbling. */
export function jingle(q, x, z, fresh, effects) {
  const k = size(q, fresh),
    own = q.id * 1.3 + q.age * 9;
  Q.setFromEuler(E.set(own, q.id, own * 0.7));
  effects.lead.put(x, HEIGHT, z, 0.31 * k, 0.31 * k, 0.31 * k, Q, GOLD, 0.85, 0.16);
  effects.lead.put(x, HEIGHT, z, 0.35 * k, 0.05 * k, 0.35 * k, Q, GOLD, 0.6, 0.45);
  effects.shade(x, z, 0.33 * k);
}
/** A live coal. It breathes while it lies there, and fades before it goes out. */
export function ember(q, x, z, fresh, effects, W) {
  const k = size(q, q.lying ? Math.max(0, 1 - q.age * 5) : 0),
    left = q.lying ? smooth(Math.min(1, (6.5 - q.age) / 1.4)) : 1,
    pulse = left * (0.8 + 0.2 * Math.sin(W.t * 9 + q.id * 2)),
    high = q.lying ? 0.24 + 0.9 * Math.max(0, 1 - q.age * 3) : HEIGHT;
  Q.setFromEuler(E.set(q.id, q.age * (q.lying ? 0 : 8), q.id * 2));
  effects.lead.put(x, high, z, 0.33 * k, 0.24 * k, 0.29 * k, Q, left > 0.5 ? HOT : COAL, 0, 0.9);
  effects.air.put(GLEAM, x, high + 0.12, z, 0, 0, 0, FLAME, 0.1 * pulse, 0.6 * k, 1);
  effects.air.put(GLEAM, x, 0.14, z, 0, 0, 0, FLAME, 0.05 * pulse, 1.5 * k, 1);
  if (!q.lying) effects.wisp(`ember${q.id % 8}`, 1 / 60, 30, x, z, 0.4, high, 0.16, 0.12);
}
/** One star out of a burst ember. */
export function star(q, x, z, fresh, effects) {
  const k = size(q, 0);
  Q.identity();
  effects.lead.put(x, HEIGHT, z, 0.12 * k, 0.12 * k, 0.12 * k, Q, HOT, 0, 0.4);
  effects.air.put(GLEAM, x, HEIGHT, z, 0, 0, 0, FLAME, 0.9 * k, 0.34 * k, 1);
}
