"""The cast: a restorer's tool, and the things lost in the piano. Every function builds one file's worth of parts.
Empties are the moving parts; bake.py turns each into one mesh whose origin is the pivot."""
import os, sys
if os.environ.get('CAST_PY'): sys.path.append(os.environ['CAST_PY'])
from character_tools import *
TMP = os.environ.get('CAST_TMP', '/tmp')

X90, Y90 = Matrix.Rotation(math.pi / 2, 4, 'X'), Matrix.Rotation(math.pi / 2, 4, 'Y')
def put(o, M):
    for x in (o if isinstance(o, (list, tuple)) else [o]): x.matrix_basis = M @ x.matrix_basis
    return o
def at(x, y, z): return Matrix.Translation((x, y, z))
def rot(a, axis): return Matrix.Rotation(math.radians(a), 4, axis)
def round_off(pts, n=5): return [(max(0, p.x), p.y) for p in catmull([(r, z, 0) for r, z in pts], n)]

# --- The player ------------------------------------------------------------------------------------

def iris(name):
    """A camera lens for an eye: black well, a warm ring of coated glass, one cold bloom."""
    m = Nodes(name); s = m.xyz(); d = m.math('SQRT', m.math('ADD', m.math('MULTIPLY', s[0], s[0]), m.math('MULTIPLY', s[1], s[1])))
    ang = m.math('ARCTAN2', s[1], s[0]); streak = m.noise(3, 4, 0.7, 0, m.map((14, 14, 14)))
    blades = m.math('PINGPONG', m.math('MULTIPLY', ang, 9 / math.tau), 0.5)
    ring = m.math('MULTIPLY', m.ramp(d, 0.095, 0.115), m.ramp(d, 0.185, 0.215, 1, 0))
    amber = m.mix(m.ramp(d, 0.10, 0.20), (1.0, 0.56, 0.12), (0.62, 0.13, 0.02)); amber = m.mix(m.ramp(blades, 0.0, 0.09, 0.6, 0), amber, (0.12, 0.02, 0.005)); amber = m.mix(m.ramp(streak, 0.5, 0.7, 0, 0.35), amber, (1, 0.8, 0.4))
    base = m.mix(ring, (0.006, 0.007, 0.012), amber); base = m.mix(m.math('MULTIPLY', m.ramp(d, 0.215, 0.235), 0.6), base, (0.03, 0.07, 0.12))
    # A painted glint, up and to one side, for when no lamp obliges.
    def spot(x, y, r):
        a, b = m.math('SUBTRACT', s[0], x), m.math('SUBTRACT', s[1], y); return m.ramp(m.math('SQRT', m.math('ADD', m.math('MULTIPLY', a, a), m.math('MULTIPLY', b, b))), r * 0.75, r, 1, 0)
    base = m.mix(m.math('MAXIMUM', spot(-0.085, 0.095, 0.048), m.math('MULTIPLY', spot(0.085, -0.09, 0.022), 0.7)), base, (1, 0.97, 0.9))
    m.set(Base_Color=base, Roughness=0.05); return m.mat

