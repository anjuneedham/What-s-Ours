"""Denny at fourteen, dressed: hide tunic draped by cloth simulation, fur mantle, leggings, boots, bound hair. Writes denny.npz and her pictures; denny_move.py gives her life."""
from denny_head import *
from flesh import *
from pack import *
T_ = os.environ.get('TMP_OUT', '/tmp'); FAST = os.environ.get('FAST'); s = fresh()
# ---------- standing easy: weight on one leg, arms hanging, elbows soft
J = {'root': (0, 0, 0), 'hips': (.006, .69, .01), 'spine': (0, .757, -.012), 'chest': (0, .89, .006), 'neck': (0, 1.135, 0), 'head': (0, 1.234, .038), 'clavL': (.02, 1.075, .012), 'clavR': (-.02, 1.075, .012), 'armL': (.12, 1.05, .006), 'armR': (-.12, 1.047, .006)}
J.update(foreL=(.168, .857, -.014), foreR=(-.166, .853, -.02), legL=(.074, .682, .01), legR=(-.07, .684, .01), shinL=(.092, .388, .042), shinR=(-.077, .385, .024), footL=(.104, .072, .035), footR=(-.079, .072, -.012)); PAR = dict(root=None, hips='root', spine='hips', chest='spine', neck='chest', head='neck')
for q in 'LR': PAR.update({'clav' + q: 'chest', 'arm' + q: 'clav' + q, 'fore' + q: 'arm' + q, 'hand' + q: 'fore' + q, 'fin' + q: 'hand' + q, 'tip' + q: 'fin' + q, 'thumb' + q: 'hand' + q, 'leg' + q: 'hips', 'shin' + q: 'leg' + q, 'foot' + q: 'shin' + q})
J = {k: np.array(v, float) for k, v in J.items()}
def turn(a, b): a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + k + k @ k / (1 + c)
def spin(u, a): u = u / np.linalg.norm(u); k = np.array([[0, -u[2], u[1]], [u[2], 0, -u[0]], [-u[1], u[0], 0]]); return np.eye(3) + math.sin(a) * k + (1 - math.cos(a)) * k @ k
HR = {}
for q, sg, d in (('L', 1, (.10, -.93, .33)), ('R', -1, (-.10, -.95, .26))):
    a, b = JB['fore' + q], JB['hand' + q]; l = np.linalg.norm(b - a); d = np.array(d) / np.linalg.norm(d); J['hand' + q] = J['fore' + q] + d * l; HR[q] = spin(d, sg * float(os.environ.get('TWIST', '-.5'))) @ turn(b - a, d)
    for k in ('fin', 'tip', 'thumb'): J[k + q] = J['hand' + q] + HR[q] @ (JB[k + q] - b)
NAMES = ['root', 'hips', 'spine', 'chest', 'neck', 'head'] + [k + q for q in 'LR' for k in ('clav', 'arm', 'fore', 'hand', 'fin', 'tip', 'thumb', 'leg', 'shin', 'foot')]; IX = {n: i for i, n in enumerate(NAMES)}; REMAP = [IX[n] for n in BONES]
def settle(p):   # hands swing down with the arms
    p = p.copy()
    for q, sg in (('L', 1), ('R', -1)): m = p[:, 0] * sg > .13; p[m] = J['hand' + q] + (p[m] - JB['hand' + q]) @ HR[q].T
    return p
# ---------- a tailor's dummy, only ever seen dressed
def dummy(g=0., legs=True):
    F = Flesh(NAMES); a = lambda b, p, q, r1, r2, **k: F.add(b, p, q, r1 + g, r2 + g, **k); a('hips', (0, .69, .0), (0, .76, -.002), .088, .08, k=.05, sx=1.25); a('spine', (0, .77, -.002), (0, .86, .002), .076, .08, k=.05, sx=1.2); a('chest', (0, .88, .003), (0, 1.0, .0), .082, .084, k=.05, sx=1.28); a('neck', (0, 1.06, -.004), (0, 1.17, .012), .046, .043, k=.04)
    for q, sg in (('L', 1), ('R', -1)):
        a('clav' + q, (sg * .035, 1.062, -.002), J['arm' + q] - [0, .006, .004], .05, .043, k=.04); a('arm' + q, J['arm' + q], J['fore' + q], .042, .034, k=.03); a('fore' + q, J['fore' + q], J['hand' + q], .035, .026, k=.02)
        if legs: a('leg' + q, J['leg' + q] - [0, .01, .0], J['shin' + q], .074, .05, k=.04); a('shin' + q, J['shin' + q], J['foot' + q] + [0, .02, 0], .05, .036, k=.03)
    return F
