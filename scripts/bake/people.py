"""Bakes the four people everyone in the game is made from: two female, two male.

Bodies, skin and hair come from MakeHuman data released as CC0; clothes are cut here from each body's own cross-sections.
Usage: python3 people.py <MakeHuman asset folder>   (needs numpy, pillow)
"""
import base64, gzip, io, json, math, os, struct, sys
import numpy as np
from PIL import Image, ImageFilter
SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/actors/data'); os.makedirs(OUT, exist_ok=True)
T = {'Uint32Array': '<u4', 'Uint8Array': 'u1', 'Float32Array': '<f4', 'Uint16Array': '<u2', 'Int16Array': '<i2', 'Int32Array': '<i4', 'Int8Array': 'i1'}
def load(f):
    b = gzip.decompress(open(f'{SRC}/{f}', 'rb').read()); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); o = 8 + n
    return h['meta'], {a['name']: np.frombuffer(b, T[a['type']], a['length'], o + a['offset']) for a in h['arrays']}
M, B = load('base.pack'); TM, TA = load('targets.pack'); P0 = B['positions'].reshape(-1, 3).astype(np.float64); NV = 13380
def target(k):
    o, n, s = TM['targets'][k]; i = TA['idx'][o:o + n].astype(int); d = np.stack([((TA[c + 'hi'][o:o + n].astype(np.uint16) << 8) | TA[c + 'lo'][o:o + n]).astype(np.int16) for c in 'xyz'], 1) * s; return np.cumsum(i), np.cumsum(d / s, 0) * s
def shape(sex, mix, feats):
    p = P0.copy()
    def add(k, w):
        i, d = target(k); np.add.at(p, i, d * w)
    for age, wa in mix['age'].items():
        for race, wr in mix['race'].items(): add(f'macrodetails/{race}-{sex}-{age}', wa * wr)
        for mu, wm in mix['muscle'].items():
            for we, ww in mix['weight'].items():
                add(f'macrodetails/universal-{sex}-{age}-{mu}muscle-{we}weight', wa * wm * ww)
                for k, w in (('height', mix.get('short', .5)), ): add(f'macrodetails/height/{sex}-{age}-{mu}muscle-{we}weight-minheight' if f'macrodetails/height/{sex}-{age}-{mu}muscle-{we}weight-minheight' in TM['targets'] else next(q for q in TM['targets'] if 'height' in q and f'{sex}-{age}-{mu}muscle-{we}weight-minheight' in q), wa * wm * ww * w)
    for k, w in feats.items():
        for q in ([k.replace('@', 'l'), k.replace('@', 'r')] if '@' in k else [k]): add(q, w)
    return p
