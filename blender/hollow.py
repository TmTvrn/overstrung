"""The fourth stop: a hollow-body electric on the carpet of an old van. The end of the day, a coloured evening, and a party."""
from props import *

LIGHT = {
    'cutaway': dict(key=dict(at=(-16.0, 17, -12.0), to=(0.2, 0, -0.2), color=(1.0, 0.70, 0.38), watts=38000), cold=dict(at=(26, 21, -20), to=(4, 0, -1), color=(0.45, 0.70, 0.95), watts=6500, size=11.0),
                    fill=dict(at=(4, 26, 22), color=(1.0, 0.76, 0.62), watts=2600, size=18.0), world=(0.050, 0.038, 0.034)),
    'trapeze': dict(key=dict(at=(-14.0, 20, -13.0), to=(0.2, 0, -0.2), color=(1.0, 0.58, 0.42), watts=30000), cold=dict(at=(26, 20, -18), to=(4, 0, -1), color=(0.20, 0.72, 0.85), watts=12000, size=10.0),
                    fill=dict(at=(4, 26, 22), color=(0.86, 0.50, 0.95), watts=2600, size=18.0), world=(0.034, 0.022, 0.044)),
    'shag': dict(key=dict(at=(-13.0, 21, -14.0), to=(0.2, 0, -0.2), color=(1.0, 0.62, 0.36), watts=32000), cold=dict(at=(27, 20, -19), to=(4, 0, -1), color=(0.42, 0.34, 1.0), watts=9000, size=10.0),
                 fill=dict(at=(4, 26, 22), color=(1.0, 0.50, 0.66), watts=2400, size=18.0), world=(0.028, 0.016, 0.046)),
}
BIND = [(0.0, -0.04), (0.0, 0.10), (0.05, 0.20), (0.14, 0.26), (0.28, 0.28), (0.40, 0.26), (0.44, 0.18), (0.45, -0.05)]
CHROME = lambda: metal('chrome', (0.80, 0.79, 0.76), 0.10, 0.04)

def burst():
    """Maple in a sunburst: honey in the middle, cherry, and nearly black at the edge."""
    m = Nodes('burst'); s = m.add('ShaderNodeSeparateXYZ'); m.put(s.inputs[0], m.obj); x, y = s.outputs[0], s.outputs[1]; d = m.math('SQRT', m.math('ADD', m.math('POWER', m.math('DIVIDE', m.math('ADD', x, 1.0), 12.6), 2.0), m.math('POWER', m.math('DIVIDE', y, 7.4), 2.0))); d = m.math('ADD', d, m.math('MULTIPLY', m.math('SUBTRACT', m.noise(0.3, 4), 0.5), 0.10))
    fl = m.noise(1, 3, 0.5, 1.2, m.map((1.7, 0.14, 1), (0, 0, 0.05))); gr = m.noise(1, 6, 0.65, 0.6, m.map((0.35, 9, 1))); b = m.mix(m.ramp(d, 0.30, 0.74), (0.50, 0.205, 0.040), (0.30, 0.045, 0.014)); b = m.mix(m.ramp(d, 0.70, 1.02), b, (0.032, 0.009, 0.007)); b = m.mix(m.ramp(fl, 0.38, 0.66, 0.42, 0), b, (0.13, 0.030, 0.010)); b = m.mix(m.ramp(gr, 0.55, 0.78, 0, 0.35), b, (0.07, 0.018, 0.008)); m.set(Base_Color=b, Roughness=m.ramp(m.noise(1.6, 6, 0.65), 0.3, 0.7, 0.52, 0.66), Normal=m.bump(fl, 0.04, 0.05), Specular_IOR_Level=0.14); return m.mat
