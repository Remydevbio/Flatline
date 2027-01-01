"""Downloads CC0 sky, floor and props from polyhaven.com into .cache/ph and packs them. python3 tools/assets/scenery.py sky [name] | tex [name ...] | props   (BLENDER=<path>)
sky: brightness squeezed with x/(1+x) before the sRGB curve, sun in the middle of the picture; src/render/sky.js undoes it."""
import json, os, subprocess, sys, urllib.request
import numpy as np
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); C = os.path.join(ROOT, '.cache/ph'); OUT = os.path.join(ROOT, 'public/assets/tex'); os.makedirs(C, exist_ok=True); os.makedirs(OUT, exist_ok=True)
def grab(url, name):
    p = os.path.join(C, name); os.makedirs(os.path.dirname(p), exist_ok=True)
    if not os.path.exists(p):
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'asset-fetch'}), timeout=100) as r, open(p + '.part', 'wb') as f: f.write(r.read())
        os.rename(p + '.part', p)
    return p
files = lambda n: json.load(open(grab(f'https://api.polyhaven.com/files/{n}', n + '.json')))
def sky(n='belfast_sunset_puresky', out=None, info_to=None):
    h = grab(f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/{n}_4k.hdr', n + '.hdr'); npy = os.path.join(C, n + '.npy'); out = out or os.path.join(OUT, 'sky.webp'); info_to = info_to or os.path.join(ROOT, 'src/data/sky.json')
    subprocess.run([os.environ['BLENDER'], '-b', '--factory-startup', '--python-expr', f"import bpy,numpy as np\ni=bpy.data.images.load({h!r}); w,h=i.size; p=np.empty(w*h*4,np.float32); i.pixels.foreach_get(p); np.save({npy!r},p.reshape(h,w,4)[...,:3])"], check=True, stdout=subprocess.DEVNULL); im = np.load(npy); h, w, _ = im.shape
    up = im[h // 2:]; lum = up @ np.array([.2126, .7152, .0722], np.float32); s = lum.reshape(h // 2 // 16, 16, w // 16, 16).mean((1, 3)); y, x = np.unravel_index(s.argmax(), s.shape); ys, xs = np.mgrid[max(0, y * 16 - 24):y * 16 + 40, x * 16 - 24:x * 16 + 40]; p = lum[ys, xs % w] ** 2; sx = (xs * p).sum() / p.sum(); sy = (ys * p).sum() / p.sum()
    up = np.roll(up, int(w / 2 - sx), 1); el = float(sy / (h / 2) * 90); sun = up[int(sy) - 3:int(sy) + 4, w // 2 - 3:w // 2 + 4].reshape(-1, 3).mean(0); up = up * (.42 / float(np.median(lum[: int(h / 2 * .7)])))
    b = up[int(h * .004):int(h * .02)]; f = lambda a, c: [round(float(v), 4) for v in np.median(b[:, a:c].reshape(-1, 3), 0)]; info = dict(name=n, el=round(el, 2), sun=[round(float(v), 3) for v in sun / sun.max()], horizon=f(0, w), glow=f(w // 2 - 300, w // 2 + 300), away=f(0, 400), zenith=[round(float(v), 4) for v in up[int(h * .4):].reshape(-1, 3).mean(0)]); print(info)
    e = up / (1 + up); e = np.where(e <= .0031308, e * 12.92, 1.055 * np.clip(e, 1e-6, 1) ** (1 / 2.4) - .055); Image.fromarray((e[::-1] * 255 + np.random.rand(*e.shape) - .5).clip(0, 255).astype('uint8')).save(out, quality=94, method=5); json.dump(info, open(info_to, 'w'), indent=1); os.remove(npy)
SETS = dict(floor=('concrete_floor_worn_001', '2k'), pave=('concrete_pavement_02', '1k'), wall=('concrete_wall_007', '1k'), stucco=('beige_wall_001', '1k'), bark=('palm_tree_bark', '1k'), sand=('coast_sand_01', '1k'), wood=('weathered_planks', '1k'),
    parquet=('laminate_floor', '2k'), corr=('corrugated_iron', '1k'), ply=('plywood', '1k'))
def tex(*only):
    for k, (n, r) in SETS.items():
        if only and k not in only: continue
        try: f = files(n)
        except Exception as e: print('skip', n, e); continue
        u = lambda *names: next((f[x][r].get('jpg', f[x][r].get('png'))['url'] for x in names if x in f), None); g = lambda url: np.asarray(Image.open(grab(url, os.path.basename(url))).convert('RGB'), float) / 255; c = g(u('Diffuse', 'diff')); nn = g(u('nor_gl')); arm = u('arm'); ao, ro = (g(arm)[..., 0], g(arm)[..., 1]) if arm else (np.ones(c.shape[:2]), g(u('Rough', 'rough'))[..., 0]); s = 1024 if r == '2k' else 512
        to = lambda a: Image.fromarray((a * 255).clip(0, 255).astype('uint8')).resize((s, s), Image.LANCZOS); to(c * (.5 + .5 * ao[..., None])).save(os.path.join(OUT, k + '_c.webp'), quality=84); to(np.dstack([nn[..., 0], nn[..., 1], ro])).save(os.path.join(OUT, k + '_n.webp'), quality=88); print(k, 'mean colour', c.mean((0, 1)).round(3), 'rough', ro.mean().round(2))
PROPS = ('boombox', 'modular_street_seating', 'metal_tool_chest', 'Barrel_01', 'wooden_crate_02', 'sofa_02', 'ladder_sectioned_01', 'korean_fire_extinguisher_01', 'tire_pump', 'cardboard_box_01', 'metal_toolbox', 'bench_vice_01', 'metal_stool_01', 'wall_clock', 'CashRegister_01')
def props():
    for n in PROPS:
        f = files(n)['gltf']['1k']['gltf']; grab(f['url'], f'{n}/{n}.gltf'); [grab(v['url'], f'{n}/{k}') for k, v in f['include'].items()]; print(n, 'ok', list(f['include']))
{'sky': sky, 'tex': tex, 'props': props}[sys.argv[1]](*sys.argv[2:])
