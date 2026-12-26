/** The words at a beach. The shape of this is in ./index.js. */
const any = test => F => {
  for (let i = 0; i < F.enemies.length; i++) if (test(F.enemies[i], F)) return true;
  return false;
};
const is =
  (kind, ...modes) =>
  f =>
    f.kind === kind && (!modes.length || modes.includes(f.mode));
const holds = ammo => F => {
  for (let i = 0; i < F.shots.length; i++) if (F.shots[i].ammo === ammo && F.shots[i].held) return true;
  return false;
};
const heard = type => e => e.type === type;
const beaten = kind => e => e.type === 'die' && e.kind === kind;
const conch = (phase, test = () => true) => any(f => f.kind === 'conch' && f.phase === phase && test(f));

export const ukulele = {
  place: 'A beach, with the tide out',
  stages: {
    koa: 'Two round ends, a waist, and a lizard.',
    pegs: 'Four little bays. Everybody wants one.',
    soundhole: 'No corners. Bring your own.',
  },
  ammo: { shell: 'Shell', bowl: 'Half coconut', ink: 'Ink', tail: 'Tail', coconut: 'Coconut', conch: 'Old Conch' },
  hints: {
    gecko: 'It runs along your wires. Pluck the one it is on',
    coconut: 'Let it roll into a wall. Three knocks, and it cracks',
    bowl: 'Throw the half coconut. Whoever it lands on stays put',
    puffer: 'Let it land on a wire. Trap it while it is flat',
    hermit: 'Catch the spinning shell on a string you are holding',
    shell: 'A thrown shell rolls through everybody',
    octopus: 'It hops in where it peeps. Close that bay before it does',
    tug: 'It is pulling your wire down. Shake the wire',
    live: 'That wire is live. Throw through it, or dash it dead',
    horn: 'Stand behind a wire while it blows. Trap it out of breath',
    conchSpin: 'Catch it on a held string, then throw it at a wall',
    tide: 'Here comes the tide. Hold on to a wire, or get behind one',
    slip: 'Trap Slip once for the tail, and again before she puts it back on',
    landlord: 'The Landlord has three shells. Take one at a time',
    hat: 'Knock its hat off. Trap it before it finds another',
  },
  lessons: [
    { name: 'tug', soon: true, due: any(is('octopus', 'grab')), done: heard('octoslip') },
    {
      name: 'live',
      soon: true,
      due: F => F.strings.some(s => s.live > F.t),
      done: e => e.type === 'jellyspark' || e.type === 'jellyearth',
    },
    {
      name: 'conchSpin',
      soon: true,
      due: conch(2, f => f.mode === 'wind' || f.mode === 'spin'),
      done: heard('conchcrack'),
    },
    { name: 'tide', soon: true, due: conch(2, f => f.tideWay !== 0), done: heard('conchspin') },
    { name: 'hat', soon: true, due: conch(3), done: beaten('conch') },
    { name: 'horn', due: conch(1), done: heard('vault') },
    { name: 'slip', due: any(f => f.kind === 'gecko' && f.champion), done: beaten('gecko') },
    { name: 'landlord', due: any(f => f.kind === 'hermit' && f.champion), done: beaten('hermit') },
    { name: 'octopus', due: any(is('octopus')), done: heard('vault') },
    { name: 'puffer', due: any(is('puffer')), done: heard('pufferpop') },
    { name: 'shell', soon: true, due: holds('shell'), done: (e, F) => e.type === 'loose' && holds('shell')(F) },
    { name: 'bowl', soon: true, due: holds('bowl'), done: heard('bowlcap') },
    { name: 'hermit', due: any(is('hermit')), done: heard('hermitout') },
    { name: 'coconut', due: any(is('coconut')), done: heard('cococrack') },
    { name: 'gecko', due: any((f, F) => f.kind === 'gecko' && f.road > 0 && F.t > 2), done: heard('geckoflung') },
  ],
};
