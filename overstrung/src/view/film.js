/** Scene to screen: shoot it, blur only what is truly hot, then develop it like a photograph. After the kitchen's film.ts. */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const FLAT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const REACH = [8, 12, 16];
const target = (o = {}) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
const shader = (uniforms, fragmentShader) =>
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader: FLAT,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });

function blur(reach) {
  const s = reach / 3,
    g = i => Math.exp((-0.5 * i * i) / (s * s)),
    taps = [];
  let sum = g(0);
  for (let i = 1; i < reach; i++) sum += 2 * g(i);
  for (let i = 1; i < reach; i += 2) {
    const a = g(i),
      b = i + 1 < reach ? g(i + 1) : 0,
      at = (i + b / (a + b)).toFixed(4),
      k = ((a + b) / sum).toFixed(6);
    taps.push(`c += (texture2D(from, vUv + step*${at}).rgb + texture2D(from, vUv - step*${at}).rgb)*${k};`);
  }
  return shader(
    { from: { value: null }, step: { value: new THREE.Vector2() } },
    `uniform sampler2D from; uniform vec2 step; varying vec2 vUv; void main(){ vec3 c = texture2D(from, vUv).rgb*${(1 / sum).toFixed(6)}; ${taps.join(' ')} gl_FragColor = vec4(c, 1.); }`,
  );
}

export class Film {
  constructor() {
    this.shot = target({ samples: 4, depthBuffer: true });
    this.bright = target();
    this.quad = new FullScreenQuad();
    this.glow = REACH.map(r => ({ across: target(), down: target(), blur: blur(r) }));
    this.pick = shader(
      { from: { value: null }, px: { value: new THREE.Vector2() } },
      /* glsl */ `
      uniform sampler2D from; uniform vec2 px; varying vec2 vUv;
      vec3 hot(vec2 o){ vec3 c = min(texture2D(from, vUv + o*px).rgb, vec3(9.)); return c*smoothstep(1.5, 2.6, dot(c, vec3(.2126,.7152,.0722))); }
      void main(){ gl_FragColor = vec4((hot(vec2(-1.,-1.)) + hot(vec2(1.,-1.)) + hot(vec2(-1.,1.)) + hot(vec2(1.,1.)))*.25, 1.); }`,
    );
    this.grade = shader(
      {
        shot: { value: null },
        g0: { value: null },
        g1: { value: null },
        g2: { value: null },
        time: { value: 0 },
        size: { value: new THREE.Vector2(1, 1) },
        flash: { value: 0 },
        dim: { value: 1 },
        sour: { value: 0 },
      },
      /* glsl */ `
      uniform sampler2D shot, g0, g1, g2; uniform float time, flash, dim, sour; uniform vec2 size; varying vec2 vUv;
      float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      // The curve the set was graded with: a long shoulder and an open toe.
      vec3 develop(vec3 c){ c = max(c, 0.); c = c*(2.51*c + .03)/(c*(2.43*c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(.4545)); }
      void main(){
        vec2 q = vUv - .5; vec3 c;
        // The lens is only soft out where nothing is happening.
        float soft = max(smoothstep(.40,.52,abs(q.y)), smoothstep(.44,.53,abs(q.x))*.8)*4.2*size.y/720.;
        if (soft > .3) { c = vec3(0.); float w = 0.; for (int i=0;i<14;i++) { float k = float(i)+.5, r = sqrt(k/14.), a = k*2.39996; vec3 t = min(texture2D(shot, vUv + vec2(cos(a),sin(a))*r*soft/size).rgb, vec3(6.)); float m = 1. + dot(t, vec3(.4)); c += t*m; w += m; } c /= w; }
        else c = texture2D(shot, vUv).rgb;
        c += texture2D(g0, vUv).rgb*.13 + texture2D(g1, vUv).rgb*.075 + texture2D(g2, vUv).rgb*.055;
        c *= dim*(1. + flash*.18); c = develop(c);
        c = mix(c, c*c*(3.-2.*c), .10);
        float l = dot(c, vec3(.3,.6,.1)); c = mix(vec3(l), c, 1.0 - sour*.55);
        // Shadows lean toward the window, lights toward the lamp.
        c += mix(vec3(-.004,.0,.007), vec3(.006,.002,-.006), smoothstep(.1,.7,l));
        c *= clamp(1. - dot(q*vec2(1.,1.1),q)*.35, 0., 1.);
        c += (h(vUv*size*.5 + fract(time*7.)) - .5)*.026*(1.-l*.6);
        gl_FragColor = vec4(c, 1.);
      }`,
    );
    const u = this.grade.uniforms;
    u.shot.value = this.shot.texture;
    this.glow.forEach((g, i) => {
      u[`g${i}`].value = g.down.texture;
    });
  }
  setSize(w, h, dpr) {
    let x = Math.max(8, Math.round(w * dpr)),
      y = Math.max(8, Math.round(h * dpr));
    this.shot.setSize(x, y);
    this.pick.uniforms.px.value.set(1 / x, 1 / y);
    this.grade.uniforms.size.value.set(x, y);
    x = Math.round(x / 4);
    y = Math.round(y / 4);
    this.bright.setSize(x, y);
    for (const g of this.glow) {
      g.across.setSize(x, y);
      g.down.setSize(x, y);
      x = Math.max(2, Math.round(x / 2));
      y = Math.max(2, Math.round(y / 2));
    }
  }
  pass(r, m, to) {
    this.quad.material = m;
    r.setRenderTarget(to);
    this.quad.render(r);
  }
  render(r, scene, camera) {
    r.setRenderTarget(this.shot);
    r.autoClear = true;
    r.render(scene, camera);
    r.autoClear = false;
    this.pick.uniforms.from.value = this.shot.texture;
    this.pass(r, this.pick, this.bright);
    let from = this.bright;
    for (const g of this.glow) {
      const u = g.blur.uniforms;
      u.from.value = from.texture;
      u.step.value.set(1 / g.across.width, 0);
      this.pass(r, g.blur, g.across);
      u.from.value = g.across.texture;
      u.step.value.set(0, 1 / g.across.height);
      this.pass(r, g.blur, g.down);
      from = g.down;
    }
    this.pass(r, this.grade, null);
    r.autoClear = true;
  }
}
