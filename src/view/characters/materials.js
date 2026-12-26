/** What everyone is made of. One physically based program for the whole cast and one for glass; the differences between
    characters are numbers handed to it, because every extra program is a stall the first time it is seen. */
import * as THREE from 'three';

/** Toward the cold window. The stage points it. */
export const RIM_LIGHT = {
  sky: { value: new THREE.Vector3(0.6, 0.5, -0.6) },
  star: { value: new THREE.Vector4() }, // where the pool of light is, as the camera sees it; and how dark it is outside
  wide: { value: 4 }, // how far out it reaches
  pool: { value: 0 }, // and whether anybody has switched it on
};
/** The house lights are down, but for one. The same light, in the same words, as rendering/backdrop.js throws on the floor. */
export function lightThem({ x, z, dark, on, wide }, lens) {
  const { star, pool } = RIM_LIGHT;
  AT.set(x, 1, z).applyMatrix4(lens.matrixWorldInverse);
  star.value.set(AT.x, AT.y, AT.z, dark);
  pool.value = on;
  RIM_LIGHT.wide.value = wide;
}
const AT = new THREE.Vector3();
const HOUSE = /* glsl */ `
if (star.w > 0.) { vec3 off = vViewPosition + star.xyz; outgoingLight *= mix(1., mix(.4, 1.25, pool*smoothstep(wide + 1., wide - .4, length(off))), star.w); }`;

/* Every part of a character is a bone, and every vertex belongs to exactly one, so the usual four-way blend is skipped.
   `skinIndex` holds (bone, iris x, iris y, is iris), the middle two in thousandths, and only on
   the Tuner's lens and the front of the marble; the last is -1 on what of the Tuner is his to have done over. A bone's matrix has a spare row that
   is always 0, 0, 0, 1: its first slot carries how far that part has dulled. */
const PLACE = {
  '#include <skinbase_vertex>': 'mat4 part = getBoneMatrix(skinIndex.x);',
  '#include <skinnormal_vertex>': 'objectNormal = mat3(part)*objectNormal;',
  '#include <skinning_vertex>': 'transformed = (part*vec4(transformed, 1.)).xyz;',
};
const swap = (code, changes) => {
  for (const [was, now] of Object.entries(changes)) code = code.replace(was, now);
  return code;
};

const PAINT = /* glsl */ `
#include <common>
varying vec4 vPart;
uniform vec3 sky, irisAt;
uniform vec4 irisTurn, lids, star;
uniform float pool, wide;
uniform vec2 gaze;
uniform float edge, front, flash, stare;
varying vec3 vAt;
uniform vec4 coat;`;

/* What you have had your brass done over in (shared/finishes.js): the last number says how. Only what is marked for it, and of that only what
   is brass in the picture: screws, felt and copper stay as they are. How light or dark the metal was there is kept, for its wear. */
const COAT = /* glsl */ `
float coated = coat.w > .5 && vPart.w < -.5 ? smoothstep(1.3, 2.2, diffuseColor.r/max(diffuseColor.b, .004)) : 0., fleck = 0.;
if (coated > 0.) {
  float worn = clamp(dot(diffuseColor.rgb, vec3(.3, .6, .1))/.34, .3, 1.35);
  vec3 to = coat.rgb*worn;
  if (coat.w > 1.5 && coat.w < 2.5) {
    float grain = sin(vAt.y*31. + 2.2*sin(vAt.z*7. + vAt.x*5.)) + .6*sin(vAt.y*83. + vAt.z*11.);
    to *= 1.05 + .55*grain;
  } else if (coat.w > 2.5 && coat.w < 3.5) {
    float out_ = length(vAt.yz)/.42;
    to = mix(to, vec3(.36, .035, .008)*worn, smoothstep(.4, .74, out_));
    to = mix(to, vec3(.012, .004, .003), smoothstep(.72, .98, out_));
  } else if (coat.w > 3.5 && coat.w < 4.5) {
    vec3 cell = floor(vAt*9. + .7*sin(vAt.zxy*13.));
    float turned = dot(normalize(vNormal), normalize(vViewPosition))*4. + fract(sin(dot(cell, vec3(12.99, 78.23, 37.72)))*437.5)*2.4;
    to *= .78 + .17*cos(turned + vec3(0., 2.1, 4.2));
  } else if (coat.w > 5.5) {
    vec3 cell = floor(vAt*46.);
    fleck = step(.9, fract(sin(dot(cell, vec3(12.99, 78.23, 37.72)))*437.5)*(.86 + .3*smoothstep(.45, -.25, vAt.y)));
    to = mix(to, vec3(1., .62, .16), fleck);
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, to, coated);
}`;
/* Polished metal is rubbed a little brighter; wood, shell and lacquer are under a clear coat, and no metal at all. */
const SMOOTH = 'if (coated > 0.) roughnessFactor = mix(roughnessFactor, coat.w < 1.5 ? .24 : .16 + .2*fleck, coated);';
const METALLIC = 'if (coated > 0.) metalnessFactor = mix(metalnessFactor, coat.w < 1.5 ? 1. : fleck, coated);';

