"""A wolf: muscle and bone laid down as soft shapes, skinned at two millimetres with combed fur, then baked onto a light mesh with a skeleton and four ways of moving.
Game axes: x right-left, y up, z forward; metres; feet on y=0."""
from kit import *
import math, json, struct
import mathutils as mu
s = fresh(); FAST = os.environ.get('FAST')
# ---------- skeleton (rest pose)
J = {'root': (0, 0, 0), 'hips': (0, .635, -.33), 'spine': (0, .655, -.12), 'chest': (0, .655, .12), 'neck': (0, .70, .33), 'neck2': (0, .775, .44), 'head': (0, .85, .535), 'jaw': (0, .832, .575), 'tail1': (0, .655, -.455), 'tail2': (0, .56, -.555), 'tail3': (0, .42, -.625), 'tail4': (0, .29, -.655)}
P = {'hips': 'root', 'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'neck2': 'neck', 'head': 'neck2', 'jaw': 'head', 'tail1': 'hips', 'tail2': 'tail1', 'tail3': 'tail2', 'tail4': 'tail3', 'root': None}
for n, q in (('L', 1), ('R', -1)):
    J.update({f'scap{n}': (q * .055, .70, .2), f'arm{n}': (q * .088, .555, .315), f'fore{n}': (q * .098, .41, .225), f'wrist{n}': (q * .088, .175, .262), f'toeF{n}': (q * .087, .042, .285), f'thigh{n}': (q * .075, .60, -.35), f'shin{n}': (q * .098, .385, -.265), f'hock{n}': (q * .09, .205, -.455), f'toeH{n}': (q * .088, .042, -.425), f'ear{n}': (q * .046, .925, .535), f'lid{n}': (q * .0355, .888, .628)})
    P.update({f'scap{n}': 'chest', f'arm{n}': f'scap{n}', f'fore{n}': f'arm{n}', f'wrist{n}': f'fore{n}', f'toeF{n}': f'wrist{n}', f'thigh{n}': 'hips', f'shin{n}': f'thigh{n}', f'hock{n}': f'shin{n}', f'toeH{n}': f'hock{n}', f'ear{n}': 'head', f'lid{n}': 'head'})
NAMES = list(J); IX = {n: i for i, n in enumerate(NAMES)}
# ---------- flesh: cones with round ends, melted together. (bone, a, b, ra, rb, blend, squeeze x)
L = []; add = lambda b, a, c, ra, rb=None, k=.03, sx=1., cut=False: L.append((IX[b], np.array(a, np.float32), np.array(c, np.float32), ra, ra if rb is None else rb, k, sx, cut))
def both(b, a, c, *r, **k):
    for n, q in (('L', 1), ('R', -1)): add(b.replace('*', n), (q * a[0], *a[1:]), (q * c[0], *c[1:]), *r, **k)
add('hips', (0, .625, -.41), (0, .635, -.24), .094, .108, .06, .97); add('spine', (0, .645, -.24), (0, .62, -.02), .108, .13, .06, .97); add('chest', (0, .615, .0), (0, .61, .25), .132, .13, .05, .9); add('chest', (0, .52, .06), (0, .525, .26), .088, .088, .05, .85); add('spine', (0, .56, -.16), (0, .53, .06), .082, .096, .07, .9)
add('chest', (0, .71, .1), (0, .735, .25), .046, .05, .06, .8); add('spine', (0, .69, -.25), (0, .705, .05), .035, .04, .06); add('chest', (0, .59, .32), (0, .63, .36), .082, .075, .05)
add('neck', (0, .66, .3), (0, .75, .42), .116, .1, .06, .94); add('neck2', (0, .75, .42), (0, .825, .505), .098, .076, .05, .98); add('neck', (0, .74, .26), (0, .81, .4), .062, .056, .05); add('neck2', (0, .81, .4), (0, .875, .5), .056, .05, .04)
both('scap*', (.062, .71, .19), (.082, .60, .28), .044, .05, .045); both('arm*', (.086, .565, .3), (.096, .43, .235), .058, .04, .04); both('arm*', (.08, .6, .22), (.096, .43, .21), .05, .032, .045); both('fore*', (.098, .425, .222), (.093, .3, .245), .037, .029, .025); both('fore*', (.093, .31, .243), (.088, .185, .26), .0275, .0195, .012)
both('fore*', (.097, .425, .195), (.096, .36, .215), .02, .02, .02); both('wrist*', (.088, .19, .259), (.088, .165, .263), .0225, .0215, .01); both('wrist*', (.088, .165, .262), (.087, .06, .272), .019, .02, .012)
both('thigh*', (.07, .61, -.36), (.092, .43, -.285), .088, .058, .05); both('thigh*', (.07, .58, -.43), (.088, .43, -.36), .062, .042, .045); both('thigh*', (.085, .45, -.26), (.096, .39, -.262), .046, .042, .03); both('shin*', (.097, .39, -.275), (.092, .28, -.375), .046, .03, .035); both('shin*', (.093, .3, -.355), (.09, .215, -.44), .027, .0185, .015); both('shin*', (.092, .36, -.36), (.09, .225, -.468), .02, .0095, .03); both('hock*', (.09, .212, -.462), (.09, .195, -.455), .0195, .02, .01); both('hock*', (.09, .195, -.452), (.088, .055, -.428), .0185, .0185, .012)
for w, z, bone in ((.0, .285, 'toeF*'), (.0, -.425, 'toeH*')):
    k = 1 if z > 0 else .92; both(bone, (.087, .04, z - .008), (.087, .033, z + .022 * k), .0285 * k, .026 * k, .012)
    for o, f in ((-.022, .036), (-.0078, .052), (.0078, .052), (.022, .036)): both(bone, (.087 + o, .025, z + f * .55), (.087 + o * 1.08, .0165, z + f), .0135 * k, .0118 * k, .004)
add('tail1', (0, .655, -.45), (0, .56, -.55), .036, .03, .04); add('tail2', (0, .56, -.55), (0, .42, -.625), .034, .042, .03); add('tail3', (0, .42, -.625), (0, .29, -.655), .042, .036, .03); add('tail4', (0, .29, -.655), (0, .17, -.665), .035, .01, .03)
# Head: skull, cheekbones, brow, stop, muzzle, lips, nose.
hx = (.0, .835, .55)
h = lambda y, z: (y + hx[1], z + hx[2])
add('head', (0, *h(.036, -.035)), (0, *h(.044, .035)), .063, .05, .03); add('head', (0, *h(.026, -.07)), (0, *h(.03, -.02)), .058, .06, .03); both('head', (.036, *h(.016, -.01)), (.036, *h(.004, .058)), .046, .031, .03); both('head', (.046, *h(.03, .02)), (.038, *h(.032, .068)), .017, .011, .02)
both('head', (.019, *h(.066, .035)), (.029, *h(.064, .074)), .021, .0115, .02); add('head', (0, *h(.05, .05)), (0, *h(.036, .092)), .0245, .0205, .022); add('head', (0, *h(.026, .085)), (0, *h(.0165, .196)), .0255, .0165, .02, 1.12); add('head', (0, *h(.012, .085)), (0, *h(.004, .192)), .033, .025, .02, .95); both('head', (.0155, *h(-.004, .1)), (.0118, *h(-.004, .198)), .0215, .0155, .012); both('head', (.02, *h(.004, .075)), (.018, *h(-.002, .12)), .024, .021, .02)
add('head', (0, *h(.0105, .206)), (0, *h(.0095, .2195)), .0125, .0115, .004, 1.22); both('head', (.0085, *h(.009, .216)), (.0088, *h(.0085, .2185)), .0075, .007, .003)
both('head', (.0105, *h(.0082, .2275)), (.0125, *h(.0065, .2225)), .0024, .0028, .002, cut=True); both('head', (.0385, *h(.0535, .083)), (.0315, *h(.0495, .092)), .0085, .0055, .012, cut=True)
add('jaw', (0, *h(-.026, .02)), (0, *h(-.0235, .178)), .0215, .0112, .02, 1.15); add('jaw', (0, *h(-.034, -.01)), (0, *h(-.031, .1)), .026, .017, .02); add('jaw', (0, *h(-.0225, .168)), (0, *h(-.0205, .186)), .0125, .0105, .008, 1.15)
HEADY, HEADZ = hx[1], hx[2]; EYE = np.array([.0355, .888, .6285]); ER = .0118
def dist(l, p):
    _, a, c, ra, rb, k, sx, _ = l; q = p - a; ab = c - a; sc = np.array([1 / sx, 1, 1], np.float32); q = q * sc; ab = ab * sc; t = np.clip(q @ ab / max(ab @ ab, 1e-9), 0, 1); d = q - t[:, None] * ab; return np.sqrt((d * d).sum(1)) - (ra + (rb - ra) * t)
def field(p, W=None, skip=()):
    d = np.full(len(p), 9., np.float32); w = None if W is None else np.full((len(p), len(NAMES)), 9., np.float32)
    for l in L:
        if l[0] in skip: continue
        e = dist(l, p); k = l[5]
        if l[7]: g = np.clip(k - np.abs(d + e), 0, None) / k; d = np.maximum(d, -e) + g * g * k * .25
        else:
            g = np.clip(k - np.abs(d - e), 0, None) / k; d = np.minimum(d, e) - g * g * k * .25
            if w is not None: w[:, l[0]] = np.minimum(w[:, l[0]], e)
    return (d, w) if W is not None else d
def grad(p, e=.0012, **k): return np.stack([field(p + np.eye(3, dtype=np.float32)[i] * e, **k) - field(p - np.eye(3, dtype=np.float32)[i] * e, **k) for i in range(3)], 1) / (2 * e)
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)
bpy.utils.expose_bundled_modules(); import openvdb as vdb
def shell(step, **k):
    lo = np.array([-.24, -.02, -.74]); n = np.ceil((np.array([.24, 1.02, .86]) - lo) / step).astype(int) + 1; out = np.empty(n, np.float32); y, z = np.meshgrid(np.arange(n[1]), np.arange(n[2]), indexing='ij')
    for i in range(n[0]): out[i] = field((lo + step * np.stack([np.full(y.size, i), y.ravel(), z.ravel()], 1)).astype(np.float32), **k).reshape(n[1], n[2])
    g = vdb.FloatGrid(9.); g.copyFromArray(np.clip(out, -4 * step, 4 * step)); v, q = g.convertToQuads(0.); v = (v * step + lo).astype(np.float32)
    for _ in range(2): d = field(v, **k); v = v - unit(grad(v, **k)) * d[:, None] * .95
    return v, q[:, ::-1] if False else q
