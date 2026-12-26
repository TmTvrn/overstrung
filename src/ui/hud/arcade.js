import { createElement } from '../dom.js';
import { TEXT } from '../words/index.js';
import { AMMO } from '../instruments/index.js';
import { GOAL, STOP_LENGTH, TOUR, stopAt } from '../../shared/tour.js';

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
    this.place = createElement('span', 'ov-place', strip);
    this.task = createElement('span', 'ov-task', strip);
    this.score = createElement('span', 'ov-points', strip);
    this.load = createElement('span', 'ov-load', strip);
  }
  update(F) {
    const visible = F.mode === 'play' && (F.wave > F.startWave || !!F.road?.parts.length);
    if (this.strip.hidden === visible) this.strip.hidden = !visible;
    if (!visible) return;
    const i = stopAt(F.wave);
    const { score, streak } = F.tally;
    const stage = F.road
      ? whereabouts(F.road)
      : F.encore
        ? 'Encore · ' + F.wave
        : TOUR[i].instrument + 1 + '–' + TOUR[i].n + '   ' + TOUR[i].name;
    const round = F.road
      ? F.road.parts.length
        ? ''
        : '   ' + leg(F)
      : F.encore
        ? ''
        : '   ' + (((F.wave - 1) % STOP_LENGTH) + 1) + '/' + STOP_LENGTH;
    write(this.place, stage + round + (F.shield ? '   ·   Shield' : ''));
    write(this.score, (streak > 1 ? 'Trap ×' + streak + '    ' : '') + String(score).padStart(6, '0'));
    const bell = F.enemies.find(f => f.kind === 'bell');
    let task = '';
    if (F.road?.parts.length) task = TEXT.road.choose;
    else if (F.territory && !F.secured) {
      const preview = F.forecast == null || F.percent === F.forecast ? '' : ' → ' + F.forecast + '%';
      task = 'Floor ' + F.round + '/' + F.rounds + '   ·   ' + F.percent + '%' + preview + ' / ' + GOAL + '%';
    } else if (F.territory) {
      const prize = F.round < F.rounds ? 'Next round' : 'Shield won';
      task = F.percent + '%   ·   ' + prize + (F.floorBonus ? '   ·   +' + F.floorBonus + ' bonus' : '');
    } else if (bell) task = bell.hp === bell.maxHp ? 'Trap the bell' : 'Trap it again';
    write(this.task, task);
    if (F.territory) {
      write(this.load, '');
      return;
    }
    const played = F.marcato ? TEXT.charms.marcato[1] : '';
    const on = [F.overdrive ? (F.spare ? 'Overdrive ×2' : 'Overdrive') : '', played];
    for (const kind in F.playing) if (F.playing[kind]) on.push(TEXT.charms[kind][1] + ' ' + Math.ceil(F.playing[kind]));
    if (!F.player.string) {
      write(this.load, on.filter(Boolean).join('  ·  '));
      return;
    }
    const held = F.shots.filter(q => q.held);
    const types = new Set(
      held.map(
        q =>
          AMMO[q.called] ||
          AMMO[q.ammo] ||
          (q.heavy ? 'Marble' : q.ammo === 'bolt' ? 'Bolt' : q.ammo === 'gear' ? 'Gear' : 'Lead'),
      ),
    );
    const ammo = held.length ? [...types].join(' + ') + (held.length > 1 ? ' ×' + held.length : '') : '';
    write(this.load, [...on, ammo].filter(Boolean).join('  ·  '));
  }
}
