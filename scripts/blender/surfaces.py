"""Shrinks the Poly Haven CC0 surfaces and sky to what one scene needs, and shapes the far peaks."""
from kit import *
import json
fresh()
def src(n):
    i = bpy.data.images.load(f'{SRC}/{n}'); i.colorspace_settings.name = 'Non-Color'; w, h = i.size; a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); return a.reshape(h, w, 4)[..., :3]
def half(a): return (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
def pack(name, d, n, disp, qc=72, qn=72, small=False):
    c, m, h = src(d), src(n), src(disp)[..., :1]
    if small: c, m, h = half(c), half(m), half(h)
    save(name + '_c.webp', c, qc); save(name + '_n.webp', np.concatenate([m[..., :2], h], 2), qn)   # normal x, y and height
pack('side', 'cliff_side_diff_1k.jpg', 'cliff_side_nor_gl_1k.jpg', 'cliff_side_disp_1k.jpg')
pack('face', 'rock_face_03_diff_1k.jpg', 'rock_face_03_nor_gl_1k.jpg', 'rock_face_03_disp_1k.jpg')
pack('moss', 'mossy_rock_diff_1k.jpg', 'mossy_rock_nor_gl_1k.jpg', 'mossy_rock_disp_1k.jpg', small=True)
pack('bark', 'japanese_cedar_bark_diff_1k.jpg', 'japanese_cedar_bark_nor_gl_1k.jpg', 'japanese_cedar_bark_disp_1k.jpg', small=True)
s = src('champagne_castle_1_2k.hdr'); H, W = s.shape[:2]; k = 8; low = s.reshape(H // k, k, W // k, k, 3).mean((1, 3)); m = np.clip(low.max(-1, keepdims=True) / 8, 1 / 255, 1); m = np.ceil(m * 255) / 255
# Light: 256x128, colour in one file and strength in another, so an ordinary image can hold it.
save('light_c.webp', (low / (m * 8)) ** (1 / 2.2), 92); save('light_m.webp', np.repeat(m, 3, 2) ** .5, 92)
v0 = int(H * .45); sky = s[v0:]; save('sky.webp', np.clip(1 - np.exp(-sky * .9), 0, 1) ** (1 / 2.2), 80); print('sky rows', v0, H)
# Far peaks: a height grid, ridged and then worn by sliding material downhill.
nx, nz = 220, 72; x, z = np.meshgrid(np.linspace(-900, 1000, nx), np.linspace(0, 1, nz)); a = 0; w = 1; f = 1 / 330; am = 1
for o in range(6): r = (1 - np.abs(noise(x * f + o * 9 + .3 * noise(x * f, z * 700 * f, seed=90 + o), z * 640 * f + o * 5, seed=70 + o))) ** 2; a = a + r * am * w; w = np.clip(r * 1.6, 0, 1); f *= 2.05; am *= .5
h = a / a.max(); h = h ** 1.25 * (40 + 300 * smooth(0, .75, z)) * (.62 + .38 * noise(x / 420, z * 1.3, seed=99))
for _ in range(14):
    for ax in (0, 1): d = np.diff(h, axis=ax); e = np.clip(np.abs(d) - 11, 0, None) * np.sign(d) * .22; pad = [(0, 0), (0, 0)]; pad[ax] = (0, 1); h = h + np.pad(e, pad); pad[ax] = (1, 0); h = h - np.pad(e, pad)
np.round(np.clip(h, 0, 600) * 50).astype('<u2').tofile(os.path.join(OUT, 'peaks.bin')); print('peaks', nx, nz, h.max())
