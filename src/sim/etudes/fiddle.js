// The fiddle's eight: cold. Most of them ask for what you would sooner get away from: a point over your head, a wire between somebody's teeth, a
// glass coming down. Whoever stands still for it at the right moment has the whole of it.
const PLENTY = 99; // it is only here to be made a fool of

/** It doesn't melt while you are thinking. */
function keepCold(W) {
  for (const q of W.shots) if (q.ammo === 'ice' && q.lies) q.age = Math.min(q.age, 1);
  // Nor do they: there may be two wires to lay before the door is shut, and the second has to be got to.
  for (const f of W.enemies)
    if (f.icedAt === W.t) {
      f.iced += LINGERS;
      f.stun += LINGERS;
    }
}
const LINGERS = 2.2; // seconds more than anywhere else

export const fiddle = [
  {
    id: 'spiccato',
    floor: 'scroll',
    home: [-6, 2],
    cast: [
      { kind: 'icicle', x: -9, z: -3, wait: 0.6 },
      { kind: 'icicle', x: -3, z: 5, wait: 1.6 },
      { kind: 'icicle', x: -9.5, z: 4, wait: 2.6 },
      { kind: 'icicle', x: -3, z: -1, wait: 0.8, at: 4.6 },
      { kind: 'icicle', x: -9.5, z: 0, wait: 1.4, at: 5.4 },
      { kind: 'icicle', x: -4, z: 5, wait: 2, at: 6.2 },
    ],
    goal: ['snapped', 6],
    well: { most: { hurts: 0 } },
    best: { most: { wires: 2 } }, // the third to land on one is the end of it
  },
  {
    id: 'freddo',
    floor: 'case',
    home: [-6, 2],
    cast: [
      { kind: 'thimble', x: 0, z: -4.5, hp: PLENTY, dazed: 9 }, // one to learn it on, while the other does the shooting
      { kind: 'thimble', x: 1, z: 4.5, hp: PLENTY },
    ],
    lying: [
      { ammo: 'ice', x: -8, z: -2 },
      { ammo: 'ice', x: -5, z: -4 },
      { ammo: 'ice', x: -4, z: 5 },
      { ammo: 'ice', x: -9, z: 4 },
      { ammo: 'ice', x: -2, z: 0 },
    ],
    turn: keepCold,
    goal: ['iced', 2],
    well: { most: { hurts: 0 } },
    best: { most: { throws: 2, wires: 4 } },
  },
  {
    id: 'marcato',
    floor: 'bouts',
    home: [-7, 1],
    cast: [
      { kind: 'nutcracker', x: -1, z: -1, hp: PLENTY },
      { kind: 'nutcracker', x: 1.5, z: 1, hp: PLENTY },
    ],
    goal: ['rattled', 3],
    most: { bitten: 1 },
    well: { most: { hurts: 0 } },
    best: { most: { wires: 2 } },
  },
  {
    id: 'duetto',
    floor: 'case',
    home: [-4, 0],
    cast: [
      { kind: 'mitten', x: -8, z: 0, hp: PLENTY },
      { kind: 'mitten', x: 0, z: 0, hp: PLENTY },
    ],
    goal: ['clapped', 3],
    most: { throws: 0, wires: 6 },
    well: { most: { hurts: 0 } },
    best: { most: { wires: 3 } },
  },
  {
    id: 'sottovetro',
    floor: 'bouts',
    home: [-7, 1],
    cast: [{ kind: 'globe', x: 6, z: 0, hp: PLENTY, next: 'lift', wait: 0.6 }],
    // It has a cold, and won't be shaken.
    turn(W) {
      W.enemies[0].next = 'lift';
    },
    goal: ['tipped', 3],
    well: { most: { hurts: 0 } },
    best: { most: { wires: 0 } },
  },
  {
    id: 'capo',
    floor: 'case',
    home: [-6, 1],
    cast: [
      { kind: 'snowman', x: -1, z: -4, hp: PLENTY },
      { kind: 'snowman', x: -1, z: 4.5, hp: PLENTY },
    ],
    goal: ['bareheaded', 2],
    well: { most: { hurts: 0 } },
    best: { least: { headed: 1 } },
  },
  {
    id: 'arabesque',
    floor: 'scroll',
    home: [-7, 2],
    cast: [{ kind: 'skates', x: -3, z: 5, hp: PLENTY, wait: 0.5 }],
    goal: ['spilled', 3],
    well: { most: { hurts: 0 } },
    best: { most: { wires: 3 } },
  },
  {
    id: 'mezzanotte',
    floor: 'case',
    finale: true,
    home: [-6, 1],
    cast: [{ kind: 'cuckoo', x: -1.5, z: 0 }],
    set(W) {
      Object.assign(W.enemies[0], { phase: 4, nights: 1, last4: true, strokes: 12, stroke: 0, turn: 1 });
    },
    // It is midnight as soon as it is down.
    turn(W) {
      const [f] = W.enemies;
      if (f.enter > 0 || f.mode !== 'walk') return;
      f.mode = 'midnight';
      f.modeT = 0;
      f.arm = Math.PI;
      f.wait = 1.5;
      W.events.push({ type: 'cuckoomidnight', enemy: f.id, x: f.x, z: f.z });
    },
    goal: ['strokes', 12],
    well: { most: { hurts: 0 } },
    best: { most: { hurts: 0, dashes: 0 } },
  },
];
