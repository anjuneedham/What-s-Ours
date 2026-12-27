"""Denny at fourteen: head and hands resculpted younger and softer, painted, and given faces to make."""
from people_kit import *
B = H['bodies']['girl']; JB = {k: np.array(v) / 10 for k, v in B['j'].items()}
eye_ = pt(B['hair']['@eyes']['p']); L_ = eye_[eye_[:, 0] > 0]; EC = (L_.min(0) + L_.max(0)) / 2; ER = (L_[:, 0].max() - L_[:, 0].min()) / 2; EC[2] = L_[:, 2].max() - ER; EX, EY, EZ = EC; AGE = int(os.environ.get('AGE', '14')); OLD = (AGE - 14) / 3   # 14 is the approved face; it lengthens and firms up to 17
GROW = 1.09 - .035 * OLD; MOUTH = 1.2106 - EY; LONG = -.03 - .05 * OLD; DROP = -LONG * (-.012 - MOUTH)   # how much longer the lower face is, and what that does to the mouth
# Colours, and how the brows sit: height, weight, straightness. neander_head.py puts his own here.
TINT = dict(skin='#b98662', flush='#b5654c', red=1., pale='#d3a27c', socket='#8c5a46', freckle='#7d4a31', dots=.5, many=.50, lip='#a05a49', lip2='#b9685a', part='#4d211c', brow='#2b1a11', by=.0178, bh=1., arch=1., lash='#1c0f0a', rim='#6d3a2e', scalp='#23150f', hands='#a26c50', full=1., cover=1., hairs=700, start=(-.04, .1), seam=.0012, spots=(300, 40), iris='#4a2a14', iris2='#a0682c')
def older(p):
    """What three years do: puppy fat goes from the cheeks, the chin and the bridge of the nose come forward, the ridge firms."""
    if not OLD: return p
    x, y, z = p.T; v = y - EY; ax = np.abs(x); face = smooth(.02, .06, z) * smooth(-.14, -.11, v); d = np.zeros_like(p); d[:, 2] = OLD * face * (.0016 * g_((v, .020, .010)) * smooth(.06, .035, ax) - .0022 * g_((ax, .040, .015), (v, -.050, .018)) + .0009 * g_((ax, .050, .012), (v, -.026, .010)) + .0018 * g_((ax, 0, .012), (v, -.014, .016)) + .0018 * g_((ax, 0, .016), (v, -.104, .014))); d[:, 0] = -np.sign(x) * OLD * face * .0022 * g_((ax, .050, .016), (v, -.055, .018)); return p + d
HE_ = os.environ.get('WHO') == 'neander'
def young(p):
    """Slightly bigger eyes, a gentle brow ridge, rounder cheek and forehead, a small nose, shorter jaw, a mouth at rest."""
    p = p.copy(); x, y, z = p.T; v = y - EY; ax = np.abs(x); s = np.sign(x); face = smooth(.02, .06, z) * smooth(-.13, -.1, v); d = np.zeros_like(p)
    d[:, 2] += face * (.0009 * g_((v, .019, .009)) * smooth(.062, .04, ax) + .0022 * g_((v, .058, .024), (ax, 0, .05)) + .0030 * g_((ax, .041, .017), (v, -.043, .02)) - .0032 * g_((ax, 0, .017), (v, -.045, .016)) - .0042 * g_((ax, 0, .03), (v, MOUTH, .018)) + .0045 * g_((ax, 0, .017), (v, -.098, .013)) + .0022 * g_((ax, 0, .009), (v, -.012, .014)) + .0015 * g_((ax, 0, .016), (v, .036, .014)))
    d[:, 1] += face * (.0032 * g_((ax, 0, .014), (v, -.045, .012)) + .0024 * g_((ax, .024, .009), (v, MOUTH, .008)) + .0004 * g_((v, .024, .012)) * smooth(.06, .035, ax) - .0011 * g_((ax, 0, .012), (v, MOUTH + .013, .005)) + .001 * g_((ax, 0, .012), (v, MOUTH - .013, .006)))
    d[:, 0] += s * face * (.0032 * g_((ax, .053, .016), (v, -.04, .022)) - .16 * ax * g_((ax, 0, .02), (v, -.046, .014)) - .055 * ax * g_((ax, .02, .02), (v, MOUTH, .014))); d[:, 0] -= x * .075 * smooth(-.045, -.1, v) * smooth(-.16, -.12, v) * smooth(-.03, .03, z); p += d
    for q in (1, -1): r = p - np.array([q * EX, EY, EZ]); w = smooth(.03, .012, np.sqrt(r[:, 0] ** 2 * .7 + r[:, 1] ** 2 * 1.4)) * smooth(-.03, 0, r[:, 2]); p += r * (GROW - 1) * w[:, None]
    v = p[:, 1] - EY; p[:, 1] += smooth(-.012, -.03, v) * smooth(-.02, .03, z) * np.clip(-.012 - v, 0, .095) * LONG * smooth(-.2, -.11, v)
    # Lips together: the upper comes down to the lower, along the line where they meet.
    ax = np.abs(p[:, 0]); lv = p[:, 1] - EY - (MOUTH - DROP + .0024); k = smooth(.0255, .020, ax) * g_((lv, 0, .0065)) * (p[:, 2] > .085); u = .5 + .5 * np.tanh(lv / .0004); p[:, 1] += k * (.0005 - .0021 * u); return p if HE_ else older(p)
