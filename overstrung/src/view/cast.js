/** The players: loads each one's parts by name and works out how they stand, lean, stumble and fall apart. */
import * as THREE from 'three';
import { HEIGHT, SIZE } from '../sim/arena.js';
import { TAU, Spring, clamp, damp, dampAngle, lerp, smooth, turn } from './util.js';

export const WHO = ['tuner', 'thimble', 'marble', 'scissors', 'metronome', 'bits'];
const E = new THREE.Euler(),
  Q = new THREE.Quaternion(),
  V = new THREE.Vector3(),
  B3 = new THREE.Box3();

/** Boxes and balls with the right names, for whatever hasn't been modelled yet. */
export function standIn(who) {
  const mat = (c, m = 1, r = 0.35) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r }),
    brass = mat('#c89a4a'),
    steel = mat('#8b929c'),
    silver = mat('#cfcdc8'),
    copper = mat('#c8743c'),
    wood = mat('#4a2512', 0, 0.45);
  const node = (name, parent, x = 0, y = 0, z = 0, ...parts) => {
      const o = parts[0] ? new THREE.Mesh(parts[0], parts[1]) : new THREE.Object3D();
      o.name = name;
      o.position.set(x, y, z);
      parent?.add(o);
      return o;
    },
    cyl = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n),
    box = (x, y, z) => new THREE.BoxGeometry(x, y, z),
    root = node('root');
  if (who === 'tuner') {
    node('foot', root, 0, 0, 0, cyl(0.16, 0.05, 0.44).translate(0, 0.22, 0), steel);
    const b = node('body', root, 0, 0.44, 0, box(1, 0.15, 0.3).translate(0, 0.1, 0), brass);
    for (const s of [1, -1])
      node(
        s > 0 ? 'armL' : 'armR',
        b,
        s * 0.5,
        0.11,
        0,
        cyl(0.15, 0.09, 0.48)
          .rotateZ((-s * Math.PI) / 2)
          .translate(s * 0.24, 0, 0),
        brass,
      );
    node('reel', b, 0, 0.52, 0, cyl(0.4, 0.4, 0.68, 32).rotateZ(Math.PI / 2), copper);
    node(
      'lens',
      b,
      0,
      0.46,
      0.3,
      cyl(0.3, 0.24, 0.3, 32)
        .rotateX(Math.PI / 2 - 0.45)
        .translate(0, 0.05, 0.12),
      brass,
    );
  }
  if (who === 'thimble') {
    node('pad', root, 0, 0.45, 0, cyl(0.38, 0.38, 0.18), wood);
    node('cup', root, 0, 0.6, 0, cyl(0.44, 0.6, 1.0, 32, 1, true).translate(0, 0.2, 0).rotateX(0.35), silver);
    [38, 90, 142, 218, 270, 322].forEach((d, i) => {
      const a = (d * Math.PI) / 180,
        l = node(
          `leg${i}`,
          root,
          Math.sin(a) * 0.37,
          0.44,
          Math.cos(a) * 0.37,
          box(0.06, 0.06, 0.6).rotateX(0.7).translate(0, -0.2, 0.25),
          steel,
        );
      l.rotation.y = a;
    });
  }
  if (who === 'marble') node('ball', root, 0, 0.75, 0, new THREE.SphereGeometry(0.75, 40, 28), mat('#2f7f6a', 0, 0.05));
  if (who === 'scissors') {
    for (const s of [1, -1])
      node(
        s > 0 ? 'bladeL' : 'bladeR',
        root,
        0,
        1.7,
        s * 0.06,
        box(0.3, 1.8, 0.08)
          .translate(s * -0.1, -0.8, 0)
          .toNonIndexed(),
        steel,
      );
  }
  if (who === 'metronome') {
    const b = node(
      'body',
      root,
      0,
      0,
      0,
      cyl(0.7, 2.2, 6, 4)
        .rotateY(Math.PI / 4)
        .translate(0, 3, 0),
      wood,
    );
    node('arm', root, 0, HEIGHT / SIZE.metronome, 0, box(0.12, 0.12, 1).translate(0, 0, 0.5), steel);
    node('weight', root, 0, HEIGHT / SIZE.metronome, 3, box(0.8, 0.5, 0.5), brass);
    node('key', b, 1.4, 2, 0, box(0.6, 0.5, 0.1), brass);
  }
  if (who === 'bits') {
    node('shot', root, 0, 0, 0, new THREE.IcosahedronGeometry(0.2, 3), steel);
    node('pin', root, 0, 0, 0, cyl(0.03, 0.03, 1.1, 8), steel);
    node('spring', root, 0, 0, 0, cyl(0.17, 0.17, 0.6), steel);
    node('gear', root, 0, 0, 0, cyl(0.36, 0.36, 0.09, 14), brass);
    node('chip', root, 0, 0, 0, box(0.2, 0.07, 0.9), wood);
  }
  return root;
}

