"""The third stop: a shamisen in Japan. A garden in autumn, a paper room in the morning, and a small theatre at night."""
from props import *

LIGHT = {
    'drum': dict(key=dict(at=(-15.0, 22, -14.0), to=(0.2, 0, -0.2), color=(1.0, 0.80, 0.54), watts=40000), cold=dict(at=(26, 22, -20), to=(4, 0, -1), color=(0.50, 0.68, 1.0), watts=6500, size=12.0),
                 fill=dict(at=(3, 28, 22), color=(0.82, 0.88, 1.0), watts=3600, size=18.0), world=(0.070, 0.078, 0.090)),
    'plectrum': dict(key=dict(at=(-14.0, 21, -15.0), to=(0.8, 0, -0.2), color=(1.0, 0.91, 0.76), watts=34000), cold=dict(at=(26, 22, -18), to=(4, 0, -1), color=(0.55, 0.74, 1.0), watts=7500, size=14.0),
                     fill=dict(at=(4, 28, 22), color=(0.94, 0.95, 1.0), watts=3800, size=20.0), world=(0.080, 0.085, 0.092)),
    'path': dict(key=dict(at=(-12.0, 21, -13.0), to=(1.6, 0, -1.0), color=(1.0, 0.76, 0.46), watts=33000), cold=dict(at=(27, 20, -20), to=(4, 0, -1), color=(0.38, 0.44, 1.0), watts=6500, size=10.0),
                 fill=dict(at=(4, 26, 22), color=(0.60, 0.58, 1.0), watts=1700, size=18.0), world=(0.016, 0.014, 0.034)),
}

def lacquer(name, color, wear=0.25, rough=0.22):
    """Coat on coat, rubbed through to the brown under it where hands have been."""
    m = Nodes(name); a, b = m.noise(1.2, 6, 0.65, 0.4), m.noise(40, 4, 0.7); w = m.math('MULTIPLY', m.ramp(m.edge(), 0.512, 0.56), wear); m.set(Base_Color=m.mix(w, m.mix(m.ramp(a, 0.3, 0.75, 0, 0.35), color, tuple(c * 0.5 for c in color)), (0.12, 0.045, 0.02)), Roughness=m.ramp(a, 0.3, 0.7, rough, rough + 0.14), Normal=m.bump(b, 0.04, 0.005), Coat_Weight=0.5, Coat_Roughness=0.12); return m.mat
def skin():
    """The drum's face: a hide stretched until it rings, thick here and thin there, warm where the light comes through."""
    m = Nodes('skin'); big, mid, fine_ = m.noise(0.13, 6, 0.6, 0.6), m.noise(0.9, 7, 0.68), m.noise(22, 5, 0.75); vein = m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', m.noise(0.42, 5, 0.6, 1.6), 0.5)), 0.0, 0.012, 1, 0)
    b = m.mix(m.ramp(big, 0.3, 0.72), (0.52, 0.355, 0.195), (0.37, 0.225, 0.108)); b = m.mix(m.ramp(mid, 0.5, 0.78, 0, 0.45), b, (0.33, 0.195, 0.092)); b = m.mix(m.math('MULTIPLY', vein, 0.22), b, (0.30, 0.13, 0.06)); b = m.mix(m.ramp(fine_, 0.56, 0.72, 0, 0.25), b, (0.24, 0.13, 0.06)); b = m.mix(m.ramp(m.crease(1.6), 0.45, 0.97, 0.75, 0), b, (0.16, 0.075, 0.032))
    m.set(Base_Color=b, Roughness=m.ramp(mid, 0.3, 0.7, 0.55, 0.72), Normal=m.bump(fine_, 0.12, 0.015, m.bump(big, 0.3, 0.15)), Specular_IOR_Level=0.25); return m.mat
def moss():
    m = Nodes('moss'); a, b, c = m.noise(0.5, 6, 0.65, 0.6), m.noise(5, 8, 0.8), m.noise(30, 4, 0.8); m.set(Base_Color=m.mix(m.ramp(b, 0.35, 0.7), m.mix(a, (0.10, 0.15, 0.022), (0.045, 0.085, 0.018)), (0.018, 0.034, 0.010)), Roughness=0.95, Normal=m.bump(c, 0.8, 0.06, m.bump(b, 1.0, 0.25))); return m.mat
