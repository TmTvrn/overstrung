"""What the room is made of. The shapes and the shader sugar are in modelling.py."""
from modelling import *

class Nodes(Nodes):
    def edge(self):
        """1 on worn outer edges, 0.5 on flats, 0 in creases."""
        return self.add('ShaderNodeNewGeometry').outputs['Pointiness']

def metal(name, color, rough=0.35, pits=0.3, rust=0.0):
    m = Nodes(name); a, b = m.noise(6, 7, 0.65), m.noise(60, 4, 0.7)
    worn = m.ramp(m.edge(), 0.51, 0.56)
    base = m.mix(m.ramp(m.crease(0.06), 0.4, 0.95, 0.85, 0), color, tuple(c * 0.12 for c in color))
    base = m.mix(m.math('MULTIPLY', worn, 0.5), base, tuple(min(1, c * 1.6 + 0.08) for c in color))
    met = 1.0
    if rust:
        r = m.ramp(a, 0.62 - rust * 0.2, 0.7 - rust * 0.1); base = m.mix(r, base, m.mix(b, (0.23, 0.08, 0.03), (0.42, 0.17, 0.06))); met = m.math('SUBTRACT', 1.0, r)
    m.set(Base_Color=base, Metallic=met, Roughness=m.ramp(a, 0.3, 0.7, rough * 0.75, min(1, rough * 1.5)), Normal=m.bump(b, pits, 0.006))
    return m.mat

def enamel(name, color, chips=0.5, speck=0.0, rim=(0.05, 0.055, 0.07), stain=0.35):
    """Glassy paint over iron: thick, slightly wavy, chipped black wherever it has been knocked."""
    m = Nodes(name)
    big, mid, small = m.noise(1.3, 5, 0.6, 0.4), m.noise(7, 7, 0.6), m.noise(30, 5, 0.7)
    wear = m.math('ADD', m.ramp(m.edge(), 0.505, 0.57, 0, 0.62), m.math('MULTIPLY', mid, 0.52))
    chip = m.ramp(wear, 0.78 - chips * 0.18, 0.80 - chips * 0.18)
    halo = m.ramp(wear, 0.66 - chips * 0.18, 0.80 - chips * 0.18)
    base = m.mix(m.ramp(big, 0.35, 0.7, 0, 0.6), color, tuple(c * 0.72 for c in color))
    grime = m.ramp(m.crease(0.25), 0.35, 1.0, stain * 2, 0)
    base = m.mix(grime, base, (0.10, 0.055, 0.03))
    if speck:
        base = m.mix(m.ramp(m.cells(9, None, 'F1'), 0.13 * speck, 0.11 * speck), base, rim)
    base = m.mix(m.math('MULTIPLY', halo, 0.55), base, (0.32, 0.14, 0.05)); base = m.mix(chip, base, m.mix(small, rim, (0.16, 0.07, 0.035)))
    n = m.bump(m.noise(3.4, 2, 0.4), 0.16, 0.03); n = m.bump(m.math('SUBTRACT', 1.0, chip), 0.9, 0.012, n); n = m.bump(m.math('MULTIPLY', chip, small), 0.6, 0.01, n)
    m.set(Base_Color=base, Roughness=m.mix(chip, m.ramp(mid, 0.3, 0.7, 0.16, 0.36), 0.8), Normal=n, Coat_Weight=m.math('MULTIPLY', m.math('SUBTRACT', 1.0, chip), 0.7), Coat_Roughness=0.1)
    return m.mat

def wood(name, dark, light, scale=1.0, gloss=0.5, axis=0, boards=0.0):
    m = Nodes(name); s = [9 * scale] * 3; s[axis] = 0.55 * scale
    vec = m.map(tuple(s)); grain = m.noise(1.4, 9, 0.62, 1.1, vec); ring = m.noise(7, 4, 0.7, 0.2, vec); stain = m.noise(0.6 * scale, 5, 0.6, 0.5)
    base = m.mix(m.ramp(grain, 0.3, 0.72), dark, light); base = m.mix(m.ramp(ring, 0.55, 0.8, 0, 0.5), base, tuple(c * 0.35 for c in dark)); base = m.mix(m.ramp(stain, 0.45, 0.75, 0, 0.55), base, tuple(c * 0.5 for c in dark)); h = m.bump(ring, 0.25, 0.01, m.bump(grain, 0.35, 0.02))
    if boards:
        sep = m.add('ShaderNodeSeparateXYZ'); m.put(sep.inputs[0], m.obj); y = m.math('DIVIDE', m.math('ADD', sep.outputs[1], m.math('MULTIPLY', m.noise(0.4, 2), 0.05)), boards)
        gap = m.ramp(m.math('PINGPONG', y, 0.5), 0.006, 0.016, 1, 0); tone = m.add('ShaderNodeTexWhiteNoise', noise_dimensions='1D'); m.put(tone.inputs['W'], m.math('ROUND', y))
        base = m.mix(m.math('MULTIPLY', tone.outputs[0], 0.45), base, tuple(c * 0.55 for c in dark)); base = m.mix(gap, base, (0.004, 0.002, 0.002)); h = m.bump(m.math('SUBTRACT', 1.0, gap), 0.8, 0.05, h)
    m.set(Base_Color=base, Roughness=m.ramp(stain, 0.3, 0.7, gloss, min(1, gloss + 0.3)), Normal=h)
    return m.mat

def plain(name, color, rough=0.4, metallic=0.0, emit=0.0, **kw):
    m = Nodes(name); m.set(Base_Color=color, Roughness=rough, Metallic=metallic, **kw)
    if emit: m.set(Emission_Color=color, Emission_Strength=emit)
    return m.mat
