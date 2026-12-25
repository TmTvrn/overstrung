"""Photographs the set from the game's camera.
python -I photograph_room.py look <out.png> <width> <samples>      a graded still, for judging
AREA=hammers (keys, keys-finale, pedals, concert, concert-finale) before either of these takes one of the other rooms, from areas.py.
python -I photograph_room.py assets <assets dir> <width> <samples> [paint,env,glb,photo]    the pictures, and masters/set.glb and set.json for pack/"""
import sys, os, json, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import room as B, areas
from room_tools import *
import numpy as np
OVER = 1.12                      # the picture reaches 6% of a screen past each side
TOP, GAMMA = 4.0, 2.6            # stored = (light / TOP) ** (1 / GAMMA)
ENVTOP, ENVGAMMA = 60.0, 4.0
MASTERS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'masters')
KEY = dict(at=(-15.5, 18.5, -11.5), to=(0.2, 0, -0.5), color=(1.0, 0.68, 0.38), watts=26000)
COLD = dict(at=(30, 15, -27), to=(5, 0, -1), color=(0.26, 0.49, 1.0), watts=3700, size=7.0)
FILL = dict(at=(4, 26, 22), color=(1.0, 0.80, 0.62), watts=480, size=16.0)

AREA = os.environ.get('AREA', ''); SET, ENV = (AREA, f'{AREA}-env.webp') if AREA else ('set', 'env.webp'); WORLD = (0.020, 0.015, 0.013)
if AREA: KEY, COLD, FILL, WORLD = (areas.LIGHT[AREA][k] for k in ('key', 'cold', 'fill', 'world'))
build = lambda lod: areas.build(AREA, lod) if AREA else B.build(lod)

def light(kind, name, d, **kw):
    L = bpy.data.lights.new(name, kind); L.color = d['color']; L.energy = d['watts']
    for k, v in kw.items(): setattr(L, k, v)
    o = link(bpy.data.objects.new(name, L)); o.location = B.G(*d['at']); o.rotation_euler = (B.G(*d.get('to', (0, 0, 0))) - o.location).to_track_quat('-Z', 'Y').to_euler(); return o

def lights():
    k = light('SPOT', 'key', KEY, spot_size=math.radians(2 * KEY.get('cone', 29)), spot_blend=KEY.get('blend', 1.0), shadow_soft_size=0.9)
    light('AREA', 'cold', COLD, size=COLD['size']); light('AREA', 'fill', FILL, size=FILL['size'])
    # Things only reflections see: the lamp's shade and mouth, the window's panes, the room.
    shade = lathe('shade', [(0.9, 3.4), (1.2, 3.2), (3.4, 0.2), (3.5, 0.0), (3.3, 0.1), (1.1, 3.0), (0.8, 3.1)], 64, metal('shadebrass', (0.62, 0.38, 0.14), 0.3)); mouth = lathe('bulb', [(0, 0.6), (1.5, 0.6), (1.5, 0.9), (0, 1.0)], 40, plain('bulb', (1.0, 0.70, 0.40), 1, 0, 70))
    for o in (shade, mouth): o.location = k.location; o.rotation_euler = (k.rotation_euler[0], k.rotation_euler[1], k.rotation_euler[2]); o.rotation_euler = (o.location - B.G(*KEY['to'])).to_track_quat('Z', 'Y').to_euler(); o.visible_shadow = False; o.visible_diffuse = False; o.visible_camera = False
    pane = plain('pane', (0.40, 0.60, 1.0), 1, 0, 0.85); c = empty('window', B.G(22, 27, -38)); c.rotation_euler = (B.G(6, 0, -8) - c.location).to_track_quat('-Z', 'Y').to_euler()
    for i in range(3):
        for j in range(2): o = block('pane', (6.6, 8.0, 0.05), (0, 0, 0), 0, pane); o.parent = c; o.location = ((i - 1) * 7.3, (j - 0.5) * 8.7, 1.0); o.visible_shadow = o.visible_diffuse = o.visible_camera = False
    wall = block('pane', (120, 0.1, 50), (-14, 62, 34), 0, plain('wall', (1.0, 0.62, 0.36), 1, 0, 0.12)); wall.visible_shadow = wall.visible_diffuse = wall.visible_camera = False # Plaster behind the lamp.
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*WORLD, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0