def tuner():
    root = empty('root'); B = brass('brass', wear=0.55); B2 = brass('brass2', rough=0.2, tarnish=0.25, wear=0.6); C = metal('copper', COPPER, 0.24, (0.02, 0.008, 0.005), 1.0, 0.5, tarnish=0.5, brush=(60, 1, 1)).mat
    S = steel('steel'); P = metal('pin', (0.30, 0.34, 0.42), 0.26, (0.03, 0.018, 0.012), wear=0.55, tarnish=0.6).mat; F = felt('felt'); E = metal('edge', (0.40, 0.23, 0.075), 0.3, tarnish=0.7, wear=0.3).mat
    foot = empty('foot', (0, 0, 0), root)
    th = [(0, 0), (0.05, 0.006), (0.095, 0.045), (0.125, 0.10)]
    for i in range(6): z = 0.115 + i * 0.043; th += [(0.168, z), (0.168, z + 0.014), (0.137, z + 0.024), (0.137, z + 0.034)]
    lathe('shaft', th + [(0.15, 0.38), (0.15, 0.5), (0, 0.5)], 28, P, foot)
    lathe('bush', [(0.15, 0.36), (0.25, 0.365), (0.265, 0.38), (0.265, 0.42), (0.25, 0.435), (0.14, 0.44)], 32, F, foot)
    body = empty('body', (0, 0, 0.44), root); H = 0.55 - 0.44; AX = 0.96 - 0.44
    # The yoke: a cross bar on the pin and a cheek either side of the reel.
    lathe('boss', [(0.0, -0.005), (0.21, -0.005), (0.235, 0.015), (0.235, 0.05), (0.21, 0.07), (0, 0.07)], 32, B, body)
    block('bar', (0.98, 0.30, 0.15), (0, 0, H - 0.01), 0.035, B, body)
    for s in (-1, 1):
        g = [(-0.17, -0.06), (0.17, -0.06), (0.165, 0.18)] + [(math.cos(a) * 0.15, AX + math.sin(a) * 0.15) for a in [math.pi * i / 10 for i in range(11)]] + [(-0.165, 0.18)]
        c = plate('cheek', g, 0.075, 0.02, B, body); put(c, at(s * 0.4775 - 0.0375, 0, 0) @ rot(90, 'Z') @ X90)
        cap = lathe('nut', [(0, 0.075), (0.05, 0.075), (0.085, 0.05), (0.095, 0.02), (0.095, 0), (0, 0)], 6, S, body); put(cap, at(s * 0.512, 0, AX) @ rot(s * 90, 'Y'))
        slot = lathe('washer', [(0.13, 0), (0.13, 0.015), (0.115, 0.022), (0, 0.022)], 24, S, body); put(slot, at(s * 0.51, 0, AX) @ rot(s * 90, 'Y'))
        for y in (-0.1, 0.1): q = ball('screw', 0.034, (s * 0.515, y, 0.1), (0.6, 1, 1), S, body, 2)
        # Arms: straight out, at string height, a nozzle on each.
        arm = empty('arm' + 'RL'[s > 0], (s * 0.50, 0, H), body)
        a = lathe('sleeve', [(0, -0.02), (0.135, -0.02), (0.145, 0.0), (0.145, 0.05), (0.125, 0.07), (0.088, 0.09), (0.082, 0.27), (0.10, 0.285), (0.10, 0.31), (0.085, 0.32)], 24, B2, arm); put(a, rot(s * 90, 'Y'))
        n = lathe('nozzle', [(0.08, 0.31), (0.115, 0.325), (0.155, 0.40), (0.165, 0.455), (0.158, 0.478), (0.13, 0.48), (0.105, 0.44), (0.05, 0.36), (0, 0.35)], 24, S, arm); put(n, rot(s * 90, 'Y'))
        for k in range(5): r = lathe('wrap', [(0.082, 0), (0.102, 0.009), (0.102, 0.023), (0.082, 0.032)], 20, C, arm); put(r, rot(s * 90, 'Y') @ at(0, 0, 0.105 + k * 0.032))
        w = lathe('wire', [(0, 0.35), (0.036, 0.35), (0.036, 0.505), (0.02, 0.52), (0, 0.522)], 10, C, arm); put(w, rot(s * 90, 'Y'))
    reel = empty('reel', (0, 0, AX), body); R = 0.40; n = 7; W = 0.315
    prof = []
    for i in range(n):
        x0 = -W + 2 * W * i / n; p = 2 * W / n; r = R - 0.075 + (0.012 if i % 3 == 1 else 0)
        prof += [(r - 0.07, x0), (r - 0.012, x0 + p * 0.2), (r, x0 + p * 0.5), (r - 0.012, x0 + p * 0.8)]
    put(lathe('coil', prof + [(R - 0.11, W)], 40, C, reel), Y90)
    for s in (-1, 1):
        f = lathe('flange', [(R - 0.10, -0.022), (R - 0.03, -0.026), (R + 0.008, -0.026), (R + 0.022, -0.012), (R + 0.022, 0.012), (R + 0.008, 0.026), (R - 0.03, 0.026), (R - 0.045, 0.012), (R - 0.10, 0.012)], 48, E, reel); put(f, at(s * (W + 0.03), 0, 0) @ Y90)
        for k in range(8): a = math.tau * k / 8; ball('stud', 0.028, (s * (W + 0.045), math.cos(a) * (R - 0.075), math.sin(a) * (R - 0.075)), (0.8, 1, 1), S, reel, 1)
        put(lathe('hub', [(0.30, 0), (0.30, 0.02), (0.10, 0.03), (0, 0.03)], 32, B, reel), at(s * (W + 0.02), 0, 0) @ rot(s * 90, 'Y'))
    for a in (0, 180): t = block('peg', (0.12, 0.05, 0.05), (0, 0, 0), 0.012, S, reel); put(t, rot(a, 'X') @ at(W - 0.03, 0, R - 0.03) )
    # The face. The housing hangs off the yoke in front of the reel and looks slightly up.
    lens = empty('lens', (0, -0.30, 0.90 - 0.44), body); T = rot(62, 'X')
    put(lathe('barrel', [(0, -0.06), (0.20, -0.06), (0.235, -0.03), (0.245, 0.10), (0.285, 0.13), (0.305, 0.15), (0.305, 0.25), (0.29, 0.275), (0.262, 0.28), (0.25, 0.255), (0.245, 0.20), (0, 0.20)], 48, B, lens), T)
    for i in range(24): a = math.tau * i / 24; put(block('knurl', (0.022, 0.026, 0.075), (0, 0, 0), 0.007, B, lens, 1), T @ rot(math.degrees(a), 'Z') @ at(0.306, 0, 0.20))
    put(lathe('glass', [(0.25, 0.20), (0.248, 0.235)] + [(0.248 * math.cos(a), 0.235 + 0.10 * math.sin(a)) for a in [math.pi / 2 * i / 7 for i in range(1, 8)]], 40, iris('iris'), lens), T)
    # A brow, so it looks at things rather than just pointing at them.
    arc = [math.radians(18 + 144 * i / 14) for i in range(15)]
    rings = []
    for a in arc:
        e = math.sin((a - arc[0]) / (arc[-1] - arc[0]) * math.pi) ** 0.6; c, q = math.cos(a), math.sin(a); L = 0.29 + 0.15 * e
        rings.append([(c * 0.316, q * 0.316, 0.10), (c * 0.316, q * 0.316, L), (c * 0.328, q * 0.328, L + 0.012), (c * 0.345, q * 0.345, L), (c * 0.345, q * 0.345, 0.10)])
    put(loft('brow', rings, B2, lens), T)
    block('neck', (0.13, 0.17, 0.12), (0, 0.10, -0.33), 0.03, B, lens)
    # A stray end of wire it never tucked in.
    tail = [(0.20, 0.17, 0.0), (0.21, 0.33, 0.12), (0.18, 0.46, 0.34), (0.15, 0.47, 0.56), (0.13, 0.40, 0.70), (0.12, 0.29, 0.73), (0.13, 0.23, 0.65), (0.15, 0.27, 0.58), (0.16, 0.33, 0.61)]
    tube('tail', catmull(tail, 5), 0.03, 8, C, body)
    return root

# --- Things lost in the piano ------------------------------------------------------------------------

def dimpled(name):
    m = metal(name, SILVER, 0.24, (0.035, 0.028, 0.026), 0.95, 0.5, tarnish=0.6)
    s = m.xyz(); a = m.math('ARCTAN2', s[1], s[0]); v = m.math('DIVIDE', m.math('SUBTRACT', s[2], 0.30), 0.108); row = m.math('FLOOR', v)
    # Rows of pits, staggered, with fewer to a row as the cap closes in.
    dots = None
    for lo, hi, n in ((0, 3, 24), (3, 5, 20), (5, 6, 15)):
        u = m.math('ADD', m.math('MULTIPLY', a, n / math.tau), m.math('MULTIPLY', row, 0.5)); fu = m.math('SUBTRACT', m.math('FRACT', u), 0.5); fv = m.math('SUBTRACT', m.math('FRACT', v), 0.5)
        d = m.math('SQRT', m.math('ADD', m.math('MULTIPLY', fu, fu), m.math('MULTIPLY', fv, fv))); k = m.math('MULTIPLY', m.ramp(d, 0.20, 0.42, 1, 0), m.math('MULTIPLY', m.math('GREATER_THAN', row, lo - 0.5), m.math('LESS_THAN', row, hi - 0.5)))
        dots = m.math('ADD', dots, k) if dots else k
    r = m.math('SQRT', m.math('ADD', m.math('MULTIPLY', s[0], s[0]), m.math('MULTIPLY', s[1], s[1]))); c = m.cells(8.5, None, 'F1', rand=0.35); top = m.math('MULTIPLY', m.ramp(c, 0.30, 0.48, 1, 0), m.math('MULTIPLY', m.ramp(r, 0.33, 0.36, 1, 0), m.ramp(s[2], 0.92, 0.96)))
    dots = m.math('MAXIMUM', dots, top)
    # A band of leaves chased round the bottom.
    wob = m.math('PINGPONG', m.math('MULTIPLY', a, 22 / math.tau), 0.5); band = m.math('MULTIPLY', m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', m.math('ABSOLUTE', m.math('SUBTRACT', s[2], 0.185)), m.math('MULTIPLY', wob, 0.10))), 0.006, 0.02, 1, 0), m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', s[2], 0.185)), 0.055, 0.065, 1, 0))
    inside = m.math('MULTIPLY', m.ramp(r, 0.50, 0.515, 1, 0), m.ramp(s[2], 0.05, 0.12)); cut = m.math('MAXIMUM', dots, band)
    b = m.b.inputs['Base Color'].links[0].from_socket; g = m.b.inputs['Roughness'].links[0].from_socket; n = m.b.inputs['Normal'].links[0].from_socket
    m.set(Base_Color=m.mix(m.math('MULTIPLY', cut, 0.82), b, (0.055, 0.045, 0.045)), Roughness=m.mix(m.math('MULTIPLY', cut, 0.7), g, 0.6), Normal=m.bump(m.math('SUBTRACT', 1.0, cut), 1.0, 0.05, n))
    return m.mat

