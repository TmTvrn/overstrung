/** Everything the graphics chip will ever be asked to do, done once behind the curtain: every shader compiled, every picture uploaded.
    Whatever is missed here is a stall in the middle of a fight. `node tools/benchmark.mjs warm` counts them. */
import * as THREE from 'three';

/** One of each player, as it lives and as it lies in pieces. A cast that offers `samples()` knows better than we do. */
function guests(cast) {
  if (cast.samples) return { list: cast.samples(), leave() {} };
  const alive = ['tuner', 'thimble', 'marble', 'scissors', 'metronome'].map(who => cast.fresh(who)),
    list = alive.map(p => p.root);
  for (const root of [...list, ...Object.values(cast.models)])
    root.traverse(o => {
      // A fallen piece wears a copy of its material, and a copy loses the lines that were added to its shader.
      if (o.isMesh) list.push(new THREE.Mesh(o.geometry, o.material.clone()));
    });
  return { list, leave: () => alive.forEach(p => cast.retire(p)) };
}

export async function warm({ renderer, scene, camera, cast, film, mirror, set, render }) {
  const { list, leave } = guests(cast),
    party = new THREE.Group(),
    were = [];
  scene.add(party);
  for (const o of list) {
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
    if (o.isMesh && party.getObjectById(o.id)) o.castShadow = o.receiveShadow = true;
  });
  // For the target it will be drawn to: the shader depends on it. This also counts the lights, which shadows' shaders depend on.
  renderer.setRenderTarget(film.shot);
  await renderer.compileAsync(scene, camera);
  renderer.shadowMap.needsUpdate = true;
  mirror.render(renderer, scene, camera, set);
  render();
  const gl = renderer.getContext();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); // wait until it has truly happened
  for (const [o, visible, culled, count, casts] of were) {
    o.visible = visible;
    o.frustumCulled = culled;
    o.castShadow = casts;
    if (o.isInstancedMesh) o.count = count;
  }
  scene.remove(party);
  for (const o of [...party.children]) party.remove(o);
  leave();
}
