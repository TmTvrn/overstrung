/** Teaches by situation: each thing is said when it would help, until you have done it once, and then never again. */
import { TEXT, fillIn } from '../text.js';
import { ABROAD } from '../instruments/index.js';
import { places } from './places.js';

const near = (a, b, r) => {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return dx * dx + dz * dz < r * r;
};
const flying = s => !s.held && !s.mine;
const boss = F => {
  for (let i = 0; i < F.enemies.length; i++) if (F.enemies[i].kind === 'metronome') return F.enemies[i];
  return null;
};
const inHand = F => {
  for (let i = 0; i < F.strings.length; i++) if (F.strings[i].id === F.player.string) return F.strings[i];
  return null;
};
const holding = F => F.player.mode === 'hold';
const danger = F => {
  for (let i = 0; i < F.shots.length; i++) if (flying(F.shots[i]) && near(F.shots[i], F.player, 5)) return true;
  return false;
};

const sees = kind => F => {
  for (let i = 0; i < F.enemies.length; i++) if (F.enemies[i].kind === kind) return true;
  return false;
};
const heldIn = F => {
  for (let i = 0; i < F.cells.length; i++) if (F.cells[i].held) return true;
  return false;
};
/** Lead has been wasted on it, or it has been about for a while. */
const stubborn = F => {
  for (let i = 0; i < F.enemies.length; i++) {
    const f = F.enemies[i];
    if (f.kind === 'cushion' && (f.stuck > 0 || F.t - f.born > 6)) return true;
  }
  return false;
};
const closes = e => e.type === 'chord' && e.cause === 'close';
const champion = kind => F => F.enemies.some(f => f.champion && f.kind === kind);
const defeated = kind => e => e.type === 'die' && e.champion && e.kind === kind;
const breaks = kind => e => e.type === 'die' && e.kind === kind;

/** What a hand has to learn before anything else is worth saying, one after another. Through the first two encounters nothing else is said
    until all of it has been. */
const BASICS = [
  {
    name: 'move',
    state: true,
    due: F => F.t > 1,
    done: F => F.player.vx ** 2 + F.player.vz ** 2 > 9,
  },
  {
    name: 'hold',
    after: 'move',
    due: F => F.enemies.length > 0 && F.player.mode === 'free',
    done: holding,
    state: true,
  },
  { name: 'out', after: 'hold', soon: true, due: heldIn, done: closes },
  { name: 'trap', after: 'move', soon: true, due: F => F.offered > 0.5 && !holding(F), done: closes },
  { name: 'catch', after: 'hold', due: danger, done: e => e.type === 'catch' },
  {
    name: 'loose',
    soon: true,
    due: F => holding(F) && inHand(F)?.loads > 0,
    done: e => e.type === 'loose' && e.count > 0,
  },
  { name: 'dash', after: 'loose', due: F => F.player.safe > 0 || F.wave > 1, done: e => e.type === 'dash' },
  { name: 'parry', after: 'dash', due: F => F.wave > 1 && danger(F), done: e => e.type === 'twang' && e.parry },
];
const FIRST = 2; // encounters
/** In order of need: the first that is due is the one that is said. `after`: what has to have been learnt before, or said in vain.
    `always`: said as often as it is needed, because there is no other way past.
    `soon`: the moment for it passes, so it doesn't wait its turn. It takes the place of one that can. */
const LESSONS = [
  ...ABROAD.flatMap(one => one.lessons),
  { name: 'key', always: true, due: sees('key'), done: breaks('key') },
  {
    name: 'ring',
    after: 'dash',
    soon: true,
    due: F => F.cells.some(c => c.tuned && c.sprung && !c.due && c.enemies.length),
    done: e => e.type === 'chord' && e.cause === 'dash' && !e.place,
  },
  ...places.lessons,
  { name: 'claim', floor: true, always: true, due: F => !F.secured, done: e => e.type === 'claimed' },
  {
    name: 'bunch',
    floor: true,
    after: 'claim',
    due: F => F.round > 1 && !F.secured && F.enemies.length > 1,
    done: e => e.type === 'claimed' && e.round > 1 && e.bunched > 1,
  },
  { name: 'captain', due: champion('thimble'), done: defeated('thimble') },
  { name: 'conductor', due: champion('fork'), done: defeated('fork') },
  { name: 'bell', due: sees('bell'), done: breaks('bell') },
  // What she wants with them matters more than how to beat her, so it is said first.
  { name: 'starve', soon: true, due: F => sees('mother')(F) && sees('bunny')(F), done: breaks('mother') },
  { name: 'mother', due: sees('mother'), done: e => e.type === 'vault' },
  {
    name: 'moth',
    soon: true,
    due: F => F.enemies.some(f => f.kind === 'moth' && f.mode === 'chew'),
    done: breaks('moth'),
  },
  { name: 'crash', due: sees('cymbal'), done: breaks('cymbal') },
  { name: 'pins', always: true, due: stubborn, done: breaks('cushion') },
  ...BASICS,
  { name: 'haul', soon: true, due: F => boss(F)?.mode === 'jammed', done: e => e.type === 'open' },
  { name: 'open', soon: true, due: F => boss(F)?.mode === 'open', done: e => e.type === 'phase' },
  {
    name: 'bunny',
    due: sees('bunny'),
    done: (e, F) => closes(e) && F.enemies.some(f => f.kind === 'bunny' && e.enemies.includes(f.id)),
  },
  { name: 'gear', due: sees('bobbin'), done: e => e.type === 'ricochet' },
  { name: 'bolt', due: sees('fork'), done: e => e.type === 'discharge' },
  { name: 'part', soon: true, due: F => F.road?.parts.length > 0, done: e => e.type === 'fitted' },
  { name: 'charm', soon: true, due: F => F.charms?.length > 0, done: e => e.type === 'charmPlayed' },
  { name: 'charged', after: 'loose', due: F => F.overdrive && !holding(F), done: e => e.type === 'overdrive' },
  { name: 'flat', soon: true, always: true, due: F => !!boss(F)?.flat, done: e => e.type === 'won' },
  { name: 'wardrobe', soon: true, due: F => boss(F)?.phase === 4, done: e => e.type === 'slam' && e.oops },
  { name: 'jam', due: F => boss(F)?.mode === 'sweep', done: e => e.type === 'jam' },
];
const READ = 1.6; // seconds a hint stays, at least, once it is up
const GLANCE = 0.4; // and the least it stays before one that can't wait takes its place
const TIRED = 12; // and at most: then it lets you be
const REST = 5; // seconds between one hint and the next
const TELLS = 2; // times it will say a thing you don't do,
const AGAIN = 45; // and seconds between them

