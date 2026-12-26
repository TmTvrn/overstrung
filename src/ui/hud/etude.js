/** What an étude shows while it is played: its name, what it is after, what there is only so much of, and which of its stars can still be had. Lost,
    it says why in three words, and which button has another go. */
import { ETUDES, FACTS, PIECES, whyOf } from '../words/etudes.js';
import { inReach } from '../../sim/etudes/index.js';
import { createElement } from '../dom.js';
import { fillIn } from '../words/index.js';
import { GoldLettering } from './lettering.js';
import { printStars } from '../star.js';

const READ = 4.5; // seconds what is wanted stays on the floor, the first time,
const REMIND = 2; // and every other
const STUCK = 3; // goes before it offers a tip

/** Instead of the best so far, what there is of it now. */
const LIVE = { handful: 'load' };

export class EtudeStrip {
  constructor(root, floor, hint, names) {
    Object.assign(this, { hint, names });
    this.strip = createElement('div', 'ov-arcade ov-etude', root);
    this.strip.hidden = true;
    this.place = createElement('span', 'ov-place', this.strip);
    this.task = createElement('span', 'ov-task', this.strip);
    this.left = createElement('span', 'ov-left', this.strip);
    const box = createElement('span', 'ov-points', this.strip);
    this.stars = printStars(box);
    this.why = new GoldLettering(floor, 'ov-why', -1.2, { rise: 0.1, fall: 0.15 });
    this.fresh();
  }
  fresh() {
    this.id = '';
    this.now = this.spare = this.reach = -1;
    this.said = 0;
    this.why.cut(0);
    this.strip.hidden = true;
    this.hint.want = 0;
  }
  /** Every picture. Touches the page only when a number has changed. */
  update(F, dt) {
    const E = F.etude;
    this.why.move(dt);
    if (!E) {
      if (this.id) this.fresh();
      return;
    }
    const { piece, n } = E;
    const words = PIECES[E.id];
    if (this.id !== E.id) {
      this.id = E.id;
      this.strip.hidden = false;
      this.place.textContent = `${piece.n}   ${words.name}`;
      this.limit = Object.keys(piece.most || {}).find(fact => FACTS[fact]?.most && piece.most[fact] > 0) || '';
      this.said = E.tries ? REMIND : READ;
      this.hint.write(E.heard ? fillIn(ETUDES.hearing, this.names()) : words.line);
      this.hint.want = 1;
    }
    const [goal, many] = piece.goal;
    const now = Math.min(many, Math.max(Math.floor(n[goal]), LIVE[goal] ? n[LIVE[goal]] : 0));
    if (now !== this.now) {
      this.now = now;
      this.task.textContent =
        many > 1 ? `${words.goal || FACTS[goal].goal}   ${now} / ${many}` : words.goal || FACTS[goal].goal;
    }
    if (this.limit) {
      const spare = Math.max(0, Math.ceil(piece.most[this.limit] - n[this.limit]));
      if (spare !== this.spare) {
        this.spare = spare;
        const [one, more] = FACTS[this.limit].most;
        this.left.textContent = `${spare || 'No'} ${spare === 1 ? one : more}${one === more ? '' : ' left'}`;
        this.left.classList.toggle('is-last', !spare);
      }
    } else if (this.spare !== 0) {
      this.spare = 0;
      this.left.textContent = '';
    }
    const reach = E.why ? 0 : E.stars || 1 + 2 * inReach(E, 1) + 4 * inReach(E, 2);
    if (reach !== this.reach) {
      this.reach = reach;
      this.stars.forEach((star, i) => star.classList.toggle('is-out', !(reach & (1 << i))));
    }
    if (F.mode !== 'play' || E.heard || !this.said) return;
    this.said = Math.max(0, this.said - dt);
    if (!this.said) this.hint.want = 0;
  }
  /** Over, and not won. `offer`: may the composer be asked? */
  lost(E, offer) {
    this.why.write(whyOf(E.id, E.why));
    this.why.want = 1;
    const more = E.tries && E.tries % STUCK === 0 ? `${PIECES[E.id].tip}. ` : '';
    this.hint.write(more + fillIn(offer ? ETUDES.heard : ETUDES.retry, this.names()));
    this.hint.want = 1;
  }
}
