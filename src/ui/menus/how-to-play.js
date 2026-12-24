/** Six small engravings, as in the back of an instruction book. */
import { createElement, createSvg } from '../dom.js';
import { TEXT, fillIn } from '../text.js';

const words = TEXT.how;
const reel = (x, y, turn = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${turn})"><circle r="4.2" class="f"/><circle r="1.6"/><path d="M-4.2 0h-3.6m0-1.6v3.2M4.2 0h3.6m0-1.6v3.2"/></g>`;
const shot = (x, y) => `<circle cx="${x}" cy="${y}" r="1.7" class="s"/>`;
const arrow = (x, y, turn, long) =>
  `<path transform="translate(${x} ${y}) rotate(${turn})" d="M0 0h${long}m-3-2 3 2-3 2" class="a"/>`;
const rim = '<path d="M3 3h84v2H3zM3 43h84v2H3z" class="r"/>';
/** In the same order as the words. */
const PICTURES = [
  `${rim}${reel(45, 24, 90)}<path class="w" d="M45 16V7M45 32v9"/><path class="a" d="m42 10 3-4 3 4M42 38l3 4 3-4"/>`,
  `${rim}<path class="w" d="M34 5V43"/>${reel(28, 24, 90)}${shot(37, 16)}${shot(37, 24)}${shot(37, 31)}${arrow(74, 16, 180, 24)}${arrow(74, 24, 180, 24)}${arrow(74, 31, 180, 24)}`,
  `${rim}<path class="w" d="M42 5 20 24 42 43"/>${reel(13, 24, 90)}${shot(24, 24)}${shot(26, 20)}${shot(26, 28)}${arrow(34, 24, 0, 42)}`,
  `${rim}<path class="w" d="M34 5V43"/>${reel(26, 24, 90)}${shot(40, 24)}<path class="b" d="m40 15 1 4m7-1-3 4m8 2h-5m2 7-4-4m-6 6 1-4"/>${arrow(54, 24, 0, 24)}`,
  `${rim}<path class="w" d="M26 5 60 43M64 5 30 43"/><path d="M39 6h12l-6 12z" class="h"/><path class="b" d="M37 9q-3-2-3-4m19 4q3-2 3-4"/>${reel(45, 35, 0)}<path d="M42 9.500l3-2 3 2-1 3h-4z" class="f"/>`,
  `${rim}<path class="w" d="M45 5V43"/><g class="g">${reel(20, 24, 90)}${reel(31, 24, 90)}</g>${reel(66, 24, 90)}<path class="a" d="M36 18h18M34 30h20"/>`,
];

export class HowToPlay {
  constructor(ui) {
    this.ui = ui;
  }
  build(paper) {
    createElement('h2', 'ov-head', paper, words.head);
    const plates = createElement('ol', 'ov-plates', paper);
    const names = this.ui.names();
    words.steps.forEach(([name, what], i) => {
      const plate = createElement('li', '', plates);
      const picture = createSvg('svg', { viewBox: '2 2 86 44', class: 'ov-plate' }, plate);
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
