/** Everything on screen that isn't lettering. `pose` works out the picture from the game's state; `render` takes it.
    The parts each have their own file; this one only says who goes when. */
import * as THREE from 'three';
import { damp } from '../shared/math.js';
import { SHOT_PLUCK } from '../sim/tuning.js';
import { seededRandom } from '../shared/random.js';
import { Camera } from './camera.js';
import { STAGE_REACTIONS } from './event-reactions.js';
import { PostProcessing, usePackedTargets } from './rendering/postprocessing.js';
import { Lights } from './rendering/lights.js';
import { Reflections } from './rendering/reflections.js';
import { Backdrop } from './rendering/backdrop.js';
import { LEVELS, AdaptiveQuality, guessLevel } from './rendering/quality.js';
import { PerformanceOverlay } from './rendering/performance-overlay.js';
import { prewarm } from './rendering/prewarm.js';
import { Strings } from './strings/index.js';
import { Carried } from './strings/carried.js';
import { Effects } from './effects/index.js';
import { Glass } from './effects/glass.js';
import { LooseBodies } from './physics/index.js';
import { Characters } from './characters/index.js';
import { Areas } from './areas.js';
import { lightThem } from './characters/materials.js';
import { WonGround } from './won-ground.js';
import { House } from './house.js';
import { Show } from './show.js';
import { Places } from './places/index.js';
import { largePhoto, loadAssets } from './assets.js';