NEAN = {'forehead/forehead-trans-backward': .55, 'forehead/forehead-nubian-decr': .45, 'forehead/forehead-scale-vert-decr': .5, 'eyebrows/eyebrows-trans-forward': .6, 'chin/chin-prominent-decr': .8, 'chin/chin-height-decr': .25, 'nose/nose-scale-horiz-incr': .42, 'nose/nose-volume-incr': .3, 'nose/nose-scale-depth-incr': .35, 'nose/nose-nostrils-width-incr': .25, 'head/head-back-scale-depth-incr': .75, 'head/head-scale-vert-decr': .22, 'mouth/mouth-trans-forward': .3, 'neck/neck-scale-horiz-incr': .35, 'torso/torso-scale-horiz-incr': .3}
def feats(k, **o): d = {a: b * k for a, b in NEAN.items()}; d.update({a.replace('__', '/').replace('_', '-'): b for a, b in o.items()}); return d
BODIES = {
 # Denny: half Neanderthal, half Denisovan. Lean, strong, young.
 'girl': shape('female', dict(age={'young': .72, 'child': .28}, race={'asian': .5, 'african': .25, 'caucasian': .25}, muscle={'average': .5, 'max': .5}, weight={'average': 1}, short=.35), {**feats(.55), 'head/head-age-decr': .25, 'mouth/mouth-scale-horiz-incr': .2, 'eyes/@-eye-scale-incr': .15}),
 'woman': shape('female', dict(age={'young': .75, 'old': .25}, race={'caucasian': .5, 'asian': .3, 'african': .2}, muscle={'average': .4, 'max': .6}, weight={'average': .6, 'max': .4}, short=.45), {**feats(.85), 'head/head-square': .3}),
 'boy': shape('male', dict(age={'young': .8, 'child': .2}, race={'caucasian': .8, 'african': .2}, muscle={'average': .4, 'max': .6}, weight={'average': 1}, short=.4), {**feats(1.0), 'head/head-age-decr': .3}),
 'man': shape('male', dict(age={'young': .65, 'old': .35}, race={'caucasian': .7, 'african': .15, 'asian': .15}, muscle={'max': 1}, weight={'average': .5, 'max': .5}, short=.5), {**feats(1.2), 'head/head-square': .4}),
}
# ---------- bones: MakeHuman's 163 folded into the ones the game animates
BN = ['hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'clavR', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'finL', 'finR', 'tipL', 'tipR', 'thumbL', 'thumbR', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR']; BI = {n: i for i, n in enumerate(BN)}
def fold(n):
    s = n[-1] if n.endswith(('.L', '.R')) else ''; q = n.split('.')[0]
    if q == 'root' or q.startswith('pelvis') or q == 'spine05': return 'hips'
    if q in ('spine04', 'spine03'): return 'spine'
    if q in ('spine02', 'spine01') or q.startswith('breast'): return 'chest'
    if q.startswith('neck'): return 'neck'
    for a, b in (('clavicle', 'clav'), ('shoulder', 'arm'), ('upperarm', 'arm'), ('lowerarm', 'fore'), ('wrist', 'hand'), ('metacarpal', 'hand'), ('finger1', 'thumb'), ('upperleg', 'leg'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'foot')):
        if q.startswith(a): return b + s
    if q.startswith('finger'): return ('fin' if q.endswith('-1') else 'tip') + s
    return 'head'
FM = np.array([BI[fold(b['name'])] for b in M['bones']]); W = np.zeros((len(P0), len(BN))); off = B['wOff']
own = np.repeat(np.arange(len(P0)), np.diff(off)); np.add.at(W, (own, FM[B['wBone']]), B['wVal']); W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
def jt(p, n, e='head'): return p[M['joints'][f'{n}____{e}']].mean(0)
def joints(p):
    J = {'hips': (jt(p, 'upperleg01.L') + jt(p, 'upperleg01.R')) / 2, 'spine': jt(p, 'spine04'), 'chest': jt(p, 'spine02'), 'neck': jt(p, 'neck01'), 'head': jt(p, 'head')}
    for s in 'LR':
        for a, b in (('clav', 'clavicle'), ('arm', 'upperarm01'), ('fore', 'lowerarm01'), ('hand', 'wrist'), ('fin', 'finger3-1'), ('tip', 'finger3-2'), ('thumb', 'finger1-2'), ('leg', 'upperleg01'), ('shin', 'lowerleg01'), ('foot', 'foot')): J[a + s] = jt(p, f'{b}.{s}')
        J['knuckle' + s] = jt(p, f'finger2-1.{s}') - jt(p, f'finger5-1.{s}'); J['toe' + s] = jt(p, f'toe1-1.{s}')
    return J
# ---------- which skin is worth drawing
fv = B['faceVerts'].reshape(-1, 4).astype(int); fu = B['faceUVs'].reshape(-1, 4).astype(int); uv = B['uvs'].reshape(-1, 2); dom = W.argmax(1)
ref = BODIES['boy']; Jr = joints(ref); armv = np.isin(dom, [BI[x + s] for x in ('arm', 'fore', 'hand', 'fin', 'tip', 'thumb') for s in 'LR'])
def hidden(v):
    d = BN[dom[v]]; y = ref[v, 1]
    if W[v, [BI['armL'], BI['armR']]].max() > .06: return False
    if d in ('hips', 'spine'): return True
    if d == 'chest' or d.startswith('clav'): return y < Jr['neck'][1] - .55
    if d.startswith('leg'): return y > Jr['shinL'][1] + 1.0
    if d.startswith('foot'): return True
    if d.startswith('shin'): return y < Jr['shinL'][1] - 1.55
    return False
