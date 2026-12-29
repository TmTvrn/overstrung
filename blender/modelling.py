"""Shapes, and shaders on one screen, for the room and the cast alike: Blender's Z up. Everything is built from numbers here, then path traced
or baked. room_tools.py and character_tools.py add what only the one or the other wants; import those, not this.
From the owner's Bomberman kitchen (kitchen/blender/kit.py)."""
import bpy, bmesh, math, random
from mathutils import Vector, noise

#: 1 for stills. The baked, real-time cast uses fewer facets and lets the normal map do the rest.
LOD = 1.0
def facets(n, least=8): return max(least, int(round(n * LOD / 2)) * 2)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'
    s.view_settings.view_transform = 'AgX'
    return s

def link(o, parent=None):
    bpy.context.scene.collection.objects.link(o)
    if parent: o.parent = parent
    return o

def empty(name, at=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None); o.location = at
    return link(o, parent)

def smooth(o):
    for p in o.data.polygons: p.use_smooth = True
    return o
#: What is done to everything made. The cast has more to do than this.
finish = smooth

def from_bm(name, bm, mat=None, parent=None):
    me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me), parent)
    if mat: me.materials.append(mat)
    return finish(o)

def catmull(pts, n):
    """Round off a polyline: n points per span."""
    out = []; P = [Vector(p) for p in pts]; n = max(2, round(n * LOD))
    for i in range(len(P) - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        for k in range(n):
            t = k / n
            out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-1]]

def lathe(name, profile, seg=96, mat=None, parent=None, dent=0.0, seed=0):
    """Spin (radius, height) points round Z. `dent` knocks it about a bit, as a life in a kitchen would."""
    bm = bmesh.new(); rings = []; seg = facets(seg, 12)
    for r, z in profile:
        if r < 1e-5: rings.append([bm.verts.new((0, 0, z))]); continue
        ring = []
        for i in range(seg):
            a = math.tau * i / seg; v = Vector((math.cos(a) * r, math.sin(a) * r, z))
            if dent:
                q = noise.noise(v * 2.6 + Vector((seed, 0, 0))) + 0.5 * noise.noise(v * 6 + Vector((0, seed, 0)))
                v.x += math.cos(a) * q * dent; v.y += math.sin(a) * q * dent
            ring.append(bm.verts.new(v))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        if len(a) == 1 and len(b) == 1: continue
        for i in range(seg):
            j = (i + 1) % seg
            if len(a) == 1: bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1: bm.faces.new((a[i], a[j], b[0]))
            else: bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return from_bm(name, bm, mat, parent)

def tube(name, pts, radii, seg=24, mat=None, parent=None, caps=True):
    """A pipe of changing width along a path."""
    P = [Vector(p) for p in pts]; bm = bmesh.new(); rings = []; up = Vector((1, 0, 0)); seg = facets(seg, 6)
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        if abs(d.dot(up)) > 0.95: up = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((0, 1, 0))
        n = (up - d * up.dot(d)).normalized(); b = d.cross(n); up = n
        r = radii[i] if hasattr(radii, '__len__') else radii
        rings.append([bm.verts.new(p + n * math.cos(math.tau * k / seg) * r + b * math.sin(math.tau * k / seg) * r) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    if caps: bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return from_bm(name, bm, mat, parent)

def ball(name, r, at=(0, 0, 0), scale=(1, 1, 1), mat=None, parent=None, sub=4):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=max(1, sub - (LOD < 1)), radius=r)
    for v in bm.verts: v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2]))
    o = from_bm(name, bm, mat, parent); o.location = at
    return o

def block(name, size, at=(0, 0, 0), bevel=0.01, mat=None, parent=None, seg=3, wobble=0.0, seed=0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    rnd = random.Random(seed)
    for v in bm.verts: v.co = Vector((v.co.x * size[0] + rnd.uniform(-1, 1) * wobble, v.co.y * size[1] + rnd.uniform(-1, 1) * wobble, v.co.z * size[2] + rnd.uniform(-1, 1) * wobble))
    if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=seg, profile=0.6, affect='EDGES')
    o = from_bm(name, bm, mat, parent); o.location = at
    return o

