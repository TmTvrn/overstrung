/** The road, and what its brass parts say (sim/road/). They are small heavy things, so they clink; what each one does to a wire is said by the
    wire. */
import { clamp } from '../../shared/math.js';
import { above } from '../scale.js';

const tell = { lane: 'tell', rank: 3 };

export const ROAD_EVENTS = {
  /** Three things set down one after another, each a step higher: which will it be? */
  parts(a, { kinds }) {
    kinds.forEach((_, i) => {
      const at = a.now + 0.3 + i * 0.16;
      const x = (i - 1) * 7;
      a.one('thimble', { at, vol: 0.32, rate: 0.7 + i * 0.12, hold: 0.12, x });
      a.one('knock', { at, vol: 0.24, rate: 1.3, x });
      a.note('felt', above(57, i * 2), { at: at + 0.02, vol: 0.32, lp: 4600, hold: 0.9, x, lane: 'tell', rank: 2 });
    });
  },
  /** Screwed on: three quick turns, home, and the reel rings with it. */
  fitted(a, { x, z }) {
    for (let i = 0; i < 3; i++) a.one('biteIron', { at: a.now + i * 0.07, vol: 0.26, rate: 1.3 + i * 0.16, x, z });
    const at = a.now + 0.22;
    a.one('clunk', { ...tell, at, vol: 0.4, rate: 1.4, x, z });
    [0, 2, 4, 7].forEach((k, i) =>
      a.note('felt', above(50, k), { ...tell, at: at + i * 0.045, vol: 0.44, lp: 6000, hold: 1.5, x: x + i - 1.5, z }),
    );
    a.mixer.dip(0.6, 0.5);
  },
  partLeft(a, { x, z }) {
    a.one('air', { vol: 0.2, rate: 1.6, x, z });
  },
  /** A wire that parts with a bang, and the bang running along it. */
  fuse(a, { x, z, a: from, b: to }) {
    a.one('crack', { ...tell, vol: 0.6, rate: 1.2, x, z });
    a.one('thump', { ...tell, vol: 0.7, rate: 0.95, x, z });
    for (let i = 1; i < 5; i++) {
      const k = i / 5;
      const [fx, fz] = [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];
      a.one('spang', { at: a.now + i * 0.025, vol: 0.2, rate: 0.8 + i * 0.15, hold: 0.1, x: fx, z: fz });
    }
    a.score.stir(0.25);
  },
  stitch(a, { x, z }) {
    a.one('zip', { vol: 0.32, rate: 1.5, hold: 0.14, x, z });
  },
  /** A rake across the strings, upward. */
  strum(a, { x, z, string }) {
    const from = clamp(a.pitch(string), 45, 69);
    for (let i = 0; i < 4; i++)
      a.note('wire', above(from, i * 2), { at: a.now + i * 0.022, vol: 0.34, lp: 6000, hold: 0.4, x, z, rank: 2 });
  },
  bumper(a, { x, z }) {
    if (!a.apart('bumper', 0.05)) return;
    a.note('wire', 38, { vol: 0.5, fall: -5, tau: 0.06, lp: 2400, hold: 0.22, x, z, rank: 2 });
    a.one('thump', { vol: 0.4, rate: 1.5, x, z, rank: 2 });
  },
  dragged(a, { x, z }) {
    a.one('air', { ...tell, vol: 0.5, rate: 0.6, x, z });
    a.one('thump', { at: a.now + 0.1, vol: 0.4, rate: 1.1, x, z, rank: 2 });
  },
  spur(a, { x, z }) {
    a.one('pin', { vol: 0.4, rate: 1.4, x, z, rank: 2 });
  },
};
