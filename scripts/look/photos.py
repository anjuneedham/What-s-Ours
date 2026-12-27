"""Shrinks the Poly Haven (CC0) photographs to what the game's land needs. python3 scripts/look/photos.py [folder with the photographs]
Colour comes from each place and season, so most surfaces are kept as brightness and slope in one picture: r = brightness (0.5 is the middle), g and b = slope."""
import os, sys, numpy as np
from PIL import Image
SRC = sys.argv[1] if len(sys.argv) > 1 else '/home/user/art-src/polyhaven'; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/world/data')
rd = lambda n: np.asarray(Image.open(f'{SRC}/{n}').convert('RGB'), np.float32) / 255
def save(n, a, q): p = os.path.join(OUT, n); Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255 + .5)).save(p, quality=q, method=6); print(n, os.path.getsize(p) // 1024, 'KB', a.shape)
half = lambda a: a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2, -1).mean((1, 3))
def blur(a, r):
    f = np.fft.rfft2(a, axes=(0, 1)); y = np.fft.fftfreq(a.shape[0])[:, None]; x = np.fft.rfftfreq(a.shape[1])[None]; return np.fft.irfft2(f * np.exp(-2 * (np.pi * r) ** 2 * (x * x + y * y)), a.shape[:2], axes=(0, 1))
def packed(name, src, keep, disp=.25, q=84, small=False, gain=1.):
    c, n, h = rd(src + '_diff_1k.jpg'), rd(src + '_nor_gl_1k.jpg'), rd(src + '_disp_1k.jpg')[..., 0]; l = c @ np.float32([.3, .55, .15]); l = l - blur(l, 90) * (1 - keep); h = h - blur(h, 60); l = (l - l.mean()) / l.std() * .17 * gain + (h - h.mean()) / h.std() * .17 * disp + .5
    a = np.stack([l, n[..., 0], n[..., 1]], -1); save(name, half(a) if small else a, q)
packed('bed.webp', 'cliff_side', .4, .5); packed('broken.webp', 'rock_face_03', .4, .5, small=True); packed('turf.webp', 'grass_ground', .3, .3, small=True, q=80)
save('litter.webp', half(rd('forest_leaves_02_diff_1k.jpg')), 80)
def hdr(n):
    b = open(f'{SRC}/{n}', 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); _, H, _, W = b[i:j].split(); H, W = int(H), int(W); d = np.frombuffer(b, np.uint8, offset=j + 1); o = np.zeros((H, W, 4), np.uint8); k = 0
    for y in range(H):
        k += 4
        for c in range(4):
            x = 0
            while x < W:
                m = int(d[k])
                if m > 128: o[y, x:x + m - 128, c] = d[k + 1]; x += m - 128; k += 2
                else: o[y, x:x + m, c] = d[k + 1:k + 1 + m]; x += m; k += 1 + m
    return o[..., :3] * np.exp2(o[..., 3:].astype(np.float32) - 136)
# The sky: how much cloud there is, and how bright its lit and shaded parts are. The game gives it the colour of the hour.
s = hdr('kloofendal_48d_partly_cloudy_puresky_2k.hdr'); H, W = s.shape[:2]; s = s[:H // 2 + 8]; r, b, l = s[..., 0], s[..., 2], s @ np.float32([.3, .55, .15]); st = lambda a, b_, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b_ - a), 0, 1))
yy, xx = np.mgrid[:s.shape[0], :W]; sy, sx = np.unravel_index(np.argmax(blur(l, 3)), l.shape); el, az = (.5 - yy / H) * np.pi, xx / W * 2 * np.pi; e0, a0 = (.5 - sy / H) * np.pi, sx / W * 2 * np.pi; near = np.degrees(np.arccos(np.clip(np.sin(el) * np.sin(e0) + np.cos(el) * np.cos(e0) * np.cos(az - a0), -1, 1)))
ratio = r / np.maximum(b, 1e-4); base = np.array([np.percentile(ratio[(near > a) & (near < a + 6) & (yy < H * .47)], 12) if ((near > a) & (near < a + 6) & (yy < H * .47)).sum() > 50 else np.nan for a in range(0, 180, 6)]); base = np.interp(near, np.arange(3, 183, 6)[~np.isnan(base)], base[~np.isnan(base)]); low = 1 - st(0, .13, el); den = st(.10 + .1 * low, .5, ratio - base)
lit = np.log2(np.maximum(l, 1e-3)); m = np.median(lit[(den > .6) & (near > 25)]); lit = np.clip(.62 + (lit - m) * .3, 0, 1); print('sun', sx / W, np.degrees(e0), 'cloud', den.mean()); save('clouds.webp', np.stack([den, lit, st(.02, .3, ratio - base)], -1), 82)
