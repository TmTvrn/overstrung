/** The cards you have collected, one to a page, and under each what you have done there. */
import { STOP_LENGTH, TOUR } from '../../shared/tour.js';
import { createElement } from '../dom.js';
import { PAR, RANKS, medal } from '../medals.js';
import { postcard } from '../post/postcard.js';
import { TEXT } from '../words/index.js';
import { Action } from './menu-items.js';
import { clock } from './results.js';

const words = TEXT.cards;

export class Album {
  constructor(ui, at = ui.records.cards.length - 1) {
    Object.assign(this, { ui, at });
  }
  build(paper) {
    const { ui, at } = this;
    const { records, settings } = ui;
    const stop = records.cards[at];
    const { id, name } = TOUR[stop];
    createElement('h2', 'ov-head', paper, words.head);
    const mount = createElement('div', 'ov-mount', paper);
    const card = postcard(stop, { still: true });
    card.classList.add('is-stamped');
    card.style.transform = `rotate(${(Math.sin(stop * 2.4) * 1.6).toFixed(2)}deg)`; // stuck in by hand
    mount.append(card);
    const under = createElement('div', 'ov-kept', paper);
    const rank = records.medal(settings.level, id);
    under.append(medal(rank, stop));
    const { time, hurts } = records.stop(settings.level, id);
    const lines = createElement('div', '', under);
    createElement('b', '', lines, rank ? words.ranks[rank] : words.none);
    createElement(
      'span',
      '',
      lines,
      time === undefined
        ? stop < ui.records.at
          ? words.untimed
          : words.untold
        : `${clock(time)}   ·   ${lost(hurts)}`,
    );
    if (rank !== RANKS.at(-1)) createElement('span', 'ov-goal', lines, goal(id));
    createElement('span', 'ov-page', under, `${at + 1} / ${TOUR.length}`);
    const box = createElement('div', 'ov-rows', paper);
    const rows = [new Action(box, `${words.go} ${name}`, () => ui.act.start({ wave: stop * STOP_LENGTH }))];
    const foot = [['back', TEXT.foot.back]];
    if (records.cards.length > 1) foot.push(['turn', TEXT.foot.turn]);
    return { box, rows, foot };
  }
  turnPage(way) {
    const { ui } = this;
    const many = ui.records.cards.length;
    if (many < 2) return;
    const to = (this.at + way + many) % many;
    ui.turnTo(new Album(ui, to));
    ui.hear('card');
  }
}
/** How gold is come by. */
export const goal = id => `${words.gold} ${clock(PAR[id])}`;
export const lost = n => (n ? `${n} ${n === 1 ? words.turn : words.turns}` : words.clean);
