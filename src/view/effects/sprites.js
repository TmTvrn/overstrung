/** Everything made of light, dust or shade: sparks, puffs, streaks, motes, grains, the dark under things, chalk.
 *  One material draws them all as flat quads; the colour is premultiplied, so light adds, dust veils and shade darkens in a single pass. */
import * as THREE from 'three';
import { FLIGHT, NOISE } from './glsl.js';
import { InstancePool } from './instance-pool.js';

export const SPARK = 1,
  PUFF = 2,
  STREAK = 3,
  GLEAM = 4,
  SHADE = 5,
  CHALK = 6,
  GRAIN = 7,
  MOTE = 8;

const VERTEX = /* glsl */ `
  attribute vec4 at, go, look, size; uniform float now, px, detail, bright; uniform vec3 lamp;
  varying vec2 vU; varying vec4 vC; varying vec4 vK;
  ${FLIGHT}
  vec4 nowhere = vec4(2., 2., 2., 1.);
  /** A quad laid along the line from a to b as the eye sees it, half as wide as w. */
  vec4 along(vec3 a, vec3 b, float w, float spare){
    vec4 A = viewMatrix*vec4(a, 1.), B = viewMatrix*vec4(b, 1.); vec2 d = B.xy - A.xy; float l = length(d); d = l > 1e-4 ? d/l : vec2(1., 0.);
    vec4 p = mix(A, B, position.y*.5 + .5); p.xy += d*position.y*spare + vec2(-d.y, d.x)*position.x*w; return projectionMatrix*p;
  }
  vec4 facing(vec3 c, float r){ vec4 p = viewMatrix*vec4(c, 1.); p.xy += position.xy*r; return projectionMatrix*p; }
  vec4 lying(vec3 p){ return projectionMatrix*viewMatrix*vec4(p, 1.); }
  void main(){
    int kind = int(look.w + .5); float t = now - at.w, u = go.w > 0. ? t/go.w : 0., land; vec3 c = at.xyz;
    vU = position.xy; vC = vec4(look.rgb, 0.); vK = vec4(float(kind), size.zy, 0.); gl_Position = nowhere;
    if (kind == 0 || u < 0. || u >= 1.) return;
    if (kind == ${SPARK}) {
      vec3 b = flight(c, go.xyz, t, 17., size.w, land), a = flight(c, go.xyz, max(0., t - .022), 17., size.w, land);
      float s = size.x*(1. - u*.7); gl_Position = along(a, b, s*.62, s*.5);
      vC = vec4(look.rgb*(size.y*pow(1. - u, 1.5)*bright + .3), 1.);
    } else if (kind == ${PUFF}) {
      // Air stops dust almost at once; after that it only spreads.
      vec3 p = c + go.xyz*(1. - exp(-3.4*t))/3.4; float s = size.x*(.5 + 1.6*sqrt(u)); p.y += s*.2;
      vec4 v = viewMatrix*vec4(p, 1.); v.xy += position.xy*s; gl_Position = projectionMatrix*v;
      v.z += s*.7; vec4 near = projectionMatrix*v; gl_Position.z = near.z/near.w*gl_Position.w; // so the floor never cuts it in a line
      float k = size.y*.6*smoothstep(0., .125, u)*pow(1. - u, 1.6); vC = vec4(look.rgb*k, 0.); vK.w = u;
      if (k < .0005) gl_Position = nowhere;
    } else if (kind == ${STREAK}) gl_Position = along(c - go.xyz, c, size.x, 0.);
    else if (kind == ${GLEAM}) {
      float s = size.x*(1. + 1.2*u);
      gl_Position = facing(c, s);
      // it hangs in the air: judged by a point nearer to you, so the floor doesn't cut it in a straight line
      vec4 v = viewMatrix*vec4(c, 1.); v.z += s*.7; vec4 near = projectionMatrix*v;
      gl_Position.z = near.z/near.w*gl_Position.w;
      vC.rgb *= size.y*(go.w > 0. ? (1. - u)*(1. - u)*bright : 1.);
    } else if (kind == ${SHADE}) {
      vec3 p = c; p.xz += position.xy*size.x; gl_Position = lying(p); vC = vec4(0., 0., 0., size.y);
    } else if (kind == ${CHALK}) {
      vec3 p = c + go.xyz*size.x*(position.y*.5 + .5) + vec3(-go.z, 0., go.x)*position.x*.25; gl_Position = lying(p); vU.y = (position.y*.5 + .5)*size.x; vK.w = size.x; vC = vec4(p, size.y);
    } else if (kind == ${GRAIN}) {
      // Three hops, each lower, toward the still place it will lie in.
      float k = min(1., t/size.w), left = 1. - k; vec3 p = mix(c, vec3(go.x, c.y, go.z), 1. - left*left); p.y += go.y*left*left*abs(sin(k*9.42478));
      gl_Position = facing(p, size.x*min(1., (1. - u)*4.)); float up = go.y*left*left; vC = vec4(look.rgb*(.42 + .9*min(1., up)*bright + .5*step(.86, size.z)*(1. - u)), 1.);
    } else {
      if (size.w > detail) return;
      float s = size.x, q = size.y, a = now*(.10 + s*.12) + q*40.; vec3 p = c + vec3(sin(a*1.3) + sin(a*.37)*1.4, sin(a*.9 + 2.)*.7, cos(a*1.1))*.8; float z = -(viewMatrix*vec4(p, 1.)).z;
      // Seen only where it crosses the beam, and soft when nearer or farther than the lens is set for.
      float beam = smoothstep(.80, .97, dot(normalize(p - lamp), normalize(-lamp))), blur = abs(z - 28.6)*.10, k = beam*(.35 + .65*sin(now*(.6 + q) + s*30.)*sin(now*.31 + q*9.))*.42/(1. + blur*blur*3.);
      if (k < .004) return;
      gl_Position = facing(p, .5*max(1.2*z/(px*2.17), (.028 + s*.03 + blur*.035)*.857)); vC = vec4(vec3(1., .76, .48)*k, 0.);
    }
  }`;

