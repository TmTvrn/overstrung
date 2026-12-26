/** An étude, from this side of the glass: which piece it is, how many goes you have had at it, and what a press means while it is on. */
import { cameTo } from '../sim/etudes/index.js';
import { FINISHES } from '../shared/finishes.js';

const OFFERED = 3; // goes at one before the composer is offered
const READY = { again: 0, pick: 0.3, any: 0.9 }; // seconds after losing one before a press is taken for another go, by how much it was meant

export class Recital {
  constructor(ui) {
    this.ui = ui;
    this.goes = {}; // at each piece, this sitting
    this.fresh();
  }
  fresh() {
    this.piece = ''; // its id, while there is one
    this.heard = false; // it is the composer playing
  }
  begin({ id }, { heard }) {
    this.piece = id;
    this.heard = heard;
    if (!heard) this.goes[id] = (this.goes[id] || 0) + 1;
  }
  /** The composer plays a piece you have done, or have had a few goes at. */
  mayHear(id) {
    return !!this.ui.records.etude(id) || (this.goes[id] || 0) >= OFFERED;
  }
  /** It hears a word before anybody else does. True if it was for the étude. */
  asked(word) {
    const { ui, piece, heard } = this;
    const { act, over, screen } = ui;
    if (!piece || ui.away) return false;
    const playing = screen === 'play';
    if (word === 'again') {
      act.restart();
      return true;
    }
    if (word === 'hear') {
      if (((playing && over) || screen === 'results') && this.mayHear(piece)) act.hear(piece);
      return true;
    }
    if (!playing) return false;
    if (word === 'pick' || word === 'any') {
      if (!heard && !(over && ui.ended === 'lost')) return false;
      if (heard || over > READY[word]) act.restart();
      else if (word === 'any') return false; // a foot already on its way counts from the next go
      return true;
    }
    if ((word !== 'back' && word !== 'pause') || !over) return false;
    act.book();
    return true;
  }
  /** Won: put your stars away, and say what there is to print about it. */
  report(E) {
    const { records } = this.ui;
    const had = records.stars;
    const before = records.etude(E.id);
    records.star(E.id, E.stars);
    return {
      etude: true,
      won: true,
      id: E.id,
      stars: E.stars,
      before,
      fresh: FINISHES.find(one => one.stars > had && one.stars <= records.stars)?.id || '',
      came: [1, 2].map(star => cameTo(E, star)),
    };
  }
}
