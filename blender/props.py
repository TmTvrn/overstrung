"""Things more than one place abroad is dressed with. Built like room.py: game units, Blender axes (x, -z, y)."""
import math, random
import room_tools
import room as B
from room_tools import *
from shapely.geometry import Point, Polygon, box

def fine(): return room_tools.LOD == 1

def raw(name, verts, faces, mat, parent=None):
    """Many small pieces as one mesh: far quicker than one object each."""
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update(); me.materials.append(mat); o = link(bpy.data.objects.new(name, me), parent)
    for p in me.polygons: p.use_smooth = True
    return o

def sheet(name, size, at, mat, cells=200, height=lambda x, y: 0.0, keep=None):
    """Ground: a grid pushed up and down. `keep`(x, y) leaves holes where nothing would be seen."""
    n = cells if fine() else max(12, cells // 6); w, h = size; X = [at[0] - w / 2 + w * i / n for i in range(n + 1)]; m = max(2, round(n * h / w)); Y = [at[1] - h / 2 + h * j / m for j in range(m + 1)]
    V = [(x, y, at[2] + height(x, y)) for y in Y for x in X]; F = []
    for j in range(m):
        for i in range(n):
            if keep and not keep((X[i] + X[i + 1]) / 2, (Y[j] + Y[j + 1]) / 2): continue
            a = j * (n + 1) + i; F.append((a, a + 1, a + n + 2, a + n + 1))
    return raw(name, V, F, mat)

def leaf(name, spine, width, mat, fold=0.25, parent=None, curl=0.0):
    """A blade along `spine`, `width`(t) wide, folded down its middle like a book."""
    P = [Vector(p) for p in spine]; V = []; F = []
    for i, p in enumerate(P):
        t = i / (len(P) - 1); d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); s = d.cross(Vector((0, 0, 1))); s = s.normalized() if s.length > 1e-4 else Vector((1, 0, 0)); u = s.cross(d); w = width(t)
        V += [p + s * w + u * (fold * w + curl * w * w), p, p - s * w + u * (fold * w + curl * w * w)]
    for i in range(len(P) - 1): a = i * 3; F += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    return raw(name, [tuple(v) for v in V], F, mat, parent)

def leafy(name, a, b, vein=0.5, shine=0.35, through=(0.2, 0.4, 0.05)):
    """Leaf: two colours in patches, and light comes through it."""
    m = Nodes(name); big, small = m.noise(1.1, 5, 0.6), m.noise(9, 5, 0.7); c = m.mix(m.ramp(big, 0.3, 0.7), a, b); c = m.mix(m.ramp(small, 0.55, 0.8, 0, 0.4), c, tuple(x * 0.5 for x in a))
    m.set(Base_Color=c, Roughness=shine, Normal=m.bump(small, 0.2, 0.02), Subsurface_Weight=0.15, Subsurface_Radius=through, Subsurface_Scale=0.3); return m.mat

def frond(at, turn, long, mat, seed=0, droop=0.25, rise=0.6, parent=None, count=34):
    """One palm leaf, lying or arching: a rib and its blades."""
    rnd = random.Random(seed); c, s = math.cos(turn), math.sin(turn); rib = [Vector(at) + Vector((c * long * t, s * long * t, rise * math.sin(t * 2.4) * long * 0.2 - droop * long * t * t)) for t in [i / 12 for i in range(13)]]
    tube('rib', rib, [0.16 * (1 - 0.8 * i / 12) for i in range(13)], 8, mat, parent); n = count if fine() else count // 2; V = []; F = []
    for i in range(1, n):
        t = i / n; k = min(11, int(t * 12)); p = rib[k].lerp(rib[k + 1], t * 12 - k); d = (rib[k + 1] - rib[k]).normalized(); side = d.cross(Vector((0, 0, 1))).normalized(); L = long * 0.42 * math.sin(math.pi * (0.12 + 0.84 * t)) ** 0.7
        for w in (-1, 1):
            q = (d * (0.75 + rnd.uniform(-0.1, 0.1)) + side * w).normalized(); e = p + q * L * rnd.uniform(0.85, 1.05) - Vector((0, 0, L * rnd.uniform(0.18, 0.4))); m = p.lerp(e, 0.5) + Vector((0, 0, L * 0.10)); h = d * long * 0.021; a = len(V)
            V += [tuple(p - h * 0.5), tuple(p + h * 0.5), tuple(m + h), tuple(m - h), tuple(e)]; F += [(a, a + 1, a + 2, a + 3), (a + 3, a + 2, a + 4)]
    return raw('blades', V, F, mat, parent)