def silk(name, a, b, scale=1.0):
    """Asanoha would be fussy at this size; waves over waves are not."""
    m = Nodes(name); s = m.add('ShaderNodeSeparateXYZ'); m.put(s.inputs[0], m.map((scale, scale, 1))); X, Y = s.outputs[0], s.outputs[1]; best = None
    for row in range(2): # Two rows of circles, one half behind the other
        x = m.math('SUBTRACT', m.math('FLOORED_MODULO', m.math('ADD', X, 0.5 * row), 1.0), 0.5); y = m.math('FLOORED_MODULO', m.math('ADD', Y, 0.25 * row), 0.5); d = m.math('SQRT', m.math('ADD', m.math('MULTIPLY', x, x), m.math('MULTIPLY', y, y))); ring = m.ramp(m.math('PINGPONG', m.math('MULTIPLY', d, 6.0), 0.5), 0.10, 0.18, 1, 0); inn = m.ramp(d, 0.49, 0.50, 1, 0); best = m.math('MULTIPLY', ring, inn) if best is None else m.math('MAXIMUM', best, m.math('MULTIPLY', ring, inn))
    m.set(Base_Color=m.mix(best, a, b), Roughness=0.6, Normal=m.bump(m.noise(50, 3, 0.7), 0.3, 0.01), Sheen_Weight=0.4); return m.mat
def paperlight(name, color, power): m = plain(name, color, 0.9, 0, power); return m
def maple(at, r, mat, turn, tilt=(0, 0), parent=None):
    """A seven pointed leaf, let go."""
    pts = []; tips = ((-2.3, 0.45), (-1.55, 0.74), (-0.78, 0.93), (0, 1.0), (0.78, 0.93), (1.55, 0.74), (2.3, 0.45))
    for i, (a, L) in enumerate(tips):
        for da, k in ((-0.30, 0.34), (-0.13, 0.62), (0, 1.0), (0.13, 0.62)): pts.append((math.sin(a + da) * L * k * r, math.cos(a + da) * L * k * r))
    pts.append((math.sin(2.6) * 0.16 * r, math.cos(2.6) * 0.16 * r)); pts.append((-math.sin(2.6) * 0.16 * r, math.cos(2.6) * 0.16 * r))
    V = [(0, 0, 0.0)] + [(x, y, 0.16 * r * (math.hypot(x, y) / r) ** 2 * (1 + 0.6 * math.sin(3 * x / r))) for x, y in pts]; n = len(pts); o = raw('maple', V, [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)], mat, parent); o.location = at; o.rotation_euler = (tilt[0], tilt[1], turn)
    s = tube('stalk', [(0, 0, 0.01), (0.03 * r, -0.4 * r, 0.05 * r), (0.10 * r, -0.75 * r, 0.12 * r)], [0.02 * r, 0.018 * r, 0.02 * r], 6, mat, o); return o
def rock(name, r, at, scale, mat, seed): 
    o = ball(name, r, at, scale, mat, None, 5)
    for v in o.data.vertices: q = noise.noise(v.co * (0.9 / r) + Vector((seed, 0, 0))) * 0.42 + noise.noise(v.co * (2.6 / r) + Vector((0, seed, 0))) * 0.12; v.co *= 1 + q
    return o
def stone(name='stone'): m = Nodes(name); a, b = m.noise(1.5, 8, 0.7), m.noise(14, 6, 0.75); m.set(Base_Color=m.mix(m.ramp(a, 0.4, 0.66), m.mix(b, (0.14, 0.135, 0.125), (0.25, 0.24, 0.22)), (0.07, 0.10, 0.030)), Roughness=0.9, Normal=m.bump(b, 0.6, 0.05)); return m.mat
STUD = lambda r: [(r, -0.02), (r * 0.96, r * 0.35), (r * 0.72, r * 0.72), (r * 0.36, r * 0.94), (0, r)]
FRAME = [(0.10, -0.05), (0.12, 0.40), (0.20, 0.72), (0.40, 0.92), (0.70, 0.98), (1.00, 0.92), (1.20, 0.72), (1.28, 0.40), (1.28, -2.0)]

