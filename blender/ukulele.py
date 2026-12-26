"""The second stop of the tour: a ukulele on a beach in Hawaii. Noon, the end of the afternoon, and the torches."""
from props import *

LIGHT = {
    'koa': dict(key=dict(at=(-14.0, 27, -13.0), to=(0.0, 0, -0.2), color=(1.0, 0.93, 0.78), watts=50000), cold=dict(at=(26, 24, -22), to=(5, 0, -1), color=(0.46, 0.80, 1.0), watts=9000, size=14.0),
                fill=dict(at=(2, 28, 22), color=(0.80, 0.93, 1.0), watts=6500, size=20.0), world=(0.16, 0.22, 0.27)),
    'pegs': dict(key=dict(at=(-21.0, 14.5, -9.5), to=(0.6, 0, -0.1), color=(1.0, 0.62, 0.30), watts=43000), cold=dict(at=(24, 20, -20), to=(4, 0, -2), color=(0.62, 0.45, 1.0), watts=6500, size=12.0),
                 fill=dict(at=(4, 26, 22), color=(1.0, 0.66, 0.60), watts=3200, size=18.0), world=(0.075, 0.050, 0.070)),
    'soundhole': dict(key=dict(at=(-13.5, 19, -13.5), to=(0.2, 0, -0.2), color=(1.0, 0.56, 0.20), watts=26000), cold=dict(at=(27, 20, -20), to=(4, 0, -1), color=(0.25, 0.42, 1.0), watts=7500, size=10.0),
                      fill=dict(at=(4, 26, 22), color=(0.42, 0.55, 1.0), watts=1700, size=18.0), world=(0.012, 0.018, 0.040)),
}

# --- What it is made of -------------------------------------------------------------------------
def koa(name='koa', shade=1.0, turn=0.0, split=True):
    """Curly koa, two leaves of one board opened like a book: the flame runs across the grain and shifts as the light does."""
    m = Nodes(name); sep = m.add('ShaderNodeSeparateXYZ'); m.put(sep.inputs[0], m.map((1, 1, 1), (0, 0, turn))); y = m.math('ABSOLUTE', sep.outputs[1]) if split else sep.outputs[1]
    c = m.add('ShaderNodeCombineXYZ'); m.put(c.inputs[0], sep.outputs[0]); m.put(c.inputs[1], y); v = c.outputs[0]; big, mid = m.noise(0.22, 5, 0.6, 0.8, v), m.noise(1.6, 7, 0.66, 0.4, v)
    grain = m.noise(1, 7, 0.62, 1.2, m.map((0.10, 1.9, 1), src=v)); pore = m.noise(1, 4, 0.7, 0.2, m.map((0.55, 15, 1), src=v)); curl = m.noise(1, 3, 0.5, 1.6, m.map((2.6, 0.22, 1), (0, 0, 0.16), src=v))
    k = lambda t: tuple(x * shade for x in t); b = m.mix(m.ramp(grain, 0.30, 0.72), k((0.36, 0.125, 0.034)), k((0.150, 0.043, 0.013))); b = m.mix(m.ramp(curl, 0.40, 0.66, 0, 0.42), b, k((0.56, 0.235, 0.062))); b = m.mix(m.ramp(big, 0.45, 0.75, 0, 0.45), b, k((0.13, 0.040, 0.016))); b = m.mix(m.ramp(pore, 0.56, 0.76, 0, 0.5), b, k((0.060, 0.020, 0.008)))
    b = m.mix(m.ramp(m.crease(1.4), 0.45, 0.97, 0.6, 0), b, k((0.05, 0.018, 0.008))); n = m.bump(curl, 0.05, 0.05); n = m.bump(pore, 0.12, 0.012, n)
    m.set(Base_Color=b, Roughness=m.ramp(mid, 0.3, 0.7, 0.46, 0.62), Normal=n, Specular_IOR_Level=0.18); return m.mat
def sand(name='sand', wet=None, tint=(1, 1, 1)):
    """Grains, some dark, some glassy. `wet`: past this far up y the sea has been over it."""
    m = Nodes(name); g, big, mid = m.noise(42, 4, 0.8), m.noise(0.25, 6, 0.6, 0.6), m.noise(2.4, 7, 0.7); k = lambda t: tuple(x * s for x, s in zip(t, tint)); c = m.mix(m.ramp(big, 0.3, 0.7), k((0.70, 0.55, 0.36)), k((0.60, 0.45, 0.28))); c = m.mix(m.ramp(g, 0.58, 0.70, 0, 0.6), c, k((0.32, 0.20, 0.12))); c = m.mix(m.ramp(g, 0.28, 0.40, 0.55, 0), c, k((0.92, 0.82, 0.66))); r = 0.92
    if wet is not None:
        s = m.add('ShaderNodeSeparateXYZ'); m.put(s.inputs[0], m.obj); w = m.ramp(m.math('ADD', s.outputs[1], m.math('MULTIPLY', m.noise(0.22, 3), 5.0)), wet, wet + 1.2); c = m.mix(m.math('MULTIPLY', w, 0.62), c, k((0.20, 0.13, 0.075))); r = m.mix(w, 0.92, 0.22)
    m.set(Base_Color=c, Roughness=r, Normal=m.bump(g, 0.5, 0.03, m.bump(mid, 0.5, 0.10)), Specular_IOR_Level=0.35); return m.mat
