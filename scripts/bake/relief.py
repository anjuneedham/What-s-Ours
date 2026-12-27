"""Bakes real Siberian relief into the game.

Elevation: AWS Terrain Tiles (SRTM, GMTED2010, ETOPO1, ArcticDEM). Rivers, lakes, coast: Natural Earth (public domain).
Each place is a real square of ground at one scale in all three directions, so slopes are true. River gradients are
taken out (height above the nearest channel) because the game has one water level. The outer rim is the game's own.
Usage: python3 relief.py <cache dir> [ids]   (needs numpy, pillow, pyshp). With ids, only those places are baked, and added to
relief.json; everything already in the file is left exactly as it was.
"""
import base64, concurrent.futures as cf, gzip, heapq, io, json, math, os, sys, urllib.request, zipfile
import numpy as np
from PIL import Image
CACHE = sys.argv[1]; ONLY = sys.argv[2:]; OUT = os.path.join(os.path.dirname(__file__), '../../src/world/data'); os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)
N = 256
# id, lat, lon, km across, vertical stretch, water: 'river' or lake/sea level in metres
PLACES = [
 ('charysh', 51.4425, 83.1545, 7.2, 1.25, 'river'), ('teletskoye', 51.60, 87.665, 9.0, 1.0, 434), ('kurai', 50.175, 87.915, 9.0, 1.7, 'river'), ('belukha', 49.885, 86.555, 11.0, 0.9, 'river'),
 ('yenisei', 55.925, 92.70, 8.0, 1.15, 'river'), ('baikal', 53.205, 107.33, 8.0, 1.6, 456), ('chara', 56.86, 118.13, 10.0, 1.7, 'river'), ('lena', 61.10, 127.36, 7.0, 1.5, 'river'),
 ('batagay', 67.58, 134.77, 7.0, 1.7, 'river'), ('putorana', 68.95, 94.35, 11.0, 1.0, 'river'),
 # Off the long road.
 ('edge', 51.578, 82.537, 10.0, 1.9, 'river'),
]
def tile(z, x, y):
    p = f'{CACHE}/{z}_{x}_{y}.png'
    if not os.path.exists(p):
        for k in range(4):
            try: b = urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', timeout=30).read(); open(p, 'wb').write(b); break
            except Exception as e:
                if k == 3: raise
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float64); return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
def px(lon, lat, z):
    n = 256 * 2 ** z; return (lon + 180) / 360 * n, (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
def sample(lon, lat, z):
    X, Y = px(lon, lat, z); X = X - .5; Y = Y - .5; x0, x1, y0, y1 = [int(v) // 256 for v in (X.min(), X.max() + 1, Y.min(), Y.max() + 1)]
    ks = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
    with cf.ThreadPoolExecutor(12) as ex: ts = dict(zip(ks, ex.map(lambda k: tile(z, k[0] % 2 ** z, k[1]), ks)))
    M = np.block([[ts[(x, y)] for x in range(x0, x1 + 1)] for y in range(y0, y1 + 1)]); X = X - x0 * 256; Y = Y - y0 * 256; i = np.floor(X).astype(int); j = np.floor(Y).astype(int); u = X - i; v = Y - j
    i1 = np.minimum(i + 1, M.shape[1] - 1); j1 = np.minimum(j + 1, M.shape[0] - 1)
    return M[j, i] * (1 - u) * (1 - v) + M[j, i1] * u * (1 - v) + M[j1, i] * (1 - u) * v + M[j1, i1] * u * v
def blur(a, n):
    for _ in range(n):
        p = np.pad(a, 1, mode='edge'); a = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:] + 4 * p[1:-1, 1:-1]) / 8
    return a
def channels(h):
    """Priority flood, then D8 accumulation: where the water really goes."""
    H, W = h.shape; f = np.full((H, W), np.inf); to = {}; q = []; order = []
    for j in range(H):
        for i in range(W):
            if j in (0, H - 1) or i in (0, W - 1): f[j, i] = h[j, i]; heapq.heappush(q, (h[j, i], j, i)); to[(j, i)] = None
    while q:
        e, j, i = heapq.heappop(q); order.append((j, i))
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                y, x = j + a, i + b
                if (a or b) and 0 <= y < H and 0 <= x < W and f[y, x] == np.inf: f[y, x] = max(h[y, x], e); to[(y, x)] = (j, i); heapq.heappush(q, (f[y, x] + 1e-4 * math.hypot(a, b), y, x))
    acc = np.ones((H, W))
    for c in reversed(order):
        t = to[c]
        if t: acc[t] += acc[c]
    return acc, f
def edt(mask):
    H, W = mask.shape; pts = np.argwhere(mask); Y, X = np.mgrid[:H, :W]; d = np.full((H, W), 1e9); near = np.zeros((H, W), int)
    for s in range(0, len(pts), 400):
        p = pts[s:s + 400]; e = (Y[..., None] - p[:, 0]) ** 2 + (X[..., None] - p[:, 1]) ** 2; k = e.argmin(-1); m = np.take_along_axis(e, k[..., None], -1)[..., 0]; u = m < d; d[u] = m[u]; near[u] = s + k[u]
    return np.sqrt(d), near, pts