def pile(name, a, b, c=None):
    """Yarn, every strand its own shade."""
    m = Nodes(name); big = m.noise(0.35, 5, 0.6, 0.8); g = m.add('ShaderNodeNewGeometry').outputs['Random Per Island']; h = m.height(); col = m.mix(m.ramp(m.math('ADD', big, m.math('MULTIPLY', m.math('SUBTRACT', g, 0.5), 0.35)), 0.35, 0.65), a, b)
    if c: col = m.mix(m.ramp(g, 0.86, 0.90), col, c)
    m.set(Base_Color=col, Roughness=0.95, Sheen_Weight=0.35, Normal=m.bump(m.noise(7, 6, 0.8), 0.8, 0.12)); return m.mat
def tolex(name='tolex', color=(0.055, 0.030, 0.022)): m = Nodes(name); a = m.noise(8, 7, 0.75); m.set(Base_Color=m.mix(m.ramp(a, 0.4, 0.7), color, tuple(c * 0.45 for c in color)), Roughness=0.55, Normal=m.bump(a, 0.6, 0.04)); return m.mat
def rings(name, cols, size=1.0):
    """Circles in circles, on squares: the curtains, the cushions, everything."""
    m = Nodes(name); s = m.add('ShaderNodeSeparateXYZ'); m.put(s.inputs[0], m.map((1 / size, 1 / size, 1 / size))); x, y = (m.math('SUBTRACT', m.math('FLOORED_MODULO', s.outputs[i], 1.0), 0.5) for i in (0, 1)); d = m.math('SQRT', m.math('ADD', m.math('MULTIPLY', x, x), m.math('MULTIPLY', y, y))); c = cols[0]
    for k, r in enumerate((0.45, 0.32, 0.20, 0.09)): c = m.mix(m.ramp(d, r - 0.006, r + 0.006, 1, 0), c, cols[(k + 1) % len(cols)])
    m.set(Base_Color=c, Roughness=0.9, Normal=m.bump(m.noise(30, 3, 0.7), 0.4, 0.02), Sheen_Weight=0.3); return m.mat
def daisy(at, r, petal, heart, mat_depth=0.06, turn=0.0, n=9):
    x, y, z = at
    for i in range(n): a = turn + math.tau * i / n; o = B.slab('petal', Polygon([(math.cos(t) * r * 0.36 + r * 0.60, math.sin(t) * r * 0.21) for t in [math.tau * k / 26 for k in range(26)]]), 0, mat_depth, petal, 0.02, 1); o.location = (x, y, z); o.rotation_euler[2] = a
    o = B.slab('heart', Point(0, 0).buffer(r * 0.30), 0, mat_depth * 1.7, heart, 0.02, 2); o.location = (x, y, z)
def knob(at, r, mat, pointer, turn): 
    e = empty('knob', at); e.rotation_euler[2] = turn; lathe('skirt', [(r, 0), (r, r * 0.30), (r * 0.80, r * 0.45), (r * 0.72, r * 1.05), (r * 0.62, r * 1.18), (0, r * 1.18)], 60, mat, e); block('line', (r * 0.60, r * 0.09, r * 0.05), (r * 0.36, 0, r * 1.19), 0.005, pointer, e); return e
def cable(P, r, mat, curl=0.0, turns=0, coil=0.6):
    P = catmull(P, 10)
    if not turns: return tube('cable', P, r, 12, mat)
    Q = [Vector(p) for p in P]; n = turns * 12 if fine() else turns * 5; pts = []; d = Vector((1, 0, 0))
    for i in range(n + 1): t = i / n * (len(Q) - 1); k = min(len(Q) - 2, int(t)); p = Q[k].lerp(Q[k + 1], t - k); g = (Q[k + 1] - Q[k]).normalized(); d = d.lerp(g, 0.3).normalized(); s = d.cross(Vector((0, 0, 1))).normalized(); u = s.cross(d); a = math.tau * turns * i / n; pts.append(p + (s * math.cos(a) + u * math.sin(a)) * coil)
    return tube('coil', pts, r, 8, mat)
