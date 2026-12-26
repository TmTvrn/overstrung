/** What every floor does, in a line, said the first few times it does it. The shape is that of one of ../instruments, without a night of its own. */
const NEAR = 2.5; // seconds after it, in which the line is still worth reading

/** by stop: what is said, and what shows that you have understood. */
const FLOORS = {
  soundboard: ['Catch the castor on your wire, or dash into it', e => e.kick || e.ammo === 'castor'],
  hammers: ['Keep off the shadows. The hammers hit them too', e => e.enemy > 0 || e.wire],
  keys: ['A key that sinks throws them. Have a trap waiting', e => e.many > 0],
  pedals: ['Pedal down. Your traps ring on, and shots come back', e => e.i > 3],
  concert: ['A trap in the spotlight pays double', () => true],
  koa: ['Hold a wire, and the tide leaves you be', e => e.enemy > 0],
  pegs: ['A wire on that peg pulls tight. Throw from it', e => e.string > 0],
  soundhole: ['When it breathes in, they all come to the middle', e => e.many > 0],
  drum: ['Keep out from under the acorn. Then throw it', e => e.ammo === 'acorn'],
  plectrum: ['Leave a wire on that edge for it to play', e => e.string > 0],
  path: ['The lit hatch drops whoever steps on it', e => e.drops],
  cutaway: ['In at one hole and out at the other. Shots too', e => e.you || (e.shot && e.mine)],
  trapeze: ['A wire across the slope catches them all', e => e.enemy > 0],
  shag: ['The spark jumps to the nearest wire. Keep clear', e => e.string > 0],
  bouts: ['The bow plays any wire it crosses, and rings its trap', e => e.string > 0],
  scroll: ['On the ice they can’t stop. Give them a wire to hit', e => e.enemy > 0],
  case: ['Throw through the northern lights for lightning', e => e.bolt || e.string > 0],
};
const spoken = e => e.type === 'placehit' || (e.type === 'catch' && !!e.ammo);

export const places = {
  ammo: { castor: 'Castor', acorn: 'Acorn' },
  hints: Object.fromEntries(Object.entries(FLOORS).map(([id, [line]]) => [`floor-${id}`, line])),
  lessons: Object.entries(FLOORS).map(([id, [, learnt]]) => ({
    name: `floor-${id}`,
    soon: true,
    due: F => F.place?.id === id && (F.place.mode !== 'quiet' || (F.place.times > 0 && F.place.t < NEAR)),
    done: e => spoken(e) && (!e.place || e.place === id) && !!learnt(e),
  })),
};