WORLD = 1360.0
out = {}; prev = []
for pid, lat, lon, km, vz, water in PLACES:
    if ONLY and pid not in ONLY: continue
    mlat = km / 111.32; mlon = km / (111.32 * math.cos(math.radians(lat))); g = np.linspace(-.5, .5, N + 1); LON, LAT = np.meshgrid(lon + g * mlon, lat - g * mlat); h = sample(LON, LAT, 12 if lat < 60 else 11 if lat > 66 else 12); raw = (float(h.min()), float(h.max())); k = WORLD / (km * 1000) * vz
    step = WORLD / N
    if water == 'river':
        # Route on a wider window so the main river is the one with a real basin behind it.
        g2 = np.linspace(-1, 1, 2 * N + 1)[::2]; L2, A2 = np.meshgrid(lon + g2 * mlon, lat - g2 * mlat); wide = sample(L2, A2, 11); acc, _ = channels(blur(wide, 1)); q = N // 4; cw = acc[q:q + N // 2 + 1, q:q + N // 2 + 1]
        acc2, _ = channels(blur(h, 1)); big = np.kron(cw, np.ones((2, 2)))[:N + 1, :N + 1]; big = np.maximum.reduce([np.roll(np.roll(big, a, 0), b, 1) for a in (-3, 0, 3) for b in (-3, 0, 3)])
        thr = max(np.quantile(acc2, .985), 260); main = (acc2 > thr) & (big > 500)
        if main.sum() < 120: main = acc2 > thr
        d, near, pts = edt(main); ch = blur(h, 1)[pts[:, 0], pts[:, 1]]; base = blur(ch[near], 60); rel = np.maximum(h - base, 0) * k
        flow = np.log(np.maximum(acc2[pts[:, 0], pts[:, 1]], 1)); wd = blur(np.interp(flow[near], [5.5, 9.5], [7, 20]), 12); flat = (blur(h, 2) - base) * k < .35
        wd = np.where(flat & (d * step < 60), np.maximum(wd, np.minimum(d * step + 6, 46)), wd); wd = blur(wd, 4); t = np.clip((d * step - wd * .5) / 14, 0, 1); t = t * t * (3 - 2 * t); y = -1.0 + t * (np.maximum(rel, 1.35) + 1.0)
    else:
        rel = (h - water) * k; y = np.where(rel < .25, -1.0 - np.minimum(3, np.maximum(0, -rel)), np.maximum(rel, .5)); y = blur(y, 1)
    y = blur(y, 1); y = np.clip(y, -4, 620); q16 = np.round(y * 50 + 400).astype(np.int32)  # 2 cm steps
    dx = q16.copy(); dx[:, 1:] -= q16[:, :-1]; dx[1:, 1:] -= (q16[:-1, 1:] - q16[:-1, :-1]); dx[1:, 0] = q16[1:, 0] - q16[:-1, 0]; zz = np.where(dx >= 0, dx * 2, -dx * 2 - 1).astype(np.uint16).ravel()
    b = gzip.compress(np.concatenate([(zz & 255).astype(np.uint8), (zz >> 8).astype(np.uint8)]).tobytes(), 9); out[pid] = {'lat': lat, 'lon': lon, 'km': km, 'vz': vz, 'min': round(raw[0]), 'max': round(raw[1]), 'h': base64.b64encode(b).decode()}
    print(pid, 'real', [round(v) for v in raw], 'game', round(float(y.min()), 1), round(float(y.max()), 1), 'water %.0f%%' % (100 * (y < 0).mean()), len(b) // 1024, 'KB', flush=True)
    gy, gx = np.gradient(y, step); sh = np.clip(.62 + (gx * .7 + gy * .7) * .8, 0, 1.2); im = np.stack([sh * 150 + y / y.max() * 80, sh * 170 + y / y.max() * 50, sh * 110 + y / y.max() * 90], -1); im[y < 0] = (50, 100, 140); prev.append(np.clip(im, 0, 255).astype(np.uint8))
if ONLY:
    Image.fromarray(np.hstack(prev)).save(f'{CACHE}/only.png'); f = f'{OUT}/relief.json'; old = json.load(open(f))
    # The same conic as the map below, for the pins.
    p1, p2, p0, l0 = [math.radians(v) for v in (52, 68, 58, 103)]; nn = (math.sin(p1) + math.sin(p2)) / 2; C = math.cos(p1) ** 2 + 2 * nn * math.sin(p1); r0 = math.sqrt(C - 2 * nn * math.sin(p0)) / nn
    for pid, v in out.items(): th = nn * (math.radians(v['lon']) - l0); r = math.sqrt(C - 2 * nn * math.sin(math.radians(v['lat']))) / nn; v['pin'] = [round((r * math.sin(th) + .40) / .87, 4), round((.335 - r0 + r * math.cos(th)) / .87 * 1400 / 860, 4)]
    json.dump({**old, **out}, open(f, 'w'), separators=(',', ':')); print({k: v['pin'] for k, v in out.items()}); sys.exit()
Image.fromarray(np.block([[[prev[r * 5 + c]] for c in range(5)] for r in range(2)]) if False else np.vstack([np.hstack(prev[r * 5:r * 5 + 5]) for r in range(2)])).save(f'{CACHE}/places.png')

# ---- the whole of Siberia, on an equal-area conic so nothing in the north is swollen
import shapefile
p1, p2, p0, l0 = [math.radians(v) for v in (52, 68, 58, 103)]; nn = (math.sin(p1) + math.sin(p2)) / 2; C = math.cos(p1) ** 2 + 2 * nn * math.sin(p1); r0 = math.sqrt(C - 2 * nn * math.sin(p0)) / nn
def fwd(lon, lat): th = nn * (np.radians(lon) - l0); r = np.sqrt(np.maximum(C - 2 * nn * np.sin(np.radians(lat)), 0)) / nn; return r * np.sin(th), r0 - r * np.cos(th)
def inv(x, y): r = np.hypot(x, r0 - y); th = np.arctan2(x, r0 - y); return np.degrees(l0 + th / nn), np.degrees(np.arcsin(np.clip((C - (r * nn) ** 2) / (2 * nn), -1, 1)))
MW, MH = 1400, 860; X0, X1 = -.40, .47; S = MW / (X1 - X0); Y1 = .335; mx = lambda x: (x - X0) * S; my = lambda y: (Y1 - y) * S
U_, V_ = np.meshgrid((np.arange(MW) + .5) / S + X0, Y1 - (np.arange(MH) + .5) / S); LON, LAT = inv(U_, V_); LON = (LON + 180) % 360 - 180; E = sample(np.where(LON < -170, LON + 360, LON), np.clip(LAT, 30, 82), 5)
gy, gx = np.gradient(blur(E, 1)); sh = np.clip(.72 + (gx + gy) * .0016, .25, 1.25); t = np.clip(E / 2600, 0, 1)[..., None]; land = (np.array([120, 116, 74]) * (1 - t) + np.array([196, 170, 128]) * t); land = np.where((t > .55), land * (1 - (t - .55)) + np.array([235, 228, 214]) * (t - .55), land); im = land * sh[..., None]; sea = np.array([44, 62, 66]) * np.ones(3); im[E < -1] = sea
R = np.random.default_rng(4); im *= (1 + blur(R.normal(0, .16, (MH, MW)), 1))[..., None]; pic = Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)); from PIL import ImageDraw; d = ImageDraw.Draw(pic, 'RGBA')
def shp(name):
    p = f'{CACHE}/{name}.zip'
    if not os.path.exists(p): open(p, 'wb').write(urllib.request.urlopen(f'https://naturalearth.s3.amazonaws.com/50m_physical/{name}.zip', timeout=60).read())
    z = zipfile.ZipFile(p); return shapefile.Reader(shp=io.BytesIO(z.read(name + '.shp')), dbf=io.BytesIO(z.read(name + '.dbf')), shx=io.BytesIO(z.read(name + '.shx')), encoding='utf-8')