def floorboards(mat_a, count, seed, near, z=-1.9, tall=0.9, area=(-23, -14, 23, 16)): 
    block('under', (70, 46, 0.3), (0, 2, z - 0.15), 0, mat_a); tufts('pile', box(*area).difference(near), count, tall, mat_a, seed, 0.075, 0.5, z)
def lava(at, tall, wax, glow):
    e = empty('lava', at); CH = CHROME(); lathe('base', [(0, 0), (1.2, 0), (1.25, 0.2), (0.85, 1.2), (0.95, 1.5), (0, 1.5)], 60, CH, e); G = Nodes('glass' + wax); s = G.height(); G.set(Base_Color=glow, Roughness=0.06, Emission_Color=glow, Emission_Strength=0.55, Coat_Weight=1.0); lathe('glass', [(0.95, 1.45), (1.20, 2.4), (0.95, tall * 0.7), (0.62, tall)], 60, G.mat, e); lathe('cap', [(0.64, tall - 0.05), (0.72, tall), (0.5, tall + 0.9), (0, tall + 0.95)], 60, CH, e)
    L = bpy.data.lights.new('lavalight', 'POINT'); L.color = glow; L.energy = 1100; L.shadow_soft_size = 0.8; o = link(bpy.data.objects.new('lavalight', L)); o.location = (at[0] * 0.92, at[1] - 1.8, at[2] + tall * 0.7)
    for k, (z, r) in enumerate(((2.2, 0.75), (3.2, 0.40), (4.1, 0.55), (5.2, 0.28))): ball('blob', r, (0.1 * (k % 2), -0.72, z), (1, 0.75, 1.25), plain('wax' + wax, (1.0, 0.55, 0.22), 0.5, 0, 2.2), e, 3)

