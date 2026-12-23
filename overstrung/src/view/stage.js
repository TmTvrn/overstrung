/** Everything on screen that isn't lettering. `pose` works out the picture from the game's state; `render` takes it. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ARENA, CAMERA, HEIGHT } from '../sim/arena.js';
import { TAU, Spring, chance, clamp, damp, lerp, smooth } from './util.js';
import { Film } from './film.js';
import { LIGHTS, photographed } from './plate.js';
import { Strings } from './strings.js';
import { Fx } from './fx.js';
import { Bodies } from './bodies.js';
import { Cast, EDGE, WHO, standIn } from './cast.js';

const KIT = new URL('../../kit/', import.meta.url).href,
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class Stage {
  constructor(canvas) {
    const r = (this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0, 0, 0);
    this.camera = new THREE.PerspectiveCamera(CAMERA.fov, CAMERA.aspect, 4, 160);
    this.film = new Film();
    this.dice = chance(11);
    const rand = () => this.dice();
    this.scene.environmentIntensity = 1.05;
    const L = (this.lamp = new THREE.SpotLight('#ffb366', 1393, 0, (Math.PI * 37) / 180, 0.85, 2));
    L.castShadow = true;
    L.shadow.mapSize.set(2048, 2048);
    L.shadow.radius = 3;
    L.shadow.bias = -0.0006;
    L.shadow.normalBias = 0.03;
    this.cold = new THREE.DirectionalLight('#6b99ff', 1);
    this.fires = Array.from({ length: LIGHTS }, () => new THREE.PointLight('#ff9a4a', 0, 0, 2));
    this.flashes = [];
    this.scene.add(L, L.target, this.cold, this.cold.target, ...this.fires);
    this.surface = photographed();
    this.set = new THREE.Group();
    this.scene.add(this.set);
    this.bodies = new Bodies(this.scene);
    this.fx = new Fx(this.scene, rand);
    this.strings = new Strings(this.scene, rand);
    this.cast = new Cast(this.scene, this.bodies, rand);
    this.bodies.onHit = (p, v) => {
      if (v > 5 && this.fx.p.length < 300) this.fx.smoke(p.x, p.z, 1, 0.8, 0.08, 0.28, 0.06);
    };
    this.eye = { x: 0, z: 0, zoom: 1.03 };
    this.back = new Spring(70, 11);
    this.kick = [new Spring(230, 15), new Spring(230, 15)];
    this.breath = new Spring(40, 6);
    this.flash = 0;
    this.sour = 0;
    this.clock = 0;
  }

  async load(progress = () => {}) {
    const tex = new THREE.TextureLoader(),
      gltf = new GLTFLoader().register(p => {
        p.textureLoader = tex;
        return { name: 'plain-pictures' };
      }); // as ordinary images: some hosts forbid the loader's usual fetch of blobs
    let done = 0;
    const tick = v => (progress(++done / (WHO.length + 5)), v);
    const picture = async (f, srgb = false) => {
      const t = await tex.loadAsync(KIT + f);
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      return tick(t);
    };
    const model = async who => {
      try {
        const g = await gltf.loadAsync(`${KIT}${who}.glb`);
        return tick(g.scene);
      } catch {
        return tick(standIn(who));
      }
    };
    const [info, ...models] = await Promise.all([
      fetch(`${KIT}set.json`)
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null),
      ...WHO.map(model),
    ]);
    WHO.forEach((w, i) => {
      this.cast.models[w] = models[i];
    });
    const u = this.surface.uniforms;
    let geo = [],
      key = { at: [-10.5, 20, -9.5], to: [-0.6, 0, 0.2] };
    const kit =
      info &&
      (await Promise.all([
        picture(info.photo.file),
        picture(info.paint.file, true).catch(() => null),
        picture(info.env.file).catch(() => null),
        gltf.loadAsync(`${KIT}set.glb`).then(tick),
      ]).catch(() => null));
    if (kit) {
      const [photo, paint, env, set] = kit;
      photo.anisotropy = 4;
      u.photo.value = photo;
      u.paint.value = paint || photo;
      u.top.value = info.photo.top;
      u.gamma.value = info.photo.gamma;
      if (env) this.sky(env, info.env);
      else this.room();
      set.scene.updateMatrixWorld(true);
      set.scene.traverse(o => {
        if (o.isMesh) geo.push({ g: o.geometry.applyMatrix4(o.matrixWorld), floor: o.name.startsWith('floor') });
      });
      key = info.key;
      this.lamp.color.setRGB(...key.color);
      this.lamp.intensity = (key.watts / (4 * Math.PI)) * 1.3; // a touch over the photograph's, so the living stand out from the furniture
      this.lamp.angle = (key.cone * Math.PI) / 180;
      this.lamp.penumbra = key.blend;
      const c = info.cold;
      this.cold.color.setRGB(...c.color);
      this.cold.position.set(...c.at);
      this.cold.target.position.set(...c.to);
      this.cold.intensity = (c.watts / Math.PI / 960) * 0.35;
      this.view(info.camera, info.photoFov);
    } else geo = this.mockSet();
    this.lamp.position.set(...key.at);
    this.lamp.target.position.set(...key.to);
    const d = this.lamp.position.distanceTo(this.lamp.target.position);
    this.lamp.shadow.camera.near = d * 0.5;
    this.lamp.shadow.camera.far = d * 1.7;
    this.strings.blur.material.uniforms.lamp.value.copy(this.lamp.position);
    this.strings.sun.lamp.value.copy(this.lamp.position);
    this.strings.sun.sky.value.copy(this.cold.position).sub(this.cold.target.position).normalize();
    EDGE.sky.value.copy(this.strings.sun.sky.value);
    for (const { g, floor } of geo) {
      if (!g.attributes.normal) g.computeVertexNormals();
      const m = new THREE.Mesh(g, this.surface);
      m.receiveShadow = true;
      m.castShadow = false;
      m.frustumCulled = false;
      m.renderOrder = floor ? -1 : -2;
      this.set.add(m);
    }
    this.cast.ready();
    this.frame({ mode: 'title', player: { x: 0, z: 0 }, strings: [], foes: [] }, 0);
  }
  view(c, fov) {
    const e = new THREE.PerspectiveCamera(fov, c.aspect, 1, 200);
    e.position.set(...c.at);
    e.lookAt(...c.to);
    e.updateMatrixWorld();
    this.surface.uniforms.view.value.multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse);
  }
  /** The room as the metal sees it. */
  sky(t, { top, gamma }) {
    const rt = new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, depthBuffer: false }),
      s = new THREE.Scene(),
      q = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          uniforms: { t: { value: t }, k: { value: new THREE.Vector2(top, gamma) } },
          depthTest: false,
          vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.,1.); }',
          fragmentShader:
            'uniform sampler2D t; uniform vec2 k; varying vec2 v; void main(){ gl_FragColor = vec4(pow(texture2D(t,v).rgb, vec3(k.y))*k.x, 1.); }',
        }),
      );
    q.frustumCulled = false;
    s.add(q);
    const r = this.renderer;
    r.setRenderTarget(rt);
    r.render(s, this.camera);
    r.setRenderTarget(null);
    rt.texture.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromEquirectangular(rt.texture).texture;
    pm.dispose();
    rt.dispose();
  }
  /** Until the photograph exists: a plain spruce floor, photographed here, so the rest of the path is the same. */
  room() {
    const room = new THREE.Scene(),
      glow = (c, k, w, h, p) => {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(w, h),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }),
        );
        m.position.set(...p);
        m.lookAt(0, 0, 0);
        room.add(m);
      };
    room.background = new THREE.Color(0.02, 0.015, 0.013);
    glow('#ffb366', 60, 4, 4, [-10, 20, -9]);
    glow('#6b99ff', 5, 14, 12, [19, 15, -20]);
    glow('#a8672a', 0.5, 40, 40, [0, -6, 0]);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(room, 0.02).texture;
    pm.dispose();
  }
  mockSet() {
    this.room();
    const shape = new THREE.Shape(ARENA.map(([x, z]) => new THREE.Vector2(x, -z))),
      floor = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2),
      around = new THREE.PlaneGeometry(70, 60).rotateX(-Math.PI / 2).translate(0, -0.4, 0),
      hall = new THREE.Scene();
    this.cold.position.set(19, 15, -20);
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#b9803f';
    g.fillRect(0, 0, 512, 512);
    const r = chance(3);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${70 + r() * 60},${35 + r() * 30},10,${r() * 0.35})`;
      g.fillRect(0, r() * 512, 512, 1 + r() * 2.5);
    }
    const wood = new THREE.CanvasTexture(c);
    wood.colorSpace = THREE.SRGBColorSpace;
    wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
    wood.repeat.set(0.08, 0.14);
    hall.add(
      new THREE.Mesh(floor, new THREE.MeshStandardMaterial({ map: wood, roughness: 0.45 })),
      new THREE.Mesh(around, new THREE.MeshStandardMaterial({ color: '#1c1310', roughness: 0.5 })),
    );
    const l = this.lamp.clone();
    l.castShadow = false;
    l.position.set(-10.5, 20, -9.5);
    hall.add(l, this.cold.clone());
    const cam = new THREE.PerspectiveCamera(
      (2 * Math.atan(Math.tan((CAMERA.fov * Math.PI) / 360) * 1.12) * 180) / Math.PI,
      CAMERA.aspect,
      1,
      200,
    );
    cam.position.set(...CAMERA.at);
    cam.lookAt(...CAMERA.to);
    const shot = new THREE.WebGLRenderTarget(1600, 900, { type: THREE.HalfFloatType, samples: 4 });
    this.renderer.setRenderTarget(shot);
    this.renderer.render(hall, cam);
    this.renderer.setRenderTarget(null);
    const u = this.surface.uniforms;
    u.photo.value = u.paint.value = shot.texture;
    u.top.value = 1;
    u.gamma.value = 1;
    this.view(CAMERA, cam.fov);
    return [{ g: floor, floor: true }, { g: around }];
  }

  /** Past about two million pixels nobody sees the difference, and small graphics chips feel it. */
  resize(w, h, dpr = 1) {
    dpr = Math.min(dpr, Math.max(1, Math.sqrt(2.1e6 / (w * h))));
    this.w = w;
    this.h = h;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.film.setSize(w, h, dpr);
    this.camera.aspect = w / h;
    this.fx.dust.material.uniforms.px.value = h * dpr;
  }
  reset() {
    this.dice = chance(11);
    this.bodies.clear();
    this.bodies.left = 0;
    this.fx.clear();
    this.strings.clear();
    this.cast.reset();
    this.flashes.length = 0;
    this.sour = this.flash = this.clock = 0;
    Object.assign(this.eye, { x: 0, z: 0, zoom: 1.03 });
    this.surface.uniforms.pool.value.set(0, 0, 0, 0);
    for (const s of [this.back, this.breath, ...this.kick]) s.x = s.v = 0;
  }
  /** Where a spot on the floor lands on the page. */
  onPage(x, z, y = HEIGHT) {
    const p = V(x, y, z).project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * this.w, y: (0.5 - p.y * 0.5) * this.h };
  }

  /** The same as fractions of the picture, for lettering that keeps its place. */
  project(x, y, z) {
    const p = V(x, y, z).project(this.camera);
    return [p.x * 0.5 + 0.5, 0.5 - p.y * 0.5];
  }

  light(x, z, power, life, color = '#ff9440', y = 1) {
    this.flashes.push({ x, y, z, power, life, age: 0, color: new THREE.Color(color) });
    if (this.flashes.length > LIGHTS) this.flashes.shift();
  }
  shove(dir, v) {
    this.kick[0].v += Math.cos(dir) * v;
    this.kick[1].v += Math.sin(dir) * v;
  }

  hear(e, W) {
    const fx = this.fx,
      dx = Math.cos(e.dir || 0),
      dz = Math.sin(e.dir || 0);
    this.strings.on(e, W);
    this.cast.on(e, W, fx);
    switch (e.type) {
      case 'fire':
        this.shove(e.aim + Math.PI, 0.6);
        fx.smoke(e.x, e.z, 3, 1.4, 0.1, 0.35, 0.07);
        break;
      case 'bite':
        fx.sparks(e.x, e.z, 11, 6, -Math.sign(e.x) * 0.4, -Math.sign(e.z) * 0.4);
        fx.smoke(e.x, e.z, 2, 0.8, 0.4, 0.3, 0.08);
        this.light(e.x, e.z, 1.6, 0.16);
        break;
      case 'cut':
        fx.sparks(e.x, e.z, 16, 8);
        this.light(e.x, e.z, 2.4, 0.2);
        break;
      case 'catch':
        fx.sparks(e.x, e.z, e.heavy ? 12 : 3, e.heavy ? 6 : 2.6);
        if (e.heavy) this.shove(Math.PI / 2, 2.5);
        break;
      case 'loose':
        this.shove(e.dir, 1.2 + e.power * 4.5);
        this.back.v += e.power * 1.5;
        if (e.power > 0.3) {
          fx.smoke(e.x, e.z, 5, 3 * e.power, 0.1, 0.5, 0.09);
          if (e.count) {
            fx.sparks(e.x, e.z, 5 + e.count * 2, 7, dx, dz);
            this.light(e.x, e.z, 2.2 * e.power, 0.2);
          }
        }
        break;
      case 'twang':
        fx.sparks(e.x, e.z, e.parry ? 20 : 7, e.parry ? 9 : 6);
        this.light(e.x, e.z, e.parry ? 3 : 1.3, e.parry ? 0.24 : 0.14);
        if (e.parry) this.shove(0, 1.5);
        break;
      case 'chord':
        this.breath.v += 0.9;
        {
          const c = W.cells[e.cell];
          if (c) {
            let x = 0,
              z = 0;
            for (const p of c.poly) {
              x += p[0] / c.poly.length;
              z += p[1] / c.poly.length;
            }
            this.light(x, z, 5, 0.7, '#ffb25e', 2);
          }
        }
        break;
      case 'dash':
        this.shove(e.dir, 2);
        fx.smoke(e.x, e.z, 7, 3, 0.1, 0.5, 0.09);
        break;
      case 'step':
        fx.smoke(e.x, e.z, 1, 0.5, 0.05, 0.2, 0.045);
        break;
      case 'spit':
        fx.smoke(e.x + dx * 1.2, e.z + dz * 1.2, 3, 1.2, 0.8, 0.25, 0.1);
        fx.sparks(e.x + dx * 1.2, e.z + dz * 1.2, 4, 4, dx, dz, 0.8);
        break;
      case 'snip':
        fx.sparks(e.x, e.z, 9, 6);
        this.light(e.x, e.z, 1.6, 0.14);
        break;
      case 'bump': {
        if (Math.abs(e.x) < 10.6 && Math.abs(e.z) < 5.6) {
          fx.smoke(e.x, e.z, e.heavy ? 9 : 6, e.speed * 0.32, 0.08, 0.45, 0.1);
          this.shove(Math.PI / 2, e.heavy ? 1.6 : 0.7);
          if (e.heavy) fx.splinters(e.x, e.z, 3, 3);
          break;
        }
        const n = clamp(e.speed / 14);
        fx.sparks(e.x, e.z, (3 + n * 9) | 0, 3 + n * 5, -Math.sign(e.x) * 0.3, -Math.sign(e.z) * 0.3);
        if (n > 0.8) fx.splinters(e.x, e.z, 3, 3);
        if (e.heavy) this.shove(0, n * 1.4);
        break;
      }
      case 'hit':
        fx.sparks(e.x, e.z, 8 + e.dmg * 4, 8, dx, dz, 1);
        this.shove(e.dir, 1 + e.dmg * 0.6);
        this.light(e.x, e.z, 2.2, 0.16, '#ffc080', 1.6);
        fx.smoke(e.x, e.z, 3, 2, 0.5, 0.35, 0.08);
        break;
      case 'die': {
        const big = e.kind === 'metronome';
        fx.smoke(e.x, e.z, big ? 26 : 9, big ? 6 : 3.6, 0.3, big ? 1.2 : 0.65, 0.12);
        fx.splinters(e.x, e.z, big ? 60 : 10, big ? 9 : 6, dx, dz);
        fx.sparks(e.x, e.z, big ? 50 : 16, 9, dx, dz, 1);
        this.shove(e.dir, big ? 8 : 3);
        this.light(e.x, e.z, big ? 9 : 4, big ? 0.9 : 0.3, '#ffb060', 2);
        break;
      }
      case 'hurt':
        this.sour = 1;
        this.shove(TAU * this.dice(), 6);
        fx.sparks(e.x, e.z, 14, 7);
        fx.smoke(e.x, e.z, 6, 3, 0.3, 0.5, 0.1);
        break;
      case 'mend':
        fx.sparks(e.x, e.z, 6, 3);
        this.light(e.x, e.z, 2.5, 0.6, '#ffb060', 1.4);
        break;
      case 'tick':
        this.shove(0, (e.side || 1) * 0.8);
        break;
      case 'open':
        fx.smoke(e.x, e.z + 2, 14, 4, 1, 0.7, 0.12);
        fx.splinters(e.x, e.z + 2, 16, 7, 0, 1);
        fx.sparks(e.x, e.z + 2, 26, 9, 0, 1, 2);
        this.light(e.x, e.z + 2.6, 6, 0.6, '#ffb060', 2);
        this.shove(Math.PI / 2, 6);
        break;
      case 'jam':
      case 'phase':
        this.shove(0, 4);
        break;
    }
  }

  frame(W, dt) {
    const e = this.eye,
      p = W.player,
      s = p.string && W.strings.find(s => s.id === p.string && s.mode === 'hold'),
      boss = W.foes.find(f => f.kind === 'metronome'),
      pull = s ? s.pull : 0,
      title = W.mode === 'title';
    // Frame what matters: you, your string, whoever is closest.
    let x = p.x,
      z = p.z,
      n = 1;
    if (s) {
      x += ((s.a[0] + s.b[0]) / 2) * 0.6;
      z += ((s.a[1] + s.b[1]) / 2) * 0.6;
      n += 0.6;
    }
    for (const f of W.foes) {
      const k = f === boss ? 0.8 : 1.6 / (2 + Math.hypot(f.x - p.x, f.z - p.z));
      x += f.x * k;
      z += f.z * k;
      n += k;
    }
    x /= n;
    z /= n;
    e.zoom = damp(
      e.zoom,
      title ? 1.15 : boss ? 0.955 + smooth(pull) * 0.05 : 1.045 + smooth(pull) * 0.085 + (W.mode !== 'play' ? 0.06 : 0),
      pull ? 2.6 : 1.9,
      dt,
    );
    const room = Math.max(0, 1.105 - 1 / e.zoom);
    e.x = damp(e.x, clamp(x * 0.42, -15.3 * room, 15.3 * room), 2.2, dt);
    e.z = damp(e.z, clamp(boss ? -1.2 : z * 0.42, -9.6 * room, 9.6 * room), 2.2, dt);
    this.clock += dt;
    const back = this.back.step(pull * 0.35, dt),
      kx = this.kick[0].step(0, dt),
      kz = this.kick[1].step(0, dt),
      br = this.breath.step(0, dt),
      t = this.clock,
      wide = Math.min(1, this.camera.aspect / CAMERA.aspect);
    const c = this.camera;
    c.fov = (2 * Math.atan(Math.tan((CAMERA.fov * Math.PI) / 360) / (e.zoom + br * 0.012) / wide) * 180) / Math.PI;
    const slack = Math.max(0.05, 1.112 - 1 / e.zoom),
      hold = (v, m) => m * Math.tanh(v / m),
      ox = clamp(e.x + hold(kx, 0.45) + Math.sin(t * 0.31) * 0.05, -15.3 * slack, 15.3 * slack),
      oz = clamp(e.z + hold(kz, 0.4), -9.6 * slack, 9.6 * slack);
    c.position.set(
      CAMERA.at[0] + ox + Math.sin(t * 0.21) * 0.12,
      CAMERA.at[1] + back * 0.5 + br * 0.2,
      CAMERA.at[2] + oz + back * 0.4,
    );
    c.up.set(hold(kx, 0.45) * 0.008, 1, 0);
    c.lookAt(CAMERA.to[0] + ox, CAMERA.to[1], CAMERA.to[2] + oz);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    // Never lose more than half of the near rim.
    const low = V(ox, 0.85, 7.85).project(c).y;
    if (low < -1) {
      c.position.z += ((-1 - low) * 9.4) / e.zoom;
      c.updateMatrixWorld();
    }
    this.stay(c);
    const pool = this.surface.uniforms.pool.value;
    pool.set(damp(pool.x, p.x, 5, dt), damp(pool.y, p.z, 5, dt), 0, 1);
  }

  /** However hard it is thrown about, the camera never looks past the edge of the photograph: ease back toward where it was taken until all four corners are on it. */
  stay(c) {
    const from = c.position.clone(),
      q = c.quaternion.clone(),
      lens = Math.tan((c.fov * Math.PI) / 360),
      u = this.surface.uniforms.view.value,
      home = (this.home ||= (() => {
        const h = new THREE.PerspectiveCamera();
        h.position.set(...CAMERA.at);
        h.lookAt(...CAMERA.to);
        return h;
      })()),
      rest = Math.tan((CAMERA.fov * Math.PI) / 360),
      p = new THREE.Vector4(),
      d = V();
    const at = k => {
      c.position.lerpVectors(home.position, from, k);
      c.quaternion.slerpQuaternions(home.quaternion, q, k);
      c.fov = (2 * Math.atan(lerp(rest, lens, k)) * 180) / Math.PI;
      c.updateProjectionMatrix();
      c.updateMatrixWorld();
    };
    // The set isn't flat, so ask at the floor and above and below it.
    const safe = () => {
      for (const x of [-1, 1])
        for (const y of [-1, 1])
          for (const h of [2.5, 0, -2.5]) {
            d.set(x, y, 0.5).unproject(c).sub(c.position);
            const t = (h - c.position.y) / d.y;
            p.set(c.position.x + d.x * t, h, c.position.z + d.z * t, 1).applyMatrix4(u);
            if (Math.max(Math.abs(p.x), Math.abs(p.y)) > 0.985 * p.w) return false;
          }
      return true;
    };
    at(1);
    if (safe()) return;
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 9; i++) {
      const k = (lo + hi) / 2;
      at(k);
      if (safe()) lo = k;
      else hi = k;
    }
    at(lo);
  }

  pose(W, dt) {
    const slow = W.hitstop > 0 ? dt * 0.12 : dt;
    this.frame(W, dt);
    this.fx.begin();
    for (const e of W.heard || W.events) this.hear(e, W);
    this.cast.pose(W, slow, this.fx);
    this.strings.hands = this.cast.hands();
    this.strings.pose(W, slow, this.camera);
    const p = W.player,
      v = Math.hypot(p.vx, p.vz);
    if (v > 3) this.bodies.shove(p.x, p.z, 1, p.vx, p.vz);
    for (const f of W.foes) if (Math.hypot(f.vx, f.vz) > 1.5) this.bodies.shove(f.x, f.z, f.r + 0.2, f.vx, f.vz);
    this.bodies.keep = W.mode === 'won' ? 60 : 8;
    this.bodies.step(slow);
    this.fx.pose(W, slow, this.camera, this.lamp.position);
    const u = this.surface.uniforms;
    let sum = 0;
    for (const f of this.flashes) f.age += slow;
    this.flashes = this.flashes.filter(f => f.age < f.life);
    for (let i = 0; i < LIGHTS; i++) {
      const f = this.flashes[i],
        k = f ? f.power * (1 - f.age / f.life) ** 2 : 0,
        l = this.fires[i];
      l.intensity = k * 9;
      if (f) {
        l.position.set(f.x, f.y, f.z);
        l.color.copy(f.color);
        u.tint.value[i].copy(f.color);
        u.at.value[i].set(f.x, f.y, f.z, k);
      } else u.at.value[i].w = 0;
      sum += k;
    }
    this.sour = damp(this.sour, W.mode === 'lost' ? 0.8 : 0, 2.2, dt);
    const g = this.film.grade.uniforms;
    g.time.value = this.clock;
    g.sour.value = this.sour;
    g.flash.value = Math.min(1, sum * 0.05);
    g.dim.value = 1;
  }
  render() {
    this.film.render(this.renderer, this.scene, this.camera);
  }
  draw(W, dt) {
    this.pose(W, dt);
    this.render();
  }
}