const nod = (p, dt) => p.spring('nod', 220, 12).step(0, dt) * 0.05;

/** You carry a little light of your own: a cool edge from the window, a warm one from the lamp. */
export const EDGE = { sky: { value: new THREE.Vector3(0.6, 0.5, -0.6) }, edge: { value: 1 } };
function lit(m) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, EDGE);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 sky; uniform float edge;')
      .replace(
        '#include <opaque_fragment>',
        `
    vec3 eV = normalize(vViewPosition), eS = normalize((viewMatrix*vec4(sky, 0.)).xyz), eU = normalize((viewMatrix*vec4(-.45,.8,-.35, 0.)).xyz); float nv = max(dot(normal, eV), 0.), thin = pow(1. - nv, 3.6)*smoothstep(.02, .22, nv)*1.3;
    outgoingLight += edge*(vec3(.52,.72,1.)*thin*smoothstep(-.1,.8,dot(normal, eS))*1.9 + diffuseColor.rgb*(vec3(1.,.8,.55)*(.04 + .16*max(dot(normal, eU), 0.)) + diffuseColor.rgb*vec3(1.,.72,.42)*.3*max(dot(normal, eV), 0.)));   // the last term: lamplight coming back up off the spruce
    #include <opaque_fragment>`,
      );
  };
}

/** Light goes in on the lamp's side and comes out coloured on the other; the surface itself only takes a small highlight. */
function glass(m) {
  m.envMapIntensity = 0.45;
  m.side = THREE.FrontSide;
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = max(roughnessFactor, .2);',
      )
      .replace(
        '#include <opaque_fragment>',
        `
    vec3 gV = normalize(vViewPosition), gL = normalize((viewMatrix*vec4(-.42,.83,-.37,0.)).xyz); float nv = max(dot(normal, gV), 0.), out_ = pow(max(dot(normal, normalize(gV*.7 - gL)), 0.), 1.6), into = max(dot(normal, gL), 0.);
    vec3 body = diffuseColor.rgb*diffuseColor.rgb*(vec3(1.,.84,.62)*(.16 + .30*into + 2.1*out_) )*mix(.35, 1., nv), shine = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
    outgoingLight = body + 2.4*shine/(shine + 1.8);
    #include <opaque_fragment>`,
      );
  };
}

/** The metronome stands with its back to the lamp; the lit floor in front of it shows you its face. */
function fronted(m) {
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      'outgoingLight += diffuseColor.rgb*vec3(1.,.74,.46)*.12*max(dot(normal, normalize(vViewPosition)), 0.);\n#include <opaque_fragment>',
    );
  };
}

