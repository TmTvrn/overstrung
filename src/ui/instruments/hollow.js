/** The words at a van. The shape of this is in ./index.js. */
import { at, beaten, champion, heard, holds, loose, some } from './lessons.js';

/** One of the pair, and the other gone for the first time. */
const lone = F => {
  let n = 0,
    back = false;
  for (const f of F.enemies)
    if (f.kind === 'dice') {
      n++;
      back ||= f.back;
    }
  return n === 1 && !back;
};

export const hollow = {
  place: 'A van, somewhere on the road',
  stages: {
    cutaway: 'Some like it hot. Catch a Valve, and don’t keep it. Shake off Snake Eyes.',
    trapeze: 'They bring their own cable. Choke the Wah.',
    shag: 'Mind what sits in the rug. Then turn the Amp off.',
  },
  ammo: { hot: 'Valve' },
  hints: {
    valve: 'It runs at you when it glows white. Be holding a wire',
    hot: 'It won’t keep. Throw it',
    dice: 'They hang by one cord. Put a wire between them, then trap one',
    twin: 'It wants a six. Knock it over while it shows one',
    jack: 'It is laying a cable. Get a wire across its way, or dash through it',
    splitter: 'Splitter lays two cables. Dash through either. Then there are two of him',
    wah: 'Throw something in when it opens wide',
    wahtrap: 'It is out of breath. Trap it',
    fuzz: 'Have a wire between you when it stamps. It can’t resist a snack',
    ampwired: 'It has plugged itself in. Draw that wire, and let go',
    ampdive: 'It jumps now. Let it land on a wire',
    ampopen: 'Its lid is up. Trap it',
    amphowl: 'It is starting to howl. Touch the wire to hush it',
    ampvalves: 'It is nothing without its valves. Hunt them down',
    ampflee: 'It is empty, and it knows. Trap it',
  },
  lessons: [
    // The last night can't be got through by guessing, so these are said as often as it takes.
    { name: 'ampopen', soon: true, always: true, due: at('amp', 'open'), done: heard('phase') },
    { name: 'ampwired', soon: true, always: true, due: at('amp', 'wired'), done: heard('ampjolt') },
    { name: 'ampflee', soon: true, always: true, due: at('amp', 'flee'), done: beaten('amp') },
    {
      name: 'ampdive',
      soon: true,
      due: at('amp', 'squat', 'dive'),
      done: heard('ampopen'),
    },
    { name: 'ampvalves', due: at('amp', 'hollow'), done: heard('ampflee') },
    { name: 'amphowl', soon: true, due: some('amp', f => f.din > 0.35), done: beaten('amp') },
    {
      name: 'hot',
      soon: true,
      due: holds('hot'),
      done: (e, F) => e.type === 'loose' && e.count > 0 && loose('hot')(F),
    },
    { name: 'splitter', due: champion('jack'), done: beaten('jack') },
    { name: 'twin', soon: true, due: lone, done: heard('diceflip') },
    { name: 'dice', due: some('dice'), done: heard('dicesnag') },
    {
      name: 'jack',
      soon: true,
      due: some('jack', f => f.out > 0),
      done: e => e.type === 'jacktrip' || e.type === 'jackyank',
    },
    {
      name: 'wahtrap',
      soon: true,
      due: at('wah', 'choke', 'pant'),
      done: heard('vault'),
    },
    { name: 'wah', due: some('wah'), done: heard('wahchoke') },
    { name: 'fuzz', due: some('fuzz'), done: beaten('fuzz') },
    { name: 'valve', due: some('valve'), done: (e, F) => e.type === 'catch' && holds('hot')(F) },
  ],
};
