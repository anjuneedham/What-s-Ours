"""Denny or (WHO=neander) Neander at fourteen, dressed: hide tunic draped by cloth simulation, fur mantle, leggings, boots, bound hair. Writes WHO.npz and pictures; denny_move.py gives them life. AGE=15, 16 or 17 dresses and grows them for that year."""
import os
WHO = os.environ.get('WHO', 'denny'); HE = WHO == 'neander'
if HE: from neander_head import *
else: from denny_head import *
from flesh import *
from pack import *
TAG = WHO + (str(AGE) if AGE > 14 else ''); T_ = os.environ.get('TMP_OUT', '/tmp'); FAST = os.environ.get('FAST'); s = fresh()
# ---------- standing easy, arms held away from the body, so that sleeve and tunic are two things and a raised arm lifts only the sleeve
J = {'root': (0, 0, 0), 'hips': (.006, .69, .01), 'spine': (0, .757, -.012), 'chest': (0, .89, .006), 'neck': (0, 1.135, 0), 'head': (0, 1.234, .038), 'clavL': (.02, 1.075, .012), 'clavR': (-.02, 1.075, .012), 'armL': (.12, 1.05, .006), 'armR': (-.12, 1.047, .006)}
J.update(foreL=(.246, .895, -.010), foreR=(-.246, .892, -.014), legL=(.074, .682, .01), legR=(-.07, .684, .01), shinL=(.092, .388, .042), shinR=(-.077, .385, .024), footL=(.104, .072, .035), footR=(-.079, .072, -.012)); PAR = dict(root=None, hips='root', spine='hips', chest='spine', neck='chest', head='neck')
for q in 'LR': PAR.update({'clav' + q: 'chest', 'arm' + q: 'clav' + q, 'fore' + q: 'arm' + q, 'hand' + q: 'fore' + q, 'fin' + q: 'hand' + q, 'tip' + q: 'fin' + q, 'thumb' + q: 'hand' + q, 'leg' + q: 'hips', 'shin' + q: 'leg' + q, 'foot' + q: 'shin' + q})
J = {k: np.array(v, float) for k, v in J.items()}
for q in 'LR':   # the skirt hangs from four bones of its own, so that a raised thigh lifts it instead of coming through
    for k in ('skF', 'skB'): J[k + q] = J['leg' + q].copy(); PAR[k + q] = 'hips'
def turn(a, b): a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + k + k @ k / (1 + c)
def spin(u, a): u = u / np.linalg.norm(u); k = np.array([[0, -u[2], u[1]], [u[2], 0, -u[0]], [-u[1], u[0], 0]]); return np.eye(3) + math.sin(a) * k + (1 - math.cos(a)) * k @ k
HR = {}
for q, sg, d in (('L', 1, (.60, -.76, .20)), ('R', -1, (-.60, -.76, .18))):
    a, b = JB['fore' + q], JB['hand' + q]; l = np.linalg.norm(b - a); d = np.array(d) / np.linalg.norm(d); J['hand' + q] = J['fore' + q] + d * l; HR[q] = spin(d, sg * float(os.environ.get('TWIST', '-.5'))) @ turn(b - a, d)
    for k in ('fin', 'tip', 'thumb'): J[k + q] = J['hand' + q] + HR[q] @ (JB[k + q] - b)