def camera(over):
    c = bpy.data.cameras.new('cam'); o = link(bpy.data.objects.new('cam', c)); a, t = B.G(*B.CAM['at']), B.G(*B.CAM['to']); o.location = a; o.rotation_euler = (t - a).to_track_quat('-Z', 'Y').to_euler()
    c.sensor_fit = 'VERTICAL'; c.angle_y = 2 * math.atan(math.tan(math.radians(B.FOV / 2)) * over); c.clip_end = 500; bpy.context.scene.camera = o; return o

def setup(w, h, spp):
    s = bpy.context.scene; r = s.render; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; r.threads_mode = 'FIXED'; r.threads = int(os.environ.get('THREADS', 2)); r.use_persistent_data = False
    c = s.cycles; c.samples = spp; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.025; c.sample_clamp_indirect = 5; c.caustics_reflective = c.caustics_refractive = False

def shoot(path):
    import OpenEXR
    r = bpy.context.scene.render; r.image_settings.media_type = 'IMAGE'; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '16'; r.filepath = path; t = time.time(); bpy.ops.render.render(write_still=True); print('rendered', path, round(time.time() - t), 's', flush=True)
    ch = OpenEXR.File(path, separate_channels=True).channels(); return np.stack([ch[c].pixels for c in 'RGB'], -1).astype(np.float32)

