"""Draws the tyre: tan sidewalls with lettering and a low, fast tread. python3 tools/assets/tyre.py -> public/assets/tex/tyre_{c,n}.webp
Across (v) the picture runs from bead to bead, along (u) it covers a sixth of the wheel. The roughness sits in the alpha-free blue of `n`."""
import os, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'assets', 'tex'); os.makedirs(OUT, exist_ok=True)
W, H = 2048, 1024; LEN, WID = 2 * np.pi * .246 / 6, .105; rng = np.random.default_rng(5)
v, u = np.mgrid[0:H, 0:W]; s = (v + .5) / H - .5; x = u / W * LEN; y = s * WID  # metres along and across
def noise(scale, seed):
    r = np.random.default_rng(seed).random((max(2, int(H / scale)), max(2, int(W / scale)))); r = np.concatenate([r, r[:, :1]], 1); im = Image.fromarray((r * 255).astype('uint8')).resize((W, H), Image.BICUBIC); return np.asarray(im, float) / 255 - .5
edge = .0268; tread = np.abs(y) < edge; soft = np.clip((edge - np.abs(y)) / .0008, 0, 1)
# diamonds: two sets of fine cuts, closer in the middle; a smooth centre line; blocks at the shoulder
p = LEN / 48; d1 = np.abs(((x + np.abs(y) * .9) / p) % 1 - .5) * 2; cut = np.clip((d1 - .80) / .08, 0, 1); q = .0043; d2 = np.abs((np.abs(y) / q) % 1 - .5) * 2; cut2 = np.clip((d2 - .84) / .08, 0, 1) * (np.abs(y) > .004)
sh = np.clip((np.abs(y) - .0195) / .0005, 0, 1); block = np.clip((np.abs(((x + (y > 0) * p) / (2 * p)) % 1 - .5) * 2 - .72) / .06, 0, 1) * sh
h = .0011 * soft - .00065 * np.maximum(cut * (1 - sh), cut2 * (1 - sh)) * soft - .0009 * block * soft
side = ~tread; rib = np.exp(-((np.abs(y) - .0385) / .0005) ** 2) * .0004 + np.exp(-((np.abs(y) - .0475) / .0006) ** 2) * .0005; h += rib
im = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(im); font = lambda z: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', z)
def word(t, cx, cy, z, flip):
    f = font(z); b = f.getbbox(t); g = Image.new('L', (b[2] + 20, b[3] + 20), 0); ImageDraw.Draw(g).text((10, 5), t, 255, font=f); g = g.rotate(180) if flip else g; im.paste(255, (int(cx - g.width / 2), int(cy - g.height / 2)), g)
for sgn in (1, -1):
    cy = (sgn * .0325 / WID + .5) * H; word('SESSION', W * .30, cy, 74, sgn < 0); word('20 x 1.75   100 PSI', W * .74, cy, 40, sgn < 0)
ink = np.asarray(im.filter(ImageFilter.GaussianBlur(1.2)), float) / 255; h += ink * .0005 + noise(3, 1) * .00006
dy, dx = np.gradient(h, WID / H, LEN / W); n = np.dstack([-dx, -dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2)[..., None]
blk, tan = np.array([.030, .030, .031]), np.array([.47, .285, .135]); wear = np.exp(-(y / .012) ** 2); c = np.where(tread[..., None], blk + wear[..., None] * .022, tan); weave = .5 + .5 * np.sin((x + y) * 2 * np.pi * round(LEN / .0011) / LEN) * np.sin((x - y) * 2 * np.pi * round(LEN / .0011) / LEN)
c = c * (1 + (noise(60, 2) * .22 + noise(7, 3) * .16)[..., None]) * np.where(tread, 1, .88 + .16 * weave)[..., None]; c = c * (1 - ink[..., None] * .82) + ink[..., None] * .82 * np.array([.03, .028, .026]); dirt = np.exp(-((np.abs(y) - .0275) / .0022) ** 2); c *= (1 - .5 * dirt)[..., None]; dust = np.clip(cut + cut2 + block, 0, 1) * soft; c = c * (1 - .5 * dust[..., None]) + dust[..., None] * .5 * np.array([.085, .075, .062])
rough = np.where(tread, .74 - wear * .14, .82) + noise(9, 4) * .12
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 1e-6, None) ** (1 / 2.4) - .055); to8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype('uint8')
Image.fromarray(to8(srgb(c))[::-1]).resize((1024, 512), Image.LANCZOS).save(os.path.join(OUT, 'tyre_c.webp'), quality=88); nn = n * .5 + .5; nn[..., 1] = 1 - nn[..., 1]; nn[..., 2] = rough
Image.fromarray(to8(nn)).transpose(Image.FLIP_TOP_BOTTOM).resize((1024, 512), Image.LANCZOS).save(os.path.join(OUT, 'tyre_n.webp'), quality=92)
