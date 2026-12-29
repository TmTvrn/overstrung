/** One space with dust on it, and the light that comes up through the wood when it rings. Which spaces have one is in dust-figures.js. */
import * as THREE from 'three';
import { TAU } from '../../shared/math.js';
import { NOISE } from './glsl.js';

const SIDES = 14; // at most

/** One shader, two jobs: `veil` 0 is light, which multiplies what is there so that it's the wood that glows; 1 is the dust lying on it.
    Multiplying makes nothing of a dark corner, so while a trap holds somebody the dust brings a lamp of its own: the bare wood,
    from the photograph's own record of it, lit the same wherever the trap is. */
const LOOK = {
  side: THREE.DoubleSide,
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  vertexShader:
    'uniform float veil; uniform mat4 view; varying vec3 vP; varying vec4 vOn; void main(){ vP = position; vOn = view*vec4(vP, 1.); gl_Position = projectionMatrix*viewMatrix*vec4(vP + vec3(0., .012 + .004*veil, 0.), 1.); }',
  fragmentShader: /* glsl */ `
    uniform float veil, ring, hum, plan, held, t, dust, old; uniform sampler2D paint; uniform vec2 who; varying vec4 vOn; uniform vec4 nm; uniform vec3 edge[${SIDES}]; uniform int edges; varying vec3 vP;
    ${NOISE}
    float rim(vec2 p){ float d = 99.; for (int i=0;i<${SIDES};i++) { if (i>=edges) break; d = min(d, dot(edge[i].xy,p) - edge[i].z); } return d; }
    void main(){
      float in_ = rim(vP.xz);
      if (veil < .5) { float d = max(in_, 0.), w = sin(d*7. - t*26.)*.5+.5, k = ring*ring*(3.2*exp(-d*1.1) + 2.2 + w*.9*exp(-d*.4)) + hum*(2.6*exp(-d*1.3) + .75 + .5*held)*(1. + .16*sin(t*5.5)) + plan*(.8*exp(-d*.9) + .5); gl_FragColor = vec4(vec3(1.,.66,.34)*k, 1.); return; }
      float jump = max(ring*ring, hum*(.10 + .06*sin(t*5.5))); vec2 p = vP.xz + jump*.02*vec2(sin(t*90.+vP.z*9.), cos(t*83.+vP.x*9.)); p += (vec2(n2(p*1.1+7.), n2(p*1.1+31.))-.5)*(.10 + old*.9);
      float f = 0.; vec2 g = vec2(0.);
      for (int i=0;i<${SIDES};i++) { if (i>=edges) break; float d = dot(edge[i].xy,p) - edge[i].z, k = nm.x*(1. + .23*sin(float(i)*2.4 + nm.z)), q = nm.y*(1. + .19*cos(float(i)*1.7 + nm.z)); f += cos(k*d) + .7*cos(q*d + nm.w); g -= edge[i].xy*(k*sin(k*d) + .7*q*sin(q*d + nm.w)); }
      float off = abs(f)/max(length(g), .9), w = .030 + jump*.05 + old*.16, line = exp(-off*off/(w*w)), grit = h(floor(vP.xz*46.)), n = n2(vP.xz*2.3)*.65 + n2(vP.xz*9.)*.35;
      float a = dust*smoothstep(.05,.4,in_)*line*(.25 + .75*smoothstep(.2,.7,n))*step(.42 + .3*old, grit)*(.55 + .45*fract(grit*17.))/(1. + old*2.2);
      a += dust*.10*step(.93, grit)*(1.-old); vec3 lit = vec3(.56,.42,.27)*a*(.62 + .5*held);
      if (held > 0.) { vec2 o = vP.xz - who; float d = max(in_, 0.); lit += pow(textureLod(paint, vOn.xy/vOn.w*.5 + .5, 0.).rgb, vec3(.62))*vec3(1.,.62,.27)*held*mix(.5, 1., smoothstep(3., 9., length(vP.xz*vec2(1.,1.4))))*(.12 + .42*exp(-dot(o,o)*.075) + .12*exp(-d*2.))*smoothstep(-.02, .12, in_)*(1. + .10*sin(t*5.5)); }
      gl_FragColor = vec4(lit, a*.5);
    }`,
};

