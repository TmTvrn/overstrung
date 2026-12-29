"""What the cast is made of. Everybody faces -Y (glTF +Z), and 1 unit is about a centimetre. The shapes and the shader sugar are in
modelling.py."""
import modelling
from mathutils import Matrix
from modelling import *

def sharpened(o, angle=50):
    """Hard edges stay hard, and every point remembers where it was in its own part, before joining: the paint goes by that."""
    me = o.data; co = [0.0] * (3 * len(me.vertices)); me.vertices.foreach_get('co', co); me.attributes.new('loc', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', co)
    smooth(o); me.set_sharp_from_angle(angle=math.radians(angle))
    m = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); m.keep_sharp = True
    return o
modelling.finish = sharpened

class Nodes(Nodes):
    def where(self): return self.add('ShaderNodeAttribute', attribute_name='loc').outputs['Vector']
    def edge(self, dist=0.05):
        """1 on outer edges, 0 on flats. Looks inward for the far side, so it doesn't care how fine the mesh is."""
        n = self.add('ShaderNodeAmbientOcclusion', samples=8, inside=True, only_local=True); n.inputs['Distance'].default_value = dist
        return self.ramp(n.outputs['AO'], 0.62, 0.93, 1, 0)
    def worn(self, dist=0.05, scale=6, amount=0.5):
        """Edges, but broken up the way hands and knocks break them up."""
        return self.ramp(self.math('ADD', self.edge(dist), self.math('MULTIPLY', self.noise(scale, 5, 0.65), 1.2)), 1.45 - amount, 1.65 - amount)
    def xyz(self, vec=None):
        s = self.add('ShaderNodeSeparateXYZ'); self.put(s.inputs[0], vec or self.obj); return s.outputs
    def image(self, path, vec, data=True):
        n = self.add('ShaderNodeTexImage', extension='CLIP'); n.image = bpy.data.images.load(path, check_existing=True)
        if data: n.image.colorspace_settings.name = 'Non-Color'
        self.put(n.inputs[0], vec); return n.outputs[0]

def tint(c, k): return tuple(min(1, x * k) for x in c)

def metal(name, color, rough=0.3, dirt=(0.05, 0.03, 0.02), grime=0.85, wear=0.5, pits=0.25, scale=1.0, brush=None, tarnish=0.4):
    """Handled metal: dark in the creases, dulled in patches, bright and scuffed where things rub."""
    m = Nodes(name); a, b, f = m.noise(2.6 * scale, 6, 0.6, 0.5), m.noise(9 * scale, 6, 0.7), m.noise(45 * scale, 3, 0.7)
    scratch = m.noise(13 * scale, 3, 0.85, 0, m.map((1, 1, 16), (0.6, 0.4, 0.2)))
    base = m.mix(m.ramp(a, 0.38, 0.68, 0, tarnish), color, tint(color, 0.42))
    base = m.mix(m.ramp(b, 0.60, 0.74, 0, tarnish), base, tint(color, 0.25))
    dirty = m.ramp(m.math('ADD', m.crease(0.13), m.math('MULTIPLY', b, 0.4)), 0.72, 1.12, grime, 0)
    worn = m.worn(0.05, 7 * scale, wear)
    worn = m.math('MULTIPLY', worn, m.math('SUBTRACT', 1.0, dirty)); base = m.mix(dirty, base, dirt); base = m.mix(worn, base, tint(color, 1.25))
    r = m.math('ADD', m.ramp(a, 0.3, 0.7, rough * 0.75, rough * 1.5), m.ramp(scratch, 0.5, 0.75, 0, 0.13))
    n = m.bump(f, pits, 0.008); n = m.bump(scratch, 0.16, 0.008, n)
    if brush: n = m.bump(m.noise(5, 3, 0.7, 0, m.map(brush)), 0.2, 0.01, n)
    m.set(Base_Color=base, Metallic=m.math('SUBTRACT', 1.0, m.math('MULTIPLY', dirty, 0.75)), Roughness=m.mix(dirty, m.mix(worn, r, rough * 0.7), 0.8), Normal=n)
    return m
BRASS, COPPER, STEEL, SILVER = (0.83, 0.55, 0.20), (0.93, 0.42, 0.20), (0.60, 0.59, 0.57), (0.84, 0.81, 0.75)

def brass(name='brass', **k): return metal(name, BRASS, **{'rough': 0.27, **k}).mat
def steel(name='steel', **k): return metal(name, STEEL, **{'rough': 0.32, 'dirt': (0.035, 0.022, 0.015), **k}).mat

