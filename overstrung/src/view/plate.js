/** The set is a photograph worn by its own geometry. It takes live shadows, and flashes light its bare paint. */
import * as THREE from 'three';

export const LIGHTS = 4;
export function photographed() {
  return new THREE.ShaderMaterial({
    lights: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.lights,
      {
        photo: { value: null },
        paint: { value: null },
        view: { value: new THREE.Matrix4() },
        top: { value: 4 },
        gamma: { value: 2.6 },
        dim: { value: 1 },
        pool: { value: new THREE.Vector4(0, 0, 0, 0) },
        at: { value: Array.from({ length: LIGHTS }, () => new THREE.Vector4(0, 1, 0, 0)) },
        tint: { value: Array.from({ length: LIGHTS }, () => new THREE.Color()) },
      },
    ]),
    vertexShader: /* glsl */ `
      uniform mat4 view; varying vec4 vUv4; varying vec3 vP, vN;
      #include <common>
      #include <shadowmap_pars_vertex>
      void main(){
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <project_vertex>
        #include <worldpos_vertex>
        #include <shadowmap_vertex>
        vP = (modelMatrix*vec4(position,1.)).xyz; vN = normalize(mat3(modelMatrix)*normal); vUv4 = view*vec4(vP,1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D photo, paint; uniform float top, gamma, dim; uniform vec4 pool; uniform vec4 at[${LIGHTS}]; uniform vec3 tint[${LIGHTS}];
      varying vec4 vUv4; varying vec3 vP, vN;
      #include <common>
      #include <packing>
      #include <bsdfs>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      void main(){
        vec2 uv = vUv4.xy/vUv4.w*.5 + .5, e = min(uv, 1.-uv); float inside = smoothstep(0.,.006,min(e.x,e.y));
        vec3 c = pow(texture2D(photo, uv).rgb, vec3(gamma))*top*dim, base = texture2D(paint, uv).rgb, N = normalize(vN), V = normalize(cameraPosition - vP);
        // What the lamp doesn't reach, the window and the room still do.
        c *= mix(vec3(.17,.20,.27), vec3(1.), getShadowMask());
        // The work lamp follows you a little.
        vec2 o = (vP.xz - pool.xy)*vec2(.85,1.); c *= mix(1., mix(.74, 1.62, exp(-dot(o,o)*.11)), pool.w);
        for (int i=0;i<${LIGHTS};i++) if (at[i].w > 0.) { vec3 L = at[i].xyz - vP; float d2 = dot(L,L); L *= inversesqrt(d2); float a = at[i].w/(1. + d2*.5);
          c += tint[i]*a*(base*max(dot(N,L)*.8+.2,0.) + pow(max(dot(N,normalize(L+V)),0.),40.)*.12); }
        gl_FragColor = vec4(c*inside, 1.);
      }`,
  });
}