# --- Cutaway: its top ---------------------------------------------------------------------------
def cutaway():
    rnd = random.Random(101); TOP = burst(); CR = plain('cream', (0.80, 0.66, 0.42), 0.4); DK = plain('ebony', (0.014, 0.010, 0.010), 0.3); CH = CHROME(); SIDE = wood('side', (0.10, 0.020, 0.010), (0.22, 0.055, 0.020), 0.7, 0.3, 0); PE = plain('pearl', (0.80, 0.80, 0.74), 0.25, Coat_Weight=0.6); GU = plain('guard', (0.020, 0.012, 0.010), 0.2, Coat_Weight=0.7)
    B.slab('floor', B.OUT.buffer(0.6, quad_segs=12), -0.4, 0.0, TOP, 0.002, 1); B.sweep('binding', BIND, CR, 0.08, 0.0); B.sweep('stripe', [(0.43, -0.05), (0.43, 0.27), (0.46, 0.30), (0.58, 0.30), (0.60, 0.27), (0.60, -0.05)], DK, 0.08, 0.0); B.sweep('binding2', [(0.59, -0.05), (0.59, 0.27), (0.64, 0.32), (0.76, 0.31), (0.84, 0.20), (0.85, -0.05)], CR, 0.08, 0.0); B.sweep('side', [(0.84, 0.02), (0.90, -0.10), (0.94, -0.4), (0.94, -2.0)], SIDE, 0.10, 0.0)
    # Two long esses to let the sound out, painted flat so nobody falls in.
    def f_hole(s):
        P = catmull([(-3.2, s * 5.05, 0), (-3.9, s * 4.75, 0), (-3.6, s * 4.15, 0), (-2.4, s * 4.10, 0), (-0.6, s * 4.55, 0), (1.2, s * 4.95, 0), (2.4, s * 4.90, 0), (2.7, s * 4.30, 0), (2.0, s * 4.00, 0)], 8)
        from shapely.geometry import LineString
        from shapely.ops import unary_union
        N = len(P) - 1; W = [0.09 + 0.17 * math.sin(math.pi * i / N) ** 2 for i in range(N + 1)]; g = unary_union([LineString([P[i][:2], P[i + 1][:2]]).buffer(W[i]) for i in range(N)] + [Point(P[0][0], P[0][1]).buffer(0.27), Point(P[-1][0], P[-1][1]).buffer(0.27)]); return g
    for s in (-1, 1):
        g = f_hole(s).intersection(B.OUT.buffer(-0.4)); 
        for k in (g.geoms if hasattr(g, 'geoms') else [g]):
            if k.area > 0.1: B.slab('inlay', k.buffer(0.09), -0.02, 0.003, CR, 0.0, 1); B.slab('inlay', k, -0.02, 0.005, plain('dark', (0.004, 0.003, 0.003), 0.95), 0.0, 1)
    # Its neck goes off at the right; knobs and a switch where the edge is widest; and a strap.
    B.slab('neck', Polygon([(12.4, -1.9), (30, -1.7), (30, 1.7), (12.4, 1.9)]), -0.6, 0.62, SIDE, 0.12, 3); B.slab('board', Polygon([(12.6, -1.6), (30, -1.4), (30, 1.4), (12.6, 1.6)]), 0.6, 0.95, DK, 0.05, 2)
    for i in range(7): x = 13.6 + i * 1.35; block('fret', (0.10, 3.1, 0.12), (x, 0, 1.0), 0.03, CH); 
    for i in range(3): block('mark', (0.8, 1.9, 0.04), (14.95 + i * 2.7, 0, 0.955), 0.01, PE)
    for k in range(6): tube('string', [(12.0, -1.15 + 0.46 * k, 1.05), (30, -1.05 + 0.42 * k, 1.3)], 0.035 + 0.008 * k, 8, CH)
    # The van: orange shag, a door sill, a cushion, a tambourine.
    SG = pile('shag', (0.56, 0.155, 0.020), (0.36, 0.075, 0.012), (0.66, 0.36, 0.06)); near = B.OUT.buffer(0.95); floorboards(SG, 90000, 5, near)
    WL = tolex('panel', (0.20, 0.085, 0.035)); block('sill', (70, 1.4, 3.2), (0, 13.4, -0.6), 0.25, WL); tube('piping', [(-34, 12.75, 1.0), (34, 12.75, 1.0)], 0.13, 12, plain('piping', (0.82, 0.68, 0.42), 0.5))
    CU = rings('curtain', [(0.62, 0.36, 0.05), (0.50, 0.085, 0.020), (0.82, 0.62, 0.28), (0.18, 0.055, 0.020), (0.70, 0.22, 0.03)], 4.0)
    o = ball('cushion', 4.2, (-18.6, 8.9, -0.4), (1, 1, 0.42), CU, None, 5); o.rotation_euler = (0, 0, 0.3)
    for v in o.data.vertices: v.co.x = math.copysign(abs(v.co.x / 4.2) ** 0.55, v.co.x) * 4.0; v.co.y = math.copysign(abs(v.co.y / 4.2) ** 0.55, v.co.y) * 4.0
    T = empty('tambourine', (16.2, 8.8, -1.0)); T.rotation_euler = (0.12, -0.16, 0.4); BI = wood('birch', (0.30, 0.16, 0.06), (0.56, 0.36, 0.17), 1, 0.4, 0); lathe('hoop', [(3.0, 0), (3.3, 0), (3.32, 1.1), (3.0, 1.1), (3.0, 0)], 100, BI, T); lathe('head', [(0, 1.08), (3.02, 1.08)], 90, plain('calf', (0.80, 0.68, 0.48), 0.7), T)
    for i in range(8): a = math.tau * i / 8; q = lathe('jingle', [(0, 0.05), (0.18, 0.09), (0.5, 0.0), (0.18, 0.04), (0, 0.0)], 24, metal('brass', (0.88, 0.60, 0.22), 0.25), T); q.location = (math.cos(a) * 3.3, math.sin(a) * 3.3, 0.55)
    YE, WH, OR = plain('yolk', (0.86, 0.42, 0.03), 0.8), plain('white', (0.88, 0.82, 0.68), 0.85), plain('orange', (0.80, 0.20, 0.02), 0.8)
    for x, y, r, t in ((-17.0, -7.6, 1.8, 0.2), (15.6, -8.1, 2.0, 0.6), (-19.2, -1.4, 1.3, 0.1)): daisy((x, y, -1.0), r, WH, YE, 0.14, t)
    cable([(13.6, -5.2, -0.9), (16.4, -4.6, -0.9), (18.6, -2.9, -0.8), (24, -3.4, -0.8)], 0.17, plain('rubber', (0.018, 0.016, 0.018), 0.5), 0, 34, 0.42)