# --- Drum: the skin, out in the garden ----------------------------------------------------------
def drum():
    rnd = random.Random(83); SK = skin(); WO = wood('karin', (0.060, 0.016, 0.009), (0.190, 0.058, 0.026), 0.7, 0.32, 0); NECK = wood('kouki', (0.035, 0.010, 0.007), (0.115, 0.032, 0.017), 0.8, 0.26, 0); AU = metal('gold', (0.90, 0.60, 0.20), 0.25, 0.15); RED = lacquer('red', (0.42, 0.018, 0.014)); necks = [g for g in (lambda k: k.geoms if hasattr(k, 'geoms') else [k])(B.OUT.convex_hull.difference(B.OUT).buffer(-0.45, join_style=2).buffer(0.45, join_style=2)) if g.area > 3]; whole = B.OUT.buffer(0.02).union(necks[0].buffer(0.03)).union(necks[-1].buffer(0.03)).buffer(0.05).buffer(-0.05)
    whole = max(whole.geoms, key=lambda g: g.area) if hasattr(whole, 'geoms') else Polygon(whole.exterior)
    B.slab('floor', whole.buffer(0.5, quad_segs=12), -0.4, 0.0, SK, 0.002, 1); room_ = B.OUT; B.OUT = whole; B.sweep('body', FRAME, WO, 0.10, 0.0); B.sweep('cord', [(0.02, 0.02), (0.04, 0.16), (0.12, 0.22), (0.20, 0.16), (0.22, 0.02)], RED, 0.09, 0.004); B.OUT = room_
    # A ring of ink a finger in from the wood, and a circle of wear where the plectrum lands.
    B.slab('inlay', whole.buffer(-0.42, quad_segs=12).difference(whole.buffer(-0.46, quad_segs=12)), -0.02, 0.003, plain('ink', (0.16, 0.06, 0.03), 0.9), 0.001, 1)
    # The neck comes in on one side and its tail goes out of the other; the fight goes round them.
    parts = necks
    for g in parts:
        left = g.centroid.x < 0; x0, y0, x1, y1 = g.bounds; h = y1 - y0 - 0.0; cy = (y0 + y1) / 2; core = g.buffer(0.0)
        B.slab('neck', core.intersection(box(-40, y0 + 0.02, 40, y1 - 0.02)).buffer(-0.02), -0.05, 1.05, NECK, 0.16, 4)
        out = box(x0 - 16, cy - h / 2 + 0.3, x0 + 1.5, cy + h / 2 - 0.3) if left else box(x1 - 1.5, cy - h / 2 + 0.3, x1 + 16, cy + h / 2 - 0.3); B.slab('neckout', out, -0.3, 1.18, NECK, 0.2, 4)
        e = x1 if left else x0; B.slab('band', box(*(sorted((e - (0.95 if left else -0.95), e - (0.6 if left else -0.6)))[0:1]), y0 + 0.02, *(sorted((e - (0.95 if left else -0.95), e - (0.6 if left else -0.6)))[1:2]), y1 - 0.02), -0.02, 1.09, AU, 0.05, 2)
        if left:
            for k in (-0.55, 0, 0.55): tube('silk', [(x0 - 16, cy + k * 1.2, 1.55), (x1 - 1.4, cy + k * 1.2, 1.35), (x1 - 0.8, cy + k * 1.1, 1.12)], 0.055, 8, plain('silk', (0.92, 0.80, 0.50), 0.4))
        else: # The tailpiece's cord, knotted.
            for k in (-0.6, -0.2, 0.2, 0.6): tube('neo', [(x0 + 0.5, cy + k * h * 0.4, 1.1), (x0 + 1.8, cy + k * h * 0.5, 1.28), (x1 + 2.5, cy + k * h * 0.5, 1.30), (x1 + 4.5, cy, 1.5)], 0.13, 10, RED)
            for a in range(5): tube('knot', [(x1 + 4.5 + math.cos(t) * 0.9 * (0.6 + 0.4 * (a % 2)), cy + math.sin(t) * 0.8, 1.6 + 0.12 * a) for t in [math.tau * k / 24 + a for k in range(25)]], 0.14, 10, RED)
    # The garden: moss, raked gravel, three rocks, and the maple letting go of its leaves.
    GR = Nodes('gravel'); g1, g2 = GR.cells(5.5, None, 'F1'), GR.cells(5.5, None, 'F1', 'Color'); GR.set(Base_Color=GR.mix(GR.ramp(g1, 0.25, 0.6), GR.mix(GR.ramp(g2, 0.2, 0.8), (0.42, 0.40, 0.37), (0.26, 0.245, 0.23)), (0.05, 0.045, 0.04)), Roughness=0.9, Normal=GR.bump(GR.math('SUBTRACT', 1.0, g1), 0.9, 0.10)); ST = stone(); near = whole.buffer(1.2)
    centers = ((-16.5, 9.2), (17.2, 7.8), (16.6, -7.2)); rake = lambda x, y: 0.13 * math.sin(3.4 * min([math.hypot(x - a, (y - b)) for a, b in centers] + [near.distance(Point(x, y)) * 1.0 + 1.0]))
    sheet('gravel', (64, 40), (0, 2, -1.75), GR.mat, 460, rake, lambda x, y: not whole.buffer(0.4).contains(Point(x, y)))
    MO = moss()
    for (x, y), r, sd in zip(centers, (2.2, 1.9, 1.5), (1, 5, 9)): rock('mossmound', r * 1.55, (x, y, -2.05), (1.3, 1.0, 0.30), MO, sd + 3); rock('rock', r, (x, y, -1.0), (1.15, 0.85, 0.80), ST, sd); rock('rock2', r * 0.5, (x + r * 1.25, y - r * 0.5, -1.4), (1, 1.1, 0.7), ST, sd + 1)
    LE = [leafy('leaf%d' % i, a, b, shine=0.5, through=(0.8, 0.2, 0.05)) for i, (a, b) in enumerate((((0.62, 0.050, 0.014), (0.42, 0.022, 0.012)), ((0.80, 0.20, 0.018), (0.62, 0.080, 0.014)), ((0.86, 0.42, 0.040), (0.72, 0.22, 0.020)), ((0.30, 0.020, 0.016), (0.50, 0.036, 0.014))))]
    n = 0; out = whole.buffer(0.35)
    while n < (230 if fine() else 26):
        x, y = rnd.uniform(-20, 20), rnd.uniform(-12, 13); d = abs(math.hypot(x + 17, y - 9)); 
        if out.contains(Point(x, y)) or rnd.random() > 0.25 + math.exp(-d / 8): continue
        rim = out.buffer(1.0).contains(Point(x, y)); maple((x, y, 1.05 if rim else -1.45 + rnd.uniform(0, 0.15)), rnd.uniform(0.5, 0.95), LE[rnd.randrange(4)], rnd.uniform(0, 6.3), (rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3))); n += 1
    # A branch of it over the far corner, and a stone lantern lit early.
    BK = wood('bark', (0.030, 0.018, 0.012), (0.085, 0.055, 0.036), 2, 0.9, 0); q = random.Random(5)
    for a in range(5):
        P = [(-23, 14 - a * 0.7, 4.8), (-19.5 + a * 0.8, 12.2 - a * 0.5, 4.6 + 0.2 * a), (-16.0 + a * 1.4, 11.0 - a * 0.2, 4.2), (-13.2 + a * 1.5, 11.2 - a * 0.3, 3.6)]; tube('branch', catmull(P, 6), [0.24 - 0.2 * k / 18 for k in range(19)] if room_tools.LOD == 1 else 0.12, 8, BK)
        for k in range(15 if fine() else 5): t = q.uniform(0.25, 1) * 3; i = min(2, int(t)); p = Vector(P[i]).lerp(Vector(P[i + 1]), t - i); maple(p + Vector((q.uniform(-0.9, 0.9), q.uniform(-0.8, 0.6), q.uniform(-0.3, 0.2))), q.uniform(0.6, 0.95), LE[q.randrange(4)], q.uniform(0, 6), (q.uniform(-0.6, 0.6), q.uniform(-0.6, 0.6)))
    L = empty('lantern', (16.4, 11.3, -1.8)); lathe('foot', [(0.0, 0), (1.3, 0), (1.3, 0.4), (0.7, 0.9), (0.6, 2.0), (1.1, 2.4), (1.2, 2.7), (0, 2.7)], 8 if room_tools.LOD < 1 else 48, ST, L); block('house', (1.7, 1.7, 1.3), (0, 0, 3.35), 0.1, ST, L); block('glow', (1.0, 1.76, 0.8), (0, 0, 3.35), 0.05, paperlight('glow', (1.0, 0.55, 0.18), 9), L); lathe('hat', [(0, 5.3), (0.25, 5.2), (0.3, 4.9), (0.9, 4.5), (2.0, 4.15), (2.1, 3.95), (0, 3.95)], 48, ST, L)