NAMES = ['root', 'hips', 'spine', 'chest', 'neck', 'head'] + [k + q for q in 'LR' for k in ('clav', 'arm', 'fore', 'hand', 'fin', 'tip', 'thumb', 'leg', 'shin', 'foot')] + ['skF' + q for q in 'LR'] + ['skB' + q for q in 'LR']; IX = {n: i for i, n in enumerate(NAMES)}; REMAP = [IX[n] for n in BONES]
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
    v, f = F.shell(.0085 if FAST else .0068, (-.46, .3, -.24), (.46, 1.26, .26)); c = v[f].mean(1); cut = (c[:, 1] < .455) & (np.abs(c[:, 0]) < .3) | (c[:, 1] > 1.115) & (np.abs(c[:, 0]) < .09); W = F.weights(v, .03)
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
CACHE = f'{T_}/_tunic{"F" if FAST else ""}.npz'   # the same cut for both of them and every year
if os.path.exists(CACHE): _z = np.load(CACHE); tv, tf, tr = _z['a'], _z['b'], _z['c']
else: tv, tf, tr = tunic(); np.savez(CACHE, a=tv, b=tf, c=tr)
print('tunic', len(tv), tv.min(0), tv.max(0))
Y = AGE - 14; DYE = np.array([[.36, .35, .37], [.38, .35, .33], [.46, .37, .30], [.36, .28, .23]][Y]) if HE else np.array([[1.08, 1.04, 1.0], [1.04, .92, .80], [.94, .90, .86], [.80, .70, .62]][Y])   # his hides are dark and smoked, hers pale
def hide(p, rest, sd, base='#9c7850', dark='#5d4229'):
    N = len(p); c = np.tile(SK(base), (N, 1)); x, y, z = rest.T; n1 = fbm(x * 11, y * 11, z * 11, oct=4, seed=sd); n2 = noise(x * 150, y * 150, z * 150, seed=sd + 5); c = c + (SK(dark) - c) * np.clip(.18 + .55 * n1, 0, .8)[:, None]; c = c + (SK('#c2a075') - c) * np.clip(.5 * n1 - .15, 0, .4)[:, None] * 1; c *= (1 + .1 * n2)[:, None]; return c * DYE, .00035 * n2 + .0002 * noise(x * 420, y * 420, z * 420, seed=sd + 7)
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
    c = mixin(c, '#7a2f1c', .72 * (band(hem - .052, .0036) + band(hem - .031 - zig, .0032) + band(hem - .014, .0022)) * (0 if HE else 1) * (ax < .25) * (.75 + .5 * noise(x * 120, y * 120, z * 120, seed=2)))
    rub = (ax < .25) * (.75 + .5 * noise(x * 120, y * 120, z * 120, seed=2)); tri = lambda y0, hgt, n: smooth(.0015, -.0015, np.abs(((ang * n) % 1) - .5) * 2 * hgt - (hem - y0)) * smooth(-.001, .001, hem - y0) * (hem < y0 + hgt)   # points standing on a line
    if not HE and Y >= 1: c = mixin(c, '#8e2f16', .85 * np.maximum(tri(.066, .034, 46), band(hem - .064, .003)) * rub)
    if not HE and Y >= 2: c = mixin(c, '#d8c7a2', .8 * band(hem - .108, .003) * rub * (np.abs(((ang * 150) % 1) - .5) < .27)); c = mixin(c, '#8e2f16', .8 * band(y - .958, .0036) * body * rub)
    if not HE and Y >= 3: c = mixin(c, '#8e2f16', .85 * smooth(.0015, -.0015, np.abs(((ang * 46 + .5) % 1) - .5) * .068 - (.150 - hem)) * (hem > .116) * (hem < .150) * rub); c = mixin(c, '#e6dcc4', .85 * band(y - .944, .003) * body * (np.abs(((np.arctan2(x, z) * 26) % 1) - .5) < .3))
    if HE and Y >= 1: c = mixin(c, '#1d130c', .8 * (band(hem - .03, .007) + band(hem - .058, .004)) * rub)
    if HE and Y >= 2: c = mixin(c, '#b98f5c', .7 * band(hem - .082, .004) * rub * (np.abs(((ang * 60) % 1) - .5) < .3))
    if HE and Y >= 3: c = mixin(c, '#8c3a1e', .8 * (band(hem - .044, .005) + band(hem - .104, .006)) * rub)
    if HE:   # laced shut down the front
        fr = (z > 0) * (y > .84) * (y < 1.1); u = (y * 42) % 1; c = mixin(c, '#130c07', .85 * fr * np.exp(-((x + .004) / .0022) ** 2)); c = mixin(c, '#a88a5e', .8 * fr * (np.abs(np.abs(x + .004) - np.abs(u - .5) * .02) < .0016) * (ax < .016))
    return c, h