# --- Trapeze: the bright thing that holds the strings -------------------------------------------
def trapeze():
    rnd = random.Random(103); CH = CHROME(); DK = plain('ebony', (0.014, 0.010, 0.010), 0.3); PE = Nodes('sparkle'); c, g = PE.cells(3.2, None, 'F1', 'Color'), PE.cells(3.2, None, 'F1'); BL = plain('sea', (0.012, 0.17, 0.19), 0.5)
    # Sparkle drum wrap underfoot: teal flakes, each catching the light its own way.
    big = PE.noise(0.18, 5, 0.6, 0.6); f = PE.cells(4.6, None, 'F1', 'Color'); s = PE.add('ShaderNodeSeparateColor'); PE.put(s.inputs[0], f); tone = PE.ramp(s.outputs[0], 0.1, 0.95); b = PE.mix(tone, (0.012, 0.115, 0.130), (0.018, 0.185, 0.190)); b = PE.mix(PE.ramp(s.outputs[1], 0.90, 0.94), b, (0.14, 0.36, 0.33)); b = PE.mix(PE.ramp(big, 0.42, 0.72, 0, 0.55), b, (0.008, 0.050, 0.075)); b = PE.mix(PE.ramp(PE.crease(1.4), 0.45, 0.97, 0.7, 0), b, (0.004, 0.022, 0.032)); PE.set(Base_Color=b, Roughness=PE.ramp(s.outputs[2], 0, 1, 0.55, 0.72), Specular_IOR_Level=0.14)
    B.slab('floor', B.OUT.buffer(0.6, quad_segs=12), -0.4, 0.0, PE.mat, 0.002, 1); B.sweep('bead', [(0.0, -0.05), (0.02, 0.16), (0.12, 0.25), (0.26, 0.26), (0.36, 0.18), (0.38, -0.05)], plain('cream', (0.80, 0.66, 0.42), 0.4), 0.08, 0.0); B.sweep('tube', [(0.36, -0.3), (0.34, 0.20), (0.44, 0.58), (0.70, 0.84), (1.02, 0.92), (1.34, 0.80), (1.58, 0.52), (1.66, 0.10), (1.58, -0.4), (1.3, -0.8)], CH, 0.10, 0.0, 6)
    # Rays from the point: chrome let into the wrap.
    from shapely import affinity
    def rays():
        C = Vector((0, 2.4)); 
        for i in range(16):
            a = math.tau * i / 16; u = Vector((math.cos(a) * 1.35, math.sin(a))); n = Vector((-u.y, u.x)).normalized(); r0, r1 = 1.0, 2.35 if i % 2 == 0 else 1.75; P = Polygon([tuple(C + u * r0 + n * 0.04), tuple(C + u * (r0 + 0.3) + n * 0.13), tuple(C + u * r1), tuple(C + u * (r0 + 0.3) - n * 0.13), tuple(C + u * r0 - n * 0.04)])
            if B.OUT.buffer(-0.4).contains(P): B.slab('inlay', P, -0.02, 0.004, plain('silver', (0.60, 0.60, 0.56), 0.4, 0.6), 0.0, 1)
        B.slab('inlay', Polygon([(math.cos(t) * 0.86, 2.4 + math.sin(t) * 0.64) for t in [math.tau * k / 40 for k in range(40)]]), -0.02, 0.004, plain('red', (0.50, 0.040, 0.030), 0.5), 0.0, 1)
    rays()
    # Between the arms and all round: the body it is screwed to, in tangerine paint.
    TA = Nodes('tangerine'); k = TA.noise(0.3, 5, 0.6); TA.set(Base_Color=TA.mix(TA.ramp(k, 0.3, 0.7), (0.62, 0.135, 0.016), (0.44, 0.066, 0.012)), Roughness=0.26, Coat_Weight=0.7, Coat_Roughness=0.08); block('body', (70, 46, 0.4), (0, 2, -1.35), 0, TA.mat)
    x0, y0, x1, y1 = B.OUT.bounds
    for k in range(6): x = -3.4 + 1.36 * k; tube('string', [(x, y1 + 1.4, 0.5), (x * 1.15, 32, 2.2)], 0.09 + 0.018 * (5 - k), 12, metal('steel', (0.62, 0.60, 0.56), 0.25, 0.2)); lathe('ferrule', [(0, 0.35), (0.34, 0.3), (0.42, 0.1), (0.42, -0.6)], 30, metal('brass', (0.88, 0.60, 0.22), 0.25)).location = (x, y1 + 1.5, 0.55)
    KN = plain('knob', (0.70, 0.46, 0.15), 0.12, Coat_Weight=1.0); WH = plain('white', (0.88, 0.84, 0.74), 0.4)
    for x, y, r, t in ((16.6, 7.8, 1.6, 0.7), (17.6, 3.0, 1.6, 2.2), (17.3, -8.2, 1.6, -0.6), (-17.0, 8.0, 1.6, 3.6)): lathe('washer', [(r * 1.12, -1.15), (r * 1.12, -1.05), (r, -1.0), (0, -1.0)], 60, CH).location = (x, y, 0); knob((x, y, -1.05), r, KN, WH, t)
    PLt = plain('plate', (0.80, 0.72, 0.54), 0.3, Coat_Weight=0.5)
    # A switch, a pick somebody dropped, stickers of flowers, a string of beads.
    S = empty('switch', (-17.2, 2.7, -1.1)); lathe('ring', [(1.5, 0), (1.5, 0.12), (0.7, 0.2), (0.6, 0.5), (0, 0.5)], 60, CH, S); tube('bat', [(0, 0, 0.4), (0.5, 0.35, 1.7)], [0.18, 0.34], 20, WH, S); ball('tip', 0.36, (0.52, 0.37, 1.8), (1, 1, 1), WH, S, 3)
    def pick(at, r, turn, mat): o = B.slab('pick', Polygon([(math.sin(a) * r * (0.80 + 0.12 * math.cos(3 * a)), math.cos(a) * r * (0.80 + 0.12 * math.cos(3 * a))) for a in [math.tau * i / 60 for i in range(60)]]), 0, 0.10, mat, 0.03, 2); o.location = at; o.rotation_euler = (0.10, 0.06, turn)
    pick((-15.9, -8.7, -1.05), 1.3, 0.6, plain('tort', (0.42, 0.10, 0.02), 0.15, Coat_Weight=0.8)); pick((-13.9, -9.6, -1.1), 1.2, 2.0, plain('mint', (0.20, 0.56, 0.44), 0.2, Coat_Weight=0.8))
    YE, PI = plain('yolk', (0.88, 0.50, 0.04), 0.7), plain('pinkpetal', (0.86, 0.16, 0.34), 0.6)
    for x, y, r, t, m_ in ((0, -7.8, 2.0, 0.2, WH), (3.5, -9.0, 1.2, 0.5, PI), (-3.5, -9.1, 1.3, 0.1, PI)): daisy((x, y, -1.14), r, m_, YE, 0.03, t)
    BE = [plain('bead%d' % i, c, 0.2, Coat_Weight=0.6) for i, c in enumerate(((0.86, 0.50, 0.05), (0.50, 0.05, 0.05), (0.05, 0.36, 0.34), (0.86, 0.80, 0.66)))]
    if fine():
        P = catmull([(-22, 11.8, 0), (-13, 10.2, 0), (-9.5, 11.6, 0), (-6.6, 10.6, 0), (-9, 9.7, 0), (-14, 12.0, 0), (-21, 9.6, 0)], 60); go = 0; last = Vector(P[0])
        for p in P:
            if (p - last).length > 0.62: last = p; ball('bead', 0.32, (p.x, p.y, -0.85), (1, 1, 1), BE[go % 4], None, 2); go += 1

