/** The house lights, worked by somebody who enjoys it. Down, and a pool of light, for whoever has an entrance coming (shared/entrance.js says
    who and when); and at the end of a night the dark is held a moment over what is left of the boss, and then the room lets go: the lamps,
    your own strings one after another, whatever falls out of the flies, and light in every colour the place has. The rules know nothing of it. */
import * as THREE from 'three';
import { Entrance } from '../shared/entrance.js';
import { isBoss } from '../shared/tour.js';
import { damp } from '../shared/math.js';

const of = (...names) => names.map(c => new THREE.Color(c));
/** By instrument: what the lights are gelled with at the party. */
const GELS = [
  of('#ffb25e', '#ff6a3a', '#ffe0a0'),
  of('#ffb04a', '#ff6f91', '#5fd0ff'),
  of('#ff8a4a', '#ff86a8', '#8f9cff'),
  of('#ff7a2a', '#ff4fae', '#38d6c4', '#a45cff'),
  of('#5fffb4', '#5fa8ff', '#b48cff', '#ffd68a'), // the sky's own, and a lamp left on
];
// seconds after the last blow
const HOLD = 1.45; // nobody breathes. The Tuner stops and stares for as long (characters/player-moods.js)
const RINGS = 0.5; // your strings begin to ring by themselves,
const APART = 0.17; // one after another
const WORD = 3.4; // when it is written on the floor what you have done (ui)
const PARTY = 11;
const WIDE = 4; // units across the pool, from the middle
const BEAT = 0.42;

const pluck = { type: 'pluck', string: 0, x: 0, z: 0, amp: 0.9 };

export class Show {
  constructor(stage) {
    this.stage = stage;
    this.entrance = new Entrance();
    this.light = { x: 0, z: 0, dark: 0, on: 0, wide: WIDE }; // what the picture is lit by, whoever asked for it
    this.reset();
  }
  reset() {
    this.entrance.reset();
    this.won = -1;
    this.x = this.z = 0; // where the boss went down
    this.rung = this.beats = 0;
    Object.assign(this.light, { x: 0, z: 0, dark: 0, on: 0, wide: WIDE });
  }
  on(e) {
    if (e.type === 'die' && isBoss(e.kind)) {
      this.x = e.x;
      this.z = e.z;
    } else if (e.type === 'bows') {
      // The company's bow, each line of them, and yours.
      this.stage.house.cheer(e.last ? 1.5 : 1, this.light.x, this.light.z);
      if (e.last) this.stage.effects.confetti.fall(0);
    } else if (e.type === 'won') this.won = this.rung = this.beats = 0;
  }
  pose(W, dt) {
    const { entrance, light } = this;
    if (entrance.step(W, W.heard || W.events, dt)) this.greet(W);
    if (this.won < 0) {
      light.x = entrance.x;
      light.z = entrance.z;
      light.dark = entrance.dark;
      light.on = entrance.on;
    } else this.end(W, dt);
    // Whoever is on by themselves for an audience says where the light is wanted (game/theatre.js).
    if (W.lime) Object.assign(light, W.lime);
    this.stage.backdrop.uniforms.wide.value = light.wide;
    this.stage.backdrop.uniforms.star.value.set(light.x, light.z, light.on, light.dark);
  }
  /** Its cue. What it does with it is its own affair. */
  greet(W) {
    const { stage, entrance } = this;
    for (let i = 0; i < W.enemies.length; i++)
      if (W.enemies[i].kind === entrance.kind) stage.characters.find(W.enemies[i].id)?.greet();
    stage.house.cheer(0.8, entrance.x, entrance.z, 0.1);
    stage.camera.breath.v += 0.8;
  }
  end(W, dt) {
    const { stage, light } = this,
      was = this.won,
      now = (this.won += dt);
    light.x = this.x;
    light.z = this.z;
    light.on = 1;
    light.dark = damp(light.dark, now < HOLD ? 1 : 0, now < HOLD ? 6 : 5, dt);
    this.ring(W, now);
    if (was <= HOLD && now > HOLD) {
      stage.house.cheer(1.5, W.player.x, W.player.z);
      stage.camera.breath.v += 1.2;
      stage.effects.confetti.fall(W.instrument);
    }
    if (was <= WORD && now > WORD) stage.house.cheer(1.3, 0, 0);
    if (now > HOLD && now < PARTY) this.party(W, now);
  }
  /** Nobody is touching them. */
  ring(W, now) {
    let n = 0;
    for (let i = 0; i < W.strings.length; i++) {
      const s = W.strings[i];
      if (s.mode !== 'set') continue;
      if (n++ < this.rung || now < RINGS + this.rung * APART) continue;
      this.rung++;
      pluck.string = s.id;
      pluck.x = (s.a[0] + s.b[0]) / 2;
      pluck.z = (s.a[1] + s.b[1]) / 2;
      this.stage.strings.on(pluck, W);
      this.stage.effects.shed(s, 16, 1.2);
    }
  }
  /** Coloured light, swinging from one side of the house to the other. */
  party(W, now) {
    const beat = Math.floor((now - HOLD) / BEAT);
    if (beat < this.beats) return;
    this.beats = beat + 1;
    const gels = GELS[W.instrument] || GELS[0],
      side = beat % 2 ? 1 : -1,
      a = beat * 0.9;
    this.stage.lights.flash(side * (6 + 4 * Math.cos(a)), 3.2, 4 * Math.sin(a * 1.3), 7, 1.1, gels[beat % gels.length]);
    if (beat % 8 === 5) this.stage.house.cheer(0.7, side * 8, 0);
  }
}