def flower(at, r, petal, heart, turn=0.0, tilt=(0, 0), petals=5, parent=None, broad=0.42, cup=0.35):
    """Petals each lapping over the next, like a plumeria."""
    e = empty('flower', at, parent); e.rotation_euler = (tilt[0], tilt[1], turn)
    for i in range(petals):
        a = math.tau * i / petals; c, s = math.cos(a), math.sin(a); pts = [(c * r * t, s * r * t, 0.05 + cup * r * math.sin(t * 2.2)) for t in [k / 8 for k in range(9)]]
        o = leaf('petal', pts, lambda t: r * broad * math.sin(math.pi * (0.08 + 0.86 * t) ** 0.8) ** 0.8, petal, 0.18, e); o.rotation_euler = (0.10 * c, 0.10 * s, 0)
    ball('heart', r * 0.13, (0, 0, 0.10), (1, 1, 0.6), heart, e, 2); return e
def two(name, inner, outer, at=0.45, r=1.0, rough=0.55):
    """One colour in the middle, another further out: r is where the outer has taken over."""
    m = Nodes(name); v = m.add('ShaderNodeVectorMath', operation='LENGTH'); m.put(v.inputs[0], m.obj); m.set(Base_Color=m.mix(m.ramp(v.outputs['Value'], r * at * 0.3, r * at * 1.5), inner, outer), Roughness=rough, Subsurface_Weight=0.2, Subsurface_Radius=(0.4, 0.3, 0.2), Subsurface_Scale=0.2); return m.mat

def tufts(name, poly, count, tall, mat, seed=1, wide=0.05, lean=0.5, floor=0.0, keep=None, tip=None):
    """A pile: thousands of blades, each a bent strip. Only for the photograph."""
    if not fine(): return
    rnd = random.Random(seed); x0, y0, x1, y1 = poly.bounds; from shapely import prepared; P = prepared.prep(poly); V = []; F = []; n = 0
    while n < count:
        x, y = rnd.uniform(x0, x1), rnd.uniform(y0, y1)
        if not P.contains(Point(x, y)): continue
        n += 1; a = rnd.uniform(0, math.tau); g = noise.noise(Vector((x * 0.5, y * 0.5, seed))) * 3; dx, dy = math.cos(g) * lean * tall + rnd.uniform(-0.3, 0.3) * tall, math.sin(g) * lean * tall + rnd.uniform(-0.3, 0.3) * tall; h = tall * rnd.uniform(0.6, 1.1); wx, wy = math.cos(a) * wide, math.sin(a) * wide; k = len(V)
        V += [(x - wx, y - wy, floor), (x + wx, y + wy, floor), (x + dx * 0.4 - wx * 0.9, y + dy * 0.4 - wy * 0.9, floor + h * 0.7), (x + dx * 0.4 + wx * 0.9, y + dy * 0.4 + wy * 0.9, floor + h * 0.7), (x + dx, y + dy, floor + h)]; F += [(k, k + 1, k + 3, k + 2), (k + 2, k + 3, k + 4)]
    return raw(name, V, F, mat)

def strings(pts, r, mat, seg=12):
    for a, b in pts: tube('string', [a, b], r, seg, mat)
def scallop(x): return abs(math.sin(x))
def mingle(m, name='hue', a=(1, 1, 1), b=(1, 1, 1)): return m.mix(m.add('ShaderNodeNewGeometry').outputs['Random Per Island'], a, b)
