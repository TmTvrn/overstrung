/** The shape of every wire, worked out on the graphics card. The rules send two ends, two hands and a few numbers; the card lays the tube.
 *  One row of StringRows is one wire. A cut end has no formula, so its points come from a small picture instead (see loose-ends.js). */
import * as THREE from 'three';
import { InstancePool } from '../effects/instance-pool.js';

export const RADIUS = 0.12, // half the thickness of the wire
  PITCH = 0.07, // from one turn of copper to the next
  MODES = 16, // overtones kept of a pluck
  POINTS = 64, // points in a cut end
  ENDS = 8; // cut ends lying about at once
const ROPES = 18,
  RINGS = 112,
  SIDES = 8;

/** Names of the vec4s in a row, and where each number sits. */
const NAMES = ['pA', 'pM', 'pN', 'pB', 'h0', 'h1', 'h2', 'h3', 'hum', 'dent', 'sore', 'fly', 'body'];
export const ROW = {
  a: 0, // where it leaves one end; then how far that hook has climbed onto the iron
  climbA: 3,
  m: 4, // the first hand, or whatever leans on it; then how gently it turns there
  round: 7,
  n: 8, // the second hand; then how tight it is drawn
  tight: 11,
  b: 12,
  climbB: 15,
  modes: 16, // how far each overtone has it out of line, right now
  hum: 32, // width of the blur, how many bellies, the wire's place in it (-1..1), how far they have run together
  dent: 36, // where along, how deep, how wide; then how bright it flashes
  sore: 40, // three places it has been struck; then how worn it is
  fly: 44, // slack behind each flying end, the time; then which row of cut ends, or -1
  body: 48, // unstretched length, dullness, how much of the ringing is up and down
};

export class StringRows extends InstancePool {
  constructor() {
    super(NAMES, { each: ROPES });
  }
}

export const WIRE = /* glsl */ `
  attribute vec4 ${NAMES.join(', ')}; uniform sampler2D looseEnds;
  vec3 dir0, dir1, dir2, across; float l0, l1, l2, len, ripple;
  void lay(){
    vec3 a = pM.xyz - pA.xyz, b = pN.xyz - pM.xyz, c = pB.xyz - pN.xyz; l0 = length(a); l1 = length(b); l2 = length(c);
    dir0 = a/max(l0, 1e-4); dir2 = c/max(l2, 1e-4); if (l0 < 1e-3) dir0 = dir2; if (l2 < 1e-3) dir2 = dir0; dir1 = l1 > 1e-3 ? b/l1 : dir0;
    len = fly.w < 0. ? max(l0 + l1 + l2, 1e-3) : body.x; vec3 s = pB.xyz - pA.xyz; across = normalize(vec3(-s.z, 0., s.x) + vec3(1e-6, 0., 0.));
  }
  /** Zero, then a straight climb, with a rounded turn between. */
  float turn(float x){ return .5*(x + sqrt(x*x + pM.w*pM.w)); }
  vec3 whip(float u){
    float f = clamp(u/len, 0., 1.)*${POINTS - 1}., i = min(floor(f), ${POINTS - 2}.), t = f - i; int k = int(i), row = int(fly.w);
    vec3 a = texelFetch(looseEnds, ivec2(max(k - 1, 0), row), 0).xyz, b = texelFetch(looseEnds, ivec2(k, row), 0).xyz, c = texelFetch(looseEnds, ivec2(k + 1, row), 0).xyz, d = texelFetch(looseEnds, ivec2(min(k + 2, ${POINTS - 1}), row), 0).xyz;
    return b + .5*t*(c - a + t*(2.*a - 5.*b + 4.*c - d + t*(3.*(b - c) + d - a)));
  }
  vec3 wire(float u){
    if (fly.w >= 0.) return whip(u);
    float s = clamp(u/len, 0., 1.), th = 3.14159265*s, two = 2.*cos(th), was = 0., now = sin(th), next, sum = 0.;
    vec3 c = pA.xyz + dir0*u + (dir1 - dir0)*turn(u - l0) + (dir2 - dir1)*turn(u - l0 - l1);
    // Overtones by recurrence: one sine and one cosine buy all sixteen.
    for (int k = 0; k < ${MODES}; k++) { vec4 row = k < 4 ? h0 : k < 8 ? h1 : k < 12 ? h2 : h3; sum += row[k & 3]*now; next = two*now - was; was = now; now = next; }
    ripple = sum;
    float ring = hum.x*hum.z*(.75*mix(sin(hum.y*th), sin(th), hum.w) + .2*sin(th)), hit = (s - dent.x)*len/max(dent.z, .01); hit = dent.y*exp(-hit*hit);
    c += across*(sum + ring*.36 + hit); c.y += sum*body.z + ring*.45;
    if (fly.x + fly.y > 0.) { // the ends are still in the air: slack snakes along behind them
      float x = u - l0, d = abs(x), left = x < 0. ? fly.x : fly.y;
      c += across*sin(d*2.1 - fly.z*60.)*.16*min(1., d*.5)*min(1., left*3. + .12); c.y += .25*sin(d*1.3 - fly.z*44.)*min(1., left*2.)*min(1., d*.4);
    }
    // Both ends climb over the felt to hook on the iron.
    c.y += .16*(pA.w*exp(-pow(max(u, 0.)/.5, 1.5)) + pB.w*exp(-pow(max(len - u, 0.)/.5, 1.5))); c.y = max(c.y, ${RADIUS});
    return c;
  }
  /** The middle of the wire and the way it runs, from two looks close together. */
  void tread(float s, out vec3 c, out vec3 T){
    float e = fly.w < 0. ? .04 : len*.008, u = s*len; vec3 a = wire(u - e); float was = ripple; vec3 b = wire(u + e);
    ripple = abs(ripple - was)/(2.*e); c = .5*(a + b); T = b - a; T = dot(T, T) > 1e-12 ? normalize(T) : vec3(1., 0., 0.);
  }`;

