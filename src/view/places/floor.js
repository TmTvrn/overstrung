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
  bouts: 12,
  scroll: 13,
  case: 14,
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

  /** The northern lights: a curtain that stands on a line across the floor, looked through at eight heights. The line is the one in
      sim/places/case.js. place.y: its own clock; place.z: where it has got to; also.x: how it is folded. */
  float hangs(float x){ return place.z + sin(x*.34 + place.y*.8 + also.x)*1.3 + sin(x*.85 - place.y*1.3)*.4; }
  float wash(float x, float z){ float e = (z - hangs(x))/2.6; return exp(-e*e); }
  vec3 aurora(vec2 p, vec2 lean){
    vec3 sum = vec3(0.);
    for (int i = 0; i < 9; i++) { float h = .05 + (float(i) + hash1(p*91.))*.44; vec2 q = p + lean*h; float e = (q.y - hangs(q.x))/(.26 + h*.05); if (e*e > 9.) continue;
      float k = h/4., ray = vnoise(vec2(q.x*1.5 + place.y*.7, place.y*.35)), fine = vnoise(vec2(q.x*7. - place.y*1.1, 3.));
      sum += exp(-e*e)*(.20 + 1.25*ray*ray)*(.45 + .95*fine*fine)*(1. - k)*mix(vec3(.10, .86, .26), vec3(.55, .10, .60), smoothstep(.25, .95, k + .25*fine)); }
    return sum*.55;
  }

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
    } else if (place.x == ${KIND.bouts}.) { // doing: how far down the hair is; how far it has been drawn; half its width; how hard it is going
      if (doing.x < .004) return;
      float e = abs(off.x), up = 1. - doing.x; vec2 q = p + vec2(.55, .0)*up*2.2; float f = abs(q.x - mid.x);
      tone *= 1. - (.30 + .34*doing.x)*smoothstep(doing.z + .25 + up*1.3, doing.z - .10 - up*.5, f)*smoothstep(0., .25, doing.x); // its shadow, sharper the nearer
      float down1 = smoothstep(.86, 1., doing.x); if (down1 <= 0.) return;
      // a hundred and fifty hairs, with rosin in them that shows which way they go
      float along = p.y - doing.y, hair = vnoise(vec2(off.x*34., along*.35)), rosin = vnoise(vec2(off.x*9., along*.9) + vnoise(p*7.)*.8), edge = smoothstep(doing.z, doing.z - .05, e);
      vec3 ivory = vec3(.62, .53, .37)*(.55 + .6*hair)*(1. - .35*pow(e/doing.z, 4.)) + vec3(.22, .20, .16)*smoothstep(.45, 1., rosin);
      over = vec4(ivory, 1.)*edge*down1*.94;
      // and dust of it, blown out at either side
      float dust = smoothstep(1.5, 0., e - doing.z)*step(doing.z, e)*smoothstep(.45, .9, vnoise(vec2(p.x*2.2 - sign(off.x)*t*1.6, along*1.3))); over += vec4(vec3(.80, .74, .62), 1.)*dust*.30*doing.w*down1;
    } else if (place.x == ${KIND.scroll}.) { // doing: how wet it is; how far the ice has got; how much of it is left
      float a = vnoise(p*1.4 + t*.25), b = vnoise(p*2.9 - vec2(t*.5, t*.2) + a);
      if (doing.x > .004) { float run = smoothstep(.36, .62, a + .45*doing.x - .1)*doing.x; at = p + (vec2(a, b) - .5)*.34*run; tone *= mix(vec3(1.), vec3(.62, .72, .80) + .75*pow(1. - abs(b*2. - 1.), 9.), run); wet = run*3.4; }
      if (doing.z > .004) {
        float ragged = (vnoise(p*1.7) - .5)*2.6 + (vnoise(p*6.) - .5)*.9, back = doing.y - d + ragged, in1 = smoothstep(-.05, .15, back)*doing.z;
        float an = atan(off.y, off.x), fern = pow(1. - abs(vnoise(vec2(an*17., d*.8 + vnoise(p*2.4)*1.6))*2. - 1.), 6.);
        tone = mix(tone, vec3(.50, .68, .92), in1*.82); wet = mix(wet, 6.5, in1);
        float front = smoothstep(-.1, .1, back)*exp(-max(back, 0.)*.62), rime = max(front*(.35 + .9*fern), .16*fern*smoothstep(.5, .75, a))*doing.z;
        over = vec4(vec3(.70, .86, 1.), 1.)*clamp(rime, 0., .92); }
    } else if (place.x == ${KIND.case}.) { // doing: how dark, how much of the lights, how much snow lies there, how far the shadow of the lid has come
      float rim = -2.5 + sin(p.x*.7)*.35, lump = vnoise(p*1.3 + 5.)*.7 + vnoise(p*4.1)*.3;
      tone *= 1. - .62*smoothstep(.5, -.7, p.y - mix(-8.5, rim, doing.w))*smoothstep(0., .2, doing.w);
      tone *= mix(vec3(1.), vec3(.30, .36, .54), doing.x);
      if (doing.z > .004) { float deep = (rim - p.y)*.55 + (lump - .5)*1.6, in1 = smoothstep(.0, .22, deep - (1. - doing.z)*4.2);
        float lit = clamp(.80 + .75*(vnoise(p*1.3 + 5.) - vnoise(p*1.3 + 4.72)) + .30*(vnoise(p*4.1 + .2) - vnoise(p*4.1)), .5, 1.1); lit *= .55 + .45*smoothstep(.1, .9, deep - (1. - doing.z)*4.2); over = vec4(vec3(.62, .72, .90)*lit*(.8 + .3*lump)*mix(1., .42, doing.x), 1.)*in1*.96; }
      if (doing.y > .004) over.rgb += doing.y*(aurora(p, lean) + tone*wash(p.x, p.y)*vec3(.12, .62, .26));
    }
  }
  /** The rest of the room, while a floor is at it. on: where in the picture. */
  void roomDoes(vec3 p, vec2 on, inout vec3 c){
    if (place.x == ${KIND.bouts}.) { // the stove is lit, and draws
      float draw = .82 + .30*vnoise(vec2(place.w*3.1, 1.)) + .12*vnoise(vec2(place.w*11., 7.)); c *= mix(1., draw, smoothstep(9., 3., distance(p.xz, vec2(-7., -14.))));
    } else if (place.x == ${KIND.scroll}.) { // what freezes the ice gets in at the edges of the picture too
      float k = also.x; if (k < .01) return;
      vec2 e = min(on, 1. - on)*vec2(1.78, 1.); float edge = min(e.x, e.y) + .18*max(0., .3 - max(e.x, e.y)), a = vnoise(on*vec2(23., 13.)), side = e.x < e.y ? on.y : on.x*1.78, fern = pow(1. - abs(vnoise(vec2(side*42. + a*2.4, edge*17. + a*3.))*2. - 1.), 4.), fine = pow(1. - abs(vnoise(on*vec2(210., 118.) + fern*2.)*2. - 1.), 3.); fern = max(fern, fine*.5);
      float in1 = smoothstep(.10*k, .0, edge + (a - .5)*.07)*k; c = mix(c, vec3(.42, .60, .80)*(.45 + .75*fern), in1*(.30 + .40*fern));
    } else if (place.x == ${KIND.case}.) {
      float sky = vnoise(vec2(p.x*.16 + p.z*.10 - place.w*.17, place.w*.11)), veil = vnoise(vec2(p.x*.55 - place.w*.32, p.z*.12 + 3.)); // they are up there all night, and the snow shows it
      c *= mix(vec3(1.), vec3(.55, 1.55, 1.2) + vec3(.5, 0., .5)*veil, smoothstep(.45, .85, sky)*(.35 + .65*veil)*.8);
      c *= mix(vec3(1.), vec3(.36, .42, .60), doing.x); c += doing.y*c*wash(p.x, p.z)*vec3(.5, 2.8, 1.5);
    }
  }`;
