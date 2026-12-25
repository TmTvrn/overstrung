"""The place: inside an old concert grand. Built in game units, Blender axes (x, -z, y). Imported by photograph_room.py."""
import os, sys, re, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import room_tools
from room_tools import *
from shapely.geometry import Polygon, Point, LineString, box
from shapely import affinity

HERE = os.path.dirname(os.path.abspath(__file__)); FONTS = os.path.join(HERE, '..', '..', 'assets')
import json, subprocess
ARENA_JS = os.path.join(HERE, '..', 'src', 'shared', 'arena.js'); src = open(ARENA_JS).read()
nums = lambda s: [float(x) for x in re.findall(r'-?\d+\.?\d*', s)]
_all = json.loads(subprocess.run(['node', '--input-type=module', '-e', 'const a = await import(process.argv[1]); console.log(JSON.stringify({ floors: Object.fromEntries(Object.entries(a.FLOORS).map(([k, f]) => [k, f.outline])), sharps: a.SHARPS, key: a.KEY }))', 'file://' + os.path.abspath(ARENA_JS)], capture_output=True, text=True, check=True).stdout)
FLOORS = {k: [tuple(p) for p in v] for k, v in _all['floors'].items()}; SHARPS, KEY_W = _all['sharps'], _all['key']
ARENA = FLOORS['soundboard']
CAM = {k: nums(re.search(k + r': \[(.*?)\]', src)[1]) for k in ('at', 'to')}; FOV = float(re.search(r'fov: ([\d.]+)', src)[1])
G = lambda x, y, z: Vector((x, -z, y))          # game space -> Blender

def outline(area='soundboard'):
    """The sim's outline, with the bentside's five facets eased into the curve they stand for (never inside them)."""
    global ARENA
    ARENA = FLOORS[area]
    if area != 'soundboard': return Polygon([(x, -z) for x, z in ARENA])
    i = ARENA.index((12, 1.4)); j = ARENA.index((2.2, -7)); mid = [(p.x, p.y) for p in catmull([(x, z, 0) for x, z in ARENA[i:j + 1]], 10 * (1 / LODF()))]
    pts = [*ARENA[:i], *mid, *ARENA[j + 1:]]
    return Polygon([(x, -z) for x, z in pts])
def LODF(): return room_tools.LOD
OUT = None

def walk(ring, step):
    """Evenly spaced (point, outward normal) round a closed ring, anticlockwise seen from above."""
    from shapely.geometry import LinearRing
    r = LinearRing(ring); L = r.length; n = int(L / step); P = [r.interpolate(i * L / n) for i in range(n)]; s = 1 if r.is_ccw else -1; out = []
    for i in range(n):
        d = Vector((P[(i + 1) % n].x - P[i - 1].x, P[(i + 1) % n].y - P[i - 1].y)).normalized(); out.append((Vector((P[i].x, P[i].y)), Vector((d.y, -d.x)) * s))
    return out

