"""The other places in the piano. Same floor, same camera, another world each. room.py is the first of them, the soundboard.
Each has a build, which stands it up, and LIGHT, which says what it is seen by. photograph_room.py takes the pictures (AREA=hammers ...).
Built like room.py: game units, Blender axes (x, -z, y). Names starting `inlay` lie in the floor and are left out of the shapes."""
import math, random
import room_tools
import room as B
from room_tools import *
from shapely.geometry import LineString, Point, Polygon, box

# --- What they are seen by ----------------------------------------------------------------------
# The key is the lamp the game stands up too, so it throws the shadows. `size`: how soft. `world`: the dark between.
LIGHT = {
    'hammers': dict(key=dict(at=(-15.5, 21, -8.5), to=(0.2, 0, -0.5), color=(1.0, 0.84, 0.60), watts=25000), cold=dict(at=(28, 16, -22), to=(5, 0, -1), color=(0.45, 0.78, 0.95), watts=3000, size=9.0),
                    fill=dict(at=(4, 26, 22), color=(1.0, 0.92, 0.78), watts=2600, size=16.0), world=(0.020, 0.022, 0.017)),
    'keys': dict(key=dict(at=(-13.5, 20, -14.5), to=(0.4, 0, -0.4), color=(0.44, 0.63, 1.0), watts=25000), cold=dict(at=(25, 6, 6), to=(9, 0, 1), color=(1.0, 0.48, 0.17), watts=1500, size=3.0),
                 fill=dict(at=(4, 26, 22), color=(0.50, 0.66, 1.0), watts=1300, size=16.0), world=(0.010, 0.014, 0.026)),
    'pedals': dict(key=dict(at=(-19.5, 14.0, -9.5), to=(0.8, 0, -0.2), color=(0.72, 0.95, 0.86), watts=23000), cold=dict(at=(22, 9, -20), to=(4, 0, -4), color=(1.0, 0.46, 0.16), watts=4200, size=5.0),
                   fill=dict(at=(4, 26, 22), color=(0.60, 0.86, 0.90), watts=1000, size=16.0), world=(0.010, 0.017, 0.018)),
    'concert': dict(key=dict(at=(-12.5, 23, -9.5), to=(0.0, 0, 0.2), color=(1.0, 0.86, 0.66), watts=36000), cold=dict(at=(27, 14, -20), to=(4, 0, -2), color=(1.0, 0.16, 0.20), watts=5200, size=6.0),
                    fill=dict(at=(4, 26, 22), color=(1.0, 0.70, 0.60), watts=1500, size=16.0), world=(0.018, 0.008, 0.010)),
    # The last fight of a stop, in the same place by another light. Only the picture and the reflections are taken again.
    'keys-finale': dict(key=dict(at=(22, 15, -9), to=(-1.0, 0, 0.0), color=(1.0, 0.50, 0.17), watts=34000), cold=dict(at=(-28, 14, -20), to=(-5, 0, -1), color=(0.22, 0.36, 1.0), watts=1500, size=7.0),
                        fill=dict(at=(4, 26, 22), color=(1.0, 0.58, 0.32), watts=700, size=16.0), world=(0.012, 0.008, 0.010)),
    'concert-finale': dict(key=dict(at=(-12.5, 23, -9.5), to=(0.0, 0, 0.2), color=(1.0, 0.95, 0.84), watts=60000, cone=20.5, blend=0.55), cold=dict(at=(27, 14, -20), to=(4, 0, -2), color=(0.10, 0.20, 1.0), watts=11000, size=6.0),
                           fill=dict(at=(4, 26, 22), color=(0.34, 0.38, 1.0), watts=8000, size=16.0), world=(0.006, 0.010, 0.034), house=0.03),
}
HOUSE = 1.0 # how far up the house lights are

# --- Shared joinery -----------------------------------------------------------------------------
def curve():
    """The bentside, from the back corner round to the right: (point, outward normal), evenly spaced."""
    W = [(p, n) for p, n in B.walk(B.OUT.exterior.coords, 0.05) if p.x > 2.15 and p.y > -1.55 and (p.x < 11.99 or p.y > -1.5)]
    W.sort(key=lambda q: q[0].x - q[0].y); return W
def back_and_curve(gap, far, start=-15.5, reach=17.0):
    """Places to stand something every `gap`, `far` outside the floor, along the back and round the bentside."""
    line = [(Vector((x / 20, 7.0)), Vector((0, 1))) for x in range(int(start * 20), int(2.2 * 20))]
    C = curve(); C = [(p, sum((C[max(0, min(len(C) - 1, i + k))][1] for k in range(-14, 15)), Vector((0, 0))).normalized()) for i, (p, n) in enumerate(C)]
    pts = [(p + n * far, n) for p, n in line + C]; pts += [(pts[-1][0] + Vector((0, -k * 0.05)), Vector((1, 0))) for k in range(1, int(reach * 20) - 100)]
    out = [pts[0]]; run = 0
    for (a, _), (b, n) in zip(pts, pts[1:]):
        run += (b - a).length
        if run >= gap: out.append((b, n)); run = 0
    return out
def around(gap, far, keep=lambda p, n: True, step=0.05):
    """Places to stand something every `gap`, `far` outside the floor whatever its shape, wherever `keep` (the place, the way out) says. Only
    where there is room: past a wall that juts in, the ways out cross, and nothing is stood twice."""
    room = B.OUT.buffer(far - 0.08, quad_segs=24); W = B.walk(B.OUT.buffer(far, quad_segs=24).exterior.coords, step); out = []; run = gap
    start = max(range(len(W)), key=lambda i: (W[(i + 1) % len(W)][0] - W[i][0]).length) if W else 0
    for p, n in W[start:] + W[:start]:
        run += step
        if run >= gap and keep(p, n) and not room.contains(Point(p.x, p.y)): out.append((p, n)); run = 0
    return out
