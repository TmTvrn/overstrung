/** How the photograph is worn: what the lamp, the fires, the won ground and the applause do to it. backdrop.js hands it what it needs. */
import { PLACE_FRAGMENT, PLACE_VERTEX } from '../places/floor.js';
import { FATHOM, SHORE } from '../won-ground.js';

const EXAGGERATE = 3.5; // the camera hardly moves; its effect on a glint is made this much larger
const WAVE = 30; // units a second the applause travels

export const VERTEX = /* glsl */ `
  uniform mat4 view; uniform vec4 applause; uniform float boards, hop; varying vec4 vOn; varying vec3 vP, vN;
  #include <common>
  #include <shadowmap_pars_vertex>
  ${PLACE_VERTEX}
  void main(){
    #include <beginnormal_vertex>
    #include <defaultnormal_vertex>
    #include <begin_vertex>
    #include <project_vertex>
    #include <worldpos_vertex>
    #include <shadowmap_vertex>
    vP = worldPosition.xyz; vN = mat3(modelMatrix)*normal; vOn = view*worldPosition;
    if (boards < .5 && place.x > 0.) gl_Position = projectionMatrix*viewMatrix*vec4(pressed(vP), 1.);
    // They hop as the applause reaches them, and take their paint along. What stands on the ground keeps its feet there.
    if (boards < .5 && applause.w > 0.) { float since = applause.z - distance(vP.xz, applause.xy)/${WAVE}.;
      if (since > 0.) { float out1 = smoothstep(.1, .7, max(abs(vP.x) - 13.3, abs(vP.z) - 8.5));
        gl_Position = projectionMatrix*viewMatrix*vec4(vP + vec3(0., out1*clamp(vP.y - .1, 0., 1.4)*.55*hop*applause.w*abs(sin(since*8.))*exp(-since*2.6), 0.), 1.); } }
  }`;

