// The little that is written. Gold lettering laid on the soundboard, and your health: turns of copper wire wound round the iron
// rim in front of you, one springing off each time you are hurt. No panels. Every frame is set from the dt it is given.
import { CAMERA } from '../sim/arena.js';

// The floor's own perspective, in em, so lettering lies on the wood. 1 world unit is U em where the camera looks.
const TALL = 45,
  P = TALL / 2 / Math.tan((CAMERA.fov * Math.PI) / 360),
  [cx, cy, cz] = CAMERA.at,
  [tx, ty, tz] = CAMERA.to,
  D = Math.hypot(cx - tx, cy - ty, cz - tz),
  U = P / D,
  LEAN = 90 - (Math.atan2(cy - ty, cz - tz) * 180) / Math.PI;
const project = (x, y, z) => {
  const s = (cy - ty) / D,
    c = (cz - tz) / D,
    dy = y - ty,
    dz = z - tz,
    up = dy * c - dz * s,
    k = P / (D - (dy * s + dz * c));
  return [(x - tx) * k, -up * k];
};
const WEAR = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="420" height="420"><filter id="w" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".16 .3" numOctaves="3" seed="9" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 8 0 0 0 -1.75"/></filter><rect width="420" height="420" filter="url(#w)"/></svg>')}")`;
const HINTS = [
  { say: 'Hold to string a wire across the floor', done: e => e.type === 'bite' },
  { say: 'Keep hold, and walk back to draw it', done: (e, W) => e.type === 'loose' && e.power > 0.4 },
  { say: 'It catches what they throw. Let go to send it home', done: e => e.type === 'loose' && e.count > 0 },
  { say: 'Space to dash through anything', done: e => e.type === 'dash' },
];
const ease = k => k * k * (3 - 2 * k),
  clamp = v => Math.min(1, Math.max(0, v)),
  SVG = 'http://www.w3.org/2000/svg';
const make = (tag, cls, parent) => {
  const e = document.createElement(tag);
  e.className = cls;
  parent.append(e);
  return e;
};

export class Ui {
  constructor(root) {
    if (![...document.styleSheets].some(s => s.href?.endsWith('/ui.css'))) {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = new URL('./ui.css', import.meta.url);
      document.head.append(l);
    }
    this.root = root;
    root.style.perspective = `${P}em`;
    root.style.setProperty('--wear', WEAR);
    this.ready = Promise.all(['Overstrung Display', 'Overstrung Text'].map(f => document.fonts.load(`20px "${f}"`)));
    this.night = make('div', 'ov-night', root);
    const floor = make('div', 'ov-floor', root);
    floor.style.transform = `rotateX(${LEAN}deg)`;
    // z is where the line's middle sits on the floor
    const line = (z, big, small) => {
      const box = make('div', 'ov-line', floor),
        o = { box, z, shown: 0, want: 0, rise: 0.7, fall: 0.5, glint: 0 };
      if (big) {
        o.big = make('span', `ov-leaf ${big}`, box);
      }
      if (small) o.small = make('div', small, box);
      return o;
    };
    this.card = line(-2.6, 'ov-title');
    this.write(this.card, 'Overstrung');
    this.how = line(4.9, null, 'ov-small');
    this.how.small.textContent = 'WASD to move.  Mouse to aim, hold, and let go.  Space to dash.';
    this.press = line(6, null, 'ov-hint');
    this.press.small.textContent = 'Press any key';
    this.wave = line(4.9, 'ov-wave');
    this.end = line(-2.2, 'ov-end', 'ov-small');
    this.hint = line(5.5, null, 'ov-hint');
    this.lines = [this.card, this.how, this.press, this.wave, this.end, this.hint];
    this.svg = document.createElementNS(SVG, 'svg');
    this.svg.setAttribute('class', 'ov-turns');
    this.svg.setAttribute('viewBox', '-70 -45 140 90');
    root.append(this.svg);
    this.turns = [];
    this.t = 0;
    this.fresh();
  }
  write(l, big, small) {
    if (l.big) {
      l.big.textContent = big;
      l.big.dataset.t = big;
    }
    if (small !== undefined && l.small) l.small.textContent = small;
  }
  fresh() {
    this.step = 0;
    this.waveFor = 0;
    this.over = 0;
    this.hintAge = 0;
    this.hp = null;
    for (const l of [this.wave, this.end, this.hint]) {
      l.want = 0;
      l.shown = 0;
    }
  }
  title(on) {
    this.on = on;
    this.card.want = this.how.want = this.press.want = on ? 1 : 0;
    if (!on) this.fresh();
  }

  update(W, dt) {
    this.t += dt;
    const heard = W.heard || [],
      play = W.mode === 'play';
    this.night.style.opacity = this.dark =
      (this.dark ?? (this.on ? 1 : 0)) +
      ((this.on ? 1 : 0) - (this.dark ?? (this.on ? 1 : 0))) * (1 - Math.exp(-dt * 3.2));
    this.press.dim = 0.72 + 0.28 * Math.sin(this.t * 2.4);
    for (const e of heard) {
      if (e.type === 'wave') {
        this.write(this.wave, e.name);
        this.wave.want = 1;
        this.wave.glint = 0;
        this.waveFor = 2;
      }
      if (e.type === 'won') {
        this.write(this.end, 'In tune', 'Any key to play again');
        this.over = 0.001;
        this.after = 3.4;
      } // it arrives with the last note
      if (e.type === 'lost') {
        this.write(this.end, 'Unstrung', 'Any key to string it again');
        this.over = 0.001;
        this.after = 0.9;
      }
      if (e.type === 'hurt') this.lose(e.hp);
      for (let i = this.step; i < HINTS.length; i++)
        if (HINTS[i].done(e, W)) {
          this.step = i + 1;
          this.hintAge = 0;
        }
    }
    if ((this.waveFor -= dt) <= 0) this.wave.want = 0;
    if (this.over) {
      this.over += dt;
      if (this.over > this.after) this.end.want = 1;
    }
    // One hint at a time, only while the first wave is teaching, and never under a wave's name.
    this.hintAge += dt;
    const h = play && W.wave === 1 && this.waveFor < 0 && this.wave.shown < 0.02 && HINTS[this.step];
    if (h && this.hint.shown < 0.02) {
      this.hint.small.textContent = h.say;
      this.hint.now = h;
    }
    this.hint.want = h && this.hint.now === h && (this.hintAge > 0.5 || this.step === 0) ? 1 : 0;
    for (const l of this.lines) {
      l.shown = clamp(l.shown + (l.want ? dt / l.rise : -dt / l.fall));
      const k = ease(l.shown) * (l.dim ?? 1);
      l.box.style.opacity = k;
      l.box.style.visibility = k > 0.002 ? 'visible' : 'hidden';
      if (k <= 0.002) continue;
      l.box.style.transform = `translate(-50%, -50%) translate(0, ${(l.z - tz) * U}em)`;
      l.glint += dt;
      if (l.big) l.big.style.setProperty('--glint', `${-20 + ((l.glint * 62) % (l === this.card ? 420 : 9e9))}%`);
    }
    this.health(W, dt);
  }

  // ── turns of wire on the rim ───────────────────────────
  build(n) {
    this.svg.replaceChildren();
    this.turns = Array.from({ length: n }, (_, i) => {
      const g = document.createElementNS(SVG, 'g'),
        paths = [
          ['#1a0a04', 7.4, 0.55],
          ['#441505', 6.6, 1],
          ['#8f3c18', 4.4, 1],
          ['#f0a468', 1.4, 0.9],
        ].map(([c, w, o]) => {
          const p = document.createElementNS(SVG, 'path');
          for (const [k, v] of Object.entries({
            fill: 'none',
            stroke: c,
            'stroke-width': w,
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
            opacity: o,
          }))
            p.setAttribute(k, v);
          g.append(p);
          return p;
        });
      this.svg.append(g);
      return { g, paths, x: (i - (n - 1) / 2) * 9.4, off: 0, lost: false, wait: 0 };
    });
  }
  lose(hp) {
    this.turns.forEach((t, i) => {
      if (i >= hp && !t.lost) {
        t.lost = true;
        t.back = false;
        t.off = 0.0001;
      }
    });
  }
  // The turns sit on the rim itself. With the stage's own camera (this.project) they stay there while the picture moves.
  pin() {
    const at = x => {
      if (this.project) return this.project(x, 0.62, 7.62).map((v, i) => (v - 0.5) * (i ? TALL : TALL * CAMERA.aspect));
      return project(x, 0.62, 7.62);
    };
    const [x, y] = at(0),
      [x1, y1] = at(1),
      [r] = project(1, 0.62, 7.62),
      s = this.svg.style;
    if (!Number.isFinite(x + y + x1 + y1)) return;
    s.left = `calc(50% + ${x.toFixed(3)}em)`;
    s.top = `calc(50% + ${y.toFixed(3)}em)`;
    s.transform = `rotate(${Math.atan2(y1 - y, x1 - x).toFixed(4)}rad) scale(${(Math.hypot(x1 - x, y1 - y) / r).toFixed(4)})`;
  }
  health(W, dt) {
    const p = W.player;
    if (this.turns.length !== p.maxHp || this.hp === null) this.build(p.maxHp);
    this.hp = p.hp;
    this.lose(p.hp);
    this.pin();
    this.turns.forEach((t, i) => {
      if (t.lost && i < p.hp) Object.assign(t, { lost: false, back: true, off: 0.62, wait: 0.5 });
    });
    this.seen = clamp((this.seen || 0) + (this.on || this.over > 1.5 ? -dt / 0.5 : dt / 0.8));
    this.svg.style.opacity = ease(this.seen);
    const last = p.hp === 1 && W.mode === 'play' ? 1 : 0;
    for (const [i, t] of this.turns.entries()) {
      if ((t.lost && t.off > 1.1) || (t.wait -= dt) > 0) {
        t.g.style.display = 'none';
        continue;
      }
      t.g.style.display = '';
      // Mended, the same spring comes back the way it went, in time with the pin being turned, and grips.
      if (t.back) {
        t.off = Math.max(0, t.off - dt * 0.62);
        if (!t.off) {
          t.back = false;
          t.grip = 1;
        }
      } else if (t.off) t.off += dt;
      t.grip = Math.max(0, (t.grip || 0) - dt * 1.6);
      const u = t.off,
        open = clamp(u * 5),
        shake = last && !t.lost ? Math.sin(this.t * 41) * 0.55 : 0;
      // A turn climbs over the rim with a slight lean. Let go, it keeps its curl: a loose little spring that hops up and falls out of the picture.
      const pts = [];
      for (let k = 0; k <= 48; k++) {
        const s = k / 48 - 0.5,
          w = k * 0.42 + i,
          sx = s * 34 + Math.cos(w) * 7,
          sy = Math.sin(w) * 9;
        pts.push([
          t.x + (s * 5.5 + Math.cos(s * Math.PI) * 1.4) * (1 - open) + sx * open + shake,
          s * 25 * (1 - open) + sy * open,
        ]);
      }
      t.paths.forEach((q, n) =>
        q.setAttribute(
          'stroke-width',
          [7.4, 6.6, 4.4, 1.4 + 2.2 * (t.grip || 0)][n] * (1 - 0.55 * open) * (1 + 0.25 * (t.grip || 0)),
        ),
      );
      const d = `M${pts.map(q => q.map(v => v.toFixed(2)).join(' ')).join('L')}`,
        [shadow, edge, body, shine] = t.paths;
      shadow.setAttribute('d', d);
      shadow.setAttribute('transform', 'translate(1.3 1)');
      edge.setAttribute('d', d);
      body.setAttribute('d', d);
      shine.setAttribute('d', d);
      shine.setAttribute('transform', 'translate(-1.1 0)');
      shine.setAttribute('stroke-dasharray', u ? '6 11' : '9 60');
      shine.setAttribute('stroke-dashoffset', '-5');
      t.g.setAttribute(
        'transform',
        u
          ? `translate(${u * 46 * (i % 2 ? 1 : -1)} ${-130 * u + 270 * u * u}) rotate(${u * 260 * (i % 2 ? 1 : -1)} ${t.x} 0)`
          : '',
      );
      t.g.setAttribute('opacity', u ? 1 - clamp((u - 0.7) * 2.6) : 1);
    }
  }
}
