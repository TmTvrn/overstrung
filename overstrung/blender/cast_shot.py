"""Photographs the cast: python cast_shot.py <out.png> <kit dir, or 'raw' for the unbaked shaders> '<json>' [w h samples]
json: {"items":[{"who":"tuner","at":[x,y],"turn":deg,"pose":{"armL":{"rx":20,"tz":3}},"tag":"a"}],"look":[x,y,z],"dist":9,"tilt":48,"lens":60}. Poses are in glTF axes, degrees."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cast_kit import *
from mathutils import Euler, Quaternion

out, kitdir, J = sys.argv[1], sys.argv[2], json.loads(sys.argv[3]); w, h, spp = (int(x) for x in (sys.argv[4:7] + ['900', '600', '32'][len(sys.argv[4:7]):]))
s = reset(); s.render.threads_mode = 'FIXED'; s.render.threads = 2
for it in J['items']:
    old = set(s.objects)
    if kitdir == 'raw': import cast; getattr(cast, it['who'])()
    else: bpy.ops.import_scene.gltf(filepath=os.path.join(kitdir, it['who'] + '.glb'))
    new = [o for o in s.objects if o not in old]; by = {o.name.split('.')[0]: o for o in new}
    for o in new: o.rotation_mode = 'QUATERNION'
    for n, p in it.get('pose', {}).items():
        o = by[n]
        # glTF x, y, z are Blender x, z, -y. Y first, then X, then Z: three.js order 'ZXY' reversed is close enough for a check.
        q = Quaternion((0, 0, 1), math.radians(p.get('ry', 0))) @ Quaternion((1, 0, 0), math.radians(p.get('rx', 0))) @ Quaternion((0, -1, 0), math.radians(p.get('rz', 0)))
        o.rotation_quaternion = o.rotation_quaternion @ q; o.location += Vector((p.get('tx', 0), -p.get('tz', 0), p.get('ty', 0)))
    if it.get('only'):
        for o in new:
            if o.type == 'MESH' and o.name.split('.')[0] not in it['only']: o.hide_render = True
    for o in new:
        if o.parent is None: o.location += Vector((*it['at'], it.get('up', 0))); o.rotation_quaternion = Quaternion((0, 0, 1), math.radians(it.get('turn', 0))) @ o.rotation_quaternion

# A stand-in soundboard: straight-grained spruce, a little dust.
m = Nodes('spruce'); v = m.map((9, 0.12, 1)); g = m.noise(1.3, 4, 0.5, 0.15, v); f = m.noise(9, 3, 0.7, 0, v); d = m.noise(0.6, 6, 0.6)
base = m.mix(m.ramp(g, 0.35, 0.65), (0.50, 0.27, 0.095), (0.30, 0.125, 0.036)); base = m.mix(m.ramp(d, 0.45, 0.75, 0, 0.45), base, (0.16, 0.07, 0.025))
m.set(Base_Color=base, Roughness=m.ramp(d, 0.35, 0.7, 0.30, 0.55), Normal=m.bump(f, 0.12, 0.01)); block('floor', (120, 120, 0.4), (0, 0, -0.2), 0, m.mat)
def lamp(at, to, color, power, size):
    d = bpy.data.lights.new('l', 'AREA'); d.color = color; d.energy = power; d.size = size; o = link(bpy.data.objects.new('l', d)); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True; e = wd.node_tree.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(os.path.join(bpy.utils.resource_path('LOCAL'), 'datafiles/studiolights/world/interior.exr')); wd.node_tree.links.new(e.outputs[0], wd.node_tree.nodes['Background'].inputs[0]); wd.node_tree.nodes['Background'].inputs[1].default_value = 0.22
look = Vector(J.get('look', (0, 0, 0.6))); D = J.get('dist', 9); k = J.get('spread', D / 9)
lamp(look + Vector((-6, 3, 7.5)) * k, look, (1.0, 0.68, 0.38), 1500 * k * k, 1.3 * k); lamp(look + Vector((7, 7, 5)) * k, look, (0.42, 0.60, 1.0), 900 * k * k, 2.6 * k)
a = math.radians(J.get('tilt', 50)); c = bpy.data.cameras.new('c'); c.lens = J.get('lens', 60); o = link(bpy.data.objects.new('c', c)); o.location = look + Vector((0, -math.cos(a), math.sin(a))) * D; o.rotation_euler = (look - o.location).to_track_quat('-Z', 'Y').to_euler(); s.camera = o; c.dof.use_dof = J.get('dof', True); c.dof.focus_distance = D; c.dof.aperture_fstop = 1.2 / k ** 0.5; c.clip_end = 500
s.render.resolution_x, s.render.resolution_y = w, h; s.cycles.samples = spp; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.max_bounces = 6; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.03; s.render.image_settings.file_format = 'PNG'; s.view_settings.look = 'AgX - Medium High Contrast'; s.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