/* The lens is one painted disc behind glass. Bending where it is read from turns the eye and opens its pupil; two brass
   shutters close over it. lids: top edge, bottom edge (both -1..1 up the disc), slant, pupil. */
const EYE = /* glsl */ `
#ifdef USE_MAP
vec2 readAt = vMapUv; float lid = 0., under = 1.;
if (vPart.w > .99) {
  vec2 d = vPart.yz; float arc = sqrt(max(0., 1. - d.x*d.x)), y = d.y + lids.z*d.x, soft = fwidth(y);
  vec2 p = d - gaze*(1. - dot(d, d)); p *= pow(clamp(length(p), .02, 1.), lids.w - 1.); p /= max(1., length(p));
  readAt = irisAt.xy + mat2(irisTurn.xy, irisTurn.zw)*p*.93; // short of the rim, which is on another part of the sheet
  float top = lids.x*arc - y, bottom = y - lids.y*arc;
  lid = 1. - smoothstep(-soft, soft, min(top, bottom)); under = mix(.25, 1., smoothstep(0., .4, top));
}
vec4 sampledDiffuseColor = textureGrad(map, readAt, dFdx(vMapUv), dFdy(vMapUv));
sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb*under, vec3(.50, .29, .10)*(.55 + .45*under), lid);
diffuseColor *= sampledDiffuseColor;
#endif
${COAT}
diffuseColor.rgb *= 1. - .58*vPart.x;`;

/* A slit opens in the front of the glass when it has you in mind. */
const SLIT = /* glsl */ `
#include <map_fragment>
if (vPart.w > .99 && stare > 0.) {
  vec2 d = vPart.yz; float wide = .24*stare*max(0., 1. - d.y*d.y/.55), off = abs(d.x) - wide, inside = 1. - smoothstep(-.03, .03, off);
  float near = step(d.y*d.y, .55)*stare;
  diffuseColor.rgb = mix(diffuseColor.rgb + vec3(1.1, .62, .08)*near*exp(-max(off, 0.)*8.), vec3(.004), inside*near);
}
diffuseColor.rgb *= 1. - .58*vPart.x;`;

const GLOW = /* glsl */ `
float facing = max(dot(normal, normalize(vViewPosition)), 0.), awake = 1. - vPart.x;
outgoingLight -= .6*vPart.x*reflectedLight.indirectSpecular;`;

/* You carry a little light of your own: a cool edge from the window, a warm one from the lamp, and lamplight coming back
   up off the spruce. The metronome stands with its back to the lamp, so the lit floor in front of it shows you its face. */
const BODY = /* glsl */ `${GLOW}
#ifdef USE_MAP
outgoingLight -= .65*step(.99, vPart.w)*(1. - lid)*reflectedLight.indirectSpecular; // the room in the lens would grey its pupil
#endif
vec3 toSky = normalize((viewMatrix*vec4(sky, 0.)).xyz), toLamp = normalize((viewMatrix*vec4(-.45, .8, -.35, 0.)).xyz);
float thin = pow(1. - facing, 3.6)*smoothstep(.02, .22, facing)*1.3;
outgoingLight += awake*edge*(vec3(.52, .72, 1.)*thin*smoothstep(-.1, .8, dot(normal, toSky))*1.9
  + diffuseColor.rgb*(vec3(1., .8, .55)*(.04 + .16*max(dot(normal, toLamp), 0.)) + diffuseColor.rgb*vec3(1., .72, .42)*.3*facing));
outgoingLight += diffuseColor.rgb*vec3(1., .74, .46)*front*facing;
outgoingLight += flash*vec3(1., .74, .46)*(diffuseColor.rgb*(.25 + .75*facing) + .35*pow(1. - facing, 2.));
${HOUSE}
#include <opaque_fragment>`;