SK_ONLY = ('hips', 'spine', 'chest', 'neck', 'clavL', 'clavR', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR')
def skirtw(p):
    w = D.weights(p, .028, SK_ONLY); low = smooth(.73, .58, p[:, 1]) * (np.abs(p[:, 0]) < .2) * (w[:, [IX['foreL'], IX['foreR'], IX['armL'], IX['armR']]].sum(1) < .3); L = smooth(-.055, .055, p[:, 0]); B_ = smooth(-.055, .055, p[:, 2] - .008); t = np.zeros_like(w); k = smooth(.74, .60, p[:, 1]); t[:, IX['hips']] = 1 - k; t[:, IX['skFL']] = k * L * B_; t[:, IX['skFR']] = k * (1 - L) * B_; t[:, IX['skBL']] = k * L * (1 - B_); t[:, IX['skBR']] = k * (1 - L) * (1 - B_); return w * (1 - low[:, None]) + t * low[:, None]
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
TALL = Y >= (2 if HE else 3); TOP = .30 if TALL else .205
for q, sg, out in (('L', 1, .3), ('R', -1, .1)):
    a = J['foot' + q]; d = np.array([sg * math.sin(out), 0, math.cos(out)]); si = np.array([d[2], 0, -d[0]]); F = Flesh(NAMES); b = 'foot' + q; g = a * [1, 0, 1]; F.add(b, g + d * -.028 + [0, .036, 0], g + d * .06 + [0, .034, 0], .034, .033, k=.03); F.add(b, g + d * .06 + [0, .031, 0] - si * sg * .006, g + d * .118 + [0, .028, 0] - si * sg * .008, .034, .026, k=.02); F.add(b, g + [0, .05, 0], g + d * .055 + [0, .05, 0], .037, .026, k=.03); F.add('shin' + q, a + [0, -.02, -.002], J['shin' + q] * .5 + a * .5 + [0, .005, 0], .045, .055, k=.03); TALL and F.add('shin' + q, J['shin' + q] * .5 + a * .5 + [0, .005, 0], J['shin' + q] * .82 + a * .18, .055, .062, k=.03); v, f = F.shell(.006, a - [.14, .1, .14], a + [.14, .34, .2]); v[:, 1] = np.maximum(v[:, 1], .003); c = v[f].mean(1); v, f = cutout(v, f, c[:, 1] < (.318 if TALL else .232))
    def boot(p, k, n, a=a, d=d, si=si, g=g):
        c, h = hide(p, k, 55, '#5f4129', '#2f1f13'); r = k - g; al = r @ d; ac = r @ si; y = k[:, 1]; w = np.exp(-((y - .09) / .035) ** 2) * (al > -.02) + .6 * np.exp(-((y - .16) / .03) ** 2); h = h + .004 * w * (1 - np.abs(np.sin(y * 150 + 1.5 * noise(ac * 30, y * 20, seed=61)))) ** 1.5; sole = smooth(.014, .010, y); c = mixin(c, '#2a1b10', sole * .8); s1 = np.abs(y - .024 - .012 * smooth(.05, .12, al)); c = mixin(c, '#c9b48c', .75 * np.exp(-(s1 / .003) ** 2) * (np.abs(((np.arctan2(ac, al - .03) * 9) % 1) - .5) < .17)); c = mixin(c, '#3d2a1a', .4 * smooth(.07, .02, y)); return c, h
    finish('boot' + q, v, f, boot, 1500, lambda p, q=q: D.weights(p, .012, ('shin' + q,)) * 0 + np.eye(len(NAMES))[np.full(len(p), IX['shin' + q])] * smooth(.075, .12, p[:, 1])[:, None] + np.eye(len(NAMES))[np.full(len(p), IX['foot' + q])] * (1 - smooth(.075, .12, p[:, 1]))[:, None], 1)
    pts = []; top = J['shin' + q] * .5 + a * .5
    for t in np.linspace(0, 1, 90): y = .085 + .125 * t; w = t * 4.5 * 2 * math.pi; e = a + (top - a) * ((y - a[1]) / (top[1] - a[1])); r = .0465 + .0085 * smooth(.08, .2, y) + (.006 if y < .1 else 0); pts.append((e[0] + math.sin(w) * r, y, e[2] - .002 + math.cos(w) * r))
    v, f = tube(pts, .0036, 6, .8); finish('lace' + q, v, f, strap('#2e1b10'), 700, lambda p, q=q: np.eye(len(NAMES))[np.full(len(p), IX['shin' + q])], 0)
if not HE and Y >= 1:   # beads on a string, the middle one red
    c0 = np.array([0, 1.128, .0]); bd = []
    for i in range(-4, 5): w = i * .25; e = np.array([math.sin(w) * .083, 1.098 - .030 * math.cos(w) - (.012 if i == 0 else 0), .012 + math.cos(w) * .088]); th = np.linspace(0, math.pi, 6); ln = 10; pr = [e + np.array([0, math.cos(t) * .0105, 0]) for t in th]; v, f = tube(pr, .0092 * np.sin(np.clip(th, .15, 3.0)), ln, 1, (1, 0, 0)); finish(f'bead{i}', v, f, (lambda red: lambda p, k, n: (np.tile(SK('#a63d1c' if red else '#d9ccb0'), (len(p), 1)) * (1 + .15 * noise(p[:, 0] * 300, p[:, 1] * 300, p[:, 2] * 300, seed=5))[:, None], np.zeros(len(p))))(i == 0), 70, lambda p: D.weights(p, .03, ('chest', 'neck')), 1)
CLOTH = list(parts)
# ---------- fur: a mantle on the shoulders, cuffs on the boots. Bare skin here, hair grown in the game.
F = Flesh(NAMES); F.add('chest', (0, 1.0, 0), (0, 1.04, .0), .112, .09, k=.05, sx=1.2); F.add('neck', (0, 1.07, -.004), (0, 1.15, .012), .07, .068 if HE else .059, k=.07)
LONGF = HE and Y == 3
if HE: F.add('neck', (0, 1.15, .010), (0, 1.235, .004), .066, .080, k=.03)   # shut up to the ears
if LONGF: F.add('spine', (0, .80, -.014), (0, 1.0, -.008), .108, .108, k=.05, sx=1.26)
for q, sg in (('L', 1), ('R', -1)): F.add('clav' + q, (sg * .03, 1.05, 0), J['arm' + q] + [sg * -.006, -.006, 0], .056, .048, k=.06); F.add('arm' + q, J['arm' + q], J['arm' + q] * .72 + J['fore' + q] * .25, .048, .05, k=.04)
v, f = F.shell(.009, (-.3, .62 if LONGF else .85, -.24), (.3, 1.34, .26)); c = v[f].mean(1); edge = .992 + ([.045, 0, -.03, -.01][Y] if HE else [.012, .012, -.012, -.04][Y]) + (0 if HE else [.074, .070, .05, 0][Y] * smooth(.035, -.06, c[:, 0])) - (.20 * smooth(.04, -.05, c[:, 2]) if LONGF else 0) + .02 * np.cos(c[:, 0] * 22) - .035 * smooth(.0, .1, c[:, 2]) * smooth(.09, 0, np.abs(c[:, 0])) + .012 * noise(c[:, 0] * 30, c[:, 2] * 30, seed=71); v, f = cutout(v, f, (c[:, 1] > edge) & (((c[:, 1] < 1.232 - .052 * smooth(-.04, .075, c[:, 2])) if HE else (c[:, 1] < 1.142 - .12 * c[:, 2])) | (np.abs(c[:, 0]) > .12)), 6)
PELT = np.array([[.42, .40, .42], [.46, .42, .40], [.66, .48, .36], [.40, .32, .28]][Y] if HE else [[1.35, 1.25, 1.12], [1.35, 1.2, 1.02], [1.9, 1.85, 1.75], [2.7, 2.75, 2.75]][Y])
def mantle(p, k, n): x, y, z = p.T; c = np.tile(SK('#7d5c40'), (len(p), 1)); m = fbm(x * 14, y * 14, z * 14, oct=3, seed=72); c = mixin(c, '#3f2b1e', .35 + .7 * m); c = mixin(c, '#b99a74', .8 * smooth(1.1, 1.15, y + .01 * m) + .35 * smooth(1.02, .98, y)); return c * PELT * (1 + .3 * noise(x * 90, y * 40, z * 90, seed=73))[:, None], m * 0
finish('mantle', v, f, mantle, 1900, lambda p: D.weights(p, .035, ('spine', 'chest', 'neck', 'clavL', 'clavR', 'armL', 'armR')) if not HE else (lambda w, h: w * (1 - h) + np.eye(len(NAMES))[np.full(len(p), IX['chest'])] * h * .55 + np.eye(len(NAMES))[np.full(len(p), IX['neck'])] * h * .45)(D.weights(p, .035, ('spine', 'chest', 'clavL', 'clavR', 'armL', 'armR')), smooth(1.08, 1.16, p[:, 1])[:, None]), 1)
for q in 'LR':
    a = J['foot' + q]; b = J['shin' + q] * (.77 if TALL else .5) + a * (.23 if TALL else .5); v, f = tube([(b[0], y, b[2]) for y in np.linspace(TOP, TOP + .047, 6)], [.058, .062, .064, .064, .062, .056], 26, 1, (1, 0, 0)); finish('cuff' + q, v, f, mantle, 320, lambda p, q=q: np.eye(len(NAMES))[np.full(len(p), IX['shin' + q])], 2)
FUR = ['mantle', 'cuffL', 'cuffR']
exec(compile(open(os.path.join(HERE, WHO + '_hair.py')).read(), WHO + '_hair', 'exec'))
KC = {k: np.concatenate(v) for k, v in cards.items()}; print('loose hair', len(KC['p']), len(KC['idx']))
# ---------- skin
hi3 = 2 if FAST else 3; (f1, A1), (f3, A3) = build([0, hi3]); lo_p = settle(A1[:, :3]); hi_p = settle(A3[:, :3]); hn = normals(hi_p, f3); c, h = paint(A3[:, :3], LASH); skinHi = mesh('skinHi', y_up(hi_p + hn * h[:, None]), f3, col={'col': np.maximum(c, .002)}); vcol(skinHi, 'col'); skinLo = mesh('skinLo', y_up(lo_p), f1); Wk = np.zeros((len(lo_p), len(NAMES))); Wk[:, REMAP] = A1[:, 9:9 + len(BONES)]; Wk /= Wk.sum(1, keepdims=True)
ex = express(A1[:, :3]); morph = {'blink': A1[:, 3:6], 'open': A1[:, 6:9], **ex}
def balls():
    for q in (1, -1): a, b, d = eyeball(q); show(mesh('e', y_up(a), b, col={'col': d}), 'col', .05)
if os.environ.get('LOOK'):
    for k, d in parts.items(): show(d['hi'], 'col', .75 if k in CLOTH + FUR else .45); d['lo'].hide_render = True
    show(skinHi, 'col'); skinLo.hide_render = True; balls(); v = (0, EY - .05, .02); previews([f'{T_}/_p{i}.png' for i in range(9)], [((0, .69, 0), .25, 4.2, .05), ((0, .69, 0), 1.7, 4.2, .05), ((0, .69, 0), 3.3, 4.2, .05), (v, .0, 1.05, 0), (v, .75, 1.05, .05), (v, 2.4, 1.05, .1), (J['handL'], .3, .9, 0), (J['handL'], 1.6, .9, 0), ((0, .1, 0), .6, 1.4, .4)], 760, 16); raise SystemExit
def bakeset(name, los, his, size, ang, samples=24, dist=.05, q=(80, 84), sets=None):
    sets = sets or [0] * len(los); G = [bpy.data.materials.new(f'g{i}') for i in range(max(sets) + 1)]   # each set of parts looks only at its own fine copies, or a belt takes the colour of the tunic beside it
    for o, i in zip(los, sets): o.data.materials.clear(); o.data.materials.append(G[i]); o.data.polygons.foreach_set('material_index', np.zeros(len(o.data.polygons), np.int32))
    for g in G: g.use_nodes = True; g.node_tree.nodes.active = g.node_tree.nodes.new('ShaderNodeTexImage')
    only(los[0], *los[1:]); bpy.ops.object.join() if len(los) > 1 else None; low = los[0]
    for o in bpy.data.objects: o.hide_render = o is not low and o not in his
    unwrap(low, ang); bpy.context.scene.world.light_settings.distance = dist; ext = .006
    def go(kind, sm, ext=ext, **k):
        w, h = size; img = image('b', w, h); none = image('none', w, h); s.cycles.samples = sm; b = s.render.bake; b.use_selected_to_active = True; b.cage_extrusion = ext; b.max_ray_distance = ext * 2.5; b.use_clear = False; b.margin = 0 if len(G) > 1 else 6
        for i in range(len(G)):
            for q, g in enumerate(G): g.node_tree.nodes.active.image = img if q == i else none
            only(low, *[o for o, a in zip(his, sets) if a == i]); bpy.ops.object.bake(type=kind, **k)
        return read(img).copy()
    nm = go('NORMAL', 4, normal_space='TANGENT'); cl = go('EMIT', 4); ao = go('AO', samples)[..., :1]
    if len(G) > 1:   # look again, from further out, where nothing was found
        k = cl.sum(2) < .004; far = go('EMIT', 2, .022); k &= far.sum(2) > .004; cl[k] = far[k]; nm[k] = go('NORMAL', 2, .022, normal_space='TANGENT')[k]; ao[k] = np.maximum(ao[k], .75)
    hole = cl.sum(2) < .004   # what no ray found takes the colour next to it
    for _ in range(40):
        if not hole.any(): break
        k = (~hole).astype(np.float32); a = np.zeros_like(cl); e = np.zeros_like(nm); b = np.zeros(k.shape, np.float32); o = np.zeros(k.shape, np.float32)
        for sh_ in ((1, 0), (-1, 0), (0, 1), (0, -1)): kk = np.roll(k, sh_, (0, 1)); a += np.roll(cl, sh_, (0, 1)) * kk[..., None]; e += np.roll(nm, sh_, (0, 1)) * kk[..., None]; o += np.roll(ao[..., 0], sh_, (0, 1)) * kk; b += kk
        m = hole & (b > 0); cl[m] = a[m] / b[m][:, None]; nm[m] = e[m] / b[m][:, None]; ao[m, 0] = np.maximum(o[m] / b[m], .6); hole[m] = False
    if HE and name.endswith('_h'): lum = cl.sum(2); mid = np.median(cl[(lum > .12)], 0); bad = lum < .5 * mid.sum(); vv, uu = np.mgrid[0:cl.shape[0], 0:cl.shape[1]] / cl.shape[0]; cl[bad] = (mid * .66 * (1 + .28 * noise(uu * 90, vv * 90, seed=3))[..., None])[bad]; ao[bad] = np.maximum(ao[bad], .7); nm[bad] = (.5, .5, 1)   # where locks touch, the rays miss
    if name.endswith('_h') and not HE: mid = np.median(cl.reshape(-1, 3), 0); k = np.clip((mid.sum() * .75 - cl.sum(2)) / (mid.sum() * .75), 0, 1)[..., None]; cl = cl * (1 - k) + mid * .8 * k; ao = np.maximum(ao, .5)
    if name.endswith('_h'): steep = smooth(.90, .72, nm[..., 2])[..., None]; nm = nm * (1 - steep) + np.array([.5, .5, 1]) * steep   # and what they hit sideways lies
    save(name + '_n.webp', nm, q[0]); save(name + '_c.webp', np.clip(cl * ((.78 + .22 * ao) * 1.5 if HE and name.endswith('_h') else (.68 + .32 * ao) * 1.55 if name.endswith('_h') else (.4 + .6 * ao)), 0, 1) ** (1 / 2.2), q[1]); return low
# He is cut from her pattern and let out: deep chest, wide shoulders, thick short limbs, short neck. The head keeps its own shape.
def fit(p):
    return ripen(slim(p))
def ripen(p):   # nobody grows evenly: the head hardly does, the shoulders do, the legs most of all. The game sets the height.
    if not Y: return p
    p = np.array(p, float); a = OLD; x, y, z = p.T.copy(); nk = np.array([0, 1.17, .02]); h = smooth(1.13, 1.20, y)[:, None]; b = p.copy(); w = 1 + a * (.075 if HE else .02) * smooth(.80, 1.0, y) * (1 - smooth(1.12, 1.16, y)); b[:, 0] *= w; b[:, 2] *= 1 + (w - 1) * .6; b[:, 1] = y * (1 + .02 * a) + .015 * a * smooth(.0, .69, y); hd = nk + (p - nk) * (1 - .055 * a) + [0, .02 * 1.17 * a + .015 * a, 0]; return (b * (1 - h) + hd * h).astype(np.float32)
def slim(p):
    if not HE: return p
    p = np.array(p, float); x, y, z = p.T.copy(); k = smooth(1.185, 1.09, y) * (1 - smooth(.045, .07, z) * smooth(1.12, 1.15, y)); w = np.interp(y, [0, .3, .7, .95], [1.10, 1.13, 1.10, 1.14]); d = np.interp(y, [0, .15, .7, .95], [1.06, 1.12, 1.10, 1.18])
    p[:, 0] = x * (1 + (w - 1) * k); p[:, 2] = z * (1 + (d - 1) * k); p[:, 1] = np.interp(y, [0, .69, .80, 1.08, 1.17, 3], [0, .665, .788, 1.08, 1.152, 2.982]); return p.astype(np.float32)
if HE or OLD:
    for o in [q for d in parts.values() for q in (d['lo'], d['hi'])] + [skinHi, skinLo]: o.data.vertices.foreach_set('co', y_up(fit(game(o))).astype(np.float32).ravel()); o.data.update()
    KC['p'] = fit(KC['p'])
def tuck():   # skin that would show through the fur goes under it, with room for a shoulder to move
    from mathutils.bvhtree import BVHTree
    m = game(parts['mantle']['lo']); me = parts['mantle']['lo'].data; me.calc_loop_triangles(); t = np.array([list(q.vertices) for q in me.loop_triangles]); fn = np.cross(m[t[:, 1]] - m[t[:, 0]], m[t[:, 2]] - m[t[:, 0]]); T = BVHTree.FromPolygons(m.tolist(), t.tolist())
    for o in (skinLo, skinHi):
        p = game(o).astype(float); k = 0
        for i in np.nonzero((p[:, 1] > .98) & (p[:, 1] < ((1.115 + .085 * (p[:, 2] < .0)) if HE else 1.17)) & (np.abs(p[:, 0]) < .17))[0]:
            near, n, j, d = T.find_nearest(p[i].tolist())
            if d > .05: continue
            g = p[i] - np.array(near); n = np.array(n); s_ = g @ n
            if d > .004 and abs(s_) < .85 * d: continue   # beyond the edge of the fur: bare on purpose
            if s_ > -.011: p[i] -= n * (s_ + .011); k += 1
        print('tucked', k, len(p)); o.data.vertices.foreach_set('co', y_up(p.astype(np.float32)).astype(np.float32).ravel()); o.data.update()
tuck()
s.world = bpy.data.worlds.new('w'); Z = 512 if FAST else 1024; out = {}; arr = {}
def put(pre, low, w, extra=None):
    vi, n, uv, idx = corners(low); p = game(low)[vi]; o = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, o, 1); ww = ww / ww.sum(1, keepdims=True); d = dict(p=p, n=n, uv=uv, bi=o[vi], bw=ww[vi], idx=idx)
    if extra: d.update({k: v[vi] for k, v in extra(game(low), low).items()})
    arr.update(skinmesh(d, pre)); print(pre, len(vi), len(idx)); return vi