class Puppet {
  constructor(from, who) {
    this.who = who;
    this.root = new THREE.Group();
    this.model = from.clone(true);
    this.root.add(this.model);
    this.part = {};
    this.rest = {};
    this.skins = [];
    const skin = new Map();
    this.model.traverse(o => {
      if (o.name) {
        this.part[o.name] = o;
        this.rest[o.name] = { p: o.position.clone(), q: o.quaternion.clone() };
      }
      if (o.isMesh) {
        if (!skin.has(o.material)) {
          const m = o.material.clone();
          m.userData.color = m.color.clone();
          if (who === 'tuner') lit(m);
          if (who === 'marble') glass(m);
          if (who === 'metronome') fronted(m);
          skin.set(o.material, m);
        }
        o.material = skin.get(o.material);
        o.castShadow = o.receiveShadow = true;
      }
    });
    this.skins = [...skin.values()];
    // The foot stays in the dark under you.
    if (who === 'tuner')
      this.part.foot?.traverse(o => {
        if (o.isMesh) {
          o.material = o.material.clone();
          o.material.onBeforeCompile = () => {};
          o.material.color.multiplyScalar(0.45);
          o.material.envMapIntensity = 0.4;
        }
      });
    this.root.scale.setScalar(SIZE[who] || 1);
    this.s = {};
    this.walk = 0;
    this.face = null;
    this.x = null;
  }
  spring(n, k, c, x = 0) {
    return (this.s[n] ||= new Spring(k, c, x));
  }
  /** Turn and shift a part from how it was modelled. */
  put(name, rx = 0, ry = 0, rz = 0, x = 0, y = 0, z = 0) {
    const o = this.part[name],
      r = this.rest[name];
    if (!o) return;
    o.quaternion.copy(r.q).multiply(Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')));
    o.position.set(r.p.x + x, r.p.y + y, r.p.z + z);
  }
  /** A blow catches the light for a moment. */
  glint(k) {
    for (const m of this.skins) m.color.copy(m.userData.color).multiplyScalar(1 + k * 0.9);
  }
  has(n) {
    return !!this.part[n];
  }
}

const KEEP = new Set(['who', 'root', 'model', 'part', 'rest', 'skins', 'mid']); // everything else about a puppet belongs to one life

export class Cast {
  constructor(scene, bodies, rand) {
    this.scene = scene;
    this.bodies = bodies;
    this.rand = rand;
    this.models = {};
    this.foes = new Map();
    this.pool = {};
    this.fallen = null;
  }
  ready() {
    this.tuner = this.fresh('tuner');
  }
  fresh(who) {
    const p = this.pool[who]?.pop() || new Puppet(this.models[who], who);
    for (const k of Object.keys(p)) if (!KEEP.has(k)) delete p[k];
    p.s = {};
    p.walk = 0;
    p.x = null;
    p.face = null;
    p.kick = 0;
    p.mood = {};
    p.root.visible = true;
    p.root.rotation.set(0, 0, 0);
    p.root.position.set(0, -50, 0);
    this.scene.add(p.root);
    p.glint(0);
    return p;
  }
  retire(p) {
    this.scene.remove(p.root);
    (this.pool[p.who] ||= []).push(p);
  }
  reset() {
    for (const p of this.foes.values()) this.retire(p);
    this.foes.clear();
    this.retire(this.tuner);
    this.tuner = this.fresh('tuner');
    this.fallen = null;
  }

  on(e, W, fx) {
    const t = this.tuner;
    if (e.type === 'fire') {
      t.spring('squash', 300, 16).v += -5;
      t.spin = -46;
    }
    if (e.type === 'bite') t.spring('jolt', 260, 15).v += e.end === 'a' ? -3 : 3;
    if (e.type === 'catch') {
      t.spring('pitch', 170, 15).v += -1.6;
    }
    if (e.type === 'loose') {
      t.spring('pitch', 170, 15).v += 3 + e.power * 7;
      t.spring('squash', 300, 16).v += 2 + e.power * 3;
      t.spin = 14 * e.power;
    }
    if (e.type === 'hurt') {
      t.spring('jolt', 260, 15).v += 9;
      t.spring('pitch', 170, 15).v += -8;
      t.spring('look', 90, 7).v += 12;
    }
    const f = e.foe && this.foes.get(e.foe);
    if (!f) return;
    if (e.type === 'spit') f.spring('cup', 240, 13).v += -11;
    if (e.type === 'snip') f.spring('nod', 220, 12).v += 7;
    if (e.type === 'tick') f.spring('sway', 60, 7).v += e.side * 0.5;
    if (e.type === 'open') f.spring('sway', 60, 7).v -= 2.4;
    if (e.type === 'jam') f.spring('sway', 60, 7).v += 1.1;
    if (e.type === 'hit') {
      const a = e.dir - (f.face ?? 0);
      f.spring('hx', 210, 13).v += Math.cos(a) * 5.5;
      f.spring('hz', 210, 13).v += Math.sin(a) * 5.5;
      f.kick = 1;
    }
    if (e.type === 'die') this.collapse(f, e);
  }

  pose(W, dt, fx) {
    this.you(W, dt, fx);
    const seen = new Set();
    for (const f of W.foes) {
      let p = this.foes.get(f.id);
      if (!p) {
        this.foes.set(f.id, (p = this.fresh(f.kind)));
        p.id = f.id;
      }
      seen.add(f.id);
      const moved = p.x === null ? 0 : Math.hypot(f.x - p.x, f.z - p.z);
      p.dx = p.x === null ? 0 : f.x - p.x;
      p.dz = p.x === null ? 0 : f.z - p.z;
      if (moved < 2) p.walk += moved;
      p.pace = damp(p.pace || 0, dt > 0 ? Math.min(12, moved / dt) : p.pace || 0, 12, dt);
      p.x = f.x;
      p.z = f.z;
      p.face = f.face;
      p.kick = Math.max(0, p.kick - dt * 5);
      p.glint(p.kick ** 2);
      p.root.position.set(f.x, 0, f.z);
      p.root.rotation.set(0, Math.PI / 2 - (f.face || 0), 0);
      p.hx = p.spring('hx', 210, 13).step(0, dt);
      p.hz = p.spring('hz', 210, 13).step(0, dt);
      const drop = f.enter > 0 ? clamp(1 - f.enter / 0.8) : 1;
      if (drop === 1 && p.high) {
        p.spring('land', 260, 13).v -= 9;
      }
      p.high = drop < 1;
      p.up = drop < 1 ? 16 * (1 - drop * drop) : 0;
      p.land = p.spring('land', 260, 13).step(0, dt);
      this[f.kind]?.(p, f, W, dt, fx);
      p.root.position.y += p.up;
    }
    for (const [id, p] of this.foes)
      if (!seen.has(id)) {
        this.foes.delete(id);
        this.retire(p);
      }
  }

