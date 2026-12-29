/** Everything the graphics chip will ever be asked to do, done once behind the curtain: every shader compiled, every picture uploaded.
    Whatever is missed here is a stall in the middle of a fight. `node tools/benchmark.mjs warm` counts them. */
import * as THREE from 'three';

/** `characters` offers one of everyone, as they live and as they lie in pieces. */
export async function prewarm({ renderer, scene, camera, characters, postprocessing, reflections, set, render }) {
  const party = new THREE.Group(),
    were = [],
    empty = new Set();
  scene.add(party);
  for (const o of characters.samples()) {
    if (o.parent === scene) continue; // on already, and maybe in the middle of a fight
    party.add(o);
    o.position.set(0, 0, 0);
  }
  // Nothing hidden, nothing out of sight, nothing empty: it must all really be drawn.
  scene.traverse(o => {
    were.push([o, o.visible, o.frustumCulled, o.count, o.castShadow]);
    o.visible = true;
    o.frustumCulled = false;
    if (o.isInstancedMesh && !o.count) o.count = 1;
    if (o.geometry?.instanceCount === 0) empty.add(o.geometry); // a pool with nothing in it yet: one copy, of no size
    if (o.isMesh && party.getObjectById(o.id)) o.castShadow = o.receiveShadow = true;
  });
  for (const pool of empty) pool.instanceCount = 1;
  // For the target it will be drawn to: the shader depends on it. This also counts the lights, which shadows' shaders depend on.
  renderer.setRenderTarget(postprocessing.shot);
  await renderer.compileAsync(scene, camera);
  renderer.shadowMap.needsUpdate = true;
  reflections.render(renderer, scene, camera, set);
  render();
  const gl = renderer.getContext();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); // wait until it has truly happened
  for (const [o, visible, culled, count, casts] of were) {
    o.visible = visible;
    o.frustumCulled = culled;
    o.castShadow = casts;
    if (o.isInstancedMesh) o.count = count;
  }
  for (const pool of empty) pool.instanceCount = 0;
  scene.remove(party);
  for (const o of [...party.children]) party.remove(o);
}
