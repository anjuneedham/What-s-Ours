"""Packs what mountains.mjs made. mount.webp: r, g = which way the ground faces (x, z), b = ridge or hollow (0.5 is even ground). mount.bin: heights, 256 x 256, in quarter metres, gzipped."""
import gzip, os, sys, numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/world/data'); N = 1024; C = 2400 / N; z = np.fromfile(sys.argv[1], '<f4')[:N * N].reshape(N, N)
rng = np.random.default_rng(4); f = np.fft.fftfreq(N)[:, None], np.fft.rfftfreq(N)[None]; k = np.hypot(*f) * N
def soft(a, r): return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * r / N * k) ** 2), (N, N))
def noise(lo, hi): a = np.fft.irfft2(np.fft.rfft2(rng.normal(size=(N, N))) * (k > lo) * (k < hi) / np.maximum(k, 1) ** 1.4, (N, N)); return a / a.std()
# Bend it a little, so that no valley runs along the grid it was cut on.
y, x = np.mgrid[:N, :N].astype(np.float64); u, v = x + noise(5, 40) * 9, y + noise(5, 40) * 9; i, j = np.floor(u).astype(int), np.floor(v).astype(int); a, b = u - i, v - j; g = lambda J, I: z[J % N, I % N]
z = (g(j, i) * (1 - a) + g(j, i + 1) * a) * (1 - b) + (g(j + 1, i) * (1 - a) + g(j + 1, i + 1) * a) * b; z = soft(z, .7)
gx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / 2 / C; gy = (np.roll(z, -1, 0) - np.roll(z, 1, 0)) / 2 / C; l = np.sqrt(gx ** 2 + gy ** 2 + 1); c = (z - soft(z, 5)) * .06 + (z - soft(z, 22)) * .02
im = np.stack([-gx / l * .5 + .5, -gy / l * .5 + .5, np.clip(c + .5, 0, 1)], -1); p = os.path.join(OUT, 'mount.webp'); Image.fromarray(np.uint8(im * 255 + .5)).save(p, quality=78, method=6)
h = soft(z, 1.6)[::4, ::4]; q = os.path.join(OUT, 'mount.bin'); d = np.round(h * 4).clip(0, 65535).astype(np.int32); e = np.diff(d, axis=1, prepend=0); e = ((e << 1) ^ (e >> 31)).astype('<u2'); r = e.tobytes(); open(q, 'wb').write(gzip.compress(np.frombuffer(r, np.uint8).reshape(-1, 2).T.tobytes(), 9, mtime=0))
print(h.min(), h.max(), np.percentile(np.hypot(gx, gy), [50, 90]), os.path.getsize(p) // 1024, os.path.getsize(q) // 1024, 'KB'); np.save('/tmp/mz.npy', z) if os.environ.get('KEEP') else None
