/** Copper-wound wire: taut, drawn, ringing, slack, and cut. One mesh holds every length of it. */
import * as THREE from 'three';
import { HEIGHT } from '../sim/arena.js';
import { TAU, clamp, damp, lerp, smooth } from './util.js';
import { EDGES } from './bodies.js';

const ROPES = 18,
  N = 72,
  SIDES = 10,
  R = 0.12,
  PITCH = 0.07,
  WHIP = 64;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Turns of copper seen up close: round ridges with dark between, wrapping on a slant. */
function winding() {
  const w = 64,
    h = 16,
    nm = new Uint8Array(w * h * 4),
    cm = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = ((x + 0.5) / w + (y + 0.5) / h) % 1,
        k = u * 2 - 1,
        up = Math.sqrt(Math.max(0.05, 1 - k * k * 0.92)),
        i = (y * w + x) * 4,
        l = Math.hypot(k * 0.92, up),
        ao = clamp(0.62 + (1 - Math.abs(k) ** 4) * 0.38);
      nm[i] = 127.5 + 127.5 * ((k * 0.92) / l);
      nm[i + 1] = 127.5 + 20 * k;
      nm[i + 2] = 127.5 + 127.5 * (up / l);
      nm[i + 3] = 255;
      cm[i] = cm[i + 1] = cm[i + 2] = 255 * ao;
      cm[i + 3] = 255;
    }
  const make = (d, srgb) => {
    const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { normalMap: make(nm), map: make(cm, true) };
}