FACES = ['blink', 'open', 'smile', 'raise', 'worry', 'round']
def express(p):
    """Offsets for the made faces, from where the features ended up."""
    x, y, z = p.T; s = np.sign(x); ax = np.abs(x); v = y - EY; fr = smooth(EZ - .03, EZ - .005, z); m = MOUTH - DROP; out = {}; Z = np.zeros_like(x); cor = g_((ax, .024, .011), (v, m, .011)); brow = g_((v, .026, .011)) * smooth(.062, .045, ax); inner = brow * g_((ax, 0, .022)); O = lambda X, Y, W: np.stack([s * X, Y, W], 1) * fr[:, None]
    lid = g_((ax, EX, .017), (v, -.0135, .008)); ch = g_((ax, .04, .017), (v, -.038, .018)); lips = g_((ax, 0, .026), (v, m, .013)); out['smile'] = O(cor * .0046 + ch * .0014, cor * .0052 + ch * .0032 + lid * .0017 - lips * .0004, -cor * .0032 + ch * .0024 - lips * .0012)
    out['raise'] = O(Z, brow * .0056 + g_((v, .05, .016)) * .0024, Z); out['worry'] = O(-inner * .0012, inner * .0062 - brow * .0008 - cor * .003, Z); out['round'] = O(-cor * .0062, lips * np.sign(v - m) * -.0004, lips * .0042); return out
def build(levels):
    p = pt(B['p']); f = rd(H['skin']['i']).reshape(-1, 3).astype(np.int64); W = np.zeros((len(p), len(BONES))); wi = rd(H['skin']['wi']).reshape(-1, 4); wv = rd(H['skin']['wv']).reshape(-1, 4) / 255.; np.add.at(W, (np.arange(len(p))[:, None], wi), wv); mi = rd(B['mi']); bl = np.zeros_like(p); tk = np.zeros_like(p); bl[mi] = pt(B['blink']); tk[mi] = pt(B['talk'])
    _, first, inv = np.unique(np.round(p * 20000).astype(int), axis=0, return_index=True, return_inverse=True); f = inv.ravel()[f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; p, W, bl, tk = p[first], W[first], bl[first], tk[first]
    k = BONES.index; hand = W[:, [k(a + s) for a in ('hand', 'fin', 'tip', 'thumb') for s in 'LR']].sum(1); wrist = np.zeros(len(p), bool)
    for s in 'LR': a, b = JB['fore' + s], JB['hand' + s]; t = ((p - a) @ (b - a)) / ((b - a) @ (b - a)); wrist |= (t > .72) & (np.linalg.norm(p - b, axis=1) < .16)
    keep = ((p[:, 1] > (1.115 if HE_ else 1.080) + .022 * smooth(.03, .07, np.abs(p[:, 0]))) & (np.abs(p[:, 0]) < .1)) | wrist | (hand > .3); f = f[keep[f].all(1)]; used = np.unique(f); re = np.full(len(p), -1); re[used] = np.arange(len(used)); f = re[f]; p, W, bl, tk = p[used], W[used], bl[used], tk[used]; hd = ((p[:, 1] > 1.0) & (np.abs(p[:, 0]) < .13))[:, None]; q = np.where(hd, young(p), p); b2 = np.where(hd, young(p + bl), p) - q; q = q + b2 * .13; b2 = b2 * .87; q[:, [0, 2]] *= 1 - .26 * hd * smooth(1.142, 1.10, q[:, 1])[:, None];   # under the clothes the neck draws in, so that no shoulder of theirs can push skin through
    t2 = np.where(hd, young(p + tk), p) - q; e = np.unique(np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1), axis=0); m = (smooth(.030, .016, np.abs(q[:, 0])) * smooth(.004, .016, q[:, 1] - EY) * smooth(.075, .055, q[:, 1] - EY) * (q[:, 2] > .07))[:, None]
    for _ in range(40):   # the frown the base was born with
        a = np.zeros_like(q); c = np.zeros((len(q), 1)); np.add.at(a, e[:, 0], q[e[:, 1]]); np.add.at(a, e[:, 1], q[e[:, 0]]); np.add.at(c, e[:, 0], 1); np.add.at(c, e[:, 1], 1); q = q + (a / np.maximum(c, 1) - q) * m * .5
    A = np.concatenate([q, b2, t2, W, hd.astype(float)], 1); res = []
    for i in range(max(levels) + 1):
        if i: f, A = loop(f, A)
        if i in levels: res.append((f, A.copy()))
    return res
