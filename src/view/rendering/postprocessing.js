/** Scene to screen: shoot it, spread only what is truly hot, then develop it like a photograph. */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { STRETCH } from './shading.js';

/** Light, packed into the four bytes a pixel that an ordinary picture takes. Half of what half-floats cost to move, and moving is what small chips are slow at. */
export const PACKED = { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type, internalFormat: 'R11F_G11F_B10F' };
/** Every browser on a real computer can draw to that; the rest get half-floats. */
export function usePackedTargets(renderer) {
  if (!renderer.extensions.has('EXT_color_buffer_float'))
    Object.assign(PACKED, { format: THREE.RGBAFormat, type: THREE.HalfFloatType, internalFormat: null });
}

/** A shader that fills its target. */
export const screenMaterial = (uniforms, fragmentShader) =>
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.NoBlending,
  });
const quad = new FullScreenQuad();
export function drawFullScreen(renderer, material, to) {
  quad.material = material;
  renderer.setRenderTarget(to);
  quad.render(renderer);
}

export const createTarget = o => new THREE.WebGLRenderTarget(4, 4, { ...PACKED, depthBuffer: false, ...o });

const LAMP = '-.3, 1.5', // where it hangs, off the top left of the page
  SHAFT = 0.034;

/** Halves a picture five taps at a time, and doubles it back in eight. Going down and up again is a wide, smooth blur for next to nothing. */
export class BlurChain {
  constructor() {
    this.down = screenMaterial(
      { from: { value: null }, texel: { value: new THREE.Vector2() } },
      /* glsl */ `uniform sampler2D from; uniform vec2 texel; varying vec2 vUv;
      void main(){ vec2 a = texel, b = vec2(texel.x, -texel.y); gl_FragColor = vec4(texture2D(from, vUv).rgb*.5 + (texture2D(from, vUv+a).rgb + texture2D(from, vUv-a).rgb + texture2D(from, vUv+b).rgb + texture2D(from, vUv-b).rgb)*.125, 1.); }`,
    );
    this.up = screenMaterial(
      {
        from: { value: null },
        own: { value: null },
        texel: { value: new THREE.Vector2() },
        shares: { value: new THREE.Vector2() },
        shaft: { value: 0 },
        beam: { value: new THREE.Vector3(1, 0.62, 0.3) },
        time: { value: 0 },
      },
      /* glsl */ `uniform sampler2D from, own; uniform vec2 texel, shares; uniform vec3 beam; uniform float shaft, time; varying vec2 vUv;
      vec3 at(float x, float y){ return texture2D(from, vUv + vec2(x,y)*texel).rgb; }
      void main(){ vec3 c = (at(-.5,-.5) + at(.5,-.5) + at(-.5,.5) + at(.5,.5))/6. + (at(-1.,0.) + at(1.,0.) + at(0.,-1.) + at(0.,1.))/12.;
        c *= shares.x; if (shares.y > 0.) c += texture2D(own, vUv).rgb*shares.y;
        // The lamp's own light, hanging in a century of dust. Too soft to need more pixels than this.
        if (shaft > 0.) { vec2 d = (vUv - vec2(${LAMP}))*vec2(1.7778, 1.); float far = length(d); d /= far;
          float along = dot(d, vec2(.816, -.578)), side = dot(d, vec2(.578, .816)), streaks = .7 + .3*sin(side*31. + time*.05)*sin(side*53. - time*.083);
          c += beam*shaft*smoothstep(.945, 1., along)*streaks*exp(-far*1.3); }
        gl_FragColor = vec4(c, 1.); }`,
    );
  }
  halve(r, from, to) {
    const u = this.down.uniforms;
    u.from.value = from.texture;
    u.texel.value.set(1 / from.width, 1 / from.height);
    drawFullScreen(r, this.down, to);
  }
  /** `share` of the smaller picture, and `keep` of this size's own. */
  double(r, from, to, share = 1, own = null, keep = 0) {
    const u = this.up.uniforms;
    u.from.value = from.texture;
    u.own.value = own ? own.texture : from.texture;
    u.texel.value.set(1 / from.width, 1 / from.height);
    u.shares.value.set(share, keep);
    drawFullScreen(r, this.up, to);
  }
}

