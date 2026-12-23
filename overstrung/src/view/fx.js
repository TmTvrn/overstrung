/** Small physical consequences: shot and its streak, sparks, splinters, dust in the air, dust on the floor, chalk. */
import * as THREE from 'three';
import { HEIGHT } from '../sim/arena.js';
import { TAU, damp, lerp, smooth } from './util.js';
import { toRim } from './bodies.js';

const col = new THREE.Color(),
  o = new THREE.Object3D(),
  up = new THREE.Vector3(0, 0, 1),
  dir = new THREE.Vector3(),
  X = new THREE.Vector3(),
  Y = new THREE.Vector3(),
  Z = new THREE.Vector3(),
  M = new THREE.Matrix4();
const GLEAM = new THREE.Color(1, 0.86, 0.66),
  BLACK = new THREE.Color(0, 0, 0),
  WARM = new THREE.Color('#ffd9b0'),
  COLD = new THREE.Color('#ffffff'),
  HOT = new THREE.Color(1.5, 0.85, 0.42),
  FIERCE = new THREE.Color(3.2, 1.5, 0.5),
  PALE = new THREE.Color(0.75, 0.78, 0.85);
const VERT =
  'varying vec3 vP; varying vec2 vU; void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; vU = uv; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }';
const NOISE =
  'float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }';
const soft = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'),
    e = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 10; i++) e.addColorStop(i / 10, `rgba(255,255,255,${(1 - (i / 10) ** 2) ** 2})`);
  g.fillStyle = e;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
};

