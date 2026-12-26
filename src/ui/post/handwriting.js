/** The Tuner's own hand: one length of wire, bent into letters. No letter is a font's; each is a stroke or two on a grid where the line
    is at 0, a small letter 5 high and a capital 8.6, and no two come out quite alike. It writes itself as you watch. */
import { motion } from '../calm.js';
import { createSvg } from '../dom.js';

const BOWL = 'M4.2-4C3.4-5.2.3-5.2.3-2.4C.3.4 3.4.4 4.2-1.6';
const BELLY = 'M.6-2.6C.8-5.6 4.6-5.8 4.6-2.5C4.6.6 1 .6.6-1.6';
const HOOK = 'M4.3-5L4.2 1.2C4 3.6 1.4 3.6.5 2.4';
/** By letter: how far it moves the pen on, and what it draws. */
const LETTERS = {
  a: [5.6, `${BOWL}M4.3-5L4.2-1.2C4.2 0 5 .1 5.6-.5`],
  b: [5.4, `M.7-9L.6 0${BELLY}`],
  c: [4.7, 'M4-4C3-5.4.3-5.2.3-2.4C.3.5 3 .5 4.2-.9'],
  d: [5.7, `${BOWL}M4.4-9L4.2-1C4.2 0 5 .1 5.5-.5`],
  e: [4.9, 'M.5-2.4C2-2.2 4.2-2.6 4-3.8C3.7-5.4.3-5.3.3-2.3C.3.6 3.2.5 4.4-.9'],
  f: [3.7, 'M3.8-8.4C2.6-9.4 1.5-8.6 1.5-7L1.5 0M.2-4.9L3.2-5'],
  g: [5.4, BOWL + HOOK],
  h: [5.3, 'M.7-9L.6 0M.6-2.8C1-5.6 4.3-5.8 4.3-3L4.3 0'],
  i: [2.4, 'M.7-4.9L.7-1C.7 0 1.4.1 1.9-.4M.7-7.1L.8-6.8'],
  j: [2.6, 'M1.4-4.9L1.4 1.4C1.3 3.2.1 3.4-.6 2.7M1.4-7.1L1.5-6.8'],
  k: [4.7, 'M.7-9L.6 0M4-4.9L.7-2.2M1.7-3L4.3 0'],
  l: [2.4, 'M.8-9L.7-1C.7 0 1.5.1 2-.4'],
  m: [7.3, 'M.6-5L.6 0M.6-3C1-5.4 3.4-5.6 3.4-3L3.4 0M3.4-3C3.8-5.4 6.3-5.6 6.3-3L6.3 0'],
  n: [5.3, 'M.6-5L.6 0M.6-3C1-5.5 4.3-5.8 4.3-3L4.3 0'],
  o: [5.1, 'M2.6-5C-.5-5-.5.2 2.4.2C5.3.2 5.3-5 2.3-5'],
  p: [5.4, `M.6-5L.6 3.4${BELLY}`],
  q: [5.6, `${BOWL}M4.3-5L4.2 3.4L5.2 2.7`],
  r: [3.9, 'M.6-5L.6 0M.6-2.8C1-4.8 2.3-5.4 3.5-4.8'],
  s: [4.4, 'M3.5-4.3C2.4-5.5.5-5.1.6-3.9C.7-2.5 3.7-2.8 3.7-1.2C3.7.4 1.2.5.2-.7'],
  t: [3.7, 'M1.4-7.4L1.4-1.2C1.4.1 2.6.2 3.3-.5M.1-5L3-5.1'],
  u: [5.5, 'M.6-5L.6-2C.6.7 3.8.6 4.2-1.8M4.3-5L4.2-1C4.2 0 5 .1 5.4-.4'],
  v: [4.6, 'M.2-5L2.2 0L4.2-5'],
  w: [6.7, 'M.2-5L1.7 0L3.2-4.2L4.7 0L6.2-5'],
  x: [4.6, 'M.3-5L4 0M4-5L.2 0'],
  y: [5.4, `M.5-5L.6-2.4C.7.4 3.8.2 4.2-2${HOOK}`],
  z: [4.7, 'M.4-4.9L3.9-5L.3 0L4.2-.1'],
  A: [6.6, 'M.1 0L3.2-8.6L6.2 0M1.2-3L5.2-3.1'],
  B: [6, 'M.7-8.5L.7 0M.5-8.5C5-9 5.2-4.7 1-4.6C6.2-5 6 .4.5 0'],
  C: [6.3, 'M5.6-7.2C4-9.4.3-8.8.3-4.2C.3.6 4 .9 5.8-1.3'],
  D: [6.6, 'M.8-8.5L.8 0M.3-8.5C7.5-9.2 7.6.6.4 0'],
  E: [5.6, 'M5-8.5L.8-8.5L.8 0L5.2-.1M.8-4.5L4.2-4.6'],
  F: [5.2, 'M5-8.5L.8-8.5L.8 0M.8-4.5L4-4.6'],
  G: [6.5, 'M5.6-7.2C4-9.4.3-8.8.3-4.2C.3.9 5.6 1 5.7-3.6L3.4-3.6'],
  H: [6.3, 'M.7-8.6L.7 0M5.4-8.6L5.4 0M.7-4.4L5.4-4.5'],
  I: [2.2, 'M.9-8.6L.9 0'],
  J: [4.4, 'M3.4-8.6L3.4-2C3.3.8.5.7.1-1.4'],
  K: [5.9, 'M.7-8.6L.7 0M5.2-8.6L.8-3.8M2.2-5.2L5.6 0'],
  L: [5.1, 'M.7-8.6L.7 0L4.8-.1'],
  M: [8, 'M.5 0L1-8.6L3.8-2.6L6.6-8.6L7.2 0'],
  N: [6.4, 'M.6 0L.7-8.6L5.4 0L5.5-8.6'],
  O: [6.9, 'M3.4-8.7C-.8-8.7-.8.2 3.2.2C7.4.2 7.4-8.7 3-8.7'],
  P: [5.5, 'M.7-8.5L.7 0M.4-8.5C6-9.2 6-3.7.9-3.9'],
  Q: [7, 'M3.4-8.7C-.8-8.7-.8.2 3.2.2C7.4.2 7.4-8.7 3-8.7M4-2.4L6.6.6'],
  R: [5.9, 'M.7-8.5L.7 0M.4-8.5C6-9.2 6-3.7.9-3.9M2.4-3.9L5.4 0'],
  S: [5.6, 'M4.8-7.4C3.4-9.4.6-8.8.7-6.6C.8-4 5-4.9 5-2.1C5 .6 1.6.8.2-1.2'],
  T: [5.8, 'M0-8.5L5.8-8.6M2.9-8.5L2.9 0'],
  U: [6.3, 'M.6-8.6L.6-3C.6 1 5.4 1 5.4-3L5.4-8.6'],
  V: [6.1, 'M.1-8.6L3 0L5.9-8.6'],
  W: [8.6, 'M.1-8.6L2.2 0L4.2-6.6L6.2 0L8.3-8.6'],
  X: [5.8, 'M.3-8.6L5.4 0M5.3-8.6L.2 0'],
  Y: [5.7, 'M.1-8.6L2.8-4.2L5.6-8.6M2.8-4.2L2.8 0'],
  Z: [5.8, 'M.4-8.5L5.2-8.6L.3 0L5.6-.1'],
  '.': [2.2, 'M.7-.2L.9 0'],
  ',': [2.3, 'M1-.4C1.2.4.8 1.2.2 1.6'],
  '’': [2, 'M1-8.8C1.2-8 .9-7.4.4-7'],
  '!': [2.2, 'M1-8.6L.8-2.4M.7-.2L.9 0'],
  '?': [4.8, 'M.4-7C.8-9.4 4.4-9 4.2-6.6C4-4.6 2-4.6 2-2.4M1.9-.2L2.1 0'],
  '–': [6.2, 'M.4-3L5.6-3.1'],
};
const SPACE = 3.4;
const FALL = 13.6; // from one line to the next
const QUICK = 0.026; // seconds a letter,
const PATIENCE = 1.15; // and all of it in no more than this