def cushion_rim(mat, seed=3):
    """A roll of cloth against the floor, where a body stops."""
    B.sweep('nap', [(0.0, -0.03), (-0.01, 0.10), (0.02, 0.22), (0.09, 0.31), (0.20, 0.35), (0.32, 0.34), (0.46, 0.28), (0.52, 0.0)], mat, 0.06, 0.09, seed)
RAIL = [(0.50, -0.05), (0.50, 0.40), (0.40, 0.47), (0.31, 0.55), (0.31, 0.65), (0.40, 0.77), (0.57, 0.84), (0.70, 0.85), (0.83, 0.79), (0.92, 0.68), (0.97, 0.52), (1.04, 0.42), (1.14, 0.385), (1.26, 0.38), (1.26, 0.0)]
ROUND = [(0.50, -0.05), (0.46, 0.38), (0.34, 0.50), (0.32, 0.64), (0.40, 0.78), (0.56, 0.86), (0.74, 0.86), (0.90, 0.78), (0.98, 0.62), (0.96, 0.44), (0.90, 0.30), (0.98, 0.10), (1.02, -0.05)]
SQUARE = [(0.50, -0.05), (0.50, 0.40), (0.34, 0.44), (0.32, 0.50), (0.32, 0.78), (0.37, 0.84), (0.44, 0.86), (1.10, 0.86), (1.17, 0.84), (1.22, 0.78), (1.22, -0.05)]
def dust(n, col, seed=5):
    if room_tools.LOD < 1: return
    rnd = random.Random(seed); lint = plain('lint', col, 1.0); W = B.walk(B.OUT.exterior.coords, 0.01)
    for _ in range(n):
        p, k = rnd.choice(W); p = p - k * min(0.7, rnd.expovariate(8)); ball('grit', rnd.uniform(0.007, 0.024), (p.x, p.y, 0.008), (1.4, 0.8, 0.6), lint, sub=1)
    for _ in range(n // 9):
        p, k = rnd.choice(W); p = p - k * min(0.5, rnd.expovariate(7)); a = rnd.uniform(0, 6); q = [(p.x, p.y, 0.012)]
        for _ in range(5): a += rnd.uniform(-0.9, 0.9); q.append((q[-1][0] + math.cos(a) * 0.07, q[-1][1] + math.sin(a) * 0.07, 0.014))
        tube('hair', q, 0.0055, 4, lint, caps=False)
def rowed(m, axis, width, wander=0.0):
    """Slabs side by side: (0..1 for which slab, 1 in the gap between two, the slab's own number)."""
    s = m.add('ShaderNodeSeparateXYZ'); m.put(s.inputs[0], m.obj); y = m.math('ADD', s.outputs[axis], m.math('MULTIPLY', m.noise(0.3, 1), wander)); n = m.math('FLOOR', m.math('DIVIDE', y, width))
    w = m.add('ShaderNodeTexWhiteNoise', noise_dimensions='1D'); m.put(w.inputs['W'], n); return w.outputs[0], m.ramp(m.math('PINGPONG', y, width / 2), 0.018, 0.045, 1, 0), n

# --- Among the hammers --------------------------------------------------------------------------
def baize():
    """Green cloth, laid when the piano was new: rubbed pale where things have slid, and marked by what stood on it."""
    m = Nodes('baize'); big, mid, fuzz = m.noise(0.22, 6, 0.6, 0.8), m.noise(1.4, 7, 0.68, 0.5), m.noise(30, 5, 0.8, 0.8); weave = m.noise(1, 2, 0.5, 0, m.map((3, 40, 1), (0, 0, 0.35)))
    c = m.mix(m.ramp(big, 0.32, 0.70), (0.030, 0.135, 0.075), (0.012, 0.066, 0.045)); c = m.mix(m.ramp(mid, 0.50, 0.78, 0, 0.55), c, (0.085, 0.175, 0.085)); c = m.mix(m.ramp(fuzz, 0.45, 0.8, 0, 0.32), c, (0.13, 0.26, 0.15))
    rub = m.math('MULTIPLY', m.ramp(m.noise(1, 5, 0.6, 0.4, m.map((0.10, 0.55, 1), (0, 0, -0.42))), 0.56, 0.72), m.ramp(mid, 0.35, 0.6)); c = m.mix(m.math('MULTIPLY', rub, 0.55), c, (0.23, 0.25, 0.13))
    c, r, f = B.dusty(m, c, 0.96, 0.14, (0.20, 0.21, 0.15)); c = m.mix(m.ramp(m.crease(1.5), 0.45, 0.97, 0.72, 0), c, (0.006, 0.020, 0.014))
    n = m.bump(weave, 0.35, 0.02); n = m.bump(fuzz, 0.9, 0.035, n); n = m.bump(mid, 0.4, 0.05, n)
    m.set(Base_Color=c, Roughness=r, Normal=n, Specular_IOR_Level=0.08, Sheen_Weight=0.30, Sheen_Roughness=0.45, Sheen_Tint=(0.55, 1.0, 0.70)); return m.mat
def hammer(p, n, wood_, white, under, lift, seed):
    """Head toward the floor, shank running away from it."""
    e = empty('hammer', (p.x, p.y, 0)); e.rotation_euler[2] = math.atan2(n.y, n.x); rnd = random.Random(seed); tip = empty('tip', (0, 0, lift), e); tip.rotation_euler = (rnd.uniform(-0.03, 0.03), -0.10 - lift * 0.03, rnd.uniform(-0.03, 0.03))
    tube('shank', [(0.2, 0, 1.0), (9.5, 0, 1.0)], 0.17, 12, wood_, tip)
    def egg(name, pts, wide, mat):
        bm = bmesh.new(); P = [(q.x, q.y) for q in catmull([(x, z, 0) for x, z in pts], 5)][:-1]; a, b = ([bm.verts.new((x, s * wide / 2, z)) for x, z in P] for s in (-1, 1)); k = len(P)
        bm.faces.new(a); bm.faces.new(b[::-1])
        for i in range(k): bm.faces.new((a[i], b[i], b[(i + 1) % k], a[(i + 1) % k]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); rim = [x for x in bm.edges if (x.verts[0].co.y > 0) == (x.verts[1].co.y > 0)]
        bmesh.ops.bevel(bm, geom=rim, offset=0.09, segments=2, affect='EDGES'); return from_bm(name, bm, mat, tip)
    egg('felt', [(-0.95, 1.0), (-0.88, 1.75), (-0.42, 2.6), (0, 2.95), (0.42, 2.6), (0.88, 1.75), (0.95, 1.0), (0.55, 0.65), (0, 1.25), (-0.55, 0.65), (-0.95, 1.0)], 0.92, white)
    if room_tools.LOD == 1: # Three grooves, where it has struck the same three strings ten thousand times.
        for k in (-0.24, 0, 0.24): tube('groove', [(-0.34, k, 2.70), (-0.12, k, 2.90), (0.12, k, 2.90), (0.34, k, 2.70)], 0.045, 8, bpy.data.materials['mark'], tip)
    egg('under', [(-0.44, 0.72), (-0.36, 1.55), (0, 2.0), (0.36, 1.55), (0.44, 0.72), (0, 0.6), (-0.44, 0.72)], 0.96, under); egg('core', [(-0.28, 0.2), (-0.2, 1.2), (0, 1.55), (0.2, 1.2), (0.28, 0.2), (0, 0.1), (-0.28, 0.2)], 1.0, wood_)
    return e
def hammers():
    rnd = random.Random(11); MA = wood('maple', (0.26, 0.13, 0.055), (0.55, 0.34, 0.155), 0.8, 0.45); DK = wood('oldmaple', (0.10, 0.045, 0.020), (0.27, 0.14, 0.060), 0.7, 0.5)
    CR = B.felt('cream', (0.66, 0.57, 0.40), 0.4); HE = B.felt('headfelt', (0.88, 0.80, 0.64), 0.0); RED = B.felt('under', (0.36, 0.02, 0.02), 0.2); GR = B.felt('greenroll', (0.02, 0.12, 0.07), 0.6); BR = metal('brass', (0.80, 0.52, 0.19), 0.22, 0.12); BT = plain('bootfelt', (0.70, 0.64, 0.52), 0.95); ST = metal('steel', (0.50, 0.49, 0.47), 0.26, 0.15, 0.10); LA = B.lacquer()
    plain('mark', (0.20, 0.16, 0.11), 0.95)
    block('floor', (60, 40, 0.4), (0, 2, -0.2), 0, baize()); cushion_rim(CR); B.sweep('rail', SQUARE, MA, 0.10, 0.02, 4)
    # Fanned round the two arches like rays round two suns. One is always about to fall.
    for i, (p, n) in enumerate(around(1.36, 2.75, lambda p, n: p.y > 1.2 and abs(p.x) > 2.3)): hammer(p, n, MA, HE, RED, 1.1 if i in (7, 19) else rnd.uniform(-0.05, 0.10), i)
    rest = B.OUT.buffer(3.9, quad_segs=20).difference(B.OUT.buffer(3.1, quad_segs=20)).intersection(box(-16, 1.4, 40, 40)); B.slab('rest', rest, -0.1, 0.55, GR, 0.2); B.slab('restwood', B.OUT.buffer(22, quad_segs=20).difference(B.OUT.buffer(1.2)).intersection(box(-30, -7.9, 40, 40)), -0.4, -0.02, DK, 0.03)
    # Between them the pillar: the end of the hammer rail, with a brass cap screwed down over it.
    lathe('cap', [(0, 1.15), (0.55, 1.12), (0.82, 1.0), (0.92, 0.80), (0.92, 0.3), (0, 0.3)], 60, BR).location = (0, 2.05, 0)
    block('slot', (0.95, 0.12, 0.10), (0, 2.05, 1.13), 0.02, plain('slotdark', (0.02, 0.012, 0.006), 0.8)).rotation_euler[2] = 0.7
    # Dampers up the left: black blocks in white felt boots, each on its wire.
    for i in range(12):
        side = -1 if i < 6 else 1; y = -6.9 + (i % 6) * 1.32; h = 0.35 + rnd.uniform(-0.05, 0.05); x = side * 15.6
        for k in (-1, 1): block('boot', (0.95, 0.42, 0.7), (x + k * 0.8, y, h + 0.12), 0.10, BT)
        block('damper', (3.0, 0.62, 0.85), (x, y, h + 0.82), 0.08, LA); tube('damperwire', [(x, y, h + 1.2), (x - 0.1, y, 14)], 0.05, 8, ST); lathe('grub', [(0, 0.08), (0.13, 0.06), (0.15, 0)], 16, BR).location = (x + 0.8, y, h + 1.25)
    # The balance rail along the near side: a brass pin a key, on its felt washers.
    B.slab('balance', box(-30, -16, 30, -8.12), -0.2, 0.33, MA, 0.05); x = -13.1; i = 0
    while x < 13.6:
        for row, y in enumerate((-8.95, -10.35)):
            X = x + row * 0.62; c = (RED, GR, CR)[(i + row) % 3]; lathe('washer', [(0.17, 0), (0.46, 0), (0.48, 0.05), (0.46, 0.11), (0.17, 0.11)], 28, c).location = (X, y, 0.33); lathe('pin', [(0.145, 0), (0.145, 0.88), (0.12, 1.0), (0.06, 1.06), (0, 1.07)], 20, BR).location = (X, y, 0.3)
        x += 1.34; i += 1
    dust(900, (0.42, 0.40, 0.30))

# --- Down among the keys ------------------------------------------------------------------------
KEY_W = B.KEY_W # as wide as five of them make a floor
def ivory():
    """Old ivory, one slab a key, each yellowed in its own time and crazed with hairlines."""
    m = Nodes('ivory'); tone, gap, n = rowed(m, 0, KEY_W); s = m.math('MULTIPLY', n, 5.7); at = m.add('ShaderNodeCombineXYZ'); m.put(at.inputs[2], s); v = m.add('ShaderNodeVectorMath', operation='ADD'); m.put(v.inputs[0], m.obj); m.put(v.inputs[1], at.outputs[0]); v = v.outputs[0]
    big, mid = m.noise(0.35, 6, 0.62, 0.6, v), m.noise(2.1, 7, 0.66, 0.4, v); grain = m.noise(1, 5, 0.6, 0.6, m.map((3.2, 0.10, 1), src=v)); craze = m.ramp(m.cells(1.6, m.map((1, 0.35, 1), src=v), 'DISTANCE_TO_EDGE'), 0.004, 0.016, 1, 0); craze = m.math('MULTIPLY', craze, m.ramp(big, 0.48, 0.66))
    c = m.mix(m.ramp(big, 0.30, 0.72), (0.60, 0.55, 0.44), (0.40, 0.335, 0.235)); c = m.mix(m.math('MULTIPLY', tone, 0.50), c, (0.31, 0.265, 0.20)); c = m.mix(m.ramp(grain, 0.46, 0.72, 0, 0.30), c, (0.18, 0.14, 0.09)); c = m.mix(m.ramp(mid, 0.62, 0.76, 0, 0.45), c, (0.12, 0.095, 0.07))
    c = m.mix(m.math('MULTIPLY', craze, 0.6), c, (0.045, 0.034, 0.025)); c = m.mix(gap, c, (0.004, 0.004, 0.005)); r = m.math('ADD', m.ramp(mid, 0.3, 0.7, 0.44, 0.62), m.math('MULTIPLY', craze, 0.2)); c, r, f = B.dusty(m, c, r, 0.13, (0.20, 0.19, 0.18)); c = m.mix(m.ramp(m.crease(1.5), 0.45, 0.97, 0.75, 0), c, (0.02, 0.018, 0.02))
    nn = m.bump(m.math('SUBTRACT', 1.0, gap), 0.9, 0.06); nn = m.bump(grain, 0.10, 0.012, nn); nn = m.bump(m.math('SUBTRACT', 1.0, craze), 0.35, 0.01, nn); m.set(Base_Color=c, Roughness=r, Normal=nn, Coat_Weight=0.12, Coat_Roughness=0.35, Specular_IOR_Level=0.35); return m.mat
def keys():
    rnd = random.Random(23); LA = B.lacquer(); IV = ivory(); EB = wood('ebony', (0.006, 0.005, 0.006), (0.028, 0.022, 0.022), 0.8, 0.24); RED = B.felt('nameboard', (0.30, 0.012, 0.02), 0.5); AU = B.gilt('dimgilt', 0.8); BR = metal('brass', (0.78, 0.50, 0.18), 0.2, 0.1); BA = wood('bass', (0.22, 0.12, 0.055), (0.45, 0.28, 0.13), 0.9, 0.7)
    block('floor', (70, 40, 0.4), (KEY_W / 2, 2, -0.2), 0, IV) # so that a joint falls half a key from the middle
    notched = B.OUT; B.OUT = notched.convex_hull; cushion_rim(RED); B.sweep('rail', ROUND, LA, 0.10, 0.012, 2); B.OUT = notched # the rail runs straight along the back, and the black keys lie over it
    # Sharps, in twos and threes. The ones over the floor are its walls, so they stand exactly where the rules have them.
    def sharp(x, y0, mat, hi=1.5, half=1.15):
        L = 20.0; bm = bmesh.new(); t = half - 0.24
        V = [bm.verts.new(v) for v in ((-half, 0, 0), (half, 0, 0), (half, L, 0), (-half, L, 0), (-t, 1.05, hi), (t, 1.05, hi), (t, L, hi + 0.12), (-t, L, hi + 0.12))]
        for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)): bm.faces.new([V[j] for j in f])
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.20, segments=5, affect='EDGES'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = from_bm('sharp', bm, mat); o.location = (x, y0, 0)
    for x in B.SHARPS: sharp(x, 2.7, EB)
    for k, y0 in ((-4.5, 8.6), (-3.5, 8.6), (2.5, 8.6), (3.5, 8.6)): sharp(k * KEY_W, y0, BA if k == -3.5 else EB, 1.05 if k == -3.5 else 1.5) # One has lost its cap.
    # The fallboard behind, with its strip of cloth and its letters.
    o = block('fall', (60, 0.9, 12), (0, 18.2, 5.6), 0.2, LA); o.rotation_euler[0] = math.radians(-16); B.slab('cloth', box(-30, 16.6, 30, 17.4), 0.0, 1.7, RED, 0.12)
    # The front: the ends of the keys, the slip, and a line of brass let into it.
    for k in range(-4, 5): block('front', (KEY_W - 0.09, 0.35, 0.5), (k * KEY_W, -8.35, -0.12 - (0.25 if k == 1 else 0)), 0.07, plain('frontivory', (0.34, 0.30, 0.23), 0.4))
    B.slab('dark', box(-30, -9.1, 30, -8.5), -1.2, -1.0, plain('gap', (0.004, 0.003, 0.004), 1)); B.slab('slip', box(-30, -17, 30, -9.05), -1.0, 0.55, LA, 0.16, 5); B.slab('line', box(-30, -9.62, 30, -9.54), 0.50, 0.575, BR, 0.01)
    B.text('OVERSTRUNG', 1.35, (0, -10.95, 0.55), 0, AU, 0.02, font())
    # Left: the cheek block and its turned brass knob. Right: a candle's saucer.
    lathe('knob', [(p.x, p.y) for p in catmull([(1.05, 0, 0), (1.05, 0.18, 0), (0.55, 0.4, 0), (0.45, 0.8, 0), (0.95, 1.3, 0), (1.05, 1.8, 0), (0.7, 2.25, 0), (0, 2.4, 0)], 6)], 64, BR).location = (-15.4, 5.2, 0)
    lathe('knob', [(p.x, p.y) for p in catmull([(1.05, 0, 0), (1.05, 0.18, 0), (0.55, 0.4, 0), (0.45, 0.8, 0), (0.95, 1.3, 0), (1.05, 1.8, 0), (0.7, 2.25, 0), (0, 2.4, 0)], 6)], 64, BR).location = (-15.4, -4.6, 0)
    s = empty('candle', (17.0, 5.2, 0)); lathe('saucer', [(0, 0.1), (1.6, 0.1), (2.3, 0.35), (2.6, 0.75), (2.72, 0.78), (2.4, 0.2), (1.7, 0), (0, 0)], 90, BR, s); lathe('wax', [(0.82, 0.1), (0.84, 2.6), (0.7, 3.0), (0.35, 2.8), (0, 2.75)], 60, plain('wax', (0.75, 0.58, 0.36), 0.45), s, 0.07, 3); ball('flame', 0.2, (0, 0, 3.45), (0.8, 0.8, 2.2), plain('flame', (1.0, 0.55, 0.18), 1, 0, 60), s)
    dust(700, (0.40, 0.38, 0.36))