export class Pan {
  constructor(scene, wood) {
    const g = (this.g = new THREE.BufferGeometry()),
      fan = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SIDES * 3), 3));
    for (let i = 1; i < SIDES - 1; i++) fan.push(0, i, i + 1);
    g.setIndex(fan);
    const shared = {
        ring: { value: 0 },
        dust: { value: 0 },
        hum: { value: 0 },
        held: { value: 0 }, // the lamp on whoever is in it
        who: { value: new THREE.Vector2() }, // where they are: it shines there
        plan: { value: 0 }, // light on a space that is only marked out
        t: { value: 0 },
        old: { value: 0 },
        nm: { value: new THREE.Vector4(3, 5, 0, 0) },
        edge: { value: Array.from({ length: SIDES }, () => new THREE.Vector3()) },
        edges: { value: 0 },
      },
      layer = (veil, order, src, dst) => {
        const m = new THREE.ShaderMaterial({
          ...LOOK,
          name: 'figure',
          uniforms: { ...shared, ...wood, veil: { value: veil } },
        });
        m.blendSrc = src;
        m.blendDst = dst;
        const mesh = new THREE.Mesh(g, m);
        mesh.renderOrder = order;
        mesh.frustumCulled = mesh.visible = false;
        scene.add(mesh);
        return mesh;
      };
    this.u = shared;
    this.light = layer(0, 3, THREE.DstColorFactor, THREE.OneFactor);
    this.lie = layer(1, 4, THREE.OneFactor, THREE.OneMinusSrcAlphaFactor);
    this.poly = new Float32Array(SIDES * 2);
    this.clear();
  }
  clear() {
    this.n = 0; // corners; none means nobody's
    this.dust = this.ring = this.level = this.hum = this.owed = this.landed = 0;
    this.lamp = 0;
    this.used = this.light.visible = this.lie.visible = false;
  }
  /** Is this still the same space? The rules rebuild their list whenever a string moves. */
  is(poly) {
    if (this.n !== Math.min(SIDES, poly.length)) return false;
    for (let i = 0; i < this.n; i++) {
      let found = false;
      for (let j = 0; j < this.n && !found; j++)
        found = Math.abs(poly[i][0] - this.poly[j * 2]) + Math.abs(poly[i][1] - this.poly[j * 2 + 1]) < 0.1;
      if (!found) return false;
    }
    return true;
  }
  take(poly, rand) {
    this.clear();
    const n = (this.n = Math.min(SIDES, poly.length)),
      at = this.g.attributes.position;
    let x = 0,
      z = 0,
      area = 0;
    for (let i = 0; i < SIDES; i++) {
      const v = poly[Math.min(i, n - 1)];
      at.setXYZ(i, v[0], 0, v[1]);
      this.poly[i * 2] = v[0];
      this.poly[i * 2 + 1] = v[1];
      if (i >= n) continue;
      x += v[0] / n;
      z += v[1] / n;
      const w = poly[(i + 1) % n];
      area += (v[0] * w[1] - w[0] * v[1]) / 2;
    }
    at.needsUpdate = true;
    this.u.edges.value = n;
    for (let i = 0; i < n; i++) {
      const v = poly[i],
        w = poly[(i + 1) % n],
        l = Math.hypot(w[0] - v[0], w[1] - v[1]) || 1;
      let nx = -(w[1] - v[1]) / l,
        nz = (w[0] - v[0]) / l;
      if (nx * (x - v[0]) + nz * (z - v[1]) < 0) {
        nx = -nx;
        nz = -nz;
      }
      this.u.edge.value[i].set(nx, nz, nx * v[0] + nz * v[1]);
    }
    const k = TAU / Math.max(0.9, Math.sqrt(Math.abs(area)) * (0.3 + rand() * 0.08));
    this.u.nm.value.set(k, k * (1.45 + rand() * 0.4), rand() * 6, rand() * 3);
  }
  /** Walk a point downhill onto the nearest still line: the same figure the shader draws. */
  settle(at) {
    const nm = this.u.nm.value,
      edge = this.u.edge.value;
    for (let n = 0; n < 3; n++) {
      let f = 0,
        gx = 0,
        gz = 0;
      for (let i = 0; i < this.n; i++) {
        const e = edge[i],
          d = e.x * at.x + e.y * at.z - e.z,
          k = nm.x * (1 + 0.23 * Math.sin(i * 2.4 + nm.z)),
          q = nm.y * (1 + 0.19 * Math.cos(i * 1.7 + nm.z)),
          s = k * Math.sin(k * d) + 0.7 * q * Math.sin(q * d + nm.w);
        f += Math.cos(k * d) + 0.7 * Math.cos(q * d + nm.w);
        gx -= e.x * s;
        gz -= e.y * s;
      }
      const g2 = gx * gx + gz * gz + 1,
        step = Math.max(-0.35, Math.min(0.35, f / Math.sqrt(g2))) / Math.sqrt(g2);
      at.x -= gx * step;
      at.z -= gz * step;
    }
  }
}