const PICK = /* glsl */ `
  uniform sampler2D from; uniform vec2 px; varying vec2 vUv;
  ${STRETCH}
  vec3 hot(vec2 o){ vec3 c = stretch(texture2D(from, vUv + o*px).rgb); float l = dot(c, vec3(.2126,.7152,.0722)); return c*smoothstep(1.5, 2.6, l)*(1. + .5*smoothstep(3.5, 5.5, l)); } // the last: what was cut off above six
  void main(){ gl_FragColor = vec4((hot(vec2(-1.,-1.)) + hot(vec2(1.,-1.)) + hot(vec2(-1.,1.)) + hot(vec2(1.,1.)))*.25, 1.); }`;

const GRADE = /* glsl */ `
  uniform sampler2D shot, small, glow; uniform float time, flash, sour, sharpen; uniform int lens; uniform bool filed; uniform vec2 size; varying vec2 vUv;
  ${STRETCH}
  float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  // The curve the set was graded with: a long shoulder and an open toe.
  vec3 develop(vec3 c){ c = c*(2.51*c + .03)/(c*(2.43*c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(.4545)); }
  // For levels that can't afford to draw every edge four times: find the steps in the finished picture and blur along them, never across.
  float light(vec3 c){ return dot(c, vec3(.35, .55, .1)); }
  vec3 file(){
    vec2 p = 1./size;
    vec3 c = textureLod(shot, vUv, 0.).rgb;
    float m = light(c), nw = light(textureLod(shot, vUv + p*vec2(-.5,.5), 0.).rgb), ne = light(textureLod(shot, vUv + p*.5, 0.).rgb),
      sw = light(textureLod(shot, vUv - p*.5, 0.).rgb), se = light(textureLod(shot, vUv + p*vec2(.5,-.5), 0.).rgb),
      lo = min(m, min(min(nw, ne), min(sw, se))), hi = max(m, max(max(nw, ne), max(sw, se)));
    if (hi - lo < max(.012, hi*.12)) return stretch(c);
    vec2 d = vec2(sw + se - nw - ne, nw + sw - ne - se); d *= p/(min(abs(d.x), abs(d.y)) + (nw + ne + sw + se)*.03 + .004); d = clamp(d, -6.*p, 6.*p);
    vec3 a = .5*(textureLod(shot, vUv - d/6., 0.).rgb + textureLod(shot, vUv + d/6., 0.).rgb), b = .5*a + .25*(textureLod(shot, vUv - d*.5, 0.).rgb + textureLod(shot, vUv + d*.5, 0.).rgb);
    float l = light(b); return stretch(l < lo || l > hi ? a : b);
  }
  void main(){
    vec2 q = vUv - .5; vec3 c;
    // The lens is only soft out where nothing is happening.
    float soft = max(smoothstep(.40,.52,abs(q.y)), smoothstep(.44,.53,abs(q.x))*.8)*4.2*size.y/720.;
    // From half the size, so a bright pin melts into a disc and not a ring of dots.
    if (filed) c = file();
    else if (lens > 0 && soft > .3) { c = vec3(0.); float w = 0., n = float(lens);
      for (int i=0;i<lens;i++) { float k = float(i)+.5, a = k*2.39996; vec3 t = stretch(textureLod(small, vUv + vec2(cos(a),sin(a))*sqrt(k/n)*soft/size, 0.).rgb); float m = 1. + dot(t, vec3(.4)); c += t*m; w += m; }
      c = mix(stretch(textureLod(shot, vUv, 0.).rgb), c/w, smoothstep(.3, 1.6, soft)); }
    else {
      c = textureLod(shot, vUv, 0.).rgb;
      // To be shown larger than it was drawn: give edges some extra bite, but never past what is around them.
      if (sharpen > 0.) { vec2 p = 1./size;
        vec3 n = textureLod(shot, vUv+vec2(0.,p.y), 0.).rgb, s = textureLod(shot, vUv-vec2(0.,p.y), 0.).rgb, e = textureLod(shot, vUv+vec2(p.x,0.), 0.).rgb, o = textureLod(shot, vUv-vec2(p.x,0.), 0.).rgb;
        c = clamp(c + (c - (n+s+e+o)*.25)*sharpen, min(c, min(min(n,s),min(e,o))), max(c, max(max(n,s),max(e,o)))); }
      c = stretch(c);
    }
    c += textureLod(glow, vUv, 0.).rgb;
    c *= 1. + flash*.18; c = develop(c);
    c = mix(c, c*c*(3.-2.*c), .10);
    float l = dot(c, vec3(.3,.6,.1)); c = mix(vec3(l), c, 1.0 - sour*.55);
    // Shadows lean toward the window, lights toward the lamp.
    c += mix(vec3(-.004,.0,.007), vec3(.006,.002,-.006), smoothstep(.1,.7,l));
    c *= clamp(1. - dot(q*vec2(1.,1.1),q)*.35, 0., 1.);
    c += (h(vUv*size*.5 + fract(time*7.)) - .5)*.026*(1.-l*.6);
    gl_FragColor = vec4(c, 1.);
  }`;

