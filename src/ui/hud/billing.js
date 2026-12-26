/** Whoever has an entrance is billed across the front of the floor, as on a poster: a name as large as they think it ought to be, and a
    line under it. The game bills itself the same way at the end of the curtain call. */
import { Entrance } from '../../shared/entrance.js';
import { TEXT } from '../words/index.js';
import { GoldLettering, PlainLettering } from './lettering.js';

const DEPTH = 4.6; // units down the floor

export class Billing {
  constructor(floor) {
    this.entrance = new Entrance();
    this.star = new GoldLettering(floor, 'ov-star', DEPTH, { rise: 0.16, fall: 0.45 });
    this.under = new PlainLettering(floor, 'ov-billing', DEPTH + 2.2);
    this.under.rise = 0.3;
  }
  fresh() {
    this.star.cut(0);
    this.under.cut(0);
    this.entrance.reset();
  }
  get clear() {
    return this.entrance.over && !this.star.shown;
  }
  update(F, dt) {
    const { entrance, star, under } = this;
    if (entrance.step(F, F.heard, dt)) {
      const [name, words] = TEXT.stars[entrance.kind];
      star.write(name);
      under.write(words);
      star.want = under.want = 1;
    }
    if (entrance.over && !F.bows) this.hide();
    star.move(dt);
    star.slap();
    under.step(dt);
  }
  /** The name of it all, and then thank you. */
  sign({ word, thanks }) {
    if (word && !this.star.want) {
      this.star.write(TEXT.name);
      this.star.want = 1;
    }
    if (thanks && !this.under.want) {
      this.under.write(TEXT.thanks);
      this.under.want = 1;
    }
  }
  hide() {
    this.star.want = this.under.want = 0;
  }
}
