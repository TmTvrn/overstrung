/** The big ones do not just turn up. From the moment one is announced until it has been looked at, the house lights are down and there is a
    pool of light where it is going to stand. All of that fits into the time the rules take anyway: the breath after a name, the fall, and
    the second before anybody new may strike. Picture, sound and lettering each keep one of these, and it only ever reads the world.
      dark   0..1   how far down the house is
      on     0..1   how much of a pool there is in the dark, at x, z
      kind   who it is, from the announcement; '' when it is nobody in particular */
import { damp } from './math.js';

/** Who gets one, and how long after they appear they have stopped arriving, seconds. The Metronome walks, and does not wait to be looked at. */
const WALK = 1.15;
export const STARS = {
  mother: 0,
  metronome: WALK,
  puffer: 0,
  octopus: 0,
  conch: 0,
  daruma: 0,
  kasa: 0,
  lion: 0,
  dice: 0,
  wah: 0,
  amp: 0,
  globe: 0,
  skates: 0,
  cuckoo: 0,
};
// seconds
const LOOK = 1.15; // with the lights down, once it has landed
const LATE = 3.4; // nobody came: up with the lights
const DOWN = 7; // how fast the lights go, a second
const UP = 3.6;
const HURRY = 9; // and when somebody would rather get on

/** The one a wave is about, or ''. An encore's boss counts. */
export function starOf(groups) {
  const first = groups?.[0]?.[0];
  const kind = first?.kind || first;
  return Object.hasOwn(STARS, kind || '') ? kind : '';
}

export class Entrance {
  constructor() {
    this.reset();
  }
  reset() {
    this.kind = '';
    this.t = 0;
    this.dark = this.on = this.x = this.z = 0;
    this.here = 0; // seconds since it landed
    this.id = 0;
    this.over = true;
    this.hurried = false;
  }
  /** One picture or one tick. `heard`: what has happened since the last. True just once, as it lands: that is its cue. */
  step(W, heard, dt) {
    for (let i = 0; i < heard.length; i++) this.hear(heard[i], W);
    if (this.over && this.dark < 0.002) {
      this.dark = this.on = 0;
      return false;
    }
    this.t += dt;
    const cue = !this.over && this.find(W);
    if (this.here) this.here += dt;
    if (this.here > LOOK || (!this.id && this.t > LATE)) this.over = true;
    this.dark = damp(this.dark, this.over ? 0 : 1, this.hurried ? HURRY : this.over ? UP : DOWN, dt);
    this.on = damp(this.on, this.id ? 1 : 0, 9, dt);
    return cue;
  }
  hear(e, W) {
    if (e.type === 'wave') {
      this.reset();
      this.kind = W.mode === 'play' ? starOf(W.script?.groups) : '';
      this.over = !this.kind;
    } else if (this.id && (e.type === 'fire' || e.type === 'dash' || e.type === 'hurt'))
      this.over = this.hurried = true;
    else if (e.type === 'won' || e.type === 'lost') this.over = this.hurried = true;
  }
  /** Where they are. Two of a kind share the light. */
  find(W) {
    let n = 0,
      x = 0,
      z = 0,
      first = null;
    for (let i = 0; i < W.enemies.length; i++) {
      const f = W.enemies[i];
      if (f.kind !== this.kind) continue;
      first ||= f;
      x += f.x;
      z += f.z;
      n++;
    }
    if (!n) return false;
    this.id = first.id;
    this.x = x / n;
    this.z = z / n;
    if (this.here || first.enter > 0 || first.modeT < STARS[this.kind]) return false;
    this.here = 1e-3;
    return true;
  }
}