def painted(name, color, under=(0.32, 0.31, 0.30), wear=0.45, rough=0.22):
    """Black japanning: thick, glossy, chipped to bright metal with a brown halo."""
    m = Nodes(name); a, b = m.noise(3, 6, 0.6), m.noise(14, 5, 0.7)
    chip = m.worn(0.06, 5, wear); halo = m.worn(0.06, 5, wear + 0.14)
    base = m.mix(m.ramp(a, 0.35, 0.7), color, tint(color, 1.9)); base = m.mix(m.math('MULTIPLY', halo, 0.8), base, (0.14, 0.055, 0.02)); base = m.mix(chip, base, under)
    n = m.bump(a, 0.12, 0.05); n = m.bump(m.math('SUBTRACT', 1.0, chip), 0.8, 0.02, n); n = m.bump(m.math('MULTIPLY', chip, b), 0.5, 0.02, n)
    m.set(Base_Color=base, Metallic=chip, Roughness=m.mix(chip, m.ramp(b, 0.3, 0.75, rough, rough * 2.2), 0.36), Normal=n)
    return m.mat

def walnut(name, axis=2, book=False, wear=0.45, at=(0, 0, 0), dark=(0.055, 0.020, 0.008), light=(0.36, 0.155, 0.050)):
    """Figured veneer under old varnish. `book` mirrors the figure about x = 0, as matched leaves are laid."""
    m = Nodes(name); vec = m.map(at=at)
    if book:
        s = m.xyz(vec); c = m.add('ShaderNodeCombineXYZ'); m.put(c.inputs[0], m.math('ABSOLUTE', s[0])); m.put(c.inputs[1], s[1]); m.put(c.inputs[2], s[2]); vec = c.outputs[0]
    k = [1.7] * 3; k[axis] = 0.42; w = m.map(tuple(k), src=vec)
    warp = m.noise(0.8, 3, 0.5, 0.6, w); grain = m.noise(1.5, 5, 0.6, 2.6, w)
    wave = m.math('PINGPONG', m.math('ADD', m.math('MULTIPLY', grain, 7.5), m.math('MULTIPLY', warp, 5)), 1.0)
    p = [26] * 3; p[axis] = 1.6; pore = m.noise(1, 4, 0.7, 0.3, m.map(tuple(p), src=vec))
    q = [1.0] * 3; q[axis] = 5.0; curl = m.noise(1.1, 3, 0.5, 0.8, m.map(tuple(q), src=vec))
    base = m.mix(m.ramp(wave, 0.05, 0.95), dark, light); base = m.mix(m.ramp(curl, 0.42, 0.66, 0, 0.45), base, tint(light, 1.5)); base = m.mix(m.ramp(pore, 0.56, 0.72, 0, 0.75), base, tint(dark, 0.4))
    rub, bare = m.worn(0.07, 3.2, wear + 0.12), m.worn(0.045, 4, wear)
    base = m.mix(m.ramp(m.crease(0.25), 0.4, 0.95, 0.8, 0), base, (0.018, 0.009, 0.005)); base = m.mix(m.math('MULTIPLY', rub, 0.55), base, (0.40, 0.19, 0.07)); base = m.mix(bare, base, (0.52, 0.34, 0.18))
    scuff = m.noise(9, 4, 0.8, 0, m.map((1, 9, 3), (0.4, 0.7, 0.2)))
    n = m.bump(pore, 0.15, 0.012); n = m.bump(m.noise(1.3, 3, 0.5), 0.1, 0.08, n); n = m.bump(m.math('SUBTRACT', 1.0, bare), 0.5, 0.02, n)
    m.set(Base_Color=base, Roughness=m.mix(bare, m.math('ADD', m.ramp(m.noise(1.7, 5, 0.65), 0.35, 0.7, 0.17, 0.38), m.ramp(scuff, 0.58, 0.74, 0, 0.25)), 0.75), Normal=n)
    return m.mat

def felt(name, color=(0.32, 0.018, 0.022)):
    m = Nodes(name); a, b = m.noise(24, 5, 0.8), m.noise(2.4, 5, 0.6)
    m.set(Base_Color=m.mix(m.ramp(b, 0.35, 0.7, 0, 0.6), m.mix(a, tint(color, 0.55), tint(color, 1.5)), tint(color, 0.35)), Roughness=0.96, Normal=m.bump(a, 0.8, 0.03))
    return m.mat

def cork(name):
    m = Nodes(name); c = m.cells(9, None, 'F1', 'Color'); s = m.xyz(c)[0]; e = m.cells(9)
    base = m.mix(s, (0.26, 0.12, 0.05), (0.55, 0.32, 0.15)); base = m.mix(m.ramp(s, 0.86, 0.9), base, (0.05, 0.02, 0.01)); base = m.mix(m.ramp(m.crease(0.2), 0.4, 0.95, 0.8, 0), base, (0.03, 0.015, 0.01))
    m.set(Base_Color=base, Roughness=0.9, Normal=m.bump(e, 0.7, 0.03, m.bump(m.noise(30, 4), 0.5, 0.02)))
    return m.mat