/** `fires`: how many flashes there can be at once. */
export const FRAGMENT = fires => /* glsl */ `
  uniform sampler2D photo, paint, mirror, won; uniform vec4 pool, star, applause, at[${fires}]; uniform vec3 tint[${fires}], lamp, home, shade, metal;
  uniform vec2 pixel; uniform float wide, boards, gloss, blaze, hush, lit, contest, clock, cheer; uniform vec2 span;
  varying vec4 vOn; varying vec3 vP, vN;
  #include <common>
  #include <packing>
  #include <bsdfs>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  // Marquetry for ground that is won, drawn in the lamplight that falls on it. deep: units in from the edge of its own piece.
  // The edge itself is brass, laid just outside, so that two pieces side by side share a plain seam: less than a texel can't be drawn.
  // Then two lines of brass with ebony between them, and inside those a lattice with a stud at every crossing.
  vec3 inlaid(vec3 c, float grey, float deep, float laid, float fresh){
    float aa = fwidth(deep) + .004, in1 = abs(deep - .36), in2 = abs(deep - .62);
    float brass = max(max(1. - smoothstep(.030, .030 + aa, in1), 1. - smoothstep(.016, .016 + aa, in2)), 1. - smoothstep(-aa, 0., deep));
    float ebony = smoothstep(.36, .36 + aa, deep)*(1. - smoothstep(.62 - aa, .62, deep));
    vec2 q = vec2(vP.x*.6 + vP.z, vP.x*.6 - vP.z)/1.3, w = fwidth(q) + .002, off = abs(q - floor(q + .5));
    float field = smoothstep(.84, .90, deep), stud = 1. - smoothstep(.075, .075 + w.x, max(off.x, off.y));
    float lace = max(1. - smoothstep(.007, .007 + w.x, off.x), 1. - smoothstep(.007, .007 + w.y, off.y));
    c *= mix(1., mix(.90, 1.10, mod(floor(q.x) + floor(q.y), 2.)), field*laid);
    c *= 1. - .72*ebony*laid;
    brass = max(brass, field*max(stud*.85, lace*.5));
    return mix(c, metal*(grey*2.1 + .02), brass*laid*.82) + metal*brass*fresh*1.6;
  }
  float shine(vec3 eye, vec3 L, vec3 N){ float h = max(dot(N, normalize(L + normalize(eye - vP))), 0.); h *= h; h *= h; h *= h; h *= h; h *= h; return h*h; }
  ${PLACE_FRAGMENT}
  uniform mat4 view;
  void main(){
    vec2 uv = vOn.xy/vOn.w*.5 + .5;
    // The floor may be up to something: then what is seen here is another bit of it, and in another light.
    vec3 tone = vec3(1.); vec4 over = vec4(0.); float wet = 0.; vec2 dx1 = dFdx(uv)*.66, dy1 = dFdy(uv)*.66; bool moved = boards > .5 && place.x > 0.;
    if (moved) { vec2 at1 = vP.xz; floorDoes(vP.xz, at1, tone, over, wet); if (at1 != vP.xz) { vec4 on1 = view*vec4(at1.x, vP.y, at1.y, 1.); uv = on1.xy/on1.w*.5 + .5; } }
    // Off its sides there is nothing. Off its top it folds back on itself (the texture wraps so), sinking into the dark.
    float inside = smoothstep(0., .006, min(min(uv.x, 1. - uv.x), uv.y))*(1. - .8*smoothstep(.985, 1.07, uv.y));
    vec3 c = (moved ? textureGrad(photo, uv, dx1, dy1) : texture2D(photo, uv, -.6)).rgb*tone, N = normalize(vN);
    if (boards < .5 && onPeg(vP)) { vec4 on1 = view*vec4(turnedPeg(vP), 1.); c = mix(c, textureGrad(photo, on1.xy/on1.w*.5 + .5, dx1, dy1).rgb, doing.y); }
    if (boards < .5 && place.x > 0.) roomDoes(vP, gl_FragCoord.xy*pixel, c);
    // What the lamp doesn't reach, the window and the room still do. Nothing here throws a shadow past the rim.
    if (abs(vP.x) < 13.4 && abs(vP.z) < 8.6) { SpotLightShadow S = spotLightShadows[0];
      c *= mix(shade, vec3(1.), getShadow(spotShadowMap[0], S.shadowMapSize, S.shadowIntensity, S.shadowBias, S.shadowRadius, vSpotLightCoord[0])); }
    // The work lamp follows you a little.
    vec2 o = (vP.xz - pool.xy)*vec2(.85,1.); c *= mix(1., mix(.74, 1.62, exp(-dot(o,o)*.11)), pool.w);
    // Somebody's entrance: the house goes down, and there is a pool of light where they are.
    if (star.w > 0.) {
      // Its edge is a lens's: sharp, with a breath of colour in it. A dark floor still has to show it, so some of it is simply light.
      float w = length(vP.xz - star.xy), inside = star.z*smoothstep(wide + .3, wide - .3, w), rim = star.z*exp(-pow((w - wide)*3.2, 2.));
      vec3 dark = c*vec3(.17, .18, .24), lime = c*vec3(1.95, 1.8, 1.55) + vec3(.032, .027, .02)*smoothstep(wide + .4, 0., w);
      c = mix(c, mix(dark, lime, inside) + dark*rim*vec3(1.6, .8, .3), star.w);
    }
    c = c*(1. - over.a) + over.rgb;
    float polish = gloss + wet;
    if (boards > .5) {
      // A floor to be won lies dull under its dust. What you have shut off is polished, and the shine runs out over it.
      if (contest > 0.) { vec2 w = texture2D(won, vP.xz/span*.5 + .5).rg; float deep = w.g*${(FATHOM + SHORE).toFixed(2)} - ${SHORE.toFixed(2)}, rim = fwidth(deep)*.7 + .002, mine = w.r*smoothstep(-.08 - rim, -.08 + rim, deep), edge = w.r*(1. - w.r)*4.*step(0., deep), grey = dot(c, vec3(.3,.6,.1));
        vec3 dull = mix(vec3(grey), c, .72)*vec3(.54,.55,.58), bright = mix(vec3(grey), c, 1.18)*(1.34 + .10*sin(vP.x*.55 + vP.z*.35 - clock*1.6));
        bright = inlaid(bright, grey, deep, smoothstep(.5, .95, w.r), edge);
        c = mix(c, mix(dull, bright, mine) + c*edge*1.5, contest); polish = mix(gloss, mix(gloss*.2, gloss + 1.4, mine), contest); }
      // Lacquer over the wood: a mirror one part in twenty clear, more at a slant.
      if (polish > 0.) { float slant = 1. - max(normalize(cameraPosition - vP).y, 0.); vec2 s = gl_FragCoord.xy*pixel;
        c += texture2D(mirror, vec2(1. - s.x, s.y)).rgb*polish*(.05 + .95*slant*slant*slant*slant*slant); }
    } else {
      // The photograph holds the glints as one eye saw them. Slide them along the metal to where yours sees them.
      float hot = smoothstep(.18, .9, max(c.r, c.g));
      if (hot > 0.) { vec3 L = normalize(lamp - vP), eye = home + (cameraPosition - home)*${EXAGGERATE.toFixed(1)};
        c *= 1. + hot*clamp((shine(eye, L, N) - shine(home, L, N))*2.2, -.5, 1.6); }
      // The house applauds: what already shines shines more, first beside you and then all the way to the back.
      if (applause.w > 0.) { float since = applause.z - distance(vP.xz, applause.xy)/${WAVE}.;
        if (since > 0.) c *= 1. + applause.w*min(since*8., 1.)*exp(-since*1.5)*(.6 + cheer*smoothstep(.04, .34, max(c.r, max(c.g, c.b)))); }
    }
    if (blaze > 0.) {
      vec3 lit = vec3(0.);
      for (int i=0;i<${fires};i++) { vec3 L = at[i].xyz - vP; float d2 = dot(L,L); lit += tint[i]*at[i].w/(1. + d2*.5)*max(dot(N,L*inversesqrt(d2))*.8+.2,0.); }
      c += lit*textureLod(paint, uv, 0.).rgb;
    }
    c *= mix(vec3(1.), vec3(.26,.28,.36), hush);
    gl_FragColor = vec4(squash(c*inside*lit), 1.);
  }`;
