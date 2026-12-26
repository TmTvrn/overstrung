// Who meets whom on the road. On the tour every instrument keeps to its own; here they have all been put in one van. An encounter is written
// round a double act, two who make something of each other that neither could alone, and the purse fills the floor up behind them.

/** What each costs, and the first stop (from 0) it is met at. Who isn't here keeps to the tour: they are somebody's boss, or somebody's shell. */
export const COST = {
  thimble: { cost: 1, from: 0, most: 3 },
  marble: { cost: 2, from: 0 },
  bobbin: { cost: 2, from: 0 },
  gecko: { cost: 2, from: 0 },
  top: { cost: 2, from: 0 },
  bunny: { cost: 2, from: 1, most: 1 }, // she is four of them already
  hermit: { cost: 2, from: 1 },
  valve: { cost: 2, from: 1, most: 3 },
  cushion: { cost: 2, from: 1, most: 1 }, // nothing but a trap will do, so one at a time
  fork: { cost: 2, from: 2 },
  moth: { cost: 2, from: 1 },
  coconut: { cost: 3, from: 1, most: 1 },
  snowman: { cost: 2, from: 1 },
  mitten: { cost: 2, from: 2 }, // a pair of them, sooner or later
  icicle: { cost: 2, from: 2 },
  nutcracker: { cost: 3, from: 3 },
  fan: { cost: 3, from: 2 },
  jelly: { cost: 3, from: 2 },
  lantern: { cost: 3, from: 3 },
  jack: { cost: 3, from: 3 },
  fuzz: { cost: 3, from: 3 },
  cymbal: { cost: 3, from: 4, most: 1 },
  scissors: { cost: 4, from: 5, most: 1 },
};
const PAIR = 2; // most of one kind, if it doesn't say

/** The double acts, and what each makes of the other. */
export const ACTS = [
  ['Skittles', 'top', 'coconut'], // the nut knocks the top about, and every knock winds it up
  ['Afternoon Tea', 'thimble', 'coconut'],
  ['Table Manners', 'thimble', 'top'],
  ['Loose Thread', 'gecko', 'bobbin'], // gears you send back are licked out of the air
  ['Beach Combing', 'hermit', 'thimble'],
  ['Under Which One', 'hermit', 'marble'], // one rolls out of its shell and one rolls anyway
  ['Up in Lint', 'valve', 'bunny'], // a valve going off makes more of her
  ['Pin Money', 'cushion', 'thimble'],
  ['Hot Laps', 'valve', 'top'],
  ['Lepidoptery', 'moth', 'cushion'], // pins on the floor, and somebody eating the wire you meant for them
  ['Leftovers', 'moth', 'gecko'], // one eats your wires and the other runs on them
  ['Bowling Night', 'marble', 'coconut'],
  ['Spinning Class', 'top', 'bobbin'],
  ['Fan the Flames', 'fan', 'valve'], // his wind sends back what you throw to cool them
  ['Tailwind', 'fan', 'thimble'], // lead with a gale behind it
  ['Place Settings', 'fork', 'thimble'],
  ['Static', 'jelly', 'fork'], // a live wire, and bolts to go with it
  ['Night Swimming', 'jelly', 'hermit'],
  ['Lizard on the Line', 'jack', 'gecko'], // his cable is as good a road as any
  ['Mains Supply', 'jack', 'jelly'], // his wire bites, and then so do yours
  ['Draughts', 'lantern', 'fan'],
  ['Naked Flames', 'lantern', 'valve'],
  ['Under the Rug', 'fuzz', 'bunny'],
  ['Carpet Burn', 'fuzz', 'gecko'], // she sets the wires rattling, and shakes him off them
  ['Feedback', 'fuzz', 'jack'],
  ['Pins and Needles', 'cushion', 'jack'], // his cable makes the lane she has to be shut in
  ['Rhythm Section', 'cymbal', 'fork'],
  ['Shell Shock', 'cymbal', 'hermit'],
  ['Cut the Cord', 'scissors', 'jack'],
  ['Paper Cuts', 'scissors', 'fan'],
  ['Snowball Fight', 'snowman', 'thimble'],
  ['Slippery Slope', 'icicle', 'top'], // it was never easy to stop one
  ['On the Rocks', 'icicle', 'marble'],
  ['Hand Warmers', 'mitten', 'valve'], // what one throws hot the other throws back
  ['Butterfingers', 'mitten', 'icicle'], // everybody slides, and one of them has hold of the other's shot
  ['Mind Your Step', 'nutcracker', 'icicle'],
  ['In a Nutshell', 'nutcracker', 'coconut'],
  ['Bite Marks', 'nutcracker', 'gecko'], // one cracks the wire that the other is running along
  ['Meltdown', 'snowman', 'valve'],
  ['Cold Hands', 'snowman', 'mitten'],
  ['Running with Scissors', 'scissors', 'top'],
];

