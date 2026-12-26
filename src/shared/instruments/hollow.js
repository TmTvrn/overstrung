// The fourth stop of the tour: a hollow-body electric guitar, on the shag carpet of a van. Sunset on the road, then the lava lamp.
import { curve, ease, round } from '../outline.js';

/** The top of the guitar: a big round end, a waist, and a horn, with a bite out of the back where the hand goes. */
function cutaway() {
  const end = k => (1 - Math.abs(k) ** 3.4) ** (1 / 2.6);
  const waist = x => 7.3 - 1.35 * ease(-4, 1.6, x) + 0.9 * ease(1.6, 6, x);
  const X = t => -12.9 + 25.8 * (0.5 - 0.5 * Math.cos(t * Math.PI));
  const near = curve(30, t => [X(t), Math.max(0.8, waist(X(t)) * end(X(t) / 13))]);
  const back = curve(30, t => [X(t), -Math.max(0.8, waist(X(t)) * end(X(t) / 13))]).filter(([x]) => x < 6.2);
  const bite = curve(9, t => {
    const a = Math.PI * (1 - 0.62 * t);
    return [9.9 + 3.3 * Math.cos(a), -6.6 + 3.2 * Math.sin(a)];
  });
  const horn = near.filter(([x, z]) => x > 11.6 && z < 5);
  return [
    ...near.filter(v => !horn.includes(v)),
    ...horn,
    [12.75, round(-0.9)],
    [12.2, -2.3],
    ...bite.toReversed(),
    ...back.toReversed(),
  ];
}

/** The tailpiece: two arms, and the way from one to the other is round the point between them. */
function trapeze() {
  const [mouth, point] = [6.6, 1.7];
  return [
    [-12.3, 7.25],
    [round(-mouth), 7.25],
    [-0.75, point + 0.35],
    [0, point],
    [0.75, point + 0.35],
    [mouth, 7.25],
    [12.3, 7.25],
    [12.95, 6.6],
    [12.1, -6.5],
    [11.4, -7.25],
    [-11.4, -7.25],
    [-12.1, -6.5],
    [-12.95, 6.6],
  ];
}

/** The rug, cut like a daisy. A petal is just the size to shut somebody in. */
function daisy() {
  const petals = 10;
  const full = v => Math.sign(v) * Math.abs(v) ** 0.8;
  return curve(petals * 6 - 1, t => {
    const u = (t * (petals * 6 - 1)) / (petals * 6);
    const a = u * 2 * Math.PI;
    const r = 0.875 + 0.125 * Math.abs(Math.sin((u * petals + 0.5) * Math.PI)) ** 0.7;
    return [13.05 * r * full(Math.sin(a)), 7.35 * r * full(Math.cos(a))];
  });
}

export const hollow = {
  id: 'hollow',
  name: 'Hollow Body',
  steps: [0, 3, 5, 6, 10], // D blues, near enough
  bosses: ['amp'],
  stops: [
    { id: 'cutaway', name: 'Cutaway', outline: cutaway() },
    { id: 'trapeze', name: 'Trapeze', outline: trapeze(), home: [0, -1.5] },
    { id: 'shag', name: 'Shag', outline: daisy() },
  ],
  sizes: { valve: 1, dice: 1, jack: 1, wah: 1, fuzz: 1, amp: 1 },
};