# --- Under the piano, by the pedals -------------------------------------------------------------
def boards():
    """Floorboards nobody sweeps: grey oak, old varnish at the edges, a drift of dust with tracks through it."""
    m = Nodes('boards'); tone, gap, n = rowed(m, 1, 3.6, 0.10); s = m.math('MULTIPLY', n, 9.1); at = m.add('ShaderNodeCombineXYZ'); m.put(at.inputs[2], s); v = m.add('ShaderNodeVectorMath', operation='ADD'); m.put(v.inputs[0], m.obj); m.put(v.inputs[1], at.outputs[0]); v = v.outputs[0]
    grain = m.noise(1, 8, 0.62, 1.4, m.map((0.10, 1.7, 1), src=v)); pore = m.noise(1, 4, 0.7, 0.3, m.map((0.45, 16, 1), src=v)); big, mid = m.noise(0.2, 6, 0.6, 0.8), m.noise(1.2, 7, 0.68, 0.5)
    c = m.mix(m.ramp(grain, 0.30, 0.70), (0.155, 0.130, 0.100), (0.060, 0.050, 0.042)); c = m.mix(m.ramp(pore, 0.55, 0.75, 0, 0.55), c, (0.022, 0.018, 0.016)); c = m.mix(m.math('MULTIPLY', tone, 0.5), c, (0.060, 0.062, 0.058)); c = m.mix(m.ramp(big, 0.55, 0.78, 0, 0.5), c, (0.110, 0.048, 0.020))
    d = m.math('MULTIPLY', m.ramp(m.math('ADD', big, m.math('MULTIPLY', mid, 0.5)), 0.62, 0.92), m.ramp(m.noise(20, 4, 0.8), 0.25, 0.65, 0.4, 1)); c = m.mix(m.math('MULTIPLY', d, 0.42), c, (0.205, 0.205, 0.185)); c = m.mix(gap, c, (0.004, 0.004, 0.004)); near = m.crease(1.5); c = m.mix(m.ramp(near, 0.45, 0.97, 0.7, 0), c, (0.016, 0.016, 0.014))
    nn = m.bump(m.math('SUBTRACT', 1.0, gap), 0.8, 0.06); nn = m.bump(grain, 0.35, 0.03, nn); nn = m.bump(pore, 0.25, 0.012, nn); m.set(Base_Color=c, Roughness=m.mix(d, m.ramp(mid, 0.3, 0.7, 0.60, 0.74), 0.95), Normal=nn, Specular_IOR_Level=0.3); return m.mat