  /** You: one screw foot, so you rock and hop; two arms on the wire; everything else is follow-through. */
  you(W, dt, fx) {
    const p = this.tuner,
      w = W.player,
      s = w.string && W.strings.find(s => s.id === w.string),
      title = W.mode === 'title',
      hold = s && s.mode === 'hold' ? s : null,
      pull = hold ? hold.pull : 0,
      v = Math.hypot(w.vx, w.vz),
      go = clamp(v / 7),
      dash = w.mode === 'dash',
      lost = W.mode === 'lost';
    if (p.x === null) {
      p.face = w.aim;
      p.yaw = w.aim;
    }
    p.x = w.x;
    p.z = w.z;
    const want =
      hold && hold.pull > 0.02
        ? Math.atan2(hold.dir[1], hold.dir[0])
        : dash
          ? Math.atan2(w.dz ?? w.vz, w.dx ?? w.vx)
          : title
            ? Math.PI / 2 - 0.35 + Math.sin(W.t * 0.23) * 0.3
            : w.aim;
    const was = p.face;
    p.face = dampAngle(p.face, want, dash ? 40 : 18, dt);
    const swing = dt > 0 ? clamp(turn(was, p.face) / dt / 12, -1, 1) : 0;
    p.walk += v * dt;
    const hop = dash ? 0 : Math.abs(Math.sin(p.walk * 2.6)) * go,
      rock = Math.sin(p.walk * 2.6) * go;
    // Lean the way you're going; against the string, the way you're pulling.
    const f = p.face,
      along = (w.vx * Math.cos(f) + w.vz * Math.sin(f)) / 7,
      across = (-w.vx * Math.sin(f) + w.vz * Math.cos(f)) / 7,
      pitch = p
        .spring('pitch', 170, 15)
        .step((dash ? (w.arrow ? 1.05 : 0.6) : clamp(along, -1, 1) * 0.16) - smooth(pull) * 0.42, dt),
      roll = p.spring('roll', 150, 13).step(clamp(across, -1, 1) * 0.18 + swing * 0.14, dt),
      jolt = p.spring('jolt', 260, 15).step(0, dt),
      squash = p.spring('squash', 300, 16).step(w.mode === 'fire' ? -0.12 : -pull * 0.1, dt),
      breath = Math.sin(W.t * (title ? 1.5 : 2.4)) * (1 - go),
      shake = pull ** 3 * 0.018 * Math.sin(W.t * 190),
      mercy = w.safe > 0.12 && w.hp < w.maxHp ? clamp(w.safe) * Math.sin(W.t * 46) * 0.07 : 0;
    p.root.visible = true;
    p.root.position.set(w.x, hop * 0.13, w.z);
    p.root.rotation.set(0, Math.PI / 2 - p.face, 0);
    let fall = 0;
    if (lost) {
      p.down = (p.down || 0) + dt;
      const k = p.down,
        t = clamp(k / 0.5);
      fall = k < 0.5 ? t * t * 1.42 : 1.42 - Math.abs(Math.sin((k - 0.5) * 9)) * 0.22 * Math.exp(-(k - 0.5) * 5);
    } else p.down = 0;
    p.put('foot', 0, p.walk * 1.1 + pull * 0.5, 0);
    p.model.rotation.set(pitch * 0.55 * (1 - fall / 1.42), 0, -roll * 0.6 - rock * 0.07 + fall);
    p.model.position.y = fall ? Math.sin(fall) * 0.42 : 0;
    p.put(
      'body',
      pitch * 0.45 + shake,
      -swing * 0.12,
      -rock * 0.05 + jolt * 0.1 + mercy,
      0,
      squash * 0.16 + breath * 0.012,
      0,
    );
    const reach = p.spring('reach', 220, 17).step(hold ? 0.25 + smooth(pull * 3) * 0.75 : 0, dt),
      droop = lost ? 0.5 : 0;
    p.put('armL', 0, -reach * 1.12, breath * 0.03 + rock * 0.1 - droop - jolt * 0.12);
    p.put('armR', 0, reach * 1.12, -breath * 0.03 + rock * 0.1 + droop - jolt * 0.12);
    // The reel pays out as the wire flies, gives a little as you haul, and ratchets idly.
    const pay = w.mode === 'fire' ? -46 : hold ? ((pull - (p.pull || 0)) / Math.max(dt, 1e-3)) * -5 : 0;
    p.pull = pull;
    p.spin = damp(p.spin || 0, pay, w.mode === 'fire' ? 30 : 5, dt);
    p.reel = (p.reel || 0) + p.spin * dt + (title ? Math.max(0, Math.sin(W.t * 0.9)) ** 12 * dt * 2 : 0);
    p.put('reel', p.reel);
    const look = p
      .spring('look', 90, 7)
      .step(title ? Math.sin(W.t * 0.7) * 0.22 : clamp(turn(p.face, w.aim), -0.7, 0.7) * -0.5, dt);
    p.put(
      'lens',
      -pitch * 0.35 + breath * 0.02 + (title ? Math.sin(W.t * 0.43) * 0.12 : 0) + (lost ? 0.5 : 0),
      look,
      rock * 0.04 + (title ? Math.sin(W.t * 0.31) * 0.1 : 0),
    );
    p.glint(0.2 + (p.kick = Math.max(0, (p.kick || 0) - dt * 4)));
    fx.shade(w.x, w.z, 0.95);
    // The lens catches the lamp.
    p.root.updateMatrixWorld(true);
    const at = V.set(-0.07, 0.24, 0.17).applyMatrix4(p.part.lens.matrixWorld);
    fx.gleam(at, 0.1 + 0.02 * Math.sin(W.t * 1.3), lost ? 0.2 : 1.5);
    if (dash && dt > 0) fx.smoke(w.x - Math.cos(p.face) * 0.5, w.z - Math.sin(p.face) * 0.5, 1, 1, 0.15, 0.45, 0.07);
    if (hold && pull > 0.5 && v > 1 && dt > 0 && this.rand() < 0.3) fx.smoke(w.x, w.z, 1, 0.8, 0.08, 0.3, 0.06);
  }

