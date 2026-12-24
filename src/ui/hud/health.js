/** Your health: turns of copper wire wound round the iron rim in front of you, one springing off each time you are hurt.
    Each turn is painted twice, wound and sprung, and after that only moved. */
import { clamp, smooth } from '../../shared/math.js';
import { createElement, Fade } from '../dom.js';
import { seenAtRest, TALL, WIDE } from './perspective.js';

const RIM = { y: 0.62, z: 7.62 };
const PER_EM = 8; // the drawing's own units
const BOX = { w: 60, h: 44 }; // in those units, room for one turn, wound or sprung
const APART = 9.4;
const FALL = 1.1; // seconds from letting go to out of sight
const WAITS = 0.5; // a mended turn starts back as the tuning pin starts to turn
const STILL = 0.12; // px, less than this isn't worth moving for
/** From the shadow it throws to the light along its edge: colour, width, how far toward the lamp. */
const COATS = [
  ['rgba(14,6,2,.5)', 8.2, -1.5],
  ['#2b0e05', 6.8, 0],
  ['#6e2c10', 5.8, 0.15],
  ['#a24a20', 4.4, 0.5],
  ['#d07c44', 2.6, 0.95],
  ['#f6bd85', 1.1, 1.35],
];

/** One turn over the rim, with a slight lean; or the same wire let go, keeping its curl. */
function path(i, open) {
  const points = [];
  for (let k = 0; k <= 60; k++) {
    const s = k / 60 - 0.5;
    if (open) {
      const a = k * 0.36 + i;
      points.push([s * 34 + Math.cos(a) * 7, Math.sin(a) * 9]);
    } else points.push([s * 5.5 + Math.cos(s * Math.PI) * 1.4, s * 25]);
  }
  return points;
}
function paint(canvas, points, scale, thick) {
  canvas.width = Math.ceil(BOX.w * scale);
  canvas.height = Math.ceil(BOX.h * scale);
  const c = canvas.getContext('2d');
  c.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
  c.lineCap = c.lineJoin = 'round';
  for (const [colour, width, lift] of COATS) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x - lift * thick, y - lift * 0.7 * thick);
    c.strokeStyle = colour;
    c.lineWidth = width * thick;
    c.stroke();
  }
  // It is wound wire itself: the light breaks on every winding.
  c.globalCompositeOperation = 'source-atop';
  c.lineWidth = 0.42 * thick;
  c.strokeStyle = 'rgba(34,10,3,.55)';
  c.beginPath();
  let walked = 0;
  for (let k = 1; k < points.length; k++) {
    const [ax, ay] = points[k - 1];
    const dx = points[k][0] - ax;
    const dy = points[k][1] - ay;
    const long = Math.sqrt(dx * dx + dy * dy);
    const r = (3.6 * thick) / long;
    for (; walked < long; walked += 1.15 * thick) {
      const u = walked / long;
      const x = ax + dx * u;
      const y = ay + dy * u;
      c.moveTo(x - dy * r - dx * r * 0.18, y + dx * r - dy * r * 0.18);
      c.lineTo(x + dy * r + dx * r * 0.18, y - dx * r + dy * r * 0.18);
    }
    walked -= long;
  }
  c.stroke();
}
/** Where it goes under the rim it leaves the light. */
function tuck(canvas) {
  const c = canvas.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  const shade = c.createLinearGradient(0, 0, 0, canvas.height);
  const edge = (BOX.h - 31) / 2 / BOX.h;
  for (const [at, dark] of [
    [edge, 0.75],
    [edge + 0.13, 0],
    [1 - edge - 0.24, 0],
    [1 - edge, 0.85],
  ])
    shade.addColorStop(at, `rgba(12,4,1,${dark})`);
  c.fillStyle = shade;
  c.fillRect(0, 0, canvas.width, canvas.height);
}