sk = bakeset(TAG + '_s', [skinLo], [skinHi], (Z, Z), 75, dist=.03); vi = put('s_', sk, Wk)
for k in FACES: arr['m_' + k] = np.round(morph[k][vi] * 160000).clip(-32767, 32767).astype(np.int16)
grp = lambda ks: ([parts[k]['lo'] for k in ks], [parts[k]['hi'] for k in ks], np.concatenate([parts[k]['w'] for k in ks]))
l, h, w = grp(CLOTH + FUR); nf = sum(parts[k]['n'] for k in CLOTH); lo = bakeset(TAG + '_c', l, h, (Z, Z), 62, q=(68, 80), sets=[0 if k == 'tunic' else 1 if k in FUR else 2 for k in CLOTH + FUR])
def fur(p, low):
    L = np.zeros(len(p)); a = np.arange(len(p)) >= nf; y = p[:, 1]; n = np.empty(len(p) * 3, np.float32); low.data.vertex_normals.foreach_get('vector', n); n = n.reshape(-1, 3); n = np.stack([n[:, 0], n[:, 2], -n[:, 1]], 1); L[a] = np.where(y[a] < .5, .02, .024 + .012 * smooth(1.05, 1.0, y[a]) - .008 * smooth(1.1, 1.14, y[a])) * ([1.45, 1.4, 1.5, 1.7][Y] if HE else [1.0, 1.0, 1.1, 1.2][Y]) * (1 - .45 * smooth(1.15, 1.22, y[a]) * smooth(-.02, .06, p[a, 2])); f = np.stack([p[:, 0] * 1.5, -1 + 0 * y, p[:, 2] * 1.5], 1); up = smooth(1.105, 1.135, y)[:, None]; f = f * (1 - up) + np.stack([p[:, 0] * 6, .5 + 0 * y, p[:, 2] * 6], 1) * up; return dict(fur=L, fl=unit(f - n * (f * n).sum(1, keepdims=True)))
