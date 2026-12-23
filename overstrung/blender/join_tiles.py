"""Joins the tiles of photograph_tiles.py into the large photograph: python -I join_tiles.py <tile dir> <set.webp> <out.webp> [quality]
The light and colour come from the ordinary photograph, which had far more samples; only what is finer than it can hold
comes from the tiles. So the two always agree, and the tiles may be rendered quickly."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
if os.environ.get('CAST_PY'): sys.path.append(os.environ['CAST_PY'])
import numpy as np
from PIL import Image

COLS, ROWS, BORDER, TOP, GAMMA = 8, 5, 24, 4.0, 2.6   # as in photograph_tiles.py and photograph_room.py
SPLIT = 2.4   # pixels of blur that divide the photograph's share from the tiles'

def blur(a, sigma):
    r = int(sigma * 3 + 1); k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2).astype(np.float32); k /= k.sum()
    for axis in (0, 1):
        p = np.pad(a, [(r, r) if i == axis else (0, 0) for i in range(3)], 'edge'); out = np.zeros_like(a)
        for i, w in enumerate(k): out += w * p[tuple(slice(i, i + a.shape[axis]) if j == axis else slice(None) for j in range(3))]
        a = out
    return a

def join(where, w, h):
    total, weight = np.zeros((h, w, 3), np.float32), np.zeros((h, w, 1), np.float32)
    for j in range(ROWS):
        for i in range(COLS):
            t = np.load(os.path.join(where, f'{i}-{j}.npy')); x, bottom = max(0, round(w * i / COLS) - BORDER), min(h, round(h * (j + 1) / ROWS) + BORDER)
            t = np.clip(t / TOP, 0, 1) ** (1 / GAMMA)
            fade = [np.minimum(1, np.minimum(np.arange(n) + 1, n - np.arange(n)) / (2 * BORDER)) for n in t.shape[:2]]
            f = (fade[0][:, None] * fade[1][None, :])[..., None].astype(np.float32); th, tw = t.shape[:2]; y = bottom - th   # rounding may cost a tile its top row
            total[y:y + th, x:x + tw] += t * f; weight[y:y + th, x:x + tw] += f
    return total, weight

if __name__ == '__main__':
    where, photo, out = sys.argv[1:4]; quality = int(sys.argv[4]) if len(sys.argv) > 4 else 92; w, h = 4300, 2419
    total, weight = join(where, w, h); small = Image.open(photo).convert('RGB')
    calm = np.stack([np.asarray(Image.fromarray(np.asarray(c, np.float32)).resize((w, h), Image.BICUBIC)) for c in small.split()], -1) / 255
    fine = np.where(weight > 0, total / np.maximum(weight, 1e-6), calm)
    print('light differs by', np.abs(blur(fine - calm, 20)).mean(), 'before joining')
    low = blur(calm, SPLIT); old, new = calm - low, fine - blur(fine, SPLIT)
    # Quick tiles lose some of the felt's fuzz to the denoiser. Wherever the ordinary photograph has more to show, keep it.
    lively = lambda d: blur((d * d).mean(-1, keepdims=True), 8) ** 0.5 + 1e-4
    share = np.clip((lively(new) / lively(old) - 0.75) / 0.35, 0, 1); big = low + old + (new - old) * share
    Image.fromarray((np.clip(big, 0, 1) * 255 + np.random.default_rng(1).random(big.shape)).astype(np.uint8)).save(out, quality=quality, method=6, use_sharp_yuv=True)
    print(out, os.path.getsize(out) // 1024, 'KB')