class Turn {
  constructor(parent, i, of) {
    this.i = i;
    this.element = createElement('div', 'ov-turn', parent);
    this.element.style.left = `${((i - (of - 1) / 2) * APART) / PER_EM}em`;
    this.wound = createElement('canvas', '', this.element);
    this.sprung = createElement('canvas', '', this.element);
    this.sprung.style.visibility = 'hidden';
    this.away = i % 2 ? 1 : -1;
    this.lost = false;
    this.off = 0; // seconds since it sprang off
    this.wait = 0;
    this.grip = 0; // 1 as a mended turn bites, fading
    this.moved = false;
  }
  paint(scale) {
    paint(this.wound, path(this.i, false), scale, 1);
    tuck(this.wound);
    paint(this.sprung, path(this.i, true), scale, 0.5);
  }
  lose() {
    if (this.lost) return;
    this.lost = true;
    this.off = 1e-4;
    this.wait = 0;
  }
  mend() {
    if (!this.lost) return;
    this.lost = false;
    this.off = 0.62;
    this.wait = WAITS;
  }
  /** `fear`: it is the last one, and it knows. */
  move(dt, fear, em) {
    const falling = this.lost && this.off < FALL;
    const returning = !this.lost && this.off > 0;
    if (!falling && !returning && !this.grip && !fear) {
      if (this.moved) this.place(0, 0, 0, 1, this.lost ? 0 : 1);
      this.moved = false;
      return;
    }
    this.moved = true;
    if (this.wait > 0) {
      this.wait -= dt;
      return;
    }
    if (falling) this.off += dt;
    else if (returning) {
      this.off = Math.max(0, this.off - dt * 0.62);
      if (!this.off) this.grip = 1;
    } else this.grip = Math.max(0, this.grip - dt * 1.6);
    const u = this.off;
    if (u) {
      const y = -130 * u + 270 * u * u;
      this.place(u * 46 * this.away, y, u * 260 * this.away, 1, 1 - clamp((u - 0.7) * 2.6), em);
    } else this.place(fear, 0, 0, 1 + 0.2 * smooth(this.grip), 1, em);
  }
  place(x, y, turn, size, opacity, em = 0) {
    const loose = this.off > 0.08;
    if (loose !== this.loose) {
      this.loose = loose;
      this.sprung.style.visibility = loose ? '' : 'hidden';
      this.wound.style.visibility = loose ? 'hidden' : '';
    }
    const px = em / PER_EM;
    const { style } = this.element;
    style.transform = `translate(${(x * px).toFixed(1)}px, ${(y * px).toFixed(1)}px) rotate(${turn.toFixed(1)}deg) scale(${size.toFixed(3)})`;
    if (opacity !== this.opacity) style.opacity = this.opacity = opacity;
  }
}

export class Health extends Fade {
  constructor(root) {
    super(createElement('div', 'ov-turns', root), 0.8, 0.5);
    this.list = [];
    this.t = 0;
    this.pinned = { x: 1e9, y: 0, turn: 0, size: 1 };
    this.home = seenAtRest(1, RIM.y, RIM.z)[0];
    this.element.setAttribute('role', 'img');
  }
  reset() {
    for (const t of this.list) t.element.remove();
    this.list = [];
    this.hp = -1;
  }
  build(of) {
    this.reset();
    this.list = Array.from({ length: of }, (_, i) => new Turn(this.element, i, of));
    this.paint();
  }
  /** After the picture changes size. */
  resize(em) {
    this.em = em;
    this.paint();
  }
  paint() {
    if (!this.em) return;
    const scale = (this.em / PER_EM) * Math.min(2, devicePixelRatio || 1);
    for (const t of this.list) t.paint(scale);
    this.pinned.x = 1e9;
  }
  /** `project`: the stage's own camera, so the wire stays on the rim while the picture moves. */
  update({ hp, maxHp }, fighting, project, dt) {
    if (this.list.length !== maxHp) this.build(maxHp);
    if (hp !== this.hp) {
      this.hp = hp;
      for (let i = 0; i < maxHp; i++)
        if (i < hp) this.list[i].mend();
        else this.list[i].lose();
      this.changed?.(hp, maxHp);
    }
    this.step(dt);
    if (!this.shown) return;
    this.pin(project);
    this.t += dt;
    const last = fighting && hp === 1;
    for (let i = 0; i < maxHp; i++)
      this.list[i].move(dt, last && !i ? Math.sin(this.t * 41) * 0.55 || 0.01 : 0, this.em);
  }
  pin(project) {
    let x, y, x1, y1;
    if (project) {
      const a = project(0, RIM.y, RIM.z, A);
      x = (a[0] - 0.5) * WIDE;
      y = (a[1] - 0.5) * TALL;
      const b = project(1, RIM.y, RIM.z, B);
      x1 = (b[0] - 0.5) * WIDE;
      y1 = (b[1] - 0.5) * TALL;
    } else {
      [x, y] = seenAtRest(0, RIM.y, RIM.z);
      [x1, y1] = seenAtRest(1, RIM.y, RIM.z);
    }
    if (!Number.isFinite(x + y + x1 + y1)) return;
    const { em, pinned } = this;
    x *= em;
    y *= em;
    const dx = x1 * em - x;
    const dy = y1 * em - y;
    const turn = Math.atan2(dy, dx);
    const size = Math.sqrt(dx * dx + dy * dy) / (this.home * em);
    if (
      Math.abs(x - pinned.x) < STILL &&
      Math.abs(y - pinned.y) < STILL &&
      Math.abs(turn - pinned.turn) < 0.002 &&
      Math.abs(size - pinned.size) < 0.003
    )
      return;
    pinned.x = x;
    pinned.y = y;
    pinned.turn = turn;
    pinned.size = size;
    this.element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${turn.toFixed(3)}rad) scale(${size.toFixed(3)})`;
  }
}
const A = [0, 0];
const B = [0, 0];