D = dummy(); bodyv, bodyq = D.shell(.016, (-.3, .02, -.2), (.3, 1.22, .22)); parts = {}; ALL = lambda p: noise(p[:, 0] * 9, p[:, 1] * 9, p[:, 2] * 9, seed=3)
# ---------- tunic
def tunic():
    F = Flesh(NAMES); a = F.add; a('chest', (0, .80, 0), (0, 1.0, 0), .108, .102, k=.05, sx=1.22); a('hips', (0, .80, 0), (0, .60, .004), .106, .124, k=.05, sx=1.12); a('hips', (0, .60, .004), (0, .38, .008), .124, .15, k=.05, sx=1.12); a('neck', (0, 1.02, 0), (0, 1.16, .008), .07, .058, k=.05)
    for q, sg in (('L', 1), ('R', -1)): a('clav' + q, (sg * .03, 1.05, 0), J['arm' + q] + [0, .002, 0], .06, .055, k=.05); a('arm' + q, J['arm' + q], J['fore' + q], .058, .053, k=.04); a('fore' + q, J['fore' + q], J['hand' + q] + (J['hand' + q] - J['fore' + q]) * .3, .05, .044, k=.008)
    v, f = F.shell(.0085 if FAST else .0068, (-.32, .3, -.24), (.32, 1.26, .26)); c = v[f].mean(1); cut = (c[:, 1] < .455) & (np.abs(c[:, 0]) < .3) | (c[:, 1] > 1.115) & (np.abs(c[:, 0]) < .09); W = F.weights(v, .03)
    arm = W[:, [IX[k + q] for q in 'LR' for k in ('arm', 'fore')]].sum(1)
    for q in 'LR': d = J['hand' + q] - J['fore' + q]; t = ((c - J['fore' + q]) @ d) / (d @ d); cut |= (t > .97) & (np.linalg.norm(c - J['hand' + q], axis=1) < .1) & (arm[f].mean(1) > .85)
    v, f = cutout(v, f, ~cut); o = mesh('tunic', y_up(v), f); body = mesh('body', y_up(bodyv), bodyq); body.modifiers.new('c', 'COLLISION'); body.collision.thickness_outer = .004; body.collision.cloth_friction = 12
    pin = o.vertex_groups.new(name='pin'); sh = o.vertex_groups.new(name='shrink'); neck = smooth(1.07, 1.10, v[:, 1]) * (np.abs(v[:, 0]) < .1); w = np.exp(-((v[:, 1] - .80) / .022) ** 2) * (np.abs(v[:, 0]) < .15); wr = np.zeros(len(v))
    for q in 'LR': d = J['hand' + q] - J['fore' + q]; t = ((v - J['fore' + q]) @ d) / (d @ d); near_ = np.linalg.norm(v - J['hand' + q], axis=1) < .09; wr = np.maximum(wr, smooth(.80, .93, t) * near_); neck = np.maximum(neck, (t > .9) * near_)
    for i in range(len(v)):
        if neck[i] > .02: pin.add([i], float(neck[i]), 'REPLACE')
        k = max(w[i], .7 * wr[i]);
        if k > .01: sh.add([i], float(k), 'REPLACE')
    m = o.modifiers.new('cl', 'CLOTH'); c = m.settings; c.quality = 6; c.mass = .28; c.tension_stiffness = 22; c.compression_stiffness = 14; c.shear_stiffness = 8; c.bending_stiffness = .35; c.air_damping = 2; c.vertex_group_mass = 'pin'; c.pin_stiffness = 1; c.vertex_group_shrink = 'shrink'; c.shrink_min = -.07; c.shrink_max = .26; m.collision_settings.distance_min = .004; m.collision_settings.use_self_collision = False; m.collision_settings.collision_quality = 3; end = 26 if FAST else 45; m.point_cache.frame_end = end
    for i in range(1, end + 1): bpy.context.scene.frame_set(i)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); r = np.empty(len(e.data.vertices) * 3, np.float32); e.data.vertices.foreach_get('co', r); r = r.reshape(-1, 3); r = np.stack([r[:, 0], r[:, 2], -r[:, 1]], 1); bpy.data.objects.remove(o); bpy.data.objects.remove(body); bpy.context.scene.frame_set(1); return r, f, v
tv, tf, tr = tunic(); print('tunic', len(tv), tv.min(0), tv.max(0))
def hide(p, rest, sd, base='#9c7850', dark='#5d4229'):
    N = len(p); c = np.tile(SK(base), (N, 1)); x, y, z = rest.T; n1 = fbm(x * 11, y * 11, z * 11, oct=4, seed=sd); n2 = noise(x * 150, y * 150, z * 150, seed=sd + 5); c = c + (SK(dark) - c) * np.clip(.18 + .55 * n1, 0, .8)[:, None]; c = c + (SK('#c2a075') - c) * np.clip(.5 * n1 - .15, 0, .4)[:, None] * 1; c *= (1 + .1 * n2)[:, None]; return c, .00035 * n2 + .0002 * noise(x * 420, y * 420, z * 420, seed=sd + 7)
def mixin(c, col, t): return c + (SK(col) - c) * np.clip(t, 0, 1)[:, None]
def finish(name, v, f, fn, tris, wfn, sub=1, key=None):
    """High from low: subdivide, sculpt and paint; keep a light copy for the game."""
    lo = mesh(name + 'Lo', y_up(v), f)
    if f.shape[1] * len(f) / 2 > tris: decimate(lo, tris)
    A = np.concatenate([v, key if key is not None else v], 1)
    for _ in range(sub): A, f = split(A, f) if f.shape[1] == 4 else loop(f, A)[::-1]
    p, k = A[:, :3], A[:, 3:]; t = f if f.shape[1] == 3 else np.concatenate([f[:, :3], f[:, [0, 2, 3]]]); n = normals(p, t); c, h = fn(p, k, n); hi = mesh(name + 'Hi', y_up(p + n * h[:, None]), f, col={'col': np.maximum(c, .002)}); vcol(hi, 'col'); q = game(lo); parts[name] = dict(lo=lo, hi=hi, w=wfn(q), n=len(q)); return p
