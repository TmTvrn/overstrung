/** Six engravings, as in the back of an instruction book. */
import { createElement, createSvg } from '../dom.js';
import { TEXT, fillIn } from '../words/index.js';

const words = TEXT.how;
const reel = (x, y, turn = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${turn})"><circle r="4.2" class="f"/><circle r="1.6"/><path d="M-4.2 0h-3.6m0-1.6v3.2M4.2 0h3.6m0-1.6v3.2"/></g>`;
const shot = (x, y) => `<circle cx="${x}" cy="${y}" r="1.7" class="s"/>`;
const arrow = (x, y, turn, long) =>
  `<path transform="translate(${x} ${y}) rotate(${turn})" d="M0 0h${long}m-3-2 3 2-3 2" class="a"/>`;
const rim = '<path d="M3 3h84v2H3zM3 43h84v2H3z" class="r"/>';
const long = '<path d="M3 3h148v2H3zM3 43h148v2H3z" class="r"/>';
const thimble = (x, y) =>
  `<g transform="translate(${x} ${y})"><path class="f" d="M-5 6-4-3q4-3.600 8 0l1 9z"/><path d="M-6.500 6h13M-6 7l-3 1.500-1 4M6 7l3 1.500 1 4M-2.500 7v5M2.500 7v5"/></g>`;
/** In the same order as the words. */
const PICTURES = [
  `${rim}${reel(45, 24, 90)}<path class="w" d="M45 16V7M45 32v9"/><path class="a" d="m42 10 3-4 3 4M42 38l3 4 3-4"/>`,
  `${rim}<path class="w" d="M34 5V43"/>${reel(28, 24, 90)}${shot(37, 16)}${shot(37, 24)}${shot(37, 31)}${arrow(74, 16, 180, 24)}${arrow(74, 24, 180, 24)}${arrow(74, 31, 180, 24)}`,
  `${rim}<path class="w" d="M42 5 20 24 42 43"/>${reel(13, 24, 90)}${shot(24, 24)}${shot(26, 20)}${shot(26, 28)}${arrow(34, 24, 0, 42)}`,
  `${long}<path class="h" d="M44 5H94L72 43H52z"/><path class="w" d="M42 5 53 43M97 5 70 43"/><path class="b" d="M40 13q-3 1-4 4m2 9q-2 1-2 4M98 16q3 2 3 5m-8 5q3 1 3 4"/>${thimble(67, 21)}${reel(112, 25, 60)}<path class="a" d="m107 11-3-5-4 4M97 37l-1 5-5-1"/>`,
  `${rim}<path class="w" d="M34 5V43"/>${reel(26, 24, 90)}${shot(40, 24)}<path class="b" d="m40 15 1 4m7-1-3 4m8 2h-5m2 7-4-4m-6 6 1-4"/>${arrow(54, 24, 0, 24)}`,
  `${rim}<path class="w" d="M45 5V43"/><g class="g">${reel(20, 24, 90)}${reel(31, 24, 90)}</g>${reel(66, 24, 90)}<path class="a" d="M36 18h18M34 30h20"/>`,
];

const TRAP = 3; // the one that is easy to miss is given twice the room

export class HowToPlay {
  constructor(ui) {
    this.ui = ui;
  }
  build(paper) {
    createElement('h2', 'ov-head', paper, words.head);
    const plates = createElement('ol', 'ov-plates', paper);
    const names = this.ui.names();
    words.steps.forEach(([name, what], i) => {
      const wide = i === TRAP;
      const plate = createElement('li', wide ? 'is-wide' : '', plates);
      const picture = createSvg('svg', { viewBox: wide ? '2 2 150 44' : '2 2 86 44', class: 'ov-plate' }, plate);
      picture.innerHTML = PICTURES[i];
      createElement('b', '', plate, name);
      createElement('span', '', plate, fillIn(what, names));
    });
    return { box: null, rows: [], foot: [['back', TEXT.foot.back]] };
  }
  /** Somebody changed hands: the words change with them. */
  get rewords() {
    return true;
  }
}