jaw = (IX['jaw'],); notjaw = tuple(i for i in range(len(NAMES)) if i != IX['jaw'])
# ---------- coat: colour, length and lie of the hair, by place
def coat(p, n):
    x = np.abs(p[:, 0]); y = p[:, 1]; z = p[:, 2]; N = len(p); C = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32) ** 2.2
    grey, dark, cream, tan, black = C('#8f8779'), C('#3f3a35'), C('#ddd5c6'), C('#a08c70'), C('#141110'); c = np.tile(grey, (N, 1)); v = fbm(p[:, 0] * 14, y * 14, z * 9, oct=3, seed=2)
    def put(to, t):
        nonlocal c; c = c + (to - c) * np.clip(t, 0, 1)[:, None]
    head = smooth(.5, .54, z) * smooth(.8, .84, y + (z - .55) * .6); body = 1 - head; hy = y - HEADY; hz = z - HEADZ
    leg = smooth(.5, .36, y); sad = smooth(.55, .72, y + n[:, 1] * .07 + v * .03); put(dark, sad * np.clip(.62 + .5 * v, 0, 1) * body); put(dark, smooth(.2, .95, n[:, 1] + v * .3) * smooth(.62, .7, y) * .75 * body); cape = np.exp(-((z - .16 + (y - .66) * .55 + v * .08) / .1) ** 2); put(dark, .5 * cape * smooth(.54, .66, y) * body)
    put(tan, leg * .7 * body); put(tan, .5 * smooth(.6, .5, y) * smooth(-.1, -.3, z) * body); put(cream, smooth(.05, -.7, n[:, 1] + v * .2) * smooth(.62, .48, y) * .9 * body); put(cream, leg * smooth(.25, -.6, n[:, 0] * np.sign(p[:, 0]) + v * .2) * .8 * body); put(cream, leg * smooth(.24, .05, y) * .55 * body); put(dark, .5 * leg * np.exp(-((x - .1) / .008) ** 2) * smooth(.1, .3, z) * body)
    put(cream, smooth(.33, .4, z) * smooth(.74, .6, y - (z - .4) * .9 + v * .04) * .8 * body); tail = smooth(-.47, -.5, z) * smooth(.36, .3, 0 * z); put(dark, tail * .55 * smooth(.3, -.7, n[:, 2] - n[:, 1] * .3)); put(black, tail * smooth(.27, .19, y + v * .03))
    # Face
    put(C('#8d8170'), head * .8); put(dark, head * smooth(.045, .085, hy + v * .01) * smooth(.085, .02, hz) * (.62 + .4 * v)); put(cream, head * smooth(.036, .008, hy + hz * .06 + v * .012) * (.92 - .3 * smooth(.02, -.05, hz))); put(tan, head * smooth(.085, .14, hz) * smooth(.012, .028, hy + hz * .05) * .6); put(C('#6d5f4e'), head * smooth(.012, .003, x) * smooth(.06, .1, hz) * smooth(.012, .03, hy) * .5)
    put(cream, head * .85 * np.exp(-(((x - .026) / .009) ** 2 + ((hy - .0735) / .0075) ** 2)) * smooth(.03, .05, hz)); ex = x - EYE[0]; ey = y - EYE[1] - ex * .32; e = np.hypot(ex * .8, ey * 1.3) + .4 * np.abs(z - EYE[2] - .008) * 0; near = smooth(.045, .06, hz)
    put(C('#1a1310'), head * near * smooth(.0175, .0125, e)); put(C('#2c231c'), head * near * .8 * smooth(.0055, .001, np.abs(ey + .004 + ex * .55)) * smooth(-.006, -.013, ex) * smooth(-.027, -.018, ex)); put(C('#5b4f41'), head * .55 * np.exp(-((hy - .012 - (hz - .03) * -.25) / .012) ** 2) * smooth(.028, .045, x) * smooth(.06, .0, hz))
    put(C('#4a3f35'), head * .28 * smooth(.35, .8, noise(p[:, 0] * 420, hy * 420, hz * 420, seed=8)) * smooth(.12, .15, hz) * smooth(.012, .0, hy))
    nose = head * smooth(.2035, .2065, hz - np.clip(-.004 - hy, 0, 1) * 1.4) * smooth(-.006, -.002, hy); put(C('#0e0b0a'), nose); lip = head * smooth(-.0175, -.0205, hy) * smooth(.05, .08, hz) * smooth(-.1, -.6, n[:, 1]); put(C('#2a1d17'), lip * .85)
    ln = .05 + .032 * smooth(.16, .4, z) * body + .018 * smooth(.62, .72, y) * smooth(-.05, .2, z) + .03 * smooth(.0, -.7, n[:, 1]) * smooth(-.25, .1, z) + .012 * smooth(.62, .55, y) * smooth(-.36, -.46, z); ln = ln * (1 - leg * .72); ln = np.where(z < -.47, .04 + .046 * smooth(.62, .45, y) * smooth(.14, .26, y), ln)
    cheek = smooth(.055, -.015, hz) * smooth(.055, .015, hy) * smooth(.015, .045, x); nape = smooth(.0, -.05, hz); hl = .005 + .012 * smooth(.13, .03, hz) + .048 * np.maximum(cheek, nape) + .012 * smooth(-.01, -.03, hy) * smooth(.1, .02, hz); ln = ln * (1 - head) + hl * head; ln *= (1 - nose) * (1 - .9 * head * near * smooth(.02, .014, e)); ln = np.where(y < .12, .006, ln)
    # Lie of the hair: back along the body, down the legs, back and out from the nose.
    back = np.stack([p[:, 0] * 0, -.35 - .35 * smooth(.7, .5, y), -1. + 0 * z], 1); down = np.stack([0 * x, -1 + 0 * x, -.12 + 0 * x], 1); fl = back * (1 - leg[:, None]) + down * leg[:, None]; tl = (z < -.47)[:, None]; fl = np.where(tl, np.stack([0 * x, -1 + 0 * x, -.42 + 0 * x], 1), fl); chest = (smooth(.12, .45, z) * body)[:, None]; fl = fl * (1 - chest) + np.stack([p[:, 0] * 1.2, -1 + 0 * x, -.35 + 0 * x], 1) * chest
    f2 = np.stack([p[:, 0] * 7 * smooth(.12, .0, hz), .12 + (hy - .03) * 5 * smooth(.1, .02, hz) - .55 * cheek, -1 + 0 * x], 1); fl = fl * (1 - head[:, None]) + f2 * head[:, None]; fl = fl - n * (fl * n).sum(1, keepdims=True); return c, ln, unit(fl)