def tunic_paint(p, k, n):
    c, h = hide(p, k, 1); x, y, z = k.T; ax = np.abs(x); body = ax < .155; seam = np.zeros(len(p)); st = np.zeros(len(p))
    for d, u in ((np.where(body & (y < 1.02), z - .004, 9.), y), (np.where(body & (y > .84) & (z > 0), x + .004, 9.), y), (np.where(ax > .1, (y - 1.058) * 1 + (ax - .1) * .35 - .05 * 0, 9.) * 0 + 9, y)): seam = np.maximum(seam, np.exp(-(d / .0016) ** 2)); st = np.maximum(st, np.exp(-(d / .0052) ** 2) * (np.abs(((u * 90) % 1) - .5) < .16))
    yoke = np.abs(y - (.985 + .01 * np.cos(x * 30))); m = (y > .9) & (ax < .15); seam = np.maximum(seam, np.exp(-(yoke / .0016) ** 2) * m); st = np.maximum(st, np.exp(-(yoke / .0052) ** 2) * m * (np.abs(((x * 90) % 1) - .5) < .16)); c = mixin(c, '#3a2616', seam * .75); c = mixin(c, '#d3bf98', st * .8); h = h - seam * .0012 + st * .0007
    hem = y - (.455 + .006 * noise(x * 40, z * 40, seed=8)); c = mixin(c, '#6b4a2e', .55 * smooth(.09, .0, hem) * (ax < .25)); ang = np.arctan2(x, z) * .15; band = lambda d, w: smooth(w, w * .6, np.abs(d)); zig = np.abs(((ang * 34) % 1) - .5) * .03
    c = mixin(c, '#7a2f1c', .72 * (band(hem - .052, .0036) + band(hem - .031 - zig, .0032) + band(hem - .014, .0022)) * (ax < .25) * (.75 + .5 * noise(x * 120, y * 120, z * 120, seed=2))); return c, h
