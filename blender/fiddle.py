"""The last stop: a fiddle in a snowed-in cabin. A morning by the stove, dusk on the window sill, and the case left open under the northern lights.
Frost blue, spruce green, amber varnish and red wool, and nothing else gets in."""
from props import *
from shapely.geometry import LineString
from shapely.ops import unary_union
from shapely import affinity

LIGHT = {
    'bouts': dict(key=dict(at=(-17.0, 19, -11.5), to=(0.2, 0, -0.2), color=(0.86, 0.93, 1.0), watts=36000), cold=dict(at=(24, 9, -20), to=(5, 0, -1), color=(1.0, 0.44, 0.13), watts=9000, size=6.0),
                  fill=dict(at=(4, 26, 22), color=(0.66, 0.82, 1.0), watts=3000, size=18.0), world=(0.030, 0.038, 0.050)),
    'scroll': dict(key=dict(at=(-15.0, 18, -16.0), to=(0.4, 0, 0.2), color=(0.50, 0.66, 1.0), watts=34000), cold=dict(at=(24, 13, 15), to=(3, 0, -1), color=(1.0, 0.56, 0.22), watts=7000, size=6.0),
                   fill=dict(at=(4, 26, 22), color=(0.62, 0.62, 1.0), watts=2400, size=18.0), world=(0.022, 0.028, 0.052)),
    'case': dict(key=dict(at=(-14.0, 22, -13.0), to=(0.2, 0, -0.2), color=(0.66, 0.80, 1.0), watts=25000), cold=dict(at=(25, 19, -20), to=(3, 0, -1), color=(0.10, 1.0, 0.56), watts=8500, size=12.0),
                 fill=dict(at=(4, 26, 22), color=(0.42, 0.60, 1.0), watts=2000, size=18.0), world=(0.012, 0.020, 0.040)),
}

# --- What they share ----------------------------------------------------------------------------
def snow(name='snow', tint=(0.80, 0.88, 0.96)):
    m = Nodes(name); a, b = m.noise(1.1, 6, 0.6), m.noise(26, 4, 0.8); m.set(Base_Color=m.mix(m.ramp(a, 0.3, 0.7), tint, tuple(c * 0.86 for c in tint)), Roughness=0.62, Subsurface_Weight=0.25, Subsurface_Radius=(0.3, 0.5, 0.8), Subsurface_Scale=0.35,
        Normal=m.bump(b, 0.35, 0.03, m.bump(a, 0.4, 0.12))); return m.mat
def varnish(name='varnish', light=(0.60, 0.235, 0.042), dark=(0.23, 0.052, 0.012), flame=True):
    """Maple, flamed across the grain, under a hundred years of amber."""
    m = Nodes(name); f = m.noise(1.0, 3, 0.5, 1.4, m.map((2.6, 0.35, 0.8))); g = m.noise(1, 7, 0.65, 0.5, m.map((0.5, 9, 9))); big = m.noise(0.35, 4, 0.6); c = m.mix(m.ramp(f, 0.34, 0.66, 0, 1 if flame else 0.2), light, dark)
    c = m.mix(m.ramp(g, 0.42, 0.7, 0, 0.35), c, tuple(v * 0.45 for v in dark)); c = m.mix(m.ramp(big, 0.35, 0.7, 0, 0.4), c, dark); c = m.mix(m.ramp(m.edge(), 0.51, 0.57, 0, 0.55), c, (0.78, 0.44, 0.15)); m.set(Base_Color=c, Roughness=0.34, Coat_Weight=0.55, Coat_Roughness=0.16, Normal=m.bump(g, 0.15, 0.01)); return m.mat
EBONY = lambda: plain('ebony', (0.017, 0.013, 0.012), 0.34)
IRON = lambda: metal('castiron', (0.055, 0.055, 0.060), 0.5, 0.6)
BRASSY = lambda: metal('oldbrass', (0.82, 0.55, 0.21), 0.30, 0.05)