def ripple(seed=0):
    return lambda x, y: 0.20 * noise.noise(Vector((x * 0.13, y * 0.13, seed))) * 2 + 0.085 * math.sin(y * 3.1 + 2.2 * noise.noise(Vector((x * 0.22, y * 0.22, seed + 4))) * 2 + x * 0.35) + 0.06 * noise.noise(Vector((x * 1.4, y * 1.4, seed)))
def pearl(name='pearl'):
    """Shell inlay: every piece cut from another part of the rainbow."""
    m = Nodes(name); k = m.noise(0.9, 4, 0.6, 1.4); h = m.add('ShaderNodeHueSaturation'); m.put(h.inputs['Hue'], m.ramp(k, 0.25, 0.75, 0.30, 0.78)); m.put(h.inputs['Saturation'], 0.75); m.put(h.inputs['Color'], (0.34, 0.62, 0.62)); m.set(Base_Color=h.outputs[0], Roughness=0.24, Metallic=0.25, Coat_Weight=0.6, Coat_Roughness=0.1); return m.mat
def tortoise(name='tortoise', amber=(0.52, 0.19, 0.030), dark=(0.045, 0.012, 0.006)):
    m = Nodes(name); a = m.noise(0.55, 5, 0.6, 1.5); c = m.mix(m.ramp(a, 0.42, 0.60), amber, dark); m.set(Base_Color=c, Roughness=0.16, Coat_Weight=0.8, Coat_Roughness=0.06, Subsurface_Weight=0.1, Subsurface_Scale=0.2); return m.mat
BIND = [(0.0, -0.04), (0.0, 0.10), (0.05, 0.20), (0.14, 0.26), (0.30, 0.28), (0.46, 0.27), (0.54, 0.22), (0.56, -0.05)]
LIP = [(0.52, -0.05), (0.52, 0.40), (0.56, 0.62), (0.66, 0.74), (0.82, 0.79), (1.00, 0.77), (1.14, 0.68), (1.22, 0.50), (1.24, 0.20), (1.22, -1.8)]
def rope(far, r, a, b, z, step=0.21):
    """A rope of light and dark wood let in all the way round."""
    W = B.walk(B.OUT.buffer(far, quad_segs=16).exterior.coords, step)
    for col, mat in ((0, a), (1, b)):
        V = []; F = []
        for i, (p, n) in enumerate(W):
            if i % 2 != col: continue
            t = Vector((-n.y, n.x)); k = len(V)
            for u, v in ((-0.5, -1), (0.5, -1), (1.05, 1), (0.05, 1)): q = p + t * u * step + n * v * r; V.append((q.x, q.y, z))
            F.append((k, k + 1, k + 2, k + 3))
        raw('inlayrope', V, F, mat)

# --- Beach things -------------------------------------------------------------------------------
def cowrie(at, r, turn, mat, dark):
    e = empty('cowrie', at); e.rotation_euler = (0.1, 0.05, turn); ball('shell', r, (0, 0, r * 0.5), (1.35, 1.0, 0.72), mat, e, 4)
    if fine(): tube('slit', [(-r * 1.1, 0, r * 1.02), (0, r * 0.05, r * 1.22), (r * 1.1, 0, r * 1.02)], [0.02, 0.07 * r, 0.02], 8, dark, e)
