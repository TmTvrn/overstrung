/** A postcard: the photograph of a floor in a white border, a stamp for the instrument, a postmark for the place, and a line from the Tuner.
    All but the photograph is drawn here. Sizes are in the card's own em, so whoever holds it says how large it is. */
import { createElement } from '../dom.js';
import { INSTRUMENTS, TOUR } from '../../shared/tour.js';
import { handwriting } from './handwriting.js';
import { CARDS, MARKS } from '../words/postcards.js';

const LINE = 150; // units of handwriting across the foot of the card
const photo = id => new URL(`../../../assets/${id === 'soundboard' ? 'set' : id}.webp`, import.meta.url).href;

/** What is on each instrument's stamp, in a frame 30 by 36. */
const STAMPS = [
  // a grand, with its lid up
  [
    '#7d2418',
    '<path d="M6 23h18v-3c0-3-3-3-5-5s-2-6-7-6-6 4-6 8z"/><path d="M6 17L22 6l2 1-6 8" class="thin"/><path d="M8 23v6M22 23v6M15 23v5" class="thin"/><path d="M7 21h9" class="gap"/>',
  ],
  // a plumeria
  [
    '#0f6f78',
    [0, 72, 144, 216, 288]
      .map(a => `<path transform="rotate(${a} 15 17)" d="M15 17c-5-3-5-10 0-11 5 1 5 8 0 11z"/>`)
      .join('') + '<circle cx="15" cy="17" r="2.6" class="gap"/>',
  ],
  // a paper lantern
  [
    '#a3271f',
    '<ellipse cx="15" cy="17" rx="8" ry="9.5"/><path d="M8 13h14M7 17h16M8 21h14" class="slit"/><path d="M11 7h8M11 27h8M15 7V4M15 27v4" class="thin"/>',
  ],
  // a mushroom, or the sun coming up over the road
  [
    '#5b2a77',
    '<path d="M4 18C5 8 25 8 26 18z"/><path d="M12 18h6l1 10h-8z"/><circle cx="11" cy="14" r="1.7" class="gap"/><circle cx="18" cy="12.4" r="2" class="gap"/><circle cx="21" cy="16" r="1.1" class="gap"/>',
  ],
  // a snowflake, or six bows
  [
    '#1f4a72',
    [0, 60, 120, 180, 240, 300]
      .map(
        a =>
          `<path transform="rotate(${a} 15 17)" d="M15 17V5.5M15 9.5l-3-2.6M15 9.5l3-2.6M15 13l-2.2-1.9M15 13l2.2-1.9" class="thin"/>`,
      )
      .join('') + '<circle cx="15" cy="17" r="1.7"/>',
  ],
];
function stamp(instrument, n) {
  const [ink, art] = STAMPS[instrument];
  // Perforated: bites out of the edge, all round.
  const bites = [];
  for (let x = 0; x <= 36; x += 4)
    bites.push(`<circle cx="${x}" cy="0" r="1.25"/><circle cx="${x}" cy="44" r="1.25"/>`);
  for (let y = 4; y < 44; y += 4) bites.push(`<circle cx="0" cy="${y}" r="1.25"/><circle cx="36" cy="${y}" r="1.25"/>`);
  const id = `ov-bites-${instrument}-${n}`;
  return `<svg viewBox="0 0 36 44" class="ov-postage" style="color:${ink}"><mask id="${id}"><rect width="36" height="44" fill="#fff"/><g fill="#000">${bites.join('')}</g></mask>
    <g mask="url(#${id})"><rect width="36" height="44" fill="#f4ead2"/><rect x="3" y="3" width="30" height="38" fill="currentColor"/><g transform="translate(3 2)" class="ov-art">${art}</g>
    <text x="18" y="39" text-anchor="middle">${instrument + 1}–${n}</text></g></svg>`;
}
/** It has been through the machine, and the machine was in a hurry. */
function postmark(instrument, n) {
  const id = `ov-round-${instrument}-${n}`;
  const waves = [0, 1, 2, 3].map(i => `<path d="M46 ${15 + i * 6}q5-4 10 0t10 0t10 0t10 0t10 0"/>`).join('');
  return `<svg viewBox="0 0 100 48" class="ov-postmark"><g fill="none" stroke="currentColor" stroke-width="1.1"><circle cx="24" cy="24" r="21"/><circle cx="24" cy="24" r="12.6"/>${waves}</g>
    <path id="${id}" d="M24 39.2a15.2 15.2 0 1 1 .1 0" fill="none"/><text class="ov-round"><textPath href="#${id}" startOffset="3%" textLength="88" lengthAdjust="spacing">${MARKS[instrument]}</textPath></text>
    <text x="24" y="27.4" text-anchor="middle" class="ov-day">${instrument + 1}–${n}</text></svg>`;
}

/** The card of a stop. `still`: already written, as in the album. */
export function postcard(stop, { still = false, after = 0.55 } = {}) {
  const { id, name, instrument, n } = TOUR[stop];
  const card = createElement('div', 'ov-postcard');
  const front = createElement('div', 'ov-front', card);
  const picture = createElement('img', '', front);
  picture.alt = '';
  picture.decoding = 'async';
  picture.src = photo(id);
  const title = createElement('div', 'ov-greeting', front);
  createElement('span', '', title, INSTRUMENTS[instrument].name);
  createElement('b', '', title, name);
  const post = createElement('div', 'ov-post', card);
  post.innerHTML = stamp(instrument, n) + postmark(instrument, n);
  const line = createElement('div', 'ov-dear', card);
  line.append(handwriting(CARDS[id], LINE, { still, after }));
  card.picture = picture;
  return card;
}