const DICE = 11, // the view's own seed: the same fight always throws the same splinters
  SLOWED = 0.12, // how fast things still move while a blow freezes the rules
  PLENTY = 1500, // lines, past which the usual photograph looks soft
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
    usePackedTargets(r);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false; // once a picture, not once a pass
    r.toneMapping = THREE.NoToneMapping;
    this.steady = keep; // filming: never adapt
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.postprocessing = new PostProcessing();
    this.reflections = new Reflections(this.postprocessing.blurChain);
    this.lights = new Lights(this.scene);
    this.ground = new WonGround();
    this.house = new House();
    this.areas = new Areas(
      area => this.move(area),
      set => this.backdrop.takeDown(set),
    );
    this.backdrop = new Backdrop(this.scene, this.lights, this.reflections.texture, this.ground, this.house);
    this.camera = new Camera(this.backdrop.view);
    this.dice = seededRandom(DICE);
    const rand = () => this.dice();
    this.bodies = new LooseBodies(this.scene);
    this.effects = new Effects(this.scene, rand, {
      paint: this.backdrop.uniforms.paint,
      view: this.backdrop.uniforms.view,
    });
    this.places = new Places(this, this.scene, this.effects);
    this.strings = new Strings(this.scene, rand);
    this.effects.wire = s => this.strings.drawn(s);
    this.carried = new Carried();
    this.volley = new Map(); // when each string last said a thrown ball had gone through it
    this.glass = new Glass(this.scene, this.bodies);
    this.characters = new Characters(this.scene, this.bodies, this.glass, rand);
    this.bodies.onHit = (p, v) => this.effects.knock(p, v);
    this.show = new Show(this);
    this.overlay = new PerformanceOverlay(r);
    this.adaptive = new AdaptiveQuality();
    this.settings = { quality: 'high', sharpness: 1, shake: 1, flashes: 1, stats: false };
    this.level = LEVELS.high;
    this.sour = 0;
    this.sharpened = false;
    this.began = 0;
    this.still = false;
    this.display = { w: 1280, h: 720, dpr: 1, stale: true };
    this.lost = false;
    // three puts its own house in order first; these run after.
    canvas.addEventListener('webglcontextlost', () => (this.lost = true));
    canvas.addEventListener('webglcontextrestored', () => this.recover());
  }

  // ── Getting ready ─────────────────────────────────────────────────────────
  async load(progress = () => {}) {
    const { info, photo, paint, env: room, set, characters } = await loadAssets(progress);
    this.characters.models = characters;
    this.photos = { photo, paint, env: room, info, set };
    this.areas.add(this.areas.shown, this.photos);
    this.backdrop.setGeometry(set, info);
    this.lights.place(info);
    this.strings.setLights(this.lights);
    this.characters.setLights(this.lights);
    this.develop();
    this.characters.ready();
    this.apply();
  }
  develop() {
    const { photos: n, renderer } = this;
    this.backdrop.setPhotos(renderer, n);
    this.lights.room(renderer, n.env, n.info.env);
  }
  /** Another place in the piano, put up while the lights are down. */
  move(area) {
    this.photos = area;
    this.backdrop.setGeometry(area.set, area.info);
    this.lights.place(area.info);
    this.characters.setLights(this.lights);
    this.develop();
    this.dress();
    this.sharpened = false;
    this.display.stale = true;
  }
  /** What the photograph can't say for itself. */
  dress() {
    const { gloss, shade, beam, metal, cheer, hop = 1 } = this.areas.look(),
      u = this.backdrop.uniforms;
    u.gloss.value = this.level.mirror ? GLOSS * gloss : 0;
    u.shade.value.set(...shade);
    u.metal.value.set(...metal);
    u.cheer.value = cheer * this.settings.flashes;
    u.hop.value = this.settings.shake * hop;
    this.postprocessing.blurChain.up.uniforms.beam.value.set(...beam);
  }
  /** A photograph in twice the detail, for a screen that would show it. Asked for once, and the fight goes on meanwhile. */
  async sharpen() {
    this.sharpened = true;
    const { photos } = this;
    if (this.areas.shown !== 'soundboard' || photos.large) return; // only the first has one
    try {
      photos.photo = await largePhoto();
      photos.large = true;
      if (photos === this.photos) this.backdrop.setPhotos(this.renderer, photos);
    } catch {
      /* the usual one will do */
    }
  }
  async warm() {
    this.refit();
    this.camera.pose(EMPTY, 0);
    await this.rehearse();
    this.reset();
  }
  rehearse() {
    const { renderer, scene, camera, characters, postprocessing, reflections } = this;
    return prewarm({
      renderer,
      scene,
      camera: camera.lens,
      characters,
      postprocessing,
      reflections,
      set: this.backdrop.set,
      render: () => this.take(),
    });
  }
  /** The graphics chip was taken away and given back: every shader is gone, and everything drawn into a texture. */
  async recover() {
    this.overlay.gpu.renew();
    this.backdrop.forget();
    this.lights.forget();
    this.develop();
    await this.rehearse(); // still `lost` till then, so nobody draws the stage with everyone on it
    this.lost = false;
    this.render();
  }

  // ── What the player chose ─────────────────────────────────────────────────
  configure(settings) {
    const was = this.settings.quality;
    this.settings = { ...settings };
    this.camera.shake = settings.shake;
    if (settings.quality === 'auto' && (was !== 'auto' || !this.guessed)) {
      this.guessed = true;
      const { w, h, dpr } = this.display;
      this.adaptive.start(guessLevel(this.renderer.getContext(), w * h * dpr * dpr));
    }
    this.overlay.show(settings.stats, this.canvas.parentElement);
    this.apply();
  }
  get auto() {
    return this.settings.quality === 'auto' && !this.steady;
  }
  /** Puts the current level to work. Cheap enough to do in the middle of a fight. */
  apply() {
    const name = this.settings.quality === 'auto' ? this.adaptive.level : this.settings.quality,
      level = (this.level = LEVELS[name]);
    this.postprocessing.configure(level);
    this.lights.configure(level, this.settings);
    this.dress();
    const chosen = { flashes: this.settings.flashes, detail: level.detail };
    for (const part of [this.effects, this.strings, this.glass]) part.configure(chosen);
    this.overlay.now.quality = this.settings.quality === 'auto' ? `auto: ${name}` : name;
    this.overlay.timing = this.auto || this.settings.stats;
    this.display.stale = true;
  }
  resize(w, h, dpr = 1) {
    this.display = { w, h, dpr, stale: true };
    this.camera.lens.aspect = w / h;
  }
  /** The canvas is exactly as big as what is drawn, and the browser stretches it over the page: the one enlargement that costs nothing.
      Changing its size blanks it, so that waits until there is a picture to put there. */
  refit() {
    const { display, level, postprocessing, overlay } = this;
    display.stale = false;
    const wide = display.w * display.dpr,
      high = display.h * display.dpr,
      share = level.scale * this.settings.sharpness * (this.auto ? this.adaptive.scale : 1),
      scale = Math.min(share, Math.sqrt(level.pixels / (wide * high))),
      w = Math.max(16, Math.round(wide * scale)),
      h = Math.max(9, Math.round(high * scale));
    if (this.canvas.width !== w || this.canvas.height !== h) this.renderer.setSize(w, h, false);
    if (level === LEVELS.ultra && h > PLENTY && !this.sharpened) this.sharpen();
    postprocessing.setSize(w, h, scale);
    this.reflections.setSize(w, h);
    this.backdrop.setSize(w, h);
    this.effects.setHeight(h);
    Object.assign(overlay.now, { width: w, height: h, scale });
  }
  reset() {
    this.hush = 0;
    this.dice = seededRandom(DICE);
    this.sour = 0;
    this.bodies.clear();
    this.glass.clear();
    this.effects.clear();
    this.strings.clear();
    this.carried.clear();
    this.volley.clear();
    this.characters.reset();
    this.lights.reset();
    this.camera.reset();
    this.backdrop.reset();
    this.areas.reset();
    this.ground.reset();
    this.house.reset();
    this.show.reset();
    this.places.reset();
  }

  // ── One picture ───────────────────────────────────────────────────────────
  pose(W, dt) {
    this.began = performance.now();
    this.still = dt === 0;
    const { lights, camera, effects, characters, strings, bodies, backdrop } = this,
      slow = W.hitstop > 0 ? dt * SLOWED : dt;
    const up = this.areas.pose(W.area, W.finale, dt);
    this.lights.dim(up);
    this.postprocessing.lit = backdrop.uniforms.lit.value = up;
    this.ground.pose(W, dt);
    backdrop.uniforms.contest.value = this.ground.contest;
    backdrop.uniforms.clock.value = W.t || 0;
    this.show.pose(W, dt);
    camera.pose(W, dt, this.show.light);
    lightThem(this.show.light, camera.lens);
    effects.begin();
    const heard = W.heard || W.events;
    this.places.pose(W, slow);
    if (this.places.night) lights.dim(up * (1 - this.places.night));
    for (let i = 0; i < heard.length; i++) this.hear(heard[i], W);
    characters.poseYou(W, slow, effects);
    strings.hands = characters.hands();
    strings.pose(W, slow, camera.lens);
    this.carried.pose(W, strings);
    characters.plan.on = effects.chalk.offer > 0.5;
    characters.plan.poly = effects.chalk.trap.pocket.poly;
    characters.poseOthers(W, slow, effects, dt);
    bodies.feel(W);
    bodies.keep = W.mode === 'won' ? 60 : 8;
    bodies.step(slow);
    this.glass.pose();
    effects.pose(W, slow, camera.lens, lights.lamp.position);
    this.house.pose(slow);
    lights.pose(slow);
    backdrop.pose(W.player, lights.level, dt);
    this.hush = Math.max(0, this.hush - dt * 1.5);
    backdrop.uniforms.hush.value = Math.min(1, this.hush * 1.6) ** 2 * this.settings.flashes;
    this.sour = damp(this.sour, W.mode === 'lost' ? 0.8 : 0, 2.2, dt);
    this.postprocessing.pose(camera.clock, this.sour, Math.min(1, lights.level * 0.05));
  }
  hear(e, W) {
    // A volley goes through your own string one ball after another. It is answered once.
    if (e.type === 'pluck' && e.amp === SHOT_PLUCK) {
      if (W.t - (this.volley.get(e.string) ?? -1) < 0.2) return;
      this.volley.set(e.string, W.t);
    }
    this.strings.on(e, W);
    this.characters.on(e, W, this.effects);
    this.effects.on(e, W);
    this.places.on(e, W);
    this.house.on(e, W);
    this.show.on(e);
    if (e.type === 'hurt') this.sour = 1;
    STAGE_REACTIONS[e.type]?.(this, e, W);
  }

  render() {
    if (this.lost) return;
    const { overlay, adaptive } = this,
      at = this.began || performance.now();
    this.began = 0;
    if (this.display.stale) this.refit();
    overlay.begin();
    this.take();
    overlay.end(at, !this.still);
    if (!this.auto) return;
    if (this.still) adaptive.rest();
    else if (adaptive.frame(at, overlay.cpu, overlay.gpu.ms)) this.apply();
  }
  take() {
    const { renderer, scene, camera, reflections } = this;
    renderer.shadowMap.needsUpdate = true; // the first pass draws it, the rest share it
    if (this.level.mirror) reflections.render(renderer, scene, camera.lens, this.backdrop.set, this.bodies.list);
    this.postprocessing.render(renderer, scene, camera.lens);
  }

  /** Where a spot in the world lands, as shares of the picture, written into `out`. */
  project(x, y, z, out = [0, 0]) {
    const p = here.set(x, y, z).project(this.camera.lens);
    out[0] = p.x * 0.5 + 0.5;
    out[1] = 0.5 - p.y * 0.5;
    return out;
  }
  stats() {
    return this.overlay.read();
  }
}

const here = new THREE.Vector3(),
  EMPTY = { mode: 'title', player: { x: 0, z: 0, aim: 0, string: 0 }, strings: [], enemies: [] };