export class Fx {
  constructor(scene, rand) {
    this.rand = rand;
    this.p = [];
    this.aimA = this.idle = 0;
    const inst = (g, m, n, shadow = false) => {
      const i = new THREE.InstancedMesh(g, m, n);
      i.count = 0;
      i.frustumCulled = false;
      i.castShadow = shadow;
      i.receiveShadow = shadow;
      i.setColorAt(0, COLD);
      scene.add(i);
      return i;
    };
    this.lead = inst(
      new THREE.IcosahedronGeometry(1, 4),
      new THREE.MeshStandardMaterial({ color: '#c9cdd6', metalness: 0.85, roughness: 0.33 }),
      160,
      true,
    );
    this.spark = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#fff' }), 260);
    this.chip = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.75 }), 260, true);
    const tex = soft();
    this.puff = inst(
      new THREE.PlaneGeometry(2, 2),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      220,
    );
    this.puff.renderOrder = 7;
    this.blob = inst(
      new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.62 }),
      60,
    );
    this.blob.renderOrder = 2;
    // Streaks: where a shot was during the exposure.
    this.streak = inst(
      new THREE.PlaneGeometry(1, 2).translate(-0.5, 0, 0),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'varying vec2 vU; varying vec3 vC; void main(){ vU = uv; vC = instanceColor; gl_Position = projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }',
        fragmentShader:
          'varying vec2 vU; varying vec3 vC; void main(){ float y = abs(vU.y*2.-1.), k = vU.x*vU.x*(1.-y*y); gl_FragColor = vec4(vC*k, 1.); }',
      }),
      160,
    );
    this.streak.renderOrder = 6;
    this.all = [this.lead, this.spark, this.chip, this.puff, this.blob, this.streak];
    this.motes(scene);
    this.floor(scene);
    this.chalk(scene);
  }
  clear() {
    this.p.length = 0;
    this.aimA = this.idle = 0;
    this.last = null;
    for (const p of this.pans) Object.assign(p, { key: '', dust: 0, ring: 0, level: 0, hum: 0 });
  }

  motes(scene) {
    const n = 230,
      a = new Float32Array(n * 3),
      s = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      a.set([lerp(-14, 13, this.rand()), lerp(0.3, 13, this.rand()), lerp(-9, 13, this.rand())], i * 3);
      s.set([this.rand(), this.rand()], i * 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    g.setAttribute('s', new THREE.BufferAttribute(s, 2));
    this.dust = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { t: { value: 0 }, px: { value: 720 }, lamp: { value: new THREE.Vector3() } },
        vertexShader: `attribute vec2 s; uniform float t, px; uniform vec3 lamp; varying float vA; void main(){ vec3 p = position; float a = t*(.10+s.x*.12) + s.y*40.; p += vec3(sin(a*1.3)+sin(a*.37)*1.4, sin(a*.9+2.)*.7, cos(a*1.1))*.8; vec4 v = viewMatrix*vec4(p,1.); gl_Position = projectionMatrix*v;
        float beam = smoothstep(.80,.97,dot(normalize(p - lamp), normalize(-lamp))), blur = abs(-v.z - 28.6)*.10; gl_PointSize = max(1.2, (.028 + s.x*.03 + blur*.035)*px*1.86/-v.z); vA = beam*(.35 + .65*sin(t*(.6+s.y)+s.x*30.)*sin(t*.31+s.y*9.))*.42/(1.+blur*blur*3.); }`,
        fragmentShader:
          'varying float vA; void main(){ float d = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(vec3(1.,.76,.48)*max(vA,0.)*smoothstep(1.,.45,d), 1.); }',
      }),
    );
    this.dust.frustumCulled = false;
    this.dust.renderOrder = 9;
    scene.add(this.dust);
  }

  /** Dust lying on the spruce finds the still places when a space rings. */
  floor(scene) {
    this.pans = Array.from({ length: 7 }, () => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
      const idx = [];
      for (let i = 1; i < 15; i++) idx.push(0, i, i + 1);
      g.setIndex(idx);
      const u = {
        ring: { value: 0 },
        dust: { value: 0 },
        hum: { value: 0 },
        t: { value: 0 },
        mid: { value: new THREE.Vector3() },
        nm: { value: new THREE.Vector4(3, 5, 0, 0) },
        old: { value: 0 },
        edge: { value: Array.from({ length: 14 }, () => new THREE.Vector3()) },
        edges: { value: 0 },
      };
      const edge =
        'uniform vec3 edge[14]; uniform int edges; float rim(vec2 p){ float d = 99.; for (int i=0;i<14;i++) { if (i>=edges) break; d = min(d, dot(edge[i].xy,p) - edge[i].z); } return d; }';
      // Light multiplies what's there, so it is the wood that glows.
      const light = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendSrc: THREE.DstColorFactor,
          blendDst: THREE.OneFactor,
          uniforms: u,
          vertexShader: VERT,
          fragmentShader: `uniform float ring, hum, t; varying vec3 vP; ${edge} void main(){ float d = max(rim(vP.xz),0.), w = sin(d*7. - t*26.)*.5+.5; float k = ring*ring*(1.5*exp(-d*1.1) + .75 + w*.5*exp(-d*.4)) + hum*(.55*exp(-d*2.2) + .05); gl_FragColor = vec4(vec3(1.,.66,.34)*k, 1.); }`,
        }),
      );
      light.renderOrder = 3;
      const lie = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
          uniforms: u,
          vertexShader: VERT,
          fragmentShader: `uniform float ring, dust, t, old; uniform vec4 nm; varying vec3 vP; ${edge} ${NOISE}
        // Each side of the space sends back its own wave, so the figure belongs to the outline.
        void main(){ float jump = ring*ring; vec2 p = vP.xz + jump*.02*vec2(sin(t*90.+vP.z*9.), cos(t*83.+vP.x*9.)); p += (vec2(n2(p*1.1+7.), n2(p*1.1+31.))-.5)*(.10 + old*.9);
          float f = 0.; vec2 g = vec2(0.); for (int i=0;i<14;i++) { if (i>=edges) break; float d = dot(edge[i].xy,p) - edge[i].z, k = nm.x*(1. + .23*sin(float(i)*2.4 + nm.z)), q = nm.y*(1. + .19*cos(float(i)*1.7 + nm.z)); f += cos(k*d) + .7*cos(q*d + nm.w); g -= edge[i].xy*(k*sin(k*d) + .7*q*sin(q*d + nm.w)); }
          float off = abs(f)/max(length(g), .9), w = .030 + jump*.05 + old*.16, line = exp(-off*off/(w*w));
          float grit = h(floor(vP.xz*46.)), n = n2(vP.xz*2.3)*.65 + n2(vP.xz*9.)*.35, a = dust*smoothstep(.05,.4,rim(vP.xz))*line*(.25 + .75*smoothstep(.2,.7,n))*step(.42 + .3*old, grit)*(.55 + .45*fract(grit*17.))/(1. + old*2.2);
          a += dust*.10*step(.93, grit)*(1.-old); gl_FragColor = vec4(vec3(.56,.42,.27)*a*.62, a*.5); }`,
        }),
      );
      lie.renderOrder = 4;
      light.frustumCulled = lie.frustumCulled = false;
      light.position.y = 0.012;
      lie.position.y = 0.016;
      light.visible = lie.visible = false;
      scene.add(light, lie);
      return { g, u, light, lie, key: '', dust: 0, ring: 0, level: 0, hum: 0, used: false };
    });
  }
  pan(key, poly) {
    let p = this.pans.find(p => p.key === key);
    if (p) return p;
    p = this.pans.filter(p => !p.used).sort((a, b) => a.dust - b.dust)[0];
    if (!p) return null;
    Object.assign(p, { key, dust: 0, ring: 0, level: 0 });
    let x = 0,
      z = 0,
      R = 0;
    const n = Math.min(14, poly.length);
    for (const v of poly) {
      x += v[0] / poly.length;
      z += v[1] / poly.length;
    }
    for (const v of poly) R = Math.max(R, Math.hypot(v[0] - x, v[1] - z));
    const a = p.g.attributes.position;
    for (let i = 0; i < 16; i++) {
      const v = poly[Math.min(i, n - 1)];
      a.setXYZ(i, v[0], 0, v[1]);
    }
    a.needsUpdate = true;
    p.u.mid.value.set(x, z, R);
    p.u.edges.value = n;
    for (let i = 0; i < n; i++) {
      const v = poly[i],
        w = poly[(i + 1) % poly.length],
        l = Math.hypot(w[0] - v[0], w[1] - v[1]) || 1;
      let nx = -(w[1] - v[1]) / l,
        nz = (w[0] - v[0]) / l;
      if (nx * (x - v[0]) + nz * (z - v[1]) < 0) {
        nx = -nx;
        nz = -nz;
      }
      p.u.edge.value[i].set(nx, nz, nx * v[0] + nz * v[1]);
    }
    const size = Math.sqrt(
        Math.abs(
          poly.reduce((s, v, i) => {
            const w = poly[(i + 1) % poly.length];
            return s + v[0] * w[1] - w[0] * v[1];
          }, 0),
        ) / 2,
      ),
      k = TAU / Math.max(0.9, size * (0.3 + this.rand() * 0.08));
    p.u.nm.value.set(k, k * (1.45 + this.rand() * 0.4), this.rand() * 6, this.rand() * 3);
    return p;
  }

  /** The restorer's chalk: a line showing which way it will go. */
  chalk(scene) {
    this.line = Array.from({ length: 3 }, () => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 0.5).rotateX(-Math.PI / 2).translate(0.5, 0, 0),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { a: { value: 0 }, len: { value: 1 }, tip: { value: 0 } },
          vertexShader: VERT,
          fragmentShader: `uniform float a, len, tip; varying vec2 vU; varying vec3 vP; ${NOISE}
        void main(){ float x = vU.x*len, y = (vU.y-.5)*.5 + (n2(vec2(x*1.3,3.))-.5)*.03, d = fract(x/.8)*.8, on = smoothstep(.0,.06,d)*smoothstep(.52,.46,d), back = len - x, head = smoothstep(.05,.028,abs(abs(y) - back*.75))*step(back,.32)*tip;
          float grit = .25 + .75*smoothstep(.15,.75,n2(vP.xz*vec2(13.,17.))*.55 + n2(vP.xz*31.)*.45); gl_FragColor = vec4(vec3(.80,.74,.64), max(smoothstep(.075,.02,abs(y))*on, head)*grit*smoothstep(0.,.5,x)*mix(smoothstep(0.,1.4,back),1.,tip)*a*.8); }`,
        }),
      );
      m.position.y = 0.02;
      m.renderOrder = 5;
      m.frustumCulled = false;
      m.visible = false;
      scene.add(m);
      return m;
    });
  }
  aim(W, dt) {
    const p = W.player,
      s = p.string && W.strings.find(s => s.id === p.string && s.mode === 'hold'),
      [ahead, ...sides] = this.line;
    this.aimA = damp(this.aimA, s ? smooth((s.pull - 0.08) * 5) : 0, s ? 14 : 22, dt);
    if (s)
      this.last = [s.bend[0] + s.dir[0] * 0.8, s.bend[1] + s.dir[1] * 0.8, s.dir[0], s.dir[1], lerp(3, 26, s.pull)];
    const put = (m, x, z, dx, dz, len, a, tip) => {
      m.visible = a > 0.01 && len > 0.3;
      if (!m.visible) return;
      m.position.x = x;
      m.position.z = z;
      m.rotation.y = -Math.atan2(dz, dx);
      m.scale.set(len, 1, 1);
      const u = m.material.uniforms;
      u.a.value = a;
      u.len.value = len;
      u.tip.value = tip;
    };
    if (this.last) {
      const [x, z, dx, dz, len] = this.last;
      put(ahead, x, z, dx, dz, Math.min(len, toRim(x, z, dx, dz) - 0.1), this.aimA * 0.85, 1);
    } else ahead.visible = false;
    // Before you fire: faint ticks where the wire would run.
    this.idle = damp(this.idle, p.mode === 'free' && W.mode === 'play' ? 1 : 0, 12, dt);
    const ux = -Math.sin(p.aim),
      uz = Math.cos(p.aim);
    sides.forEach((m, i) => {
      const k = i ? 1 : -1;
      put(
        m,
        p.x + ux * k * 0.7,
        p.z + uz * k * 0.7,
        ux * k,
        uz * k,
        Math.min(2.6, toRim(p.x, p.z, ux * k, uz * k) - 0.75),
        this.idle * 0.3,
        0,
      );
    });
  }

  add(kind, x, y, z, vx, vy, vz, size, life, color, more) {
    if (this.p.length > 640) this.p.shift();
    this.p.push({
      kind,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      size,
      life,
      age: 0,
      color: new THREE.Color(color),
      a: this.rand() * TAU,
      b: this.rand() * TAU,
      w: (this.rand() - 0.5) * 30,
      ...more,
    });
  }
  sparks(x, z, n, power, dx = 0, dz = 0, y = HEIGHT) {
    for (let i = 0; i < n; i++) {
      const a = this.rand() * TAU,
        v = power * (0.25 + this.rand() * 0.75);
      this.add(
        'spark',
        x,
        y,
        z,
        dx * power * 0.6 + Math.cos(a) * v,
        (0.2 + this.rand()) * power * 0.55,
        dz * power * 0.6 + Math.sin(a) * v,
        0.022 + this.rand() * 0.02,
        0.16 + this.rand() * 0.34,
        '#ffb35c',
      );
    }
  }
  splinters(x, z, n, power, dx = 0, dz = 0) {
    for (let i = 0; i < n; i++) {
      const a = this.rand() * TAU,
        v = power * (0.2 + this.rand() * 0.8),
        l = 0.09 + this.rand() ** 2 * 0.34;
      this.add(
        'chip',
        x,
        0.1 + this.rand() * 0.4,
        z,
        dx * power * 0.5 + Math.cos(a) * v,
        (0.4 + this.rand()) * power * 0.8,
        dz * power * 0.5 + Math.sin(a) * v,
        l,
        2.5 + this.rand() * 3,
        this.rand() < 0.3 ? '#6e3f1b' : this.rand() < 0.5 ? '#d6a45e' : '#b97f3e',
        { wide: 0.02 + this.rand() * 0.035 },
      );
    }
  }
  smoke(x, z, n, power, y = 0.12, size = 0.4, glow = 0.1) {
    for (let i = 0; i < n; i++) {
      const a = this.rand() * TAU,
        v = power * (0.3 + this.rand() * 0.7);
      this.add(
        'puff',
        x + Math.cos(a) * 0.15,
        y,
        z + Math.sin(a) * 0.15,
        Math.cos(a) * v,
        0.3 + this.rand() * power * 0.25,
        Math.sin(a) * v,
        size * (0.6 + this.rand() * 0.8),
        0.5 + this.rand() * 0.8,
        '#e2b27c',
        { glow },
      );
    }
  }

  step(dt) {
    for (const q of this.p) {
      q.age += dt;
      if (q.still) continue;
      if (q.kind === 'puff') {
        const k = Math.exp(-dt * 3.4);
        q.vx *= k;
        q.vy *= k;
        q.vz *= k;
      } else q.vy -= (q.kind === 'spark' ? 17 : q.kind === 'grain' ? 26 : 32) * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      q.a += q.w * dt;
      q.b += q.w * 0.7 * dt;
      if (q.y < 0.022 && q.kind !== 'puff') {
        q.y = 0.022;
        if (q.vy < -2.5 && q.kind !== 'grain') {
          q.vy *= -0.35;
          q.vx *= 0.6;
          q.vz *= 0.6;
          q.w *= 0.6;
        } else {
          q.still = q.kind !== 'spark';
          q.vy = 0;
          q.vx *= 0.8;
          q.vz *= 0.8;
          q.b = 0;
        }
      }
    }
    this.p = this.p.filter(q => q.age < q.life);
  }

  put(m, x, y, z, sx, sy, sz, c, k = 1) {
    if (m.count >= m.instanceMatrix.count) return;
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    m.setMatrixAt(m.count, o.matrix);
    m.setColorAt(m.count++, col.copy(c).multiplyScalar(k));
  }
  /** The dark right under something. */
  shade(x, z, r) {
    o.rotation.set(0, 0, 0);
    this.put(this.blob, x, 0.01, z, r, 1, r, BLACK);
  }
  gleam(p, r, k) {
    this.wink = [p.x, p.y, p.z, r, k];
  }
  begin() {
    for (const m of this.all) m.count = 0;
  }

  pose(W, dt, camera, lamp) {
    this.step(dt);
    this.aim(W, dt);
    const d = this.dust.material.uniforms;
    d.t.value = W.t;
    d.lamp.value.copy(lamp);
    for (const q of W.shots) {
      if (!q.heavy) {
        const s = q.id * 1.7,
          r = q.r * 1.12;
        o.rotation.set(q.vz * q.age * 3 + s, s, -q.vx * q.age * 3);
        this.put(this.lead, q.x, HEIGHT, q.z, r, r, r, q.mine || q.held ? WARM : COLD);
        this.shade(q.x, q.z, 0.3);
      }
      this.trail(q, camera);
    }
    for (const q of this.p) {
      const u = q.age / q.life;
      if (q.kind === 'spark') {
        const v = Math.hypot(q.vx, q.vy, q.vz),
          s = q.size * (1 - u * 0.7);
        o.quaternion.setFromUnitVectors(up, dir.set(q.vx, q.vy, q.vz).divideScalar(v || 1));
        this.put(this.spark, q.x, q.y, q.z, s, s, Math.max(s, v * 0.022), q.color, 9 * (1 - u) ** 1.5 + 0.3);
      } else if (q.kind === 'chip') {
        o.rotation.set(q.b, q.a, q.b * 0.6);
        const f = Math.min(1, (1 - u) * 5);
        this.put(this.chip, q.x, q.y, q.z, q.size * f, q.wide * 0.6 * f, q.wide * f, q.color);
      } else if (q.kind === 'grain') {
        o.rotation.set(0, q.a, 0);
        const s = q.size * Math.min(1, (1 - u) * 4);
        this.put(this.chip, q.x, q.y, q.z, s, s, s, q.color);
      } else {
        o.quaternion.copy(camera.quaternion);
        const s = q.size * (0.5 + 1.6 * Math.sqrt(u));
        this.put(this.puff, q.x, q.y + s * 0.2, q.z, s, s, s, q.color, q.glow * 0.6 * smooth(u * 8) * (1 - u) ** 1.6);
      }
    }
    if (this.wink) {
      const [x, y, z, r, k] = this.wink;
      o.quaternion.copy(camera.quaternion);
      this.put(this.puff, x, y, z, r, r, r, GLEAM, 2.2 * k);
      this.put(this.puff, x, y, z, r * 4, r * 4, r * 4, GLEAM, 0.1 * k);
    }
    this.rings(W, dt);
    for (const m of this.all) {
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
  }
  rings(W, dt) {
    for (const p of this.pans) {
      p.used = false;
      p.hum = 0;
    }
    for (const c of W.cells)
      if (c.strings.length && (c.ring > 0 || c.tuned)) {
        const p = this.pan(
          c.poly
            .map(v => `${v[0].toFixed(1)},${v[1].toFixed(1)}`)
            .sort()
            .join(),
          c.poly,
        );
        if (!p) continue;
        p.used = true;
        p.ring = c.ring;
        if (c.ring > 0.9) p.dust = 1;
        p.hum = c.tuned ? (c.foes.length ? 1 : 0.45) : 0;
        if (c.ring > 0.25 && dt > 0)
          for (let i = 0; i < 16; i++) {
            const n = c.poly.length,
              k = 1 + ((this.rand() * (n - 2)) | 0),
              a = Math.sqrt(this.rand()),
              b = this.rand(),
              [A, B, C] = [c.poly[0], c.poly[k], c.poly[k + 1]];
            this.add(
              'grain',
              A[0] * (1 - a) + a * ((1 - b) * B[0] + b * C[0]),
              0.03,
              A[1] * (1 - a) + a * ((1 - b) * B[1] + b * C[1]),
              (this.rand() - 0.5) * 1.2,
              (2 + this.rand() * 4.5) * c.ring,
              (this.rand() - 0.5) * 1.2,
              0.014 + this.rand() * 0.02,
              0.7,
              '#e6c391',
            );
          }
      }
    for (const p of this.pans) {
      if (!p.used) p.ring = damp(p.ring, 0, 5, dt);
      p.dust = Math.max(0, p.dust - dt / (p.ring > 0.1 ? 60 : 5.5));
      p.u.old.value = smooth(1 - p.dust);
      p.level = damp(p.level, p.hum, p.used ? 6 : 16, dt);
      const u = p.u;
      u.ring.value = p.ring;
      u.dust.value = smooth(p.dust * 1.3);
      u.hum.value = p.level * 0.55;
      u.t.value = W.t;
      p.light.visible = p.ring > 0.01 || p.level > 0.01;
      p.lie.visible = p.dust > 0.01;
      if (!p.used && p.dust <= 0 && p.level < 0.01) p.key = '';
    }
  }
  trail(q, camera) {
    const v = Math.hypot(q.vx, q.vz);
    if (q.held || v < 4) return;
    const len = Math.min(v * (q.mine ? 0.075 : 0.06), q.age * v + 0.05);
    Z.set(camera.position.x - q.x, camera.position.y - HEIGHT, camera.position.z - q.z).normalize();
    X.set(q.vx / v, 0, q.vz / v);
    Z.addScaledVector(X, -Z.dot(X)).normalize();
    Y.crossVectors(Z, X);
    o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
    this.put(
      this.streak,
      q.x,
      q.heavy ? 1 : HEIGHT,
      q.z,
      len,
      q.r * (q.heavy ? 0.7 : 0.95),
      1,
      q.fierce ? FIERCE : q.mine ? HOT : PALE,
      q.heavy ? 0.22 : q.mine ? 1 : 0.42,
    );
  }
}