# --- Materials ----------------------------------------------------------------------------------

class Nodes:
    """Just enough sugar to write a shader on one screen."""
    def __init__(self, name):
        self.mat = bpy.data.materials.new(name); self.mat.use_nodes = True
        self.t = self.mat.node_tree; self.t.nodes.clear()
        self.out = self.t.nodes.new('ShaderNodeOutputMaterial'); self.b = self.t.nodes.new('ShaderNodeBsdfPrincipled')
        self.t.links.new(self.b.outputs[0], self.out.inputs[0])
        self.obj = self.where()
    def where(self): return self.add('ShaderNodeTexCoord').outputs['Object']
    def add(self, kind, **kw):
        n = self.t.nodes.new(kind)
        for k, v in kw.items(): setattr(n, k, v)
        return n
    def put(self, socket, v):
        if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, socket)
        elif isinstance(v, (tuple, list)) and len(v) == 3 and socket.type == 'RGBA': socket.default_value = (*v, 1)
        elif socket.type == 'RGBA': socket.default_value = (v, v, v, 1)
        else: socket.default_value = v
    def set(self, **kw):
        for k, v in kw.items(): self.put(self.b.inputs[k.replace('_', ' ')], v)
        return self
    def map(self, scale=(1, 1, 1), rot=(0, 0, 0), at=(0, 0, 0), src=None):
        n = self.add('ShaderNodeMapping'); self.put(n.inputs['Vector'], src or self.obj)
        n.inputs['Scale'].default_value = scale; n.inputs['Rotation'].default_value = rot; n.inputs['Location'].default_value = at
        return n.outputs[0]
    def noise(self, scale=5, detail=6, rough=0.55, dist=0.0, vec=None):
        n = self.add('ShaderNodeTexNoise'); self.put(n.inputs['Vector'], vec or self.obj)
        n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = dist
        return n.outputs[0]
    def cells(self, scale=5, vec=None, feature='F1', out='Distance', rand=1.0):
        n = self.add('ShaderNodeTexVoronoi', feature=feature); self.put(n.inputs['Vector'], vec or self.obj); n.inputs['Scale'].default_value = scale; n.inputs['Randomness'].default_value = rand
        return n.outputs[out]
    def ramp(self, v, lo, hi, a=0.0, b=1.0):
        n = self.add('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); self.put(n.inputs[0], v)
        for i, x in enumerate((lo, hi, a, b)): self.put(n.inputs[i + 1], x)
        return n.outputs[0]
    def math(self, op, a, b=0.0):
        n = self.add('ShaderNodeMath', operation=op, use_clamp=False); self.put(n.inputs[0], a); self.put(n.inputs[1], b)
        return n.outputs[0]
    def mix(self, f, a, b):
        n = self.add('ShaderNodeMix', data_type='RGBA'); self.put(n.inputs[0], f); self.put(n.inputs[6], a); self.put(n.inputs[7], b)
        return n.outputs[2]
    def bump(self, h, strength=0.3, dist=0.01, prev=None):
        n = self.add('ShaderNodeBump'); n.inputs['Strength'].default_value = strength; n.inputs['Distance'].default_value = dist; self.put(n.inputs['Height'], h)
        if prev: self.put(n.inputs['Normal'], prev)
        return n.outputs[0]
    def crease(self, dist=0.08):
        n = self.add('ShaderNodeAmbientOcclusion', samples=8); n.inputs['Distance'].default_value = dist
        return n.outputs['AO']
    def height(self):
        s = self.add('ShaderNodeSeparateXYZ'); self.put(s.inputs[0], self.obj); return s.outputs[2]
