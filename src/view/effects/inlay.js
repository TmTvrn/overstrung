// Marquetry set into the edge of the playing surface. One small drawing
// per change of room. Keep the grain, shadows and flash of the wood below.
import * as T from 'three';
import { ARENA } from '../../shared/arena.js';

const finish = {
  hammers: ['#173528', '#d6b87d'],
  keys: ['#12203c', '#dfebf6'],
  pedals: ['#491f1c', '#dc9559'],
  concert: ['#200f17', '#ffda80'],
};

function trim(ctx, area) {
  const [wood, metal] = finish[area];
  ctx.clearRect(-12, -7, 24, 14);
  const edge = new Path2D();
  for (const [x, z] of ARENA) edge.lineTo(x, z);
  edge.closePath();
  ctx.save();
  ctx.clip(edge);
  ctx.fillStyle = wood;
  ctx.globalAlpha = area === 'keys' ? 0.23 : 0.095;
  ctx.fill(edge);
  ctx.globalAlpha = 0.8;
  ctx.lineJoin = 'round';
  const band = (width, colour) => {
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.stroke(edge);
  };
  band(1.3, '#190c07');
  band(1.21, metal);
  band(1.14, wood);
  band(0.9, metal);
  band(0.84, wood);
  if (area === 'keys') {
    // The two long rails are opposite manuals, with black keys in twos and threes.
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(1, side);
      for (let i = 0; i < (side > 0 ? 40 : 23); i++) {
        const x = -11 + i * 0.55;
        ctx.fillStyle = '#f4e2bc';
        ctx.fillRect(x, 6.51, 0.514, 0.65);
        if (i && i % 7 !== 0 && i % 7 !== 3) {
          ctx.fillStyle = '#0c0c12';
          ctx.fillRect(x - 0.118, 6.7, 0.2, 0.36);
        }
      }
      ctx.restore();
    }
  } else {
    // Small repeating silhouettes around the rim, never over the field.
    for (let i = 0; i < ARENA.length; i++) {
      const [x, z] = ARENA[i],
        [a, b] = ARENA[(i + 1) % ARENA.length];
      const length = Math.hypot(a - x, b - z);
      const count = Math.floor(length / (area === 'hammers' ? 0.82 : 1.48));
      ctx.save();
      ctx.translate(x, z);
      ctx.rotate(Math.atan2(b - z, a - x));
      for (let j = 1; j < count; j++) {
        ctx.save();
        ctx.translate((length * j) / count, -0.215);
        ctx.fillStyle = metal;
        if (area === 'hammers') {
          ctx.rotate(-0.32);
          ctx.fillRect(-0.18, -0.11, 0.36, 0.22);
          ctx.fillStyle = '#fff2ce';
          ctx.fillRect(-0.18, -0.11, 0.08, 0.22);
        } else if (area === 'pedals') {
          for (let k = -1; k <= 1; k++) {
            ctx.beginPath();
            ctx.ellipse(k * 0.17, 0, 0.055, 0.15, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.scale(1.8, 1);
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-0.105, -0.105, 0.21, 0.21);
          ctx.fillStyle = '#a40f21';
          ctx.fillRect(-0.063, -0.063, 0.126, 0.126);
        }
        ctx.restore();
      }
      ctx.restore();
    }
  }
  // The varnish darkens away from the work lamp. Keep the far side
  // transparent enough for the original grain and contact shadows.
  const falloff = ctx.createRadialGradient(-5, -3, 1, -5, -3, 16);
  falloff.addColorStop(0, 'rgba(0,0,0,0.96)');
  falloff.addColorStop(1, 'rgba(0,0,0,0.44)');
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = falloff;
  ctx.fillRect(-12, -7, 24, 14);
  ctx.restore();
}

export class Inlay {
  constructor(scene) {
    const canvas = document.createElement('canvas');
    canvas.width = 1152;
    canvas.height = 672;
    this.ctx = canvas.getContext('2d');
    this.ctx.setTransform(48, 0, 0, 48, 576, 336);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    this.rail = new T.Mesh(
      new T.PlaneGeometry(24, 14).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.rail.position.y = 0.005;
    // At most three wires and one helper cut the room into eleven convex
    // cells. Every additional crossing splits two edges. Reserve 128 edges.
    const floor = new T.BufferGeometry();
    floor.setAttribute('position', new T.BufferAttribute(new Float32Array(384 * 3), 3).setUsage(T.DynamicDrawUsage));
    floor.setAttribute('inset', new T.BufferAttribute(new Float32Array(384), 1).setUsage(T.DynamicDrawUsage));
    floor.setDrawRange(0, 0);
    this.claims = new T.Mesh(
      floor,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        forceSinglePass: true,
        vertexShader: `attribute float inset; varying float edge; varying vec2 wood;
      void main(){ edge=inset; wood=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `varying float edge; varying vec2 wood;
      void main(){
        float border=1.-smoothstep(.02,.05,abs(edge-.085));
        float gleam=.5+.5*sin(dot(wood,vec2(1.5,-.7)));
        gl_FragColor=vec4(mix(vec3(.18,.40,.29),vec3(1.,.76,.31),border),.18+.09*gleam+.33*border);
      }`,
      }),
    );
    this.claims.frustumCulled = false;
    this.claims.renderOrder = 1;
    this.rail.visible = this.claims.visible = false;
    scene.add(this.rail, this.claims);
  }
  pose(W) {
    const area = W.area;
    if (this.area !== area) {
      this.area = area;
      this.rail.visible = !!finish[area];
      if (this.rail.visible) {
        trim(this.ctx, area);
        this.rail.material.map.needsUpdate = true;
      }
    }
    if (this.last === W.claimed) return;
    this.last = W.claimed;
    this.claims.visible = !!this.last?.length;
    if (!this.claims.visible) return;
    const g = this.claims.geometry;
    const { position, inset } = g.attributes;
    let n = 0;
    for (const poly of this.last) {
      let x = 0,
        z = 0;
      for (const p of poly) {
        x += p[0] / poly.length;
        z += p[1] / poly.length;
      }
      for (let i = 0; i < poly.length; i++) {
        const [a, b] = poly[i],
          [c, d] = poly[(i + 1) % poly.length];
        const len = Math.hypot(c - a, d - b);
        if (len < 1e-5) continue;
        position.setXYZ(n, x, 0.008, z);
        inset.setX(n++, Math.abs((z - b) * (c - a) - (x - a) * (d - b)) / len);
        position.setXYZ(n, a, 0.008, b);
        inset.setX(n++, 0);
        position.setXYZ(n, c, 0.008, d);
        inset.setX(n++, 0);
      }
    }
    g.setDrawRange(0, n);
    position.needsUpdate = inset.needsUpdate = true;
  }
}
