/** Reads the plain .glb files Blender writes: named parts, their rest pose, and one mesh each. */
import fs from 'node:fs';

const TYPES = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

export function readGlb(path) {
  const file = fs.readFileSync(path),
    length = file.readUInt32LE(12),
    json = JSON.parse(file.subarray(20, 20 + length)),
    body = file.subarray(28 + length);
  const accessor = i => {
    const a = json.accessors[i],
      view = json.bufferViews[a.bufferView],
      T = TYPES[a.componentType],
      at = body.byteOffset + (view.byteOffset || 0) + (a.byteOffset || 0);
    return new T(body.buffer.slice(at, at + a.count * WIDTH[a.type] * T.BYTES_PER_ELEMENT));
  };
  const parts = json.nodes.map(n => {
    const part = {
      name: n.name,
      parent: null,
      t: n.translation || [0, 0, 0],
      r: n.rotation || [0, 0, 0, 1],
      mesh: null,
    };
    if (n.scale?.some(s => Math.abs(s - 1) > 1e-5))
      throw new Error(`${path}: ${n.name} is scaled; apply it in Blender`);
    if (n.mesh !== undefined) {
      const [p, ...more] = json.meshes[n.mesh].primitives;
      if (more.length) throw new Error(`${path}: ${n.name} has several materials`);
      const uv = p.attributes.TEXCOORD_0;
      part.mesh = {
        position: accessor(p.attributes.POSITION),
        normal: accessor(p.attributes.NORMAL),
        uv: uv === undefined ? null : accessor(uv),
        index: Uint32Array.from(accessor(p.indices)),
      };
    }
    return part;
  });
  json.nodes.forEach((n, i) => (n.children || []).forEach(c => (parts[c].parent = i)));
  return parts;
}