export class Strings {
  constructor(scene, rand) {
    this.rand = rand;
    this.live = new Map();
    this.dead = [];
    this.used = 0;
    const dyn = (n, k) => {
      const a = new THREE.BufferAttribute(new Float32Array(n * k), k);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    const g = (this.g = new THREE.BufferGeometry()),
      n = ROPES * N * (SIDES + 1);
    g.setAttribute('position', (this.P = dyn(n, 3)));
    g.setAttribute('normal', (this.Nn = dyn(n, 3)));
    g.setAttribute('uv', (this.U = dyn(n, 2)));
    g.setAttribute('color', (this.C = dyn(n, 3)));
    g.setAttribute('along', (this.A = dyn(n, 4)));
    const idx = [];
    for (let r = 0; r < ROPES; r++)
      for (let i = 0; i < N - 1; i++)
        for (let j = 0; j < SIDES; j++) {
          const a = (r * N + i) * (SIDES + 1) + j,
            b = a + SIDES + 1;
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
    g.setIndex(idx);
    this.metal = new THREE.MeshStandardMaterial({
      metalness: 0.95,
      roughness: 0.27,
      vertexColors: true,
      ...winding(),
      normalScale: new THREE.Vector2(0.34, 0.34),
      envMapIntensity: 1.0,
    });
    // A wound string is a bundle of tiny mirrors: where its length squares up to the lamp it flares white, and that place runs as you or it moves.
    this.sun = { lamp: { value: V(-10, 20, -9) }, sky: { value: V(0.6, 0.5, -0.6) } };
    this.metal.onBeforeCompile = m => {
      Object.assign(m.uniforms, this.sun);
      m.vertexShader = m.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec4 along; varying vec4 vAlong; varying vec3 vWp, vWn;',
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlong = along; vWp = position; vWn = normal;');
      m.fragmentShader = m.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform vec3 lamp, sky; varying vec4 vAlong; varying vec3 vWp, vWn;',
        )
        .replace(
          '#include <opaque_fragment>',
          `
        vec3 wV = normalize(cameraPosition - vWp), wT = normalize(vAlong.xyz), wN = normalize(vWn), wL = normalize(lamp - vWp), H = normalize(wL + wV), C = normalize(sky + wV);
        // How squarely the length meets the light, and how squarely this side of it does.
        float ht = dot(wT, H), hn = max(dot(wN, normalize(H - wT*ht)), 0.), ct = dot(wT, C), cn = max(dot(wN, normalize(C - wT*ct)), 0.), turns = .1 + .9*diffuseColor.r/max(vColor.r, .01), lit = .35 + .65*max(dot(wN, wL), 0.);
        float tight = vAlong.w; vec3 pale = mix(vec3(1.,.50,.24), vec3(1.,.74,.52), tight);
        outgoingLight *= .5 + .5*tight; outgoingLight += turns*(pale*pow(hn, 5.)*(.05 + .38*tight)*exp(-ht*ht*.8) + vec3(1.,.72,.42)*pow(hn, 90.)*(.6 + 1.6*tight)*exp(-ht*ht*1.5) + vec3(1.,.93,.82)*pow(hn, 40.)*(3.5 + 4.*tight)*exp(-ht*ht*420.) + vec3(.66,.80,1.)*pow(cn, 14.)*.34*exp(-ct*ct*2.)) * vColor.r + diffuseColor.rgb*lit*(.10 + .25*tight);
        #include <opaque_fragment>`,
        );
    };
    this.mesh = new THREE.Mesh(g, this.metal);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    scene.add(this.mesh);
    // The blur a ringing string leaves in the eye: densest at its two turning points.
    const b = (this.b = new THREE.BufferGeometry()),
      m = 8 * N * 2;
    b.setAttribute('position', (this.BP = dyn(m, 3)));
    b.setAttribute('info', (this.BI = dyn(m, 3)));
    const bi = [];
    for (let r = 0; r < 8; r++)
      for (let i = 0; i < N - 1; i++) {
        const a = (r * N + i) * 2;
        bi.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    b.setIndex(bi);
    this.blur = new THREE.Mesh(
      b,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { lamp: { value: V() } },
        vertexShader:
          'attribute vec3 info; varying vec3 vI, vP; void main(){ vI = info; vP = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec3 vI, vP; uniform vec3 lamp; void main(){ float A = vI.y, v = vI.x, x = v*(A + ${R}); if (A < .02) discard; float a = min(1., ${((2 * R) / Math.PI).toFixed(4)}*1.5/sqrt(max(A*A - x*x, 0.) + ${(R * R).toFixed(4)}))*smoothstep(1., .9, abs(v)), rim = smoothstep(.72,.95,abs(v)); vec3 L = normalize(lamp - vP); gl_FragColor = vec4(vec3(1.,.43,.17)*(.30 + rim*.42)*(.45 + .75*L.y)*vI.z, a*.9*smoothstep(.02,.14,A)); }`,
      }),
    );
    this.blur.frustumCulled = false;
    this.blur.renderOrder = 6;
    scene.add(this.blur);
    // What each end bites with.
    this.steel = new THREE.MeshStandardMaterial({ color: '#9aa0a8', metalness: 1, roughness: 0.34 });
    this.hooks = new THREE.InstancedMesh(
      new THREE.TorusGeometry(0.15, 0.042, 8, 18, Math.PI * 1.25).rotateX(Math.PI / 2).translate(0.13, 0, 0.06),
      this.steel,
      48,
    );
    this.hooks.castShadow = true;
    this.hooks.frustumCulled = false;
    this.hooks.count = 0;
    scene.add(this.hooks);
    this.curls = new THREE.InstancedMesh(
      new THREE.TorusGeometry(0.2, 0.02, 5, 16, Math.PI * 1.3).translate(0.2, 0, 0),
      new THREE.MeshStandardMaterial({ color: '#e08a4c', metalness: 0.9, roughness: 0.35 }),
      60,
    );
    this.curls.castShadow = true;
    this.curls.frustumCulled = false;
    this.curls.count = 0;
    scene.add(this.curls);
    this.tmp = new THREE.Object3D();
    this.tip = V();
    this.hands = null;
    this.pts = Array.from({ length: N }, () => V());
  }
  clear() {
    this.live.clear();
    this.dead.length = 0;
  }