def sweep(name, prof, mat, step=0.12, wob=0.0, seed=0):
    """Run a (distance outside the outline, height) section round the arena."""
    W = walk(OUT.buffer(0.25, quad_segs=6).buffer(-0.25, quad_segs=6).exterior.coords, step / room_tools.LOD); bm = bmesh.new(); rows = []
    for k, (d, h) in enumerate(prof):
        row = []
        for p, n in W:
            q = p + n * d; w = noise.noise(Vector((q.x * 0.9, q.y * 0.9, seed + k * 0.13))) * wob + noise.noise(Vector((q.x * 4, q.y * 4, seed + k * 0.3))) * wob * 0.4
            row.append(bm.verts.new((q.x + n.x * w * 0.5, q.y + n.y * w * 0.5, h + w)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(len(W)): j = (i + 1) % len(W); bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return from_bm(name, bm, mat)

def slab(name, poly, lo, hi, mat, bevel=0.06, res=3):
    """A flat casting with any holes, edges eased."""
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = (hi - lo) / 2 - bevel; c.bevel_depth = bevel; c.bevel_resolution = 1 if room_tools.LOD < 1 else res; c.offset = -bevel
    for p in ([poly] if poly.geom_type == 'Polygon' else poly.geoms):
        if room_tools.LOD < 1: p = p.simplify(0.05)
        for r in (p.exterior, *p.interiors):
            s = c.splines.new('POLY'); q = list(r.coords)[:-1]; s.points.add(len(q) - 1); s.use_cyclic_u = True
            for a, (x, y) in zip(s.points, q): a.co = (x, y, 0, 1)
    o = link(bpy.data.objects.new(name, c)); o.location.z = (lo + hi) / 2; c.materials.append(mat); return o

def text(s, size, at, turn, mat, depth=0.05, font=None, tilt=None, align='CENTER'):
    if room_tools.LOD < 1: return
    c = bpy.data.curves.new('text', 'FONT'); c.body = s; c.size = size; c.extrude = depth; c.bevel_depth = min(0.02, depth * 0.4); c.bevel_resolution = 1; c.align_x = align
    if font: c.font = font
    o = link(bpy.data.objects.new('text', c)); o.location = at; o.rotation_euler[2] = turn; c.materials.append(mat); return o

# --- What it is all made of ---------------------------------------------------------------------
def up(m):
    s = m.add('ShaderNodeSeparateXYZ'); m.put(s.inputs[0], m.add('ShaderNodeNewGeometry').outputs['Normal']); return s.outputs[2]
def dusty(m, base, rough, amount, tint=(0.23, 0.195, 0.155), prev=None):
    """Dust settles on what faces up, thick in the corners, wiped where hands go."""
    f = m.math('MULTIPLY', m.ramp(up(m), 0.6, 0.98), m.ramp(m.noise(0.55, 7, 0.68, 0.7), 0.34, 0.75, amount * 0.25, amount))
    f = m.math('MAXIMUM', f, m.math('MULTIPLY', m.ramp(m.crease(0.55), 0.3, 0.8, 1, 0), min(1, amount * 1.7)))
    f = m.math('MULTIPLY', f, m.ramp(m.noise(28, 4, 0.8), 0.25, 0.65, 0.55, 1))
    return m.mix(f, base, tint), m.mix(f, rough, 0.95), f

def spruce():
    m = Nodes('spruce'); T = -0.42
    v = m.map((1, 1, 1), (0, 0, T)); wander = m.noise(0.12, 1, 0.5, 0, v)
    sep = m.add('ShaderNodeSeparateXYZ'); m.put(sep.inputs[0], v); y = m.math('ADD', sep.outputs[1], m.math('MULTIPLY', wander, 0.22))
    comb = lambda sx, sy, sh=0.0: (lambda c: (m.put(c.inputs[0], m.math('MULTIPLY', sep.outputs[0], sx)), m.put(c.inputs[1], m.math('MULTIPLY', y, sy)), m.put(c.inputs[2], sh), c.outputs[0])[-1])(m.add('ShaderNodeCombineXYZ'))
    # Boards about 5 wide, each from another tree.
    n = m.math('FLOOR', m.math('DIVIDE', y, 4.7)); wn = m.add('ShaderNodeTexWhiteNoise', noise_dimensions='1D'); m.put(wn.inputs['W'], n); tone = wn.outputs[0]
    seam = m.ramp(m.math('PINGPONG', y, 2.35), 0.0, 0.022, 1, 0); shift = m.math('MULTIPLY', n, 7.3)
    rings = m.noise(1, 3, 0.55, 0, comb(0.012, 7.5, shift)); thin = m.noise(1, 4, 0.6, 0, comb(0.07, 30, shift)); silk = m.noise(1, 4, 0.65, 0.3, comb(1.7, 9.5, shift)); band = m.noise(1, 2, 0.5, 0, comb(0.02, 0.8, shift))
    late = m.ramp(rings, 0.47, 0.70)
    c = m.mix(band, (0.43, 0.205, 0.066), (0.55, 0.29, 0.105)); c = m.mix(m.math('MULTIPLY', late, 0.62), c, (0.20, 0.078, 0.024)); c = m.mix(m.ramp(thin, 0.5, 0.75, 0, 0.38), c, (0.17, 0.066, 0.02))
    c = m.mix(m.ramp(silk, 0.60, 0.78, 0, 0.20), c, (0.74, 0.46, 0.20)); c = m.mix(m.math('MULTIPLY', tone, 0.62), c, (0.23, 0.088, 0.030)); wn2 = m.add('ShaderNodeTexWhiteNoise', noise_dimensions='1D'); m.put(wn2.inputs['W'], m.math('ADD', n, 40.5)); c = m.mix(m.math('MULTIPLY', wn2.outputs[0], 0.30), c, (0.62, 0.33, 0.115))
    big = m.noise(0.16, 6, 0.6, 0.7); c = m.mix(m.ramp(big, 0.42, 0.72, 0, 0.40), c, (0.13, 0.052, 0.018)); c = m.mix(seam, c, (0.03, 0.012, 0.006))
    # Hairline scratches in the varnish, two families.
    scr = m.math('MAXIMUM', m.ramp(m.noise(1, 2, 0.5, 0, m.map((0.22, 26, 1), (0, 0, 0.9))), 0.715, 0.75), m.ramp(m.noise(1, 2, 0.5, 0, m.map((0.3, 30, 1), (0, 0, -0.35))), 0.725, 0.76)); c = m.mix(m.math('MULTIPLY', scr, 0.42), c, (0.72, 0.50, 0.28))
    rough = m.math('ADD', m.ramp(m.noise(0.7, 7, 0.65, 0.5), 0.3, 0.7, 0.42, 0.62), m.math('MULTIPLY', scr, 0.2))
    c, rough, f = dusty(m, c, rough, 0.16, (0.27, 0.20, 0.135)); near = m.crease(1.5); grime = m.ramp(near, 0.45, 0.97, 0.7, 0); c = m.mix(grime, c, (0.045, 0.021, 0.012)); drift = m.math('MULTIPLY', m.ramp(m.math('ADD', near, m.math('MULTIPLY', m.noise(1.6, 7, 0.72, 0.6), 0.55)), 0.80, 1.10, 1, 0), m.ramp(m.noise(22, 4, 0.8), 0.3, 0.62, 0.35, 0.9)); c = m.mix(m.math('MULTIPLY', drift, 0.72), c, (0.36, 0.285, 0.205)); rough = m.mix(drift, rough, 0.97)
    k = m.add('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); k.inputs[0].default_value = 1; m.put(k.inputs[6], c); m.put(k.inputs[7], (0.84, 0.82, 0.80)); c = k.outputs[2] # Darker, so steel and wire stand off it.
    nrm = m.bump(rings, 0.14, 0.02); nrm = m.bump(m.math('SUBTRACT', 1.0, seam), 0.5, 0.03, nrm); nrm = m.bump(thin, 0.10, 0.01, nrm)
    m.set(Base_Color=c, Roughness=rough, Normal=nrm, Coat_Weight=0.07, Coat_Roughness=0.5, Specular_IOR_Level=0.22); return m.mat

def gilt(name='gilt', shade=1.0):
    """Bronze powder under old varnish over sand-cast iron: bright where hands polish it, brown where they don't, iron at the corners."""
    m = Nodes(name); big, mid, fine = m.noise(0.5, 6, 0.62, 0.6), m.noise(2.6, 7, 0.66), m.noise(17, 4, 0.7)
    c = m.mix(m.ramp(big, 0.3, 0.7), (0.80, 0.48, 0.155), (0.56, 0.295, 0.08)); c = m.mix(m.ramp(mid, 0.42, 0.68, 0, 0.75), c, (0.29, 0.135, 0.04))
    grime = m.ramp(m.crease(0.4), 0.35, 0.95, 0.92, 0); c = m.mix(grime, c, (0.055, 0.026, 0.012))
    wear = m.ramp(m.math('ADD', m.ramp(m.edge(), 0.50, 0.60, 0, 0.55), m.math('MULTIPLY', mid, 0.62)), 0.62, 0.70); c = m.mix(m.math('MULTIPLY', wear, 0.85), c, m.mix(fine, (0.10, 0.075, 0.06), (0.30, 0.22, 0.16)))
    flake = m.ramp(m.math('ADD', m.noise(1.1, 8, 0.72, 0.3), m.math('MULTIPLY', fine, 0.10)), 0.66, 0.675); c = m.mix(flake, c, (0.050, 0.030, 0.022))
    r = m.math('ADD', m.ramp(mid, 0.3, 0.72, 0.24, 0.56), m.math('MULTIPLY', flake, 0.4)); c, r, f = dusty(m, c, r, 0.07, (0.26, 0.17, 0.09))
    if shade < 1: k = m.add('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); k.inputs[0].default_value = 1; m.put(k.inputs[6], c); m.put(k.inputs[7], (shade, shade * 0.92, shade * 0.84)); c = k.outputs[2]
    met = m.math('MULTIPLY', m.math('SUBTRACT', 1.0, f), m.math('SUBTRACT', 1.0, m.math('MULTIPLY', flake, 0.7)))
    n = m.bump(m.noise(6, 6, 0.66), 0.55, 0.07); n = m.bump(fine, 0.22, 0.02, n); n = m.bump(m.math('SUBTRACT', 1.0, flake), 0.6, 0.015, n)
    m.set(Base_Color=c, Metallic=met, Roughness=r, Normal=n); return m.mat

def felt(name='felt', col=(0.36, 0.013, 0.016), moth=1.0):
    m = Nodes(name); a, fuzz = m.noise(1.1, 6, 0.6), m.noise(34, 5, 0.8, 0.8)
    c = m.mix(m.ramp(a, 0.3, 0.7), col, tuple(x * 0.52 for x in col)); c = m.mix(m.ramp(fuzz, 0.45, 0.8, 0, 0.35), c, tuple(min(1, x * 1.7 + 0.03) for x in col))
    h = m.math('ADD', m.math('MULTIPLY', m.cells(1.15, None, 'F1'), 1.0), m.math('MULTIPLY', m.noise(8, 4, 0.7), 0.16)); hole = m.ramp(h, 0.20, 0.235, moth, 0); near = m.ramp(h, 0.22, 0.42, moth * 0.5, 0)
    c = m.mix(near, c, tuple(x * 0.45 + 0.02 for x in col)); c = m.mix(hole, c, (0.02, 0.007, 0.006)); r = 0.97; c, r, f = dusty(m, c, r, 0.26, (0.30, 0.20, 0.17))
    n = m.bump(m.noise(4.5, 5, 0.7), 0.9, 0.10); n = m.bump(fuzz, 1.0, 0.06, n); n = m.bump(m.math('SUBTRACT', 1.0, hole), 1.0, 0.09, n)
    m.set(Base_Color=c, Roughness=r, Normal=n, Specular_IOR_Level=0.1, Sheen_Weight=0.35, Sheen_Roughness=0.4, Sheen_Tint=(1.0, 0.45, 0.4)); return m.mat

def lacquer():
    m = Nodes('lacquer'); big = m.noise(0.4, 6, 0.65, 0.4)
    swirl = m.ramp(m.noise(1, 2, 0.5, 1.2, m.map((0.7, 26, 1), (0, 0, 0.5))), 0.62, 0.72)
    # Somebody's glass, one evening.
    p = m.map(at=(-12.7, -10.9, 0)); s = m.add('ShaderNodeSeparateXYZ'); m.put(s.inputs[0], p); far = m.math('SQRT', m.math('ADD', m.math('MULTIPLY', s.outputs[0], s.outputs[0]), m.math('MULTIPLY', s.outputs[1], s.outputs[1])))
    ring = m.math('MULTIPLY', m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', m.math('ADD', far, m.math('MULTIPLY', m.noise(1.5), 0.10)), 1.35)), 0.03, 0.09, 1, 0), m.ramp(m.noise(1.3, 3), 0.36, 0.52))
    chip = m.ramp(m.math('ADD', m.ramp(m.edge(), 0.50, 0.60, 0, 0.5), m.math('MULTIPLY', m.noise(3.2, 6, 0.7), 0.7)), 0.70, 0.73)
    c = m.mix(m.math('MULTIPLY', ring, 0.6), (0.0055, 0.0045, 0.005), (0.20, 0.175, 0.15)); c = m.mix(chip, c, (0.15, 0.06, 0.025))
    r = m.math('ADD', m.ramp(big, 0.35, 0.7, 0.07, 0.17), m.math('ADD', m.math('MULTIPLY', swirl, 0.07), m.math('MULTIPLY', m.math('MAXIMUM', ring, chip), 0.5))); c, r, f = dusty(m, c, r, 0.16, (0.20, 0.18, 0.16))
    m.set(Base_Color=c, Roughness=r, Coat_Weight=0.5, Coat_Roughness=0.05, Normal=m.bump(m.noise(1.2, 2), 0.05, 0.05)); return m.mat

def wound():
    """Copper wire wrapped tight round a steel core. Tubes are modelled along local X."""
    m = Nodes('wound'); s = m.add('ShaderNodeSeparateXYZ'); m.put(s.inputs[0], m.obj); lay = m.math('ADD', s.outputs[0], m.math('MULTIPLY', s.outputs[1], 0.12))
    turns = m.math('ABSOLUTE', m.math('SINE', m.math('MULTIPLY', lay, math.pi / 0.095))); rnd = m.add('ShaderNodeObjectInfo').outputs['Random']
    a = m.noise(0.55, 7, 0.68, 0.4, m.map(src=m.add('ShaderNodeNewGeometry').outputs['Position'])); c = m.mix(m.ramp(a, 0.32, 0.72), (0.90, 0.40, 0.19), (0.36, 0.125, 0.055)); c = m.mix(m.math('MULTIPLY', rnd, 0.6), c, (0.33, 0.13, 0.065)); c = m.mix(m.ramp(turns, 0.02, 0.38, 0.88, 0), c, (0.03, 0.010, 0.006))
    c = m.mix(m.ramp(m.noise(1.3, 6, 0.7), 0.66, 0.74, 0, 0.55), c, (0.13, 0.30, 0.23)); c, r, f = dusty(m, c, m.ramp(a, 0.3, 0.7, 0.24, 0.46), 0.42)
    m.set(Base_Color=c, Metallic=m.math('SUBTRACT', 1.0, f), Roughness=r, Normal=m.bump(turns, 0.9, 0.05)); return m.mat

def paper():
    m = Nodes('paper'); a = m.noise(0.7, 6, 0.65, 0.4); m.set(Base_Color=m.mix(m.ramp(a, 0.35, 0.75), (0.60, 0.50, 0.34), (0.40, 0.28, 0.15)), Roughness=0.93, Normal=m.bump(m.noise(6, 5, 0.7), 0.2, 0.03)); return m.mat
def pencil():
    m = Nodes('pencil'); m.set(Base_Color=(0.05, 0.046, 0.045), Roughness=0.5, Alpha=m.ramp(m.noise(30, 4, 0.8), 0.35, 0.5, 0.45, 1.0)); return m.mat

def nap(mat, rnd):
    """The strip of crimson felt under the iron lip: sagging, fuzzy, and eaten right through in three places."""
    W = walk(OUT.buffer(0.25, quad_segs=6).buffer(-0.25, quad_segs=6).exterior.coords, 0.05 / room_tools.LOD ** 2); bm = bmesh.new(); eaten = [(-6.4, 7.0, 0.75), (9.35, 3.95, 0.6), (-12.0, -2.6, 0.55), (4.6, -7.0, 0.45)]
    prof = [(0.0, -0.03), (-0.01, 0.10), (0.02, 0.22), (0.09, 0.31), (0.20, 0.35), (0.32, 0.34), (0.46, 0.28), (0.52, 0.0)]; rows = []
    def keep(p, k):
        g = 1.0
        for x, y, R in eaten: g = min(g, max(0.0, min(1.0, ((p - Vector((x, y))).length / R - 0.72 + 0.55 * noise.noise(Vector((p.x * 4, p.y * 4, k * 0.5)))) * 4)))
        return g
    for k, (d, h) in enumerate(prof):
        row = []
        for p, n in W:
            sag = 1 + 0.30 * noise.noise(Vector((p.x * 0.55, p.y * 0.55, 1.5))) + 0.16 * noise.noise(Vector((p.x * 2.4, p.y * 2.4, 5))); out = 0.09 * noise.noise(Vector((p.x * 0.8, p.y * 0.8, 9))) + 0.03 * noise.noise(Vector((p.x * 5, p.y * 5, k * 0.12)))
            g = keep(p, k); D = d + max(-0.05, -out) * (1 - k / 7) + (1 - g) * (0.40 - 0.4 * k / 7); q = p + n * D; row.append(bm.verts.new((q.x, q.y, h * sag * (0.05 + 0.95 * g) + 0.012 * noise.noise(Vector((q.x * 11, q.y * 11, k * 0.4))))))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(len(W)): j = (i + 1) % len(W); bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); from_bm('felt', bm, mat)
    if room_tools.LOD < 1: return
    # Loose fibres standing off it, so the edge is soft against the light.
    c = bpy.data.curves.new('fibres', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 0.0048; c.bevel_resolution = 0
    for _ in range(30000):
        i = rnd.randrange(len(W)); k = rnd.uniform(0.7, 6); p, n = W[i]
        if keep(p, k) < 0.4 and rnd.random() < 0.8: continue
        a = Vector(BASE(prof, k, p, n)); t = Vector((-n.y, n.x, 0)); u = Vector((n.x * (-0.9 if k < 3 else -0.1), n.y * (-0.9 if k < 3 else -0.1), 0.25 + 0.2 * k)).normalized(); L = rnd.uniform(0.035, 0.11)
        a += t * rnd.uniform(-0.03, 0.03); mid = a + u * L * 0.6 + t * rnd.uniform(-0.5, 0.5) * L; end = mid + u * L * 0.25 + t * rnd.uniform(-0.8, 0.8) * L
        sp = c.splines.new('POLY'); sp.points.add(2)
        for q, w in zip(sp.points, (a, mid, end)): q.co = (*w, 1)
    f = plain('fibre', (0.42, 0.028, 0.03), 0.95); c.materials.append(f); link(bpy.data.objects.new('fibres', c))
def BASE(prof, k, p, n):
    sag = 1 + 0.30 * noise.noise(Vector((p.x * 0.55, p.y * 0.55, 1.5))) + 0.16 * noise.noise(Vector((p.x * 2.4, p.y * 2.4, 5))); out = 0.09 * noise.noise(Vector((p.x * 0.8, p.y * 0.8, 9))) + 0.03 * noise.noise(Vector((p.x * 5, p.y * 5, k * 0.12)))
    j = int(k); d, h = (prof[j][m] + (prof[j + 1][m] - prof[j][m]) * (k - j) for m in (0, 1)); q = p + n * (d + max(-0.05, -out) * (1 - k / 7)); return (q.x, q.y, h * sag - 0.01)

# --- The piano ----------------------------------------------------------------------------------
def wire(name, a, b, r, mat, seg=14):
    """A straight string from a to b, its own X along its length."""
    a, b = Vector(a), Vector(b); L = (b - a).length; o = tube(name, [(0, 0, 0), (L, 0, 0)], r, seg, mat); o.location = a; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (b - a).to_track_quat('X', 'Z'); return o

def coil(at, r, turns, wr, mat, tail=None, seed=0):
    n = int(turns * (18 if room_tools.LOD == 1 else 7)); rnd = random.Random(seed); ph = rnd.uniform(0, 6)
    P = [(at[0] + math.cos(ph + math.tau * turns * i / n) * r, at[1] + math.sin(ph + math.tau * turns * i / n) * r, at[2] + i / n * turns * wr * 2.15) for i in range(n + 1)]
    if tail: a = ph + math.tau * turns; d = Vector((-math.sin(a), math.cos(a))); P += [(P[-1][0] + d.x * tail * k + math.cos(a) * -0.10 * k * k * tail, P[-1][1] + d.y * tail * k + math.sin(a) * -0.10 * k * k * tail, P[-1][2] + 0.25 * tail * k * k) for k in (0.3, 0.6, 1.0)]
    return tube('coil', P, wr, 8 if room_tools.LOD == 1 else 3, mat)

def pin(at, h, r, mat, turn=0.0, lean=(0, 0)):
    """A tuning pin: round shank, squared and tapered head."""
    e = empty('pin', at); e.rotation_euler = (lean[0], lean[1], turn); lathe('shank', [(0, -0.2), (r, -0.2), (r, h * 0.66), (r * 0.94, h * 0.70), (0, h * 0.70)], 20, mat, e)
    bm = bmesh.new(); bmesh.ops.create_cone(bm, segments=4, radius1=r * 1.18, radius2=r * 0.92, depth=h * 0.36, cap_ends=True)
    if room_tools.LOD == 1: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.025, segments=2, affect='EDGES')
    o = from_bm('head', bm, mat, e); o.location.z = h * 0.86; o.rotation_euler[2] = math.pi / 4
    for p in o.data.polygons: p.use_smooth = room_tools.LOD == 1
    return e

def build(lod=1.0):
    global OUT
    room_tools.LOD = lod; OUT = outline(); rnd = random.Random(7); hi = lod == 1
    CA = metal('castletters', (0.86, 0.55, 0.19), 0.24, 0.3)
    SP, AU, FE, LA, WO, PA, PE = spruce(), gilt(), felt(), lacquer(), wound(), paper(), pencil()
    ST = metal('steel', (0.46, 0.45, 0.44), 0.26, 0.15, 0.18); BL = metal('blued', (0.075, 0.095, 0.155), 0.22, 0.12, 0.10); BR = metal('brass', (0.74, 0.47, 0.17), 0.22, 0.12); MA = wood('maple', (0.20, 0.095, 0.036), (0.42, 0.23, 0.098), 0.8, 0.5); WN = wood('walnut', (0.035, 0.014, 0.008), (0.14, 0.055, 0.026), 0.9, 0.22)
    # Soundboard, fighting floor and all, running on underneath everything.
    s = block('floor', (60, 40, 0.4), (0, 2, -0.2), 0, SP)
    # Crimson felt, then the iron: rolled lip, hollow, flat web.
    nap(FE, rnd)
    sweep('rim', [(0.50, -0.05), (0.50, 0.40), (0.40, 0.47), (0.31, 0.55), (0.31, 0.65), (0.40, 0.77), (0.57, 0.84), (0.70, 0.85), (0.83, 0.79), (0.92, 0.68), (0.97, 0.52), (1.04, 0.42), (1.14, 0.385), (1.26, 0.38), (1.26, 0.0)], AU, 0.10, 0.045, 9)
    near = box(-40, -30, 40, -7.9)
    # The bentside's iron web: portholes, hitch pins, and the founder's words cast along the curve.
    curve = [(p, n) for p, n in walk(OUT.exterior.coords, 0.05) if p.x > 2.15 and p.y > -1.55 and (p.x < 11.99 or p.y > -1.5)]; curve.sort(key=lambda q: q[0].x - q[0].y)
    S = [0.0]
    for (a, _), (b, _) in zip(curve, curve[1:]): S.append(S[-1] + (b - a).length)
    def along(t, d):
        import bisect; i = min(len(S) - 1, bisect.bisect_left(S, t * S[-1])); p, n = curve[i]; n = sum((curve[max(0, min(len(curve) - 1, i + k))][1] for k in range(-14, 15)), Vector((0, 0))).normalized(); return p + n * d, n
    web = OUT.buffer(5.0, quad_segs=20).difference(OUT.buffer(1.15)).intersection(box(1.2, -7.9, 40, 40))
    for t in (0.10, 0.27, 0.44, 0.61, 0.78):
        p, n = along(t, 4.15); web = web.difference(affinity.rotate(affinity.scale(Point(p.x, p.y).buffer(1, quad_segs=16), 0.95, 0.42), math.degrees(math.atan2(n.y, n.x)) + 90))
    slab('web', web, -0.15, 0.42, gilt('old gilt', 0.42), 0.07) # Never dusted, never touched.
    # Iron bars across the frame.
    def bar(a, b, w=0.55, z=0.3, h=0.95): o = block('bar', ((Vector(b) - Vector(a)).length, w, h), (*((Vector(a) + Vector(b)) / 2), z + h / 2), 0.16, AU, wobble=0.0); o.rotation_euler[2] = math.atan2(b[1] - a[1], b[0] - a[0]); return o
    bar((1.7, 7.9), (2.6, 16)); bar((-12.0, 7.6), (-12.7, 16), 0.6)
    q, n = along(0.525, 1.0); bar(tuple(q), tuple(q + n * 4.2), 0.5, 0.3, 0.75)
    try: F = bpy.data.fonts.load(os.environ['SETFONT'])
    except Exception: F = None
    words = 'OVERSTRUNG'; words2 = 'FULL IRON FRAME'
    def arc(s, t0, t1, d, size):
        for i, ch in enumerate(s):
            if ch == ' ': continue
            p, n = along(t0 + (t1 - t0) * i / (len(s) - 1), d); text(ch, size, (p.x, p.y, 0.42), math.atan2(n.y, n.x) - math.pi / 2, CA, 0.09, F)
    arc(words, 0.045, 0.475, 1.82, 1.25); arc(words2, 0.575, 0.985, 1.88, 1.12)
    for i in range(17):
        t = 0.03 + i * 0.058
        if abs(t - 0.525) < 0.03: continue
        p, n = along(t, 3.38 if i % 2 else 3.24); o = lathe('hitch', [(0, 0.95), (0.085, 0.93), (0.10, 0.88), (0.10, 0.3)], 14, ST); o.location = (p.x, p.y, 0); o.rotation_euler = (n.y * -0.22, n.x * 0.22, 0)
        if i % 5 == 1: coil((p.x, p.y, 0.46), 0.15, 2.3, 0.035, ST, 0.9, i)
    # Bentside: black lacquer, with a sliver of the workshop past it.
    slab('bentside', OUT.buffer(7.0, quad_segs=24).difference(OUT.buffer(5.05, quad_segs=24)).intersection(box(4.6, -7, 40, 40)), -0.6, 1.9, LA, 0.16, 5)
    sweep_felt = OUT.buffer(5.06, quad_segs=24).difference(OUT.buffer(4.84, quad_segs=24)).intersection(box(3.2, -7, 40, 40)); slab('listing', sweep_felt, 0.35, 0.72, FE, 0.05)
    # Past the case: a dark bench.
    slab('bench', box(4.7, -7, 40, 40).difference(OUT.buffer(6.8, quad_segs=24)), -0.3, 0.05, wood('bench', (0.012, 0.006, 0.004), (0.05, 0.022, 0.012), 0.6, 0.85), 0.02)
    # Pin block along the near edge.
    slab('pinblock', box(-30, -16, 30, -8.12), -0.2, 0.33, MA, 0.05)
    x = -12.6; i = 0
    while x < 12.9:
        for row, y in enumerate((-8.62, -9.36, -10.1)):
            X = x + (0.0, 0.42, 0.84)[row] + rnd.uniform(-0.03, 0.03)
            if min(abs(X + 3.95), abs(X - 5.65)) < 1.0 and row: continue
            if (i * 7 + row * 3) % 13 == 5: # Pulled: only the bored hole is left.
                lathe('hole', [(0, 0.336), (0.17, 0.336), (0.2, 0.332)], 16, plain('bore', (0.006, 0.003, 0.002), 1)).location = (X, y, 0); continue
            h = 1.02 + rnd.uniform(-0.07, 0.07); pin((X, y, 0.3), h, 0.155, BL, rnd.uniform(0, 1.5), (rnd.uniform(-0.04, 0.04) + 0.06, rnd.uniform(-0.05, 0.05)))
            if rnd.random() < 0.72: coil((X, y, 0.45), 0.195, 3, 0.042, ST if rnd.random() < 0.7 else plain('wirecu', (0.8, 0.36, 0.17), 0.3, 1.0), rnd.uniform(0.3, 0.95) if rnd.random() < 0.4 else None, i * 5 + row)
        x += 1.27; i += 1
        if i % 7 == 0: x += 0.75
    hand = os.environ.get('SETHAND'); HF = bpy.data.fonts.load(hand) if hand else None
    for x, s in ((-3.95, 'A 49'), (5.65, 'flat!')): text(s, 0.8, (x, -9.35, 0.334), 0.08, PE, 0.0012, HF)
    # Copper-wound basses: one bank up the left, the other crossing over it along the back. That is what overstrung means.
    for i in range(7):
        x = -13.55 - i * 0.92; r = 0.20 + i * 0.022; wire('bass', (x, -14, 0.95), (x - 1.0 - i * 0.18, 17, 0.95), r, WO)
    for i in range(4):
        y = 8.75 + i * 0.86; r = 0.19 + i * 0.022; x1 = 1.3 - (i % 2) * 0.55 
        wire('over', (-26, y - 1.35, 1.62), (x1 - 1.0, y + 0.42, 1.24), r, WO); wire('core', (x1 - 1.05, y + 0.42, 1.24), (x1 + 0.75, y + 0.53, 0.9), 0.06, ST, 8)
        o = lathe('hitch', [(0, 1.32), (0.12, 1.30), (0.14, 1.22), (0.14, 0.3)], 14, ST); o.location = (x1 + 0.85, y + 0.54, 0)
    slab('bassweb', box(0.2, 7.95, 2.6, 16), -0.1, 0.46, AU, 0.07)
    # The bridge the basses cross.
    b = block('bridge', (14.5, 0.75, 1.0), (-7.2, 0, 0.5), 0.10, MA); b.location = (-6.3, 0, 0.5); b.hide_render = True; bpy.data.objects.remove(b)
    slab('bridge', LineString([(-8.0, 8.35), (-6.9, 14)]).buffer(0.42), 0, 1.10, MA, 0.08)
    slab('bridge2', LineString([(-13.0, 3.9), (-22, 5.4)]).buffer(0.45), 0, 0.72, MA, 0.08)
    # The lid, standing open behind. A black mirror.
    o = block('lid', (44, 0.8, 34), (0, 0, 0), 0.12, LA); o.rotation_euler = (math.radians(-14), 0, 0); o.location = (-19.6, 11.95 + 4.1, 16.3)
    # --- Left by people ---
    for i, (x, y, z, a) in enumerate(((-13.9, -3.7, 1.02, 0.12),)): # A wedge mute stuck between two basses.
        bm = bmesh.new(); V = [bm.verts.new(v) for v in ((-0.36, -0.8, 0.95), (0.36, -0.8, 0.95), (0.36, 0.8, 0.95), (-0.36, 0.8, 0.95), (-0.10, -0.6, -0.7), (0.10, -0.6, -0.7), (0.10, 0.6, -0.7), (-0.10, 0.6, -0.7))]
        for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)): bm.faces.new([V[k] for k in f])
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.07, segments=3 if hi else 1, affect='EDGES'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = from_bm('mute', bm, felt('grey felt', (0.30, 0.27, 0.23), 0.2)); o.location = (x, y, z); o.rotation_euler[2] = a
    e = empty('lever', (9.6, 11.2, 2.03)); e.rotation_euler[2] = -0.50 # Tuning lever, on the lacquer.
    lathe('grip', [(0, 0), (0.30, 0.02), (0.42, 0.2), (0.46, 0.9), (0.36, 1.9), (0.40, 3.0), (0.33, 3.9), (0.25, 4.15), (0, 4.15)], 40, WN, e).rotation_euler = (0, math.pi / 2, 0); lathe('ferrule', [(0.27, 0), (0.29, 0.03), (0.29, 0.5), (0.2, 0.55)], 32, BR, e).rotation_euler = (0, math.pi / 2, 0)
    e.children[1].location.x = 4.1; tube('shaft', [(4.5, 0, 0), (9.0, 0, 0)], 0.16, 20, ST, e)
    for c in e.children: c.location.z += 0.42
    # A page of music, slid half under the strings at the back.
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=60 if hi else 14, y_segments=40 if hi else 9, size=1)
    for v in bm.verts:
        x, y = v.co.x * 4.0, v.co.y * 2.9; v.co = Vector((x, y, 0.05 + abs(noise.noise(Vector((x * 0.35, y * 0.3, 2)))) * 0.34 + max(0, x - 2.6) ** 2 * 0.22))
    o = from_bm('page', bm, PA); o.location = (-3.0, 11.0, 0.02); o.rotation_euler[2] = 0.16
    if hi:
        for k in range(3):
            for j in range(5): 
                P = []
                for i in range(30): x = -3.6 + 7.1 * i / 29; y = -2.3 + k * 1.75 + j * 0.17; P.append((x, y, 0.062 + abs(noise.noise(Vector((x * 0.35, y * 0.3, 2)))) * 0.34 + max(0, x - 2.6) ** 2 * 0.22))
                tube('stave', P, 0.011, 4, plain('ink', (0.02, 0.014, 0.012), 0.8), o)
            for i in range(17):
                x = -3.1 + i * 0.4 + rnd.uniform(-0.06, 0.06); y = -2.3 + k * 1.75 + rnd.randint(0, 8) * 0.085; z = 0.075 + abs(noise.noise(Vector((x * 0.35, y * 0.3, 2)))) * 0.34 + max(0, x - 2.6) ** 2 * 0.22
                ball('note', 0.085, (x, y, z), (1.35, 0.9, 0.12), bpy.data.materials['ink'], o, 2); block('stem', (0.02, 0.55, 0.01), (x + 0.1, y + 0.28, z), 0, bpy.data.materials['ink'], o)
    # Foot of the lamp.
    lathe('lampfoot', [(p.x, p.y) for p in catmull([(3.1, 0, 0), (3.15, 0.25, 0), (2.95, 0.45, 0), (2.6, 0.5, 0), (2.4, 0.62, 0), (1.5, 0.85, 0), (0.7, 1.2, 0), (0.42, 1.9, 0), (0.36, 6, 0), (0.36, 12, 0)], 5)], 90, BR).location = (17.2, 8.4, 1.9)
    for t, d in ((0.015, 4.2), (0.185, 4.2), (0.355, 4.2), (0.695, 4.2), (0.87, 4.2)): # Big slotted bolts that hold the iron down.
        p, n = along(t, d); a = rnd.uniform(0, 3); e = empty('bolt', (p.x, p.y, 0.40)); e.rotation_euler[2] = a
        lathe('dome', [(0.33, 0), (0.33, 0.05), (0.27, 0.13), (0.14, 0.19), (0, 0.205)], 32, BL, e); block('slot', (0.6, 0.06, 0.10), (0, 0, 0.17), 0, plain('slot', (0.01, 0.007, 0.005), 1), e)
    # Dust: grit and lint in the angle where felt meets wood, and in the troughs.
    if hi:
        lint = plain('lint', (0.34, 0.29, 0.23), 1.0); W = walk(OUT.exterior.coords, 0.01)
        for i in range(1500):
            p, n = rnd.choice(W); p = p - n * min(0.6, rnd.expovariate(9)); ball('grit', rnd.uniform(0.007, 0.022), (p.x, p.y, 0.008), (1.4, 0.8, 0.6), lint, sub=1)
        for i in range(130):
            p, n = rnd.choice(W); p = p - n * min(0.45, rnd.expovariate(7)); a = rnd.uniform(0, 6); q = [(0, 0, 0)]
            for k in range(5): a += rnd.uniform(-0.9, 0.9); q.append((q[-1][0] + math.cos(a) * 0.07, q[-1][1] + math.sin(a) * 0.07, 0.01 * (k % 2)))
            tube('hair', [(p.x + a_, p.y + b_, 0.012 + c_) for a_, b_, c_ in q], 0.0055, 4, lint, caps=False)
