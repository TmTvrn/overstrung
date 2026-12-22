"""Bakes one of the cast to a real-time PBR model: python cast_bake.py tuner|thimble|marble|scissors|metronome|bits <out dir> [size] [margin of scratch]
Every empty becomes one mesh with its origin on the pivot. Needs pillow; CAST_PY can name a folder that has it.
Adapted from the owner's kitchen/blender/bake.py."""
import sys, os, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
if os.environ.get('CAST_PY'): sys.path.append(os.environ['CAST_PY'])
import cast, numpy as np
from cast_kit import *
from PIL import Image, ImageFilter

who, out, size = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 1024
tmp = os.path.join(os.environ.get('CAST_TMP', '/tmp'), 'cast_' + who); os.makedirs(tmp, exist_ok=True); os.makedirs(out, exist_ok=True)
t0 = time.time(); s = reset(); s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ.get('CAST_THREADS', 2)); s.cycles.samples = 5; s.cycles.use_denoising = False
root = getattr(cast, who)(); bpy.context.view_layer.update()
def pick(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
# One mesh per moving part: join its pieces in the pivot's own space. Their shaders remember where each piece was drawn.
P, tris = {}, 0
E = [x for x in s.objects if x.type == 'EMPTY']
texel = getattr(cast, 'TEXEL', {}).get(who, {})
for e in E:
    kids = [k for k in e.children if k.type == 'MESH']
    if not kids: continue
    for k in kids:
        q = next((v for n, v in texel.items() if k.name.startswith(n)), 1); k.data.attributes.new('texel', 'FLOAT', 'FACE').data.foreach_set('value', [q] * len(k.data.polygons))
    pick(kids)
    if any(k.modifiers for k in kids): bpy.ops.object.convert(target='MESH')
    for k in kids: k.data.transform(k.matrix_basis); k.matrix_basis = Matrix.Identity(4)
    if len(kids) > 1: bpy.ops.object.join()
    k = bpy.context.view_layer.objects.active; k.data.name = f'{who}_{e.name}_mesh'; P[e] = k; tris += sum(len(f.vertices) - 2 for f in k.data.polygons)
M = list(P.values())
for o in M:
    if not o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
pick(M); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.003, area_weight=0.4)
# Small parts get more than their share of the picture; they are what you see from above.
bpy.ops.object.mode_set(mode='OBJECT')
if texel:
    for o in M:
        q = o.data.attributes['texel'].data; uv = o.data.uv_layers.active.data
        for f in o.data.polygons:
            for l in f.loop_indices: uv[l].uv = uv[l].uv * q[f.index].value
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=0.003, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
# Bits all sit at the origin and blades overlap: slide the moving parts apart so none of them bakes another's shadow.
for i, n in enumerate(getattr(cast, 'APART', {}).get(who, [])): bpy.data.objects[n].location.x += 40 * (i + 1)

mats = {m for o in M for m in o.data.materials if m}
def image(name, colour):
    i = bpy.data.images.new(name, size, size, float_buffer=True); i.colorspace_settings.name = 'Linear Rec.709' if colour else 'Non-Color'; return i
def aim(img):
    for m in mats:
        t = m.node_tree; n = t.nodes.get('BAKE') or t.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE'; n.image = img; t.nodes.active = n
def through(make):
    """Send one of the shader's inputs straight to the film, and hand back a way to undo it."""
    undo = []
    for m in mats:
        t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); o = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); e = t.nodes.new('ShaderNodeEmission'); make(t, b, e.inputs[0]); t.links.new(e.outputs[0], o.inputs[0]); undo.append((t, b, o, e))
    return lambda: [(t.links.new(b.outputs[0], o.inputs[0]), t.nodes.remove(e)) for t, b, o, e in undo]
def feed(t, src, dst):
    if src.is_linked: t.links.new(src.links[0].from_socket, dst)
    else: v = src.default_value; dst.default_value = tuple(v) if hasattr(v, '__len__') else ((v, v, v, 1) if dst.type == 'RGBA' else v)
def orm(t, b, dst):
    c = t.nodes.new('ShaderNodeCombineColor'); c.inputs[0].default_value = 1; feed(t, b.inputs['Roughness'], c.inputs[1]); feed(t, b.inputs['Metallic'], c.inputs[2]); t.links.new(c.outputs[0], dst)