SK_ONLY = ('hips', 'spine', 'chest', 'neck', 'clavL', 'clavR', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR')
def skirtw(p):
    w = D.weights(p, .028, SK_ONLY); low = smooth(.74, .6, p[:, 1]) * (np.abs(p[:, 0]) < .2) * (w[:, [IX['foreL'], IX['foreR'], IX['armL'], IX['armR']]].sum(1) < .3); L = smooth(-.05, .05, p[:, 0]); t = np.zeros_like(w); k = .55 * smooth(.7, .45, p[:, 1]); t[:, IX['hips']] = 1 - k; t[:, IX['legL']] = k * L; t[:, IX['legR']] = k * (1 - L); return w * (1 - low[:, None]) + t * low[:, None]
finish('tunic', tv, tf, tunic_paint, 5200, skirtw, 1, tr)
# ---------- belt, pouch
def tube(pts, r, seg=10, flat=1., up=(0, 1, 0), closed=False):
    pts = np.array(pts, float); n = len(pts); t = np.gradient(pts, axis=0) if not closed else np.roll(pts, -1, 0) - np.roll(pts, 1, 0); t = unit(t); a = unit(np.cross(t, np.array(up) + 1e-4)); b = np.cross(a, t); th = np.linspace(0, 2 * math.pi, seg, endpoint=False); r = np.broadcast_to(r, n); v = pts[:, None] + a[:, None] * (np.cos(th)[None, :, None] * r[:, None, None] * flat) + b[:, None] * (np.sin(th)[None, :, None] * r[:, None, None]); m = n if closed else n - 1; i, j = np.meshgrid(np.arange(m), np.arange(seg), indexing='ij'); i = i.ravel(); j = j.ravel(); q = np.stack([i * seg + j, i * seg + (j + 1) % seg, (i + 1) % n * seg + (j + 1) % seg, (i + 1) % n * seg + j], 1); return v.reshape(-1, 3), q
ring = lambda y, g, n=72: [(math.sin(a) * r, yy, math.cos(a) * r2 + zc) for a in np.linspace(0, 2 * math.pi, n, endpoint=False) for r, r2, zc, yy in [girth(y, a, g)]]
def girth(y, a, g):
    d = np.array([math.sin(a), 0, math.cos(a)]); m = (np.abs(tv[:, 1] - y) < .012) & (np.abs(tv[:, 0]) < .17); p = tv[m]; pr = (p[:, [0, 2]] / np.maximum(np.linalg.norm(p[:, [0, 2]], axis=1, keepdims=True), 1e-6)) @ d[[0, 2]]; r = np.linalg.norm(p[pr > .97][:, [0, 2]], axis=1); r = (np.median(r) if len(r) else .1) + g; return r, r, 0, y + .004 * math.sin(a * 2 + 1)
strap = lambda dark: (lambda p, k, n: hide(p, k, 20, '#6a4326', dark))
torso = lambda p: D.weights(p, .03, ('hips', 'spine'))
v, f = tube(ring(.802, .004), .0135, 8, .3, closed=True); finish('belt', v, f, strap('#2e1b10'), 900, torso, 2)
kx = girth(.8, .45, .012); kp = np.array([math.sin(.45) * kx[0], .80, math.cos(.45) * kx[0]])
for i, e in enumerate(((.012, -.12, .006), (-.014, -.15, .004))): v, f = tube([kp + np.array(e) * t + [0, 0, .006 * math.sin(t * 5)] for t in np.linspace(0, 1, 10)], np.linspace(.0055, .004, 10), 6, .4, (1, 0, 0)); finish(f'tail{i}', v, f, strap('#2e1b10'), 90, torso, 1)
v, f = tube([kp + np.array(e) * .011 for e in ((-1, -.5, .2), (-.5, .7, .6), (.5, .7, .8), (1, -.4, .5), (.2, -.8, .9), (-.8, -.3, .4))], .0048, 6, 1); finish('knot', v, f, strap('#2e1b10'), 60, torso, 1)
F = Flesh(NAMES); px = girth(.75, 1.25, .02); pc = np.array([math.sin(1.25) * px[0], .745, math.cos(1.25) * px[0]]); F.add('hips', pc, pc + [.004, -.03, 0], .026, .033, k=.02, sx=.8); F.add('hips', pc + [0, .02, 0], pc + [0, .055, 0], .017, .011, k=.015); v, f = F.shell(.004, pc - .08, pc + .08)
def pouch(p, k, n): c, h = hide(p, k, 31, '#80552f', '#3b2413'); a = np.arctan2(k[:, 0] - pc[0], k[:, 2] - pc[2]); u = k[:, 1] - pc[1]; g = smooth(.0, .025, u); c = mixin(c, '#2c1a0e', .7 * g * (.5 + .5 * np.sin(a * 11))); fl = np.abs(u - .004 - .006 * np.cos(a * 2)); c = mixin(c, '#2c1a0e', .8 * np.exp(-(fl / .0014) ** 2)); return c, h + g * .0016 * np.sin(a * 11) - .0012 * np.exp(-(fl / .0014) ** 2)
finish('pouch', v, f, pouch, 500, lambda p: np.eye(len(NAMES))[np.full(len(p), IX['hips'])], 1)
# ---------- leggings and boots
F = Flesh(NAMES)
for q in 'LR': F.add('leg' + q, J['leg' + q] - [0, .05, 0], J['shin' + q], .078, .06, k=.04); F.add('shin' + q, J['shin' + q], J['foot' + q] + [0, .02, 0], .06, .05, k=.03)
v, f = F.shell(.009, (-.24, .08, -.2), (.24, .64, .22)); c = v[f].mean(1); v, f = cutout(v, f, (c[:, 1] > .2) & (c[:, 1] < .6))
def folds(p, n):
    k = np.where(p[:, 0] > 0, 1, -1); a = np.arctan2((p[:, 0] - k * .09) * k, p[:, 2] - .02); w = p[:, 1] + .02 * np.sin(a + 1) + .012 * noise(a * 1.4, p[:, 1] * 9, k * 3., seed=41); h = 0
    for y, amp, fr in ((.41, .0075, 230), (.27, .0085, 260), (.52, .004, 170)): h = h + amp * np.exp(-((p[:, 1] - y) / .045) ** 2) * (1 - np.abs(np.sin(w * fr * .5 + k + 1.1 * noise(a * 1.1, p[:, 1] * 16, seed=int(y * 100))))) ** 1.3 * (.35 + .65 * np.clip(.5 + noise(a * 1.7, p[:, 1] * 22, k * 1., seed=44), 0, 1))
    return h
v = v + unit(F.grad(v.astype(np.float32))) * folds(v, None)[:, None]
def legs(p, k, n): c, h = hide(p, k, 12, '#7b5a3a', '#3f2b1a'); sd = np.abs(p[:, 2] - .02 + .02 * (p[:, 1] - .4)); out = np.abs(p[:, 0]) > .1; e = np.exp(-(sd / .0016) ** 2) * out; c = mixin(c, '#2c1c10', e * .7); c = mixin(c, '#cdb78f', .7 * np.exp(-(sd / .005) ** 2) * out * (np.abs(((p[:, 1] * 80) % 1) - .5) < .16)); return c, h - e * .001
LEG = ('hips', 'legL', 'legR', 'shinL', 'shinR'); sided = lambda p, w: w
finish('legs', v, f, legs, 2400, lambda p: D.weights(p, .02, LEG), 1)
for q, sg, out in (('L', 1, .3), ('R', -1, .1)):
    a = J['foot' + q]; d = np.array([sg * math.sin(out), 0, math.cos(out)]); si = np.array([d[2], 0, -d[0]]); F = Flesh(NAMES); b = 'foot' + q; g = a * [1, 0, 1]; F.add(b, g + d * -.028 + [0, .036, 0], g + d * .06 + [0, .034, 0], .034, .033, k=.03); F.add(b, g + d * .06 + [0, .031, 0] - si * sg * .006, g + d * .118 + [0, .028, 0] - si * sg * .008, .034, .026, k=.02); F.add(b, g + [0, .05, 0], g + d * .055 + [0, .05, 0], .037, .026, k=.03); F.add('shin' + q, a + [0, -.02, -.002], J['shin' + q] * .5 + a * .5 + [0, .005, 0], .045, .055, k=.03); v, f = F.shell(.006, a - [.14, .1, .14], a + [.14, .3, .2]); v[:, 1] = np.maximum(v[:, 1], .003); c = v[f].mean(1); v, f = cutout(v, f, c[:, 1] < .232)
    def boot(p, k, n, a=a, d=d, si=si, g=g):
        c, h = hide(p, k, 55, '#5f4129', '#2f1f13'); r = k - g; al = r @ d; ac = r @ si; y = k[:, 1]; w = np.exp(-((y - .09) / .035) ** 2) * (al > -.02) + .6 * np.exp(-((y - .16) / .03) ** 2); h = h + .004 * w * (1 - np.abs(np.sin(y * 150 + 1.5 * noise(ac * 30, y * 20, seed=61)))) ** 1.5; sole = smooth(.014, .010, y); c = mixin(c, '#2a1b10', sole * .8); s1 = np.abs(y - .024 - .012 * smooth(.05, .12, al)); c = mixin(c, '#c9b48c', .75 * np.exp(-(s1 / .003) ** 2) * (np.abs(((np.arctan2(ac, al - .03) * 9) % 1) - .5) < .17)); c = mixin(c, '#3d2a1a', .4 * smooth(.07, .02, y)); return c, h
    finish('boot' + q, v, f, boot, 1500, lambda p, q=q: D.weights(p, .012, ('shin' + q,)) * 0 + np.eye(len(NAMES))[np.full(len(p), IX['shin' + q])] * smooth(.075, .12, p[:, 1])[:, None] + np.eye(len(NAMES))[np.full(len(p), IX['foot' + q])] * (1 - smooth(.075, .12, p[:, 1]))[:, None], 1)
    pts = []; top = J['shin' + q] * .5 + a * .5
    for t in np.linspace(0, 1, 90): y = .085 + .125 * t; w = t * 4.5 * 2 * math.pi; e = a + (top - a) * ((y - a[1]) / (top[1] - a[1])); r = .0465 + .0085 * smooth(.08, .2, y) + (.006 if y < .1 else 0); pts.append((e[0] + math.sin(w) * r, y, e[2] - .002 + math.cos(w) * r))
    v, f = tube(pts, .0036, 6, .8); finish('lace' + q, v, f, strap('#2e1b10'), 700, lambda p, q=q: np.eye(len(NAMES))[np.full(len(p), IX['shin' + q])], 0)
CLOTH = list(parts)
# ---------- fur: a mantle on the shoulders, cuffs on the boots. Bare skin here, hair grown in the game.
F = Flesh(NAMES); F.add('chest', (0, 1.0, 0), (0, 1.04, .0), .112, .09, k=.05, sx=1.2); F.add('neck', (0, 1.07, -.004), (0, 1.15, .012), .07, .059, k=.07)
for q, sg in (('L', 1), ('R', -1)): F.add('clav' + q, (sg * .03, 1.05, 0), J['arm' + q] + [sg * -.006, -.006, 0], .056, .048, k=.06); F.add('arm' + q, J['arm' + q], J['arm' + q] * .72 + J['fore' + q] * .25, .048, .05, k=.04)
v, f = F.shell(.009, (-.3, .85, -.24), (.3, 1.24, .26)); c = v[f].mean(1); edge = .992 + .02 * np.cos(c[:, 0] * 22) - .035 * smooth(.0, .1, c[:, 2]) * smooth(.09, 0, np.abs(c[:, 0])) + .012 * noise(c[:, 0] * 30, c[:, 2] * 30, seed=71); v, f = cutout(v, f, (c[:, 1] > edge) & ((c[:, 1] < 1.142 - .12 * c[:, 2]) | (np.abs(c[:, 0]) > .12)), 6)
def mantle(p, k, n): x, y, z = p.T; c = np.tile(SK('#7d5c40'), (len(p), 1)); m = fbm(x * 14, y * 14, z * 14, oct=3, seed=72); c = mixin(c, '#3f2b1e', .35 + .7 * m); c = mixin(c, '#b99a74', .8 * smooth(1.1, 1.15, y + .01 * m) + .35 * smooth(1.02, .98, y)); return c * (1 + .3 * noise(x * 90, y * 40, z * 90, seed=73))[:, None], m * 0
finish('mantle', v, f, mantle, 1900, lambda p: D.weights(p, .035, ('chest', 'neck', 'clavL', 'clavR', 'armL', 'armR')), 1)
for q in 'LR':
    a = J['foot' + q]; b = J['shin' + q] * .5 + a * .5; v, f = tube([(b[0], y, b[2]) for y in np.linspace(.205, .252, 6)], [.058, .062, .064, .064, .062, .056], 26, 1, (1, 0, 0)); finish('cuff' + q, v, f, mantle, 320, lambda p, q=q: np.eye(len(NAMES))[np.full(len(p), IX['shin' + q])], 2)
FUR = ['mantle', 'cuffL', 'cuffR']
# ---------- hair: drawn back from the face and bound, then a plait over the left shoulder
C0 = np.array([0, EY + .012, .012]); TIE = np.array([0, EY - .024, -.084]); axis = (TIE - C0) / np.linalg.norm(TIE - C0); e1 = np.array([1., 0, 0]); e2 = np.cross(axis, e1)
(hf, hA), = build([1]); hp = hA[:, :3]; hn = normals(hp, hf); hl = hairline(hp); ok = (hA[:, -1] > .5) & (hl > -.004) & (np.linalg.norm(hp - C0, axis=1) < .16) & ~((np.abs(hp[:, 0]) > .0675) & (hp[:, 1] < EY + .001) & (hp[:, 2] > -.034) & (hp[:, 2] < .021)); hp, hf = cutout(hp, hf, ok[hf].all(1), 6); hn = normals(hp, hf); hl = hairline(hp)
def strandfield(p): r = p - C0; a = r @ axis; ph = np.arctan2(r @ e2, r @ e1); return ph, a, np.linalg.norm(r - a[:, None] * axis, axis=1)
def lift(p, hl): ph, a, rr = strandfield(p); return .0006 + smooth(-.003, .045, hl) * (.0065 + .003 * noise(np.cos(ph) * 3, np.sin(ph) * 3, a * 6, seed=81)) * (1 + .5 * smooth(.02, .06, p[:, 1] - EY))
hp = hp + hn * lift(hp, hl)[:, None]; hp = hp + (TIE - hp) * (.82 * smooth(.062, .010, np.linalg.norm(hp - TIE, axis=1)))[:, None]
def hairpaint(p, k, n, ph=None, a=None):
    if ph is None: ph, a, _ = strandfield(p)
    q = lambda fr, al, sd: noise(np.cos(ph) * fr, np.sin(ph) * fr, a * al, seed=sd); l1 = q(9, 4, 82); l2 = q(26, 5, 83); l3 = q(56, 6, 84); c = np.tile(SK('#2e1c12'), (len(p), 1)); c = mixin(c, '#5f3b25', .25 + .3 * l1 + .3 * l3); g = np.clip(1 + .22 * l2 + .3 * l3 + .15 * l1, .4, 1.7); return c * g[:, None], .0011 * (1 - np.abs(l1) * 1.6) + .0006 * l2 + .0004 * l3
HEAD = lambda p: np.eye(len(NAMES))[np.full(len(p), IX['head'])]
finish('cap', hp, hf, hairpaint, 3000, HEAD, 2 if not FAST else 1)
way = np.array([TIE + [0, .002, .012], TIE + [.004, -.016, -.014], [.034, 1.176, -.062], [.071, 1.15, -.018], [.082, 1.135, .045], [.079, 1.09, .096], [.073, 1.03, .111], [.069, .97, .113], [.067, .91, .112], [.066, .875, .111]]); tt = np.linspace(0, 1, len(way)); fine = np.linspace(0, 1, 150)
def curve(t): return np.stack([np.interp(t, tt, way[:, i]) for i in range(3)], 1)
path = curve(fine)
for _ in range(40): path[1:-1] = path[1:-1] * .5 + (path[:-2] + path[2:]) * .25
tg = unit(np.gradient(path, axis=0)); sideD = unit(np.cross(tg, unit(path * [1, 0, 1] + [0, 0, 1e-3]))); outD = np.cross(sideD, tg); W0 = np.interp(fine, [0, .06, .3, .8, 1], [.010, .0085, .0092, .0075, .0055]); arc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]); PH = arc / .052 * 2 * math.pi
plait = lambda w: (np.maximum(.55, .1), D.weights(w, .03, ('chest', 'neck')))[1]
def braidw(p): h = smooth(1.13, 1.2, p[:, 1])[:, None]; w = D.weights(p, .03, ('chest', 'neck', 'clavL')); w[:, IX['clavL']] *= .4; w /= w.sum(1, keepdims=True); return w * (1 - h) + HEAD(p) * h
for i in range(3):
    ph = PH + i * 2 * math.pi / 3; c = path + sideD * (np.sin(ph) * W0 * 1.02)[:, None] + outD * (np.sin(2 * ph) * W0 * .55)[:, None]; v, f = tube(c, W0 * .98, 14, 1.15, (.3, 0, 1)); th = np.tile(np.linspace(0, 2 * math.pi, 14, endpoint=False), 150); ln = np.repeat(arc, 14); key = np.stack([np.cos(th), np.sin(th), ln * 5 + i], 1)
    finish(f'plait{i}', v, f, lambda p, k, n: (lambda c, h: (c, h * .45))(*hairpaint(p, k, n, np.arctan2(k[:, 1], k[:, 0]) + k[:, 2] * 1.2, k[:, 2] * .3)), 1300, braidw, 2)
