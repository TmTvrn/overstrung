/** How fast it is going, for anyone testing on a machine we have never seen. */
const KEEP = 240, // frames remembered for the rate and its one-in-a-hundred low
  OFTEN = 400; // ms between readings: any quicker and nobody can read it

/** Milliseconds the graphics chip spends on a picture, where the browser will tell. The answer comes a few frames late. */
class GpuTimer {
  constructor(gl) {
    this.gl = gl;
    this.renew();
  }
  renew() {
    this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.idle = [];
    this.asked = [];
    this.open = null;
    this.ms = 0;
  }
  begin() {
    if (!this.ext || this.asked.length > 4) return;
    this.open = this.idle.pop() || this.gl.createQuery();
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.open);
  }
  end() {
    const { gl, ext } = this;
    if (!ext) return;
    if (this.open) {
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      this.asked.push(this.open);
      this.open = null;
    }
    const q = this.asked[0];
    if (!q || !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return;
    this.idle.push(this.asked.shift());
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) return;
    const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
    this.ms = this.ms ? this.ms + (ms - this.ms) * 0.1 : ms;
  }
}

export class PerformanceOverlay {
  constructor(renderer) {
    this.renderer = renderer; // its `info` is a new one after a lost context
    renderer.info.autoReset = false; // one picture is many passes; count them together
    this.gpu = new GpuTimer(renderer.getContext());
    this.timing = false;
    this.gaps = new Float32Array(KEEP);
    this.sorted = new Float32Array(KEEP);
    this.n = 0;
    this.last = this.told = 0;
    this.cpu = 0;
    this.now = {
      fps: 0,
      low: 0,
      cpu: 0,
      gpu: 0,
      draws: 0,
      triangles: 0,
      scale: 1,
      quality: 'high',
      width: 0,
      height: 0,
    };
    this.page = null;
  }
  begin() {
    this.renderer.info.reset();
    if (this.timing) this.gpu.begin();
  }
  /** `at`: when this picture's script began. `gap`: false when the wait before it was a pause. */
  end(at, gap) {
    if (this.timing) this.gpu.end();
    const t = performance.now();
    this.cpu += (t - at - this.cpu) * 0.05;
    if (gap && this.last) this.gaps[this.n++ % KEEP] = at - this.last;
    this.last = at;
    if (this.page && t - this.told > OFTEN) {
      this.told = t;
      this.write();
    }
  }
  read() {
    const n = Math.min(this.n, KEEP),
      { now, sorted } = this,
      { info } = this.renderer;
    let sum = 0;
    sorted.fill(0);
    for (let i = 0; i < n; i++) sum += sorted[i] = this.gaps[i];
    sorted.sort();
    now.fps = sum ? (1000 * n) / sum : 0;
    now.low = n ? 1000 / sorted[KEEP - 1 - Math.floor(n / 100)] : 0;
    now.cpu = this.cpu;
    now.gpu = this.gpu.ms;
    now.draws = info.render.calls;
    now.triangles = info.render.triangles;
    return now;
  }
  /** Shows or hides the reading, in the corner of `box`. */
  show(on, box) {
    if (on === !!this.page) return;
    if (!on) {
      this.page.remove();
      this.page = null;
      return;
    }
    this.page = document.createElement('pre');
    this.page.id = 'stats';
    this.page.style.cssText =
      'position:absolute;right:.8em;bottom:.8em;margin:0;padding:.6em .8em;z-index:9;pointer-events:none;border-radius:3px;' +
      'font:11px/1.45 ui-monospace,Menlo,Consolas,monospace;color:#e8d3ae;background:rgba(12,8,5,.72)';
    box.append(this.page);
  }
  write() {
    const s = this.read();
    this.page.textContent =
      `${s.fps.toFixed(0)} fps   low ${s.low.toFixed(0)}\n` +
      `script ${s.cpu.toFixed(2)} ms   gpu ${s.gpu ? `${s.gpu.toFixed(1)} ms` : 'not told'}\n` +
      `${s.draws} draws   ${(s.triangles / 1000).toFixed(0)}k triangles\n` +
      `${s.quality}   ${s.width}x${s.height}   ${(s.scale * 100).toFixed(0)}%`;
  }
}