# --- Plectrum: on the mats ----------------------------------------------------------------------
def ivory(name='horn', warm=1.0):
    """Not ivory. Boxwood and bone, polished by one hand for forty years."""
    m = Nodes(name); g = m.noise(1, 6, 0.6, 0.7, m.map((0.12, 1.7, 1))); f = m.noise(1, 5, 0.7, 0.2, m.map((0.6, 13, 1))); big = m.noise(0.16, 5, 0.6, 0.6); b = m.mix(m.ramp(g, 0.3, 0.72), (0.50, 0.325, 0.150), (0.36, 0.205, 0.078)); b = m.mix(m.ramp(f, 0.55, 0.75, 0, 0.4), b, (0.34, 0.195, 0.075)); b = m.mix(m.ramp(big, 0.42, 0.75, 0, 0.5), b, (0.40, 0.225, 0.085)); b = m.mix(m.ramp(m.crease(1.3), 0.45, 0.97, 0.6, 0), b, (0.17, 0.08, 0.03)); m.set(Base_Color=b, Roughness=m.ramp(big, 0.3, 0.7, 0.42, 0.58), Normal=m.bump(f, 0.10, 0.012), Specular_IOR_Level=0.25); return m.mat
def tatami():
    """Rushes laid side by side, thousands to a mat."""
    m = Nodes('tatami'); s = m.add('ShaderNodeSeparateXYZ'); m.put(s.inputs[0], m.obj); y = s.outputs[1]; reed = m.math('PINGPONG', m.math('MULTIPLY', y, 5.2), 0.5); warp = m.math('PINGPONG', m.math('MULTIPLY', s.outputs[0], 0.9), 0.5); tone = m.noise(1, 5, 0.7, 0, m.map((0.25, 7.0, 1))); big = m.noise(0.18, 5, 0.6); b = m.mix(m.ramp(tone, 0.3, 0.7), (0.45, 0.42, 0.20), (0.31, 0.30, 0.125)); b = m.mix(m.ramp(big, 0.4, 0.75, 0, 0.5), b, (0.47, 0.35, 0.155)); b = m.mix(m.ramp(reed, 0.0, 0.16, 0.65, 0), b, (0.10, 0.085, 0.03)); b = m.mix(m.ramp(warp, 0.0, 0.035, 0.30, 0), b, (0.12, 0.10, 0.035)); m.set(Base_Color=b, Roughness=0.62, Normal=m.bump(reed, 0.6, 0.05)); return m.mat