  /** Lay a tube through `count` points. `rest` is how long the wire is unstretched, so the winding opens as it is drawn. */
  tube(pts, count, rest, { bareA = true, bareB = true, tight = 0, glint = null, worn = null, dull = 0 } = {}) {
    if (this.used >= ROPES) return;
    const { P, Nn, U, C, A } = this,
      base = this.used++ * N * (SIDES + 1),
      T = V(),
      S = V(),
      B = V();
    let run = 0,
      total = 0;
    for (let i = 1; i < count; i++) total += pts[i].distanceTo(pts[i - 1]);
    total = total || 1;
    for (let i = 0; i < N; i++) {
      const k = Math.min(i, count - 1),
        p = pts[k];
      if (i && i < count) run += p.distanceTo(pts[k - 1]);
      T.subVectors(pts[Math.min(count - 1, k + 1)], pts[Math.max(0, k - 1)]);
      if (T.lengthSq() < 1e-10) T.set(1, 0, 0);
      T.normalize();
      if (!i) {
        S.set(-T.z, 0, T.x);
        if (S.lengthSq() < 1e-4) S.set(1, 0, 0);
      }
      S.addScaledVector(T, -S.dot(T)).normalize();
      B.crossVectors(S, T);
      // The last bit at each end is bare steel core.
      const wound =
          (worn ? worn(run / total) : 1) *
          Math.min(bareA ? smooth((run - 0.3) / 0.22) : 1, bareB ? smooth((total - run - 0.3) / 0.22) : 1),
        rad = R * lerp(0.42, 1, wound) * (1 - tight * 0.12),
        g = (1.05 + tight * 0.5) * (1 - dull) + (glint ? glint(run / total) : 0);
      for (let j = 0; j <= SIDES; j++) {
        const o = base + i * (SIDES + 1) + j,
          an = (j / SIDES) * TAU,
          c = Math.cos(an),
          s = Math.sin(an),
          nx = S.x * c + B.x * s,
          ny = S.y * c + B.y * s,
          nz = S.z * c + B.z * s;
        P.setXYZ(o, p.x + nx * rad, p.y + ny * rad, p.z + nz * rad);
        Nn.setXYZ(o, nx, ny, nz);
        U.setXY(o, ((run / total) * rest) / PITCH, j / SIDES);
        A.setXYZW(o, T.x, T.y, T.z, tight);
        C.setXYZ(o, lerp(0.5, 0.92, wound) * g, lerp(0.5, 0.33, wound) * g, lerp(0.52, 0.095, wound) * g);
      }
    }
  }
  hook(at, dx, dz, tip = 0) {
    const h = this.hooks,
      o = this.tmp;
    if (h.count >= 48) return;
    o.position.copy(at);
    o.rotation.set(0, Math.atan2(-dz, dx), 0);
    o.rotateX(tip);
    o.scale.setScalar(1.15);
    o.updateMatrix();
    h.setMatrixAt(h.count++, o.matrix);
  }

  whisker(at, a, k) {
    const h = this.curls,
      o = this.tmp;
    if (h.count >= 60) return;
    o.position.set(at.x + Math.cos(a) * 0.1, at.y + 0.08, at.z + Math.sin(a) * 0.1);
    o.rotation.set(a * 1.7, a, k);
    o.scale.setScalar(0.45 + (k % 3) * 0.2);
    o.updateMatrix();
    h.setMatrixAt(h.count++, o.matrix);
  }

  slot(id) {
    let q = this.live.get(id);
    if (!q)
      this.live.set(
        id,
        (q = {
          seen: 0,
          n: 5,
          pulses: [],
          leanAt: 0.5,
          phase: this.rand() * 6,
          pts: Array.from({ length: N }, () => V()),
          bow: 0,
          bowV: 0,
        }),
      );
    return q;
  }
  on(e, W) {
    const s = e.string && W.strings.find(s => s.id === e.string);
    if (e.type === 'loose' && s) {
      const q = this.slot(s.id);
      q.n = e.power > 0.5 ? 6 : 5;
      q.pulses.push({ at: s.at, t: 0, size: 0.35 + e.power * 1.1, dx: Math.cos(e.dir), dz: Math.sin(e.dir) });
    }
    if ((e.type === 'twang' || e.type === 'pluck') && s) {
      const q = this.slot(s.id);
      q.n = 4 + ((this.rand() * 3) | 0);
      q.pulses.push({
        at: s.at ?? 0.5,
        t: 0,
        size: e.type === 'twang' ? 0.5 : e.amp * 0.6,
        dx: -(s.b[1] - s.a[1]) / s.L,
        dz: (s.b[0] - s.a[0]) / s.L,
      });
    }
    if (e.type === 'cut' || e.type === 'gone') {
      const q = this.live.get(e.string);
      if (q) this.sever(q, e.type === 'cut' ? [e.x, e.z] : null);
    }
  }

