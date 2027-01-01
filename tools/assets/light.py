"""Packs the light that tools/blender/rooms.py worked out. python3 tools/assets/light.py hangar|court|shop  ->  public/assets/tex/<name>_{l,f}.webp
Brightness is divided by `top` and stored on the sRGB curve, so the graphics card undoes it by itself."""
import json, os, sys
import numpy as np
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); L = os.path.join(ROOT, '.cache/light'); OUT = os.path.join(ROOT, 'public/assets/tex'); rng = np.random.default_rng(1)
def smooth(a, n=2, s=.12):
    """Takes the grain out but keeps edges: neighbours count less the more they differ."""
    for _ in range(n):
        g = a.mean(2, keepdims=True) + 1e-4; out, w = a.copy(), np.ones_like(g)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy or dx: b = np.roll(a, (dy, dx), (0, 1)); h = np.roll(g, (dy, dx), (0, 1)); k = np.exp(-((h - g) / (s * g)) ** 2); out += b * k; w += k
        a = out / w
    return a
for n in sys.argv[1:]:
    top = json.load(open(f'{L}/{n}.json'))['top']
    for k in 'lf':
        p = f'{L}/{n}_{k}.npy'
        if not os.path.exists(p): continue
        a = np.load(p)[::-1] / top; a = smooth(a); e = np.clip(a, 0, 1); e = np.where(e <= .0031308, e * 12.92, 1.055 * np.maximum(e, 1e-6) ** (1 / 2.4) - .055); Image.fromarray((e * 255 + rng.random(e.shape)).clip(0, 255).astype('uint8')).save(f'{OUT}/{n}_{k}.webp', quality=90, method=6); print(n, k, a.shape, 'mean', a.mean().round(3), 'over', (a > 1).mean().round(4), os.path.getsize(f'{OUT}/{n}_{k}.webp') // 1024, 'KB')