def plectrum():
    rnd = random.Random(89); IV = ivory(); TA = tatami(); INK = plain('ink', (0.055, 0.035, 0.028), 0.9); LR = lacquer('black', (0.018, 0.012, 0.012), 0.4, 0.16); RED = lacquer('red', (0.46, 0.020, 0.014)); AU = metal('gold', (0.90, 0.60, 0.20), 0.25, 0.15); HE = silk('hem', (0.016, 0.026, 0.050), (0.22, 0.19, 0.12), 2.2)
    B.slab('floor', B.OUT.buffer(0.6, quad_segs=12), -0.4, 0.0, IV, 0.002, 1)
    B.sweep('bead', [(0.0, -0.05), (0.02, 0.14), (0.10, 0.24), (0.22, 0.27), (0.34, 0.24), (0.42, 0.12), (0.44, -0.05)], AU, 0.08, 0.0); B.sweep('rim', [(0.40, -0.05), (0.40, 0.42), (0.46, 0.60), (0.60, 0.70), (0.84, 0.72), (1.02, 0.66), (1.12, 0.48), (1.14, 0.10), (1.10, -1.4)], LR, 0.09, 0.0, 4)
    # Drawn on it with a fine brush: grasses, bending all one way.
    q = random.Random(8)
    for i in range(44):
        x = 0.4 + q.gauss(0, 1.0) * 2.6; y0 = -4.9 + q.uniform(-0.3, 0.4); L = q.uniform(1.5, 5.4); bend = q.uniform(0.6, 2.4); P = [(x + bend * t * t, y0 + L * t) for t in [k / 16 for k in range(17)]]; w = q.uniform(0.04, 0.10); poly = Polygon([(a - w * (1 - t / 17), b) for t, (a, b) in enumerate(P)] + [(a + w * (1 - t / 17), b) for t, (a, b) in reversed(list(enumerate(P)))])
        poly = poly.buffer(0).intersection(B.OUT.buffer(-0.5))
        if poly.geom_type == 'Polygon' and poly.area > 0.02: B.slab('inlay', poly, -0.01, 0.004, plain('wash', (0.24, 0.13, 0.06), 0.8) if i % 3 else INK, 0.0, 1)
    moon = Point(6.1, 2.2).buffer(1.55, quad_segs=24); B.slab('inlay', moon, -0.01, 0.0025, plain('moon', (0.78, 0.30, 0.10), 0.6), 0.0, 1)
    # Mats, their borders, a screen along the back, tea, a fan, and a branch in a jar.
    for i, x in enumerate((-15.0, 15.0)): pass
    block('mats', (64, 44, 0.6), (0, 2, -1.75), 0.0, TA)
    for y in (-10.6, 10.0): block('hem', (64, 0.95, 0.64), (0, y, -1.74), 0.03, HE)
    for x in (-19.4, 19.4): block('seam', (0.10, 44, 0.62), (x, 2, -1.75), 0.02, INK)
    SH = paperlight('paper', (1.0, 0.86, 0.66), 0.8); WD = wood('cedar', (0.15, 0.070, 0.028), (0.34, 0.185, 0.085), 1, 0.6, 0)
    block('sill', (64, 0.9, 1.0), (0, 12.9, -1.2), 0.05, WD); block('sheet', (64, 0.1, 9), (0, 13.3, 3.3), 0, SH)
    for x in range(-30, 31, 3): block('bar', (0.22 if x % 12 else 0.7, 0.34, 9), (x, 13.1, 3.3), 0.03, WD)
    for z in (0.8, 2.6, 4.4): block('rail', (64, 0.3, 0.2), (0, 13.1, z), 0.03, WD)
    e = empty('tray', (-16.4, 5.6, -1.4)); lathe('tray', [(0, 0), (3.1, 0), (3.3, 0.35), (3.1, 0.38), (3.0, 0.14), (0, 0.14)], 90, RED, e); CE = Nodes('raku'); c = CE.noise(1.4, 6, 0.65, 0.8); CE.set(Base_Color=CE.mix(CE.ramp(c, 0.35, 0.65), (0.055, 0.10, 0.12), (0.025, 0.035, 0.045)), Roughness=0.22, Coat_Weight=0.6, Normal=CE.bump(c, 0.3, 0.1)); o = lathe('bowl', [(0, 0.2), (0.6, 0.2), (0.7, 0.35), (1.35, 1.0), (1.5, 1.9), (1.42, 1.95), (1.25, 1.1), (0, 0.6)], 90, CE.mat, e, 0.05, 3); o.location = (0.5, 0.3, 0); o = lathe('tea', [(0, 1.45), (1.33, 1.45)], 60, plain('tea', (0.26, 0.36, 0.055), 0.3), e); o.location = (0.5, 0.3, 0)
    for x, y, c in ((-1.4, -1.1, (0.86, 0.40, 0.46)), (-0.4, -1.9, (0.80, 0.74, 0.62))): o = ball('sweet', 0.55, (x, y, 0.5), (1, 1, 0.75), plain('sweet', c, 0.8), e, 4)
    F = empty('fan', (18.8, 8.6, -1.38)); F.rotation_euler[2] = 2.25; rib = silk('leafpaper', (0.55, 0.035, 0.030), (0.86, 0.62, 0.24), 0.9); n = 26
    V = []; Q = []
    for i in range(n + 1): a = -1.15 + 2.3 * i / n; z = 0.16 * (i % 2); V += [(math.cos(a) * 2.5, math.sin(a) * 2.5, 0.06 + z), (math.cos(a) * 6.4, math.sin(a) * 6.4, 0.06 + z * 2.2)]
    raw('fanleaf', V, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], rib, F)
    for i in range(0, n + 1, 2): a = -1.15 + 2.3 * i / n; tube('rib', [(0, 0, 0.1), (math.cos(a) * 2.7, math.sin(a) * 2.7, 0.12)], [0.10, 0.07], 6, WD, F)
    # A mallet for tuning the skin; a plectrum's cloth, folded.
    sheet('cloth', (8, 6), (17.6, -8.4, -1.42), silk('cloth', (0.12, 0.055, 0.17), (0.55, 0.42, 0.60), 0.75), 110, lambda x, y: 0.42 + 0.26 * math.sin(x * 1.1 + 1.8 * noise.noise(Vector((x * 0.4, y * 0.4, 0))) * 2) + 0.2 * noise.noise(Vector((x, y, 2))))
    J = empty('jar', (-18.6, -5.4, -1.45)); lathe('jar', [(0, 0), (0.9, 0), (1.5, 0.8), (1.55, 1.5), (0.8, 2.3), (0.62, 2.6), (0.8, 2.8), (0.62, 2.75), (0.5, 2.4), (0, 2.3)], 80, CE.mat, J, 0.03, 5); BK = wood('bark', (0.030, 0.018, 0.012), (0.085, 0.055, 0.036), 2, 0.9, 0); PK, HT = two('ume', (0.90, 0.30, 0.36), (0.97, 0.80, 0.80), 0.4, 0.6), plain('heart', (0.85, 0.45, 0.10), 0.6)
    for k, end in enumerate(((4.4, 1.6, 4.6), (1.0, 4.6, 5.4), (3.6, -2.8, 4.2))):
        P = catmull([(0, 0, 2.2), (end[0] * 0.35, end[1] * 0.3 + 0.4, 3.6), (end[0] * 0.7, end[1] * 0.72 - 0.3, end[2] - 0.4), end], 6); tube('twig', P, [0.13 - 0.10 * i / len(P) for i in range(len(P))], 8, BK, J)
        for i in range(3, len(P), 2 if fine() else 5): flower(P[i] + Vector((rnd.uniform(-0.2, 0.2), rnd.uniform(-0.2, 0.2), 0.15)), rnd.uniform(0.38, 0.55), PK, HT, rnd.uniform(0, 6), (rnd.uniform(-0.6, 0.6), rnd.uniform(-0.6, 0.6)), 5, J, 0.55, 0.5)

