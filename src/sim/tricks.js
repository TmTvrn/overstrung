// Tricks: the same thing done with style, and paid for. They change nobody's fate, only your score, and what is written on the floor.
import { hyp } from '../shared/math.js';

const POINTS = {
  sender: 150,
  bank: 200,
  far: 150,
  both: 250,
  three: 500,
  house: 1000,
  pair: 300,
  crowd: 750,
  packed: 1500,
  parry: 100,
  place: 200,
};
const FAR = 13; // units flown, to be a long shot

const say = (W, name, x, z) => {
  W.tally.tricks++;
  W.events.push({ type: 'trick', name, points: POINTS[name], x, z });
};

/** One of your shots has finished somebody. The best that can be said of it is said, and only that. */
export function shotTrick(W, q, f) {
  const { volley } = q;
  const downed = volley ? (volley.downed = (volley.downed || 0) + 1) : 1;
  const say_ = name => say(W, name, f.x, f.z);
  if (downed > 3) return say_('house');
  if (downed === 3) return say_('three');
  if (downed === 2) return say_('both');
  if (q.banked) return say_('bank');
  if (volley && hyp(q.x - volley.x, q.z - volley.z) > FAR) return say_('far');
  if (q.from === f.id) return say_('sender');
  if (q.fierce) say_('parry');
}
/** A trap has closed on so many, and so many are down. */
export function trapTrick(W, downed, x, z) {
  if (downed > 1) say(W, downed > 3 ? 'packed' : downed > 2 ? 'crowd' : 'pair', x, z);
}
/** The house has finished somebody for you (places/). */
export const placeTrick = (W, f) => say(W, 'place', f.x, f.z);