def strands(p, n, fl, ln, sc=1.):
    """Combed hair as relief: noise stretched along the lie of the coat, in locks and then single hairs."""
    s_ = np.cross(n, fl); base = p; w = lambda f, k, sd: noise(*( (base @ np.eye(3)) * f - fl * ((base * fl).sum(1, keepdims=True)) * f * (1 - k)).T, seed=sd)
    a = w(95 * sc, .14, 1); b = w(240 * sc, .1, 2); d = w(560 * sc, .09, 3); return .5 * a + .32 * b + .26 * d, a, d
def paint(p, n):
    c, ln, fl = coat(p, n); hd = smooth(.012, .004, ln); h_, a, d = strands(p, n, fl, ln); k = (1 - .75 * hd)
    # Banded hairs: dark at the root, pale in the middle, black at the tip; grizzled where the coat is long.
    g = smooth(.02, .04, ln); lum = 1 + (.55 * a + .42 * d) * (.5 + .5 * g); c = c * np.clip(lum, .3, 1.9)[:, None]; tip = smooth(.35, .75, noise(*(p * 60).T, seed=5) * .5 + d * .6) * g * .55; c = c * (1 - tip[:, None] * .75); return c, ln, fl, h_ * (.0016 * g + .00035) * (ln > .0008)