# --- Flower path: the little theatre ------------------------------------------------------------
def path():
    rnd = random.Random(97); CY = wood('cypress', (0.215, 0.105, 0.040), (0.40, 0.215, 0.085), 0.62, 0.55, 0, 1.55); LR = lacquer('black', (0.016, 0.011, 0.012), 0.4, 0.16); RED = lacquer('red', (0.46, 0.020, 0.014)); AU = metal('gold', (0.90, 0.60, 0.20), 0.25, 0.15); WAR = paperlight('lampion', (1.0, 0.36, 0.09), 1.9); ROS = paperlight('rosy', (1.0, 0.10, 0.05), 1.7)
    B.slab('floor', B.OUT.buffer(0.6, quad_segs=12), -0.4, 0.0, CY, 0.002, 1); B.sweep('step', [(0.0, -0.05), (0.02, 0.22), (0.08, 0.30), (0.36, 0.32), (0.42, 0.24), (0.44, -0.05)], AU, 0.08, 0.0); B.sweep('rail', [(0.40, -0.05), (0.40, 0.52), (0.50, 0.66), (0.90, 0.68), (1.02, 0.56), (1.04, -2.2)], RED, 0.10, 0.0, 3)
    for p, n in B.walk(B.OUT.exterior.coords, 2.05): q = p + n * 0.71; lathe('stud', STUD(0.17), 24, AU).location = (q.x, q.y, 0.67)
    # A ring let into the boards where the turning part of the stage is.
    C = Point(2.6, 1.0); ring = lambda a, b: C.buffer(a, quad_segs=32).difference(C.buffer(b, quad_segs=32)); keep = B.OUT.buffer(-0.35)
    for g in (ring(4.75, 4.66), ring(4.45, 4.41)):
        g = g.intersection(keep); [B.slab('inlay', k, -0.02, 0.003, plain('gap', (0.035, 0.016, 0.008), 0.9), 0.0, 1) for k in (g.geoms if hasattr(g, 'geoms') else [g]) if k.area > 0.05]
    # House below: rows of cushions, and the dark.
    CU = [silk('c%d' % i, a, b, 0.8) for i, (a, b) in enumerate((((0.030, 0.035, 0.12), (0.16, 0.19, 0.40)), ((0.22, 0.016, 0.026), (0.55, 0.14, 0.10)), ((0.018, 0.075, 0.075), (0.10, 0.27, 0.23))))]; FL = wood('house', (0.045, 0.020, 0.012), (0.105, 0.050, 0.028), 0.7, 0.6, 0, 2.2); block('house', (70, 44, 0.4), (0, 2, -2.6), 0, FL); room_ = B.OUT.buffer(1.3); i = 0
    for y in (-13.2, -10.6, -8.0, -5.4, -2.8, -0.2, 2.4, 5.0):
        for x in range(-24, 25, 3):
            i += 1
            if y > 6: continue
            c = box(x - 1.15, y - 1.0, x + 1.15, y + 1.0)
            if c.intersects(room_): continue
            o = ball('cushion', 1.0, (x + rnd.uniform(-0.08, 0.08), y, -2.15), (1.18, 1.05, 0.30), CU[(i + int(y)) % 3], None, 4); o.rotation_euler[2] = rnd.uniform(-0.08, 0.08)
            for v in o.data.vertices: v.co.x = math.copysign(abs(v.co.x / 1.18) ** 0.45, v.co.x) * 1.12; v.co.y = math.copysign(abs(v.co.y / 1.05) ** 0.45, v.co.y) * 0.98
    # The curtain at the back in its three colours, a row of lanterns, a painted pine, paper blossom.
    z0 = -2; cols = [plain('curtain%d' % k, c, 0.85, Sheen_Weight=0.3) for k, c in enumerate(((0.016, 0.014, 0.018), (0.48, 0.115, 0.022), (0.020, 0.115, 0.075)))]
    for i in range(20):
        x = -30 + i * 3.0; V = []; F = []; m_ = 14
        for k in range(m_ + 1): u = x + 3.0 * k / m_; y = 11.2 + 0.30 * math.sin(u * 4.19); V += [(u, y, z0), (u, y, 9)]
        raw('curtain', V, [(2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1) for k in range(m_)], cols[i % 3])
    def lampion(at, r, mat):
        e = empty('lampion', at); lathe('skin', [(r * 0.45, -r * 0.95)] + [(r * (0.62 + 0.42 * math.cos(t * math.pi / 2)) + 0.03 * r * (k % 2), r * 0.95 * t) for k, t in enumerate([-1 + 2 * j / 22 for j in range(23)])] + [(r * 0.45, r * 0.95)], 48, mat, e)
        for s in (-1, 1): lathe('capring', [(r * 0.40, -0.08 * r), (r * 0.56, -0.06 * r), (r * 0.56, 0.10 * r), (r * 0.40, 0.12 * r)], 40, LR, e).location[2] = s * r * 1.0
        L = bpy.data.lights.new('lampionlight', 'POINT'); L.color = (1, 0.52, 0.20); L.energy = 230 * r; L.shadow_soft_size = r; o = link(bpy.data.objects.new('lampionlight', L)); o.location = (at[0], at[1] - 0.2, at[2] - r * 1.3)
    x0, y0, x1, y1 = B.OUT.bounds; tube('beam', [(-30, y1 + 1.9, 3.0), (30, y1 + 1.9, 3.0)], 0.16, 12, LR)
    for i in range(9): lampion((-12.6 + i * 3.2, y1 + 1.9, 1.75), 0.82, ROS if i % 2 else WAR)
    for x, y in ((-14.4, y0 + 0.4), (-14.4, y0 + 4.2)): lampion((x - 0.6, y, -0.6), 0.75, WAR)
    PI, PB = plain('pine', (0.030, 0.125, 0.055), 0.8), wood('trunk', (0.055, 0.026, 0.014), (0.15, 0.080, 0.045), 1.6, 0.9, 0)
    tube('trunk', catmull([(-17.8, 8.2, -2), (-16.8, 7.0, 0.6), (-17.8, 5.4, 2.2), (-15.6, 4.2, 3.0)], 8), 0.42, 14, PB)
    for x, y, z, r in ((-18.6, 7.4, 2.0, 1.5), (-15.9, 6.6, 2.4, 1.35), (-18.4, 4.4, 3.0, 1.3), (-15.0, 3.7, 3.2, 1.15)):
        for k in range(5): ball('tuft', r * 0.52, (x + math.cos(k * 1.26) * r * 0.62, y + math.sin(k * 1.26) * r * 0.5, z), (1.15, 1.0, 0.5), PI, None, 3)
    PK = [plain('petal%d' % k, c, 0.9) for k, c in enumerate(((0.95, 0.70, 0.72), (0.92, 0.50, 0.56), (0.96, 0.88, 0.84)))]; q = random.Random(3); near = B.OUT.buffer(0.42)
    for i in range(330 if fine() else 24):
        x, y = q.uniform(-20, 20), q.uniform(-12.5, 10.4)
        if near.contains(Point(x, y)): continue
        z = 0.72 if room_.contains(Point(x, y)) else -1.75; r = q.uniform(0.16, 0.30); o = raw('petal', [(0, -r, 0), (r * 0.7, 0, 0.06), (r * 0.35, r * 0.8, 0.10), (0, r * 0.62, 0.05), (-r * 0.35, r * 0.8, 0.10), (-r * 0.7, 0, 0.06)], [(0, 1, 2, 3, 4, 5)], PK[i % 3]); o.location = (x, y, z); o.rotation_euler = (q.uniform(-0.5, 0.5), q.uniform(-0.5, 0.5), q.uniform(0, 6.3))

BUILD = {'drum': drum, 'plectrum': plectrum, 'path': path}
