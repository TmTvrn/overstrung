/** The words at a cabin. The shape of this is in ./index.js. */
const some = is => F => {
  for (let i = 0; i < F.enemies.length; i++) if (is(F.enemies[i])) return true;
  return false;
};
const sees = kind => some(f => f.kind === kind);
const at = (kind, ...modes) => some(f => f.kind === kind && modes.includes(f.mode));
const crowned = kind => some(f => f.kind === kind && f.champion);
const heard = type => e => e.type === type;
const breaks = kind => e => e.type === 'die' && e.kind === kind;
const holding = ammo => F => {
  for (let i = 0; i < F.shots.length; i++) if (F.shots[i].ammo === ammo && F.shots[i].held) return true;
  return false;
};
const lies = ammo => F => {
  for (let i = 0; i < F.shots.length; i++) if (F.shots[i].ammo === ammo && !F.shots[i].held) return true;
  return false;
};

export const fiddle = {
  place: 'A cabin, snowed in',
  stages: {
    bouts: 'Warm by the stove. Mind the bow, and shake the Globe.',
    scroll: 'Black ice on the sill. Everybody slides. Trip the Skates.',
    case: 'Out in the snow, under the northern lights. It is nearly the hour.',
  },
  ammo: {
    ice: 'Icicle',
    snow: 'Snowball',
    head: 'Snowman’s head',
    hand: 'Clock hand',
    walnut: 'Walnut',
    flake: 'Snowflake',
  },
  hints: {
    nutcracker: 'It bites your wire. Let go while it has one in its teeth',
    major: 'The Drum Major salutes before he cracks one. That is the time',
    mitten: 'It catches what you throw. Let it clap on a wire instead',
    icicle: 'Get out from under it. A wire overhead snaps it off',
    ice: 'That will freeze somebody. Throw it',
    snowman: 'Knock its head off, and it can’t see where you are',
    head: 'It wants that back. Throw it',
    bigsnow: 'Big Snow has spare heads. Take them one at a time',
    globe: 'Its glass comes down over you. Be somewhere else, and leave a wire there',
    globebare: 'No glass on it. Trap it before it is dressed',
    skates: 'They cut an eight. Put a wire across it, on the line',
    skatesover: 'They are on their backs. Trap them',
    cuckoohand: 'Its hands come home. Send one back while its face is bare',
    cuckoostrike: 'It strikes every hour but one. Stand where its hand points',
    cuckooswing: 'Let the chain wind itself round a wire',
    cuckooopen: 'Its doors are open. Trap it',
    cuckoobird: 'It sits on your wire. Ring that one, and trap the bird',
    cuckoomidnight: 'Midnight. Walk round with the hand',
    cuckoospent: 'It has run down. One last trap',
  },
  lessons: [
    // The last of all of them can't be got through by guessing either.
    { name: 'cuckoospent', soon: true, always: true, due: at('cuckoo', 'spent'), done: heard('cuckoofarewell') },
    { name: 'cuckoomidnight', soon: true, always: true, due: at('cuckoo', 'midnight'), done: heard('cuckoospent') },
    { name: 'cuckooopen', soon: true, always: true, due: at('cuckoo', 'open'), done: heard('phase') },
    {
      name: 'cuckoobird',
      soon: true,
      always: true,
      due: at('bird', 'perch', 'dizzy'),
      done: heard('cuckoocaught'),
    },
    { name: 'cuckooswing', soon: true, due: at('cuckoo', 'swing'), done: heard('cuckoosnag') },
    { name: 'cuckoostrike', soon: true, due: at('cuckoo', 'strike'), done: heard('cuckoostrike') },
    { name: 'cuckoohand', soon: true, due: at('cuckoo', 'aim'), done: heard('cuckoostop') },
    { name: 'globebare', soon: true, due: some(f => f.kind === 'globe' && f.lid === 'tipped'), done: heard('vault') },
    { name: 'globe', due: sees('globe'), done: heard('globetip') },
    { name: 'skatesover', soon: true, due: at('skates', 'spill'), done: heard('vault') },
    { name: 'skates', due: sees('skates'), done: heard('skatesover') },
    { name: 'major', due: crowned('nutcracker'), done: breaks('nutcracker') },
    { name: 'bigsnow', due: crowned('snowman'), done: breaks('snowman') },
    {
      name: 'ice',
      soon: true,
      due: holding('ice'),
      done: (e, F) => e.type === 'loose' && e.count > 0 && lies('ice')(F),
    },
    { name: 'head', soon: true, due: holding('head'), done: heard('snowmansplat') },
    { name: 'nutcracker', due: at('nutcracker', 'bite', 'chew', 'aim'), done: heard('nutrattle') },
    { name: 'mitten', due: sees('mitten'), done: heard('mittenwire') },
    { name: 'icicle', due: sees('icicle'), done: heard('iciclesnap') },
    { name: 'snowman', due: sees('snowman'), done: heard('snowmanhead') },
  ],
};