/** How much of each size of glow, smallest halving first: fitted to the three wide gaussians the look was made with. */
const GLOW = [0.0585, 0.0822, 0.0408, 0.0518, 0.0197];

export class PostProcessing {
  constructor() {
    this.shot = createTarget({ samples: 4, depthBuffer: true, resolveDepthBuffer: false });
    this.blurChain = new BlurChain();
    this.lit = 1; // the house lights
    this.small = createTarget(); // half size, for the soft border
    this.bright = createTarget();
    this.down = GLOW.map(() => createTarget());
    this.up = GLOW.map(() => createTarget()); // up[i] is twice the size of down[i]
    this.pick = screenMaterial({ from: { value: this.shot.texture }, px: { value: new THREE.Vector2() } }, PICK);
    this.grade = screenMaterial(
      {
        shot: { value: this.shot.texture },
        small: { value: this.small.texture },
        glow: { value: this.up[0].texture },
        time: { value: 0 },
        flash: { value: 0 },
        sour: { value: 0 },
        sharpen: { value: 0 },
        lens: { value: 8 },
        filed: { value: false },
        size: { value: new THREE.Vector2(1, 1) },
      },
      GRADE,
    );
  }
  configure({ samples, lens }) {
    this.grade.uniforms.lens.value = lens;
    this.grade.uniforms.filed.value = !samples;
    if (this.shot.samples === samples) return;
    this.shot.samples = samples;
    this.shot.dispose();
  }
  /** `sour` drains the colour, `flash` opens the lens: both 0 to 1. */
  pose(time, sour, flash) {
    const u = this.grade.uniforms;
    u.time.value = this.blurChain.up.uniforms.time.value = time;
    u.sour.value = sour;
    u.flash.value = flash;
  }
  /** Shot at `w` by `h`, and shown at `scale` times less than the screen could. */
  setSize(w, h, scale) {
    const u = this.grade.uniforms;
    this.shot.setSize(w, h);
    this.pick.uniforms.px.value.set(1 / w, 1 / h);
    u.size.value.set(w, h);
    u.sharpen.value = Math.min(0.6, Math.max(0, 1 / scale - 1) * 1.2);
    this.small.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    let x = Math.ceil(w / 4),
      y = Math.ceil(h / 4);
    this.bright.setSize(x, y);
    for (let i = 0; i < GLOW.length; i++) {
      this.up[i].setSize(x, y);
      x = Math.max(2, Math.ceil(x / 2));
      y = Math.max(2, Math.ceil(y / 2));
      this.down[i].setSize(x, y);
    }
  }
  render(r, scene, camera) {
    r.setRenderTarget(this.shot);
    r.render(scene, camera);
    r.autoClear = false;
    if (this.grade.uniforms.lens.value) this.blurChain.halve(r, this.shot, this.small);
    drawFullScreen(r, this.pick, this.bright);
    const last = GLOW.length - 1;
    for (let i = 0; i <= last; i++) this.blurChain.halve(r, i ? this.down[i - 1] : this.bright, this.down[i]);
    this.blurChain.double(r, this.down[last], this.up[last], GLOW[last]);
    for (let i = last - 1; i >= 0; i--) {
      if (!i) this.blurChain.up.uniforms.shaft.value = SHAFT * this.lit;
      this.blurChain.double(r, this.up[i + 1], this.up[i], 1, this.down[i], GLOW[i]);
    }
    this.blurChain.up.uniforms.shaft.value = 0;
    drawFullScreen(r, this.grade, null);
    r.autoClear = true;
  }
}
