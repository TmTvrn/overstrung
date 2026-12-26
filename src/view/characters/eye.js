/** The Tuner's one eye: a painted disc behind the lens, two brass shutters and a pupil. Nearly all its feelings are here. */
import { TAU, clamp } from '../../shared/math.js';
import { Spring } from '../../shared/motion.js';

/* [top shutter, bottom shutter, slant, pupil]: shutters run from 1 at the top of the lens to -1 at the bottom. */
const LOOKS = {
  calm: [0.78, -0.92, 0, 1],
  keen: [0.6, -0.8, 0, 0.85],
  drawing: [0.4, -0.5, 0, 0.72],
  alarmed: [1.05, -1.05, 0, 0.62],
  hurt: [0.12, -0.2, 0, 0.6],
  weary: [0.42, -0.95, -0.12, 1.1],
  proud: [0.9, 0.12, 0, 1.35],
  failing: [0.3, -0.9, -0.3, 1.5],
  shut: [-0.75, -0.95, -0.1, 1.5],
};
const BLINK = 0.17, // seconds, shut and open again
  MIDDLE = 0.75, // of the lens: this much is all one piece of the sheet
  REACH = 0.42; // how far the iris can turn from the middle of the lens

/** Where a point on the lens glass is across its disc, x and y in -1..1, or null if it isn't glass. Found from the shape,
    so the picture can be laid out again without anyone telling us. The lens looks along (0, .469, .883). */
export function onLens(x, y, z, part) {
  if (part !== 'lens') return null;
  const deep = y * 0.4695 + z * 0.8829,
    high = y * 0.8829 - z * 0.4695,
    r = Math.sqrt(x * x + high * high);
  return deep > 0.234 && r < 0.2486 ? [x / 0.248, high / 0.248] : null;
}

/** Works out how the lens is painted from its geometry: where the middle is, and which way is up and across. */
export function readIris({ geometry }, dials) {
  const { skinIndex: at, uv } = geometry.attributes;
  // A straight-line fit over the middle of the lens; its rim is painted elsewhere on the sheet. The disc is symmetrical,
  // so the sums that mix its two axes come to nothing.
  let n = 0,
    u = 0,
    v = 0,
    xx = 0,
    yy = 0,
    xu = 0,
    xv = 0,
    yu = 0,
    yv = 0;
  for (let i = 0; i < at.count; i++) {
    const x = at.getY(i) / 1000,
      y = at.getZ(i) / 1000;
    if (at.getW(i) < 1 || x * x + y * y > MIDDLE * MIDDLE) continue;
    const s = uv.getX(i),
      t = uv.getY(i);
    n++;
    u += s;
    v += t;
    xx += x * x;
    yy += y * y;
    xu += x * s;
    xv += x * t;
    yu += y * s;
    yv += y * t;
  }
  if (!n) return;
  dials.irisAt.value.set(u / n, v / n, 0);
  dials.irisTurn.value.set(xu / xx, xv / xx, yu / yy, yv / yy);
}

export class Eye {
  constructor(dials) {
    this.dials = dials;
    this.part = [new Spring(420, 34), new Spring(420, 34), new Spring(160, 20), new Spring(120, 18)];
    this.x = new Spring(700, 45);
    this.y = new Spring(700, 45);
    this.begin();
  }
  begin() {
    LOOKS.calm.forEach((v, i) => this.part[i].rest(v));
    this.x.rest();
    this.y.rest();
    this.wait = 1.5;
    this.closed = 0;
  }
  blink() {
    if (this.closed <= 0) this.closed = BLINK;
  }
  /** `look` names a feeling; (x, y) is where the iris turns, -1..1; `lively` 0 stops it blinking. */
  pose(look, x, y, lively, dt, dice) {
    const want = LOOKS[look],
      { lids, gaze } = this.dials;
    if (dt > 0 && lively && (this.wait -= dt) <= 0) {
      this.wait = dice() < 0.2 ? 0.28 : 1.6 + dice() * 3.4; // now and then, twice
      this.blink();
    }
    this.closed = Math.max(0, this.closed - dt);
    for (let i = 0; i < 4; i++) {
      this.part[i].to = want[i];
      this.part[i].step(dt);
    }
    this.x.to = clamp(x, -1, 1) * REACH;
    this.y.to = clamp(y, -1, 1) * REACH;
    this.x.step(dt);
    this.y.step(dt);
    const shut = Math.sin((this.closed / BLINK) * (TAU / 2)) ** 0.6 || 0,
      top = this.part[0].x,
      bottom = this.part[1].x,
      meet = Math.min(top, bottom + 0.25) * 0.5 - 0.2;
    lids.value.set(
      top + (meet - top) * shut,
      bottom + (meet - bottom) * shut,
      this.part[2].x,
      clamp(this.part[3].x, 0.5, 1.8),
    );
    gaze.value.set(this.x.x, this.y.x);
  }
  get open() {
    const { x, y } = this.dials.lids.value;
    return clamp((x - y) / 1.6);
  }
}