  /** Where the wire leaves your two nozzles. */
  hands() {
    const t = this.tuner;
    t.root.updateMatrixWorld(true);
    return ['armL', 'armR'].map((n, i) =>
      (this.grip ||= [new THREE.Vector3(), new THREE.Vector3()])[i]
        .set(i ? -0.42 : 0.42, 0, 0)
        .applyMatrix4(t.part[n].matrixWorld),
    );
  }

  thimble(p, f, W, dt, fx) {
    const stun = f.stun > 0 || f.mode === 'reel',
      go = clamp(p.pace / 2.2),
      tilt = p.spring('tilt', 130, 14).step(f.tilt ?? (f.mode === 'aim' ? smooth(f.modeT / 0.5) : 0), dt),
      cup = p.spring('cup', 240, 13).step(0, dt),
      dizzy = stun ? Math.sin(W.t * 17) : 0,
      up = clamp(p.up / 5),
      breath = Math.sin(W.t * 3 + f.id);
    const ph = p.walk * 3.4 + (stun ? W.t * 5 : 0),
      bob = Math.abs(Math.sin(ph)) * 0.05 * go;
    p.root.position.y = 0;
    p.model.rotation.set(p.hx * 0.35, 0, -p.hz * 0.35);
    // Rears back on its hind pins to aim, then throws itself forward to spit.
    const back = tilt * 0.5 + cup * 0.05;
    p.put('pad', -back * 0.5, 0, 0, 0, bob + p.land * 0.35, 0);
    p.put(
      'cup',
      -back - p.hx * 0.3 + Math.sin(ph * 2) * 0.03 * go + (stun ? 0.25 : 0),
      dizzy * 0.25,
      dizzy * 0.16 - p.hz * 0.3 + Math.sin(ph) * 0.07 * go,
      0,
      bob + breath * 0.012 + tilt * 0.1 + p.land * 0.35,
      -tilt * 0.12 + cup * -0.02,
    );
    for (let i = 0; i < 6; i++) {
      const odd = (i % 2) ^ (i > 2 ? 1 : 0),
        a = ph + odd * Math.PI,
        lift = Math.max(0, Math.sin(a)) * go,
        swing = Math.cos(a) * 0.3 * go * (i > 2 ? 1 : -1),
        front = i === 0 || i === 5 ? 1 : 0;
      p.put(
        `leg${i}`,
        -lift * 0.42 - front * tilt * 0.35 - (stun ? 0.12 * Math.sin(W.t * 23 + i) : 0) - up * 0.7 + p.land * 0.9,
        swing,
        0,
        0,
        bob * 0.4,
        0,
      );
    }
    fx.shade(f.x, f.z, p.high ? 0.7 : 1.15);
  }

