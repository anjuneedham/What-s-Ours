import sys, os, numpy as np
from PIL import Image
a = np.asarray(Image.open(sys.argv[1]).convert('RGB'), np.float32) / 255; k = 4; h, w = a.shape[:2]; a = a.reshape(h // k, k, w // k, k, 3).mean((1, 3)); al = a[..., 2:]; c = np.where(al > 0, a[..., :2] / np.maximum(al, 1e-3), 0); m = al[..., 0] > 0
# Colour is carried a little way past the edge, so that no dark rim shows from afar.
for _ in range(12):
    s = np.zeros_like(c); n = np.zeros(m.shape)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): q = np.roll(m, (dy, dx), (0, 1)); s += np.roll(c, (dy, dx), (0, 1)) * q[..., None]; n += q
    f = ~m & (n > 0); c[f] = s[f] / n[f][:, None]; m = m | f
# Brightness is kept as a square root and squared again in the game (see farMat).
o = np.concatenate([c, al], 2); p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/world/data/far.webp'); Image.fromarray(np.uint8(o * 255 + .5)).save(p, lossless=True, method=6); print(os.path.getsize(p) // 1024, 'KB', o.shape)