const FRAGMENT = /* glsl */ `
  varying vec2 vU; varying vec4 vC; varying vec4 vK;
  ${NOISE}
  void main(){
    int kind = int(vK.x + .5); float d = dot(vU, vU), soft = max(0., 1. - d); soft *= soft; vec4 c = vC;
    if (kind == ${SPARK}) c.rgb *= .25 + .75*smoothstep(-1., .4, vU.y);
    else if (kind == ${PUFF}) {
      if (d > 1.) discard;
      vec2 q = vU*1.7 + vK.y*37. + vec2(vK.w*.5, -vK.w*.3); float n = n2(q)*.62 + n2(q*2.3 + 5.)*.38; c.rgb *= soft*mix(1., smoothstep(.18, .82, n)*1.75, .45 + .4*vK.w);
    } else if (kind == ${STREAK}) { float y = vU.y*.5 + .5; c.rgb *= y*y*(1. - vU.x*vU.x); }
    else if (kind == ${GLEAM}) c.rgb *= soft;
    else if (kind == ${SHADE}) c.a *= soft;
    else if (kind == ${CHALK}) {
      vec3 at = vC.xyz; float a = vC.a, len = vK.w, tip = vK.y, x = vU.y, y = vU.x*.25 + (n2(vec2(x*1.3, 3.)) - .5)*.03, m = fract(x/.8)*.8, on = smoothstep(.0,.06,m)*smoothstep(.52,.46,m), back = len - x, stroke = step(1.5, tip), head = smoothstep(.05,.028,abs(abs(y) - back*.75))*step(back,.32)*tip*(1. - stroke);
      on = mix(on, 1., stroke); // one plain mark, not dashes
      float grit = .25 + .75*smoothstep(.15,.75,n2(at.xz*vec2(13.,17.))*.55 + n2(at.xz*31.)*.45);
      a *= max(smoothstep(.075,.02,abs(y))*on, head)*grit*smoothstep(0.,mix(.5,.07,stroke),x)*mix(mix(smoothstep(0.,1.4,back),1.,tip), smoothstep(0.,.14,back), stroke)*.8; c = vec4(vec3(.80,.74,.64)*a, a);
    } else if (kind == ${MOTE}) c.rgb *= smoothstep(1., .45, sqrt(d));
    gl_FragColor = c;
  }`;

export function spriteMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    name: 'soft',
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

export class Sprites {
  constructor(scene, look, order, room) {
    this.pool = new InstancePool(['at', 'go', 'look', 'size'], room);
    this.mesh = new THREE.Mesh(this.pool.dress(new THREE.PlaneGeometry(2, 2)), look);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    scene.add(this.mesh);
  }
  clear() {
    this.pool.clear();
  }
  begin() {
    this.pool.begin();
  }
  /** One for this picture only. */
  put(kind, x, y, z, gx, gy, gz, color, k, size, power, seed = 0) {
    this.write(this.pool.now(), kind, x, y, z, gx, gy, gz, color, k, size, power, seed, 0);
  }
  /** One that is let go at `born` and looks after itself. `last` means what its kind makes of it: how far the rim is, or how long it hops. */
  throw(kind, born, life, x, y, z, vx, vy, vz, color, k, size, power, seed, last = 60) {
    const i = this.pool.throw(born + life);
    this.write(i, kind, x, y, z, vx, vy, vz, color, k, size, power, seed, last);
    this.pool.data[i + 3] = born;
    this.pool.data[i + 7] = life;
  }
  write(i, kind, x, y, z, gx, gy, gz, color, k, size, power, seed, last) {
    if (i < 0) return;
    const d = this.pool.data;
    d[i] = x;
    d[i + 1] = y;
    d[i + 2] = z;
    d[i + 3] = 0;
    d[i + 4] = gx;
    d[i + 5] = gy;
    d[i + 6] = gz;
    d[i + 7] = 0;
    d[i + 8] = color.r * k;
    d[i + 9] = color.g * k;
    d[i + 10] = color.b * k;
    d[i + 11] = kind;
    d[i + 12] = size;
    d[i + 13] = power;
    d[i + 14] = seed;
    d[i + 15] = last;
  }
  flush(time) {
    this.mesh.visible = this.pool.flush(time);
  }
}