def spring(at, to, r, turns, wr, mat):
    a, b = Vector(at), Vector(to); d = b - a; q = d.to_track_quat('Z', 'Y'); n = int(turns * (22 if room_tools.LOD == 1 else 9)); P = [a + q @ Vector((math.cos(math.tau * turns * i / n) * r, math.sin(math.tau * turns * i / n) * r, d.length * i / n)) for i in range(n + 1)]
    return tube('spring', P, wr, 10 if room_tools.LOD == 1 else 5, mat)
def pedals():
    rnd = random.Random(31); BR = metal('pedalbrass', (0.83, 0.53, 0.19), 0.17, 0.18); RU = metal('rust', (0.30, 0.28, 0.27), 0.42, 0.8, 0.95); IR = metal('iron', (0.17, 0.165, 0.165), 0.42, 0.7, 0.55); ST = metal('steel', (0.48, 0.48, 0.47), 0.28, 0.2, 0.25); LA = B.lacquer(); TE = B.felt('teal', (0.035, 0.115, 0.115), 1.0); OX = B.felt('ox', (0.27, 0.05, 0.025), 0.7); FL = B.felt('fluff', (0.27, 0.26, 0.24), 0.0)
    block('floor', (70, 44, 0.4), (0, 2, -0.2), 0, boards()); cushion_rim(TE); B.sweep('rail', RAIL, RU, 0.10, 0.03, 6)
    # Three pedals, worn bright by a hundred years of the same shoe. The middle one is down, and its toe is what pinches the floor.
    for x, y0, down in ((-7.2, 9.0, 0.0), (0, 4.45, 0.12), (7.2, 9.0, 0.0)):
        end = 17.5 - y0; out = [(q.x, q.y) for q in catmull([(-0.75, end, 0), (-0.80, 4.8, 0), (-1.75, 2.2, 0), (-1.55, 0.55, 0), (0, 0, 0), (1.55, 0.55, 0), (1.75, 2.2, 0), (0.80, 4.8, 0), (0.75, end, 0)], 8)]; o = B.slab('pedal', Polygon(out), 0, 0.62, BR, 0.22, 6); o.location = (x, y0, 1.05 - down); o.rotation_euler[0] = 0.05
        tube('rod', [(x, 15.5, 1.2), (x, 16.2, 22)], 0.20, 14, BR); spring((x + 0.1, 13.6, -0.1), (x + 0.1, 13.6, 1.3 - down), 0.55, 4, 0.09, ST)
    B.slab('lyre', box(-11.6, 14.9, 11.6, 21), 0.0, 3.4, LA, 0.3, 5)
    for x in (-7.2, 0, 7.2): B.slab('slot', box(x - 1.15, 14.8, x + 1.15, 15.2), 0.35, 2.3, OX, 0.08)
    # Round the bentside: the leg, its brass caster, and the cup it stands in.
    e = empty('caster', (17.6, 11.0, 0)); lathe('cup', [(0, 0.2), (3.0, 0.2), (3.3, 0.75), (3.9, 0.85), (4.1, 0.6), (4.0, 0.1), (3.7, -0.05), (0, -0.05)], 100, wood('cup', (0.03, 0.012, 0.007), (0.13, 0.05, 0.022), 0.8, 0.3), e); w = lathe('wheel', [(0, -0.75), (0.6, -0.8), (1.9, -0.72), (2.2, -0.5), (2.3, 0), (2.2, 0.5), (1.9, 0.72), (0.6, 0.8), (0, 0.75)], 80, BR, e); w.location = (0, 0, 2.35); w.rotation_euler = (math.pi / 2, 0, 0.6); block('fork', (1.0, 2.6, 3.4), (0.2, 0.2, 4.2), 0.2, BR, e).rotation_euler[2] = 0.6; block('leg', (5.2, 5.2, 14), (0.6, 0.6, 12.2), 0.5, LA, e).rotation_euler[2] = 0.6
    # Rods and springs up the left, some of them out of a job.
    for i, x in enumerate((-13.9, -15.3, -16.8)): tube('trap', [(x, -14, 0.55 + 0.1 * i), (x - 0.7, 18, 0.55 + 0.1 * i)], 0.26 - 0.03 * i, 16, (RU, BR, IR)[i])
    spring((-14.6, -5.8, 1.3), (-14.9, -0.2, 1.35), 0.78, 9, 0.13, RU); spring((-14.9, 2.6, 1.25), (-15.1, 6.4, 1.25), 0.70, 8, 0.10, ST)
    for x, y, a in ((14.6, -3.6, 0.5), (15.4, 1.2, -0.4)): c = spring((x, y, 0.55), (x + math.cos(a) * 2.6, y + math.sin(a) * 2.6, 0.55), 0.52, 7, 0.09, ST)
    # What rolled under here and was never looked for.
    def coin(at, r, mat, turn=0.0, tilt=0.0): o = lathe('coin', [(0, 0), (r, 0), (r + 0.03, 0.05), (r + 0.03, 0.13), (r, 0.18), (r * 0.88, 0.18), (r * 0.86, 0.14), (0, 0.14)], 60, mat); o.location = at; o.rotation_euler = (tilt, 0, turn); return o
    PE = metal('penny', (0.42, 0.17, 0.08), 0.40, 0.4); coin((-10.6, -9.7, 0.0), 1.25, PE); coin((-8.9, -10.2, 0.16), 1.0, metal('dime', (0.60, 0.59, 0.56), 0.3, 0.3), 0, 0.10)
    for i, (dx, dy, R) in enumerate(((0, 0, 1.95), (0.10, -0.06, 1.95), (-0.12, 0.04, 1.9), (0.05, 0.08, 1.95), (0.42, -0.10, 1.5))): coin((dx, -6.75 + dy, 0.02 + 0.182 * i), R, PE if i < 4 else BR, i * 1.3) # A stack of pennies, opposite the pedal, and the floor goes round that too.
    t = B.slab('ticket', box(-2.9, -0.95, 2.9, 0.95).difference(Point(-2.9, 0).buffer(0.35)).difference(Point(2.9, 0).buffer(0.35)), 0, 0.05, B.paper(), 0.01); t.location = (4.6, -9.9, 0.02); t.rotation_euler[2] = -0.10
    INK = plain('ink', (0.20, 0.03, 0.025), 0.8); o = B.text('ADMIT ONE', 0.92, (4.6, -10.18, 0.055), -0.10, INK, 0.001, font())
    tube('hairpin', [(p.x, p.y, 0.09) for p in catmull([(9.0, -9.0, 0), (11.0, -9.05, 0), (12.6, -9.3, 0), (13.1, -9.75, 0), (12.6, -10.1, 0), (11.4, -9.9, 0), (10.4, -10.15, 0), (9.2, -10.0, 0)], 8)], 0.075, 10, IR)
    if room_tools.LOD == 1:
        G = plain('web', (0.62, 0.64, 0.62), 0.9); C = plain('fluffhair', (0.42, 0.41, 0.38), 1.0)
        for cx, cy, R in ((11.2, 10.4, 0.95), (-13.6, -9.4, 0.8), (15.4, -7.6, 1.1), (-3.3, -9.3, 0.55), (-15.9, 8.9, 0.9), (3.6, 9.6, 0.7)): # Dust bunnies.
            for _ in range(int(900 * R)):
                a, b, k = rnd.uniform(0, math.tau), rnd.uniform(0, 1), R * rnd.uniform(0.2, 1) ** 0.5; p = Vector((cx + math.cos(a) * k, cy + math.sin(a) * k, 0.05 + b * R * 0.7 * (1 - (k / R) ** 2 * 0.8))); q = [p]; t = rnd.uniform(0, 6)
                for _ in range(4): t += rnd.uniform(-1.3, 1.3); q.append(q[-1] + Vector((math.cos(t) * 0.12, math.sin(t) * 0.12, rnd.uniform(-0.05, 0.05))))
                tube('bunny', q, 0.008, 3, C, caps=False)
        c = Vector((-13.2, 8.6, 1.0)); spokes = [] # A web in the back corner, past the rail.
        for i in range(9): a = -0.2 + i * 0.24; L = 4.6 + rnd.uniform(-0.6, 0.6); d = Vector((math.cos(a), math.sin(a), 0.32 + 0.05 * i)); spokes.append((d, L)); tube('silk', [c, c + d * L], 0.012, 4, G, caps=False)
        for k in range(1, 13):
            for (a, la), (b, lb) in zip(spokes, spokes[1:]):
                f = k / 13; p, q = c + a * la * f, c + b * lb * f; tube('silk', [p, (p + q) / 2 - (a + b) * 0.10 * f, q], 0.008, 3, G, caps=False)
    dust(2200, (0.36, 0.36, 0.33))

