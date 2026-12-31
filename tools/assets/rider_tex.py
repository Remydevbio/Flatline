"""Pictures for the rider, from the CC0 MakeHuman skins plus drawn cloth. python3 tools/assets/rider_tex.py  ->  public/assets/tex/{skin_c,skin_n,eye,hair,brow,lash,knit_n,twill_n,suede_n,print}.webp
Only the parts of the skin picture that the model shows (head, neck, arms, hands) are kept; everything else is filled with one flat tone."""
import os, json, struct, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); A = os.path.join(ROOT, '.cache/mh/assets'); OUT = os.path.join(ROOT, 'public/assets/tex'); os.makedirs(OUT, exist_ok=True)
save = lambda im, n, q=88: im.save(os.path.join(OUT, n + '.webp'), quality=q, method=5)
def glb(path, name, attr):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bin_ = b[28 + n:]
    def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: 'f4', 5123: 'u2', 5125: 'u4'}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(bin_, '<' + t, a['count'] * c, o).reshape(-1, c)
    m = next(x for x in j['meshes'] if x['name'] == name or x['primitives'] and any(y.get('mesh') == j['meshes'].index(x) and y['name'] == name for y in j['nodes'])); p = m['primitives'][0]; return acc(p['attributes'][attr]), acc(p['indices']).reshape(-1, 3), acc(p['attributes']['POSITION'])