def woven(name, base, bars, size=6.0):
    """Wool in a check: `bars` are (where, how wide, colour), across and along, and darker where two of them cross."""
    m = Nodes(name); s = m.add('ShaderNodeSeparateXYZ'); m.put(s.inputs[0], m.map((1 / size, 1 / size, 1))); c = base
    for i in (0, 1):
        w = m.math('FLOORED_MODULO', s.outputs[i], 1.0); twill = m.ramp(m.math('PINGPONG', m.math('ADD', m.math('MULTIPLY', s.outputs[0], 34.0), m.math('MULTIPLY', s.outputs[1], 34.0 if i else -34.0)), 0.5), 0.2, 0.3, 0.55, 0.95)
        for at, wide, col in bars: c = m.mix(m.math('MULTIPLY', m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', w, at)), wide * 0.92, wide, 1, 0), twill), c, col)
    fuzz = m.noise(9, 6, 0.8); m.set(Base_Color=m.mix(m.ramp(fuzz, 0.35, 0.75, 0, 0.35), c, tuple(v * 0.45 for v in base)), Roughness=0.95, Sheen_Weight=0.35, Normal=m.bump(fuzz, 0.7, 0.08)); return m.mat
def knit(name, col, col2=None):
    """Stocking stitch: rows of little vees."""
    m = Nodes(name); s = m.add('ShaderNodeSeparateXYZ'); m.put(s.inputs[0], m.obj); u = m.math('MULTIPLY', s.outputs[0], 3.4); v = m.math('MULTIPLY', s.outputs[1], 3.0); p = m.math('PINGPONG', u, 0.5); q = m.math('PINGPONG', m.math('ADD', v, m.math('MULTIPLY', p, 1.3)), 0.5); h = m.math('MULTIPLY', m.math('SQRT', p), m.math('SQRT', q))
    m.set(Base_Color=m.mix(m.ramp(h, 0.1, 0.42), tuple(c * 0.25 for c in col), col), Roughness=0.95, Sheen_Weight=0.4, Normal=m.bump(h, 0.9, 0.12)); return m.mat

def spruce_twig(at, turn, long, seed=0, white=0.0, parent=None, lift=0.25):
    """A twig of fir: a stem and all its needles, and snow along the top of it if it has been out."""
    rnd = random.Random(seed); e = empty('twig', at, parent); e.rotation_euler[2] = turn; ND = Nodes('needle'); g = ND.add('ShaderNodeNewGeometry').outputs['Random Per Island']; ND.set(Base_Color=ND.mix(g, (0.018, 0.085, 0.052), (0.055, 0.19, 0.105)), Roughness=0.5); V, F = [], []
    ribs = [((0, 0), 0.0, long)] + [((long * t, 0), s * 0.75, long * (0.62 - 0.5 * t)) for t, s in ((0.18, 1), (0.28, -1), (0.42, 1), (0.52, -1), (0.66, 1), (0.74, -1))]; BA = plain('bark', (0.10, 0.055, 0.032), 0.8); SN = snow('twigsnow')
    for (x0, y0), a, L in ribs:
        if L < 0.3: continue
        c, s = math.cos(a), math.sin(a); P = [Vector((x0 + c * L * t, y0 + s * L * t, lift + 0.12 * L * t - 0.10 * L * t * t)) for t in [i / 8 for i in range(9)]]; tube('stem', P, [0.10 * (1 - 0.7 * i / 8) for i in range(9)], 6, BA, e)
        n = int(L * (46 if fine() else 8))
        for i in range(n):
            t = 0.04 + 0.96 * i / n; k = min(7, int(t * 8)); p = P[k].lerp(P[k + 1], t * 8 - k); w = (-1) ** i * rnd.uniform(0.7, 1.15) + rnd.uniform(-0.1, 0.1); b = a + w; r = rnd.uniform(0.42, 0.62) * (1.1 - 0.5 * t); d = Vector((math.cos(b), math.sin(b), rnd.uniform(-0.15, 0.55))) * r; o = Vector((-d.y, d.x, 0)).normalized() * 0.028; q = len(V)
            V += [tuple(p - o), tuple(p + o), tuple(p + d * 0.7 + o), tuple(p + d), tuple(p + d * 0.7 - o)]; F += [(q, q + 1, q + 2, q + 3, q + 4)]
        if white and fine():
            t = 0.06
            while t < 0.92: # it lies in lengths, and falls off in between
                u = min(0.97, t + rnd.uniform(0.20, 0.42) * white); Q = [t + (u - t) * i / 9 for i in range(10)]; w = rnd.uniform(0.15, 0.24); q = []
                for v in Q: k = min(7, int(v * 8)); q.append(P[k].lerp(P[k + 1], v * 8 - k) + Vector((rnd.uniform(-0.04, 0.04), rnd.uniform(-0.04, 0.04), 0.13)))
                tube('lying', q, [0.03 + w * math.sin(math.pi * (0.06 + 0.88 * i / 9)) ** 0.6 * rnd.uniform(0.85, 1.15) for i in range(10)], 10, SN, e); t = u + rnd.uniform(0.03, 0.12)
    raw('needles', V, F, ND.mat, e); return e
def cone(at, r, turn=0.0, tilt=1.2):
    """A pine cone: scales in a spiral."""
    e = empty('cone', at); e.rotation_euler = (tilt, 0, turn); SC = Nodes('scale'); g = SC.height(); SC.set(Base_Color=SC.mix(SC.noise(4, 4, 0.6), (0.11, 0.050, 0.024), (0.30, 0.155, 0.075)), Roughness=0.7); n = 70 if fine() else 24
    ball('core', r * 0.55, (0, 0, r * 0.9), (1, 1, 1.7), SC.mat, e, 2)
    for i in range(n):
        t = i / n; a = i * 2.39996; w = r * (0.35 + 0.75 * math.sin(math.pi * min(1, 0.22 + 0.76 * t))); o = ball('sc', r * 0.30, (math.cos(a) * w * 0.8, math.sin(a) * w * 0.8, r * 2.1 * t), (1.15, 0.85, 0.32), SC.mat, e, 2); o.rotation_euler = (0, -0.5 + 0.9 * t, a)
    return e
def berries(at, seed=1, n=5):
    rnd = random.Random(seed); BE = plain('berry', (0.52, 0.016, 0.020), 0.22, Coat_Weight=0.6)
    for i in range(n): a = rnd.uniform(0, math.tau); d = rnd.uniform(0.1, 0.55); ball('berry', rnd.uniform(0.20, 0.27), (at[0] + math.cos(a) * d, at[1] + math.sin(a) * d, at[2] + 0.18 + 0.16 * (i % 2)), (1, 1, 1), BE, None, 3)
def f_hole(P, thin=0.07, fat=0.24, eye=0.30):
    P = catmull([(x, y, 0) for x, y in P], 8); N = len(P) - 1; W = [thin + (fat - thin) * math.sin(math.pi * i / N) ** 1.6 for i in range(N + 1)]
    return unary_union([LineString([P[i][:2], P[i + 1][:2]]).buffer(W[i]) for i in range(N)] + [Point(P[0][0], P[0][1]).buffer(eye), Point(P[-1][0], P[-1][1]).buffer(eye * 1.2)])

# --- Bouts: the top of it, by the stove ---------------------------------------------------------
def top():
    """Spruce under amber: narrow grain that runs its whole length, dark round the edge, and paler where a hand has been."""
    m = Nodes('top'); s = m.add('ShaderNodeSeparateXYZ'); m.put(s.inputs[0], m.obj); x, y = s.outputs[0], s.outputs[1]; e = m.math('SQRT', m.math('ADD', m.math('POWER', m.math('DIVIDE', x, 13.4), 2.0), m.math('POWER', m.math('DIVIDE', y, 7.2), 2.0))); big = m.noise(0.22, 5, 0.6, 0.6); e = m.math('ADD', e, m.math('MULTIPLY', m.math('SUBTRACT', big, 0.5), 0.5))
    grain = m.noise(1, 3, 0.5, 0.3, m.map((0.06, 5.2, 1))); fineg = m.noise(1, 7, 0.7, 0.4, m.map((0.35, 13, 1))); b = m.mix(m.ramp(e, 0.18, 0.80), (0.66, 0.300, 0.066), (0.46, 0.135, 0.026)); b = m.mix(m.ramp(e, 0.80, 1.16), b, (0.185, 0.036, 0.012))
    b = m.mix(m.ramp(grain, 0.46, 0.66, 0, 0.55), b, (0.20, 0.058, 0.014)); b = m.mix(m.ramp(fineg, 0.5, 0.75, 0, 0.35), b, (0.11, 0.030, 0.010)); worn = m.ramp(m.noise(0.5, 6, 0.65, 0.9), 0.62, 0.76, 0, 0.45); b = m.mix(worn, b, (0.74, 0.44, 0.17))
    m.set(Base_Color=b, Roughness=0.66, Coat_Weight=0.05, Coat_Roughness=0.5, Specular_IOR_Level=0.32, Normal=m.bump(fineg, 0.12, 0.01)); return m.mat

def stove(at):
    IR = IRON(); e = empty('stove', at); block('plinth', (13.4, 6, 0.7), (0, 3.0, 0.35), 0.12, IR, e); block('body', (11.8, 5, 9), (0, 3.4, 5.1), 0.25, IR, e); BR = BRASSY()
    # The door is a grate, with the fire behind it.
    FI = Nodes('fire'); n = FI.noise(0.9, 5, 0.65, 1.0); FI.set(Base_Color=(0.02, 0.01, 0.01), Roughness=1.0, Emission_Color=FI.mix(FI.ramp(n, 0.35, 0.65), (1.0, 0.13, 0.015), (1.0, 0.50, 0.10)), Emission_Strength=FI.ramp(n, 0.25, 0.7, 1.2, 9.0)); block('glow', (6.4, 0.05, 4.4), (0, 0.80, 3.2), 0, FI.mat, e)
    block('sill', (8.2, 0.7, 0.5), (0, 0.70, 0.92), 0.10, IR, e); block('head', (8.2, 0.7, 0.7), (0, 0.70, 5.5), 0.12, IR, e)
    for x in (-3.75, 3.75): block('jamb', (0.9, 0.7, 4.8), (x, 0.70, 3.2), 0.12, IR, e)
    for i in range(6): block('bar', (0.26, 0.34, 4.6), (-2.6 + i * 1.04, 0.60, 3.2), 0.08, IR, e)
    for x in (-5.0, 5.0): ball('rosette', 0.42, (x, 0.80, 3.2), (1, 0.6, 1), BR, e, 3)
    ball('knob', 0.36, (3.75, 0.05, 3.2), (1, 1.1, 1), BR, e, 3)
    for x in (-5.4, 5.4): tube('foot', [(x, 1.4, 0.5), (x * 1.06, 0.2, 0.35), (x * 1.09, -0.6, -0.2), (x * 1.12, -1.0, -0.55)], [0.5, 0.42, 0.34, 0.40], 12, IR, e)
    L = bpy.data.lights.new('firelight', 'AREA'); L.color = (1.0, 0.36, 0.08); L.energy = 1500; L.size = 5; o = link(bpy.data.objects.new('firelight', L), e); o.location = (0, 0.2, 3.4); o.rotation_euler = (-1.15, 0, 0)
def birch(at, r, long, turn, seed):
    e = empty('log', at); e.rotation_euler = (math.pi / 2, 0, turn); m = Nodes('bark%d' % (seed % 4)); a = m.noise(1, 4, 0.6, 0.6, m.map((0.7, 0.7, 5), (0, 0, 0), (seed, 0, 0))); m.set(Base_Color=m.mix(m.ramp(a, 0.56, 0.64), (0.62, 0.59, 0.54), (0.045, 0.036, 0.032)), Roughness=0.8, Normal=m.bump(a, 0.5, 0.06))
    en = Nodes('cut%d' % (seed % 4)); v = en.add('ShaderNodeVectorMath', operation='LENGTH'); en.put(v.inputs[0], en.map((1, 1, 0))); ring = en.math('PINGPONG', en.math('ADD', en.math('MULTIPLY', v.outputs['Value'], 5.0), en.noise(1.5, 3)), 0.5); en.set(Base_Color=en.mix(en.ramp(ring, 0.05, 0.4), (0.36, 0.19, 0.085), (0.70, 0.50, 0.28)), Roughness=0.85)
    lathe('bark', [(r * 0.96, 0.03), (r, 0.0), (r * 1.01, -long * 0.5), (r, -long)], 40, m.mat, e, 0.06, seed); lathe('cut', [(0, 0.03), (r * 0.97, 0.03)], 40, en.mat, e); return e
def mug(at, r, mat, inside, turn=0.0):
    e = empty('mug', at); e.rotation_euler[2] = turn; lathe('mug', [(0, 0), (r * 0.9, 0), (r, 0.14), (r, r * 1.75), (r * 0.955, r * 1.80), (r * 0.90, r * 1.74), (r * 0.90, 0.3)], 80, mat, e); lathe('drink', [(0, r * 1.52), (r * 0.92, r * 1.52)], 60, inside, e)
    tube('ear', catmull([(r * 0.98, 0, r * 1.45), (r * 1.55, 0, r * 1.42), (r * 1.66, 0, r * 0.85), (r * 1.40, 0, r * 0.40), (r * 0.98, 0, r * 0.35)], 8), r * 0.12, 14, mat, e); return e
def gingerbread(at, r, turn):
    """There were two of them, and somebody was peckish."""
    GI = Nodes('ginger'); a = GI.noise(5, 6, 0.7); GI.set(Base_Color=GI.mix(a, (0.30, 0.115, 0.032), (0.46, 0.20, 0.062)), Roughness=0.85, Normal=GI.bump(a, 0.6, 0.05)); IC = plain('icing', (0.88, 0.87, 0.84), 0.45); RB = plain('button', (0.52, 0.016, 0.020), 0.25, Coat_Weight=0.6)
    leg = lambda s, L: LineString([(0, -0.5), (s * 0.62, -L)]).buffer(0.36); body = unary_union([Point(0, 0.95).buffer(0.66), box(-0.42, -0.6, 0.42, 0.5).buffer(0.2), LineString([(-1.25, 0.42), (0, 0.12), (1.25, 0.55)]).buffer(0.31), leg(-1, 1.65), leg(1, 1.65)]).buffer(-0.08).buffer(0.08)
    for k in (0, 1, 2): body = body.difference(Point(0.52 + 0.30 * k, -1.42 + 0.17 * k).buffer(0.27)) # teeth marks: one foot is gone
    body = affinity.scale(body, r, r, origin=(0, 0)); e = empty('ginger', at); e.rotation_euler = (0.05, 0.04, turn); o = B.slab('man', body, 0, 0.30, GI.mat, 0.10, 3); o.parent = e; q = body.buffer(-0.17 * r); q = q if q.geom_type == 'Polygon' else max(q.geoms, key=lambda g: g.area); P = [(x, y, 0.31) for x, y in q.exterior.coords]
    tube('piping', P, 0.050 * r, 8, IC, e, False)
    for s in (-1, 1): ball('eye', 0.12 * r, (s * 0.24 * r, 1.08 * r, 0.33), (1, 1.25, 0.6), IC, e, 2); ball('pupil', 0.055 * r, (s * 0.24 * r + 0.03, 1.02 * r, 0.40), (1, 1, 0.6), EBONY(), e, 2)
    tube('oh', [(math.cos(t) * 0.12 * r, 0.70 * r + math.sin(t) * 0.10 * r, 0.31) for t in [math.tau * i / 14 for i in range(15)]], 0.035 * r, 6, IC, e, False)
    for y in (0.12, -0.32): ball('button', 0.11 * r, (0, y * r, 0.32), (1, 1, 0.6), RB, e, 3)

def bouts():
    rnd = random.Random(211); MA = varnish('edge', (0.64, 0.27, 0.055), (0.32, 0.085, 0.018)); EB = EBONY(); near = B.OUT.buffer(0.9)
    B.slab('floor', B.OUT.buffer(0.6, quad_segs=12), -0.4, 0.0, top(), 0.002, 1)
    # Its edge rolls up and over, and a line of black, white and black is let in all the way round, corners and all.
    B.sweep('edge', [(0.0, -0.05), (0.02, 0.08), (0.10, 0.24), (0.26, 0.38), (0.44, 0.43), (0.62, 0.38), (0.72, 0.22), (0.72, 0.04), (0.60, -0.08), (0.50, -0.12)], MA, 0.08, 0.008, 2); B.sweep('ribs', [(0.52, -0.05), (0.48, -1.0), (0.52, -2.2)], varnish('ribs', (0.44, 0.13, 0.025), (0.14, 0.028, 0.008)), 0.12, 0.0)
    ring = lambda a, b: B.OUT.buffer(-a, quad_segs=4, join_style=2).difference(B.OUT.buffer(-b, quad_segs=4, join_style=2))
    for a, b, m in ((0.30, 0.37, EB), (0.37, 0.45, plain('poplar', (0.66, 0.50, 0.29), 0.5)), (0.45, 0.52, EB)): B.slab('inlay', ring(a, b), -0.02, 0.004, m, 0.0, 1)
    DK = plain('dark', (0.006, 0.004, 0.003), 0.95); CR = plain('raw', (0.50, 0.27, 0.10), 0.7)
    for s in (-1, 1):
        g = f_hole([(-1.75, s * 1.62), (-2.45, s * 1.80), (-2.55, s * 2.40), (-1.75, s * 2.66), (0.2, s * 2.40), (2.2, s * 2.42), (3.9, s * 2.78), (5.0, s * 3.30), (5.05, s * 3.98), (4.30, s * 4.12)]); B.slab('inlay', g.buffer(0.05), -0.02, 0.003, CR, 0.0, 1); B.slab('inlay', g, -0.02, 0.005, DK, 0.0, 1)
        for x in (0.75, 1.35): B.slab('inlay', Polygon([(x - 0.07, s * 2.02), (x + 0.07, s * 2.02), (x, s * 2.22)]), -0.02, 0.005, DK, 0.0, 1)
    # Off at the left goes the neck, with its strings let go; at the right the button, and the rest for a chin.
    B.slab('heel', Polygon([(-12.6, -2.1), (-30, -1.7), (-30, 1.7), (-12.6, 2.1)]), -1.4, 0.55, varnish('neck', (0.58, 0.25, 0.07), (0.34, 0.11, 0.03)), 0.2, 3); B.slab('board', Polygon([(-13.05, -1.75), (-30, -1.3), (-30, 1.3), (-13.05, 1.75)]), 0.5, 0.98, EB, 0.16, 3)
    ST = metal('steel', (0.66, 0.66, 0.68), 0.22, 0.2); WR = metal('wound', (0.72, 0.60, 0.42), 0.3, 0.5)
    for k in range(4):
        y = -0.90 + 0.60 * k; end = -14.3 - 0.45 * ((k * 3) % 4); q = 0.42 * (-1) ** k; loop = [(end + 0.42 * math.sin(t), y * 0.97 + q * (1 - math.cos(t)), 1.12 + 0.05 * t) for t in [math.tau * 1.15 * i / 26 for i in range(27)]]
        tube('string', [(-30, y * 0.8, 1.10)] + loop, 0.034 + 0.014 * k, 8, WR if k > 1 else ST)
    lathe('button', [(0, 1.0), (0.42, 0.95), (0.55, 0.6), (0.34, 0.25), (0.40, 0)], 40, EB).rotation_euler = (0, math.pi / 2, 0); bpy.context.scene.collection.objects[-1].location = (13.5, 0, -0.7)
    RO = Nodes('rosin'); RO.set(Base_Color=(0.52, 0.135, 0.018), Roughness=0.14, Subsurface_Weight=0.5, Subsurface_Radius=(1.0, 0.35, 0.08), Subsurface_Scale=0.8); C = Polygon([(14.4, -3.4), (17.4, -3.2), (17.2, -0.4), (14.6, -0.7)]); B.slab('cloth', C.buffer(0.1), -1.62, -1.50, plain('felt', (0.030, 0.085, 0.062), 0.95), 0.04, 2); lathe('rosin', [(0, 0), (1.05, 0), (1.1, 0.1), (1.1, 0.62), (1.0, 0.75), (0.5, 0.70), (0, 0.66)], 60, RO.mat).location = (15.75, -1.9, -1.50)
    # A red blanket, checked, with a fringe; the boards of the cabin; the stove.
    WO = woven('blanket', (0.36, 0.021, 0.023), [(0.25, 0.085, (0.030, 0.085, 0.062)), (0.25, 0.012, (0.72, 0.62, 0.44)), (0.75, 0.05, (0.055, 0.050, 0.095)), (0.68, 0.012, (0.72, 0.62, 0.44)), (0.82, 0.012, (0.72, 0.62, 0.44))], 7.5)
    lie = lambda x, y: 0.30 * noise.noise(Vector((x * 0.16, y * 0.30, 3))) + 0.16 * noise.noise(Vector((x * 0.5, y * 0.5, 9))) + (0.55 * math.exp(-((y - 7.9 - 0.5 * math.sin(x * 0.4)) / 0.7) ** 2) if x > -20 else 0)
    o = sheet('blanket', (60, 34), (0, -8.1, -1.75), WO, 300, lie, lambda x, y: not B.OUT.buffer(-0.6).contains(Point(x, y))); FR = [plain('fringe%d' % i, c, 0.95) for i, c in enumerate(((0.36, 0.021, 0.023), (0.60, 0.50, 0.34), (0.030, 0.085, 0.062)))]
    if fine():
        for i in range(150): x = -29.6 + i * 0.4 + rnd.uniform(-0.05, 0.05); a = rnd.uniform(-0.4, 0.4); z = -1.75 + lie(x, 8.9); tube('fringe', [(x, 8.8, z + 0.05), (x + a * 0.4, 9.3, z + 0.10), (x + a, 9.9 + rnd.uniform(-0.15, 0.15), -1.98)], [0.10, 0.11, 0.05], 6, FR[0 if (i // 4) % 3 else 1])
        tufts('wool', box(-22, -13, 22, 8.6).difference(near), 42000, 0.20, plain('fluff', (0.42, 0.06, 0.055), 1.0), 4, 0.02, 0.7, -1.72)
    block('floorboards', (80, 40, 0.4), (0, 24, -2.25), 0, wood('cabin', (0.075, 0.040, 0.024), (0.22, 0.125, 0.070), 0.35, 0.6, 0, 3.1)); block('hearth', (17, 9, 0.5), (-10.5, 15.4, -1.9), 0.15, Nodes('slate').set(Base_Color=(0.085, 0.098, 0.115), Roughness=0.7).mat); stove((-10.5, 12.6, -1.65))
    for i, (x, z) in enumerate(((3.6, 0), (6.1, 0), (8.5, 0), (4.9, 1), (7.3, 1), (11.0, 0), (9.8, 1), (6.2, 2))): birch((x + rnd.uniform(-0.1, 0.1), 11.4 + rnd.uniform(-0.3, 0.3), -0.95 + z * 2.05), 1.15 + rnd.uniform(-0.12, 0.08), 7, rnd.uniform(-0.05, 0.05), 5 + i)
    # What somebody has had for breakfast, and what they were knitting instead of clearing the path.
    EN = enamel('enamel', (0.055, 0.17, 0.29), 0.55, 0.8, (0.62, 0.72, 0.80)); CO = plain('cocoa', (0.115, 0.045, 0.020), 0.3); mug((15.9, 6.7, -1.65), 1.75, EN, CO, -0.6); MW = plain('marshmallow', (0.88, 0.80, 0.76), 0.7, Subsurface_Weight=0.3, Subsurface_Scale=0.2)
    for x, y, a in ((-0.5, 0.3, 0.2), (0.6, 0.55, 0.9), (0.2, -0.6, 0.5)): o = block('marshmallow', (0.85, 0.85, 0.7), (15.9 + x, 6.7 + y, 1.10), 0.24, MW); o.rotation_euler = (0.2 * a, 0.25, a)
    gingerbread((0.7, -7.45, -1.42), 1.12, math.pi / 2 - 0.16); WL = plain('yarn', (0.50, 0.030, 0.034), 0.95, Sheen_Weight=0.4)
    C = Vector((13.7, -8.0, -0.35)); 
    for i in range(46 if fine() else 8):
        a = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized(); b = a.orthogonal().normalized(); c = a.cross(b); h = rnd.uniform(-0.25, 0.25); R = 1.62; r = R * math.sqrt(1 - h * h); tube('yarn', [C + a * h * R + (b * math.cos(t) + c * math.sin(t)) * r for t in [math.tau * k / 24 for k in range(25)]], 0.10, 6, WL, None, False)
    ball('heart', 1.5, C, (1, 1, 1), WL, None, 3); NE = wood('needles', (0.42, 0.26, 0.12), (0.66, 0.46, 0.25), 1.5, 0.4, 0)
    for a, d in ((0.5, 0.25), (1.1, -0.25)): u = Vector((math.cos(a), math.sin(a), 0.35)).normalized(); tube('needle', [C - u * 2.6 + Vector((0, d, 0.4)), C + u * 3.0 + Vector((0, d, 0.4))], [0.05, 0.13], 10, NE); ball('end', 0.26, C + u * 3.05 + Vector((0, d, 0.4)), (1, 1, 1), plain('endred', (0.52, 0.016, 0.020), 0.3), None, 3)
    tube('tail', catmull([(12.4, -8.5, -1.5), (10.6, -8.9, -1.6), (8.8, -8.3, -1.6), (7.0, -8.9, -1.6), (5.2, -8.5, -1.6)], 14), 0.10, 7, WL)
    spruce_twig((-18.6, 6.7, -1.6), -0.10, 4.6, 3); spruce_twig((-17.6, 7.5, -1.6), 0.10, 3.6, 4); cone((-15.6, 5.5, -1.30), 0.78, 0.7, 1.35); berries((-14.9, 6.9, -1.5), 3, 6); spruce_twig((-14.6, -8.2, -1.6), 0.25, 3.6, 5); cone((-12.4, -8.7, -1.35), 0.62, 2.4, 1.4)

# --- Scroll: its head, on the window sill -------------------------------------------------------
def black_ice():
    """Dark, with the painted wood showing through it, white where it has cracked, and small air shut in."""
    m = Nodes('ice'); big = m.noise(0.16, 5, 0.6, 0.8); mid = m.noise(0.7, 6, 0.65, 0.5); w = m.map((1, 1, 1)); v = m.add('ShaderNodeVectorMath', operation='ADD'); m.put(v.inputs[0], w); n = m.add('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 0.6; m.put(v.inputs[1], n.outputs['Color'])
    crack = m.cells(0.13, v.outputs[0], 'DISTANCE_TO_EDGE'); crack2 = m.cells(0.42, v.outputs[0], 'DISTANCE_TO_EDGE'); bub = m.cells(2.0, None, 'F1'); gate = m.ramp(m.noise(0.24, 4), 0.50, 0.62); gate2 = m.ramp(m.noise(0.33, 3, 0.5, 0, m.map((1, 1, 1), (0, 0, 0), (9, 4, 0))), 0.46, 0.58)
    b = m.mix(m.ramp(big, 0.32, 0.68), (0.020, 0.058, 0.105), (0.050, 0.120, 0.190)); b = m.mix(m.ramp(mid, 0.52, 0.80, 0, 0.40), b, (0.22, 0.37, 0.50)); fade = m.math('MULTIPLY', m.math('SUBTRACT', 1.0, gate2), 0.012); fade2 = m.math('MULTIPLY', m.math('SUBTRACT', 1.0, gate), 0.02); b = m.mix(m.ramp(m.math('ADD', crack, fade), 0.001, 0.009, 0.70, 0), b, (0.66, 0.82, 0.93)); b = m.mix(m.math('MULTIPLY', m.ramp(crack, 0.0, 0.11, 0.24, 0), gate2), b, (0.42, 0.62, 0.78)); b = m.mix(m.ramp(m.math('ADD', crack2, fade2), 0.002, 0.012, 0.45, 0), b, (0.55, 0.72, 0.86))
    b = m.mix(m.math('MULTIPLY', m.ramp(bub, 0.09, 0.12, 0.45, 0), m.ramp(big, 0.48, 0.58)), b, (0.56, 0.74, 0.88)); m.set(Base_Color=b, Roughness=m.ramp(mid, 0.4, 0.8, 0.50, 0.72), Specular_IOR_Level=0.35, Normal=m.bump(mid, 0.10, 0.05)); return m.mat

def bank(name, line, wide, tall, mat, seed=0, step=0.16):
    """Snow lying along a line: steep on the inside, where the ice has been swept, and drifting away outside."""
    P = LineString(line); n = int(P.length / (step if fine() else step * 6)); V, F = [], []; prof = [(0.0, -0.05), (0.015, 0.28), (0.04, 0.55), (0.09, 0.80), (0.17, 0.95), (0.27, 1.0), (0.38, 0.95), (0.50, 0.80), (0.62, 0.58), (0.74, 0.36), (0.87, 0.16), (1.0, -0.05)]
    if not fine(): prof = prof[::3] + prof[-1:]
    for i in range(n + 1):
        d = P.length * i / n; p = P.interpolate(d); a, b = P.interpolate(max(0, d - 0.5)), P.interpolate(min(P.length, d + 0.5)); t = Vector((b.x - a.x, b.y - a.y, 0)).normalized(); o = Vector((-t.y, t.x, 0)); q = Vector((p.x, p.y, 0)); k = 1 + 0.65 * noise.noise(Vector((p.x * 0.28, p.y * 0.28, seed))); g = 1 + 0.75 * noise.noise(Vector((p.x * 0.21, p.y * 0.21, seed + 7)))
        for u, h in prof: c = q + o * (u * wide * g); r = 0.16 * noise.noise(Vector((c.x * 0.9, c.y * 0.9, seed))) + 0.07 * noise.noise(Vector((c.x * 2.6, c.y * 2.6, seed))) + 0.03 * noise.noise(Vector((c.x * 7, c.y * 7, seed))); V.append((c.x, c.y, h * tall * k + (r * tall * 1.6 if 0.1 < u < 0.95 else 0)))
    m = len(prof)
    for i in range(n):
        for j in range(m - 1): a = i * m + j; F.append((a, a + m, a + m + 1, a + 1))
    return raw(name, V, F, mat)

def icicle(at, r, long, mat): return lathe('icicle', [(r, 0), (r * 0.86, -long * 0.18), (r * 0.70, -long * 0.34), (r * 0.42, -long * 0.66), (r * 0.16, -long * 0.9), (0, -long)], 18, mat, None, 0.05, int(at[0] * 7))
def ice(name='clear'): m = Nodes(name); m.set(Base_Color=(0.62, 0.80, 0.94), Roughness=0.10, Transmission_Weight=0.75, IOR=1.31, Coat_Weight=0.4, Subsurface_Weight=0.1); return m.mat

def carved(hook):
    q = list(hook.exterior.coords)[:-1]
    for _ in range(3): q = [(a[0] * u + b[0] * (1 - u), a[1] * u + b[1] * (1 - u)) for a, b in zip(q, q[1:] + q[:1]) for u in (0.75, 0.25)]
    hook = Polygon(q); MA = varnish('head', (0.66, 0.255, 0.046), (0.27, 0.062, 0.014)); cx, cy = -0.7, 0.9; floor, B.OUT = B.OUT, hook
    B.sweep('head', [(0.03, -0.3), (0.03, 0.62), (0.0, 0.86), (-0.07, 1.03), (-0.18, 1.14), (-0.30, 1.18), (-0.36, 1.20), (-0.42, 1.30), (-0.52, 1.36), (-0.66, 1.38)], MA, 0.10); B.OUT = floor; B.slab('top', hook.buffer(-0.60), 1.0, 1.375, MA, 0.0, 1)
    # Two and a half turns, each standing prouder than the one outside it, round an eye.
    turns, R = 2.35, 1.95; n = 130 if fine() else 40; P, W = [], []
    for i in range(n + 1): t = i / n; a = -1.1 - math.tau * turns * t; r = R * (1 - t) ** 0.82 + 0.30; P.append((cx + math.cos(a) * r, cy + math.sin(a) * r, 1.10 + 1.15 * t)); W.append(0.36 * (1 - 0.45 * t))
    lathe('boss', [(2.05, 1.0), (1.9, 1.3), (1.4, 1.62), (0.9, 1.95), (0.35, 2.35), (0, 2.4)], 60, varnish('deep', (0.36, 0.105, 0.022), (0.13, 0.026, 0.008))).location = (cx, cy, 0); tube('curl', P, W, 14, MA); ball('eye', 0.46, (cx, cy, 2.42), (1, 1, 0.7), MA, None, 4)
    lead = catmull([(P[0][0], P[0][1], P[0][2]), (1.4, -0.75, 1.30), (3.6, -1.15, 1.32), (5.6, -0.95, 1.32), (7.0, 0.35, 1.32), (7.55, 2.4, 1.30), (7.75, 5.0, 1.30), (7.8, 8.4, 1.55)], 10); tube('spine', lead, 0.24, 10, MA)
    # Box and pegs. A turn or two of gut on each.
    B.slab('box', Polygon([(6.35, 2.2), (7.35, 2.2), (7.75, 8.6), (6.35, 8.6)]), 1.30, 1.48, EBONY(), 0.05, 2); EB = EBONY(); GU = plain('gut', (0.74, 0.60, 0.38), 0.4); BO = plain('bone', (0.80, 0.74, 0.62), 0.35)
    for k, (x, y, turn) in enumerate(((6.95, 3.0, 0.25), (7.0, 5.5, -0.3))):
        e = empty('peg', (x, y, 0)); e.rotation_euler = (0.05 * (-1) ** k, 0.06, turn); lathe('shaft', [(0.30, 1.2), (0.27, 2.3), (0.40, 2.36), (0.42, 2.48), (0.24, 2.6), (0, 2.6)], 30, EB, e); o = ball('head', 0.80, (0, 0, 3.05), (1.0, 0.34, 0.72), EB, e, 4); ball('dot', 0.13, (0, 0, 3.64), (1, 1, 0.7), BO, e, 3)
        for j in range(3): tube('gut', [(math.cos(a) * 0.35, math.sin(a) * 0.35, 1.62 + 0.13 * j) for a in [math.tau * q / 20 for q in range(21)]], 0.06, 6, GU, e, False)
    # Out of the back it goes on up, and leans in the corner of the window.
    B.slab('neckbed', Polygon([(6.0, 7.0), (8.9, 7.0), (9.0, 9.0), (6.1, 9.0)]), 0.0, 1.42, MA, 0.2, 3); tube('neck', [(7.5, 8.4, 0.9), (7.7, 9.6, 2.3), (8.2, 11.6, 6.4)], [1.25, 1.2, 1.2], 24, MA)

def window(y):
    """Frost has got as far as the middle of every pane. Outside it is blue, there is a light on in the next cabin a long way off, and somebody is looking in."""
    WH = Nodes('paintwork'); a = WH.noise(1.5, 7, 0.7); chip = WH.ramp(a, 0.60, 0.63); WH.set(Base_Color=WH.mix(chip, (0.36, 0.47, 0.55), (0.16, 0.10, 0.06)), Roughness=0.5, Normal=WH.bump(chip, 0.4, 0.04)); block('foot', (60, 1.2, 1.5), (0, y - 0.2, 0.55), 0.18, WH.mat); block('bead', (60, 0.5, 0.35), (0, y - 0.75, 1.35), 0.12, WH.mat)
    for x in (-19.5, -9.6, 0.3, 10.2, 20.1): block('bar', (0.75, 0.9, 9), (x, y, 5.2), 0.14, WH.mat); block('bead', (1.15, 0.4, 9), (x, y - 0.4, 5.2), 0.12, WH.mat)
    G = Nodes('frost'); s = G.add('ShaderNodeSeparateXYZ'); G.put(s.inputs[0], G.obj); u = G.math('PINGPONG', G.math('DIVIDE', G.math('ADD', s.outputs[0], 9.6), 9.9), 0.5); low = G.math('SUBTRACT', 1.0, G.math('DIVIDE', s.outputs[2], 5.0)) # 0 at a bar, 1/2 halfway between
    fern = G.noise(1, 9, 0.72, 2.2, G.map((2.2, 1, 1.3))); near = G.math('ADD', G.math('MULTIPLY', G.math('SUBTRACT', 0.5, u), 1.25), G.math('MULTIPLY', low, 0.42)); f = G.ramp(G.math('ADD', near, G.math('MULTIPLY', fern, 0.9)), 0.92, 1.22)
    t = G.add('ShaderNodeBsdfTransparent'); d = G.add('ShaderNodeBsdfPrincipled'); d.inputs['Base Color'].default_value = (0.62, 0.78, 0.92, 1); d.inputs['Roughness'].default_value = 0.6; d.inputs['Emission Color'].default_value = (0.30, 0.50, 0.85, 1); d.inputs['Emission Strength'].default_value = 0.16; x = G.add('ShaderNodeMixShader'); G.put(x.inputs[0], G.math('MULTIPLY', f, 0.92)); G.t.links.new(t.outputs[0], x.inputs[1]); G.t.links.new(d.outputs[0], x.inputs[2]); G.t.links.new(x.outputs[0], G.out.inputs[0])
    p = raw('pane', [(-30, y + 0.1, 1), (30, y + 0.1, 1), (30, y + 0.1, 10), (-30, y + 0.1, 10)], [(0, 1, 2, 3)], G.mat); p.visible_shadow = False
    if not fine(): return
    SN = snow('outside', (0.34, 0.50, 0.78)); sheet('drift', (90, 40), (0, y + 21, -2.0), SN, 120, lambda x, yy: 1.1 * noise.noise(Vector((x * 0.09, yy * 0.09, 5))) + 0.02 * (yy - y) - 1.0)
    # The one outside. It has two eyes made of coal, and it wants its nose back.
    CO = plain('coal', (0.010, 0.010, 0.012), 0.5); BD = snow('body', (0.62, 0.76, 0.95)); X = -5.0; ball('body', 3.4, (X, y + 4.2, -2.6), (1, 0.8, 0.9), BD, None, 4); ball('head', 1.95, (X, y + 2.6, 2.0), (1, 0.92, 0.95), BD, None, 4)
    for s in (-1, 1): ball('eye', 0.27, (X + s * 0.62, y + 0.86, 2.62), (1, 0.6, 1.1), CO, None, 3)
    for i in range(5): k = i - 2; ball('mouth', 0.13, (X + k * 0.34, y + 0.84, 1.40 + 0.03 * k * k - 0.05), (1, 0.6, 1), CO, None, 2)
    ball('gone', 0.15, (X, y + 0.72, 2.02), (1, 0.4, 1), plain('dent', (0.10, 0.17, 0.30), 0.9), None, 3)
    tube('scarf', [(X + math.cos(a) * 1.75, y + 2.7 + math.sin(a) * 1.65, 0.45) for a in [math.tau * i / 24 for i in range(25)]], 0.46, 12, knit('scarf', (0.55, 0.035, 0.038)), None, False)
    for s in (-1, 1):
        A = (X + s * 2.6, y + 2.4, -0.2); H = (X + s * 2.45, y + 0.5, 2.55); T = plain('twigs', (0.075, 0.045, 0.030), 0.8); tube('arm', [A, H], [0.14, 0.10], 8, T)
        for q in (-0.5, 0.0, 0.5): tube('finger', [H, (H[0] + math.sin(q) * 0.75, y + 0.30, H[2] + math.cos(q) * 0.75)], [0.08, 0.04], 6, T)
    for x, yy, k in ((-17.5, 4.5, 0.62), (-13.2, 6.0, 0.75), (13.0, 5.0, 0.70), (17.0, 4.2, 0.60), (4.2, 5.6, 0.72)):
        for i in range(5): lathe('fir', [(2.6 * k * (1 - i * 0.17), 0), (0.3, 2.6 * k), (0, 2.6 * k)], 14, plain('firs', (0.022, 0.085, 0.095), 0.9), None, 0.2, i).location = (x, y + yy, -2.4 + i * 1.35 * k); lathe('white', [(1.7 * k * (1 - i * 0.17), 0.95 * k), (0.25, 2.72 * k), (0, 2.75 * k)], 14, SN, None, 0.25, i + 9).location = (x, y + yy, -2.4 + i * 1.35 * k)

def scroll():
    rnd = random.Random(223); x0, y0, x1, y1 = B.OUT.bounds; B.slab('floor', B.OUT.buffer(0.8, quad_segs=8), -0.4, 0.0, black_ice(), 0.002, 1); hook = max(box(x0, y0, x1, y1).difference(B.OUT).geoms, key=lambda g: g.area); carved(hook); SN = snow()
    # The sill: painted boards, and snow that has blown in under the window and frozen along every side of it.
    PA = Nodes('sill'); a = PA.noise(0.9, 7, 0.7); PA.set(Base_Color=PA.mix(PA.ramp(a, 0.55, 0.62), (0.22, 0.33, 0.41), (0.13, 0.085, 0.052)), Roughness=0.55); block('sill', (46, 18.4, 1.6), (0, 0.2, -1.1), 0.25, PA.mat)
    ring = list(B.OUT.exterior.coords)[:-1]; ring = ring if B.OUT.exterior.is_ccw else ring[::-1]; on = lambda p: abs(p[0] - x0) < 1.8 or abs(p[0] - x1) < 1.8 or abs(p[1] - y0) < 0.05 or abs(p[1] - y1) < 0.05
    outer = [p for p in ring if on(p)]; i0 = next(i for i, p in enumerate(outer) if abs(p[1] - y1) < 0.05 and p[0] < 7 and abs(outer[i - 1][1] - y1) < 0.05 and outer[i - 1][0] > 7); line = outer[i0:] + outer[:i0]
    P = LineString(line).segmentize(0.4); bank('snowbank', [(x, y) for x, y in reversed(P.coords)], 2.5, 0.72, SN, 3)
    IC = ice()
    for i in range(34): x = -17 + i * 1.03 + rnd.uniform(-0.3, 0.3); o = icicle((x, 0), rnd.uniform(0.16, 0.36), rnd.uniform(0.8, 2.6), IC); o.location = (x, -9.05, -0.35)
    was = set(bpy.data.objects); window(9.3)
    for o in set(bpy.data.objects) - was: o.visible_shadow = False # a bar across the ice would look like something about to happen
    # On the sill: his nose; a candle in a jar; a mitten on its own; the spare key, where it has been since November.
    CA = Nodes('carrot'); h = CA.noise(1, 5, 0.6, 0.3, CA.map((1, 1, 6))); CA.set(Base_Color=CA.mix(h, (0.78, 0.175, 0.020), (0.92, 0.33, 0.045)), Roughness=0.55, Normal=CA.bump(h, 0.4, 0.05)); e = empty('nose', (-10.2, -8.3, 1.02)); e.rotation_euler = (0, math.pi / 2 + 0.06, 0.22); lathe('carrot', [(0, -0.05), (0.42, 0.05), (0.52, 0.4), (0.40, 1.6), (0.22, 2.7), (0.06, 3.4), (0, 3.45)], 28, CA.mat, e, 0.04)
    for a in (-0.4, 0.1, 0.5): tube('green', [(0, 0, 0), (0.3 * a, 0.2 * a, -0.5), (0.9 * a, 0.5 * a, -1.0)], [0.08, 0.06, 0.02], 6, plain('greens', (0.05, 0.17, 0.06), 0.6), e)
    J = empty('jar', (16.1, 6.2, -0.3)); GL = Nodes('jar'); GL.set(Base_Color=(0.75, 0.90, 0.95), Roughness=0.05, Transmission_Weight=1.0, IOR=1.2); WX = plain('wax', (0.86, 0.72, 0.46), 0.5, 0, 0.45, Subsurface_Weight=0.4, Subsurface_Scale=0.4); lathe('wax', [(0, 0.2), (1.0, 0.2), (1.0, 2.1), (0.8, 2.0), (0, 1.9)], 40, WX, J); ball('flame', 0.24, (0, 0, 2.75), (1, 1, 2.3), plain('flame', (1.0, 0.56, 0.16), 1, 0, 26), J, 3)
    lathe('glass', [(0, 0), (1.45, 0), (1.55, 0.2), (1.55, 3.0), (1.25, 3.3), (1.3, 3.6)], 60, GL.mat, J).visible_shadow = False; tube('wire', [(math.cos(a) * 1.36, math.sin(a) * 1.36, 3.35) for a in [math.tau * i / 30 for i in range(31)]], 0.07, 8, BRASSY(), J, False)
    L = bpy.data.lights.new('candle', 'POINT'); L.color = (1.0, 0.50, 0.16); L.energy = 900; L.shadow_soft_size = 0.35; o = link(bpy.data.objects.new('candle', L), J); o.location = (0, -0.2, 4.0)
    M = empty('mitten', (-15.0, -2.6, 0.35)); M.rotation_euler = (0.10, 0.22, 0.55); shape = unary_union([Point(0, 1.0).buffer(1.15), box(-1.1, -1.0, 1.1, 1.0), LineString([(0.7, -0.4), (1.75, 0.55)]).buffer(0.46)]).buffer(-0.1).buffer(0.1); o = B.slab('mitten', shape, 0, 0.85, knit('mittenred', (0.52, 0.030, 0.034)), 0.36, 5); o.parent = M; o = B.slab('cuff', box(-1.2, -2.0, 1.2, -0.9), 0, 0.95, knit('cuff', (0.70, 0.72, 0.72)), 0.36, 5); o.parent = M
    # You can see it. You can't get at it.
    c, d = Vector((10.3, -4.2)), Vector((0.42, 0.91)).normalized(); n = Vector((-d.y, d.x)); at = lambda a, b: tuple(c + d * a + n * b)
    g = unary_union([Point(at(0, 0)).buffer(0.62).difference(Point(at(0, 0)).buffer(0.36)), LineString([at(0.5, 0), at(3.0, 0)]).buffer(0.13), LineString([at(2.35, 0), at(2.35, 0.55)]).buffer(0.12), LineString([at(2.85, 0), at(2.85, 0.62)]).buffer(0.12), Point(at(0.85, 0)).buffer(0.20)]); B.slab('inlay', g.buffer(0.16), -0.02, 0.003, plain('halo', (0.060, 0.125, 0.185), 0.6), 0.0, 1); B.slab('inlay', g, -0.02, 0.005, plain('sunkkey', (0.120, 0.118, 0.098), 0.5), 0.0, 1)
    spruce_twig((8.6, -8.9, 0.75), 0.12, 3.4, 7, 0.6); berries((9.2, -8.1, 0.85), 8, 4)

# --- Case: on the snow, at night ----------------------------------------------------------------
def velvet(name, deep, lit, worn=0.35):
    m = Nodes(name); a = m.noise(0.4, 6, 0.65, 1.2); nap = m.noise(1, 5, 0.7, 0.8, m.map((0.5, 1.6, 1), (0, 0, 0.5))); fz = m.noise(40, 3, 0.8); b = m.mix(m.ramp(nap, 0.35, 0.68), deep, lit); b = m.mix(m.ramp(a, 0.60, 0.80, 0, worn), b, tuple(min(1, c * 1.7 + 0.02) for c in lit)); m.set(Base_Color=b, Roughness=0.95, Sheen_Weight=0.7, Sheen_Roughness=0.4, Normal=m.bump(fz, 0.25, 0.02, m.bump(nap, 0.25, 0.08)))
    m.b.inputs['Sheen Tint'].default_value = (0.45, 0.62, 1.0, 1); return m.mat
def star(r, points, inner=0.4, turn=0.0): return Polygon([(math.cos(turn + math.pi * i / points) * r * (1 if i % 2 == 0 else inner), math.sin(turn + math.pi * i / points) * r * (1 if i % 2 == 0 else inner)) for i in range(points * 2)])

def lid(y):
    """It stands open behind: the same velvet, quilted, two bows in their clips, and everything that has been tucked in there over the years."""
    VE = velvet('lidvelvet', (0.016, 0.040, 0.150), (0.030, 0.080, 0.265)); BK = plain('leather', (0.018, 0.017, 0.022), 0.5); BR = BRASSY(); e = empty('lid', (0, y, 0.5)); e.rotation_euler = (math.radians(-22), 0, 0); L = 12.6
    n = 190 if fine() else 24; m = 44 if fine() else 6; V, F = [], []
    for j in range(m + 1):
        for i in range(n + 1):
            x = -L + 2 * L * i / n; z = 7.5 * j / m; u, v = (x / 2.4 + z / 1.9), (x / 2.4 - z / 1.9); q = abs(math.sin(u * math.pi / 2)) ** 0.45 * abs(math.sin(v * math.pi / 2)) ** 0.45; V.append((x, -0.34 * q, z))
    for j in range(m):
        for i in range(n): a = j * (n + 1) + i; F.append((a, a + 1, a + n + 2, a + n + 1))
    raw('quilt', V, F, VE, e); block('shell', (2 * L + 1.6, 0.5, 8.4), (0, 0.45, 3.9), 0.2, BK, e)
    for x in (-L - 0.4, L + 0.4): block('side', (0.8, 1.7, 8.4), (x, -0.3, 3.9), 0.25, BK, e)
    for i in range(13):
        for k in range(2): x = (-6 + i + 0.5 * 0) * 2.4; z = 1.9 * (k * 2 + (0 if i % 2 == 0 else 1)); ball('stud', 0.15, (x, -0.02, z), (1, 0.6, 1), BR, e, 2) if abs(x) < L - 0.3 and z > 0.4 and not (x < -9 and 0.4 < z < 3) else None
    WD = varnish('bow', (0.46, 0.13, 0.032), (0.22, 0.05, 0.014), False); HA = plain('hair', (0.80, 0.77, 0.68), 0.6)
    for z, s, at in ((1.15, 1, 1.6), (2.45, -1, 2.2)):
        b = empty('bow', (at, 0, z), e); b.scale = (0.80, 1, 1); tube('stick', catmull([(-s * 11.4, -0.95, 0), (-s * 5, -0.82, -0.10), (s * 2, -0.82, -0.12), (s * 9.6, -0.95, 0)], 10), 0.15, 10, WD, b); block('ribbon', (19.2, 0.05, 0.26), (-s * 1.0, -0.95, -0.62), 0.01, HA, b); block('frog', (1.5, 0.34, 0.75), (s * 9.0, -0.95, -0.36), 0.08, EBONY(), b); ball('eye', 0.13, (s * 9.0, -1.15, -0.36), (1, 0.5, 1), plain('pearl', (0.80, 0.82, 0.80), 0.25), b, 3); block('tip', (0.35, 0.3, 0.8), (-s * 11.2, -0.95, -0.34), 0.08, WD, b)
        for x in (-5.5, 6.0): block('clip', (0.55, 0.5, 0.9), (at + x, -0.85, z - 0.1), 0.12, BR, e)
    P = plain('card', (0.80, 0.74, 0.60), 0.7); o = block('postcard', (2.7, 0.04, 1.8), (-10.7, -0.62, 1.7), 0.01, P, e); o.rotation_euler = (0, 0.14, 0); o = block('beach', (2.4, 0.04, 1.45), (-10.7, -0.66, 1.7), 0.01, plain('sea', (0.05, 0.42, 0.50), 0.6), e); o.rotation_euler = (0, 0.14, 0); o = block('sand', (2.4, 0.045, 0.55), (-10.64, -0.665, 1.24), 0.01, plain('sandy', (0.80, 0.56, 0.28), 0.7), e); o.rotation_euler = (0, 0.14, 0); ball('sun', 0.28, (-11.3, -0.68, 2.1), (1, 0.15, 1), plain('sunny', (0.95, 0.50, 0.08), 0.6), e, 3) # somebody has kept one from the beach
    SN = snow('lidsnow'); return e

def case():
    rnd = random.Random(227); x0, y0, x1, y1 = B.OUT.bounds; VE = velvet('velvet', (0.021, 0.056, 0.200), (0.040, 0.112, 0.340)); PL = velvet('plush', (0.030, 0.080, 0.270), (0.055, 0.150, 0.430), 0.15); BK = plain('leather', (0.018, 0.017, 0.022), 0.45); BR = BRASSY(); near = B.OUT.buffer(1.5, quad_segs=8)
    B.slab('floor', B.OUT.buffer(0.6, quad_segs=8), -0.4, 0.0, VE, 0.002, 1); GO = plain('goldthread', (0.62, 0.40, 0.13), 0.45, 0.35)
    # Worked in gold thread in the bottom of it: a star with eight points, and small ones round about.
    C = (-3.4, 0.0)
    def stitch(g, w=0.07):
        for k in (g.geoms if hasattr(g, 'geoms') else [g]):
            for r in (k.exterior, *k.interiors): q = LineString(r.coords); n = max(4, int(q.length / 0.34)); B.slab('inlay', unary_union([LineString([q.interpolate(q.length * (i + 0.12) / n), q.interpolate(q.length * (i + 0.86) / n)]).buffer(w) for i in range(n)]), -0.02, 0.006, GO, 0.0, 1)
    for r, p, i in ((3.5, 8, 0.50), (2.3, 8, 0.45)): stitch(affinity.translate(star(r, p, i, math.pi / 8), *C))
    for x, y, r in ((-10.2, 3.2, 0.7), (-9.6, -3.6, 0.55), (2.6, 4.7, 0.6), (3.2, -4.4, 0.75), (4.2, 0.4, 0.45)): stitch(affinity.translate(star(r, 5, 0.42, rnd.uniform(0, 1)), x, y), 0.05)
    # Round the inside a roll of plush, and the same over each partition; then a cord; then the case itself.
    B.sweep('roll', [(0.0, -0.05), (0.0, 0.22), (0.06, 0.46), (0.20, 0.66), (0.38, 0.72), (0.54, 0.64), (0.62, 0.44), (0.62, 0.0)], PL, 0.10, 0.02, 3); arms = unary_union([g for g in box(x0, y0, x1, y1).difference(B.OUT).geoms if g.area > 3 and g.bounds[0] > 5]); B.slab('arms', arms.buffer(-0.10), -0.1, 0.70, PL, 0.20, 4)
    full = Polygon(B.OUT.union(arms).buffer(0.75, quad_segs=8).exterior.coords); wall = full.buffer(0.85, quad_segs=8).difference(full.buffer(-0.12)); B.slab('case', wall, -1.4, 0.58, BK, 0.16, 3); r = full.buffer(0.10).exterior; tube('cord', [(x, y, 0.66) for x, y in r.coords], 0.11, 8, plain('cordgold', (0.60, 0.40, 0.15), 0.5, 0.3), None, False)
    for x in (-8.0, 3.0): 
        block('hasp', (1.5, 0.5, 0.9), (x, y0 - 1.55, 0.05), 0.10, BR); block('tongue', (0.8, 0.9, 0.16), (x, y0 - 1.75, 0.50), 0.05, BR); ball('lock', 0.2, (x, y0 - 1.86, 0.1), (1, 0.6, 1), EBONY(), None, 3)
    tube('handle', catmull([(-4.4, y0 - 1.5, 0.0), (-4.2, y0 - 2.5, 0.15), (-2.5, y0 - 2.85, 0.2), (-0.8, y0 - 2.5, 0.15), (-0.6, y0 - 1.5, 0.0)], 10), 0.24, 12, BK)
    for x, y in ((9.7, 2.24), (9.7, -2.24)): o = block('clasp', (0.9, 1.35, 0.14), (x, y, 0.74), 0.05, BR); ball('stud', 0.2, (x, y, 0.82), (1, 1, 0.6), BR, None, 3)
    lid(8.75)
    # Snow. Something small has been round the case and gone. And a pair of skis went by, one either side of a tree.
    SN = snow('snowfield', (0.72, 0.84, 0.96)); tree = Vector((-15.6, 6.4, 0)); tracks = [catmull([(-9.5 + s * 0.6, -13 - s, 0), (-13.1 + s * 0.7, -8.4 - s * 0.6, 0), (-15.6 + s, -3.0, 0), (-15.8 + s, 1.6, 0), (tree.x + s * 2.3, tree.y - 0.6, 0), (-15.3 + s, 9.8, 0), (-14.6 + s, 15, 0)], 12) for s in (-0.55, 0.55)]; prints = []
    for i in range(24): t = i / 23; x, y = 17.5 - 5.2 * t + 0.9 * math.sin(t * 5), 1.5 - 11.0 * t; prints.append((x + (0.28 if i % 2 else -0.28), y))
    segs = [LineString([p[:2] for p in tr]) for tr in tracks]
    def ground(x, y):
        h = 0.75 * noise.noise(Vector((x * 0.13, y * 0.13, 2))) + 0.18 * noise.noise(Vector((x * 0.6, y * 0.6, 4))) + 0.05 * noise.noise(Vector((x * 2.7, y * 2.7, 4))) + 0.03 * noise.noise(Vector((x * 7, y * 7, 4))); d = near.distance(Point(x, y)); h += 0.45 * math.exp(-(d / 1.2) ** 2)
        if x < -8 and fine(): 
            q = min(s.distance(Point(x, y)) for s in segs); h -= 0.42 * (1 if q < 0.22 else max(0, 1 - (q - 0.22) / 0.07)); h += 0.10 * math.exp(-((q - 0.38) / 0.10) ** 2)
        if x > 11 and fine():
            for a, b in prints:
                if abs(a - x) < 0.6 and abs(b - y) < 0.6: h -= 0.30 * math.exp(-(((x - a) / 0.24) ** 2 + ((y - b) / 0.30) ** 2) ** 2)
        return h
    sheet('snow', (52, 32), (0, -1.5, -0.95), SN, 640, ground, lambda x, y: not B.OUT.contains(Point(x, y)))
    FI = empty('sapling', (tree.x, tree.y, -0.8)); tube('trunk', [(0, 0, 0), (0, 0, 4.2)], [0.22, 0.05], 8, plain('bark', (0.10, 0.055, 0.032), 0.8), FI)
    for k in range(5):
        n = 8 - k
        for i in range(n): spruce_twig((0, 0, 0.55 + k * 0.78), math.tau * i / n + k * 0.7, 2.5 - 0.42 * k, 20 + k * 9 + i, 0.55 if (i + k) % 3 == 0 else 0, FI, 0.0)
    # A lantern, for whoever comes back for it. The one warm thing out here.
    LA = empty('lantern', (15.9, 6.9, -0.6)); IR = IRON(); lathe('base', [(0, 0), (1.35, 0), (1.35, 0.25), (1.1, 0.45), (0, 0.45)], 40, IR, LA); lathe('roof', [(1.35, 2.9), (1.25, 3.05), (0.5, 3.6), (0.4, 3.9), (0, 3.95)], 40, IR, LA); lathe('glass', [(0.95, 0.45), (1.10, 1.6), (0.95, 2.9)], 48, plain('lit', (1.0, 0.52, 0.17), 0.4, 0, 1.8), LA).visible_shadow = False; ball('flame', 0.3, (0, 0, 1.5), (1, 1, 2), plain('flame', (1.0, 0.60, 0.20), 1, 0, 30), LA, 3)
    for i in range(4): a = math.tau * i / 4 + 0.4; tube('cage', [(math.cos(a) * 1.25, math.sin(a) * 1.25, 0.3), (math.cos(a) * 1.25, math.sin(a) * 1.25, 3.0)], 0.07, 8, IR, LA)
    tube('bail', [(math.cos(a) * 1.3, 0.3, 3.0 + math.sin(a) * 1.5) for a in [math.pi * i / 14 for i in range(15)]], 0.07, 8, IR, LA); L = bpy.data.lights.new('lanternlight', 'POINT'); L.color = (1.0, 0.46, 0.13); L.energy = 2600; L.shadow_soft_size = 0.5; o = link(bpy.data.objects.new('lanternlight', L), LA); o.location = (-0.8, -1.4, 2.2)
    o = spruce_twig((10.4, -9.6, -0.3), 0.25, 3.0, 61, 0.7); berries((12.0, -8.9, -0.2), 9, 4)

BUILD = {'bouts': bouts, 'scroll': scroll, 'case': case}
