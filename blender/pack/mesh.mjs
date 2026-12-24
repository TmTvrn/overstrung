/** Fewer triangles where nobody could tell, and vertices in the order a graphics card likes to read them. */
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;

export const triangles = m => m.index.length / 3;

/** How dear a change of normal or UV is beside a move of the surface. High, or bevels melt into the flats beside them
 * and a brass plate that should mirror one part of the room mirrors a smear of it: at 0.6 half of the boss was four degrees
 * out, at 60 less than half a degree. */
const NORMALS = 60,
  UVS = 40;

/** Collapses edges while the surface moves by no more than `error`, in the model's own units. */
export function simplify(mesh, error, normals = NORMALS) {
  if (!error) return compact(mesh);
  const { position, normal, uv, index } = mesh,
    count = position.length / 3,
    width = uv ? 5 : 3,
    extra = new Float32Array(count * width),
    scale = MeshoptSimplifier.getScale(position, 3);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) extra[i * width + k] = normal[i * 3 + k];
    if (uv) for (let k = 0; k < 2; k++) extra[i * width + 3 + k] = uv[i * 2 + k];
  }
  const weights = [normals, normals, normals, ...(uv ? [UVS, UVS] : [])];
  // Attribute error is judged against the size of the whole mesh, so scale it to the error we asked for.
  const [out] = MeshoptSimplifier.simplifyWithAttributes(
    index,
    position,
    3,
    extra,
    width,
    weights.map(w => (w * error) / scale),
    null,
    0,
    error / scale,
  );
  return compact({ ...mesh, index: out });
}

/** Drops unused vertices and reorders what is left for the vertex cache. */
export function compact({ position, normal, uv, index }) {
  index = Uint32Array.from(index);
  const [remap, count] = MeshoptEncoder.reorderMesh(index, true, true); // rewrites `index` in place
  const take = (from, width) => {
    const to = new Float32Array(count * width);
    remap.forEach((at, i) => {
      if (at !== 0xffffffff) for (let k = 0; k < width; k++) to[at * width + k] = from[i * width + k];
    });
    return to;
  };
  return { position: take(position, 3), normal: take(normal, 3), uv: uv && take(uv, 2), index };
}