# --- Shag: the rug, and everything lit ----------------------------------------------------------
def shag():
    rnd = random.Random(107); 
    # Its floor is short pile, close and even; the long pile stands round it, and nothing hides in it.
    RU = Nodes('rug'); s = RU.add('ShaderNodeSeparateXYZ'); RU.put(s.inputs[0], RU.obj); x, y = s.outputs[0], s.outputs[1]; e = RU.math('SQRT', RU.math('ADD', RU.math('POWER', RU.math('DIVIDE', x, 3.9), 2.0), RU.math('POWER', RU.math('DIVIDE', y, 2.35), 2.0))); wob = RU.math('MULTIPLY', RU.math('SUBTRACT', RU.noise(1.7, 5, 0.7), 0.5), 0.10); e = RU.math('ADD', e, wob); hue = RU.noise(0.5, 6, 0.7); st = RU.noise(1, 5, 0.75, 0.6, RU.map((5, 5, 1))); far = RU.math('SQRT', RU.math('ADD', RU.math('POWER', RU.math('DIVIDE', x, 13.2), 2.0), RU.math('POWER', RU.math('DIVIDE', y, 7.6), 2.0)))
    out = RU.mix(RU.ramp(far, 0.30, 1.0), (0.46, 0.105, 0.135), (0.225, 0.036, 0.125)); b = RU.mix(RU.ramp(e, 0.97, 1.03, 1, 0), out, (0.62, 0.275, 0.030)); b = RU.mix(RU.ramp(RU.math('ABSOLUTE', RU.math('SUBTRACT', e, 1.10)), 0.045, 0.075, 0.75, 0), b, (0.13, 0.030, 0.050)); b = RU.mix(RU.ramp(st, 0.42, 0.70, 0, 0.55), b, (0.085, 0.022, 0.045)); b = RU.mix(RU.ramp(hue, 0.45, 0.75, 0, 0.35), b, (0.34, 0.070, 0.045)); b = RU.mix(RU.ramp(RU.crease(1.2), 0.45, 0.97, 0.65, 0), b, (0.045, 0.010, 0.030)); RU.set(Base_Color=b, Roughness=0.95, Normal=RU.bump(st, 0.8, 0.10, RU.bump(RU.noise(26, 4, 0.8), 0.6, 0.04)), Sheen_Weight=0.3)
    B.slab('floor', B.OUT.buffer(0.8, quad_segs=12), -0.4, 0.0, RU.mat, 0.002, 1); CR = pile('creamyarn', (0.86, 0.72, 0.50), (0.68, 0.48, 0.28)); PK = pile('pinkyarn', (0.74, 0.115, 0.205), (0.50, 0.045, 0.155), (0.88, 0.42, 0.34)); PU = pile('plumyarn', (0.165, 0.036, 0.200), (0.085, 0.022, 0.135), (0.32, 0.10, 0.36))
    # A cord round every petal, and three rows of long yarn behind it.
    B.sweep('cord', [(0.0, -0.05), (0.0, 0.26), (0.08, 0.44), (0.24, 0.54), (0.40, 0.44), (0.48, 0.26), (0.48, -0.05)], CR, 0.09, 0.012, 2); a, b_, c = B.OUT.buffer(0.40), B.OUT.buffer(1.05), B.OUT.buffer(1.9); B.slab('hem', c.difference(b_), -1.2, 0.10, PK, 0.15, 2)
    tufts('yarn', b_.difference(a), 9000, 0.85, CR, 3, 0.085, 0.45, 0.05); tufts('yarn', c.difference(b_), 15000, 0.95, PK, 4, 0.085, 0.5, 0.0); floorboards(PU, 70000, 6, c, -1.7, 1.0)
    # At the back a lamp that never settles, a stack of records, the amplifier everybody is waiting for.
    lava((-16.6, 9.7, -1.4), 6.6, 'a', (1.0, 0.22, 0.06)); lava((16.9, 9.5, -1.4), 6.2, 'b', (0.62, 0.12, 1.0)); TX = tolex('tolex', (0.075, 0.050, 0.040)); CL = Nodes('cloth'); w = CL.math('PINGPONG', CL.math('MULTIPLY', CL.noise(1, 0, 0, 0, CL.map((9, 9, 9))), 4.0), 0.5); CL.set(Base_Color=CL.mix(w, (0.42, 0.26, 0.10), (0.16, 0.085, 0.035)), Roughness=0.8); CH = CHROME()
    x0, y0, x1, y1 = B.OUT.bounds
    VI = Nodes('vinyl'); v = VI.add('ShaderNodeVectorMath', operation='LENGTH'); VI.put(v.inputs[0], VI.obj); g = VI.math('PINGPONG', VI.math('MULTIPLY', v.outputs['Value'], 9.0), 0.5); VI.set(Base_Color=(0.012, 0.011, 0.013), Roughness=VI.ramp(g, 0, 0.5, 0.18, 0.42), Normal=VI.bump(g, 0.35, 0.02))
    for x, y, r, col, t in ((-18.3, -7.6, 3.3, (0.86, 0.42, 0.05), 0.1), (18.6, -7.9, 3.3, (0.06, 0.42, 0.40), 0.0), (-19.0, 2.2, 2.6, (0.70, 0.07, 0.10), 0.0)):
        e2 = empty('record', (x, y, -0.65)); e2.rotation_euler = (0.05, 0.07 * (1 if x > 0 else -1), 0); lathe('disc', [(0.10, 0.10), (r, 0.10), (r, 0), (0.10, 0)], 128, VI.mat, e2); lathe('label', [(0.10, 0.115), (r * 0.36, 0.115), (r * 0.36, 0.09)], 60, plain('lab%d' % int(x), col, 0.6), e2)
    YE, WH = plain('yolk', (0.88, 0.50, 0.04), 0.7), plain('white', (0.88, 0.84, 0.74), 0.7)
    # Coloured bulbs strung across the back.
    cols = ((1.0, 0.16, 0.05), (1.0, 0.52, 0.08), (0.10, 0.62, 0.50), (0.95, 0.12, 0.40), (0.35, 0.22, 1.0)); W_ = catmull([(-24, 12.0, 2.4), (-15, 11.3, 1.2), (-7.5, 12.0, 2.0), (0, 11.3, 1.1), (7.5, 12.0, 2.0), (15, 11.3, 1.2), (24, 12.0, 2.4)], 6 if fine() else 6); tube('flex', W_, 0.07, 8, plain('flex', (0.02, 0.02, 0.022), 0.6))
    for i, p in enumerate(W_[::2]):
        q = cols[i % 5]; ball('bulb', 0.36, (p[0], p[1], p[2] - 0.42), (1, 1, 1.25), plain('bulb%d' % (i % 5), q, 0.3, 0, 7), None, 3); lathe('cap', [(0.20, -0.18), (0.22, 0.12), (0, 0.14)], 16, CH).location = p
        L = bpy.data.lights.new('bulblight', 'POINT'); L.color = q; L.energy = 150; L.shadow_soft_size = 0.35; o = link(bpy.data.objects.new('bulblight', L)); o.location = (p[0], p[1] - 0.6, p[2] - 0.6)

BUILD = {'cutaway': cutaway, 'trapeze': trapeze, 'shag': shag}
