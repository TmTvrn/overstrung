/** What is called out in gold on the floor while you play: a wave's name, a charm's, a part's. One at a time, and the newest wins. */
import { starOf } from '../../shared/entrance.js';
import { FLOOR } from '../../shared/arena.js';
import { TEXT } from '../words/index.js';
import { GoldLettering, layOnFloor } from './lettering.js';

// seconds each stays
const NAMED = 2; // a wave
const PIECE_NAMED = 1.2; // an étude: whoever you are up against is under it
const PLAYED = 0.9; // a charm, or a part
const TOLD = 1.3; // a round won, and 'Trapped', the first time in a game
const CLEAR = 3; // units further up the floor, for an étude: what is wanted is written under it

export class Announcements {
  constructor(floor) {
    this.line = new GoldLettering(floor, 'ov-wave', FLOOR.title, {});
    this.fresh();
  }
  fresh() {
    this.left = 0;
    this.trapped = false;
    this.line.cut(0);
  }
  say(words, seconds) {
    this.line.write(words);
    this.line.want = 1;
    this.left = seconds;
  }
  piece(name) {
    layOnFloor(this.line.element, FLOOR.title - CLEAR);
    this.say(name, PIECE_NAMED);
  }
  hush() {
    this.line.want = this.left = 0;
  }
  get clear() {
    return !this.left && !this.line.shown;
  }
  /** Something has happened. */
  hear(e, F) {
    if (e.type === 'wave') {
      layOnFloor(this.line.element, FLOOR.title);
      // The big ones aren't named until they are standing there.
      if (!starOf(F.script?.groups)) this.say(e.name, NAMED);
    } else if (e.type === 'claimed') this.say(e.round < e.rounds ? TEXT.roundWon : TEXT.floorWon, TOLD);
    else if (e.type === 'fitted') this.say(TEXT.road.parts[e.kind][0], PLAYED);
    else if (F.mode !== 'play') return;
    else if (e.type === 'charmPlayed') this.say(TEXT.charms[e.kind][0], PLAYED);
    else if (e.type === 'die' && e.by === 'chord' && !this.trapped && !F.etude) {
      this.trapped = true;
      this.say(TEXT.trapped, TOLD);
    }
  }
  move(dt) {
    if (this.left) {
      this.left = Math.max(0, this.left - dt);
      if (!this.left) this.line.want = 0;
    }
    this.line.move(dt);
  }
}