def pin_leg(name, steelm, bead, parent, reach=1.0):
    """A dressmaker's pin, bent twice. Runs out along -Y from the hip."""
    p = catmull([(0, 0.10, -0.02), (0, -0.05, 0.02), (0, -0.24 * reach, 0.20), (0, -0.36 * reach, 0.21), (0, -0.46 * reach, 0.05), (0, -0.52 * reach, -0.30)], 5)
    tube(name, p, 0.046, 8, steelm, parent); ball(name + 'b', 0.125, (0, -0.525 * reach, -0.315), mat=bead, parent=parent, sub=3)

def thimble():
    root = empty('root'); S = dimpled('silver'); P = steel('pinsteel', rough=0.22, tarnish=0.3); red = glassy('red', (0.62, 0.012, 0.018)); cream = glassy('cream', (0.78, 0.66, 0.44)); K = cork('cork'); dark = metal('sooty', tint(SILVER, 0.4), 0.45, tarnish=0.8).mat
    lathe('pad', [(0, 0.36), (0.36, 0.36), (0.40, 0.39), (0.40, 0.50), (0.36, 0.54), (0, 0.55)], 28, K, root, 0.02, 4)
    cup = empty('cup', (0, 0, 0.60), root)
    outer = [(0.575, 0.0), (0.605, 0.012), (0.615, 0.04), (0.605, 0.07), (0.575, 0.085), (0.565, 0.10), (0.555, 0.26), (0.572, 0.272), (0.572, 0.292), (0.548, 0.305), (0.535, 0.45), (0.512, 0.62), (0.482, 0.80), (0.455, 0.89), (0.40, 0.965), (0.30, 1.01), (0.15, 1.032), (0, 1.036)]
    inner = [(0.0, 0.93), (0.25, 0.91), (0.37, 0.86), (0.43, 0.74), (0.49, 0.45), (0.52, 0.10), (0.545, 0.01), (0.575, 0.0)]
    T = rot(-20, 'X') @ at(0, 0.02, -0.30); c = put(lathe('silver', outer, 48, S, cup, 0.03, 11), T); i = put(lathe('inside', inner[:-1] + [(0.575, 0.0)], 32, dark, cup, 0.02, 11), T)
    # One real dent, from the day it was trodden on.
    for o in (c, i):
        for v in o.data.vertices:
            d = (v.co - Vector((0.42, -0.36, 0.62))).length; k = max(0, 1 - d / 0.42); k = k * k * (3 - 2 * k); v.co += Vector((-0.72, 0.62, 0.0)) * 0.15 * k
    for i in range(6):
        a = math.radians((38, 90, 142, 218, 270, 322)[i]); leg = empty(f'leg{i}', (math.sin(a) * 0.37, -math.cos(a) * 0.37, 0.44), root); leg.rotation_euler[2] = a
        pin_leg('pin', P, cream if i == 4 else red, leg, (1.08, 0.98, 1.05, 1.0, 1.1, 0.97)[i])
    return root

def velvet(name, color=(0.40, 0.007, 0.017)):
    """Crimson pile, black where it is creased and threadbare where a sewing box has rubbed it."""
    m = Nodes(name); a, b, f = m.noise(3.2, 5, 0.6), m.noise(11, 5, 0.7), m.noise(60, 3, 0.8)
    weave = m.math('MULTIPLY', m.math('PINGPONG', m.math('MULTIPLY', m.xyz()[2], 34), 0.5), m.math('PINGPONG', m.math('MULTIPLY', m.math('ARCTAN2', m.xyz()[1], m.xyz()[0]), 22), 0.5))
    bare = m.ramp(m.math('ADD', a, m.math('MULTIPLY', b, 0.35)), 0.70, 0.86, 0, 0.75); deep = m.ramp(m.crease(0.30), 0.35, 0.95, 0.92, 0)
    base = m.mix(m.ramp(b, 0.3, 0.7), tint(color, 0.62), tint(color, 1.25)); base = m.mix(bare, base, (0.42, 0.11, 0.065)); base = m.mix(deep, base, (0.035, 0.002, 0.004))
    m.set(Base_Color=base, Roughness=m.mix(bare, 0.92, 0.78), Normal=m.bump(m.math('MULTIPLY', weave, bare), 0.9, 0.03, m.bump(f, 0.5, 0.02, m.bump(a, 0.35, 0.08))))
    return m.mat

LOBES = 8
def tomato(a, up, r=0.95, h=1.08):
    """A point on the stuffed shape: `up` 0 at the floor's middle to 1 at the crown. Thread has pulled it in at eight places."""
    t = math.pi * (up - 0.5); c = max(0.0, math.cos(t)) ** 0.72; pulled = 1 - 0.17 * (0.5 + 0.5 * math.cos(a * LOBES)) ** 5 * min(1, c * 1.6)
    z = h * (0.5 + 0.5 * math.sin(t)) - 0.17 * math.exp(-(c / 0.30) ** 2) * (up > 0.5)
    return Vector((math.sin(a) * r * c * pulled, -math.cos(a) * r * c * pulled, z))