hid = np.array([hidden(v) for v in range(NV)]); keep = [k for k in range(len(fv)) if fv[k].max() < NV and not hid[fv[k]].all()]
key = {}; idx = []; vsrc = []; vuv = []
for k in keep:
    q = []
    for a, b in zip(fv[k], fu[k]):
        if (a, b) not in key: key[(a, b)] = len(vsrc); vsrc.append(a); vuv.append(uv[b])
        q.append(key[(a, b)])
    idx += [q[0], q[1], q[2]] + ([q[0], q[2], q[3]] if q[3] != q[2] and q[3] != q[0] else [])
vsrc = np.array(vsrc); vuv = np.array(vuv); print('skin', len(vsrc), 'verts', len(idx) // 3, 'tris')
def normals(p):
    n = np.zeros_like(p); a, b, c, d = (p[fv[:, i]] for i in range(4)); f = np.cross(c - a, d - b)
    for i in range(4): np.add.at(n, fv[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def top4(w):
    i = np.argsort(-w, 1)[:, :4]; v = np.take_along_axis(w, i, 1); v = v / v.sum(1, keepdims=True); u = np.round(v * 255).astype(int); u[:, 0] += 255 - u.sum(1); return i.astype(np.uint8), u.astype(np.uint8)
# ---------- cutting clothes
class Cloth:
    def __init__(s): s.p = []; s.uv = []; s.w = []; s.c = []; s.i = []; s.tufts = []
    def loft(s, rings, ws, col, vs=None, closed=True, rep=3):
        """rings: list of (n,3). ws: matching weights."""
        n = len(rings[0]); base = len(s.p); m = n + 1
        for r, (ring, w) in enumerate(zip(rings, ws)):
            for k in range(m): s.p.append(ring[k % n]); s.w.append(w[k % n]); s.uv.append((k / n * rep, (vs[r] if vs is not None else r / (len(rings) - 1)))); s.c.append(col)
        for r in range(len(rings) - 1):
            for k in range(n): a = base + r * m + k; s.i += [a, a + m, a + 1, a + 1, a + m, a + m + 1]
def hull(pts, cen, ang, ax=(0, 2)):
    d = np.stack([np.sin(ang), np.cos(ang)], 1); q = pts[:, ax] - cen; sup = (q @ d.T).max(0)
    # Support function to radius: the tightest wrap that never dips inside.
    r = np.full(len(ang), 1e9)
    for k in range(len(ang)): c = np.cos(ang - ang[k]); m = c > .15; r[k] = (sup[m] / c[m]).min()
    return r
def smooth_ring(a, n):
    for _ in range(n): a = (np.roll(a, 1, -1) + np.roll(a, -1, -1) + 2 * a) / 4
    return a
def smooth_rows(a, n):
    for _ in range(n): b = a.copy(); b[1:-1] = (a[:-2] + a[2:] + 2 * a[1:-1]) / 4; a = b
    return a
def skinfrom(p, pts, k=10, block=()):
    body = np.where(~np.isin(dom[:NV], block))[0]; out = []
    for q in pts: d = ((p[body] - q) ** 2).sum(1); i = np.argpartition(d, k)[:k]; w = 1 / (d[i] + .02); out.append((W[body[i]] * w[:, None]).sum(0) / w.sum())
    return np.array(out)
def dress(name, p, J, sex):
    C = Cloth(); R = np.random.default_rng(5); A = 32; ang = np.arange(A) / A * 2 * math.pi; armI = [BI[a + s] for a in ('arm', 'fore', 'hand', 'fin', 'tip', 'thumb') for s in 'LR']; tor = p[:NV][W[:NV][:, armI].sum(1) < .45]; hipY = J['hips'][1]; kneeY = J['shinL'][1]; nk = J['neck'][1]
    hem = kneeY + (.95 if sex == 'f' else 1.35); topY = nk + .02; ys = np.concatenate([np.linspace(hem, hipY - .3, 8), np.linspace(hipY, topY, 17)]); rad = []; cen = []
    for y in ys:
        yy = max(y, hipY - 2.6); s = tor[np.abs(tor[:, 1] - yy) < .32]; s = s if y > hipY - .8 else tor[np.abs(tor[:, 1] - (hipY - .8)) < .5]; c = np.array([0, (s[:, 2].max() + s[:, 2].min()) / 2]); cen.append(c); rad.append(hull(s, c, ang))
    rad = smooth_rows(smooth_ring(np.array(rad), 2), 3); cen = smooth_rows(np.array(cen), 3); t = np.clip((ys - hem) / (hipY - hem), 0, 1); ease = np.where(ys < hipY, .22 + (1 - t) * .3, .17); u = np.clip((ys - nk + 1.0) / 1.0, 0, 1); rad = rad + ease[:, None] * (1 - .55 * u[:, None])
    fold = np.sin(ang * 7 + .7)[None] * .07 * (1 - t)[:, None] + np.sin(ang * 4 + 2)[None] * .05 * (1 - t)[:, None]; rad = rad + fold
    rings = [np.stack([cen[r][0] + np.sin(ang) * rad[r], np.full(A, y), cen[r][1] + np.cos(ang) * rad[r]], 1) for r, y in enumerate(ys)]; rings[0][:, 1] += np.sin(ang * 5) * .12 + R.normal(0, .1, A); ws = []
    legI, legR = BI['legL'], BI['legR']
    for r, y in enumerate(ys):
        w = skinfrom(p, rings[r], 14, armI) if y > hipY - .4 else np.zeros((A, len(BN))); 
        if y < hipY + .5:
            k = np.clip((hipY + .5 - y) / (hipY + .5 - hem), 0, 1); k = k ** .7 * .82; side = 1 / (1 + np.exp(-rings[r][:, 0] * 2.2)); v = np.zeros((A, len(BN))); v[:, 0] = 1 - k; v[:, legI] = k * side; v[:, legR] = k * (1 - side); f = np.clip((hipY + .5 - y) / .9, 0, 1); w = w * (1 - f) + v * f if y > hipY - .4 else v
        ws.append(w / w.sum(1, keepdims=True))
    C.loft(rings, ws, 0, (ys - hem) / 6, rep=3)
    C.tufts += [(rings[0], ws[0], 1, .55, 2), ]
    # Belt
    i = int(np.argmin(np.abs(ys - (hipY + 1.05)))); 
    for dy, g, c in ((0, .07, 3),): a = rings[i].copy(); ce = np.array([0, 0, cen[i][1]]); o = (a - [0, a[0, 1], cen[i][1]]); o[:, 1] = 0; o /= np.linalg.norm(o, axis=1, keepdims=True); C.loft([a + o * .01 - [0, .3, 0], a + o * (g + .05) - [0, .24, 0], a + o * (g + .05) + [0, .1, 0], a + o * .01 + [0, .16, 0]], [ws[i]] * 4, c, rep=6)
    # Mantle: a second skin over the shoulders, taken from the body with the tops of the arms.
    aY = J['armL'][1]; yb = aY - (1.15 if sex == 'f' else 1.55); mys = np.linspace(yb, nk + .28, 9); mr = []; mc = []; up = p[:NV][(W[:NV][:, [BI[a + s] for a in ('fore', 'hand', 'fin', 'tip', 'thumb') for s in 'LR']].sum(1) < .2)]; lim = abs(J['armL'][0]) + .45; up = up[np.abs(up[:, 0]) < lim]
    for y in mys: s = up[np.abs(up[:, 1] - y) < .28]; c = np.array([0, (s[:, 2].max() + s[:, 2].min()) / 2]); mc.append(c); mr.append(hull(s, c, ang))
    mr = smooth_rows(smooth_ring(np.array(mr), 1), 2) + (np.linspace(.46, .12, 9))[:, None]; mc = smooth_rows(np.array(mc), 2); mring = [np.stack([np.sin(ang) * mr[r], np.full(A, y), mc[r][1] + np.cos(ang) * mr[r]], 1) for r, y in enumerate(mys)]; dip = (np.cos(ang) ** 2) * (.5 if sex == 'f' else .35); mring[0][:, 1] -= dip + R.normal(0, .07, A); mring[1][:, 1] -= dip * .5; mw = [skinfrom(p, q, 18, [BI[a + s] for a in ('fore', 'hand') for s in 'LR']) for q in mring]
    C.loft(mring, mw, 1, np.linspace(0, .55, 9), rep=4)
    for r, L in ((0, .95), (3, .8), (6, .62), (8, .42)): C.tufts.append((mring[r], mw[r], 2, L, 2 if r else 3))
    # Boots, bindings and bracers
    for s in 'LR':
        sg = 1 if s == 'L' else -1; K, F = J['shin' + s], J['foot' + s]; own = np.isin(dom[:NV], [BI['shin' + s], BI['foot' + s]]); leg = p[:NV][own]; B2 = 16; an = np.arange(B2) / B2 * 2 * math.pi; ys2 = np.linspace(K[1] - 1.15, F[1] - .15, 9); rr = []; cc = []
        for y in ys2:
            q = leg[(np.abs(leg[:, 1] - y) < .3)]; q = q[(q[:, 2] < F[2] + .75)]; c = np.array([(q[:, 0].max() + q[:, 0].min()) / 2, (q[:, 2].max() + q[:, 2].min()) / 2]); cc.append(c); rr.append(hull(q, c, an))
        rr = smooth_rows(np.array(rr), 1) + .16; cc = smooth_rows(np.array(cc), 1); rg = [np.stack([cc[i][0] + np.sin(an) * rr[i], np.full(B2, y), cc[i][1] + np.cos(an) * rr[i]], 1) for i, y in enumerate(ys2)]; rg[0][:, 1] += R.normal(0, .06, B2); ww = np.zeros((len(ys2), B2, len(BN)))
        for i, y in enumerate(ys2): f = np.clip((F[1] + .35 - y) / .6, 0, 1); ww[i, :, BI['foot' + s]] = f; ww[i, :, BI['shin' + s]] = 1 - f
        C.loft(rg, ww, 1, (ys2 - ys2[-1]) / 5, rep=2); C.tufts.append((rg[0], ww[0], 2, .42, 2))
        for k in (2, 4, 6): a = rg[k]; ce = np.array([cc[k][0], a[0, 1], cc[k][1]]); o = a - ce; o /= np.linalg.norm(o, axis=1, keepdims=True); tilt = np.sin(an + k)[:, None] * [0, .12, 0]; C.loft([a + tilt + o * .0 - [0, .07, 0], a + tilt + o * .06, a + tilt + [0, .07, 0]], [ww[k]] * 3, 3, rep=4)
        ft = leg[leg[:, 1] < F[1] + .25]; z0, z1 = ft[:, 2].min(), ft[:, 2].max(); zs = np.concatenate([[z0 - .12], np.linspace(z0 + .1, z1 - .15, 9), [z1 + .12]]); fr = []; fc = []
        for z in zs: q = ft[np.abs(ft[:, 2] - np.clip(z, z0 + .25, z1 - .2)) < .3]; c = np.array([(q[:, 0].max() + q[:, 0].min()) / 2, (q[:, 1].max() + q[:, 1].min()) / 2]); fc.append(c); fr.append(hull(q, c, an, (0, 1)))
        fr = smooth_rows(np.array(fr), 1) + .13; fr[0] *= .25; fr[-1] *= .2; fr[1] *= .82; fr[-2] *= .8; fc = np.array(fc); rg = [np.stack([fc[i][0] + np.sin(an) * fr[i], fc[i][1] + np.cos(an) * fr[i], np.full(B2, z)], 1)[::-1] for i, z in enumerate(zs)]; w1 = np.zeros((B2, len(BN))); w1[:, BI['foot' + s]] = 1; C.loft(rg, [w1] * len(rg), 1, (zs - z0) / 5, rep=2)
        E, H = J['fore' + s], J['hand' + s]; d = (H - E) / np.linalg.norm(H - E); e1 = np.cross(d, [0, 0, 1.]); e1 /= np.linalg.norm(e1); e2 = np.cross(d, e1); fa = p[:NV][dom[:NV] == BI['fore' + s]]; L = np.linalg.norm(H - E); q3 = np.stack([(fa - E) @ e1, (fa - E) @ e2, (fa - E) @ d], 1); rg = []
        for f in np.linspace(.42, .9, 5): q = q3[np.abs(q3[:, 2] - f * L) < .3]; c = (q[:, :2].max(0) + q[:, :2].min(0)) / 2; r = hull(q, c, an, (0, 1)) + .09; rg.append(E + d * f * L + np.outer(c[0] + np.sin(an) * r, e1) + np.outer(c[1] + np.cos(an) * r, e2))
        w1 = np.zeros((B2, len(BN))); w1[:, BI['fore' + s]] = 1; C.loft(rg if sg < 0 else rg, [w1] * 5, 1, np.linspace(0, .5, 5), rep=1); C.tufts.append((rg[0], w1, 2, .3, 1))
    return C
def furs(C):
    """Little cards of fur standing out along the edges."""
    R = np.random.default_rng(9); p = []; u = []; w = []; c = []
    for ring, ws, col, L, dens in C.tufts:
        n = len(ring); cen = ring.mean(0); 
        for k in range(n * dens):
            a = k / dens; i = int(a) % n; f = a - int(a); j = (i + 1) % n; q = ring[i] * (1 - f) + ring[j] * f; ww = ws[i] * (1 - f) + ws[j] * f; tan = ring[j] - ring[i]; tan /= np.linalg.norm(tan) + 1e-9; o = q - cen; o[1] *= 0; o /= np.linalg.norm(o) + 1e-9
            l = L * (.75 + R.random() * .5); dn = np.array([0, -1., 0]) * .86 + o * (.34 + R.random() * .22) + tan * R.normal(0, .16); wd = L * .42; q = q + o * .02 + np.array([0, .12 * L, 0]); v = int(R.random() * 4) / 4
            for (x, y) in ((-1, 0), (1, 0), (1, 1), (-1, 0), (1, 1), (-1, 1)): p.append(q + tan * wd * x + dn * l * y + o * .05 * math.sin(y * 3)); u.append((v + (x * .5 + .5) * .25, y)); w.append(ww); c.append(col)
    return np.array(p), np.array(u), np.array(w), np.array(c)
# ---------- pack
S = 2000  # units per decimetre
buf = bytearray(); head = {}
def put(a): 
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return [o, a.size, {'uint8': 'u8', 'int16': 'i16', 'uint16': 'u16', 'uint32': 'u32'}[a.dtype.name]]
q16 = lambda a: np.round(np.asarray(a) * S).clip(-32767, 32767).astype(np.int16)
def quv(a): return np.round(np.asarray(a) * 8000).clip(-32767, 32767).astype(np.int16)
wi, wv = top4(W[vsrc]); head['bones'] = BN; head['skin'] = {'uv': put(quv(vuv)), 'wi': put(wi), 'wv': put(wv), 'i': put(np.array(idx, np.uint16))}; hy = (W[:, BI['head']] > .3)
HAIR = {'girl': ['long01', 'ponytail01', 'braid01'], 'woman': ['long01', 'braid01'], 'boy': ['culturalibre_hair_02', 'short04', 'culturalibre_hair_01'], 'man': ['short04', 'culturalibre_hair_02', 'long01']}; head['bodies'] = {}; head['hair'] = {}
def fit(f, p):
    m, a = load(f'proxies/{f}.pack'); r = a['refs'].reshape(-1, 3).astype(int); w = a['weights'].reshape(-1, 3); o = a['offsets'].reshape(-1, 3); sc = np.array([abs(p[i, ax] - p[j, ax]) / k for (i, j, k), ax in zip(m['scale'], (0, 1, 2))]); return m, a, (p[r] * w[..., None]).sum(1) + o * sc, r, w
def tess(a):
    k = {}; vs = []; us = []; ii = []; o = 0; u = a['uvs'].reshape(-1, 2)
    fvv = a['faceVerts'].reshape(len(a['faceSizes']), -1); fuu = a['faceUVs'].reshape(len(a['faceSizes']), -1)
    for q, t, n in zip(fvv, fuu, a['faceSizes']):
        z = []
        for x, y in zip(q[:n], t[:n]):
            if (x, y) not in k: k[(x, y)] = len(vs); vs.append(x); us.append(u[y])
            z.append(k[(x, y)])
        for e in range(1, n - 1): ii += [z[0], z[e], z[e + 1]]
    return np.array(vs), np.array(us), np.array(ii, np.uint16)
def tailor(n): p = BODIES[n]; return dress(n, p, joints(p), 'f' if n in ('girl', 'woman') else 'm')
from multiprocessing import get_context
with get_context('fork').Pool(4) as pool: CLOTHS = dict(zip(BODIES, pool.map(tailor, BODIES)))
for name, p in BODIES.items():
    p = p.copy(); J = joints(p); sex = 'f' if name in ('girl', 'woman') else 'm'; floor = p[:NV, 1].min() - .13; b = {}
    # The brow: one ridge over both eyes, which no modern slider will give.
    eye = (jt(p, 'eye.L') + jt(p, 'eye.R')) / 2; ex = abs(jt(p, 'eye.L')[0]); k = {'girl': .06, 'woman': .1, 'boy': .07, 'man': .11}[name]; q = p[:NV]; fr = q[:, 2] > eye[2] - .1; by = eye[1] + .27; g = np.exp(-((q[:, 1] - by) / .13) ** 2) * np.exp(-((np.abs(q[:, 0]) - ex * .85) / (ex * .95)) ** 4) * fr * (W[:NV, BI['head']] > .3); q[:, 2] += g * k; p[:NV] = q
    N = normals(p); C = CLOTHS[name]; cp, cu, cw, cc = np.array(C.p), np.array(C.uv), np.array(C.w), np.array(C.c); fp, fuv, fw, fc = furs(C); O = np.array([0, floor, 0])
    exp = {}
    for mk, parts in (('blink', ['eye-left-closure', 'eye-right-closure']), ('talk', ['mouth-open'])):
        d = np.zeros_like(p)
        for t in parts: i, e = target(f'expression/units/caucasian/{t}'); np.add.at(d, i, e)
        exp[mk] = d
    b['p'] = put(q16(p[vsrc] - O)); b['n'] = put(np.round(N[vsrc] * 32767).astype(np.int16)); sel = np.where(np.abs(exp['blink'][vsrc]).sum(1) + np.abs(exp['talk'][vsrc]).sum(1) > 1e-3)[0]; b['mi'] = put(sel.astype(np.uint16)); b['blink'] = put(q16(exp['blink'][vsrc][sel])); b['talk'] = put(q16(exp['talk'][vsrc][sel]))
    a, c = top4(cw); b['cloth'] = {'p': put(q16(cp - O)), 'uv': put(quv(cu)), 'wi': put(a), 'wv': put(c), 'c': put(cc.astype(np.uint8)), 'i': put(np.array(C.i, np.uint16))}; a, c = top4(fw); b['fur'] = {'p': put(q16(fp - O)), 'uv': put(quv(fuv)), 'wi': put(a), 'wv': put(c), 'c': put(fc.astype(np.uint8))}
    b['j'] = {k: [round(float(x), 4) for x in (v - (0 if k.startswith('knuckle') else O))] for k, v in J.items()}; b['h'] = round(float(p[:NV, 1].max() - floor), 3); b['hair'] = {}
    for h in HAIR[name] + ['@eyes', '@brow', '@lash']:
        f = {'@eyes': 'eyes_low-poly', '@brow': 'eyebrows_eyebrow00' + ('1' if sex == 'f' else '8'), '@lash': 'eyelashes_eyelashes01'}.get(h, 'hair_' + h); m, a, q, r, w = fit(f, p); vs, us, ii = tess(a); hk = h + ('f' if h == '@brow' and sex == 'f' else '')
        if hk not in head['hair']: head['hair'][hk] = {'uv': put(quv(us)), 'i': put(ii)}
        x = q[vs]; y = np.clip((J['neck'][1] + .5 - x[:, 1]) / 1.4, 0, 1) * .85; ww = np.zeros((len(vs), len(BN))); ww[:, BI['head']] = 1 - y; ww[:, BI['chest']] = y; o, c = top4(ww); b['hair'][hk] = {'p': put(q16(x - O)), 'wi': put(o), 'wv': put(c)}
    head['bodies'][name] = b; print(name, 'height %.2f m' % (b['h'] / 10), 'cloth', len(cp), 'fur', len(fp), 'max|coord|', round(float(np.abs(p[vsrc] - O).max()), 1), J['armL'].round(1), J['handL'].round(1))
hj = json.dumps(head, separators=(',', ':')).encode(); hj += b' ' * (-len(hj) % 4); raw = struct.pack('<I', len(hj)) + hj + bytes(buf); z = gzip.compress(raw, 9); open(f'{OUT}/people.bin', 'wb').write(z); print('people.bin', len(raw) // 1024, '->', len(z) // 1024, 'KB')
# ---------- textures
if '--shapes' in sys.argv: sys.exit()
uvc = {'head': vuv[(W[vsrc][:, BI['head']] > .5)]}
drawn = Image.new('L', (1024, 1024), 0); from PIL import ImageDraw; D = ImageDraw.Draw(drawn)
for k in keep: D.polygon([(float(uv[u][0] * 1024), float((1 - uv[u][1]) * 1024)) for u in fu[k]], fill=255)
mask = np.asarray(drawn.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(2))) / 255.
for sx, f in (('f', 'skin_young_asian_female'), ('m', 'skin_young_caucasian_male')):
    im = np.asarray(Image.open(f'{SRC}/textures/{f}.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(float) / 255; lin = im ** 2.2; hx = uvc['head']; px = (hx[:, 0] * 1023).astype(int), ((1 - hx[:, 1]) * 1023).astype(int); mean = np.median(lin[px[1], px[0]], 0); n = lin / mean * .62; n = np.clip(n, 0, 1); n = n * mask[..., None] + .62 * (1 - mask[..., None]); Image.fromarray((n ** (1 / 2.2) * 255).astype(np.uint8)).save(f'{OUT}/skin_{sx}.webp', quality=82, method=6)
for h in sorted({h for v in HAIR.values() for h in v}):
    f = f'{SRC}/textures/hair_{h}.png'; im = Image.open(f).convert('RGBA').resize((768, 768), Image.LANCZOS); a = np.asarray(im).astype(float); l = a[..., :3].mean(-1); al = a[..., 3] > 60; m = l[al].mean(); g = np.clip((l / m) ** .8 * 150, 0, 255); g = np.where(al, g, 140); Image.fromarray(np.dstack([g, g, g, a[..., 3]]).astype(np.uint8)).save(f'{OUT}/hair_{h}.webp', quality=78, method=6, exact=True)
for o, f, z in (('brow_f', 'eyebrows_eyebrow001', 256), ('brow_m', 'eyebrows_eyebrow008', 256), ('lash', 'eyelashes_eyelashes01', 256), ('eye_f', 'eyes_darkbrown', 256), ('eye_m', 'eyes_brownlight', 256)): Image.open(f'{SRC}/textures/{f}.png').convert('RGBA').resize((z, z), Image.LANCZOS).save(f'{OUT}/{o}.webp', quality=80, method=6)
print({f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in sorted(os.listdir(OUT))})
