/** What each quality level buys, and the hand on the dial when the player leaves it to us.
    Nothing here ends up in a shader's source: levels are uniforms and sizes, so changing one never compiles anything. */
export const LEVELS = {
  // pixels: the most the scene is ever drawn at. scale: share of the screen's own resolution. samples: antialiasing; 0 files the edges smooth afterwards.
  // shadow: texels along the lamp's longer side. contact: shadows sharpen where things touch. lens: taps in the soft border, or 0 for none.
  // mirror: the lacquer reflects what moves. detail: how much dust and debris, for the effects.
  low: { pixels: 0.65e6, scale: 0.75, samples: 0, shadow: 1024, contact: false, lens: 0, mirror: false, detail: 0.45 },
  medium: { pixels: 2.1e6, scale: 0.9, samples: 4, shadow: 1536, contact: false, lens: 5, mirror: false, detail: 0.75 },
  high: { pixels: 3.7e6, scale: 1, samples: 4, shadow: 2048, contact: false, lens: 7, mirror: true, detail: 1 },
  ultra: { pixels: 8.3e6, scale: 1, samples: 8, shadow: 4096, contact: true, lens: 12, mirror: true, detail: 1 },
};
const ORDER = ['low', 'medium', 'high']; // auto never spends on ultra

const LEAST = 0.6, // below this share of a level's resolution, a lower level looks better
  FULL = 0.85, // of a frame: the rest is for the browser, and for surprises
  ROOMY = 0.62,
  IDLE = 0.3, // so little to do that the next level up would fit as well
  LOOK = 30, // frames in one look
  STEP = 1 / 16;
const RATES = [30, 48, 60, 72, 75, 90, 100, 120, 144, 165, 180, 240];
const ENOUGH = 120; // frames a second nobody needs to beat by giving up sharpness

/** A sensible place to start, from the name of the chip and the size of the screen. */
export function guessLevel(gl, pixels) {
  const more = gl.getExtension('WEBGL_debug_renderer_info'),
    chip = String(gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (/swiftshader|llvmpipe|software|basic render/i.test(chip)) return 'low';
  if (/nvidia|geforce|rtx|gtx|radeon (rx|pro)|arc|apple m\d|apple gpu/i.test(chip)) return 'high';
  if (/mali|adreno|powervr|hd graphics|gma/i.test(chip)) return pixels > 2.5e6 ? 'low' : 'medium';
  return 'medium';
}

/** Holds the screen's frame rate by trimming resolution: a small step down soon after trouble, a small step up only after a long calm. */
export class AdaptiveQuality {
  constructor() {
    this.gaps = new Float32Array(LOOK);
    this.sorted = new Float32Array(LOOK);
    this.start('medium');
  }
  start(level) {
    this.level = level;
    this.scale = 1;
    this.patience = 8; // seconds of calm before trying again; doubles each time that turns out wrong
    this.calm = 0;
    this.sinceUp = Infinity; // seconds since the last step up: trouble right after one means it was a mistake
    this.interval = 1000 / 60;
    this.last = 0;
    this.n = 0;
  }
  /** The picture stood still, or the page was hidden: that gap says nothing about speed. */
  rest() {
    this.last = 0;
  }
  /** Once a picture. `gpu` is milliseconds, or 0 where the browser won't say. True when scale or level has changed. */
  frame(now, cpu, gpu) {
    const gap = now - this.last,
      known = this.last && gap < 200;
    this.last = now;
    if (!known) return false;
    this.gaps[this.n++] = gap;
    if (this.n < LOOK) return false;
    this.n = 0;
    return this.look(cpu, gpu);
  }
  look(cpu, gpu) {
    const s = this.sorted;
    s.set(this.gaps);
    s.sort();
    let total = 0,
      late = 0;
    this.interval = this.screen(s[LOOK >> 2]);
    for (let i = 0; i < LOOK; i++) {
      total += s[i];
      if (s[i] > this.interval * 1.4) late++;
    }
    const room = Math.max(this.interval, 1000 / ENOUGH),
      load = gpu ? gpu / room : 0,
      seconds = total / 1000,
      // Fewer pixels can't help a frame that the script made late.
      behind = load > FULL || (!gpu && late > LOOK * 0.15 && cpu < room * 0.7);
    this.sinceUp += seconds;
    if (behind) {
      this.calm = 0;
      if (this.sinceUp < 6) {
        this.patience = Math.min(120, this.patience * 2);
      }
      return this.down(load ? Math.sqrt((FULL * 0.92) / load) : 0.92);
    }
    this.calm = late > 1 || load > ROOMY ? 0 : this.calm + seconds;
    return this.calm > this.patience && this.up(load);
  }
  /** The screen's own interval: the quickest it ever delivers, snapped to a rate that exists. */
  screen(quick) {
    const hz = 1000 / Math.min(quick, this.interval * 1.02);
    let best = RATES[0];
    for (let i = 0; i < RATES.length; i++) if (Math.abs(RATES[i] - hz) < Math.abs(best - hz)) best = RATES[i];
    return 1000 / best;
  }
  down(by) {
    const to = Math.floor((this.scale * Math.max(by, 0.75)) / STEP) * STEP;
    if (to >= LEAST) this.scale = to;
    else {
      const at = ORDER.indexOf(this.level);
      if (at < 1) {
        if (this.scale <= LEAST) return false;
        this.scale = LEAST;
      } else {
        this.level = ORDER[at - 1];
        this.scale = 1;
      }
    }
    return true;
  }
  up(load) {
    this.calm = 0;
    if (this.scale === 1) {
      const next = ORDER[ORDER.indexOf(this.level) + 1];
      if (!next || !load || load > IDLE) return false; // without a timer there's no telling, so stay
      this.level = next;
    } else this.scale = Math.min(1, this.scale + STEP);
    this.sinceUp = 0;
    return true;
  }
}