export const TUBE = /* glsl */ `
  vec3 tubeAt, tubeN, tubeT, tubeTint; vec2 tubeUv;
  float ease(float k){ k = clamp(k, 0., 1.); return k*k*(3. - 2.*k); }
  void tube(vec2 ring, vec2 around){
    lay(); vec3 c; tread(ring.x, c, tubeT); float u = ring.x*len, wound = min(ease((u - .3)/.22), fly.w < 0. ? ease((len - u - .3)/.22) : 1.), tight = pN.w;
    // Where it has been struck the copper has parted, down to the steel.
    for (int k = 0; k < 3; k++) { float d = (ring.x - sore[k])*len/(.2 + .2*sore.w); wound *= 1. - .85*step(0., sore[k])*exp(-d*d); }
    vec3 S = normalize(cross(mix(vec3(0., 1., 0.), vec3(.6, 0., .8), smoothstep(.9, .97, abs(tubeT.y))), tubeT)); vec3 B = cross(S, tubeT);
    tubeN = S*around.x + B*around.y; tubeAt = c + tubeN*${RADIUS}*mix(.42, 1., wound)*(1. - tight*.12)*ring.y; tubeUv = vec2(ring.x*body.x/${PITCH}, atan(around.y, around.x)/6.2831853);
    tubeTint = mix(vec3(.5, .5, .52), vec3(.92, .33, .095), wound)*((1.05 + tight*.5)*(1. - body.y) + dent.w + min(1.2, ripple*3.5));
  }`;

/** Rings of points: position holds how far along and whether the ring is closed to a point, normal holds the way round. */
export function tubeGeometry() {
  const rings = RINGS + 2,
    p = [],
    n = [],
    idx = [];
  for (let i = 0; i < rings; i++)
    for (let j = 0; j <= SIDES; j++) {
      const a = (j / SIDES) * Math.PI * 2,
        cap = i === 0 || i === rings - 1;
      p.push(Math.min(1, Math.max(0, (i - 1) / (RINGS - 1))), cap ? 0 : 1, a);
      n.push(Math.cos(a), Math.sin(a), 0);
    }
  for (let i = 0; i < rings - 1; i++)
    for (let j = 0; j < SIDES; j++) {
      const a = i * (SIDES + 1) + j,
        b = a + SIDES + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setIndex(idx);
  return g;
}

/** A ribbon of the same length, one point on each side. */
export function ribbonGeometry() {
  const p = [],
    idx = [];
  for (let i = 0; i < RINGS; i++) p.push(i / (RINGS - 1), -1, 0, i / (RINGS - 1), 1, 0);
  for (let i = 0; i < RINGS - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  return g;
}
