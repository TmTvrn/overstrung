/** A few lines changed in three's own shading, for everything that is lit by it. Imported once, before any material is compiled. */
import * as THREE from 'three';

const chunk = THREE.ShaderChunk;
const swap = (name, from, to) => {
  const was = chunk[name];
  chunk[name] = was.replace(from, to);
  if (chunk[name] === was) throw new Error(`shading: three has changed its ${name}`);
};

/* Shadows. Four taps first: over most of the floor they agree, and that is that. Only where they don't is the edge worth eight more.
   Neighbouring taps share texels, so the edge is smooth without the usual sprinkle of noise.
   A negative radius asks for contact hardening: how far above the ground whatever blocks the lamp is, and so how soft its edge is.
   A comparing sampler won't say how deep a blocker is, but asking again from a little nearer the lamp tells near from far. */
const start = chunk.shadowmap_pars_fragment.indexOf('float getShadow( sampler2DShadow shadowMap'),
  end = chunk.shadowmap_pars_fragment.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', start);
if (start < 0 || end < 0) throw new Error('shading: three has changed its shadows');
chunk.shadowmap_pars_fragment =
  chunk.shadowmap_pars_fragment.slice(0, start) +
  /* glsl */ `
  #define TAP(at, z) texture(shadowMap, vec3(at, z))
  float getShadow(sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord) {
    vec3 p = shadowCoord.xyz/shadowCoord.w; p.z += shadowBias;
    vec2 off = abs(p.xy - .5); if (max(off.x, off.y) > .5 || p.z > 1.) return 1.;
    float soft = abs(shadowRadius), s = 0.; vec2 texel = 1./shadowMapSize, r = texel*soft;
    if (shadowRadius < 0.) {
      vec2 w = r*3.; float high = .25*(TAP(p.xy + w, p.z - .02) + TAP(p.xy - w, p.z - .02) + TAP(p.xy + vec2(w.x, -w.y), p.z - .02) + TAP(p.xy - vec2(w.x, -w.y), p.z - .02));
      r *= mix(3.2, .6, high); float a = interleavedGradientNoise(gl_FragCoord.xy)*PI2;
      for (int i = 23; i > 15; i--) s += TAP(p.xy + vogelDiskSample(i, 24, a)*r, p.z); // the outermost
      if (s < .01 || s > 7.99) return mix(1., s*.125, shadowIntensity);
      for (int i = 0; i < 16; i++) s += TAP(p.xy + vogelDiskSample(i, 24, a)*r, p.z);
      return mix(1., s/24., shadowIntensity);
    }
    #define RING(x, y) TAP(p.xy + vec2(x, y)*r, p.z) + TAP(p.xy - vec2(x, y)*r, p.z) + TAP(p.xy + vec2(-(y), x)*r, p.z) + TAP(p.xy - vec2(-(y), x)*r, p.z)
    s = RING(.85, .35);
    if (s > .01 && s < 3.99) s = (s + RING(.26, .57) + RING(.3, -.08))/3.;
    return mix(1., s*.25, shadowIntensity);
  }
  ` +
  chunk.shadowmap_pars_fragment.slice(end);

/* Flashes last a few frames. The rest of the time their four lights cost one comparison each. */
swap(
  'lights_fragment_begin',
  /(pointLight = pointLights\[ i \];)([^]*?RE_Direct\([^;]*;)/,
  '$1\n\t\tif ( max( pointLight.color.r, pointLight.color.g ) > 0.0 ) {$2 }',
);

/* Gold lights whatever comes near it. The lamp falls on the inside of the right and front rim, so that is where the warmth comes from. */
swap(
  'lights_pars_begin',
  'uniform bool receiveShadow;',
  /* glsl */ `uniform bool receiveShadow;
  vec3 rimLight(vec3 p, vec3 n) {
    vec4 far = max(vec4(12. - p.x, 7. - p.z, 12. + p.x, 7. + p.z), 0.);
    far.w = min(far.w, max(8. - dot(p.xz, vec2(.549, -.836)), 0.));
    vec4 near = exp(far*-.75)*max(vec4(n.x, n.z, -n.x, -n.z)*.85 + .15, 0.)*vec4(1.5, 1.2, .45, .6);
    return vec3(1., .60, .20)*(near.x + near.y + near.z + near.w)*exp(-max(p.y - .8, 0.)*.7);
  }`,
);
swap(
  'lights_fragment_begin',
  'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );',
  /* glsl */ `vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
  irradiance += rimLight( ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz, ( vec4( geometryNormal, 0.0 ) * viewMatrix ).xyz );`,
);

/* Antialiasing averages light before film has squashed it, so a glint six times brighter than white wins over everything it shares a
   pixel with: silhouettes come out as dotted lines and a taut string twinkles. So the scene is drawn already squashed. Up to .8 nothing
   changes; six times white, where film has long had enough, becomes 1.49. The film stretches it out again once the samples are one. */
export const HOTTEST = 6;
chunk.common += /* glsl */ `
vec3 squash(vec3 c) { float m = max(max(c.r, c.g), c.b); return m > .8 ? c*(1.6 - .64/min(m, ${HOTTEST.toFixed(1)}))/m : c; }`;
export const STRETCH = /* glsl */ `
vec3 stretch(vec3 c) { float m = max(max(c.r, c.g), c.b); return m > .8 ? c*.64/(m*(1.6 - min(m, ${(1.6 - 0.64 / HOTTEST).toFixed(4)}))) : c; }`;
swap(
  'opaque_fragment',
  'gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
  'gl_FragColor = vec4( squash( outgoingLight ), diffuseColor.a );',
);