def bake(kind, img): aim(img); pick(M); bpy.ops.object.bake(type=kind, use_clear=False, margin=6, margin_type='EXTEND')
B, O, N, A = image('base', True), image('orm', False), image('normal', False), image('ao', False)
N.generated_color = (0.5, 0.5, 1, 1); A.generated_color = (1, 1, 1, 1)
u = through(lambda t, b, d: feed(t, b.inputs['Base Color'], d)); bake('EMIT', B); u()
u = through(orm); bake('EMIT', O); u()
glows = any(next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'].default_value > 0 for m in mats)
def glow(t, b, dst):
    if b.inputs['Emission Strength'].default_value > 0: feed(t, b.inputs['Emission Color'], dst)
    else: dst.default_value = (0, 0, 0, 1)
if glows: G = image('glow', True); u = through(glow); bake('EMIT', G); u()
s.cycles.samples = 3; bake('NORMAL', N); s.cycles.samples = 24; w = bpy.data.worlds.new('w'); s.world = w; w.light_settings.distance = 1.2; bake('AO', A)
def arr(i): a = np.empty(size * size * 4, np.float32); i.pixels.foreach_get(a); return a.reshape(size, size, 4)[::-1, :, :3]
srgb = lambda x: np.where(x <= 0.0031308, x * 12.92, 1.055 * np.clip(x, 1e-6, None) ** (1 / 2.4) - 0.055)
save = lambda a, n: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(tmp, n))
o = arr(O).copy(); ao = np.asarray(Image.fromarray((np.clip(arr(A)[..., 0], 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255; o[..., 0] = ao
save(srgb(np.clip(arr(B), 0, 1)), 'base.png'); save(o, 'orm.png'); save(arr(N), 'normal.png')
if glows: save(srgb(np.clip(arr(G), 0, 1))[::2, ::2], 'glow.png')
for i, n in enumerate(getattr(cast, 'APART', {}).get(who, [])): bpy.data.objects[n].location.x -= 40 * (i + 1)

g = bpy.data.materials.new(who); g.use_nodes = True; t = g.node_tree; p = t.nodes['Principled BSDF']
def tex(f, data): n = t.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.join(tmp, f)); n.image.name = who + '_' + f[:-4]; n.image.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return n
t.links.new(tex('base.png', 0).outputs[0], p.inputs['Base Color']); q = tex('orm.png', 1); c = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(q.outputs[0], c.inputs[0]); t.links.new(c.outputs[1], p.inputs['Roughness']); t.links.new(c.outputs[2], p.inputs['Metallic'])
if glows: t.links.new(tex('glow.png', 0).outputs[0], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 1
nm = t.nodes.new('ShaderNodeNormalMap'); t.links.new(tex('normal.png', 1).outputs[0], nm.inputs[1]); t.links.new(nm.outputs[0], p.inputs['Normal'])
# The exporter looks for occlusion on a group with this name.
grp = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree'); grp.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat'); gn = t.nodes.new('ShaderNodeGroup'); gn.node_tree = grp; t.links.new(c.outputs[0], gn.inputs[0])
for m in M: m.data.materials.clear(); m.data.materials.append(g)
swap, info = {}, []
for e in E:
    name = e.name; k = P.get(e); e.name = name + '__'; o = bpy.data.objects.new(name, k.data if k else None); s.collection.objects.link(o); swap[e] = o
    if k:
        for a in ('loc', 'texel'): k.data.attributes.remove(k.data.attributes[a])
        bpy.data.objects.remove(k)
for e, o in swap.items():
    if e.parent: o.parent = swap[e.parent]
    o.matrix_basis = e.matrix_basis.copy(); o.location = e.location
for e, o in swap.items():
    v = o.location; info.append(f'{o.name}<{o.parent.name if o.parent else "-"} at glTF ({v.x:.3f},{v.z:.3f},{-v.y:.3f})')
for e in E: bpy.data.objects.remove(e)
bpy.ops.object.select_all(action='SELECT'); path = os.path.join(out, who + '.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_image_format='WEBP', export_image_quality=88, export_animations=False, export_apply=False)
print('BAKED', who, os.path.getsize(path) // 1024, 'KB', tris, 'tris', round(time.time() - t0, 1), 's\n  ' + '\n  '.join(info))