def cushion():
    """The tomato every sewing box had, with its strawberry of emery on a cord. Two jet-headed pins in front, and it is looking at you."""
    root = empty('root'); V = velvet('velvet'); P = steel('pinsteel', rough=0.2, tarnish=0.25); pearl = glassy('pearl', (0.86, 0.80, 0.68)); jet = glassy('jet', (0.012, 0.010, 0.012), 0.05); thread = felt('thread', (0.30, 0.17, 0.045)); leaf = felt('leaf', (0.115, 0.135, 0.035)); red = felt('berry', (0.55, 0.05, 0.03)); body = empty('body', (0, 0, 0), root)
    n, m = 96, 34; loft('velvet', [[tomato(math.tau * i / n, 0.02 + 0.96 * k / m) for i in range(n)] for k in range(m + 1)], V, body)
    for k in range(LOBES): tube('thread', [tomato(math.tau * k / LOBES, 0.06 + 0.88 * i / 22) * 1.012 + Vector((0, 0, 0.004)) for i in range(23)], 0.021, 8, thread, body)
    # A felt star for leaves, faded and curling at the points.
    star = lambda a: 0.23 + 0.40 * abs(math.cos(a * 3)) ** 2.6
    rings = []
    for k in range(9):
        ring = []
        for i in range(96):
            a = math.tau * i / 96; d = star(a) * k / 8 + 0.004; q = min(1, d / 0.92); up = 0.5 + math.acos(min(1, (d / 0.95) ** (1 / 0.72))) / math.pi; s = tomato(math.pi / LOBES + a, up); ring.append(Vector((math.sin(a) * d, -math.cos(a) * d, max(s.z, 0.90 if d < 0.2 else 0) + 0.035 + 0.16 * (d / 0.62) ** 5 * (0.6 + 0.4 * math.sin(i * 1.7 // 1)))))
        rings.append(ring)
    o = loft('leaf', rings, leaf, body); md = o.modifiers.new('t', 'SOLIDIFY'); md.thickness = 0.035
    tube('stalk', catmull([(0, 0, 0.90), (0.01, 0.02, 1.02), (0.05, 0.03, 1.12)], 4), 0.045, 10, leaf, body)
    for i in range(8):
        a = math.tau * (i + 0.5) / 8; at_ = tomato(a, 0.75); p = empty(f'pin{i}', at_, body); p.rotation_euler[2] = a; out = Vector((0, -0.78, 0.62)).normalized()
        tube('pin', [out * -0.12, out * 0.20, out * 0.47], 0.027, 8, P, p); ball('pearl', 0.092, out * 0.50, mat=pearl, parent=p, sub=3)
    for x in (-0.20, 0.20):
        q = tomato(math.asin(x / 0.95), 0.645); tube('pinshaft', [q * 0.94, q + Vector((x * 0.12, -0.08, 0.05))], 0.03, 8, P, body); ball('jet', 0.105, q + Vector((x * 0.14, -0.10, 0.06)), mat=jet, parent=body, sub=3)
    tail = empty('tail', (0, 0.86, 0.40), root); tube('cord', catmull([(0, -0.08, 0.06), (0, 0.10, -0.06), (0.03, 0.26, -0.27), (0, 0.44, -0.26)], 6), 0.026, 8, thread, tail)
    b = lathe('berry', [(0, -0.30), (0.07, -0.27), (0.15, -0.14), (0.20, 0.02), (0.185, 0.12), (0.10, 0.18), (0, 0.19)], 28, red, tail, 0.012, 5); put(b, at(0, 0.62, -0.20) @ rot(82, 'X'))
    c = lathe('berrycap', [(0.215, 0.09), (0.20, 0.135), (0.11, 0.20), (0, 0.215)], 12, leaf, tail, 0.03, 8); put(c, at(0, 0.62, -0.20) @ rot(82, 'X'))
    return root

def bits():
    """Loose parts, each at its own origin."""
    root = empty('bits'); L = metal('lead', (0.30, 0.31, 0.34), 0.5, (0.05, 0.05, 0.055), 0.8, 0.25, 0.9, 3.0, tarnish=0.35).mat; S = steel('bitsteel'); B = brass('bitbrass'); C = metal('bitcopper', COPPER, 0.25).mat
    shot = empty('shot', parent=root); o = ball('lead', 0.2, mat=L, parent=shot, sub=3); rnd = random.Random(4)
    for _ in range(7):
        d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized(); cut = rnd.uniform(0.172, 0.188)
        for v in o.data.vertices:
            h = v.co.dot(d)
            if h > cut: v.co -= d * (h - cut)
    pin = empty('pin', parent=root); tube('p', catmull([(0, 0.55, 0), (0.0, 0.2, 0.0), (0.03, -0.15, 0), (0.0, -0.5, 0)], 4) + [Vector((-0.01, -0.62, 0))], [0.036] * 13 + [0.004], 8, S, pin); ball('h', 0.098, (0, 0.56, 0), mat=glassy('bitred', (0.62, 0.012, 0.018)), parent=pin, sub=3)
    spring = empty('spring', parent=root); N = 72; pts = [(math.cos(i / N * math.tau * 5) * 0.17, math.sin(i / N * math.tau * 5) * 0.17, (i / N - 0.5) * 0.62 + (0.05 if i > 60 else 0)) for i in range(N + 1)]; put(tube('s', pts, 0.03, 6, S, spring), X90)
    g = empty('gear', parent=root); gear('g', 0.36, 14, 0.09, B, g, 0.26, 4)
    sc = empty('screwbit', parent=root); pr = [(0, 0.17), (0.12, 0.165), (0.17, 0.13), (0.18, 0.09), (0.07, 0.06)]
    for i in range(6): z = 0.04 - i * 0.062; pr += [(0.085, z), (0.055, z - 0.03)]
    o = lathe('sc', pr + [(0, -0.40)], 20, S, sc); block('slot', (0.30, 0.045, 0.03), (0, 0, 0.162), 0, plain('slotdark', (0.01, 0.008, 0.007), 0.8), sc); [put(k, X90) for k in sc.children]
    ch = empty('chip', parent=root); rnd = random.Random(9); a = [(-0.10, -0.42), (0.03, -0.50), (0.11, -0.28), (0.15, 0.05), (0.08, 0.20), (0.10, 0.46), (0.0, 0.33), (-0.04, 0.50), (-0.09, 0.26), (-0.14, 0.10)]
    o = plate('ch', a, 0.07, 0.008, walnut('bitwalnut', 1, wear=-0.6, light=(0.46, 0.20, 0.07)), ch, 1); o.location.z = -0.035
    for v in o.data.vertices: v.co.z += 0.10 * v.co.y ** 2 + v.co.x * 0.12
    hk = empty('hook', parent=root); ring = [(math.cos(math.tau * i / 20) * 0.085, 0.0 + math.sin(math.tau * i / 20) * 0.085, 0) for i in range(21)]; tube('eye', ring, 0.034, 8, B, hk, False)
    p = catmull([(0, -0.07, 0), (0, -0.26, 0), (0, -0.40, -0.01), (0, -0.50, -0.09), (0, -0.48, -0.20), (0, -0.40, -0.25)], 5); n = len(p); tube('claw', p, [0.045 if i < n * 0.65 else 0.045 * (1 - (i / (n - 1) - 0.65) / 0.35) + 0.004 for i in range(n)], 10, B, hk)
    put(lathe('col', [(0.045, 0), (0.07, 0.008), (0.07, 0.05), (0.045, 0.058)], 14, C, hk), at(0, -0.10, 0) @ X90)
    return root

def cats_eye_image(path, H=640):
    """What you'd see looking into a cat's-eye from every direction at once: march a slanted ray through twisted vanes, bubbles and tinted glass."""
    import numpy as np
    from PIL import Image, ImageFilter
    W = 2 * H; lat = (0.5 - (np.arange(H) + 0.5) / H) * np.pi; lon = ((np.arange(W) + 0.5) / W - 0.5) * 2 * np.pi; lon, lat = np.meshgrid(lon, lat)
    n = np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], -1).astype(np.float32); e = np.stack([-np.sin(lon), np.cos(lon), np.zeros_like(lon)], -1).astype(np.float32)
    slant = np.radians(24) * np.cos(lat)[..., None]; ray = -np.cos(slant) * n + np.sin(slant) * e
    col = np.zeros((H, W, 3), np.float32); left = np.ones((H, W), np.float32); tint_ = np.array([1.35, 0.42, 0.55], np.float32)
    vanes = [((0.02, 0.17, 0.62), (0.45, 0.80, 0.95)), ((0.86, 0.84, 0.74), (0.75, 0.10, 0.04)), ((0.01, 0.42, 0.36), (0.90, 0.72, 0.16))]
    rs = np.random.RandomState(7); bub = [(v / np.linalg.norm(v) * rs.uniform(0.55, 0.9), rs.uniform(0.018, 0.05)) for v in rs.normal(size=(22, 3))]
    jit = rs.uniform(0, 1.88 / 89, (H, W)).astype(np.float32)  # so the marching steps blur into glass instead of showing as teeth
    for step, t in enumerate(np.linspace(0.02, 1.9, 90, dtype=np.float32)):
        t = t + jit; p = n + ray * t[..., None]; r = np.sqrt((p * p).sum(-1)); live = (r < 0.985) & (left > 0.02); fade = np.exp(-tint_ * t[..., None] * 0.55)
        for c, rad in bub:
            if step > 36: break
            d = np.sqrt(((p - c.astype(np.float32)) ** 2).sum(-1)); hit = live & (d < rad); rimmed = np.clip((d / rad - 0.35) / 0.5, 0, 1)[..., None]; a = 0.45 * hit
            col += (left * a)[..., None] * (rimmed * np.array([0.85, 0.95, 0.95]) + (1 - rimmed) * np.array([0.05, 0.12, 0.12])) * fade; left = left * (1 - a)
        z = p[..., 2]; reach = 0.80 * np.sqrt(np.clip(1 - (z / 0.94) ** 2, 0, 1)) + 1e-4
        for k, (c1, c2) in enumerate(vanes):
            a = np.pi * k / 3 + 1.9 * z; x, y = p[..., 0] * np.cos(a) + p[..., 1] * np.sin(a), -p[..., 0] * np.sin(a) + p[..., 1] * np.cos(a); y = y - 0.13 * np.sin(x * 5.0 + k)
            hit = live & (np.abs(y) < 0.034) & (np.abs(x) < reach); q = np.abs(x) / reach; st = 0.5 + 0.5 * np.sin(q * 15 + 2.2 * np.sin(z * 4 + k)); st = np.clip((st - 0.55) * 5, 0, 1)[..., None]
            c = np.array(c1) * (1 - st) + np.array(c2) * st; c = c * (0.62 + 0.38 * np.sin(z * 23 + q * 9 + k * 2))[..., None] ** 0.35; a = 0.9 * hit
            col += (left * a)[..., None] * c * fade * 1.25; left = left * (1 - a)
    glow = 0.5 + 0.5 * np.clip(n @ np.array([-0.3, 0.2, 0.9], np.float32), 0, 1)
    col += left[..., None] * np.array([0.035, 0.115, 0.105]) * glow[..., None]
    c = np.clip(col, 0, 1); Image.fromarray((np.where(c < 0.0031, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.9)).save(path)

def marble():
    root = empty('ball'); path = os.path.join(TMP, 'cats_eye.png'); cats_eye_image(path)
    m = Nodes('catseye'); x = m.xyz(); uv = m.add('ShaderNodeCombineXYZ'); R = 0.75
    m.put(uv.inputs[0], m.math('ADD', m.math('DIVIDE', m.math('ARCTAN2', x[1], x[0]), math.tau), 0.5)); m.put(uv.inputs[1], m.math('ADD', m.math('DIVIDE', m.math('ARCSINE', m.math('MAXIMUM', -1.0, m.math('MINIMUM', 1.0, m.math('DIVIDE', x[2], R)))), math.pi), 0.5))
    base = m.image(path, uv.outputs[0], False)
    # Playground damage: little shell-shaped chips, and a haze of scuffs round them.
    c = m.cells(2.1); near = m.ramp(c, 0.09, 0.15, 1, 0); chip = m.math('MULTIPLY', near, m.ramp(m.noise(5, 3), 0.42, 0.5)); shell = m.math('SINE', m.math('MULTIPLY', c, 170))
    scuff = m.math('MULTIPLY', m.ramp(m.noise(17, 5, 0.85, 0, m.map((1, 1, 9), (0.7, 0.3, 0))), 0.56, 0.66), m.ramp(m.noise(1.6, 4), 0.45, 0.62))
    base = m.mix(m.math('MULTIPLY', scuff, 0.22), base, (0.55, 0.6, 0.58)); base = m.mix(m.math('MULTIPLY', chip, 0.7), base, (0.62, 0.70, 0.66))
    n = m.bump(m.math('SUBTRACT', 1.0, chip), 1.0, 0.04); n = m.bump(m.math('MULTIPLY', chip, shell), 0.5, 0.02, n); n = m.bump(scuff, 0.12, 0.01, n)
    m.set(Base_Color=base, Roughness=m.mix(chip, m.ramp(scuff, 0, 1, 0.045, 0.34), 0.42), Normal=n); ball('glass', R, mat=m.mat, parent=root, sub=5)
    return root

def scissors():
    """Stands on its points, bows for eyes. Drawn shut; bladeL is the one whose point steps to its left (+X)."""
    root = empty('root'); S = steel('shear', tarnish=0.55, wear=0.6); G = metal('ground', (0.80, 0.80, 0.79), 0.16, (0.05, 0.03, 0.02), 0.5, 0.4, tarnish=0.18, brush=(1, 1, 40)).mat; J = painted('japan', (0.012, 0.010, 0.011), wear=0.60); B = brass('sbrass'); PZ = 1.75
    for s in (1, -1):
        b = empty('blade' + 'LR'[s < 0], (0, 0, PZ), root); y = 0.085 * s; f = s  # f: which way this half's outer face looks
        def ring(z, inner, outer, thick, lip):
            # Flat against its partner; the outer face falls away to the cutting edge.
            w = outer - inner; xs = [(inner, 0), (outer, 0), (outer, thick * 0.75), (outer - w * 0.12, thick), (inner + w * lip, thick), (inner, thick * 0.12)]
            return [(s * x, -f * (0.004 + d), z - PZ) for x, d in xs]
        st = [(0.0, -0.035, 0.03, 0.05, 0.5), (0.10, -0.06, 0.09, 0.09, 0.5), (0.45, -0.09, 0.19, 0.13, 0.48), (0.95, -0.11, 0.28, 0.155, 0.46), (1.35, -0.12, 0.33, 0.165, 0.42), (1.50, -0.16, 0.335, 0.165, 0.25), (1.75, -0.25, 0.30, 0.165, 0.12), (1.95, -0.29, 0.22, 0.165, 0.12), (2.15, -0.33, 0.10, 0.165, 0.12)]
        o = loft('blade', [ring(*r) for r in st], S, b, angle=22); o.data.materials.append(G)
        for p in o.data.polygons:
            c = sum((o.data.vertices[i].co for i in p.vertices), Vector()) / len(p.vertices)
            if c.z + PZ < 1.45 and len(p.vertices) == 4 and p.index % 6 == 4: p.material_index = 1
        # The bows: one for a thumb, one for three fingers.
        rx, rz, cx, cz = (0.36, 0.42, -0.46, 2.90) if s > 0 else (0.41, 0.53, -0.50, 2.86); yy = -f * 0.085; tilt = 0.28
        P = []
        for i in range(37):
            a = math.tau * i / 36; ex, ez = math.cos(a) * rx, math.sin(a) * rz; P.append((s * (cx + ex * math.cos(tilt) - ez * math.sin(tilt)), yy, cz + ex * math.sin(tilt) + ez * math.cos(tilt) - PZ))
        tube('bow', P, [0.115 + 0.03 * max(0, -math.sin(math.tau * i / 36 + 0.6)) for i in range(37)], 14, J, b, False)
        e = min(P[:-1], key=lambda q: math.hypot(q[0] + s * 0.05, q[2] - 0.2)); e = Vector(e); a = Vector((s * -0.10, yy, 2.0 - PZ)); sh = catmull([a, a.lerp(e, 0.45) + Vector((s * 0.03, 0, 0)), e, e.lerp(Vector((s * cx, yy, cz - PZ)), 0.06)], 6); k = len(sh); tube('shank', sh, [0.205 - 0.085 * (i / (k - 1)) ** 1.3 for i in range(k)], 14, J, b)
        c = lathe('collar', [(0.18, 0), (0.225, 0.02), (0.225, 0.07), (0.18, 0.09)], 20, B, b); put(c, at(s * -0.095, yy, 1.98 - PZ) @ rot(s * -12, 'Y'))
    sc = empty('screw', (0, 0, PZ), root); put(lathe('head', [(0, -0.30), (0.12, -0.30), (0.185, -0.275), (0.21, -0.235), (0.21, -0.17), (0.0, -0.17)], 32, B, sc), Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Scale(-1, 4, (0, 0, 1)))
    slot = block('slot', (0.37, 0.05, 0.052), (0, -0.292, 0), 0, plain('slot', (0.012, 0.009, 0.008), 0.8), sc); slot.rotation_euler[1] = 0.5
    put(lathe('nut', [(0, 0.29), (0.13, 0.29), (0.18, 0.26), (0.19, 0.17), (0, 0.17)], 6, S, sc), rot(-90, 'X'))
    return root

# --- The finale --------------------------------------------------------------------------------------

def scale_image(path):
    """The tempo plate's engraving, white on black. One unit is 400 pixels; it covers u -0.6..0.6 and v 0..4.6."""
    from PIL import Image, ImageDraw, ImageFont
    W, H, U = 480, 1840, 400; i = Image.new('L', (W, H), 0); d = ImageDraw.Draw(i)
    serif = next(p for p in ('/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf') if os.path.exists(p)); F = lambda n: ImageFont.truetype(serif, n)
    X, Y = lambda u: W / 2 + u * U, lambda v: H - v * U; hw = lambda v: 0.53 - 0.13 * (v - 0.35) / 3.75
    d.line([(X(k * (hw(v) - 0.05)), Y(v)) for k, v in ((-1, 0.41), (1, 0.41), (1, 4.03), (-1, 4.03), (-1, 0.41))], fill=255, width=7)
    for n, word in enumerate(('KEEP', 'TIME')): d.text((X(0), Y(0.92 - n * 0.29)), word, font=F(108), fill=255, anchor='mm')
    d.line([(X(0), Y(1.14)), (X(0), Y(3.92))], fill=255, width=8); marks = (208, 160, 132, 108, 88, 72, 56, 40)
    for k, m in enumerate(marks):
        v = 1.28 + 2.52 * k / (len(marks) - 1); s = 1 if k % 2 else -1; v2 = 1.28 + 2.52 * (len(marks) - 1 - k) / (len(marks) - 1)
        d.line([(X(0), Y(v2)), (X(s * 0.06), Y(v2))], fill=255, width=9); d.text((X(s * 0.075), Y(v2)), str(m), font=F(82 if v2 < 2.2 else 74), fill=255, anchor='lm' if s > 0 else 'rm')
    i.save(path)

def engraved(name, path):
    m = metal(name, BRASS, 0.25, wear=0.5, tarnish=0.45); s = m.xyz(); c = m.add('ShaderNodeCombineXYZ')
    m.put(c.inputs[0], m.math('ADD', m.math('DIVIDE', s[0], 1.2), 0.5)); m.put(c.inputs[1], m.math('DIVIDE', s[1], 4.6)); k = m.math('MULTIPLY', m.image(path, c.outputs[0]), m.math('GREATER_THAN', s[2], 0.02))
    b, r, n = (m.b.inputs[x].links[0].from_socket for x in ('Base Color', 'Roughness', 'Normal'))
    m.set(Base_Color=m.mix(k, b, (0.012, 0.008, 0.007)), Roughness=m.mix(k, r, 0.7), Normal=m.bump(m.math('SUBTRACT', 1.0, k), 0.9, 0.03, n)); return m.mat

def ruby():
    m = glassy('ruby', (0.95, 0.010, 0.035), 0.04); b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Emission Color'].default_value = (0.75, 0.008, 0.022, 1); b.inputs['Emission Strength'].default_value = 1; return m

def metronome():
    root = empty('root'); case = empty('case', (0, 0, 0), root); W1, W2, W3 = walnut('veneer', 1, True, 0.42), walnut('veneer2', 1, True, 0.45, (0.3, 2.1, 4)), walnut('mould', 0, False, 0.55, (3, 1, 0), (0.035, 0.013, 0.006), (0.21, 0.085, 0.028))
    B, B2, S = brass('brass', wear=0.55), brass('bright', rough=0.2, tarnish=0.2, wear=0.6), steel('steel'); blue = metal('blued', (0.10, 0.16, 0.34), 0.24, wear=0.4).mat; F = felt('felt'); K = cork('cork'); void = plain('void', (0.004, 0.003, 0.003), 0.9); F = felt('velvet', (0.46, 0.016, 0.022)); ebony = painted('ebony', (0.014, 0.010, 0.009), (0.30, 0.16, 0.07), 0.38, 0.25)
    path = os.path.join(TMP, 'tempo.png'); scale_image(path); plate_mat = engraved('scale', path)
    Z0, Z1, A, C = 0.92, 5.52, 1.42, 0.74; up = Vector((0, A - C, Z1 - Z0)); L = up.length; up.normalize(); nrm = Vector((1, 0, 0)).cross(up)
    front = Matrix(((1, up.x, nrm.x, 0), (0, up.y, nrm.y, -A), (0, up.z, nrm.z, Z0), (0, 0, 0, 1))); hw = lambda v: A - (A - C) * v / L
    trap = lambda i, lo, hi: [(-hw(lo) + i, lo), (hw(lo) - i, lo), (hw(hi) - i, hi), (-hw(hi) + i, hi)]
    # Feet: three felt pads, and the cork somebody made do with.
    for k, (x, y) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
        q = lathe('pad', [(0, 0), (0.24, 0), (0.27, 0.03), (0.27, 0.12), (0.23, 0.17), (0, 0.17)] if k else [(0, 0), (0.20, 0), (0.22, 0.02), (0.25, 0.17), (0, 0.17)], 20, F if k else K, case, 0.01, k); q.location = (x * 1.32, y * 1.32, 0)
    squares('plinth', [(1.50, 0.12), (1.60, 0.12), (1.66, 0.17), (1.68, 0.24), (1.68, 0.40), (1.64, 0.47), (1.58, 0.50), (1.56, 0.56), (1.56, 0.70), (1.60, 0.75), (1.60, 0.81), (1.54, 0.87), (1.46, 0.90), (1.40, 0.93)], W3, case, 0.10, 5)
    squares('cap', [(0.70, 5.44), (0.82, 5.46), (0.88, 5.51), (0.88, 5.60), (0.83, 5.65), (0.74, 5.68), (0.70, 5.73), (0.52, 5.80), (0.40, 5.82)], W3, case, 0.08, 5)
    lathe('finial', [(0.30, 5.80), (0.30, 5.85), (0.20, 5.88), (0.13, 5.93), (0.14, 5.97), (0.22, 6.03), (0.25, 6.12), (0.21, 6.22), (0.11, 6.28), (0, 6.295)], 28, B2, case)
    for turn in (90, 180, 270):
        put(plate('wall', trap(0.0, 0, L), 0.10, 0, W2 if turn != 180 else W1, case), rot(turn, 'Z') @ front @ at(0, 0, -0.10)); put(plate('lining', trap(0.10, 0.05, L - 0.05), 0.02, 0, F, case), rot(turn, 'Z') @ front @ at(0, 0, -0.13))
        put(plate('panel', trap(0.26, 0.30, L - 0.30), 0.05, 0.035, W1, case), rot(turn, 'Z') @ front)
    put(plate('frame', trap(0, 0, L), 0.12, 0.012, W3, case, 2, trap(0.17, 0.13, L - 0.13)), front @ at(0, 0, -0.10))
    for x in (-1, 1):
        for y in (-1, 1):
            tube('bead', [(x * (A + 0.0), y * (A + 0.0), Z0 - 0.02), (x * C, y * C, Z1)], [0.075, 0.062], 10, ebony, case)
            for t in (0, 90): # brass corners on the plinth
                M_ = rot({(-1, -1): 0, (1, -1): 90, (1, 1): 180, (-1, 1): 270}[(x, y)] , 'Z')
                g = plate('corner', [(-1.70, 0.155), (-1.18, 0.155), (-1.18, 0.24), (-1.36, 0.445), (-1.70, 0.445)], 0.05, 0.015, B, case, 1); put(g, M_ @ (Matrix.Identity(4) if t == 0 else Matrix.Scale(-1, 4, (1, 0, 0)) @ rot(90, 'Z')) @ at(0, -1.665, 0) @ X90)
                q = ball('tack', 0.04, (0, 0, 0), (1, 1, 0.6), S, case, 2); put(q, M_ @ (Matrix.Identity(4) if t == 0 else Matrix.Scale(-1, 4, (1, 0, 0)) @ rot(90, 'Z')) @ at(-1.33, -1.72, 0.28) @ X90)
    # The door. Its hinge runs up the slanting left-hand edge, so `hinge` carries the slant and `door` only ever turns.
    i_, v0, v1 = 0.185, 0.145, L - 0.145; p0, p1 = front @ Vector((-hw(v0) + i_, v0, 0.0)), front @ Vector((-hw(v1) + i_, v1, 0.0)); ez = (p1 - p0).normalized(); ey = -nrm; ex = ey.cross(ez)
    HM = Matrix(((ex.x, ey.x, ez.x, p0.x), (ex.y, ey.y, ez.y, p0.y), (ex.z, ey.z, ez.z, p0.z), (0, 0, 0, 1))); hinge = empty('hinge', parent=case); hinge.matrix_basis = HM; door = empty('door', parent=hinge); D = HM.inverted() @ front
    put(plate('leaf', trap(i_, v0, v1), 0.13, 0.03, W1, door), D @ at(0, 0, -0.07)); put(plate('back', trap(i_ + 0.05, v0 + 0.05, v1 - 0.05), 0.012, 0, F, door), D @ at(0, 0, -0.08))
    w = lambda v: 0.53 - 0.13 * (v - 0.35) / 3.75
    put(plate('scale', [(-w(0.35), 0.35), (w(0.35), 0.35), (w(4.1), 4.1), (-w(4.1), 4.1)], 0.045, 0.014, plate_mat, door), D @ at(0, 0, 0.055))
    for x, v in ((-1, 0.42), (1, 0.42), (-1, 4.02), (1, 4.02)): put(ball('rivet', 0.038, scale=(1, 1, 0.6), mat=S, parent=door, sub=2), D @ at(x * (w(v) - 0.035), v, 0.10))
    for x in (-1, 1): # sound holes, cut by someone in a temper
        tear = []
        for k in range(24): a = math.tau * k / 24; q = 0.5 + 0.5 * math.cos(a); tear.append((math.cos(a) * 0.29, math.sin(a) * (0.05 + 0.085 * (1 - q) ** 0.6)))
        T = D @ at(x * 0.665, 2.62, 0.0) @ (rot(-x * -34, 'Z') @ (Matrix.Identity(4) if x < 0 else Matrix.Scale(-1, 4, (1, 0, 0))))
        put(plate('hole', tear, 0.012, 0, void, door), T @ at(0, 0, 0.056)); put(tube('lip', [(a, b, 0) for a, b in tear + tear[:1]], 0.042, 8, B2, door, False), T @ at(0, 0, 0.062))
    put(lathe('knob', [(0, 0.17), (0.05, 0.168), (0.085, 0.14), (0.08, 0.105), (0.04, 0.08), (0.05, 0.05), (0.09, 0.04), (0, 0.04)], 20, B2, door), D @ at(hw(1.25) - i_ - 0.16, 1.25, 0.03))
    for v in (0.7, L - 0.9): put(lathe('barrel', [(0, -0.17), (0.05, -0.17), (0.058, -0.15), (0.058, 0.15), (0.05, 0.17), (0, 0.17)], 12, B, door), at(0, -0.075, (v - v0)))
    # Winding key, on its left flank.
    zk = 2.45; xk = A - (A - C) * (zk - Z0) / (Z1 - Z0) + 0.06; put(lathe('escutcheon', [(0, 0.05), (0.16, 0.05), (0.24, 0.02), (0.26, -0.06), (0, -0.06)], 28, B, case), at(xk, 0, zk) @ Y90); key = empty('key', (xk, 0, zk), case)
    put(lathe('stem', [(0, 0), (0.085, 0), (0.085, 0.30), (0.12, 0.32), (0.12, 0.42), (0.08, 0.46), (0.08, 0.52), (0, 0.53)], 18, B2, key), Y90)
    for y in (-1, 1): put(tube('wing', catmull([(0.42, 0.0, 0.05), (0.44, 0.26, 0.23), (0.47, 0.52, 0.25), (0.48, 0.68, 0.0), (0.47, 0.52, -0.25), (0.44, 0.26, -0.23), (0.42, 0.0, -0.05)], 5), 0.062, 10, B2, key), rot(0 if y > 0 else 180, 'X'))
    # Works: brass on crimson. The red stone is the heart.
    wk = empty('works', parent=case); wk.matrix_basis = Matrix(((1, 0, 0, 0), (0, -nrm.y, up.y, 0), (0, -nrm.z, up.z, 0), (0, 0, 0, 1))); wk.location = front @ Vector((0, 1.62, -0.36)); O = lambda x, z, y=0.0: at(x, y, z) @ X90
    put(plate('bed', [(-0.86, -1.30), (0.86, -1.30), (0.62, 1.15), (0.36, 2.25), (-0.36, 2.25), (-0.62, 1.15)], 0.07, 0.02, brass('bed', rough=0.36, tarnish=0.7), wk), O(0, 0, 0.26))
    for x, z in ((-0.72, -1.15), (0.72, -1.15), (0.5, 1.2), (-0.5, 1.2), (0.0, 2.05)): put(lathe('post', [(0, 0.17), (0.075, 0.16), (0.09, 0.12), (0.055, 0.10), (0.055, -0.2)], 14, S, wk), O(x, z))
    put(lathe('drum', [(0, 0.13), (0.42, 0.13), (0.46, 0.10), (0.46, -0.14), (0, -0.14)], 40, B2, wk), O(-0.14, -0.86)); put(gear('ratchet', 0.27, 14, 0.06, blue, wk, 0.4, 4, 0.7, 0.01, 0.25), O(-0.14, -0.86, -0.17))
    put(lathe('setting', [(0.17, 0.10), (0.25, 0.10), (0.27, 0.14), (0.26, 0.19), (0.20, 0.20), (0.17, 0.18)], 32, B2, wk), O(0, 0)); put(lathe('stone', [(0.185, 0.10), (0.18, 0.17), (0.15, 0.23), (0.09, 0.27), (0, 0.285)], 28, ruby(), wk), O(0, 0))
    bar = [(math.cos(a) * 0.11 + (0.42 if math.cos(a) > 0 else -0.42), math.sin(a) * 0.11) for a in [math.tau * (i + 0.5) / 16 for i in range(16)]]
    put(plate('bridge', bar, 0.07, 0.02, B2, wk), O(0.20, 0.93, -0.05) @ rot(-24, 'Z'))
    for x in (-0.42, 0, 0.42): put(ball('bscrew', 0.06, scale=(1, 1, 0.6), mat=blue, parent=wk, sub=2), O(0.20, 0.93, -0.12) @ rot(-24, 'Z') @ at(x, 0, 0))
    for n, r, t, x, z, y, mt, sp in (('wheelA', 0.62, 30, 0, 0, 0.03, B2, 5), ('wheelB', 0.40, 22, 0.20, 0.93, 0.13, B, 4), ('wheelC', 0.27, 15, -0.12, 1.55, 0.03, blue, 3)):
        e = empty(n, (x, y, z), wk); put(gear(n + 'g', r, t, 0.09, mt, e, 0.22, sp, 0.74, 0.012, 0.13), X90); put(lathe('pinion', [(0, 0.10), (0.06, 0.10), (0.07, 0.07), (0.07, -0.12)], 12, S, e), X90)
    # The arm: a clevis on the plinth, a flat steel rod, a weight.
    PY, PH = -1.95, 0.55
    for z in (PH - 0.17, PH + 0.11): put(plate('clevis', [(-0.34, -1.50), (-0.30, -1.95)] + [(math.cos(a) * 0.30, -1.95 - math.sin(a) * 0.30) for a in [math.pi - math.pi * k / 10 for k in range(1, 10)]] + [(0.30, -1.95), (0.34, -1.50)], 0.06, 0.018, B, case), at(0, 0, z))
    block('mount', (0.92, 0.10, 0.52), (0, -1.60, PH - 0.02), 0.025, B, case)
    for x in (-1, 1): ball('mscrew', 0.055, (x * 0.36, -1.655, PH), (1, 0.6, 1), S, case, 2)
    rod = empty('rod', (0, PY, PH), root); m = metal('rodsteel', (0.70, 0.70, 0.70), 0.22, (0.03, 0.02, 0.015), wear=0.6, tarnish=0.3, brush=(40, 1, 1)); y = m.xyz()[1]
    tick = m.ramp(m.math('PINGPONG', y, 0.5), 0.018, 0.028, 1, 0); b, r = (m.b.inputs[x].links[0].from_socket for x in ('Base Color', 'Roughness')); m.set(Base_Color=m.mix(tick, b, (0.02, 0.014, 0.012)), Roughness=m.mix(tick, r, 0.7))
    o = plate('blade', [(-0.13, 0.0), (-0.09, -9.55), (-0.17, -9.62), (0, -10.0), (0.17, -9.62), (0.09, -9.55), (0.13, 0.0)], 0.10, 0.025, m.mat, rod); o.location.z = -0.05
    lathe('hub', [(0, 0.235), (0.10, 0.235), (0.14, 0.21), (0.16, 0.175), (0.25, 0.17), (0.27, 0.15), (0.27, 0.0), (0.24, -0.10), (0, -0.10)], 32, B2, rod); block('hubslot', (0.2, 0.04, 0.02), (0, 0, 0.23), 0, void, rod)
    bob = empty('bob', (0, -6, 0), rod); W = brass('weight', rough=0.24, wear=0.65, tarnish=0.35); o = plate('weight', [(-0.48, 0.44), (-0.70, -0.44), (0.70, -0.44), (0.48, 0.44)], 0.52, 0.075, W, bob, 3); o.location.z = -0.24
    for y in (-0.27, 0.27): block('band', (1.02 - y * 0.42, 0.075, 0.54), (0, y, 0.02), 0.02, blue, bob, 2)
    lathe('clamp', [(0, 0.42), (0.13, 0.42), (0.17, 0.39), (0.17, 0.32), (0.21, 0.29), (0.21, 0.26), (0, 0.26)], 24, S, bob)
    for k in range(12): a = math.tau * k / 12; put(block('mill', (0.03, 0.035, 0.08), (0, 0, 0), 0.008, S, bob, 1), rot(k * 30, 'Z') @ at(0.17, 0, 0.36))
    return root

#: Parts to move away from each other while their shading is baked.
APART = {'scissors': ['bladeL', 'bladeR', 'screw'], 'metronome': ['door', 'key'], 'bits': ['shot', 'pin', 'spring', 'gear', 'screwbit', 'chip', 'hook']}
TEXEL = {'tuner': {'glass': 2.0, 'barrel': 1.3, 'coil': 1.2, 'brow': 1.3}, 'metronome': {'scale': 1.5, 'wheel': 1.4, 'stone': 1.5, 'lining': 0.4, 'back': 0.4}}