def hairline(p):
    """Positive inside the hair."""
    x, y, z = p.T; ax = np.abs(x); v = y - EY; rag = .0040 * noise(x * 70 + 2, z * 70, seed=16) + .0022 * noise(x * 260, z * 260 + 5, seed=17)
    front = np.interp(ax, [0, .012, .03, .045, .056, .064, .072], [.0435, .0445, .0405, .031, .015, .000, -.014]); side = np.interp(z, [-.12, -.05, -.022, -.004, .014, .026, .04], [-.078, -.074, -.03, -.002, -.003, -.015, -.014]); return v + rag - (side + (front - side) * smooth(.028, .046, z))
def near(p, q):
    t = mu.kdtree.KDTree(len(q)); [t.insert(a, i) for i, a in enumerate(q)]; t.balance(); out = np.full(len(p), 9.)
    for i in np.where((p[:, 2] > EZ - .005) & (np.abs(p[:, 1] - EY) < .03) & (np.abs(p[:, 0]) < .07))[0]: out[i] = t.find(p[i])[2]
    return out
def dots(x, y, z): f = TINT['spots']; return noise(x * f[0], y * f[0], z * f[1], seed=6)
def paint(p, lash):
    """Colour and fine relief of the skin."""
    x, y, z = p.T; ax = np.abs(x); v = y - EY; N = len(p); c = np.tile(SK(TINT['skin']), (N, 1)); h = np.zeros(N); face = smooth(.02, .05, z) * smooth(-.125, -.105, v) * (ax < .1)
    def put(s, t):
        nonlocal c; c = c + (SK(s) - c) * np.clip(t, 0, 1)[:, None]
    m = noise(x * 60, y * 60, z * 60, seed=4) * .5 + noise(x * 170, y * 170, z * 170, seed=5) * .3; c *= (1 + .07 * m)[:, None]; put(TINT['flush'], TINT['red'] * face * (.2 * g_((ax, .04, .02), (v, -.036, .018)) + .2 * g_((ax, 0, .014), (v, -.042, .013)) + .15 * g_((ax, 0, .02), (v, -.1, .014)))); put(TINT['flush'], .4 * smooth(.066, .078, ax) * (z < .03) * (v < .03) * (v > -.06)); put(TINT['pale'], face * (.3 * g_((ax, 0, .03), (v, .05, .022)) + .25 * g_((ax, 0, .005), (v, -.018, .02)))); put(TINT['socket'], face * .4 * g_((ax, EX, .021), (v, 0, .012)))
    put(TINT['freckle'], TINT['dots'] * smooth(TINT['many'], TINT['many'] + .28, dots(x, y, z)) * face * (g_((ax, .024, .022), (v, -.03, .012)) + g_((ax, 0, .012), (v, -.024, .012))))
    lv = v - (MOUTH - DROP + .0015 + .0014 * smooth(.012, .026, ax)); hw = .0222; t = np.clip(ax / hw, 0, 1); top = TINT['full'] * .0074 * np.sqrt(1 - t ** 1.7) * (1 - .16 * g_((ax, 0, .004))); bot = TINT['full'] * .0086 * np.sqrt(1 - t ** 2.2); lip = np.where(lv > 0, smooth(1.12, .86, lv / np.maximum(top, 1e-4)), smooth(1.12, .84, -lv / np.maximum(bot, 1e-4))) * (ax < hw) * (z > .085) * face; put(TINT['lip'], lip * .72); put(TINT['lip2'], lip * .45 * g_((lv, -.006, .003), (ax, 0, .013))); put(TINT['part'], face * .8 * g_((lv, 0, TINT['seam'])) * smooth(.0245, .021, ax) * (z > .08)); h += lip * .00012 * noise(ax * 1500 + lv * 200, lv * 60, seed=9)
    # Brows, a hair at a time.
    bx = (ax - .0135) / .036; by = EY + TINT['by'] + .0040 * TINT['arch'] * np.sin(np.clip(bx, 0, 1) * 2.3) - .0045 * np.clip(bx, 0, 1) ** 3; hh = .0042 * (1 - .72 * np.clip(bx, 0, 1)) + .0008; hh = hh * TINT['bh']; u = (y - by) / hh; inb = smooth(*TINT['start'], bx) * smooth(1.03, .85, bx) * smooth(1.25, .55, np.abs(u)) * face * (z > .05); hr = (.78 + .3 * noise((ax * .75 - (y - by) * (1.1 - bx)) * TINT['hairs'], (y - by) * 130 + ax * 60, seed=11)) * inb; hr = np.minimum(hr * TINT['cover'], 1.18); put(TINT['brow'], hr * .82); h += hr * .00022
    put(TINT['lash'], .7 * smooth(.0028, .0012, near(p, lash)) * (z > EZ) * smooth(-.004, .002, v))
    for q in (1, -1): put(TINT['rim'], .6 * smooth(1.09, 1.0, np.linalg.norm(p - np.array([q * EX, EY, EZ]), axis=1) / (ER * GROW)) * (z > EZ + ER * .3))
    put(TINT['scalp'], smooth(-.004, .010, hairline(p) + .0030 * noise(ax * 500, v * 60 + z * 40, seed=12)) * (v > -.09) * (ax < .1) * (1 - smooth(.0665, .069, ax) * (v < .002) * (z > -.034) * (z < .021)))
    h += (noise(x * 900, y * 900, z * 900, seed=13) + noise(x * 1900, y * 1900, z * 1900, seed=14)) * .000035 * (1 - lip) - .00003 * smooth(.35, 0, np.abs(noise(x * 260 + 3, y * 260, z * 260, seed=15))) * (1 - lip); put(TINT['hands'], (ax > .13) * .35)
    if AGE >= 15 and not HE_:   # two fingers of ochre along each cheek, once her hand is on the wall
        for k, o in enumerate((-.024, -.036)): put('#8e2f16', face * smooth(.019, .024, ax) * smooth(.057, .049, ax) * smooth(.0036, .0022, np.abs(v - o + ax * .10 + .0009 * noise(ax * 160, k * 9., seed=21))) * (.62 + .3 * noise(x * 700, y * 700, z * 700, seed=22)))
    if AGE == 17 and HE_:   # the first of a beard: down on the lip, along the jaw and under the chin
        bd = np.maximum(g_((ax, .012, .014), (lv, .0125, .0045)) * .8, smooth(-.074, -.092, v) * smooth(.075, .05, ax) * (v > -.135)); bd = np.maximum(bd, smooth(.048, .060, ax) * smooth(-.028, -.05, v) * (v > -.12) * (z < .075)); put('#5a2712', bd * (z > -.005) * (1 - lip) * (.42 + .4 * noise(ax * 900, v * 260, z * 500, seed=23)))
    return c, h
