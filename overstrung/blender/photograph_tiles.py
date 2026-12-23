"""The photograph again, larger, a tile at a time, so the machine can be shared and a stopped run picks up where it left off.
python -I photograph_tiles.py <tile dir> <width> <samples> [seconds]    then: join_tiles.py
Each tile is denoised with a border of its neighbours, which the joiner blends across."""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import photograph_room as S
from room_tools import *

COLS, ROWS, BORDER = 8, 5, 24     # border in pixels

def tiles(w, h):
    for j in range(ROWS):
        for i in range(COLS):
            x0, x1 = (round(w * k / COLS) for k in (i, i + 1)); y0, y1 = (round(h * k / ROWS) for k in (j, j + 1))
            yield i, j, max(0, x0 - BORDER), max(0, y0 - BORDER), min(w, x1 + BORDER), min(h, y1 + BORDER)

if __name__ == '__main__':
    out, w, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); seconds = float(sys.argv[4]) if len(sys.argv) > 4 else 1e9
    h = round(w * 9 / 16); os.makedirs(out, exist_ok=True); began = time.time()
    todo = [t for t in tiles(w, h) if not os.path.exists(os.path.join(out, f'{t[0]}-{t[1]}.npy'))]
    if not todo: print('every tile is done'); sys.exit()
    reset(); S.B.build(1.0); S.lights(); S.camera(S.OVER); S.setup(w, h, spp); r = bpy.context.scene.render
    r.use_persistent_data = r.use_border = r.use_crop_to_border = True
    # Only its fine grain is kept (the joiner takes the light from the smaller, cleaner photograph), so it can be quick.
    c = bpy.context.scene.cycles; c.max_bounces = 3; c.denoising_prefilter = 'ACCURATE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    only = os.environ.get('TILES'); todo = [t for t in todo if not only or f'{t[0]}-{t[1]}' in only.split(',')]
    print('built in', round(time.time() - began), 's', flush=True)
    for i, j, x0, y0, x1, y1 in todo:
        # Blender measures its border from the bottom, and rounds every edge down.
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = (x0 + .01) / w, (x1 + .01) / w, 1 - (y1 - .01) / h, 1 - (y0 - .01) / h
        a = S.shoot(os.path.join(out, 'tile.exr')); S.np.save(os.path.join(out, f'{i}-{j}.npy'), a); print(i, j, a.shape, (x1 - x0, y1 - y0), flush=True)
        if time.time() - began > seconds: break
    print('left', len(todo) - 1 - todo.index((i, j, x0, y0, x1, y1)))