# --- The concert --------------------------------------------------------------------------------
def stage_floor():
    """Black lacquer, polished for tonight, with last season still in the scratches."""
    m = Nodes('stagefloor'); big, mid = m.noise(0.3, 6, 0.6, 0.6), m.noise(2.0, 7, 0.66, 0.4); grain = m.noise(1, 6, 0.6, 0.9, m.map((0.12, 1.5, 1), (0, 0, -0.42))); scr = m.math('MAXIMUM', m.ramp(m.noise(1, 2, 0.5, 0, m.map((0.22, 26, 1), (0, 0, 0.9))), 0.70, 0.75), m.ramp(m.noise(1, 2, 0.5, 0, m.map((0.3, 30, 1), (0, 0, -0.35))), 0.71, 0.76))
    c = m.mix(m.ramp(grain, 0.35, 0.70), (0.080, 0.023, 0.017), (0.031, 0.010, 0.009)); c = m.mix(m.ramp(big, 0.4, 0.75, 0, 0.5), c, (0.085, 0.024, 0.015)); c = m.mix(m.math('MULTIPLY', scr, 0.35), c, (0.24, 0.12, 0.07)); r = m.math('ADD', m.ramp(mid, 0.3, 0.7, 0.50, 0.66), m.math('MULTIPLY', scr, 0.2)); c, r, f = B.dusty(m, c, r, 0.07, (0.16, 0.11, 0.09)); c = m.mix(m.ramp(m.crease(1.5), 0.45, 0.97, 0.6, 0), c, (0.006, 0.003, 0.003))
    m.set(Base_Color=c, Roughness=r, Coat_Weight=0.06, Coat_Roughness=0.4, Specular_IOR_Level=0.3, Normal=m.bump(grain, 0.06, 0.01)); return m.mat
