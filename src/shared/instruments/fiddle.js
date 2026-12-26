// The last stop of the tour: a fiddle, in a snowed-in cabin a long way north. A morning by the stove, dusk on the window sill, and then outside, under
// the northern lights. Every other night is warm. This one is blue, and what is red or gold in it has been brought along.
import { curve, doubled, ease, round } from '../outline.js';

/** The top, the big end to the right. A bite out of each side makes the waist, and each bite ends in two corners sharp enough to be cornered in. */
function bouts() {
  const [left, right] = [-4.5, 4.1]; // where the corners are
  const end = (k, p) => (1 - Math.abs(k) ** p) ** (1 / 2.4);
  // Up to a corner the edge comes in a little, and then runs out to the tip of it.
  const upper = curve(15, t => {
    const x = -12.9 + (left - 0.5 + 12.9) * (1 - Math.cos((t * Math.PI) / 2)) ** 0.8;
    const k = Math.min(0, (x + 8.4) / 4.52);
    return [x, -Math.max(1.1, 6.55 * end(k, 3) - 0.35 * ease(-8, -5.6, x) + 0.6 * ease(-6.4, left - 0.5, x))];
  });
  const bite = curve(10, t => {
    const a = t * Math.PI;
    const mid = (left + right) / 2;
    return [mid - ((right - left) / 2 + 0.05) * Math.cos(a), -(6.5 + 0.2 * t - 2.6 * Math.sin(a) ** 0.75)];
  });
  const lower = curve(16, t => {
    const x = right + 0.6 + (12.9 - right - 0.6) * Math.sin((t * Math.PI) / 2) ** 0.8;
    const k = Math.max(0, (x - 7.8) / 5.12);
    return [x, -Math.max(1.5, 7.25 * end(k, 3) - 0.3 * ease(8, 5.6, x) + 0.25 * ease(6, right + 0.6, x))];
  });
  return doubled([...upper, ...bite, ...lower]);
}

/** The window sill, and the head of the fiddle hanging down over it from the back: its curl is a hook, and there is a bay in behind. */
function scroll() {
  const [cx, cz, r] = [-0.7, -0.9, 2.25]; // the curl
  const out = curve(5, t => [8.7 - 3.6 * (1 - Math.cos((t * Math.PI) / 2)), -2.2 + 3.95 * Math.sin((t * Math.PI) / 2)]);
  const curl = curve(11, t => {
    const a = Math.PI * (0.62 + 1.08 * t); // from the chin, round the front, to the top of it
    return [cx + r * Math.cos(a), cz + r * Math.sin(a)];
  });
  const bay = curve(6, t => {
    const a = Math.PI * (1 - t);
    return [3.75 + 2.25 * Math.cos(a), -2.9 + 1.55 * Math.sin(a)];
  });
  return [
    [-10.6, 7.2],
    [11.9, 7.2],
    [12.9, 6.3],
    [12.9, -6.6],
    [12.3, -7.2],
    [9.1, -7.2],
    ...out,
    [2, 1.85],
    ...curl,
    ...bay,
    [round(5.7), -7.2],
    [-12.2, -7.2],
    [-12.9, -6.5],
    [-12.9, 4.6],
    [-12.3, 6.2],
  ];
}

/** Inside the case: room for the body, and past it three stalls side by side. The middle one is for the neck, and is the deeper. */
function velvet() {
  const [wall, thick, mouth] = [2.25, 0.62, 6.3]; // how far off the middle a partition stands, half of how thick it is, and where it begins
  const end = curve(9, t => [
    -12.95 + 4.6 * (1 - Math.cos((t * Math.PI) / 2)),
    -7.25 * Math.sin((t * Math.PI) / 2) ** 0.6,
  ]);
  return doubled([
    ...end.map(([x, z]) => [x, Math.min(-1.2, z)]),
    [1.5, -7.25],
    [11.2, -6.6],
    [11.8, -6],
    [11.8, round(-wall - thick)],
    [round(mouth + 0.5), round(-wall - thick)],
    [mouth, -wall],
    [round(mouth + 0.5), round(-wall + thick)],
    [12.4, round(-wall + thick)],
    [12.95, -1.1],
  ]);
}

export const fiddle = {
  id: 'fiddle',
  name: 'Fiddle',
  steps: [0, 2, 3, 7, 9], // D minor with the sixth left up, as they have it in the north
  bosses: ['cuckoo'],
  stops: [
    { id: 'bouts', name: 'Bouts', outline: bouts(), home: [0, 1.5], title: 2.6 },
    { id: 'scroll', name: 'Scroll', outline: scroll(), home: [-5, 3.5], hook: true },
    { id: 'case', name: 'Case', outline: velvet(), home: [-2, 2] },
  ],
  sizes: { nutcracker: 1, mitten: 1, icicle: 1, snowman: 1, globe: 1, skates: 1, cuckoo: 1, bird: 1 },
};
