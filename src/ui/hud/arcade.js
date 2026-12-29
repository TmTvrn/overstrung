import { createElement } from '../dom.js';
import { TEXT } from '../words/index.js';
import { AMMO } from '../instruments/index.js';
import { GOAL, STOP_LENGTH, TOUR, stopAt } from '../../shared/tour.js';

const STRIP = TEXT.strip;
const whereabouts = ({ lap, stop, stops }) =>
  TEXT.road.head + (lap ? ' ' + (lap + 1) : '') + ' · ' + (stop + 1) + '/' + stops.length + '   ' + stops[stop].name;
/** Which of the encounters at this stop. */
const leg = ({ wave, road: { stops, stop, bill } }) =>
  wave - stops[stop].wave + '/' + ((stops[stop + 1]?.wave ?? bill.length) - stops[stop].wave);

function write(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

// Set into the dark apron above the action. Reserve the centre for a
// changing objective and leave the chalk and string visible underneath.
export class Arcade {
  constructor(root) {
    const strip = (this.strip = createElement('div', 'ov-arcade', root));
    strip.hidden = true;
    this.written = {}; // what the left of it was last put together from
    this.place = createElement('span', 'ov-place', strip);
    this.task = createElement('span', 'ov-task', strip);
    this.score = createElement('span', 'ov-points', strip);
    this.load = createElement('span', 'ov-load', strip);
  }
  update(F) {
    const visible = F.mode === 'play' && (F.wave > F.startWave || !!F.road?.parts.length);
    if (this.strip.hidden === visible) this.strip.hidden = !visible;
    if (!visible) return;
    this.where(F);
    this.count(F.tally);
    let task = '';
    let bell = null;
    for (let i = 0; i < F.enemies.length && !bell; i++) if (F.enemies[i].kind === 'bell') bell = F.enemies[i];
    if (F.road?.parts.length) task = TEXT.road.choose;
    else if (F.territory && !F.secured) {
      const preview = F.forecast == null || F.percent === F.forecast ? '' : ' → ' + F.forecast + '%';
      task = STRIP.floor + ' ' + F.round + '/' + F.rounds + '   ·   ' + F.percent + '%' + preview + ' / ' + GOAL + '%';
    } else if (F.territory) {
      const prize = F.round < F.rounds ? STRIP.nextRound : STRIP.shieldWon;
      task = F.percent + '%   ·   ' + prize + (F.floorBonus ? '   ·   +' + F.floorBonus + ' ' + STRIP.bonus : '');
    } else if (bell) task = bell.hp === bell.maxHp ? STRIP.bell : STRIP.bellAgain;
    write(this.task, task);
    write(this.load, F.territory ? '' : this.carrying(F));
  }
  /** Only when it has changed: the words are put together from a good many pieces. */
  where(F) {
    const { wave, shield, encore, road } = F;
    const parts = road?.parts.length;
    const as = this.written;
    if (wave === as.wave && shield === as.shield && encore === as.encore && road === as.road && parts === as.parts)
      return;
    this.written = { wave, shield, encore, road, parts };
    let place;
    if (road) place = whereabouts(road) + (parts ? '' : '   ' + leg(F));
    else if (encore) place = STRIP.encore + ' · ' + wave;
    else {
      const { instrument, n, name } = TOUR[stopAt(wave)];
      place = instrument + 1 + '–' + n + '   ' + name + '   ' + (((wave - 1) % STOP_LENGTH) + 1) + '/' + STOP_LENGTH;
    }
    write(this.place, place + (shield ? '   ·   ' + STRIP.shield : ''));
  }
  count({ score, streak }) {
    if (score === this.scored && streak === this.streak) return;
    this.scored = score;
    this.streak = streak;
    write(this.score, (streak > 1 ? STRIP.streak + ' ×' + streak + '    ' : '') + String(score).padStart(6, '0'));
  }
  /** What is on your side, and what is on your wire. */
  carrying(F) {
    const on = [];
    if (F.overdrive) on.push(STRIP.overdrive + (F.spare ? ' ×2' : ''));
    if (F.marcato) on.push(TEXT.charms.marcato[1]);
    for (const kind in F.playing) if (F.playing[kind]) on.push(TEXT.charms[kind][1] + ' ' + Math.ceil(F.playing[kind]));
    const held = F.player.string ? F.shots.filter(q => q.held) : [];
    if (held.length) {
      const names = held.map(q => AMMO[q.called] || AMMO[q.ammo] || (q.heavy ? STRIP.marble : STRIP.lead));
      on.push([...new Set(names)].join(' + ') + (held.length > 1 ? ' ×' + held.length : ''));
    }
    return on.join('  ·  ');
  }
}
