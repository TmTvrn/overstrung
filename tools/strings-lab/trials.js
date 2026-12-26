/** One gesture per comparison. Times are seconds from the beginning of the clip. */
const release = (power = 1, u = 0.34, time = 0.08) => ({ type: 'loose', time, power, u });
const hit = (u, time = 0.08) => ({ type: 'twang', time, speed: 15, u });
const hold = (time, u, draw) => ({ type: 'hold', time, u, draw });

export const trials = [];
for (const [name, note] of [
  ['Long', 38],
  ['Middle', 50],
  ['Short', 62],
]) {
  for (const p of [0.25, 0.5, 1]) {
    trials.push({
      group: name + ' wire',
      title: p * 100 + '% draw',
      note,
      seconds: 6,
      hint: 'Compare the weight of the attack and where the pitch settles. The hand is 34% along the wire.',
      events: [release(p)],
    });
  }
}
for (const [name, u] of [
  ['Middle', 0.5],
  ['Quarter', 0.25],
  ['Near the pin', 0.063],
]) {
  trials.push({
    group: 'Impact',
    title: name,
    note: 50,
    seconds: 4.5,
    events: [hit(u)],
    hint: 'Same lead shot, same speed. At the middle the even modes vanish. At a quarter every fourth mode vanishes.',
  });
}
trials.push(
  {
    group: 'Contact',
    title: 'Take hold',
    note: 50,
    seconds: 7,
    hint: 'Listen as the hand lands at 0.95 s. Modes with a node under the hand can ring through the grip.',
    events: [
      release(0.8, 0.28),
      hold(0.95, 0.5, 0),
      ...Array.from({ length: 42 }, (_, i) => hold(1.15 + i / 60, 0.5, (0.56 * (i + 1)) / 42)),
      release(0.56, 0.5, 1.85),
    ],
  },
  {
    group: 'Contact',
    title: 'Slow draw',
    note: 41,
    seconds: 8,
    hint: 'Two unequal spans rub against the hand. The pull reaches full tension just before the release at 2.65 s.',
    events: [...Array.from({ length: 150 }, (_, i) => hold(0.08 + i / 60, 0.37, i / 149)), release(1, 0.37, 2.65)],
  },
  {
    group: 'Contact',
    title: 'Cut near the pin',
    note: 48,
    seconds: 3.5,
    hint: 'At 0.85 s the cut leaves 12% on one side and 88% on the other. Listen for two different falls.',
    events: [release(0.86), { type: 'cut', u: 0.12, time: 0.85 }],
  },
  {
    group: 'Contact',
    title: 'Passing shot',
    note: 45,
    seconds: 5.5,
    hint: 'A light brush at 0.68 s should leave the first release ringing.',
    events: [release(0.85), { type: 'pluck', time: 0.68, u: 0.69, amp: 0.3 }],
  },
  {
    group: 'Contact',
    title: 'Catch and throw',
    note: 48,
    seconds: 6,
    hint: 'A heavy catch at 0.6 s loads the short side. Listen for the change before the throw at 1.3 s.',
    events: [
      hold(0.08, 0.38, 0.45),
      { type: 'catch', time: 0.6, u: 0.23, count: 1, heavy: true },
      { ...release(0.45, 0.38, 1.3), count: 1 },
    ],
  },
  {
    group: 'Bridge',
    title: 'Second wire',
    note: 38,
    neighbor: 50,
    seconds: 6,
    hint: 'Only the left wire is hit. At 0.85 s a hand stops most of it. Listen on the right for the other wire.',
    events: [hit(0.27), hold(0.85, 0.39, 0)],
  },
);

// Continuous control at the game's cadence. Pause, reverse and travel along the string.
function gesture(title, note, hint, keys, releaseAtEnd = true) {
  const events = [];
  for (let j = 1; j < keys.length; j++) {
    const [a, u, draw] = keys[j - 1];
    const [b, end, power] = keys[j];
    for (let i = a; i < b; i++) {
      const t = (i - a) / (b - a);
      const blend = t * t * (3 - 2 * t);
      events.push(hold(0.08 + i / 60, u + blend * (end - u), draw + blend * (power - draw)));
    }
  }
  const [tick, u, power] = keys.at(-1);
  const time = 0.08 + tick / 60;
  events.push(releaseAtEnd ? release(power, u, time) : hold(time, u, power));
  trials.push({ group: 'Friction', title, note, seconds: Math.ceil(time) + (releaseAtEnd ? 4 : 1), hint, events });
}
gesture(
  'Creep and hold',
  41,
  'Draw to full tension, pause for one second, then ease back. No release masks the sound of the grip.',
  [
    [0, 0.37, 0],
    [105, 0.37, 1],
    [165, 0.37, 1],
    [252, 0.37, 0],
  ],
  false,
);
gesture(
  'Copper slide',
  38,
  'Move the grip across the winding and back. Listen for the two spans changing pitch in opposite directions.',
  [
    [0, 0.29, 0],
    [42, 0.29, 0.48],
    [110, 0.66, 0.48],
    [166, 0.36, 0.7],
  ],
);
gesture('Quick pull', 50, 'A fast pull on plain steel. The hand stops before the wire springs free.', [
  [0, 0.44, 0],
  [23, 0.44, 0.91],
  [35, 0.44, 0.91],
]);