end = path[-1]; v, f = tube([end + tg[-1] * t * .055 + np.array([.002, 0, .003]) * t * t for t in np.linspace(-.05, 1, 10)], [.0062, .0075, .009, .0098, .0098, .009, .0078, .006, .004, .0015], 14, 1, (.3, 0, 1)); th = np.tile(np.linspace(0, 2 * math.pi, 14, endpoint=False), 10); finish('tuft', v, f, lambda p, k, n: (lambda c, h: (c, h * .6))(*hairpaint(p, k, n, np.arctan2(k[:, 1], k[:, 0]) * 1., k[:, 2])), 240, braidw, 2, np.stack([np.cos(th), np.sin(th), np.repeat(np.arange(10) * .02, 14)], 1))
for nm, at, d in (('bindA', 5, .0145), ('bindB', 146, .0085)): c0 = path[at]; t = tg[at]; a_ = unit(np.cross(t, [0, 0, 1])[None])[0]; b_ = np.cross(a_, t); v, f = tube([c0 + a_ * math.cos(w) * d + b_ * math.sin(w) * d + t * (w * .00055 - .008) for w in np.linspace(0, 2 * math.pi * 5, 70)], .0021, 5); finish(nm, v, f, lambda p, k, n: hide(p, k, 90, '#c0a273', '#7a5c39'), 460, braidw, 0)
HAIR = [k for k in parts if k not in CLOTH + FUR]
# Loose hair: soft-edged ribbons of strands laid over the solid hair, wisps along the hairline, locks that got away.
RG = np.random.default_rng(14); capd = unit(hp - C0); capr = np.linalg.norm(hp - C0, axis=1); K = mu.kdtree.KDTree(len(capd)); [K.insert(a, i) for i, a in enumerate(capd)]; K.balance()
def radius(d): q = K.find_n(d, 5); w = np.array([1 / (r[2] + .004) ** 2 for r in q]); return float((w * capr[[r[1] for r in q]]).sum() / w.sum())
cards = dict(p=[], n=[], uv=[], c=[], idx=[], braid=[]); AX = unit((TIE - C0)[None])[0]
def ribbon(pts, nor, w, shade, col, fade=1., braid=False):
    pts = np.array(pts); nor = unit(np.array(nor)); t = unit(np.gradient(pts, axis=0)); sd = unit(np.cross(t, nor)); o = sum(len(a) for a in cards['p']); m = len(pts); w = np.broadcast_to(w, m); u0 = col / 8
    for q, uu in ((-1, u0 + .004), (1, u0 + .121)): cards['p'].append(pts + sd * (w * q)[:, None]); cards['n'].append(unit(nor + sd * q * .35)); cards['uv'].append(np.stack([np.full(m, uu), np.linspace(0, 1, m) * fade], 1)); cards['c'].append(np.full(m, shade)); cards['braid'].append(np.full(m, braid))
    i = np.arange(m - 1) + o; cards['idx'].append(np.concatenate([np.stack([i, i + m, i + 1], 1), np.stack([i + 1, i + m, i + m + 1], 1)]))