def concert():
    rnd = random.Random(41); AU = B.gilt('stagegilt'); GO = metal('goldleaf', (0.95, 0.62, 0.22), 0.24, 0.25); IN = metal('inlay', (0.30, 0.17, 0.065), 0.62, 0.3); AUI = metal('inlaybright', (0.62, 0.38, 0.14), 0.5, 0.25); VE = B.felt('velvet', (0.40, 0.010, 0.022), 0.0); PL = B.felt('plush', (0.26, 0.010, 0.020), 0.0); LA = B.lacquer(); BU = plain('footbulb', (1.0, 0.62, 0.26), 1, 0, 26 if HOUSE == 1 else 1.2); HB = plain('housebulb', (1.0, 0.62 if HOUSE == 1 else 0.36, 0.26 if HOUSE == 1 else 0.08), 1, 0, 26 * HOUSE)
    block('floor', (60, 40, 0.4), (0, 2, -0.2), 0, stage_floor()); cushion_rim(VE); B.sweep('rail', RAIL, GO, 0.10, 0.02, 9)
    # Brass let into the boards, dull with feet, so nobody takes it for wire: a star under the middle of the fight.
    P = [((3.4 if i % 4 == 0 else 2.2 if i % 2 == 0 else 0.62) * math.cos(i * math.pi / 8 + 0.0), (3.4 if i % 4 == 0 else 2.2 if i % 2 == 0 else 0.62) * math.sin(i * math.pi / 8)) for i in range(16)]; star = Polygon(P); B.slab('inlay', star.difference(star.buffer(-0.10)), -0.02, 0.004, IN, 0.001, 1); B.slab('inlay', Point(0, 0).buffer(4.0, quad_segs=32).difference(Point(0, 0).buffer(3.92, quad_segs=32)), -0.02, 0.004, IN, 0.001, 1)
    # Diamonds round the edge, brass with a red heart.
    HEART = plain('inlayheart', (0.30, 0.012, 0.02), 0.55); W = B.walk(B.OUT.exterior.coords, 0.02); each = round(1.5 / 0.02)
    for p, k in W[each // 2::each]:
        a = math.atan2(k.x, -k.y); c, s = math.cos(a), math.sin(a); q = p - k * 0.66
        gem = lambda l, w: Polygon([(q.x + u * c - v * s, q.y + u * s + v * c) for u, v in ((l, 0), (0, w), (-l, 0), (0, -w))])
        B.slab('inlay', gem(0.30, 0.17).difference(gem(0.17, 0.095)), -0.02, 0.004, AUI, 0.001, 1); B.slab('inlay', gem(0.17, 0.095), -0.02, 0.003, HEART, 0.001, 1)
    # The curtain across the back, breaking on the boards in heavy folds.
    bm = bmesh.new(); N, H = (960, 40) if room_tools.LOD == 1 else (360, 8); G = []
    for i in range(N + 1):
        u = i / N; x = -27 + 54 * u; col = []
        for k in range(H + 1):
            z = 15 * (k / H) ** 1.3; f = 0.75 * math.sin(x * 2.35 + 0.8 * math.sin(x * 0.5)) + 0.28 * math.sin(x * 5.3 + 1.0) + 0.3 * noise.noise(Vector((x * 0.5, z * 0.12, 3))); foot = 0.55 * math.exp(-z * 1.6); col.append(bm.verts.new((x + 0.18 * math.cos(x * 2.35), 13.2 - f * (0.72 + foot) - foot * 0.7, z)))
        G.append(col)
    for a, b in zip(G, G[1:]):
        for k in range(H): bm.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
    from_bm('curtain', bm, VE)
    # Before it, right across the back of the stage, the piano itself: bright new basses.
    CU = B.wound()
    for i in range(3): B.wire('bass', (-27, 9.15 + i * 0.92, 0.95 + 0.1 * i), (27, 9.0 + i * 0.92, 0.95 + 0.1 * i), 0.21 + i * 0.03, CU)
    # Down both sides of the part that juts out, the house: boxes in tiers, gilt and plush, every lamp lit.
    seats = lambda x, y: abs(x) > 9.3 and y < 4.5
    keep = box(9.3, -30, 40, 4.5).union(box(-40, -30, -9.3, 4.5))
    for t, (d, h) in enumerate(((2.3, 0.9), (4.7, 2.3), (7.1, 3.9))):
        B.slab('tier', B.OUT.buffer(d + 2.4, quad_segs=28).difference(B.OUT.buffer(d, quad_segs=28)).intersection(keep), -0.2, h, PL, 0.10); B.slab('front', B.OUT.buffer(d + 0.34, quad_segs=28).difference(B.OUT.buffer(d - 0.06, quad_segs=28)).intersection(keep), h - 0.75, h + 0.34, AU, 0.10, 4)
        for i, (p, n) in enumerate(around(1.02, d + 0.12, lambda p, n: seats(p.x, p.y))):
            q = p + n * 0.05
            if i % 2 == 0: ball('lamp', 0.135, (q.x, q.y, h + 0.52), (1, 1, 1.15), HB, sub=3); lathe('cup', [(0.05, 0), (0.09, 0.12), (0.17, 0.2), (0.19, 0.24)], 14, GO).location = (q.x, q.y, h + 0.26)
            else:
                s = p + n * 1.15; e = empty('seat', (s.x, s.y, h)); e.rotation_euler[2] = math.atan2(n.y, n.x); block('back', (0.22, 0.74, 0.85), (0.32, 0, 0.42), 0.10, VE, e); block('pad', (0.6, 0.70, 0.26), (-0.05, 0, 0.2), 0.10, VE, e)
    # Footlights round the front, each behind its shell.
    lip = box(-9.0, -30, 9.0, -2.6); B.slab('apron', B.OUT.buffer(4.0, quad_segs=28).difference(B.OUT.buffer(1.15, quad_segs=28)).intersection(lip), -0.2, 0.30, LA, 0.06); B.slab('trim', B.OUT.buffer(1.62, quad_segs=28).difference(B.OUT.buffer(1.42, quad_segs=28)).intersection(lip), 0.2, 0.42, GO, 0.04)
    for p, n in around(2.05, 2.55, lambda p, n: p.y < -4.2 and abs(p.x) < 9.0):
        e = empty('foot', (p.x, p.y, 0.3)); e.rotation_euler[2] = math.atan2(n.y, n.x) + math.pi / 2; bm = bmesh.new(); rows = []
        for k in range(9):
            r = 0.12 + 0.98 * k / 8; rows.append([bm.verts.new((math.cos(a) * r * (1 + 0.05 * math.cos(a * 11)), -0.05 - 0.55 * (1 - (k / 8) ** 2), math.sin(a) * r * (1 + 0.05 * math.cos(a * 11)))) for a in [math.pi * j / 44 for j in range(45)]])
        for a, b in zip(rows, rows[1:]):
            for j in range(44): bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
        from_bm('shell', bm, GO, e); ball('bulb', 0.24, (0, 0.28, 0.34), (1, 1, 1.2), BU, e, 3)
    dust(260, (0.34, 0.26, 0.22))

def font():
    import os
    try: return bpy.data.fonts.load(os.environ['SETFONT'])
    except Exception: return None

BUILD = {'hammers': hammers, 'keys': keys, 'pedals': pedals, 'concert': concert}
# The rest of the tour, a file to an instrument.
for abroad in ('ukulele', 'shamisen', 'hollow', 'fiddle'):
    try: module = __import__(abroad)
    except ModuleNotFoundError as e:
        if e.name != abroad: raise
        continue
    BUILD.update(module.BUILD); LIGHT.update(module.LIGHT)
def build(name, lod=1.0):
    global HOUSE
    room_tools.LOD = lod; B.OUT = B.outline(name.split('-')[0]); HOUSE = LIGHT[name].get('house', 1.0); BUILD[name.split('-')[0]]()
