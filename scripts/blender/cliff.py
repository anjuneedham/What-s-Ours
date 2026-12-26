"""The north wall of the home valley: buttresses, gullies, tilted beds, joints, ledges. Game metres; the wall runs along x and faces +z."""
from kit import *
fresh(); X0, X1, TOP = -190., 250., 92.; NS, NT = 3000, 640
s = np.linspace(X0, X1, NS, dtype=np.float32)[None]; t = np.linspace(-6, TOP, NT, dtype=np.float32)[:, None]; S, T = np.broadcast_arrays(s, t); S = S.copy(); T = T.copy()
wx = S + 9 * fbm(S / 45, T / 60, oct=3, seed=3); 
# Large plan: the wall swings in and out, then ribs, then gullies cut right through it.
big = 13 * fbm(S / 95, T * 0 + 3.1, oct=2, seed=9)
def rib(period, seed, sharp): c = wx / period + .35 * noise(S / 60, T / 70, seed=seed); f = np.abs((c + hashf(np.floor(c), np.full_like(c, seed)) * 0) % 1 * 2 - 1); return 1 - f ** sharp
ribs = 7.5 * rib(37, 5, 1.6) * (.55 + .45 * noise(S / 80, T / 50, seed=6)) + 3.2 * rib(14.5, 11, 1.4) * smooth(-.4, .5, noise(S / 40, T / 28, seed=12))
g = np.zeros_like(S); R = np.random.default_rng(4)
for x in np.arange(X0 + 25, X1, 41): c = x + R.uniform(-9, 9) + (T - 30) * R.uniform(-.22, .22) + 3.5 * noise(T / 17, T * 0 + x, seed=21); w = R.uniform(2.2, 4.5) * (1 + T / 55); g += R.uniform(6, 11) * np.exp(-np.abs((S - c) / w) ** 1.5)
def facets(size, tall, tilt, seed, px=None):
    """Rock breaks along planes: every cell of a jittered grid is one flat face, tipped its own way, meeting the next at an edge."""
    a = (px if px is not None else S) / size; b = T / tall; i0 = np.floor(a); j0 = np.floor(b); best = np.full(S.shape, -1e9, np.float32)
    for dj in (-1, 0, 1):
        for di in (-1, 0, 1):
            i = i0 + di; j = j0 + dj; cx = i + .5 + .8 * (hashf(i, j, j * 0 + seed) - .5); cy = j + .5 + .8 * (hashf(i, j, j * 0 + seed + 1) - .5); dx = (a - cx) * size; dy = (b - cy) * tall; r2 = (a - cx) ** 2 + (b - cy) ** 2
            h = (hashf(i, j, j * 0 + seed + 2) - .5) * tilt * size + dx * (hashf(i, j, j * 0 + seed + 3) - .5) * tilt * 2 + dy * (hashf(i, j, j * 0 + seed + 4) - .42) * tilt * 1.5 - r2 * size * .55; best = np.maximum(best, h)
    return best + size * .12
