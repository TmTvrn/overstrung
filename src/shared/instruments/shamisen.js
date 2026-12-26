// The third stop of the tour: a shamisen, in Japan. An autumn garden, a paper room, and a stage by lantern light.
import { curve, doubled, round } from '../outline.js';

/** The skin of the drum. The neck comes in on one side and the tail on the other, so it has two rooms, back and front. */
function drum() {
  const [neck, deep] = [1.75, 8.4];
  const back = curve(14, t => {
    const x = -12.7 + 25.4 * t;
    return [x, -7.3 + 0.75 * ((2 * x) / 25.4) ** 4];
  });
  return doubled([
    [-deep + 0.4, -neck],
    [-12.95, -neck],
    [-13, -5.4],
    ...back,
    [13, -5.4],
    [12.95, -neck],
    [deep - 0.4, -neck],
  ]);
}

/** The plectrum: a handle, and the broad blade it opens into. Everything is wide at one end and narrow at the other. */
function plectrum() {
  const flare = curve(9, t => [-4.6 + 14.4 * t, -4.75 - 2.5 * t * t * (3 - 2 * t)]);
  const blade = curve(4, t => [12.9 - 0.9 * Math.sin((t * Math.PI) / 2), -5.8 + 5.8 * t]);
  return doubled([[-12.9, -3.9], [-12.1, -4.75], ...flare, [12.3, -7.25], ...blade.slice(0, -1)]);
}

/** A theatre: the stage, and the path through the audience that the players come in by. */
function flowerPath() {
  const [turn, edge] = [-5.4, -0.2];
  return [
    [-12.2, 7.2],
    [12.2, 7.2],
    [12.9, 6.5],
    [12.9, -6.5],
    [12.2, -7.2],
    [turn + 0.7, -7.2],
    [turn, -6.5],
    [turn, edge - 0.5],
    [round(turn - 0.5), edge],
    [-12.2, edge],
    [-12.9, edge + 0.7],
    [-12.9, 6.5],
  ];
}

export const shamisen = {
  id: 'shamisen',
  name: 'Shamisen',
  steps: [0, 1, 5, 7, 8], // the In scale, on D
  bosses: ['lion'],
  stops: [
    { id: 'drum', name: 'Drum', outline: drum(), home: [0, 4.4] },
    { id: 'plectrum', name: 'Plectrum', outline: plectrum(), landing: [-9, 11, -5, 3] },
    { id: 'path', name: 'Flower Path', outline: flowerPath(), landing: [-10, 11, -5, 4], home: [2, 3] },
  ],
  sizes: { top: 1, fan: 1, lantern: 1, daruma: 1, kasa: 1, lion: 1 },
};
