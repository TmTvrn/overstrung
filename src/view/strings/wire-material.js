/** What the wire is made of: copper wound on steel, its shadow, and the blur it leaves in the eye when it rings. */
import * as THREE from 'three';
import { clamp } from '../../shared/math.js';
import { RADIUS, TUBE, WIRE } from './wire-geometry.js';

/** Turns of copper seen up close: round ridges with dark between, wrapping on a slant. */
function winding() {
  const w = 64,
    h = 16,
    bump = new Uint8Array(w * h * 4),
    tone = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = ((((x + 0.5) / w + (y + 0.5) / h) % 1) * 2 - 1) * 0.92,
        up = Math.sqrt(Math.max(0.05, 1 - (k * k) / 0.92)),
        l = Math.hypot(k, up),
        i = (y * w + x) * 4;
      bump.set([127.5 + (127.5 * k) / l, 127.5 + (20 * k) / 0.92, 127.5 + (127.5 * up) / l, 255], i);
      tone.fill(255 * clamp(0.62 + (1 - Math.abs(k / 0.92) ** 4) * 0.38), i, i + 3);
      tone[i + 3] = 255;
    }
  const picture = (d, srgb) => {
    const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { normalMap: picture(bump), map: picture(tone, true) };
}

const RUN = `#include <common>\n${WIRE}\n${TUBE}`;

/** `sun` holds the lamp's place and the window's direction; `looseEnds` the points of cut ends. */
export function wireMaterial(sun, looseEnds) {
  const m = new THREE.MeshStandardMaterial({
    metalness: 0.95,
    roughness: 0.27,
    ...winding(),
    normalScale: new THREE.Vector2(0.34, 0.34),
  });
  // A wound string is a bundle of tiny mirrors: where its length squares up to the lamp it flares white, and that place runs as you or it moves.
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, sun, { looseEnds });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `${RUN}\nvarying vec4 vAlong; varying vec3 vWp, vWn, vTint;`)
      .replace(
        '#include <uv_vertex>',
        'tube(position.xy, normal.xy); vMapUv = vNormalMapUv = tubeUv; vAlong = vec4(tubeT, pN.w); vWp = tubeAt; vWn = tubeN; vTint = tubeTint;',
      )
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = tubeN;')
      .replace('#include <begin_vertex>', 'vec3 transformed = tubeAt;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 lamp, sky; varying vec4 vAlong; varying vec3 vWp, vWn, vTint;',
      )
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vTint;')
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        vec3 wV = normalize(cameraPosition - vWp), wT = normalize(vAlong.xyz), wN = normalize(vWn), wL = normalize(lamp - vWp), H = normalize(wL + wV), C = normalize(sky + wV);
        // How squarely the length meets the light, and how squarely this side of it does.
        float ht = dot(wT, H), hn = max(dot(wN, normalize(H - wT*ht)), 0.), ct = dot(wT, C), cn = max(dot(wN, normalize(C - wT*ct)), 0.), turns = .1 + .9*diffuseColor.r/max(vTint.r, .01), lit = .35 + .65*max(dot(wN, wL), 0.);
        float tight = vAlong.w; vec3 pale = mix(vec3(1.,.50,.24), vec3(1.,.74,.52), tight);
        outgoingLight *= .5 + .5*tight; outgoingLight += turns*(pale*pow(hn, 5.)*(.05 + .38*tight)*exp(-ht*ht*.8) + vec3(1.,.72,.42)*pow(hn, 90.)*(.6 + 1.6*tight)*exp(-ht*ht*1.5) + vec3(1.,.93,.82)*pow(hn, 40.)*(3.5 + 4.*tight)*exp(-ht*ht*420.) + vec3(.66,.80,1.)*pow(cn, 14.)*.34*exp(-ct*ct*2.)) * vTint.r + diffuseColor.rgb*lit*(.10 + .25*tight);
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'wire';
  return m;
}

export function wireShadowMaterial(looseEnds) {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = s => {
    s.uniforms.looseEnds = looseEnds;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', RUN)
      .replace('#include <begin_vertex>', 'tube(position.xy, normal.xy); vec3 transformed = tubeAt;');
  };
  m.customProgramCacheKey = () => 'wire shadow';
  return m;
}

/** Densest at its two turning points, where a real string spends its time. */
export function blurMaterial(lamp, looseEnds) {
  return new THREE.ShaderMaterial({
    name: 'ringing',
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { lamp, looseEnds },
    vertexShader: /* glsl */ `
      ${WIRE}
      varying vec2 vI; varying vec3 vP;
      void main(){
        if (hum.x < .02 || fly.w >= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
        lay(); vec3 c, T; tread(position.x, c, T); float th = 3.14159265*position.x, w = hum.x*(.2*sin(th) + .75*mix(abs(sin(hum.y*th)), sin(th), hum.w));
        c += normalize(cross(T, normalize(cameraPosition - c)))*position.y*(w + ${RADIUS}); vI = vec2(position.y, w); vP = c; gl_Position = projectionMatrix*viewMatrix*vec4(c, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vI; varying vec3 vP; uniform vec3 lamp;
      void main(){
        float A = vI.y, v = vI.x, x = v*(A + ${RADIUS}); if (A < .02) discard;
        float a = min(1., ${((3 * RADIUS) / Math.PI).toFixed(4)}/sqrt(max(A*A - x*x, 0.) + ${(RADIUS * RADIUS).toFixed(4)}))*smoothstep(1., .9, abs(v)), rim = smoothstep(.72, .95, abs(v));
        gl_FragColor = vec4(vec3(1.,.43,.17)*(.30 + rim*.42)*(.45 + .75*normalize(lamp - vP).y), a*.9*smoothstep(.02, .14, A));
      }`,
  });
}