def lines(s):
    P = list(s.points); ps = list(s.parts) + [len(P)]
    for a, b in zip(ps, ps[1:]):
        q = np.array(P[a:b]); 
        if len(q) < 2 or q[:, 0].max() < 50 or q[:, 1].max() < 40: continue
        x, y = fwd(q[:, 0], q[:, 1]); yield [(float(mx(u)), float(my(v))) for u, v in zip(x, y)]
names = set()
for r in shp('ne_50m_rivers_lake_centerlines').iterShapeRecords():
    for l in lines(r.shape): d.line(l, fill=(58, 92, 100, 235), width=2 if r.record['scalerank'] > 4 else 3)
for r in shp('ne_50m_lakes').iterShapeRecords():
    for l in lines(r.shape):
        if len(l) > 2: d.polygon(l, fill=(48, 78, 88, 255))
for r in shp('ne_50m_coastline').iterShapeRecords():
    for l in lines(r.shape): d.line(l, fill=(24, 22, 18, 200), width=2)
pic.save(f'{CACHE}/siberia.png'); pic.save(f'{OUT}/siberia.webp', quality=72, method=6)
pins = {}
for pid, lat, lon in [('home', 51.3975, 84.676)] + [(p[0], p[1], p[2]) for p in PLACES]: x, y = fwd(lon, lat); pins[pid] = [round(float(mx(x)) / MW, 4), round(float(my(y)) / MH, 4)]; out.setdefault(pid, {'lat': lat, 'lon': lon})['pin'] = pins[pid]
json.dump(out, open(f'{OUT}/relief.json', 'w'), separators=(',', ':')); print(pins, os.path.getsize(f'{OUT}/relief.json') // 1024, 'KB', os.path.getsize(f'{OUT}/siberia.webp') // 1024, 'KB')
