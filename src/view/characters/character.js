/** What all the characters share: a rig, springs, a flash when struck, and a fall from above to come in on. */
import { SIZE } from '../../shared/arena.js';
import { clamp } from '../../shared/math.js';
import { Spring } from '../../shared/motion.js';
import { Trail } from './trail.js';

const DROP = 0.8, // seconds a creature is in the air on its way in, as the rules have it
  FROM = 16, // units up
  FLASH = 5; // a blow's light is gone in a fifth of a second

const START = 0.24; // seconds of a start

const HELLO = { type: 'hello' };

/** How much longer than usual every warning lasts, by difficulty. Poses that wind up to a moment are set by it. */
export const warningScale = W => W.rules?.tell ?? 1;

export class Character {
  constructor(who, rig, dice) {
    this.who = who;
    this.rig = rig;
    this.root = rig.root;
    this.model = rig.model;
    this.part = rig.part;
    this.dials = rig.dials;
    this.dice = dice;
    this.size = SIZE[who];
    this.springs = [];
    this.trail = new Trail();
    this.land = this.spring(260, 13);
    this.strain = this.spring(90, 12); // against a string that won't let it by
    this.hitX = this.spring(210, 13); // a blow, in the character's own right and forward
    this.hitZ = this.spring(210, 13);
  }
  spring(stiff, drag) {
    const s = new Spring(stiff, drag);
    this.springs.push(s);
    return s;
  }
  /** A new life in an old body. Characters add their own beginnings. */
  begin(x, z, face) {
    this.rig.mend();
    this.root.scale.setScalar(this.size);
    for (const s of this.springs) s.rest();
    this.trail.begin(x, z);
    this.x = x;
    this.z = z;
    this.face = face;
    this.age = this.flash = this.caught = 0;
    this.up = this.bx = this.bz = this.sunk = this.pressed = 0;
    this.shadowX = this.shadowZ = this.shadow = 0;
    this.high = this.posed = false;
    this.startled = 9; // seconds since a trap shut on it: less than nothing while it waits its turn
    this.pulledWide = this.pulledTall = 1; // how that has pulled it about
    this.worry = 0; // 0..1, somebody has marked out a trap round it
    this.hail = 99; // seconds since it was last given a cue
  }
  /** Follow where the rules say it is, and note how far that was. */
  follow(f, dt) {
    this.trail.follow(f, dt);
    this.x = f.x;
    this.z = f.z;
    this.face = f.face;
    this.age += dt;
    this.hail += dt;
    this.flash = Math.max(0, this.flash - dt * FLASH);
    this.dials.flash.value = this.flash * this.flash;
    this.root.position.set(f.x, 0, f.z);
    this.root.rotation.set(0, Math.PI / 2 - f.face, 0);
    this.strain.to = f.leans ? 1 : 0;
    this.fall(f);
  }
  /** Every spring at once, when all of them know where they are wanted. Passing numbers about one spring at a time
      would leave a boxed number on the heap for each. */
  stepSprings(dt) {
    for (let i = 0; i < this.springs.length; i++) this.springs[i].step(dt);
    this.bx = this.hitX.x;
    this.bz = this.hitZ.x;
    this.pressed = this.strain.x;
    this.sunk = this.land.x;
  }
  /** Down it comes, faster and faster, and the floor stops it. */
  fall(f) {
    const down = f.enter > 0 ? clamp(1 - f.enter / DROP) : 1;
    if (down === 1 && this.high) this.landed();
    this.high = down < 1;
    this.up = this.high ? FROM * (1 - down * down) : 0;
  }
  landed() {
    this.land.v -= 9;
  }
  /** Struck from `dir`. It shows at once: half the push is there in the first picture, and the rest follows through. */
  struck(dir, dmg) {
    const a = dir - this.face,
      hard = Math.min(1.6, 0.8 + dmg * 0.2);
    this.push(this.hitX, -Math.sin(a) * hard);
    this.push(this.hitZ, Math.cos(a) * hard);
    this.flash = 0.85;
  }
  /** How many gears that costs it. Most have none to lose. */
  lose() {
    return 0;
  }
  push(spring, k) {
    spring.x += k * 0.16;
    spring.v += k * 4.5;
  }
  shade(effects, x, z, r) {
    effects.shade((this.shadowX = x), (this.shadowZ = z), (this.shadow = r));
  }
  /** Time has stopped: draw exactly what was drawn before. */
  hold(effects) {
    effects.shade(this.shadowX, this.shadowZ, this.shadow);
  }
  /** Puffs raised without a break, so many a second whatever the frame rate. */
  dust(effects, key, dt, rate, x, z, y, power = 1, size = 0.4, glow = 0.07) {
    effects.wisp(key, dt, rate, x, z, power, y, size, glow);
  }
  /** The light is on it and everybody is looking. What it does about that is in its own on('hello') and its own pose. */
  greet() {
    this.hail = 0;
    this.on(HELLO);
  }
  /** Up from 0 to 1 and down again, over `long` seconds, `after` seconds from its cue. */
  flourish(long, after = 0) {
    const u = (this.hail - after) / long;
    return u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0;
  }
  on() {}
  /** What anybody does about a trap, over and above whatever they were doing: a start as it shuts, straight up and stiff; and while one is
      only marked out round them, they make themselves small. `dt` is the room's own time, since this is what happens while the rest is still. */
  dread(W, id, dt) {
    this.startled += dt;
    const u = this.startled / START,
      hop = u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0,
      small = this.worry * (1 - hop);
    if (!hop && small < 0.01) return;
    const { position: at, scale } = this.root;
    at.y += hop * 0.62;
    at.x += Math.sin(W.t * 58 + id) * 0.03 * small;
    this.pulledWide = 1 - hop * 0.1 + small * 0.05;
    this.pulledTall = 1 + hop * 0.2 - small * 0.12;
    scale.set(scale.x * this.pulledWide, scale.y * this.pulledTall, scale.z * this.pulledWide);
  }
  /** And out of it again, before the next pose: not everybody sets their own size every time. */
  calm() {
    const { scale } = this.root;
    scale.set(scale.x / this.pulledWide, scale.y / this.pulledTall, scale.z / this.pulledWide);
    this.pulledWide = this.pulledTall = 1;
  }
}