# Towers: broad planes the height of the wall, then fractured faces inside them.
wob = S + 5 * fbm(S / 30, T / 40, oct=3, seed=30)
F1 = facets(26, 46, .62, 101, wob); F2 = facets(10, 19, .55, 111, wob + 3 * noise(S / 9, T / 14, seed=112)); F3 = facets(3.6, 6.4, .5, 121, wob); F4 = facets(1.25, 1.9, .5, 131, wob)
# A few hard beds, tilted, that come and go along the wall: ledges for snow, not a staircase.
q = T + .21 * S + 5 * fbm(S / 60, T / 50, oct=3, seed=31) + .8 * fbm(S / 7, T / 7, oct=2, seed=33); edges = np.cumsum(np.random.default_rng(8).choice([3.5, 6, 9, 14, 19], 60)) - 75; b = np.clip(np.searchsorted(edges, q.ravel()).reshape(q.shape), 1, 59); lo = edges[b - 1]; hi = edges[b]; u = (q - lo) / (hi - lo); hard = hashf(b, b * 0 + 5)
here = smooth(-.25, .35, noise(S / 26, b * 1.0 + .5, seed=35)); bed = 1.9 * here * smooth(1, .985, u) * smooth(.55, .97, u) * (hard > .3) - 1.3 * here * smooth(.09, .0, u)
# Cracks: long, thin, mostly upright.
c1 = np.abs(noise((wob + .25 * T) / 7.5, T / 38, seed=141)); c2 = np.abs(noise((wob - .5 * T) / 5.5, T / 26, seed=142)); crack = -1.1 * smooth(.05, 0, c1) - .6 * smooth(.045, 0, c2)
rough = .5 * fbm(S / 4, T / 4, oct=6, gain=.55, seed=51); block = crack
back = .24 * np.maximum(T, 0) + 6 * smooth(24, 70, T) + 3.2 * smooth(24, 27, q % 48) + 2.2 * smooth(9, 10.5, (q + 11) % 48)
Z = -240 + big * .5 + ribs - g + F1 * .85 + F2 * .8 + F3 * .75 + F4 * .6 - back + bed + crack + rough
crest = 46 + 19 * fbm(S / 70, S * 0 + 7, oct=3, seed=71) + 9 * rib(37, 5, 1.2) + 7 * np.abs(noise(S / 9, S * 0, seed=74)) + 3 * noise(S / 3.1, S * 0, seed=75) - g * 1.3; crest = crest[320:321]
Z -= np.maximum(T - crest, 0) * 1.5 * (1 + .5 * noise(S / 7, T / 7, seed=72)); Y = np.where(T > crest, crest + (T - crest) * .45, T) + .25 * fbm(S / 3, T / 3, oct=3, seed=73)
V = np.stack([S, Y, Z], -1).reshape(-1, 3); idx = np.arange(NS * NT).reshape(NT, NS); F = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4); UV = np.stack([(S - X0) / (X1 - X0), (T + 6) / (TOP + 6)], -1).reshape(-1, 2)
P = V.reshape(NT, NS, 3); du = np.gradient(P, axis=1); dv = np.gradient(P, axis=0); N = np.cross(du, dv); N /= np.linalg.norm(N, axis=-1, keepdims=True); print('normal z', N[..., 2].mean())
W_, H_ = 2560, 576
def fit(a):   # area-average onto the texture grid
    yi = (np.arange(NT) * H_ // NT); xi = (np.arange(NS) * W_ // NS); o = np.zeros((H_, W_, a.shape[-1])); n = np.zeros((H_, W_, 1)); np.add.at(o, (yi[:, None], xi[None]), a); np.add.at(n, (yi[:, None], xi[None]), 1); return o / np.maximum(n, 1)
nn = fit(N); nn /= np.maximum(np.linalg.norm(nn, axis=-1, keepdims=True), 1e-6); save('cliff_n.webp', nn * .5 + .5, 82)
high = mesh('high', y_up(V), F, UV); print('high', len(F) * 2)
low = high.copy(); low.data = high.data.copy(); low.name = 'cliff'; bpy.context.scene.collection.objects.link(low); decimate(low, 46000); print('low', len(low.data.polygons))
bpy.context.scene.world = bpy.data.worlds.new('w'); bpy.context.scene.world.light_settings.distance = 14
ao = bake('AO', low, high, (1280, 288), 24, .6)
# How far each point is sunk into, or stands out of, its surroundings: for damp cracks and pale edges.
def blur(a, r):
    for ax in (0, 1): c = np.cumsum(np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in (0, 1)], mode='edge'), ax); a = (np.take(c, np.arange(2 * r + 1, c.shape[ax]), ax) - np.take(c, np.arange(0, c.shape[ax] - 2 * r - 1), ax)) / (2 * r + 1)
    return a
cav = np.clip(.5 + (Z - blur(Z.astype(np.float64), 9)) * .32, 0, 1); hue = np.clip(.5 + .5 * (hashf(np.floor(wob / 26), np.floor(T / 46 + .5), b * 0 + 9) * 1.2 - .6) + .25 * fbm(S / 30, T / 20, seed=81), 0, 1); W_, H_ = 1280, 288; m = fit(np.stack([cav, cav, hue], -1)); m[..., 0] = ao[..., 0]; save('cliff_m.webp', m, 84)
from flesh import corners, game
from pack import write
vi, _, uv, idx = corners(low); p = game(low)[vi]; assert np.abs(p).max() * 60 < 32767; write(os.path.join(OUT, 'cliff.bin'), {'s': 60}, {'p': np.round(p * 60).astype(np.int16), 'uv': np.round(uv.clip(0, 1) * 65535).astype(np.uint16), 'i': idx.astype(np.uint16 if len(vi) < 65536 else np.uint32)}); print('cliff', len(vi), len(idx))
