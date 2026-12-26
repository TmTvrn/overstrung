/** What a floor does to its own photograph. A floor is one flat picture; here it is told that some of it is higher or lower than it was, or wet, or lit, and it
    works out what the camera would see of that. The backdrop's shader asks once for each pixel of the boards. One program for all of them, since another
    would be a stall, and a floor that is up to nothing costs one comparison. */
import * as THREE from 'three';

/** Which of them it is, for `place.x`. */
export const KIND = {
  keys: 1,
  drum: 2,
  pedals: 3,
  koa: 4,
  soundhole: 5,
  path: 6,
  cutaway: 7,
  trapeze: 8,
  concert: 9,
  shag: 10,
  pegs: 11,
};

/** Shared by everything the photograph is on.
      place   the kind, where (x, z), and a clock
      doing   four numbers of its own; also four more */
export const PLACE = {
  place: { value: new THREE.Vector4() },
  doing: { value: new THREE.Vector4() },
  also: { value: new THREE.Vector4() },
};

/** The middle pedal is part of the set, and has to go down with the paint still on it. */
export const PLACE_VERTEX = /* glsl */ `
  uniform vec4 place, doing;
  vec3 pressed(vec3 p){
    if (place.x != ${KIND.pedals}. || abs(p.x) > 2.1 || p.z > -4.2 || p.y < .55) return p;
    p.y -= doing.x*.62*smoothstep(-14., -5., p.z); return p;
  }`;