def combed(d0, up, w, stop=1., n=8, wob=.0, start=0.):
    ang = math.acos(np.clip(d0 @ AX, -1, 1)); P = []; N_ = []; side = unit(np.cross(d0, AX)[None])[0]; ph = RG.random() * 6
    for t in np.linspace(start, stop, n): d = (math.sin((1 - t) * ang) * d0 + math.sin(t * ang) * AX) / math.sin(ang); d = unit((d + side * wob * math.sin(ph + t * 5) * math.sin(math.pi * t))[None])[0]; r = radius(d) + up * (.4 + .6 * math.sin(math.pi * min(1, t * 1.1))) ; P.append(C0 + d * r); N_.append(d)
    ribbon(P, N_, w * np.interp(np.linspace(0, 1, n), [0, .2, .7, 1], [.7, 1, .9, .45]), .75 + RG.random() * .55, RG.integers(0, 5))
rim = np.where((hl < .007) & (hp[:, 1] > EY - .02))[0]; top = np.where(hl > .012)[0]
for i in RG.choice(rim, 190): combed(capd[i], .0008 + RG.random() * .0022, .0035 + RG.random() * .003, .9 + RG.random() * .08, 9, .03)
for i in RG.choice(top, 170): combed(capd[i], .001 + RG.random() * .003, .004 + RG.random() * .003, .75 + RG.random() * .2, 7, .04)
for i in RG.choice(top, 46): combed(capd[i], .005 + RG.random() * .007, .0016 + RG.random() * .0014, .35 + RG.random() * .3, 7, .16)     # flyaways
tmp_ = rim[(np.abs(hp[rim, 0]) > .04) & (hp[rim, 2] > .02)]
for i in np.concatenate([RG.choice(rim, 480), RG.choice(tmp_, 160)]):   # the soft edge: fine short hairs that start in front of it
    d = capd[i]; g = unit((d - AX * (d @ AX))[None])[0]; d1 = unit((d - AX * (.03 + RG.random() * .035))[None])[0]; q = C0 + d1 * (radius(d) + .0012); P = []; e = unit((AX - d1 * (AX @ d1))[None])[0]; j = RG.random() - .5; s_ = np.cross(d1, e)
    L = .014 + RG.random() * .018
    for t in np.linspace(0, 1, 5): P.append(q + e * L * t + s_ * j * .012 * t * t + d1 * (.0015 * math.sin(t * 2.2)))
    ribbon(P, [d1] * 5, .0034 + RG.random() * .002, .8 + RG.random() * .4, 5 + RG.integers(0, 3))