def conch(at, r, turn, mat, lip, tilt=0.0):
    """A tall cone of whorls with knobs on its shoulder, lying on its side with its pink mouth up."""
    e = empty('conch', at); e.rotation_euler = (0, math.pi / 2 - 0.12, turn); bm = bmesh.new(); N, M = (150, 60) if fine() else (40, 20); G = []
    for i in range(N + 1):
        z = -1.0 + 2.0 * i / N; row = []
        for j in range(M):
            a = math.tau * j / M; u = z + a / math.tau * 0.16; body = 0.95 * (1 - max(0, u) ** 0.85) if u > 0 else 0.95 * math.cos(u * 1.35) ** 1.1; w = (u / 0.16) % 1.0; step = (0.86 + 0.14 * (1 - abs(2 * w - 1.0) ** 2)) if u > -0.02 else 1.0; knob = 0.17 * math.exp(-((u - 0.03) / 0.065) ** 2) * max(0, math.cos(a * 8)) + (0.05 * body * max(0, math.cos(a * 11)) if u > 0.1 else 0); q = max(0.012, body * step + knob) * r; row.append(bm.verts.new((math.cos(a) * q, math.sin(a) * q, z * r * 1.5)))
        G.append(row)
    for i in range(N):
        for j in range(M): bm.faces.new((G[i][j], G[i][(j + 1) % M], G[i + 1][(j + 1) % M], G[i + 1][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); from_bm('shell', bm, mat, e)
    P = [(-r * (0.86 + 0.10 * math.sin(t * math.pi)), r * (-0.10 + 0.75 * math.sin(t * math.pi)), r * (-1.45 + 1.62 * t)) for t in [k / 14 for k in range(15)]]; tube('lip', P, [r * (0.05 + 0.20 * math.sin(math.pi * k / 14)) for k in range(15)], 14, lip, e); return e
def starfish(at, r, turn, mat):
    e = empty('starfish', at); e.rotation_euler[2] = turn
    for i in range(5): a = math.tau * i / 5; tube('arm', [(0, 0, r * 0.12), (math.cos(a) * r * 0.5, math.sin(a) * r * 0.5, r * 0.10), (math.cos(a + 0.12) * r, math.sin(a + 0.12) * r, r * 0.03)], [r * 0.30, r * 0.22, r * 0.07], 14, mat, e)
    if fine():
        for i in range(5):
            a = math.tau * i / 5
            for k in range(1, 7): ball('dot', r * 0.034, (math.cos(a + 0.02 * k) * r * k / 7.5, math.sin(a + 0.02 * k) * r * k / 7.5, r * (0.40 - 0.045 * k)), (1, 1, 0.8), bpy.data.materials['dot'], e, 1)
def pebbles(n, mat, keep, seed=3, lo=0.05, hi=0.22, z=-1.35, area=(-19, -13, 19, 15)):
    rnd = random.Random(seed)
    for _ in range(n if fine() else n // 8):
        x, y = rnd.uniform(area[0], area[2]), rnd.uniform(area[1], area[3])
        if keep(x, y): r = rnd.uniform(lo, hi); ball('pebble', r, (x, y, z + r * 0.3), (rnd.uniform(0.9, 1.5), 1, 0.6), mat, None, 2)
def outside(d): room = B.OUT.buffer(d); return lambda x, y: not room.contains(Point(x, y))
def cloth():
    """A sarong: white hibiscus on deep red, as much as it takes to say so."""
    m = Nodes('sarong'); v = m.map((0.42, 0.42, 1)); d = m.cells(1.0, v, 'F1', 'Distance', 0.5); p = m.add('ShaderNodeTexVoronoi', feature='F1'); m.put(p.inputs['Vector'], v); p.inputs['Scale'].default_value = 1.0; p.inputs['Randomness'].default_value = 0.5
    off = m.add('ShaderNodeVectorMath', operation='SUBTRACT'); m.put(off.inputs[0], v); m.put(off.inputs[1], p.outputs['Position']); s = m.add('ShaderNodeSeparateXYZ'); m.put(s.inputs[0], off.outputs[0]); a = m.math('ARCTAN2', s.outputs[1], s.outputs[0]); r = m.math('ADD', 0.24, m.math('MULTIPLY', m.math('COSINE', m.math('MULTIPLY', a, 5.0)), 0.075)); f = m.ramp(m.math('SUBTRACT', r, d), 0.0, 0.012); eye = m.ramp(d, 0.05, 0.075, 1, 0); weave = m.noise(34, 3, 0.7)
    c = m.mix(f, (0.50, 0.030, 0.040), (0.86, 0.80, 0.66)); c = m.mix(eye, c, (0.90, 0.42, 0.04)); m.set(Base_Color=c, Roughness=0.9, Normal=m.bump(weave, 0.5, 0.02), Sheen_Weight=0.2); return m.mat
def mat_weave(name='lauhala', a=(0.46, 0.31, 0.145), b=(0.25, 0.15, 0.065)):
    """Leaves woven over and under, a hand's breadth at a time."""
    m = Nodes(name); s = m.add('ShaderNodeSeparateXYZ'); m.put(s.inputs[0], m.map((1.15, 1.15, 1), (0, 0, 0.785))); X, Y = s.outputs[0], s.outputs[1]; chk = m.math('MODULO', m.math('ABSOLUTE', m.math('ADD', m.math('FLOOR', X), m.math('FLOOR', Y))), 2.0); fx, fy = m.math('PINGPONG', X, 0.5), m.math('PINGPONG', Y, 0.5)
    grain = m.mix(chk, m.noise(1, 5, 0.7, 0, m.map((1.2, 26, 1), (0, 0, 0.785))), m.noise(1, 5, 0.7, 0, m.map((26, 1.2, 1), (0, 0, 0.785)))); gap = m.ramp(m.math('MINIMUM', fx, fy), 0.0, 0.09, 1, 0); bow = m.mix(chk, m.math('SINE', m.math('MULTIPLY', fx, math.pi)), m.math('SINE', m.math('MULTIPLY', fy, math.pi)))
    c = m.mix(m.ramp(grain, 0.3, 0.75), a, b); c = m.mix(m.math('MULTIPLY', chk, 0.30), c, tuple(x * 0.6 for x in b)); c = m.mix(m.math('MULTIPLY', gap, 0.85), c, (0.03, 0.016, 0.008)); m.set(Base_Color=c, Roughness=0.72, Normal=m.bump(bow, 0.7, 0.12, m.bump(grain, 0.3, 0.02))); return m.mat

# --- Koa: its back, face down on the sand -------------------------------------------------------
def koa_back():
    rnd = random.Random(61); KO, SIDE = koa(), koa('side', 0.8, split=False); CREAM, DARK = plain('cream', (0.80, 0.66, 0.42), 0.4), plain('ebony', (0.020, 0.012, 0.010), 0.35); TO = tortoise(); PE = pearl(); plain('dot', (0.95, 0.80, 0.55), 0.7)
    B.slab('floor', B.OUT.buffer(0.6, quad_segs=12), -0.4, 0.0, KO, 0.002, 1); B.sweep('binding', BIND, CREAM, 0.08, 0.0); B.sweep('rim', LIP, TO, 0.09, 0.006, 4)
    rope(-0.42, 0.15, plain('maple', (0.72, 0.50, 0.26), 0.45), DARK, 0.004); B.slab('inlay', B.OUT.buffer(-0.24, quad_segs=12).difference(B.OUT.buffer(-0.27, quad_segs=12)), -0.02, 0.003, DARK, 0.001, 1); B.slab('inlay', B.OUT.buffer(-0.58, quad_segs=12).difference(B.OUT.buffer(-0.61, quad_segs=12)), -0.02, 0.003, DARK, 0.001, 1)
    # Where the two halves meet, a strip of little diamonds.
    for x in [-11.4 + 0.62 * i for i in range(38)]: B.slab('inlay', Polygon([(x - 0.29, 0), (x, 0.13), (x + 0.29, 0), (x, -0.13)]), -0.02, 0.004, CREAM if round(x * 10) % 2 else PE, 0.001, 1)
    for s in (-1, 1): B.slab('inlay', box(-12.2, s * 0.19 - 0.025, 12.2, s * 0.19 + 0.025), -0.02, 0.003, DARK, 0.001, 1)
    # The heel of the neck, and the beach.
    H = B.slab('heel', Polygon([(12.6, -1.5), (17, -1.2), (26, -1.2), (26, 1.2), (17, 1.2), (12.6, 1.5)]), -1.3, 0.55, SIDE, 0.3, 5); B.slab('cap', Polygon([(12.75, -1.25), (14.6, -1.05), (14.9, 0), (14.6, 1.05), (12.75, 1.25)]), 0.50, 0.66, PE, 0.05)
    hill = ripple(2); near = B.OUT.buffer(1.0); g = lambda x, y: hill(x, y) + 0.75 * math.exp(-max(0, near.distance(Point(x, y))) * 0.75) - 0.17 * max(0, y - 9.3)
    sheet('beach', (60, 36), (0, 2, -1.45), sand('sand', 10.2), 420, g, lambda x, y: not B.OUT.buffer(0.2).contains(Point(x, y)))
    # The sea, coming up the back.
    w = Nodes('sea'); s = w.add('ShaderNodeSeparateXYZ'); w.put(s.inputs[0], w.obj); d = w.math('ADD', s.outputs[1], w.math('MULTIPLY', w.noise(0.22, 3), 5.0)); foam = w.math('MULTIPLY', w.ramp(d, 11.0, 11.3, 0, 1), w.math('ADD', w.ramp(d, 13.0, 14.6, 1, 0), w.math('MULTIPLY', w.ramp(w.noise(1.5, 6, 0.7, 2.2, w.map((0.6, 1.5, 1))), 0.44, 0.56, 1, 0), w.ramp(d, 14.0, 19, 1, 0.15)))); foam = w.ramp(foam, 0.25, 0.8)
    w.set(Base_Color=w.mix(foam, w.mix(w.ramp(d, 13, 20), (0.13, 0.50, 0.46), (0.006, 0.17, 0.27)), (0.92, 0.95, 0.93)), Roughness=w.mix(foam, 0.06, 0.8), Normal=w.bump(w.noise(1.3, 5, 0.6, 0.6), 0.5, 0.2), Coat_Weight=0.3)
    sheet('sea', (60, 20), (0, 18.5, -1.95), w.mat, 160, lambda x, y: 0.10 * math.sin(y * 1.1 + noise.noise(Vector((x * 0.2, y * 0.2, 1))) * 4))
    CO = Nodes('conch'); c = CO.noise(1.6, 5, 0.6, 1.0); CO.set(Base_Color=CO.mix(CO.ramp(c, 0.4, 0.62), (0.85, 0.62, 0.42), (0.52, 0.22, 0.10)), Roughness=0.35, Coat_Weight=0.3); PINK = plain('pink', (0.95, 0.42, 0.34), 0.22); CW = tortoise('cowrie', (0.62, 0.36, 0.16), (0.20, 0.075, 0.03)); SF = plain('starfish', (0.90, 0.26, 0.055), 0.75); WH, HE = two('plumeria', (0.98, 0.62, 0.06), (0.96, 0.92, 0.82), 0.5, 0.95), plain('heart', (0.95, 0.55, 0.05), 0.6)
    conch((-15.4, 6.6, -0.7), 1.55, 0.7, CO.mat, PINK); starfish((14.6, 7.7, -1.15), 1.5, 0.4, SF); starfish((-12.4, -9.0, -0.95), 0.95, 1.1, plain('starfish2', (0.55, 0.12, 0.16), 0.75))
    for x, y, r, t in ((-14.0, 8.9, 0.42, 0.4), (3.6, 8.1, 0.5, 1.9), (4.8, 8.6, 0.32, 0.2), (11.8, -8.9, 0.48, 2.6), (15.6, -5.0, 0.36, 0.9)): cowrie((x, y, -1.05), r, t, CW, DARK)
    for x, y, r, t in ((12.9, -7.4, 1.05, 0.2), (14.2, -8.4, 0.95, 1.4), (-15.3, -5.2, 1.0, 0.8), (2.9, -8.1, 0.95, 2.2), (-3.4, 9.0, 0.9, 0.6)): flower((x, y, -0.75), r, WH, HE, t, (rnd.uniform(-0.25, 0.25), rnd.uniform(-0.25, 0.25)))
    GR = leafy('palm', (0.075, 0.24, 0.035), (0.17, 0.36, 0.05)); frond((-25.5, -8.4, 0.4), 0.30, 11.5, GR, 3, 0.10); frond((25, 13.0, 1.5), 3.72, 12.5, GR, 5, 0.15); frond((24.5, -13.2, 0.8), 2.75, 11.5, GR, 8, 0.12)
    # Fronds overhead, out of the picture: only their shadows are in it, and those keep to the ends.
    for a, b, t in ((-25, 6, 0.1), (-24, 13, -0.35), (-21, 17, -0.8)):
        k = len(bpy.data.objects); frond((a * 0.86, b * 1.0, 16), t, 10, GR, int(a + b) % 7, 0.2)
        for o in bpy.data.objects[:]:
            if o.name.startswith(('rib', 'blades')) and o.data.vertices[0].co.z > 9: o.visible_camera = False
    pebbles(260, sand('pebble', None, (0.8, 0.72, 0.7)), outside(1.6), z=-1.4)

# --- Pegs: the head, at the end of the afternoon ------------------------------------------------
def pegs():
    rnd = random.Random(67); KO = koa('head', 0.72, 0.0, False); CH = metal('chrome', (0.86, 0.80, 0.72), 0.10, 0.05); BR = metal('gear', (0.85, 0.56, 0.20), 0.2, 0.15); CREAM = plain('button', (0.90, 0.76, 0.52), 0.25, Coat_Weight=0.6, Coat_Roughness=0.08); NY = plain('nylon', (0.90, 0.85, 0.74), 0.18, Coat_Weight=0.5); DARK = plain('ebony', (0.018, 0.011, 0.010), 0.4); PE = pearl(); TO = tortoise(); plain('dot', (0.95, 0.80, 0.55), 0.7)
    B.slab('floor', B.OUT.convex_hull.buffer(0.6, quad_segs=12), -0.4, 0.0, KO, 0.002, 1)
    notched = B.OUT; B.OUT = notched.convex_hull; B.sweep('binding', BIND, plain('cream', (0.80, 0.66, 0.42), 0.4), 0.08, 0.0); B.sweep('rim', LIP, TO, 0.09, 0.006, 4); B.OUT = notched
    B.slab('inlay', B.OUT.buffer(-0.24, quad_segs=12).difference(B.OUT.buffer(-0.28, quad_segs=12)), -0.02, 0.003, plain('gold', (0.75, 0.50, 0.18), 0.35, 0.8), 0.001, 1)
    # Shell let into the wood, where anyone else would have put a name: a wave breaking, and the sun over it.
    B.slab('inlay', Point(1.9, 1.5).buffer(0.95), -0.02, 0.004, PE, 0.001, 1); 
    for i in range(9): a = 0.12 + i * 0.36 if i < 9 else 0; u = Vector((math.cos(a), math.sin(a))); n = Vector((-u.y, u.x)); q = Vector((1.9, 1.5)); B.slab('inlay', Polygon([tuple(q + u * 1.25 + n * 0.10), tuple(q + u * 2.0), tuple(q + u * 1.25 - n * 0.10)]), -0.02, 0.004, PE, 0.001, 1)
    for k in range(3): P = [(x / 6, -0.55 - 0.62 * k + 0.32 * math.sin(x / 6 * 1.75 + k * 0.9)) for x in range(-27 + 3 * k, 28 - 3 * k)]; w = [0.13 * math.sin(math.pi * i / (len(P) - 1)) ** 0.5 for i in range(len(P))]; B.slab('inlay', Polygon([(x, y + h) for (x, y), h in zip(P, w)] + [(x, y - h) for (x, y), h in reversed(list(zip(P, w)))]), -0.02, 0.004, PE, 0.001, 1)
    # Four posts, each with its string wound down it and away to the nut.
    for x in (-5.1, 5.1):
        for s in (-1, 1):
            at = Vector((x, s * 5.9)); lathe('bush', [(1.74, -0.05), (1.74, 0.22), (1.66, 0.32), (1.30, 0.36), (1.22, 0.45), (0, 0.45)], 72, CH).location = (*at, 0); lathe('post', [(1.12, 0.3), (1.12, 0.62), (0.92, 0.80), (0.86, 1.3), (0.90, 1.75), (1.10, 1.95), (1.16, 2.35), (1.08, 2.55), (0.80, 2.62), (0, 2.62)], 72, CH).location = (*at, 0); block('slot', (0.24, 2.0, 0.30), (*at, 2.52), 0.03, DARK).rotation_euler[2] = 0.5 * s
            B.slab('root', box(x - 1.75, 5.9 if s > 0 else -9.2, x + 1.75, 9.2 if s > 0 else -5.9), -0.05, 0.34, CH, 0.08)
            turns = 3.4; n = 120 if fine() else 50; go = -0.25 * s; pts = [(at.x + math.cos(go + math.tau * turns * i / n) * 1.03, at.y + s * math.sin(go + math.tau * turns * i / n) * 1.03, 0.86 + 0.24 * turns * i / n) for i in range(n + 1)]; tube('winding', pts, 0.115, 10, NY)
            # Shaft and button, out past the edge.
            tube('shaft', [(x, s * 8.0, 0.1), (x, s * 9.6, 0.1)], 0.42, 20, CH); lathe('collar', [(0.42, 0), (0.78, 0.05), (0.78, 0.35), (0.42, 0.4)], 40, BR).location = (0, 0, 0)
            o = bpy.context.scene.collection.objects[-1]; o.location = (x, s * 8.75, 0.1); o.rotation_euler = (math.pi / 2, 0, 0)
            o = ball('button', 1.0, (x, s * 11.0, 0.1), (1.75, 1.45, 0.62), CREAM, None, 5)
    for i, (x, s) in enumerate(((-5.1, 1), (-5.1, -1), (5.1, 1), (5.1, -1))): tube('string', [(x + 0.2, s * 6.95, 2.1), (13.4, s * (8.9 - i * 0.35), 1.5), (26, s * (9.2 - i * 0.6), 1.3)], 0.10, 10, NY)
    # A woven mat, someone's hat, and what they picked up on the way.
    sheet('mat', (70, 44), (0, 2, -1.6), mat_weave(), 60, lambda x, y: 0.05 * noise.noise(Vector((x * 0.3, y * 0.3, 2)))); S = cloth(); f = lambda x, y: 0.55 + 0.42 * math.sin(x * 1.5 + 1.4 * noise.noise(Vector((x * 0.3, y * 0.3, 0))) * 2) * (0.5 + 0.5 * math.sin(y * 0.5 + 1)) + 0.2 * noise.noise(Vector((x * 0.8, y * 0.8, 5)))
    sheet('sarong', (15, 12), (19.4, 8.6, -1.4), S, 150, f); sheet('sarong', (13, 9), (-20.2, -9.4, -1.4), S, 150, f)
    HAT = mat_weave('hat', (0.70, 0.52, 0.27), (0.44, 0.29, 0.12)); e = empty('hat', (-19.0, 7.6, -1.4)); e.rotation_euler = (0.05, 0.10, 0); lathe('hat', [(0, 3.0), (1.6, 2.95), (2.4, 2.5), (2.7, 1.2), (2.85, 0.5), (4.0, 0.42), (5.9, 0.75), (6.0, 0.70), (4.0, 0.3), (2.8, 0.3)], 120, HAT, e); lathe('band', [(2.78, 0.55), (2.95, 0.55), (2.90, 1.35), (2.72, 1.35)], 90, plain('ribbon', (0.05, 0.20, 0.23), 0.8), e)
    WH, HE = two('plumeria', (0.98, 0.50, 0.05), (0.96, 0.80, 0.72), 0.5, 0.95), plain('heart', (0.95, 0.45, 0.05), 0.6); RO = two('rosy', (0.95, 0.40, 0.06), (0.86, 0.10, 0.22), 0.5, 0.95)
    for i in range(20): # A lei, let fall along the near edge.
        t = i / 19; x = -3.0 + 6.0 * t; y = -9.7 - 0.55 * math.sin(t * math.pi); flower((x, y, -0.9 + 0.1 * (i % 2)), 0.62, WH if i % 2 else RO, HE, rnd.uniform(0, 6), (rnd.uniform(-0.6, 0.6), rnd.uniform(-0.6, 0.6)))
    CW = tortoise('cowrie', (0.62, 0.36, 0.16), (0.20, 0.075, 0.03))
    for x, y, r, t in ((14.9, -6.0, 0.6, 0.4), (15.6, -7.3, 0.42, 1.9), (14.4, -8.0, 0.36, 0.2), (0.4, 9.4, 0.5, 0.3), (-1.0, 9.9, 0.36, 2.0)): cowrie((x, y, -1.45), r, t, CW, DARK)
    starfish((-15.6, -2.2, -1.5), 1.0, 0.2, plain('starfish', (0.90, 0.26, 0.055), 0.75))

# --- Soundhole: the pool of light, after dark ---------------------------------------------------
def soundhole():
    rnd = random.Random(71); IN = wood('inside', (0.15, 0.075, 0.032), (0.33, 0.19, 0.085), 0.55, 0.6, 1); KO = koa('top', 0.62, math.pi / 2, False); PE = pearl(); DARK = plain('ebony', (0.018, 0.011, 0.010), 0.3); CREAM = plain('cream', (0.72, 0.58, 0.36), 0.4); TO = tortoise(); NY = plain('nylon', (0.90, 0.85, 0.74), 0.18, Coat_Weight=0.5); GOLD = plain('gold', (0.75, 0.50, 0.18), 0.35, 0.8); plain('dot', (0.95, 0.80, 0.55), 0.7)
    B.slab('floor', B.OUT.buffer(0.6, quad_segs=12), -0.4, 0.0, IN, 0.002, 1); e = lambda k: B.OUT.buffer(k, quad_segs=24)
    # The label every one of them has, pasted in under the hole: a turtle, for getting there in the end.
    LAB = B.paper(); INK = plain('ink', (0.10, 0.055, 0.035), 0.9); C = Point(0, 0.1); ov = lambda a, b: Polygon([(math.cos(t * math.tau / 96) * a, 0.1 + math.sin(t * math.tau / 96) * b) for t in range(96)]); B.slab('inlay', ov(4.6, 3.1), -0.02, 0.004, LAB, 0.001, 1); B.slab('inlay', ov(4.35, 2.85).difference(ov(4.27, 2.77)), 0.0, 0.006, INK, 0.001, 1); B.slab('inlay', ov(4.18, 2.68).difference(ov(4.15, 2.65)), 0.0, 0.006, INK, 0.001, 1)
    sh = lambda cx, cy, a, b, turn=0.0: Polygon([(cx + math.cos(t) * a * math.cos(turn) - math.sin(t) * b * math.sin(turn), cy + math.cos(t) * a * math.sin(turn) + math.sin(t) * b * math.cos(turn)) for t in [math.tau * i / 40 for i in range(40)]]); body = sh(0, 0.1, 1.30, 1.0); B.slab('inlay', body.difference(sh(0, 0.1, 1.16, 0.87)), 0.0, 0.006, INK, 0.001, 1); B.slab('inlay', sh(1.72, 0.1, 0.42, 0.30), 0.0, 0.006, INK, 0.001, 1)
    for x, y, a, b, t in ((0.95, 1.15, 0.72, 0.24, 0.75), (0.95, -0.95, 0.72, 0.24, -0.75), (-1.05, 0.98, 0.46, 0.20, 2.3), (-1.05, -0.78, 0.46, 0.20, -2.3)): B.slab('inlay', sh(x, y, a, b, t), 0.0, 0.006, INK, 0.001, 1)
    for i in range(6): a = math.tau * i / 6; q = (math.cos(a) * 0.62, 0.1 + math.sin(a) * 0.48); B.slab('inlay', sh(*q, 0.27, 0.21), 0.0, 0.006, INK, 0.001, 1)
    B.slab('inlay', sh(0, 0.1, 0.30, 0.23), 0.0, 0.006, INK, 0.001, 1)
    # The edge of the hole, and the rosette round it: rings of ebony and cream, and between them shell cut in tiles.
    B.sweep('lip', [(0.0, -0.05), (0.02, 0.30), (0.08, 0.52), (0.20, 0.66), (0.36, 0.70), (0.50, 0.68), (0.56, 0.60)], CREAM, 0.08, 0.0); B.slab('top', box(-40, -30, 40, 34).difference(e(0.5)), -0.4, 0.60, KO, 0.02)
    for a, b, mat in ((0.62, 0.74, DARK), (0.80, 0.86, CREAM), (0.92, 1.02, DARK), (2.10, 2.20, DARK), (2.26, 2.32, CREAM), (2.38, 2.50, DARK)): B.slab('ring', e(b).difference(e(a)), 0.55, 0.617, mat, 0.004, 1)
    W = B.walk(e(1.56).exterior.coords, 0.05); step = 13; V = []; F = []; tiles = {0: ([], []), 1: ([], []), 2: ([], [])}
    for n, i in enumerate(range(0, len(W) - step, step)):
        V, F = tiles[n % 3]; (p, k), (q, l) = W[i], W[i + step - 1]; a = len(V); c = 0.08 * (n % 2 * 2 - 1); V += [(*(p - k * (0.47)), 0.618), (*(q - l * 0.47), 0.618), (*(q + l * 0.47), 0.618), (*(p + k * 0.47), 0.618)]; F.append((a, a + 1, a + 2, a + 3))
    for k, (V, F) in tiles.items(): raw('tiles', V, F, (PE, pearl('pearl2'), GOLD)[k])
    B.slab('ground', e(2.08).difference(e(1.04)), 0.55, 0.612, DARK, 0.004, 1)
    # Its strings go by on either side, over the ends of the hole; four would hide the fight.
    for x, r in ((-15.9, 0.15), (15.9, 0.13)): tube('string', [(x, -30, 1.75), (x * 1.01, 34, 1.9)], r, 12, NY)
    # Bridge at the near side, too close to see much of. Torches, flowers and a cup round the edge.
    RO, WH, HE = two('rosy', (0.98, 0.45, 0.06), (0.86, 0.10, 0.24), 0.5, 1.0), two('plumeria', (0.98, 0.55, 0.05), (0.94, 0.86, 0.76), 0.5, 1.0), plain('heart', (0.95, 0.45, 0.05), 0.6); GR = leafy('leaves', (0.030, 0.13, 0.030), (0.075, 0.23, 0.045))
    for cx, cy, n, sd in ((-14.6, 8.6, 15, 1), (14.7, 8.4, 15, 2), (-14.9, -7.7, 9, 3), (14.8, -7.9, 9, 4)):
        q = random.Random(sd); d = Vector((cx, cy)).normalized()
        for i in range(12): a = q.uniform(0, math.tau); L = q.uniform(2.2, 4.2); P = Vector((cx, cy, 0.7)) + Vector((d.x * 0.8, d.y * 0.8, 0)); leaf('leaf', [P + Vector((math.cos(a) * L * t, math.sin(a) * L * t, 1.1 * math.sin(t * 2.5) * (0.5 + 0.4 * (i % 3)))) for t in [k / 9 for k in range(10)]], lambda t: 0.62 * math.sin(math.pi * (0.06 + 0.93 * t)) ** 0.8, GR, 0.22)
        for i in range(n): a, r = q.uniform(0, math.tau), 2.0 * q.random() ** 0.6; flower((cx + d.x * 0.5 + math.cos(a) * r, cy + d.y * 0.5 + math.sin(a) * r, 1.3 + 0.7 * (1 - r / 2) + q.uniform(-0.1, 0.2)), q.uniform(0.7, 1.0), WH if i % 2 else RO, HE, q.uniform(0, 6), (q.uniform(-0.5, 0.5), q.uniform(-0.5, 0.5)))
    BA = wood('bamboo', (0.30, 0.17, 0.055), (0.62, 0.42, 0.17), 1.2, 0.35, 2); FI = plain('fire', (1.0, 0.42, 0.07), 1, 0, 34); IR = metal('iron', (0.12, 0.10, 0.09), 0.5, 0.4)
    for x, y in ((-8.7, 11.4), (0, 12.2), (8.7, 11.4)):
        e2 = empty('torch', (x, y, 0.6)); lathe('cup', [(0.45, 0), (0.85, 0.5), (1.05, 1.3), (1.15, 1.35), (1.1, 1.5), (0.75, 1.5), (0.6, 0.9), (0, 0.9)], 40, BA, e2)
        for k in range(2): lathe('bandring', [(0.9 + k * 0.17, 0.5 + 0.6 * k), (1.0 + k * 0.17, 0.52 + 0.6 * k), (1.0 + k * 0.17, 0.68 + 0.6 * k), (0.9 + k * 0.17, 0.70 + 0.6 * k)], 40, IR, e2)
        tube('flame', [(0, 0, 1.3), (0.10, 0.05, 1.9), (-0.08, 0.1, 2.6), (0.12, 0.12, 3.5)], [0.42, 0.50, 0.28, 0.02], 16, FI, e2); L = bpy.data.lights.new('torchlight', 'POINT'); L.color = (1, 0.46, 0.13); L.energy = 900; L.shadow_soft_size = 0.5; o = link(bpy.data.objects.new('torchlight', L)); o.location = (x, y - 0.4, 3.4)
    # Half a coconut, with something cold in it.
    e3 = empty('nut', (-17.4, 1.3, 0.6)); lathe('husk', [(0, 0), (0.9, 0.1), (1.6, 0.7), (1.85, 1.5), (1.8, 1.9), (1.62, 1.9), (1.62, 1.5), (0, 1.5)], 70, wood('husk', (0.075, 0.035, 0.016), (0.20, 0.10, 0.045), 2.0, 0.8, 2), e3, 0.05, 2); lathe('white', [(1.62, 1.88), (1.40, 1.9), (1.35, 1.5), (1.6, 1.5)], 70, plain('flesh', (0.92, 0.88, 0.78), 0.4), e3); lathe('milk', [(0, 1.58), (1.4, 1.58)], 50, plain('milk', (0.90, 0.80, 0.62), 0.1), e3)

BUILD = {'koa': koa_back, 'pegs': pegs, 'soundhole': soundhole}
