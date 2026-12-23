# How the art is made

Everything is built from numbers in Blender, photographed or baked to **masters**, and packed for the game.

```
characters.py, room.py  ->  masters/  ->  pack/  ->  ../assets/
     (Blender)           (kept here)    (Node)     (what players download)
```

## Rebuild the assets from the masters

```
cd blender && npm install && npm run assets
```

About two minutes. `npm run assets -- tuner set` does only those. The same masters give the same bytes. `set.webp`,
`set-4k.webp`, `set-paint.webp` and `env.webp` are photographs: Blender writes them straight into `assets/` and packing leaves
them alone.

What packing does, in `pack/`:

| | |
|---|---|
| `mesh.mjs` | removes triangles while no surface moves by more than about half a pixel at 1080p |
| `atlas.mjs` | asks which patches of surface the camera can see, then lays the picture out again, giving hidden ones a third of the room |
| `texture.mjs` | moves the bake into the new layout with a Lanczos filter, in linear light, never mixing neighbours |
| `polish.mjs` | hairlines and uneven polish on metal, finer than the bake could hold |
| `set.mjs` | drops every triangle of the set that can't be seen from where the camera goes |
| `shapes.mjs` | geometry as text, for `models.json`; `src/view/assets.js` reads it back |

Sizes and tolerances are at the top of `pack/main.mjs`. A character's three pictures are `base` (sRGB), `orm` (occlusion,
roughness, metalness in red, green, blue) and `normal` (x and y only; the game works out z).

## Rebuild a master

Needs Blender's Python module (4.5 or later), numpy and, for the cast, Pillow (`CAST_PY` may name a folder that has it).

```
python -I bake_characters.py tuner masters 2048        # also metronome; thimble, marble, scissors and bits at 1024
python -I photograph_room.py assets ../assets 2560 <samples>  # photograph, bare colours, reflections, masters/set.glb and set.json
python -I photograph_tiles.py <tiles> 4300 5             # the large photograph, resumable
python -I join_tiles.py <tiles> ../assets/set.webp ../assets/set-4k.webp
```

`photograph_room.py look` and `preview_characters.py` make stills for judging. The lettering on the iron uses `SETFONT` and `SETHAND`.

Part names, pivots and rest poses are a promise to `src/view/characters/`. So is the shape of the hero's lens: it is the one
part `mesh.mjs` leaves whole.