/* Light goes in on the lamp's side and comes out coloured on the other; the surface itself takes only a small highlight. */
const GLASS = /* glsl */ `${GLOW}
vec3 eye = normalize(vViewPosition), lamp = normalize((viewMatrix*vec4(-.42, .83, -.37, 0.)).xyz);
float through = pow(max(dot(normal, normalize(eye*.7 - lamp)), 0.), 1.6), into = max(dot(normal, lamp), 0.);
vec3 body = diffuseColor.rgb*diffuseColor.rgb*(vec3(1., .84, .62)*(.16 + .30*into + 2.1*through))*mix(.35, 1., facing);
vec3 shine = reflectedLight.directSpecular + reflectedLight.indirectSpecular; shine = 2.4*shine/(shine + 1.8);
outgoingLight = body + shine + flash*vec3(1., .82, .6)*(.25 + .7*pow(1. - facing, 2.));
${HOUSE}
#include <opaque_fragment>`;

function asParts(shader) {
  shader.vertexShader = swap(shader.vertexShader, {
    '#include <common>': '#include <common>\nvarying vec4 vPart;',
    ...PLACE,
    '#include <begin_vertex>': '#include <begin_vertex>\nvPart = vec4(part[0][3], skinIndex.yz/1000., skinIndex.w);',
  });
}
function asBody(shader) {
  asParts(shader);
  shader.vertexShader = swap(shader.vertexShader, {
    'varying vec4 vPart;': 'varying vec4 vPart;\nvarying vec3 vAt;',
    '#include <begin_vertex>': 'vAt = position;\n#include <begin_vertex>',
  });
  Object.assign(shader.uniforms, RIM_LIGHT, this.userData.dials);
  shader.fragmentShader = swap(shader.fragmentShader, {
    '#include <common>': PAINT,
    '#include <map_fragment>': EYE,
    '#include <roughnessmap_fragment>':
      '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .42, lid);\n' + SMOOTH,
    '#include <metalnessmap_fragment>':
      '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, .9, lid);\n' + METALLIC,
    '#include <opaque_fragment>': BODY,
  });
}
function asGlass(shader) {
  asParts(shader);
  Object.assign(shader.uniforms, RIM_LIGHT, this.userData.dials);
  shader.fragmentShader = swap(shader.fragmentShader, {
    '#include <common>': PAINT,
    '#include <map_fragment>': SLIT,
    '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\nroughnessFactor = max(roughnessFactor, .2);',
    '#include <opaque_fragment>': GLASS,
  });
}

/** Every material has a glow map, if only a black one, so that the metronome's ruby doesn't need a program of its own. */
const DARK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
DARK.needsUpdate = true;

/** A character's own copy of a modelled material, with its dials in `dials`. */
export function characterMaterial(from, { glass = false, edge = 0, front = 0, bright = 1 } = {}) {
  const m = from.clone();
  m.color.multiplyScalar(bright);
  m.emissive.set('#ffffff');
  m.emissiveMap ||= DARK;
  m.userData.dials = {
    edge: { value: edge },
    front: { value: front },
    flash: { value: 0 },
    stare: { value: 0 },
    irisAt: { value: new THREE.Vector3() },
    irisTurn: { value: new THREE.Vector4() },
    lids: { value: new THREE.Vector4(1, -1, 0, 1) },
    gaze: { value: new THREE.Vector2() },
    coat: { value: new THREE.Vector4() },
  };
  if (glass) {
    m.envMapIntensity = 0.45;
    m.side = THREE.FrontSide;
  }
  m.shadowSide = THREE.DoubleSide; // for all, or the shadow pass would need a second program
  m.onBeforeCompile = glass ? asGlass : asBody;
  return m;
}

/** What the lamp's shadow sees of them: shared by all. */
export const SHADOW_MATERIAL = new THREE.MeshDepthMaterial();
SHADOW_MATERIAL.onBeforeCompile = shader => {
  shader.vertexShader = swap(shader.vertexShader, PLACE);
};