  /** The wire's shape right now, before it rings. */
  shape(s, q, W) {
    const p = this.pts,
      y = HEIGHT,
      set = (i, x, z, h = y) => p[i].set(x, h, z),
      ux = (s.b[0] - s.a[0]) / s.L,
      uz = (s.b[1] - s.a[1]) / s.L;
    if (s.mode === 'fly') {
      const A = [lerp(s.o[0], s.a[0], s.la), lerp(s.o[1], s.a[1], s.la)],
        B = [lerp(s.o[0], s.b[0], s.lb), lerp(s.o[1], s.b[1], s.lb)];
      // Slack behind each flying end: it snakes, and pulls straight as it lands.
      for (let i = 0; i < N; i++) {
        const t = i / (N - 1),
          x = lerp(A[0], B[0], t),
          z = lerp(A[1], B[1], t),
          d = Math.hypot(x - s.o[0], z - s.o[1]),
          left = (x - s.o[0]) * ux + (z - s.o[1]) * uz < 0 ? 1 - s.la : 1 - s.lb,
          w = Math.sin(d * 2.1 - s.age * 60) * 0.16 * Math.min(1, d * 0.5) * Math.min(1, left * 3 + 0.12);
        set(
          i,
          x - uz * w,
          z + ux * w,
          y + 0.25 * Math.sin(d * 1.3 - s.age * 44) * Math.min(1, left * 2) * Math.min(1, d * 0.4),
        );
      }
    } else if (s.mode === 'hold') {
      // Each leg runs to a hand; between the hands the wire is flat, and what you caught sits on it.
      const h = this.hands,
        k = smooth(s.pull * 6),
        [bx, bz] = s.bend,
        near = (q, w) => {
          const l = Math.hypot(q[0] - bx, q[1] - bz) || 1;
          return [bx + ((q[0] - bx) / l) * w, HEIGHT, bz + ((q[1] - bz) / l) * w];
        };
      let A = near(s.a, 0.4),
        B = near(s.b, 0.4);
      if (h) {
        let [p0, p1] = h;
        if ((p0.x - p1.x) * ux + (p0.z - p1.z) * uz > 0) [p0, p1] = [p1, p0];
        A = A.map((v, i) => lerp(v, p0.getComponent(i), k));
        B = B.map((v, i) => lerp(v, p1.getComponent(i), k));
      }
      const m = 10,
        side = (N - m) / 2;
      for (let i = 0; i < side; i++) {
        const t = i / side,
          u = (i + 1) / side;
        set(i, lerp(s.a[0], A[0], t), lerp(s.a[1], A[2], t), lerp(y, A[1], t));
        set(side + m + i, lerp(B[0], s.b[0], u), lerp(B[2], s.b[1], u), lerp(B[1], y, u));
      }
      for (let i = 0; i < m; i++) {
        const t = i / (m - 1);
        set(side + i, lerp(A[0], B[0], t), lerp(A[2], B[2], t), lerp(A[1], B[1], t));
      }
      for (let n = 0; n < 2; n++)
        for (let i = side - 3; i < side + m + 3; i++)
          p[i].lerp(
            this.tip
              .copy(p[i - 1])
              .add(p[i + 1])
              .multiplyScalar(0.5),
            0.6,
          );
      const shake = s.pull ** 2 * 0.035;
      if (shake > 0.002)
        for (let i = 1; i < N - 1; i++) {
          const t = i / (N - 1);
          p[i].y += Math.sin(t * 40 + W.t * 230) * shake * Math.sin(t * Math.PI);
        }
    } else
      for (let i = 0; i < N; i++) {
        const t = i / (N - 1),
          off = q.bow * (t < q.leanAt ? t / q.leanAt : (1 - t) / (1 - q.leanAt));
        set(i, lerp(s.a[0], s.b[0], t) - uz * off, lerp(s.a[1], s.b[1], t) + ux * off);
      }
  }
  /** Something is leaning on it. */
  lean(s, q, W, dt) {
    let lean = 0;
    const ex = (s.b[0] - s.a[0]) / s.L,
      ez = (s.b[1] - s.a[1]) / s.L;
    if (s.mode === 'set')
      for (const f of W.foes) {
        if (f.ghost || f.enter > 0) continue;
        const t = ((f.x - s.a[0]) * ex + (f.z - s.a[1]) * ez) / s.L,
          d = (f.x - s.a[0]) * -ez + (f.z - s.a[1]) * ex;
        if (t > 0.03 && t < 0.97 && Math.abs(d) < f.r * 0.78) {
          const push = -(Math.sign(d) || 1) * (f.r * 0.78 - Math.abs(d) + 0.16);
          if (Math.abs(push) > Math.abs(lean)) {
            lean = push;
            q.leanAt = t;
          }
        }
      }
    for (let n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; n--;) {
      q.bowV += ((lean - q.bow) * (lean ? 500 : 2600) - q.bowV * (lean ? 30 : 86)) * h;
      q.bow += q.bowV * h;
    }
  }