export const PLACE_FRAGMENT = /* glsl */ `
  uniform vec4 place, doing, also;
  float hash1(vec2 p){ p = fract(p*vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*37.); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f*(3. - 2.*f);
    return mix(mix(hash1(i), hash1(i + vec2(1., 0.)), f.x), mix(hash1(i + vec2(0., 1.)), hash1(i + 1.), f.x), f.y); }
  const vec2 LAMP = vec2(-.62, -.5); // where the light comes from, along the floor

  /** A chrome post, turned: the picture of its top is turned instead. Its slot looks the same after half a turn and what shines on it doesn't, so that
      fades back to how it was taken. doing: how far round, and how much of that is still to be seen. */
  vec3 turnedPeg(vec3 p){
    vec2 o = p.xz - place.yz; float c = cos(doing.x), s = sin(doing.x); return vec3(place.y + c*o.x + s*o.y, p.y, place.z - s*o.x + c*o.y); }
  bool onPeg(vec3 p){ return place.x == ${KIND.pegs}. && p.y > 1.98 && distance(p.xz, place.yz) < 1.22; }

  /** p: where the floor would be, flat. at: which bit of the floor is seen there now. tone: how it is lit. over: what is in front of it. wet: how it shines. */
  void floorDoes(vec2 p, inout vec2 at, inout vec3 tone, inout vec4 over, inout float wet){
    vec3 look = cameraPosition - vec3(p.x, 0., p.y); vec2 lean = look.xz/look.y; // so far to the side for every unit up
    vec2 mid = place.yz, off = p - mid; float t = place.w, d = length(off); vec2 way = off/max(d, .001);

    if (place.x == ${KIND.keys}.) { // doing: how far up (or down), half its width
      if (abs(doing.x) < .002) return;
      vec2 q = p + lean*doing.x; bool in0 = abs(off.x) < doing.y, in1 = abs(q.x - mid.x) < doing.y;
      if (in1 && (in0 || doing.x > 0.)) { at = q; tone *= 1. + doing.x*.16;
        float edge = doing.y - abs(q.x - mid.x); tone *= 1. + step(0., doing.x)*.5*smoothstep(.10, .03, edge)*min(doing.x*3., 1.); // the arris catches the lamp
        tone *= mix(1., smoothstep(0., .9, edge)*.45 + .55, clamp(-doing.x*1.4, 0., 1.)); }
      else if (in0) over = vec4(vec3(.095, .062, .036)*(.5 + .5*vnoise(p*vec2(9., 1.5))), 1.); // bare spruce, between the ivory and the next key
      else tone *= 1. - .45*clamp(abs(doing.x), 0., 1.)*smoothstep(1.1, 0., abs(off.x) - doing.y)*step(0., doing.x); // and its shadow
    } else if (place.x == ${KIND.drum}.) { // doing: how far out the ring is, how high, how deep the dent, and how taut it hums
      float back = d - doing.x, k = doing.y*exp(-back*back*2.6), after = doing.y*.55*exp(-(back + 1.7)*(back + 1.7)*3.), dent = -doing.z*exp(-d*d*.55);
      float h = k + after + dent, slope = -5.2*back*k - 6.*(back + 1.7)*after - 1.1*d*dent + doing.w*sin(d*7. - t*46.)*.5*exp(-d*.25);
      at = p + lean*h; tone *= max(.35, 1. + clamp(slope*dot(way, LAMP)*-.62, -.6, .85)); tone += vec3(.24, .17, .09)*k;
    } else if (place.x == ${KIND.pedals}.) { // doing: how far down it is; the swell: how far out, how strong
      float a = doing.x; if (a < .004 && doing.z < .004) return;
      float hum = sin(p.x*3.1 + sin(p.y*1.3)*1.4)*sin(t*34.) + sin(p.y*4.3 - t*3.)*.4, back = d - doing.y, ring = doing.z*exp(-back*back*.9);
      at = p + lean*(hum*.045*a + ring*.22); tone *= 1. + a*(.12*hum + .16) - 1.5*back*ring*dot(way, LAMP)*.8;
      over.rgb = vec3(1., .52, .17)*(ring*.15 + a*.03*smoothstep(6., 0., d)); // premultiplied: only light
    } else if (place.x == ${KIND.koa}.) { // place.z: how far up its front is. doing: how wet the wood is, up to where; which way it runs; half its width
      float bend = 2.6*pow(abs(off.x)/doing.w, 2.4), lap = (vnoise(p*1.1 + t*.35) - .5)*.9 + (vnoise(p*3.3 - t*.5) - .5)*.35;
      float deep = mid.y - bend + lap - p.y, was = doing.y - bend + lap*.6 - p.y;
      float damp1 = doing.x*smoothstep(-.1, .5, was); tone *= mix(vec3(1.), vec3(.60, .58, .60), damp1*.8); wet = damp1*2.2;
      if (deep > -.1) {
        vec2 run = vec2(0., t*(.4 + doing.z*.22)); float a = vnoise(p*1.25 - run), b = vnoise(p*2.1 + run*.6 + a*1.7);
        at = p + (vec2(a, b) - .5)*.55*smoothstep(0., 1.2, deep);
        float body = smoothstep(-.02, .12, deep), far = smoothstep(0., 5.5, deep);
        // light through it, in a net, as on the bottom of a pool
        float net = pow(1. - abs(b*2. - 1.), 7.)*.8 + pow(1. - abs(a*2. - 1.), 9.)*.5;
        tone = mix(tone, vec3(.50, .86, .92)*(1. - .35*far) + vec3(.34, .36, .26)*net, body);
        float lace = smoothstep(.52, .66, vnoise(p*3.4 - run*1.6) + .30*exp(-deep*1.1) - .06*deep) , front = smoothstep(.0, .08, deep)*exp(-pow(max(deep - .1, 0.)*2.3, 2.));
        float foam = clamp(front*1.1 + lace*.85*exp(-deep*.42), 0., 1.)*body;
        over = vec4(mix(vec3(.02, .23, .25)*(.35 + .5*far), vec3(.80, .86, .84), foam), 1.)*max(foam*.94, body*(.12 + .30*far));
        wet = mix(wet, 5., body*(1. - foam)); }
    } else if (place.x == ${KIND.soundhole}.) { // doing: how far it has risen, or sunk; how dark it is down there; how strong the wind is
      float r = 4.1, k = max(0., 1. - d*d/(r*r)), h = doing.x*k*k, slope = -4.*doing.x*k*d/(r*r);
      at = p + lean*h; tone *= clamp(1. - slope*dot(way, LAMP)*1.5 + .16*h, .2, 2.6);
      float gone = doing.y*exp(-d*d*.42); over = vec4(vec3(.012, .006, .004), 1.)*gone;
      // the grain of the wind over the wood
      float a = atan(off.y, off.x), blow = smoothstep(.62, .95, vnoise(vec2(a*9., d*.5 - t*doing.z*7.))); tone *= 1. + abs(doing.z)*blow*.30*smoothstep(12., 3., d);
    } else if (place.x == ${KIND.path}.) { // doing: how far down the lid is, how lit, half its width; also: the other lift, and where on it the light runs
      float half1 = doing.z; vec2 e = half1 - abs(off); float edge = min(e.x, e.y);
      vec2 e2 = half1 - abs(p - also.xy); float edge2 = min(e2.x, e2.y);
      float seam = smoothstep(.055, .02, abs(edge2)); tone *= 1. - .75*seam; tone *= 1. - .8*smoothstep(.06, .025, abs(edge));
      float brass = smoothstep(.05, .03, abs(edge + .14)), brass2 = smoothstep(.05, .03, abs(edge2 + .14)); tone += vec3(.9, .55, .18)*(brass*(.35 + 2.4*doing.y) + brass2*.35);
      float low = doing.x;
      if (edge > 0.) {
        vec2 q = p - lean*low; 
        if (max(abs(q.x - mid.x), abs(q.y - mid.y)) < half1) { at = q; tone *= mix(1., .16, smoothstep(0., 3.4, low)); }
        else { // the sides of the shaft: planks, and a lantern hung a little way down
          float sx = lean.x != 0. ? (off.x + half1*sign(lean.x))/lean.x : 99., sz = (off.y + half1*sign(lean.y))/lean.y, down1 = min(sx, sz);
          float along = sx < sz ? p.y : p.x - lean.x*down1; float plank = .75 + .25*step(.06, fract(along*1.25)) - .3*vnoise(vec2(along*5., down1*1.2));
          vec3 wood = vec3(.26, .11, .045)*plank*(sx < sz ? .7 : 1.); over = vec4(wood*(exp(-down1*.62)*1.1 + .9*exp(-pow((down1 - 1.5)*1.1, 2.))), 1.); }
        over.rgb += vec3(1., .5, .16)*.10*smoothstep(.4, 2.5, low); }
      over.rgb += vec3(1., .46, .15)*doing.y*(.16*smoothstep(3.6, 0., max(-edge, 0.))*step(edge, 0.) + .10*step(0., edge));
    } else if (place.x == ${KIND.cutaway}.) { // doing: how hard they draw; the last to go in or come out: at which, how lately
      for (int i = 0; i < 2; i++) { vec2 c = i == 0 ? mid : also.xy, o = p - c; o.y -= o.x*.08; float e = length(o/vec2(2.3, 1.05)), a = doing.x;
        if (e > 3.6) continue;
        float pull = a*exp(-e*1.15), turn1 = pull*(1.4 + .3*sin(t*2.)); vec2 s = vec2(-o.y*2.2, o.x/2.2)*turn1*.55; at += o*pull*.75 + s;
        float swirl = vnoise(vec2(atan(o.y*2.2, o.x)*2.6 + log(e + .15)*3.4 - t*1.8*float(1 - 2*i), log(e + .15)*2.2 + t*2.6));
        float dark = a*smoothstep(1.2, .5, e); over = mix(over, vec4(.008, .004, .003, 1.), dark);
        float flare = (i == 0 ? step(doing.y, .5) : step(.5, doing.y))*doing.z;
        over.rgb += vec3(1., .55, .20)*(a*(.30*swirl*swirl*smoothstep(2.9, 1.1, e)*smoothstep(.55, 1.15, e) + .30*exp(-pow((e - 1.1)*5.5, 2.))) + flare*exp(-e*e*.8)*.9); }
    } else if (place.x == ${KIND.trapeze}.) { // doing: which way it tips, and how far
      float k = doing.x, up = -k*p.x/14.; at = p + lean*up*.8; tone *= 1. + up*.62;
      // pearl does this when it is turned: a band of light runs down it
      float band = p.x + p.y*.35 + k*17.; tone += vec3(.42, .62, .60)*exp(-band*band*.10)*abs(k)*1.2*(.5 + vnoise(p*3.));
    } else if (place.x == ${KIND.concert}.) { // doing: how lit, how wide, and are you in it
      float w = doing.y, on1 = doing.x, in1 = smoothstep(w + .10, w - .16, d), rim = exp(-pow((d - w)*4.2, 2.)), lens = .82 + .18*vnoise(off*.9 + 7.) ;
      tone *= mix(vec3(1.), mix(vec3(.56, .54, .62), vec3(2.5, 2.1, 1.6)*(lens + .15*doing.z), in1), on1);
      over.rgb = on1*(vec3(1., .66, .30)*(.075 + .05*doing.z)*in1*lens + vec3(1., .42, .12)*rim*.22 + vec3(.5, .55, 1.)*.05*exp(-pow((d - w - .16)*7., 2.)));
    } else if (place.x == ${KIND.shag}.) { // doing: how much has gathered, how wide; where it went, how lately
      float a = doing.x; if (a > .004) { float w = doing.y, hair = vnoise(p*vec2(13., 7.) + vnoise(p*3.)*3.), crack = pow(1. - abs(vnoise(p*2.6 + floor(t*14.)*vec2(3.7, 1.9))*2. - 1.), 22.)*1.3;
        float in1 = exp(-pow(d/w, 2.)*1.4); tone *= 1. + a*in1*(hair - .25)*1.3; over.rgb = a*in1*(vec3(.30, .34, 1.)*(.16 + crack*.9) + vec3(.8, .3, 1.)*.10*hair); }
      if (doing.z > .004) { float e = length(p - also.xy); over.rgb += vec3(.55, .62, 1.)*doing.z*.7*exp(-e*e*.5); }
    } else if (place.x == ${KIND.pegs}.) { // doing: how far round, how much of it to see, how near it is to giving, which way it will go
      if (doing.z < .004 || d > 4.2) return;
      float a = atan(off.y, off.x)*doing.w - t*(1.5 + 5.*doing.z), dash1 = smoothstep(.25, .6, sin(a*7.)), track = exp(-pow((d - 2.75)*5., 2.));
      over.rgb = vec3(1., .55, .20)*doing.z*(track*(.10 + .55*dash1) + .10*smoothstep(3., 1.8, d));
    }
  }`;