export class Hints {
  /** line: where to write. names(): the words for the device in hand. */
  constructor(line, records, names) {
    Object.assign(this, { line, records, names });
    this.on = true;
    this.fresh();
  }
  fresh() {
    this.now = null;
    this.up = 0;
    this.quiet = 0;
    this.told = {};
    this.said = {}; // when each was last up, by a clock of our own
    this.clock = 0;
    this.line.want = 0;
  }
  configure({ hints }) {
    if (hints && this.on === false) this.records.forget(); // asked for again, so begin again
    this.on = hints;
    if (!hints) this.drop();
  }
  /** Somebody changed from keys to a gamepad with a hint on the screen. */
  reword() {
    if (this.now) this.line.write(fillIn(TEXT.hints[this.now.name], this.names()));
  }
  drop() {
    if (this.now) this.said[this.now.name] = this.clock;
    this.now = null;
    this.line.want = 0;
  }
  /** `clear`: nothing else is written there. */
  update(F, dt, clear) {
    if (F.review) return;
    // A fence locks in place. Save catches and trap lessons for combat.
    const floor = !!F.territory;
    if (this.now && !!this.now.floor !== floor) this.drop();
    for (let i = 0; i < LESSONS.length; i++) {
      const lesson = LESSONS[i];
      if (!!lesson.floor !== floor) continue;
      if (this.records.taught(lesson.name)) continue;
      let done = lesson.state && lesson.done(F);
      if (!lesson.state)
        for (const e of F.heard)
          if (lesson.done(e, F)) {
            done = true;
            break;
          }
      if (!done) continue;
      this.records.teach(lesson.name);
      if (this.now === lesson) this.learnt = true;
    }
    if (!this.on) return;
    this.quiet -= dt;
    this.clock += dt;
    if (this.now) {
      this.up += dt;
      const stale = this.up > READ && !this.now.due(F);
      if (!clear || stale || this.up > TIRED || (this.learnt && this.up > READ * 0.5)) {
        this.quiet = this.learnt ? 0.6 : REST;
        this.drop();
      } else if (
        this.up > (BASICS.includes(this.now) ? READ : GLANCE) &&
        this.pick(F, floor, true, this.now.soon ? LESSONS.indexOf(this.now) : LESSONS.length)
      ) {
        if (this.up < READ) this.told[this.now.name]--; // nobody has had time to read it
        this.drop();
      }
      return;
    }
    if (!clear || this.line.shown) return;
    const all = LESSONS.length;
    const lesson = this.pick(F, floor, true, all) || (this.quiet <= 0 && this.pick(F, floor, false, all));
    if (!lesson) return;
    this.told[lesson.name] = (this.told[lesson.name] || 0) + 1;
    this.now = lesson;
    this.learnt = false;
    this.up = 0;
    this.line.write(fillIn(TEXT.hints[lesson.name], this.names()));
    this.line.want = 1;
  }
  /** It has been learnt, or it has been said as often as is any use. */
  settled(name) {
    return this.records.taught(name) || (this.told[name] || 0) >= TELLS;
  }
  /** The first thing worth saying, of the first `most`. `soon`: only what can't wait. */
  pick(F, floor, soon, most) {
    const beginner = F.wave <= FIRST && !this.settled('loose');
    for (let i = 0; i < most; i++) {
      const lesson = LESSONS[i];
      const { name, after, always } = lesson;
      if (!!lesson.floor !== floor || (soon && !lesson.soon) || this.records.taught(name)) continue;
      if (!always && this.settled(name)) continue;
      if (!always && this.told[name] && this.clock - this.said[name] < AGAIN) continue;
      if (after && !this.settled(after)) continue;
      if (beginner && !always && !BASICS.includes(lesson)) continue;
      if (lesson.due(F)) return lesson;
    }
    return null;
  }
}