LASH = young(pt(B['hair']['@lash']['p'])); LASH_F = rd(H['hair']['@lash']['i']).reshape(-1, 3).astype(int); LASH_UV = rd(H['hair']['@lash']['uv']).reshape(-1, 2) / 8000.
def eyeball(q, seg=48):
    """A ball looking forward (+z), with its colours."""
    T, P = np.meshgrid(np.linspace(0, math.pi, seg // 2 + 1), np.linspace(0, 2 * math.pi, seg, endpoint=False), indexing='ij'); a = T.ravel(); r = P.ravel(); d = np.stack([np.sin(a) * np.cos(r), np.sin(a) * np.sin(r), np.cos(a)], -1); iris = .425; p = d * (ER * GROW * (1 + .035 * smooth(.55, .1, a)))[:, None] + np.array([q * EX, EY, EZ]); fib = .5 + .5 * np.sin(r * 31 + 3 * np.sin(r * 7)); mixc = lambda c, s, t: c + (SK(s) - c) * np.clip(t, 0, 1)[:, None]; full = lambda s: np.tile(SK(s), (len(a), 1))
    c = mixc(full('#d9cfc4'), '#b98a78', smooth(.9, 1.35, a) * .6); ic = mixc(full(TINT['iris']), TINT['iris2'], smooth(iris - .06, .22, a) * (.45 + .4 * fib)); ic = mixc(ic, '#160b06', smooth(iris - .07, iris, a) * .85); ic = mixc(ic, '#040302', smooth(.225, .195, a)); c = c + (ic - c) * smooth(iris + .03, iris - .02, a)[:, None]
    i, j = np.meshgrid(np.arange(seg // 2), np.arange(seg), indexing='ij'); i = i.ravel(); j = j.ravel(); k = (j + 1) % seg; return p, np.stack([i * seg + j, (i + 1) * seg + j, (i + 1) * seg + k, i * seg + k], 1), c
if __name__ == '__main__':
    T_ = os.environ['TMP_OUT']; s = fresh(); (f, A), = build([3]); p = A[:, :3]; n = normals(p, f); c, h = paint(p, LASH); print(len(p), EC, ER); o = mesh('d', y_up(p + n * h[:, None]), f, col={'col': c}); show(o, 'col')
    for q in (1, -1): a, b, d = eyeball(q); show(mesh('e', y_up(a), b, col={'col': d}), 'col', .05)
    v = (0, EY - .03, .03); previews([f'{T_}/_p{i}.png' for i in range(3)], [(v, 0, .8, 0), (v, .7, .8, 0), (v, 1.57, .8, 0)])
