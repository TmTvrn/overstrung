/** Everything on screen that isn't lettering. `pose` works out the picture from the game's state; `render` takes it.
    The parts each have their own file; this one only says who goes when. */
import * as THREE from 'three';
import { chance, damp } from './util.js';
import { Camera } from './camera.js';
import { CUES } from './cues.js';
import { Film, pack } from './film.js';
import { Lights } from './lights.js';
import { Mirror } from './mirror.js';
import { Plate } from './plate.js';
import { LEVELS, Pace, guess } from './quality.js';
import { Stats } from './stats.js';
import { warm } from './warm.js';
import { marks } from './marks.js';
import { Strings } from './strings.js';
import { Fx } from './fx.js';
import { Bodies } from './bodies.js';
import { Cast, EDGE } from './cast.js';
import { loadKit } from './kit.js';

const DICE = 11, // the view's own seed: the same fight always throws the same splinters
  SLOWED = 0.12, // how fast things still move while a blow freezes the rules
  MOST = 8.3e6, // pixels shown: true 4K
  MOST_LOW = 2.1e6,
  GLOSS = 2.2; // the lacquer, against a real one: a stage mirror, so you notice it without looking for it

export class Stage {
  /** `keep`: leave each picture readable after it is shown. Only the film tool needs it, and it costs a copy. */
  constructor(canvas, { keep = false } = {}) {
    const r = (this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: keep,
    }));
    pack(r);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false; // once a picture, not once a pass
    r.toneMapping = THREE.NoToneMapping;
    this.steady = keep; // filming: never adapt
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.film = new Film();
    this.mirror = new Mirror(this.film.halves);
    this.lights = new Lights(this.scene);
    this.plate = new Plate(this.scene, this.lights, this.mirror.texture);
    this.eye = new Camera(this.plate.view);
    this.camera = this.eye.lens;
    this.dice = chance(DICE);
    const rand = () => this.dice();
    this.bodies = new Bodies(this.scene);
    this.fx = new Fx(this.scene, rand);
    this.strings = new Strings(this.scene, rand);
    this.cast = new Cast(this.scene, this.bodies, rand);
    if (!this.fx.on)
      this.bodies.onHit = (p, v) => {
        if (v > 5 && this.fx.p.length < 300) this.fx.smoke(p.x, p.z, 1, 0.8, 0.08, 0.28, 0.06);
      };
    this.clocks = new Stats(r);
    this.pace = new Pace();
    this.settings = { quality: 'high', sharpness: 1, shake: 1, flashes: 1, stats: false };
    this.level = LEVELS.high;
    this.sour = 0;
    this.began = 0;
    this.still = false;
    this.page = { w: 1280, h: 720, dpr: 1, stale: true };
    this.spot = [0, 0];
    this.lost = false;
    // three puts its own house in order first; these run after.
    canvas.addEventListener('webglcontextlost', () => (this.lost = true));
    canvas.addEventListener('webglcontextrestored', () => this.recover());
  }

  // ── Getting ready ─────────────────────────────────────────────────────────
  async load(progress = () => {}) {
    const { info, photo, paint, env: room, set, cast } = await loadKit(progress);
    this.cast.models = cast;
    this.negatives = { photo, paint, room, info };
    this.plate.lay(set, info);
    this.lights.place(info);
    const { sun, blur } = this.strings,
      lamp = this.lights.lamp.position;
    blur.material.uniforms.lamp.value.copy(lamp);
    sun.lamp.value.copy(lamp);
    sun.sky.value.copy(this.lights.sky);
    EDGE.sky.value.copy(this.lights.sky);
    this.develop();
    this.cast.ready();
    this.apply();
  }
  develop() {
    const { negatives: n, renderer } = this;
    this.plate.expose(renderer, n);
    this.lights.room(renderer, n.room, n.info.env);
  }
  async warm() {
    this.refit();
    this.eye.pose(EMPTY, 0);
    await this.rehearse();
    this.reset();
  }
  rehearse() {
    const { renderer, scene, camera, cast, film, mirror } = this;
    return warm({ renderer, scene, camera, cast, film, mirror, set: this.plate.set, render: () => this.take() });
  }
  /** The graphics chip was taken away and given back: every shader is gone, and everything drawn into a texture. */
  async recover() {
    this.clocks.gpu.renew();
    this.plate.negative = this.scene.environment = null; // gone already; nothing to dispose of
    this.develop();
    await this.rehearse(); // still `lost` till then, so nobody draws the stage with everyone on it
    this.lost = false;
    this.render();
  }

  // ── What the player chose ─────────────────────────────────────────────────
  configure(settings) {
    const was = this.settings.quality;
    this.settings = { ...settings };
    this.eye.shake = settings.shake;
    if (settings.quality === 'auto' && (was !== 'auto' || !this.guessed)) {
      this.guessed = true;
      const { w, h, dpr } = this.page;
      this.pace.start(guess(this.renderer.getContext(), w * h * dpr * dpr));
    }
    this.clocks.show(settings.stats, this.canvas.parentElement);
    this.apply();
  }
  get auto() {
    return this.settings.quality === 'auto' && !this.steady;
  }
  /** Puts the current level to work. Cheap enough to do in the middle of a fight. */
  apply() {
    const name = this.settings.quality === 'auto' ? this.pace.level : this.settings.quality,
      level = (this.level = LEVELS[name]);
    this.film.configure(level);
    this.lights.configure(level, this.settings);
    this.plate.uniforms.gloss.value = level.mirror ? GLOSS : 0;
    const chosen = { flashes: this.settings.flashes, detail: level.detail };
    for (const part of [this.fx, this.strings, this.bodies]) part.configure?.(chosen);
    this.clocks.now.quality = this.settings.quality === 'auto' ? `auto: ${name}` : name;
    this.clocks.timing = this.auto || this.settings.stats;
    this.page.stale = true;
  }
  resize(w, h, dpr = 1) {
    this.page = { w, h, dpr, stale: true };
    this.camera.aspect = w / h;
  }
  /** Changing a canvas's size blanks it, so it waits until there is a picture to put there. */
  refit() {
    const { page, level, film, clocks } = this;
    page.stale = false;
    const area = page.w * page.h,
      shown = Math.min(page.dpr, Math.sqrt((level === LEVELS.low ? MOST_LOW : MOST) / area)),
      wide = Math.round(page.w * shown),
      high = Math.round(page.h * shown),
      share = level.scale * this.settings.sharpness * (this.auto ? this.pace.scale : 1),
      scale = Math.min(share, Math.sqrt(level.pixels / (wide * high))),
      w = Math.max(16, Math.round(wide * scale)),
      h = Math.max(9, Math.round(high * scale));
    if (this.canvas.width !== wide || this.canvas.height !== high) this.renderer.setSize(wide, high, false);
    film.setSize(w, h, wide, high);
    this.mirror.setSize(w, h);
    this.plate.uniforms.pixel.value.set(1 / w, 1 / h);
    this.fx.dust.material.uniforms.px.value = h;
    Object.assign(clocks.now, { width: w, height: h, scale: w / wide });
  }
  reset() {
    this.dice = chance(DICE);
    this.sour = 0;
    this.bodies.clear();
    this.bodies.left = 0;
    this.fx.clear();
    this.strings.clear();
    this.cast.reset();
    this.lights.reset();
    this.eye.reset();
    this.plate.reset();
  }

  // ── One picture ───────────────────────────────────────────────────────────
  pose(W, dt) {
    this.began = performance.now();
    this.still = dt === 0;
    const { lights, eye, fx, cast, strings, bodies, plate } = this,
      slow = W.hitstop > 0 ? dt * SLOWED : dt,
      you = W.player;
    eye.pose(W, dt);
    fx.begin();
    const heard = W.heard || W.events;
    for (let i = 0; i < heard.length; i++) this.hear(heard[i], W);
    cast.pose(W, slow, fx);
    strings.hands = cast.hands();
    strings.pose(W, slow, eye.lens);
    if (bodies.feel) bodies.feel(W);
    else this.jostle(W);
    bodies.keep = W.mode === 'won' ? 60 : 8;
    bodies.step(slow);
    fx.pose(W, slow, eye.lens, lights.lamp.position);
    lights.pose(slow);
    plate.uniforms.blaze.value = lights.level;
    const pool = plate.uniforms.pool.value;
    pool.x = damp(pool.x, you.x, 5, dt);
    pool.y = damp(pool.y, you.z, 5, dt);
    this.sour = damp(this.sour, W.mode === 'lost' ? 0.8 : 0, 2.2, dt);
    const g = this.film.grade.uniforms;
    g.time.value = this.film.halves.up.uniforms.time.value = eye.clock;
    g.sour.value = this.sour;
    g.flash.value = Math.min(1, lights.level * 0.05);
  }
  hear(e, W) {
    this.strings.on(e, W);
    this.cast.on(e, W, this.fx);
    if (this.fx.on) this.fx.on(e, W);
    else marks(this.fx, e);
    if (e.type === 'hurt') this.sour = 1;
    CUES[e.type]?.(this.lights, this.eye, e, W);
  }
  /** Whoever walks past nudges what is lying there. Until bodies.feel does it properly. */
  jostle(W) {
    const p = W.player;
    if (p.vx * p.vx + p.vz * p.vz > 9) this.bodies.shove(p.x, p.z, 1, p.vx, p.vz);
    for (const f of W.foes) if (f.vx * f.vx + f.vz * f.vz > 2.25) this.bodies.shove(f.x, f.z, f.r + 0.2, f.vx, f.vz);
  }

  render() {
    if (this.lost) return;
    const { clocks, pace } = this,
      at = this.began || performance.now();
    this.began = 0;
    if (this.page.stale) this.refit();
    clocks.begin();
    this.take();
    clocks.end(at, !this.still);
    if (!this.auto) return;
    if (this.still) pace.rest();
    else if (pace.frame(at, clocks.cpu, clocks.gpu.ms)) this.apply();
  }
  take() {
    const { renderer, scene, camera, mirror } = this;
    renderer.shadowMap.needsUpdate = true; // the first pass draws it, the rest share it
    if (this.level.mirror) mirror.render(renderer, scene, camera, this.plate.set, this.bodies.list);
    this.film.render(renderer, scene, camera);
  }

  /** Where a spot in the world lands, as shares of the picture. The answer is reused: read it before you ask again. */
  project(x, y, z) {
    const p = here.set(x, y, z).project(this.camera);
    this.spot[0] = p.x * 0.5 + 0.5;
    this.spot[1] = 0.5 - p.y * 0.5;
    return this.spot;
  }
  stats() {
    return this.clocks.read();
  }
}

const here = new THREE.Vector3(),
  EMPTY = { mode: 'title', player: { x: 0, z: 0, aim: 0, string: 0 }, strings: [], foes: [] };