for sg in (1, -1):
    for k in range(9):   # locks that fell out in front of the ears, and one or two across the temple
        z0 = .012 + RG.random() * .034; a = np.array([sg * (.0655 - max(0, z0 - .02) * .28), EY + .024 + RG.random() * .014, z0]); L = .07 + RG.random() * .10; c = RG.random() - .35; P = []; bow = .006 + RG.random() * .008
        for t in np.linspace(0, 1, 9): P.append(a + [sg * (bow * math.sin(t * 2.6) + .003), -L * t, .010 * math.sin(t * 3 + c) + .012 * c * t])
        ribbon(P, [[sg, .25, .55]] * 9, (.0018 + RG.random() * .0032) * np.interp(np.linspace(0, 1, 9), [0, .3, 1], [.8, 1, .35]), .8 + RG.random() * .45, RG.integers(0, 5))
for k in range(12): a = np.array([(RG.random() - .5) * .07, EY - .066, -.062 + RG.random() * .01]); L = .025 + RG.random() * .035; ribbon([a + [(RG.random() - .5) * .002 + a[0] * .15 * t, -L * t, -.004 * math.sin(t * 3) + .012 * t] for t in np.linspace(0, 1, 5)], [[a[0] * 4, .2, -1]] * 5, .0022, .9, 5 + RG.integers(0, 3))
for k in range(150):   # fluff on the plait
    i = RG.integers(6, 140); th = RG.random() * 6.283; r_ = sideD[i] * math.cos(th) + outD[i] * math.sin(th); q = path[i] + r_ * W0[i] * 1.55; L = .010 + RG.random() * .02; ribbon([q + tg[i] * L * t + r_ * (.0045 * t * t * RG.random() + .0008) for t in np.linspace(0, 1, 4)], [r_] * 4, .0012 + RG.random() * .0014, .8 + RG.random() * .5, 5 + RG.integers(0, 3), braid=True)
KC = {k: np.concatenate(v) for k, v in cards.items()}; print('loose hair', len(KC['p']), len(KC['idx']))
# ---------- skin
hi3 = 2 if FAST else 3; (f1, A1), (f3, A3) = build([0, hi3]); lo_p = settle(A1[:, :3]); hi_p = settle(A3[:, :3]); hn = normals(hi_p, f3); c, h = paint(A3[:, :3], LASH); skinHi = mesh('skinHi', y_up(hi_p + hn * h[:, None]), f3, col={'col': np.maximum(c, .002)}); vcol(skinHi, 'col'); skinLo = mesh('skinLo', y_up(lo_p), f1); Wk = np.zeros((len(lo_p), len(NAMES))); Wk[:, REMAP] = A1[:, 9:9 + len(BONES)]; Wk /= Wk.sum(1, keepdims=True)
ex = express(A1[:, :3]); morph = {'blink': A1[:, 3:6], 'open': A1[:, 6:9], **ex}
def balls():
    for q in (1, -1): a, b, d = eyeball(q); show(mesh('e', y_up(a), b, col={'col': d}), 'col', .05)