def flat():
    """Swap every surface for its bare colour."""
    for m in [m for m in bpy.data.materials if m.use_nodes]:
        n = m.node_tree; b = next((x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'), None); o = next((x for x in n.nodes if x.type == 'OUTPUT_MATERIAL'), None)
        if not b: continue
        e = n.nodes.new('ShaderNodeEmission'); i = b.inputs['Base Color']; e.inputs[0].default_value = i.default_value
        if i.is_linked: n.links.new(i.links[0].from_socket, e.inputs[0])
        n.links.new(e.outputs[0], o.inputs[0])

def grade(a):
    """A quick ACES-ish look for judging stills only."""
    a = np.maximum(a, 0) * 1.0; a = a * (2.51 * a + 0.03) / (a * (2.43 * a + 0.59) + 0.14); return np.clip(a, 0, 1) ** (1 / 2.2)

def glb(path):
    reset(); build(0.5); bpy.ops.object.select_all(action='DESELECT'); dg = bpy.context.evaluated_depsgraph_get(); total = 0
    for o in [o for o in bpy.data.objects if o.type in ('MESH', 'CURVE') and not o.name.startswith('inlay')]:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); me.materials.clear(); n = bpy.data.objects.new('set_' + o.name, me); link(n)
        n.select_set(True); me.calc_loop_triangles(); total += len(me.loop_triangles); bpy.context.view_layer.objects.active = n
    # Two meshes: the floor (receives), and everything standing on it (casts and hides).
    fl = next(o for o in bpy.context.selected_objects if o.name.startswith('set_floor')); fl.select_set(False); bpy.context.view_layer.objects.active = next(iter(bpy.context.selected_objects)); bpy.ops.object.join(); p = bpy.context.active_object; p.name = 'piano'; fl.name = 'floor'; fl.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_materials='NONE', export_texcoords=False, export_animations=False); print('glb triangles', total, os.path.getsize(path) // 1024, 'KB', flush=True); return total

if __name__ == '__main__':
    from PIL import Image
    what, out, width, spp = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); tmp = os.environ.get('TMP_DIR', '/tmp'); os.makedirs(tmp, exist_ok=True); exr = os.path.join(tmp, f'{SET}_{what}.exr')
    im = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + np.random.default_rng(1).random(a.shape)).astype(np.uint8)); parts = (sys.argv[5] if len(sys.argv) > 5 else 'glb,photo,paint,env').split(',')
    if what == 'assets' and 'glb' in parts: tris = glb(os.path.join(MASTERS, f'{SET}.glb'))
    if what == 'look' or any(p in parts for p in ('photo', 'paint', 'env')):
        reset(); build(1.0); lights(); camera(1.0 if what == 'look' else OVER); setup(width, round(width * 9 / 16), spp)
    if os.environ.get('CROP'): x = bpy.context.scene.render; x.use_border = x.use_crop_to_border = True; x.border_min_x, x.border_min_y, x.border_max_x, x.border_max_y = map(float, os.environ['CROP'].split(','))
    if what == 'look': im(grade(shoot(exr))).save(out); sys.exit()
    save = lambda a, n, q: im(a).save(os.path.join(out, n), quality=q, method=6)
    cam = bpy.data.objects.get('cam')
    if 'photo' in parts: lit = shoot(exr); print('brightest', lit.max(), 'median', np.median(lit)); np.save(os.path.join(tmp, 'photo.npy'), lit); save(np.clip(lit / TOP, 0, 1) ** (1 / GAMMA), f'{SET}.webp', 97); im(grade(lit)).save(os.path.join(tmp, 'photo.png'))
    if 'env' in parts:
        c = bpy.data.cameras.new('pano'); c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; o = link(bpy.data.objects.new('pano', c)); o.location = B.G(0, 0.8, 0)
        # Middle of the picture looks along +x and v runs up +y: exactly three's EquirectangularReflectionMapping, so no turning in the game.
        o.rotation_euler = (math.pi / 2, 0, -math.pi / 2); bpy.context.scene.camera = o
        for x in bpy.data.objects:
            if x.name.split('.')[0] in ('shade', 'bulb', 'pane'): x.visible_camera = True
        setup(1024, 512, max(64, spp // 2)); e = shoot(exr); print('env brightest', e.max(), 'mean', e.mean()); save(np.clip(e / ENVTOP, 0, 1) ** (1 / ENVGAMMA), ENV, 95); im(grade(e)).save(os.path.join(tmp, 'env.png'))
        for x in bpy.data.objects:
            if x.name.split('.')[0] in ('shade', 'bulb', 'pane'): x.visible_camera = False
        bpy.context.scene.camera = cam
    if 'paint' in parts: flat(); setup(width // 2, round(width * 9 / 16) // 2, 24); bpy.context.scene.cycles.use_denoising = False; save(np.clip(shoot(exr), 0, 1) ** (1 / 2.2), f'{SET}-paint.webp', 92)
    fov = 2 * math.degrees(math.atan(math.tan(math.radians(B.FOV / 2)) * OVER)); un = lambda d: {k: list(v) if isinstance(v, tuple) else v for k, v in d.items()}
    json.dump({
        'about': 'Game space, y up. set.webp was taken by the game camera with its frustum widened: tan(fov/2) * over, both ways. Project with a camera at/to and fov=photoFov, or take normal screen uv and use (uv - 0.5) / over + 0.5.',
        'camera': {'at': B.CAM['at'], 'to': B.CAM['to'], 'fov': B.FOV, 'aspect': 16 / 9}, 'over': OVER, 'photoFov': fov, 'size': [width, round(width * 9 / 16)],
        'photo': {'file': f'{SET}.webp', 'top': TOP, 'gamma': GAMMA, 'decode': 'linear = pow(texel, gamma) * top; load as NoColorSpace'}, 'paint': {'file': f'{SET}-paint.webp', 'gamma': 2.2, 'decode': 'linear = pow(texel, 2.2); or load as sRGB'},
        'env': {'file': ENV, 'top': ENVTOP, 'gamma': ENVGAMMA, 'at': [0, 0.8, 0], 'decode': 'linear = pow(texel, gamma) * top; equirect in three\'s own orientation'},
        'key': {'cone': 29, 'blend': 1.0, 'radius': 0.9, **un(KEY)}, 'cold': un(COLD), 'fill': un(FILL), 'floor': [list(p) for p in B.ARENA],
        'rim': {'felt': [0, 0.4, 0.35], 'iron': [0.34, 1.26, 0.85], 'about': '[starts, ends (outside the floor outline), height]'},
    }, open(os.path.join(MASTERS, f'{SET}.json'), 'w'), indent=1)
    print('files', {f: os.path.getsize(os.path.join(out, f)) // 1024 for f in os.listdir(out)})