NP = NAMES
def weights(p, soft):
    _, w = field(p, W=1); b = w.min(1, keepdims=True); w = np.exp(-np.clip(w - b, 0, 1) / soft[:, None]); w[w < .03] = 0; o = np.argsort(-w, 1)[:, 4:]; np.put_along_axis(w, o, 0, 1); return w / w.sum(1, keepdims=True)
def tri(f): return np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]) if f.shape[1] == 4 else f
if __name__ == '__main__':
    lows = []; highs = []
    for part, skip in (('coat', jaw), ('jaw', notjaw)):
        v, q = shell(.0065, skip=skip); n = unit(grad(v, skip=skip)); f0 = np.cross(v[q[:, 1]] - v[q[:, 0]], v[q[:, 2]] - v[q[:, 0]]); q = q[:, ::-1] if (f0 * n[q[:, 0]]).sum() < 0 else q; print(part, len(v), len(q))
        lo = mesh(part + 'Lo', y_up(v), q); g = lo.vertex_groups.new(name='keep'); hz = v[:, 2] - HEADZ; hw = smooth(-.03, .03, hz) * smooth(.78, .82, v[:, 1]); paw = smooth(.1, .05, v[:, 1]); im = np.clip(.12 + .88 * hw + .3 * paw, 0, 1)
        for lv in np.unique(np.round(im, 1)): g.add(np.where(np.round(im, 1) == lv)[0].tolist(), float(1 - lv), 'REPLACE')
        only(lo); m = lo.modifiers.new('d', 'DECIMATE'); m.ratio = (7600 if part == 'coat' else 420) / (len(q) * 2); m.vertex_group = 'keep'; m.vertex_group_factor = 3.; bpy.ops.object.modifier_apply(modifier='d'); lows.append(lo); print('low', len(lo.data.polygons))
        for _ in range(1 if FAST else 2):   # split each quad in four, and settle on the true surface again
            e = np.sort(np.stack([q, np.roll(q, -1, 1)], -1).reshape(-1, 2), 1); u, inv = np.unique(e, axis=0, return_inverse=True); em = v[u].mean(1); fm = v[q].mean(1); nv = len(v); E = inv.reshape(-1, 4) + nv; Fm = np.arange(len(q)) + nv + len(u); v = np.concatenate([v, em, fm]).astype(np.float32); q = np.concatenate([np.stack([q[:, i], E[:, i], Fm, E[:, i - 1]], 1) for i in range(4)])
        d = field(v, skip=skip); n = unit(grad(v, skip=skip)); v = v - n * d[:, None]; c, ln, fl, hgt = paint(v, n)
        if part == 'jaw': ins = smooth(.3, .7, n[:, 1]) * smooth(-.02, .02, v[:, 2] - HEADZ); c = c * (1 - ins[:, None]) + np.array([.09, .02, .018]) * ins[:, None]; hgt = hgt * (1 - ins)
        hi = mesh(part + 'Hi', y_up(v + n * hgt[:, None]), q, col={'col': c}); vcol(hi, 'col'); highs.append(hi); print('high', len(q) * 2)
    only(lows[0], lows[1]); bpy.ops.object.join(); low = lows[0]; low.name = 'wolf'; only(highs[0], highs[1]); bpy.ops.object.join(); high = highs[0]
    only(low); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.004, area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT')
    # The head is what people look at: give it a bigger share of the picture.
    uv = np.empty(len(low.data.loops) * 2, np.float32); low.data.uv_layers[0].data.foreach_get('uv', uv); S_ = 512 if FAST else 1024
    s.world = bpy.data.worlds.new('w'); s.world.light_settings.distance = .16
    nrm = bake('NORMAL', low, high, (S_, S_), 4, .012, 6, normal_space='TANGENT'); col = bake('EMIT', low, high, (S_, S_), 4, .012, 6); ao = bake('AO', low, high, (S_, S_), 32, .012, 6)[..., :1]
    save('wolf_n.webp', nrm, 80); save('wolf_c.webp', np.clip(col * (.45 + .55 * ao), 0, 1) ** (1 / 2.2), 84)
    v = co(low); p = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1).astype(np.float32); n = unit(grad(p)); c, ln, fl = coat(p, n); isjaw = np.zeros(len(p), bool)
    dj = np.min([dist(l, p) for l in L if l[0] == IX['jaw']], 0); dh = field(p, skip=jaw); isjaw = dj < dh; soft = .02 - .012 * smooth(.42, .3, p[:, 1]) - .01 * smooth(.54, .58, p[:, 2]); w = weights(p, soft); w[:, IX['jaw']] = np.where(isjaw, 1, 0); w[isjaw] = 0; w[isjaw, IX['jaw']] = 1; w /= w.sum(1, keepdims=True); ln[isjaw & (n[:, 1] > .2)] = 0
    low.data.calc_loop_triangles(); T = np.empty(len(low.data.loop_triangles) * 3, np.int32); low.data.loop_triangles.foreach_get('loops', T); li = np.empty(len(low.data.loops), np.int32); low.data.loops.foreach_get('vertex_index', li); ln_ = np.empty(len(low.data.loops) * 3, np.float32); low.data.corner_normals.foreach_get('vector', ln_); ln_ = ln_.reshape(-1, 3); vn = np.stack([ln_[:, 0], ln_[:, 2], -ln_[:, 1]], 1); uv = uv.reshape(-1, 2)
    key = np.round(np.concatenate([li[:, None], uv * 8192], 1)).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); vi = li[first]; idx = inv.ravel()[T]; order = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, order, 1)
    np.savez(os.path.join(os.environ.get('TMP_OUT', '/tmp'), 'wolf.npz'), p=p[vi], n=vn[first], uv=uv[first], fur=ln[vi], fl=fl[vi], bi=order[vi], bw=ww[vi], idx=idx.reshape(-1, 3), J=np.array([J[k] for k in NAMES]), names=np.array(NAMES), par=np.array([IX[P[k]] if P[k] else -1 for k in NAMES])); print('mesh', len(vi), len(idx) // 3)