/** Put `words` on as many lines as they need to be no wider than `wide`. Returns what to draw and how much room it took. */
export function layOut(words, wide) {
  const letters = [];
  let x = 0,
    line = 0,
    across = 0;
  for (const word of words.split(' ')) {
    let long = 0;
    for (const c of word) long += LETTERS[c]?.[0] ?? 0;
    if (x && x + long > wide) {
      x = 0;
      line++;
    }
    for (const c of word) {
      if (!LETTERS[c]) throw Error(`The Tuner can't write ${c}`);
      letters.push({ c, x, y: line * FALL });
      x += LETTERS[c][0];
    }
    across = Math.max(across, x);
    x += SPACE;
  }
  return { letters, wide: across, high: line * FALL };
}

/** An <svg>, `wide` units across and as tall as it has to be. `after`: seconds before the pen comes down. */
export function handwriting(words, wide, { after = 0, still = false } = {}) {
  const { letters, wide: across, high } = layOut(words, wide);
  const svg = createSvg('svg', {
    viewBox: `-1 -10 ${across + 3} ${high + 15}`,
    class: 'ov-hand',
    role: 'img',
    'aria-label': words,
  });
  svg.style.width = `${(across + 3) / 10}em`;
  const each = Math.min(QUICK, PATIENCE / letters.length);
  letters.forEach(({ c, x, y }, i) => {
    // The same wobble every time you look at the card, but another one for every letter on it.
    const wobble = Math.sin(i * 12.9898) * 0.5;
    const transform = `translate(${(x + wobble * 0.3).toFixed(2)} ${(y + Math.sin(i * 0.55) * 0.35 + wobble * 0.4).toFixed(2)}) rotate(${(wobble * 5).toFixed(1)}) skewX(-7)`;
    const path = createSvg('path', { d: LETTERS[c][1], pathLength: 1, transform }, svg);
    if (!still && !motion.calm) {
      path.classList.add('is-writing');
      path.style.animationDelay = `${(after + i * each).toFixed(3)}s`;
    }
  });
  return svg;
}
