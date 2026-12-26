import { createElement } from '../dom.js';
import { GOAL, STOP_LENGTH, TOUR, stopAt } from '../../shared/tour.js';

// What lies on your wire, where it isn’t lead.
const AMMO = { bolt: 'Bolt', gear: 'Gear', drop: 'Rain', ember: 'Ember', jingle: 'Bell' };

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
    const visible = F.mode === 'play' && F.wave > F.startWave;
    if (this.strip.hidden === visible) this.strip.hidden = !visible;
    if (!visible) return;
    const i = stopAt(F.wave);
    const { score, streak } = F.tally;
    const stage = F.encore ? 'Encore · ' + F.wave : TOUR[i].instrument + 1 + '–' + TOUR[i].n + '   ' + TOUR[i].name;
    const round = F.encore ? '' : '   ' + (((F.wave - 1) % STOP_LENGTH) + 1) + '/' + STOP_LENGTH;
    write(this.place, stage + round + (F.shield ? '   ·   Shield' : ''));
    write(this.score, (streak > 1 ? 'Trap ×' + streak + '    ' : '') + String(score).padStart(6, '0'));
    const bell = F.enemies.find(f => f.kind === 'bell');
    let task = '';
    if (F.territory && !F.secured) {
      const preview = F.forecast == null || F.percent === F.forecast ? '' : ' → ' + F.forecast + '%';
      task = 'Floor ' + F.round + '/' + F.rounds + '   ·   ' + F.percent + '%' + preview + ' / ' + GOAL + '%';
    } else if (F.territory) {
      const prize = F.round < F.rounds ? 'Next round' : 'Shield won';
      task = F.percent + '%   ·   ' + prize + (F.floorBonus ? '   ·   +' + F.floorBonus + ' bonus' : '');
    } else if (bell) task = bell.hp === bell.maxHp ? 'Trap the bell' : 'Ring it again';
    write(this.task, task);
    if (F.territory) {
      write(this.load, '');
      return;
    }
    if (!F.player.string) {
      write(this.load, F.overdrive ? 'Overdrive' : '');
      return;
    }
    const held = F.shots.filter(q => q.held);
    const types = new Set(
      held.map(q => {
        if (!q.heavy) return AMMO[q.ammo] || 'Lead';
        return F.enemies.some(f => f.id === q.enemy && f.kind === 'top') ? 'Top' : 'Marble';
      }),
    );
    const ammo = held.length ? [...types].join(' + ') + (held.length > 1 ? ' ×' + held.length : '') : '';
    write(this.load, [F.overdrive ? 'Overdrive' : '', ammo].filter(Boolean).join('  ·  '));
  }
}