  marble(p, f, W, dt, fx) {
    const ball = p.part.ball || p.part.marble || p.part.root || p.model,
      spin = (f.spin || 0) - (p.spun ?? f.spin ?? 0),
      moving = Math.hypot(p.dx, p.dz) > 1e-4 && f.mode !== 'wind',
      a = moving ? Math.atan2(p.dz, p.dx) : f.face;
    p.spun = f.spin || 0;
    (p.roll ||= new THREE.Quaternion()).premultiply(
      Q.setFromAxisAngle(V.set(Math.sin(a), 0, -Math.cos(a)), Math.min(1.2, spin)),
    );
    p.root.rotation.set(0, 0, 0);
    const r = (p.mid ??= (() => {
      B3.makeEmpty();
      ball.traverse(o => {
        if (o.isMesh) {
          o.geometry.computeBoundingBox();
          B3.union(o.geometry.boundingBox);
        }
      });
      return B3.getCenter(new THREE.Vector3());
    })());
    ball.quaternion.copy(p.roll);
    ball.position.set(0, 0.75, 0).sub(V.copy(r).applyQuaternion(p.roll));
    p.root.position.y = Math.abs(p.land) * 0.4 + Math.abs(p.hx) * 0.2;
    if (f.mode === 'wind' && dt > 0) fx.smoke(f.x, f.z, 1, 2.2, 0.08, 0.3, 0.08);
    fx.shade(f.x, f.z, p.high ? 0.6 : 1);
  }

  /** Shears walk like a pair of dividers: plant one point, swing the other round. To cut they pitch over and go in points first. */
  scissors(p, f, W, dt, fx) {
    const m = f.mode,
      H = 1.75,
      step = (f.stride || 0) * 5,
      go = m === 'stalk' ? clamp(p.pace / 1.5) : 0,
      was = p.go || 0,
      k = (p.go = damp(was, go, 8, dt)),
      up = clamp(p.up / 5),
      S = Math.sin(step),
      t = f.modeT || 0;
    const gape = p
      .spring('gape', m === 'snip' ? 900 : 200, m === 'snip' ? 40 : 15)
      .step(0.07 + (f.gape || 0) * 0.62 + Math.abs(S) * 0.15 * k + up * 0.2, dt);
    const pitch = p
        .spring('pitch', m === 'snip' ? 420 : 120, m === 'snip' ? 30 : 13)
        .step(
          m === 'open'
            ? 0.24 - smooth((t - 0.45) / 0.25) * 0.75
            : m === 'snip'
              ? -1.32
              : m === 'stuck'
                ? -0.88
                : m === 'reel'
                  ? 0.2 + Math.sin(t * 9) * 0.16
                  : -0.1 * k,
          dt,
        ),
      over = p.spring('over', 200, 20).step(m === 'snip' ? 1 : m === 'open' ? 0.25 : m === 'stuck' ? 0.5 : 0, dt);
    const yaw = Math.cos(step) * 0.42 * k + over * 1.1,
      roll = -S * 0.11 * k + (m === 'reel' ? Math.sin(t * 7) * 0.2 : 0) - p.hz * 0.3,
      shiver =
        m === 'stuck'
          ? Math.sin(W.t * 60) * 0.03 * Math.exp(-t * 5) + Math.sin(W.t * 13) * 0.05 * clamp(t)
          : m === 'open'
            ? Math.sin(W.t * 70) * 0.012 * clamp(t * 2)
            : 0;
    p.model.quaternion
      .setFromEuler(E.set(pitch + shiver + p.hx * 0.3, 0, roll, 'YXZ'))
      .multiply(Q.setFromEuler(E.set(0, yaw, 0, 'YXZ')));
    // The pivot rides at whatever height keeps the points on the boards.
    const high =
      Math.max(0.56, H * Math.cos(gape) * Math.cos(pitch) + Math.abs(Math.sin(roll) * Math.sin(gape)) * H) -
      (m === 'stuck' ? 0.1 : 0) +
      p.land * 0.12 +
      nod(p, dt);
    V.set(0, H, 0).applyQuaternion(p.model.quaternion);
    p.model.position.set(-V.x, high - V.y, -V.z);
    p.root.position.y = 0;
    p.put('bladeL', 0, 0, gape);
    p.put('bladeR', 0, 0, -gape);
    fx.shade(f.x, f.z, p.high ? 0.5 : 0.8);
  }

