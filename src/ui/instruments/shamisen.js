/** The words at Japan. The shape of this is in ./index.js. */
const some = (kind, is) => F => {
  for (const f of F.enemies) if (f.kind === kind && (!is || is(f, F))) return true;
  return false;
};
const falls = kind => e => e.type === 'die' && e.kind === kind;

export const shamisen = {
  place: 'Japan, by lantern light',
  stages: {
    drum: 'Bowl with a caught top. Trip Daruma with a wire.',
    plectrum: 'Take shelter from the wind. Blow the Umbrella inside out.',
    path: 'Sweep up the embers. Then ring the Lion to sleep.',
  },
  ammo: { drop: 'Rain', ember: 'Ember', jingle: 'Bell', top: 'Top' },
  hints: {
    top: 'It has run down. Trap it before it wakes',
    topThrow: 'Catch a top on your wire, and bowl it through the rest',
    daruma: 'Trip him with a wire, then trap him on his back',
    fan: 'Wind stops at a wire. Hold one when she opens',
    lady: 'The Leading Lady blows twice. The second is from behind',
    fanBack: 'She blows your shots back. Throw when she gasps',
    kasa: 'Let it run into a wire or a wall. Then trap it',
    kasaRain: 'Throw the rain back. The splash shoves it',
    lantern: 'It will come down. Trap it while it is low',
    ember: 'Embers burn wire. Sweep them up on one, and throw them',
    lionTug: 'It has your wire! Take hold, and walk back to haul',
    lionDown: 'It is on its back. Trap it, quickly',
    lionTail: 'It leaps wires now. String its tail to the floor',
    lionChase: 'Round and round it goes. Leave a wire in its way',
    lionPinned: 'Pinned by its tail. Trap it',
    lionNod: 'It is nodding off. Dash through the wire, and ring again',
    lion: 'Three claps, and it comes. Put a wire in its way',
  },
  lessons: [
    {
      name: 'lionNod',
      soon: true,
      always: true,
      due: some('lion', f => f.mode === 'nod' && f.modeT > 0.4),
      done: falls('lion'),
    },
    { name: 'lionTug', soon: true, due: some('lion', f => f.mode === 'bite'), done: e => e.type === 'lionPop' },
    { name: 'lionDown', soon: true, due: some('lion', f => f.mode === 'down'), done: e => e.type === 'lionWiser' },
    {
      name: 'lionPinned',
      soon: true,
      due: some('lion', f => f.mode === 'pinned'),
      done: e => e.type === 'lionWiser' && e.hp === 1,
    },
    {
      name: 'lionChase',
      soon: true,
      due: some('lion', f => f.mode === 'spy' || f.mode === 'chase'),
      done: e => e.type === 'lionPop',
    },
    { name: 'lionTail', due: some('lion', f => f.hp === 2), done: e => e.type === 'lionPinned' },
    { name: 'lion', due: some('lion', f => f.hp === 3), done: e => e.type === 'lionBite' },
    { name: 'daruma', due: some('daruma'), done: e => e.type === 'vault' },
    {
      name: 'kasaRain',
      soon: true,
      due: some('kasa', (f, F) => f.mode === 'whirl' && F.player.mode === 'hold'),
      done: e => e.type === 'dropSplash',
    },
    { name: 'kasa', due: some('kasa'), done: e => e.type === 'vault' },
    { name: 'lady', due: some('fan', f => f.champion), done: falls('fan') },
    { name: 'fan', due: some('fan', f => f.mode === 'aim' || f.mode === 'blow'), done: falls('fan') },
    { name: 'fanBack', soon: true, after: 'fan', due: some('fan', f => f.mode === 'gasp'), done: falls('fan') },
    { name: 'top', soon: true, due: some('top', f => f.mode === 'sleep' && f.modeT > 0.2), done: falls('top') },
    {
      name: 'topThrow',
      after: 'top',
      due: some('top', (f, F) => f.mode === 'wind' && F.enemies.length > 1),
      done: e => e.type === 'topYours',
    },
    {
      name: 'ember',
      soon: true,
      due: F => F.shots.some(q => q.ammo === 'ember' && q.lies),
      done: e => e.type === 'emberBurst',
    },
    { name: 'lantern', due: some('lantern'), done: falls('lantern') },
  ],
};