put('c_', lo, w, fur); l, h, w = grp(HAIR); lo = bakeset(TAG + '_h', l, h, (512,) * 2, 62, q=(70, 82)); put('h_', lo, w)
w = np.where(KC['braid'][:, None], braidw(KC['p'].astype(np.float32)), HEAD(KC['p'])); o = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, o, 1); arr.update(skinmesh(dict(p=KC['p'], n=KC['n'], uv=KC['uv'], bi=o, bw=ww / ww.sum(1, keepdims=True), idx=KC['idx']), 'k_')); arr['k_sh'] = np.round(KC['c'].clip(0, 2) * 127).astype(np.uint8)
def thinned(share, seg):   # fewer ribbons, each in fewer pieces: the lighter copies
    R2 = np.random.default_rng(5); out = []
    for o, m, pri in RIBS:
        if R2.random() > min(1, share * pri): continue
        r = np.unique(np.round(np.linspace(0, m - 1, min(m, seg + 1))).astype(int)) + o; a, b = r[:-1], r[1:]; out.append(np.concatenate([np.stack([a, a + m, b], 1), np.stack([b, a + m, b + m], 1)]))
    out = np.concatenate(out); print('ribbons', len(out)); return out.astype(np.uint16).ravel()
arr['k_i1'] = thinned(.55, 5); arr['k_i2'] = thinned(.17 if HE or Y == 3 else .29, 3)
# lashes follow the lid
t = mu.kdtree.KDTree(len(A1)); [t.insert(a, i) for i, a in enumerate(A1[:, :3])]; t.balance(); ni = np.array([t.find(q)[1] for q in LASH]); LN = LASH + A1[ni, 3:6] * .15; wl = np.eye(len(NAMES))[np.full(len(LASH), IX['head'])]; arr.update(skinmesh(dict(p=fit(LN), n=np.tile([0, .3, 1.], (len(LN), 1)), uv=LASH_UV, bi=np.tile([IX['head'], 0, 0, 0], (len(LN), 1)), bw=np.tile([1., 0, 0, 0], (len(LN), 1)), idx=LASH_F), 'l_'))
for k in FACES: arr['lm_' + k] = np.round(morph[k][ni] * 160000).astype(np.int16)
EB = fit(np.array([[EX, EY, EZ]]))[0]; np.savez(f'{T_}/{TAG}.npz', h=float(fit(np.array([[0, lo_p[:, 1].max(), 0]]))[0, 1]), knuck=np.array([HR[q] @ JB['knuckle' + q] / np.linalg.norm(JB['knuckle' + q]) for q in 'LR']), J=fit(np.array([J[k] for k in NAMES])), names=np.array(NAMES), par=np.array([IX[PAR[k]] if PAR[k] else -1 for k in NAMES]), eye=np.array([*EB, ER * GROW]), hair=np.array(HUE), iris=np.array([TINT['iris'], TINT['iris2']]), lash=TINT['lash'], **{'a_' + k: v for k, v in arr.items()})
