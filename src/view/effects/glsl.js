/** What more than one family of small things is drawn with. */
import * as THREE from 'three';

/** How light and dust go over what is there already: the colour is added, and the alpha is what is kept back of the rest. So a spark has none. */
export const LAID_OVER = {
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
};

/** Soft lumps without a texture. */
export const NOISE = /* glsl */ `
  float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }`;

/** Where something thrown from p at v is, t seconds on: it falls, bounces twice at most, slides a little and lies. No memory, so any frame rate agrees.
 *  \`wall\` is how far off the rim is along the way it goes. \`land\` is when it stops bouncing. */
export const FLIGHT = /* glsl */ `
  const float FLOOR = .022, BOUNCE = .35, GRIP = .6, SLIDE = 9.;
  vec3 flight(vec3 p, vec3 v, float t, float g, float wall, out float land){
    float t1 = (v.y + sqrt(v.y*v.y + 2.*g*max(p.y - FLOOR, 0.)))/g, hit = g*t1 - v.y;
    float b1 = hit > 2.5 ? BOUNCE*hit : 0., b2 = b1 > 2.5 ? BOUNCE*b1 : 0., t2 = 2.*b1/g, t3 = 2.*b2/g, y = FLOOR, d;
    land = t1 + t2 + t3;
    if (t < t1) { y = p.y + v.y*t - .5*g*t*t; d = t; }
    else if (t < t1 + t2) { t -= t1; y += b1*t - .5*g*t*t; d = t1 + GRIP*t; }
    else if (t < land) { t -= t1 + t2; y += b2*t - .5*g*t*t; d = t1 + GRIP*(t2 + GRIP*t); }
    else d = t1 + GRIP*(t2 + GRIP*(t3 + (1. - exp(-(t - land)*SLIDE))/SLIDE));
    float speed = length(v.xz), far = speed*d;
    if (far > wall) far = max(0., wall - (far - wall)*.3);
    return vec3(p.x, y, p.z) + vec3(v.x, 0., v.z)/max(speed, 1e-4)*far;
  }`;
