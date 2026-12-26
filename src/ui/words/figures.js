/** How a time, and what it was worth, are written wherever they turn up: in the report, in the album and on the page of stages. */
import { PAR } from '../medals.js';
import { TEXT } from './index.js';

const words = TEXT.cards;

/** Minutes and seconds. */
export const clock = seconds => {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
/** Turns of wire. */
export const lost = n => (n ? `${n} ${n === 1 ? words.turn : words.turns}` : words.clean);
/** How gold is come by, at a stop. */
export const goal = id => `${words.gold} ${clock(PAR[id])}`;