if os.environ.get('LOOK'):
    for k, d in parts.items(): show(d['hi'], 'col', .75 if k in CLOTH + FUR else .45); d['lo'].hide_render = True
    show(skinHi, 'col'); skinLo.hide_render = True; balls(); v = (0, EY - .05, .02); previews([f'{T_}/_p{i}.png' for i in range(9)], [((0, .69, 0), .25, 4.2, .05), ((0, .69, 0), 1.7, 4.2, .05), ((0, .69, 0), 3.3, 4.2, .05), (v, .0, 1.05, 0), (v, .75, 1.05, .05), (v, 2.4, 1.05, .1), (J['handL'], .3, .9, 0), (J['handL'], 1.6, .9, 0), ((0, .1, 0), .6, 1.4, .4)], 760, 16); raise SystemExit
def bakeset(name, los, his, size, ang, samples=24, dist=.05, q=(80, 84)):
    only(los[0], *los[1:]); bpy.ops.object.join() if len(los) > 1 else None; low = los[0]
    for o in bpy.data.objects: o.hide_render = o is not low and o not in his
    unwrap(low, ang); bpy.context.scene.world.light_settings.distance = dist; ext = .006
    def go(kind, sm, **k):
        w, h = size; img = image('b', w, h); mt = bpy.data.materials.new('b'); mt.use_nodes = True; n = mt.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; mt.node_tree.nodes.active = n; low.data.materials.clear(); low.data.materials.append(mt); s.cycles.samples = sm; b = s.render.bake; b.use_selected_to_active = True; b.cage_extrusion = ext; b.max_ray_distance = ext * 2.5; b.margin = 6; only(low, *his); bpy.ops.object.bake(type=kind, **k); return read(img).copy()
    nm = go('NORMAL', 4, normal_space='TANGENT'); cl = go('EMIT', 4); ao = go('AO', samples)[..., :1]; save(name + '_n.webp', nm, q[0]); save(name + '_c.webp', np.clip(cl * (.4 + .6 * ao), 0, 1) ** (1 / 2.2), q[1]); return low
s.world = bpy.data.worlds.new('w'); Z = 512 if FAST else 1024; out = {}; arr = {}
def put(pre, low, w, extra=None):
    vi, n, uv, idx = corners(low); p = game(low)[vi]; o = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, o, 1); ww = ww / ww.sum(1, keepdims=True); d = dict(p=p, n=n, uv=uv, bi=o[vi], bw=ww[vi], idx=idx)
    if extra: d.update({k: v[vi] for k, v in extra(game(low), low).items()})
    arr.update(skinmesh(d, pre)); print(pre, len(vi), len(idx)); return vi
sk = bakeset('denny_s', [skinLo], [skinHi], (Z, Z), 75, dist=.03); vi = put('s_', sk, Wk)
for k in FACES: arr['m_' + k] = np.round(morph[k][vi] * 160000).clip(-32767, 32767).astype(np.int16)
grp = lambda ks: ([parts[k]['lo'] for k in ks], [parts[k]['hi'] for k in ks], np.concatenate([parts[k]['w'] for k in ks]))
l, h, w = grp(CLOTH + FUR); nf = sum(parts[k]['n'] for k in CLOTH); lo = bakeset('denny_c', l, h, (Z, Z), 62)
def fur(p, low):
    L = np.zeros(len(p)); a = np.arange(len(p)) >= nf; y = p[:, 1]; n = np.empty(len(p) * 3, np.float32); low.data.vertex_normals.foreach_get('vector', n); n = n.reshape(-1, 3); n = np.stack([n[:, 0], n[:, 2], -n[:, 1]], 1); L[a] = np.where(y[a] < .5, .02, .024 + .012 * smooth(1.05, 1.0, y[a]) - .008 * smooth(1.1, 1.14, y[a])); f = np.stack([p[:, 0] * 1.5, -1 + 0 * y, p[:, 2] * 1.5], 1); up = smooth(1.105, 1.135, y)[:, None]; f = f * (1 - up) + np.stack([p[:, 0] * 6, .5 + 0 * y, p[:, 2] * 6], 1) * up; return dict(fur=L, fl=unit(f - n * (f * n).sum(1, keepdims=True)))
put('c_', lo, w, fur); l, h, w = grp(HAIR); lo = bakeset('denny_h', l, h, (Z // 2 if FAST else 768,) * 2, 62); put('h_', lo, w)
w = np.where(KC['braid'][:, None], braidw(KC['p'].astype(np.float32)), HEAD(KC['p'])); o = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, o, 1); arr.update(skinmesh(dict(p=KC['p'], n=KC['n'], uv=KC['uv'], bi=o, bw=ww / ww.sum(1, keepdims=True), idx=KC['idx']), 'k_')); arr['k_sh'] = np.round(KC['c'].clip(0, 2) * 127).astype(np.uint8)
# lashes follow the lid
t = mu.kdtree.KDTree(len(A1)); [t.insert(a, i) for i, a in enumerate(A1[:, :3])]; t.balance(); ni = np.array([t.find(q)[1] for q in LASH]); LN = LASH + A1[ni, 3:6] * .15; wl = np.eye(len(NAMES))[np.full(len(LASH), IX['head'])]; arr.update(skinmesh(dict(p=LN, n=np.tile([0, .3, 1.], (len(LN), 1)), uv=LASH_UV, bi=np.tile([IX['head'], 0, 0, 0], (len(LN), 1)), bw=np.tile([1., 0, 0, 0], (len(LN), 1)), idx=LASH_F), 'l_'))
for k in FACES: arr['lm_' + k] = np.round(morph[k][ni] * 160000).astype(np.int16)
np.savez(f'{T_}/denny.npz', J=np.array([J[k] for k in NAMES]), names=np.array(NAMES), par=np.array([IX[PAR[k]] if PAR[k] else -1 for k in NAMES]), eye=np.array([EX, EY, EZ, ER * GROW]), **{'a_' + k: v for k, v in arr.items()})