def normal(h, k):  # height to normal, picture rows run down
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; n = np.dstack([-dx, dy, np.ones_like(h)]); return n / np.linalg.norm(n, axis=2)[..., None]
to8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype('uint8')
def noise(s, cell, seed): r = np.random.default_rng(seed).random((max(2, s // cell),) * 2); r = np.pad(r, 2, 'wrap'); k = r.shape[0]; im = Image.fromarray((r * 255).astype('uint8')).resize((int(k * cell),) * 2, Image.BICUBIC); return np.asarray(im, float)[2 * cell:2 * cell + s, 2 * cell:2 * cell + s] / 255 - .5
# skin
uv, tri, pos = glb(os.path.join(ROOT, 'public/assets/models/rider.glb'), 'skin', 'TEXCOORD_0'); S = 2048; im = Image.open(os.path.join(A, 'skins/young_caucasian_female2/young_lightskinned_female_diffuse2.png')).convert('RGB'); S = im.size[0]
mask = Image.new('L', (S, S), 0); d = ImageDraw.Draw(mask)
for t in tri: d.polygon([(uv[i][0] * S, uv[i][1] * S) for i in t], fill=255)
mask = mask.filter(ImageFilter.MaxFilter(17)); m = np.asarray(mask, float)[..., None] / 255; c = np.asarray(im, float) / 255; flat = np.array([.80, .60, .50]); print('skin shown', round(m.mean(), 3))
lum = c @ np.array([.3, .59, .11]); low = np.asarray(Image.fromarray(to8(lum)).filter(ImageFilter.GaussianBlur(5)), float) / 255; hi = lum - low; pores = noise(S, 3, 1) * .5 + noise(S, 5, 2) * .5
warm = c * np.array([1.0, .955, .90]) ** .9; warm = np.clip(warm * (1 + noise(S, 90, 3)[..., None] * .05), 0, 1); rng = np.random.default_rng(8); fr = np.zeros((S, S))
fi = Image.new('L', (S, S), 0); fd = ImageDraw.Draw(fi); face = np.array([i for i in range(len(uv)) if pos[i][1] > 1.44 and pos[i][2] > .085 and pos[i][1] < 1.512])
for i in rng.choice(face, 260):  # freckles over nose and cheeks
    x, y = uv[i] * S + rng.normal(size=2) * 12; r = rng.uniform(.7, 1.9); fd.ellipse([x - r, y - r, x + r, y + r], fill=int(rng.uniform(40, 130)))
fr = np.asarray(fi.filter(ImageFilter.GaussianBlur(.8)), float)[..., None] / 255; warm = warm * (1 - fr * np.array([.30, .42, .48]))
save(Image.fromarray(to8(warm * m + flat * (1 - m))), 'skin_c', 90); n = normal(hi * 1.6 + pores * .10, 5.5); lips = np.clip((c[..., 0] - c[..., 1] - .30) * 6, 0, 1); rough = np.clip(.56 - lips * .16 + noise(S, 40, 5) * .12 + pores * .10, .3, .85)
o = np.dstack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, rough]); o = o * m + np.array([.5, .5, .55]) * (1 - m); save(Image.fromarray(to8(o)).resize((1024, 1024), Image.LANCZOS), 'skin_n', 90)
# eyes, hair, brows, lashes
save(Image.open(os.path.join(A, 'eyes/materials/brownlight_eye.png')).convert('RGBA').resize((512, 512), Image.LANCZOS), 'eye', 90)
h = Image.open(os.path.join(A, 'hair/ponytail01/ponytail01_diffuse.png')).convert('RGBA').resize((1024, 1024), Image.LANCZOS); a = np.asarray(h, float) / 255; l = (a[..., :3] @ np.array([.3, .59, .11]))[..., None]; k = np.clip(l * 1.25, 0, 1) ** 1.1; col = np.array([.10, .055, .032]) * (1 - k) + np.array([.62, .40, .235]) * k; save(Image.fromarray(np.dstack([to8(col), to8(a[..., 3])])), 'hair', 90)
for n, f in (('brow', 'eyebrows/eyebrow006/eyebrow006.png'), ('lash', 'eyelashes/eyelashes02/eyelashes02.png')):
    b = np.asarray(Image.open(os.path.join(A, f)).convert('RGBA').resize((512, 512), Image.LANCZOS), float) / 255; al = np.clip(b[..., 3] * (1.5 if n == 'brow' else 1.2), 0, 1); save(Image.fromarray(np.dstack([to8(np.ones((512, 512, 3)) * np.array([.16, .09, .055] if n == 'brow' else [.03, .02, .018])), to8(al)])), n, 90)
# cloth: a 4 cm piece of knit, twill and suede; blue holds how rough it is
s = 512; y, x = np.mgrid[0:s, 0:s] / s
def cloth(n, h, k, r): q = normal(h, k); save(Image.fromarray(to8(np.dstack([q[..., 0] * .5 + .5, q[..., 1] * .5 + .5, r]))), n, 88)
cols = 36; u = x * cols; v = (y * 48 + np.abs((u % 1) - .5) * 1.1); knit = np.sin(np.pi * (u % 1)) ** .6 * (.55 + .45 * np.sin(2 * np.pi * v)); cloth('knit_n', knit + noise(s, 6, 1) * .35 + noise(s, 40, 2) * .5, 1.5, .86 + noise(s, 8, 3) * .12)
w = (x * 44 + y * 44); tw = np.abs(np.sin(np.pi * w)) ** .7 * (.7 + .3 * np.sin(2 * np.pi * y * 88)); cloth('twill_n', tw + noise(s, 5, 4) * .45 + noise(s, 50, 5) * .6, 1.6, .82 - tw * .08 + noise(s, 8, 6) * .1)
su = noise(s, 3, 7) * .6 + noise(s, 7, 8) * .6 + noise(s, 30, 9) * .8; cloth('suede_n', su, 2.2, .84 + noise(s, 12, 10) * .2)
# print: left half chest, right half back. White is ink one, red channel ink two; alpha the shape
P = Image.new('RGBA', (2048, 1024), (0, 0, 0, 0)); d = ImageDraw.Draw(P); F = lambda z: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', z); ink, sun = (24, 58, 66, 255), (200, 84, 34, 255)
def wave(cx, cy, w, amp, th, col, ph=0): pts = [(cx - w / 2 + i * w / 160, cy + amp * np.sin(i / 160 * 6 * np.pi + ph)) for i in range(161)]; d.line(pts, fill=col, width=th, joint='curve')
d.text((560, 330), 'FLATLINE', font=F(44), fill=ink, anchor='mm'); [wave(560, 372 + i * 16, 190, 5, 6, ink, i * .7) for i in range(2)]
cx, cy, R = 1536, 430, 235; d.ellipse([cx - R, cy - R, cx + R, cy + R], fill=sun)
for i in range(6): t = cy + 10 + i * 40; d.rectangle([cx - R - 4, t, cx + R + 4, t + 7 + i * 4.5], fill=(0, 0, 0, 0))
for i in range(3): wave(cx, cy + 120 + i * 44, 2 * (R ** 2 - (120 + i * 44) ** 2) ** .5 if (120 + i * 44) < R else 60, 12, 14, ink, i)
d.text((cx, cy + 330), 'FLATLINE', font=F(116), fill=ink, anchor='mm'); d.text((cx, cy + 415), 'FLATLAND  SESSION', font=F(42), fill=ink, anchor='mm')
g = np.asarray(P, float) / 255; wear = np.clip(1.02 + noise(2048, 4, 11)[:1024] * .22 + noise(2048, 90, 12)[:1024] * .22, .72, 1); g[..., 3] *= wear; save(Image.fromarray(to8(g)), 'print', 90); print({f: os.path.getsize(os.path.join(OUT, f)) // 1024 for f in sorted(os.listdir(OUT))})