  /** The case squats on its feet; the rod turns on a clevis in front of it, and the sim's rod end is where the steel ends. */
  metronome(p, f, W, dt, fx) {
    const K = SIZE.metronome,
      BACK = 1.3,
      sway = p.spring('sway', 60, 7).step(clamp((f.armV || 0) * -0.012, -0.06, 0.06), dt),
      haul = p.spring('haul', 90, 11).step((f.haul || 0) * (f.mode === 'jammed' ? 1 : 0), dt),
      door = p.spring('door', 70, 7).step(f.door || 0, dt),
      droop = f.droop || 0,
      strain = f.mode === 'jammed' ? Math.sin(W.t * 55) * 0.012 * (0.3 + haul) : 0,
      reach = f.reach || 12;
    // Hauled, it tips onto its front feet.
    p.model.rotation.set(haul * 0.13 + p.hx * 0.05 + droop * 0.03, 0, sway + strain - p.hz * 0.05);
    p.model.position.set(0, haul * 0.12, -BACK / K);
    if (!p.has('rod')) {
      const a = Math.PI / 2 - f.arm,
        L = reach / K;
      if (p.has('arm')) {
        p.part.arm.rotation.set(0, a, 0);
        p.part.arm.scale.set(1, 1, L);
        const d = L * lerp(0.35, 0.9, f.bob ?? 0.5);
        p.part.weight.position.set(Math.sin(a) * d, HEIGHT / K, Math.cos(a) * d);
        p.part.weight.rotation.y = a;
      }
      fx.shade(f.x, f.z - BACK, 2.6);
      return;
    }
    const r = (this.rodRest ??= { z: p.rest.rod.p.z, y: p.rest.rod.p.y, bob: p.rest.bob.p.z }),
      pz = r.z * K - BACK,
      ex = Math.cos(f.arm) * reach,
      ez = Math.sin(f.arm) * reach - pz,
      far = Math.hypot(ex, ez) / K,
      lift = f.lift || 0,
      a = Math.atan2(ex, ez) * (1 - lift),
      flat = -haul * 0.1 + droop * 0.05 + Math.sin(W.t * 31) * 0.004 * clamp(Math.abs(f.armV || 0));
    p.put('rod', lerp(flat, -1.72, lift), a, 0);
    p.part.rod.scale.z = lerp(far / 10, 1, lift);
    p.put('bob', 0, 0, 0, 0, 0, lerp(2.6, 8.7, f.bob ?? 0.5) - r.bob);
    p.part.bob.scale.z = 1 / p.part.rod.scale.z;
    p.put('door', 0, -door * 2.05, 0);
    const busy =
      f.mode === 'open'
        ? 7
        : f.mode === 'dying'
          ? 5 * (1 - droop) ** 2
          : f.mode === 'jammed'
            ? 0.3
            : 1.5 + Math.abs(f.armV || 0);
    p.cog = (p.cog || 0) + busy * dt;
    p.put('key', -p.cog * 0.35);
    p.put('wheelA', 0, 0, p.cog);
    p.put('wheelB', 0, 0, -p.cog * 1.4);
    p.put('wheelC', 0, 0, p.cog * 2);
    fx.shade(f.x, f.z - BACK, 2.6);
  }