def glassy(name, color, rough=0.07):
    m = Nodes(name); a = m.noise(5, 5, 0.6); s = m.noise(20, 4, 0.85, 0, m.map((1, 1, 14), (0.5, 0.4, 0)))
    m.set(Base_Color=m.mix(m.ramp(a, 0.3, 0.7), color, tint(color, 0.55)), Roughness=m.math('ADD', rough, m.ramp(s, 0.6, 0.75, 0, 0.25)), Normal=m.bump(s, 0.06, 0.01))
    return m.mat

# --- More shapes ---------------------------------------------------------------------------------

def loft(name, rings, mat=None, parent=None, caps=True, angle=50):
    """Skin a list of closed rings that all have the same number of points."""
    bm = bmesh.new(); R = [[bm.verts.new(p) for p in r] for r in rings]; n = len(R[0])
    for a, b in zip(R, R[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if caps: bm.faces.new(R[0][::-1]); bm.faces.new(R[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return from_bm(name, bm, mat, parent)

def plate(name, pts, t, bevel=0.02, mat=None, parent=None, seg=2, inner=None):
    """A flat shape cut from sheet: outline in local x, y; thickness runs from z = 0 to t. `inner` (same count) cuts a hole."""
    bm = bmesh.new(); n = len(pts)
    if inner:
        lo, li = [bm.verts.new((*p, 0)) for p in pts], [bm.verts.new((*p, 0)) for p in inner]; hi, hj = [bm.verts.new((*p, t)) for p in pts], [bm.verts.new((*p, t)) for p in inner]; side = []
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((hi[i], hi[j], hj[j], hj[i])); bm.faces.new((lo[j], lo[i], li[i], li[j])); bm.faces.new((lo[i], lo[j], hi[j], hi[i])); bm.faces.new((li[j], li[i], hj[i], hj[j]))
        rims = {frozenset(x) for l in (lo, li, hi, hj) for x in zip(l, l[1:] + l[:1])}
        edges = [e for e in bm.edges if frozenset(e.verts) in rims]
    else:
        a, b = [bm.verts.new((*p, 0)) for p in pts], [bm.verts.new((*p, t)) for p in pts]; bm.faces.new(a[::-1]); bm.faces.new(b)
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
        bm.normal_update(); edges = [e for e in bm.edges if e.calc_face_angle(0) > 0.6]
    if bevel: bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=seg, profile=0.6, affect='EDGES', clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return from_bm(name, bm, mat, parent)

def gear(name, r, teeth, t, mat, parent, hub=0.2, spokes=5, rim=0.72, bevel=0.012, tooth=0.14):
    """Lies in local x, y with its axle along z, centred on z = 0."""
    g = []; h = r * tooth
    for i in range(teeth):
        for f, q in ((0.0, r - h), (0.30, r - h), (0.42, r), (0.72, r), ): a = math.tau * (i + f) / teeth; g.append((math.cos(a) * q, math.sin(a) * q))
    out = [plate(name, g, t, bevel, mat, parent, 1, [(x * rim * r / math.hypot(x, y), y * rim * r / math.hypot(x, y)) for x, y in g])]
    out.append(lathe(name + 'hub', [(0, t * 0.5), (r * hub * 0.8, t * 0.5), (r * hub, t * 0.35), (r * hub, -t * 0.35), (r * hub * 0.8, -t * 0.5), (0, -t * 0.5)], 18, mat, parent)); out[0].location.z = -t / 2
    for i in range(spokes):
        a = math.tau * i / spokes; w = r * 0.085; s = plate(name + 'sp', [(r * hub * 0.7, -w * 1.5), (r * (rim + 0.03), -w), (r * (rim + 0.03), w), (r * hub * 0.7, w * 1.5)], t * 0.7, bevel, mat, parent, 1); s.rotation_euler[2] = a; s.location.z = -t * 0.35; out.append(s)
    return out

def squares(name, prof, mat=None, parent=None, corner=0.12, k=4, depth=None):
    """Mouldings: (half width, z) swept round a square with softened corners."""
    rings = []
    for w, z in prof:
        r = min(corner, w * 0.5); ring = []
        for q in range(4):
            cx, cy = ((1, 1), (-1, 1), (-1, -1), (1, -1))[q]
            for i in range(k): a = math.pi / 2 * (q + i / (k - 1)); ring.append((cx * (w - r) + math.cos(a) * r, cy * (w - r) + math.sin(a) * r, z))
        rings.append(ring)
    return loft(name, rings, mat, parent)

def plain(name, color, rough=0.4, metallic=0.0):
    m = Nodes(name); m.set(Base_Color=color, Roughness=rough, Metallic=metallic); return m.mat