  pose(W, dt, camera) {
    this.used = 0;
    this.hooks.count = this.curls.count = 0;
    let ribbons = 0;
    const T = V(),
      S = V(),
      eye = V(),
      at = V(),
      pts = this.pts;
    for (const q of this.live.values()) q.seen = 0;
    for (const s of W.strings) {
      if (s.mode === 'gone') continue;
      const q = this.slot(s.id),
        lx = -(s.b[1] - s.a[1]) / s.L,
        lz = (s.b[0] - s.a[0]) / s.L;
      q.seen = 1;
      q.live = 1;
      this.lean(s, q, W, dt);
      this.shape(s, q, W);
      const A = s.mode === 'fly' ? 0 : Math.min(0.34, s.amp * 0.3) * clamp(s.L / 9, 0.35, 1),
        osc = Math.sin(W.t * TAU * 23.7 + q.phase);
      for (const u of q.pulses) u.t += dt;
      q.pulses = q.pulses.filter(u => u.t < 0.5);
      if (A > 0.02 && ribbons < 8) {
        const o = ribbons++ * N * 2;
        for (let i = 0; i < N; i++) {
          const t = i / (N - 1);
          T.subVectors(pts[Math.min(N - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
          eye.subVectors(camera.position, pts[i]).normalize();
          S.crossVectors(T, eye).normalize();
          const w = A * (0.2 * Math.sin(Math.PI * t) + 0.75 * Math.abs(Math.sin(q.n * Math.PI * t)));
          for (const k of [0, 1]) {
            at.copy(pts[i]).addScaledVector(S, (k ? 1 : -1) * (w + R));
            this.BP.setXYZ(o + i * 2 + k, at.x, at.y, at.z);
            this.BI.setXYZ(o + i * 2 + k, k ? 1 : -1, w, 1);
          }
        }
      }
      for (let i = 1; i < N - 1; i++) {
        const t = i / (N - 1),
          m = A * osc * 0.45 * (0.75 * Math.sin(q.n * Math.PI * t) + 0.2 * Math.sin(Math.PI * t));
        let ox = lx * m * 0.8,
          oz = lz * m * 0.8;
        for (const u of q.pulses) {
          const go = (u.t * 62) / s.L;
          let w = 0;
          for (const sgn of [-1, 1]) {
            let c = (((u.at + sgn * go) % 2) + 2) % 2,
              f = 1;
            if (c > 1) {
              c = 2 - c;
              f = -1;
            }
            w += f * Math.exp(-((((t - c) * s.L) / 0.9) ** 2));
          }
          w *= u.size * Math.exp(-u.t * 7);
          ox += u.dx * w;
          oz += u.dz * w;
        }
        // The wall is where the wire is: it never strays far from straight.
        const far = Math.hypot(ox, oz),
          keep = far > 1e-6 ? (0.14 * Math.tanh(far / 0.14)) / far : 1;
        pts[i].x += ox * keep;
        pts[i].y = Math.max(R, pts[i].y + m * 0.45);
        pts[i].z += oz * keep;
      }
      // The ends climb over the felt and hook on the iron.
      for (const k of [1, -1]) {
        const n = k > 0 ? s.la : s.lb,
          reach = smooth((n - 0.85) / 0.15),
          end = pts[k > 0 ? 0 : N - 1],
          T1 = T.subVectors(end, pts[k > 0 ? 7 : N - 8])
            .setY(0)
            .normalize();
        if (reach > 0)
          for (let i = 0; i < 4; i++) {
            const e = pts[k > 0 ? i : N - 1 - i],
              f = [1, 0.55, 0.25, 0.08][i] * reach;
            e.x += T1.x * 0.36 * f;
            e.z += T1.z * 0.36 * f;
            e.y += 0.16 * f;
          }
      }
      for (let i = 0; i < N; i++) q.pts[i].copy(pts[i]);
      // Tired wire: the copper parts where it was struck, and curls.
      const wear = s.wear || 0;
      if (wear > (q.wear || 0)) {
        q.wear = wear;
        q.sore = q.sore || [];
        q.sore.push(s.at ?? 0.5);
      }
      const sore = q.sore,
        worn = sore ? t => sore.reduce((k, c) => k * (1 - 0.8 * Math.exp(-((((t - c) * s.L) / 0.32) ** 2))), 1) : null;
      if (sore)
        sore.forEach((c, n) => {
          const o = pts[Math.round(clamp(c) * (N - 1))];
          for (let k = 0; k < 4; k++) this.whisker(o, k * 2.4 + n + q.phase, k);
        });
      const pu = q.pulses[q.pulses.length - 1],
        go = pu ? (pu.t * 62) / s.L : 0;
      this.tube(pts, N, s.mode === 'fly' ? s.la * s.A + s.lb * s.B : s.L, {
        worn,
        dull: 0.4 * clamp(wear),
        tight: s.mode === 'hold' ? s.pull : 0,
        glint: pu
          ? t =>
              1.5 *
              Math.exp(-pu.t * 6) *
              (Math.exp(-(((t - pu.at - go) * s.L) ** 2)) + Math.exp(-(((t - pu.at + go) * s.L) ** 2)))
          : null,
      });
      this.hook(pts[0], -lz, lx, s.la < 1 ? s.age * 22 : 0);
      this.hook(pts[N - 1], lz, -lx, s.lb < 1 ? s.age * 22 : 0);
    }
    for (const [id, q] of this.live)
      if (!q.seen) {
        if (q.live) this.sever(q, null);
        this.live.delete(id);
      }
    this.whips(dt);
    this.g.setDrawRange(0, this.used * (N - 1) * SIDES * 6);
    for (const a of [
      this.P,
      this.Nn,
      this.U,
      this.C,
      this.A,
      this.BP,
      this.BI,
      this.hooks.instanceMatrix,
      this.curls.instanceMatrix,
    ])
      a.needsUpdate = true;
    this.b.setDrawRange(0, ribbons * (N - 1) * 6);
    this.blur.visible = ribbons > 0;
  }

  /** Cut (or let go): each half keeps its end in the iron, and all that tension goes into the loose one. */
  sever(q, at) {
    if (q.severed || !q.live) return;
    q.severed = true;
    const src = q.pts,
      n = N;
    const half = (from, to) => {
      const L = [];
      let len = 0;
      for (let i = 0; i < WHIP; i++) {
        const u = lerp(from, to, i / (WHIP - 1)),
          k = Math.min(n - 2, Math.floor(u));
        L.push(src[k].clone().lerp(src[k + 1], u - k));
        if (i) len += L[i].distanceTo(L[i - 1]);
      }
      if (len < 0.8) return;
      const dir = L[0]
          .clone()
          .sub(L[WHIP - 1])
          .normalize(),
        side = this.rand() < 0.5 ? -1 : 1,
        kick = clamp(len * 1.6, 7, 26),
        hop = 3 + this.rand() * 4,
        old = L.map((p, i) => {
          const k = (i / (WHIP - 1)) ** 2 / 120;
          return p
            .clone()
            .sub(V((dir.x - dir.z * side * 0.5) * kick * k, hop * k, (dir.z + dir.x * side * 0.5) * kick * k));
        });
      this.dead.push({ p: L, old, seg: len / (WHIP - 1), len, side, age: 0, left: 0, curl: 0.24 + this.rand() * 0.16 });
      if (this.dead.length > 8) this.dead.shift();
    };
    if (!at) {
      const k = this.rand() < 0.5 ? 0 : n - 1;
      return half(k, n - 1 - k);
    }
    let best = 0,
      d = 1e9;
    for (let i = 0; i < n; i++) {
      const e = (src[i].x - at[0]) ** 2 + (src[i].z - at[1]) ** 2;
      if (e < d) {
        d = e;
        best = i;
      }
    }
    best = clamp(best, 2, n - 3);
    half(0, best);
    half(n - 1, best);
  }
  whips(dt) {
    const H = 1 / 120,
      d = V();
    for (const w of this.dead) {
      w.age += dt;
      w.left = Math.min(0.1, w.left + dt);
      while (w.left >= H - 1e-9) {
        w.left -= H;
        const { p, old } = w,
          pull = w.age > 1.3 ? clamp((w.age - 1.3) / 0.6) : 0,
          seg = w.seg * (1 - pull);
        for (let i = 1; i < WHIP; i++) {
          const a = p[i],
            b = old[i],
            f = a.y < R * 1.3 ? (w.age > 0.7 ? 0.86 : 0.95) : 0.985,
            vx = (a.x - b.x) * f,
            vy = (a.y - b.y) * 0.99,
            vz = (a.z - b.z) * f;
          b.copy(a);
          a.x += vx;
          a.y += vy - 30 * H * H;
          a.z += vz;
        }
        // Wound wire remembers the coil it came off.
        const c = (w.curl * smooth(w.age * 4) * (1 - smooth((w.age - 0.8) / 0.7)) * seg) / 0.35;
        for (let i = 2; i < WHIP; i++) {
          const k = (i / WHIP) * c * w.side,
            a = p[i - 2],
            b = p[i - 1],
            q = p[i],
            x0 = b.x - a.x,
            z0 = b.z - a.z,
            cs = Math.cos(k),
            sn = Math.sin(k),
            ex = (b.x + x0 * cs - z0 * sn - q.x) * 0.22,
            ez = (b.z + x0 * sn + z0 * cs - q.z) * 0.22,
            ey = (2 * b.y - a.y - q.y) * 0.1;
          q.x += ex;
          q.y += ey;
          q.z += ez;
          b.x -= ex;
          b.y -= ey;
          b.z -= ez;
          if (i > 2) {
            a.x += ex * 0.5;
            a.z += ez * 0.5;
          }
        }
        for (let n = 0; n < 14; n++)
          for (let i = 1; i < WHIP; i++) {
            d.subVectors(p[i], p[i - 1]);
            const l = d.length() || 1e-6,
              e = (l - seg) / l;
            if (i === 1) p[i].addScaledVector(d, -e);
            else {
              p[i].addScaledVector(d, -e * 0.5);
              p[i - 1].addScaledVector(d, e * 0.5);
            }
          }
        for (let i = 1; i < WHIP; i++) {
          const q = p[i];
          if (q.y < R + 0.01) q.y = R + 0.01;
          for (const e of EDGES) {
            const d = (q.x - e.x) * e.nx + (q.z - e.z) * e.nz - 0.12;
            if (d < 0) {
              q.x -= e.nx * d;
              q.z -= e.nz * d;
            }
          }
        }
      }
      if (w.age <= 1.85) {
        this.tube(w.p, WHIP, w.len, { bareB: false });
        d.subVectors(w.p[0], w.p[1]).normalize();
        this.hook(w.p[0], d.x, d.z);
      }
    }
    this.dead = this.dead.filter(w => w.age <= 1.85);
  }
}