/** Who may not share a floor, and why. */
const APART = [
  ['moth', 'lantern'], // both out of reach, and nobody left to hit
  ['moth', 'scissors'], // no wire would last long enough to be any use
  ['moth', 'jelly'], // the same, and the ones that did would bite
  ['cymbal', 'scissors'], // shelter from one is supper for the other
  ['cushion', 'scissors'], // she needs a trap, he opens it
  ['cushion', 'bunny'],
  ['lantern', 'cymbal'],
  ['nutcracker', 'moth'], // between them nothing you put up would see the minute out
  ['nutcracker', 'scissors'],
  ['nutcracker', 'cushion'], // she needs a trap, and he eats those
  ['fuzz', 'jelly'], // every wire you own would be somebody else's
];
const quarrel = (a, b) => APART.some(([x, y]) => (a === x && b === y) || (a === y && b === x));
export const getsOn = (group, kind) => !group.some(k => quarrel(k, kind));

const mostOf = kind => COST[kind].most || PAIR;
const count = (group, kind) => group.reduce((n, k) => n + (k === kind ? 1 : 0), 0);
const priceOf = group => group.reduce((n, k) => n + COST[k].cost, 0);

/** One encounter for stop `n`: { name, groups }. `purse`: for each group. `used`: acts that have been on already this lap. */
export function writeEncounter(chance, { n, purse, groups, crowd, used }) {
  const open = ACTS.filter(
    ([, a, b]) => COST[a].from <= n && COST[b].from <= n && COST[a].cost + COST[b].cost <= purse + 1,
  );
  const fresh = open.filter(([name]) => !used.has(name));
  // the newest of what is open is likelier, or the road would be thimbles all the way
  const late = fresh.filter(([, a, b]) => Math.max(COST[a].from, COST[b].from) >= n - 2);
  const bill = late.length ? late : fresh.length ? fresh : open;
  const [name, a, b] = bill[Math.floor(chance(0, bill.length))];
  used.add(name);
  const list = [];
  for (let i = 0; i < groups; i++) {
    const last = i === groups - 1;
    // First one of them with company, so that you see what it is; together to finish.
    list.push(fill(chance, last ? [a, b] : [i % 2 ? b : a], purse * (last ? 1 : 0.8), n, crowd));
  }
  return { name, groups: list };
}
function fill(chance, group, purse, n, crowd) {
  let left = purse - priceOf(group);
  while (group.length < crowd) {
    const able = Object.keys(COST).filter(
      k => COST[k].cost <= left && COST[k].from <= n && count(group, k) < mostOf(k) && getsOn(group, k),
    );
    if (!able.length) break;
    const kind = able[Math.floor(chance(0, able.length))];
    group.push(kind);
    left -= COST[kind].cost;
  }
  return group;
}

/** What waits at the third stop, and at the sixth. `only`: it can't do without its own floor. */
export const HEADLINERS = [
  [
    { name: 'Silver Captain', groups: [['captain', 'thimble']] },
    { name: 'The Conductor', groups: [['conductor', 'marble']] },
    { name: 'Full of Air', groups: [['puffer']] },
    { name: 'Seven Falls, Eight Rises', groups: [['daruma']] },
    { name: 'The Drum Major', groups: [['major', 'thimble']] },
    { name: 'Big Snow', groups: [['bigsnow', 'thimble']] },
    { name: 'Shake Well', groups: [['globe']] },
    { name: 'Snake Eyes', groups: [['dice', 'dice']] },
  ],
  [
    { name: 'Dust Mother', groups: [['mother']] },
    { name: 'Bell & Blades', groups: [['shears', 'bell']] },
    { name: 'Rain, Heavy at Times', groups: [['kasa', 'thimble']] },
    { name: 'Waa and Wow', groups: [['wah', 'valve', 'thimble']] },
    { name: 'Figure of Eight', groups: [['skates', 'thimble']] },
    { name: 'Duet', groups: [['captain', 'conductor']] },
    { name: 'All Hands', groups: [['octopus']], only: 'pegs' }, // she lives over the edge, beside a peg
  ],
];