  // ── Coming apart ──────────────────────────────────────────────────────────
  /** Take one part off a body where it stands and let it go. */
  shed(o, vel, spin, opt = {}, deep = true) {
    if (!o) return;
    o.updateWorldMatrix(true, true);
    const P = new THREE.Vector3(),
      R = new THREE.Quaternion(),
      S = new THREE.Vector3();
    o.matrixWorld.decompose(P, R, S);
    const base = new THREE.Matrix4().compose(P, R, new THREE.Vector3(1, 1, 1)).invert(),
      box = new THREE.Box3(),
      list = [];
    o.traverse(m => {
      if (!m.isMesh || (!deep && m !== o)) return;
      const to = base.clone().multiply(m.matrixWorld);
      m.geometry.boundingBox || m.geometry.computeBoundingBox();
      box.union(B3.copy(m.geometry.boundingBox).applyMatrix4(to));
      list.push([m, to]);
    });
    if (!list.length) return;
    const mid = box.getCenter(new THREE.Vector3()),
      g = new THREE.Group();
    for (const [m, to] of list) {
      const c = new THREE.Mesh(m.geometry, m.material.clone());
      if (m.material.userData.color) c.material.color.copy(m.material.userData.color);
      c.castShadow = c.receiveShadow = true;
      c.matrixAutoUpdate = false;
      c.matrix.copy(to).premultiply(new THREE.Matrix4().makeTranslation(-mid.x, -mid.y, -mid.z));
      g.add(c);
    }
    g.quaternion.copy(R);
    g.position.copy(P).add(mid.applyQuaternion(R));
    return this.bodies.add(g, box.getSize(new THREE.Vector3()), vel, spin, opt);
  }
  bit(name, x, y, z, vel, spin, scale = 1.25, opt = {}) {
    const o = this.models.bits.getObjectByName(name);
    if (!o) return;
    const c = o.clone(true);
    c.position.set(x, y, z);
    c.quaternion.setFromEuler(E.set(this.rand() * 6, this.rand() * 6, this.rand() * 6));
    c.scale.setScalar(scale);
    return this.shed(c, vel, spin, opt);
  }
  fling(dir, out, up) {
    const a = this.rand() * TAU,
      r = this.rand;
    return [
      new THREE.Vector3(
        Math.cos(dir) * out * 0.7 + Math.cos(a) * out * (0.3 + r() * 0.5),
        up * (0.5 + r() * 0.7),
        Math.sin(dir) * out * 0.7 + Math.sin(a) * out * (0.3 + r() * 0.5),
      ),
      new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(26),
    ];
  }
  /** Glass goes to pieces: flat-faced shards of the ball it was, so nothing round is left to mistake for a live one. */
  shatter(p, e) {
    let skin = null;
    p.model.traverse(o => {
      if (o.isMesh) skin ||= o.material;
    });
    this.shards ||= [0, 1, 2].map(k => {
      const g = new THREE.TetrahedronGeometry(1, 0),
        a = g.attributes.position;
      for (let i = 0; i < a.count; i++)
        a.setXYZ(i, a.getX(i) * [0.9, 1.2, 0.7][k], a.getY(i) * [0.45, 0.35, 0.6][k], a.getZ(i) * [0.8, 0.5, 1][k]);
      g.computeVertexNormals();
      return g;
    });
    for (let i = 0; i < 13; i++) {
      const m = new THREE.Mesh(this.shards[i % 3], skin),
        a = i * 2.4;
      m.position.set(e.x + Math.cos(a) * 0.5, 0.5 + (i % 4) * 0.35, e.z + Math.sin(a) * 0.5);
      m.quaternion.setFromEuler(E.set(this.rand() * 6, this.rand() * 6, this.rand() * 6));
      m.scale.setScalar(0.24 + this.rand() * 0.34);
      this.shed(m, ...this.fling(e.dir, 6, 5));
    }
  }
  collapse(p, e) {
    const many = { thimble: [6, 8], marble: [5, 4], scissors: [6, 9], metronome: [7, 11] }[p.who] || [6, 8];
    if (p.who === 'marble') this.shatter(p, e);
    else
      for (const [n, o] of Object.entries(p.part))
        if (o.isMesh)
          this.shed(
            o,
            ...(n === 'case' || n === 'works'
              ? this.fling(e.dir, 0.8, 2.5).map((v, i) => v.multiplyScalar(i ? 0.08 : 1))
              : this.fling(e.dir, many[0], many[1] * (n.startsWith('leg') ? 1.1 : 0.75))),
            { round: n === 'cup' || n === 'pad' ? 'y' : null },
            false,
          );
    const throwIn = (n, k, s) => {
      for (let i = 0; i < k; i++)
        this.bit(
          n,
          e.x + (this.rand() - 0.5),
          0.8 + this.rand() * (p.who === 'metronome' ? 4 : 0.6),
          e.z + (this.rand() - 0.5),
          ...this.fling(e.dir, many[0] * 1.2, many[1]),
          s,
        );
    };
    if (p.who === 'thimble') {
      for (let i = 0; i < 3; i++) {
        const b = this.bit('shot', e.x, 0.9, e.z, ...this.fling(e.dir, 6, 7), SIZE.shot, {
          round: 'ball',
          bounce: 0.35,
        });
        if (b) b.dull = 0.8;
      }
    }
    if (p.who === 'scissors') throwIn('screwbit', 1, 1.4);
    if (p.who === 'metronome') {
      throwIn('gear', 7, 1.6);
      throwIn('spring', 3, 1.7);
      throwIn('screwbit', 6, 1.5);
      throwIn('chip', 12, 1.7);
    }
  }
}
