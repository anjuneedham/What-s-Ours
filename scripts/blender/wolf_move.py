"""Four ways a wolf moves, solved so that a paw on the ground stays where it was put. Needs wolf.npz from wolf.py."""
import os, math, numpy as np
from pack import *
T_ = os.environ.get('TMP_OUT', '/tmp'); d = dict(np.load(f'{T_}/wolf.npz')); J = d['J']; N = [str(n) for n in d['names']]; PAR = d['par']; IX = {n: i for i, n in enumerate(N)}; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/look/data')
def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def E(x=0, y=0, z=0): return ry(y) @ rx(x) @ rz(z)
def turn(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + k + k @ k / (1 + c)
rest = lambda n: J[IX[n]] - (J[PAR[IX[n]]] if PAR[IX[n]] >= 0 else 0)
def solve(pose, feet):
    """pose: local turns by bone plus 'lift' (moves the hips). feet: toe-joint target, slope of the bone above it, and paw pitch."""
    R = [None] * len(N); W = [None] * len(N); X = [None] * len(N)
    def put(n, world=None):
        i = IX[n]; p = PAR[i]; R0 = W[p] if p >= 0 else np.eye(3); X[i] = (X[p] + R0 @ rest(n)) if p >= 0 else np.zeros(3)
        if n == 'hips': X[i] = X[i] + pose.get('lift', np.zeros(3))
        if world is None: R[i] = pose.get(n, np.eye(3)); W[i] = R0 @ R[i]
        else: W[i] = world; R[i] = R0.T @ world
    for n in N:
        if any(n.startswith(k) for k in ('arm', 'fore', 'wrist', 'toe', 'thigh', 'shin', 'hock')): continue
        put(n)
    for s in 'LR':
        for a, b, c, t, bend in (('arm', 'fore', 'wrist', 'toeF', -1), ('thigh', 'shin', 'hock', 'toeH', 1)):
            goal, tilt, pitch = feet[t + s]; i = IX[a + s]; p = PAR[i]; o = X[p] + W[p] @ rest(a + s); up = rx(tilt) @ rest(t + s); k = goal - up; l1, l2 = np.linalg.norm(rest(b + s)), np.linalg.norm(rest(c + s)); v = k - o; L = np.linalg.norm(v); far = (l1 + l2) * .995
            if L > far: v = v * far / L; k = o + v; L = far
            u = v / L; ca = np.clip((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1); side = np.cross(np.array([1., 0, 0]), u); side /= np.linalg.norm(side); e = o + u * l1 * ca + side * l1 * math.sqrt(1 - ca * ca) * bend * -1
            put(a + s, turn(rest(b + s), e - o)); put(b + s, turn(rest(c + s), k - e)); put(c + s, turn(rest(t + s), goal - k)); put(t + s, rx(pitch))
    return R, X
def cyc(t, n=1, ph=0): return math.sin(2 * math.pi * (n * t + ph))
def bump(t, a, w): x = (t - a) / w; return math.exp(-x * x)
sm = lambda x: max(0., min(1., x)) ** 2 * (3 - 2 * max(0., min(1., x)))
base = {k + s: J[IX[k + s]].copy() for k in ('toeF', 'toeH') for s in 'LR'}
def gait(t, stride, lift, duty=.64):
    f = {}
    for k, ph in (('toeHL', 0), ('toeFL', .22), ('toeHR', .5), ('toeFR', .72)):
        q = (t + ph) % 1; g = base[k].copy(); g[0] *= .72
        if q < duty: u = q / duty; g[2] += stride * (.5 - u); roll = sm((u - .72) / .28); g[1] += .022 * roll; f[k] = (g, .42 * (u - .42) + .2 * roll, .62 * roll)
        else:
            u = (q - duty) / (1 - duty); e = u * u * (3 - 2 * u); up = math.sin(math.pi * u ** .85); g[2] += stride * (e - .5); g[1] += lift * up + .022 * (1 - u) ** 2; fold = math.sin(math.pi * min(1, u * 1.15)) if u < .87 else 0; f[k] = (g, (.95 if 'F' in k else .55) * fold + .25 * (1 - u) - .18 * u, .55 * fold * (1 if u < .7 else .3) + .5 * (1 - u) ** 2 - .15 * u)
    return f
def ears(L, R=None): L, R = L, R or L; return {'earL': E(L[0], L[1], -L[2]), 'earR': E(R[0], -R[1], R[2])}
def lids(a): return {'lidL': rx(a), 'lidR': rx(a)}
def head(pitch, yaw=0, roll=0, drop=0): return {'neck': E(drop * .55, yaw * .22), 'neck2': E(drop * .45, yaw * .3), 'head': E(pitch - drop * .55, yaw * .5, roll)}
def idle(t):
    br = cyc(t, 2); sway = cyc(t); look = .55 * (sm((t - .12) / .1) - sm((t - .42) / .12)) - .3 * (sm((t - .6) / .1) - sm((t - .86) / .1)); f = {k: (v.copy(), 0, 0) for k, v in base.items()}; f['toeHR'] = (base['toeHR'] + [0, 0, .055], 0, 0); f['toeFL'] = (base['toeFL'] + [0, 0, .03], 0, 0)
    p = {'lift': np.array([.006 * sway, -.012 + .002 * br, -.006]), 'chest': E(.006 * br, .02 * look), 'spine': E(.01), 'tail1': E(.1, .04 * cyc(t, 2)), 'tail2': E(.02, .06 * cyc(t, 2, -.1)), 'tail3': E(-.06, .08 * cyc(t, 2, -.2)), 'tail4': E(-.12, .08 * cyc(t, 2, -.3)), 'jaw': rx(.0)}; p.update(head(-.02 + .02 * cyc(t, 1, .2), look, -.05 * look, .10)); fl = bump(t, .3, .012) + bump(t, .74, .012); p.update(ears((.02 - .3 * fl, .25 + .5 * look, .1), (.02, .25 - .5 * look, .1))); p.update(lids(.95 * (bump(t, .2, .012) + bump(t, .56, .012) + bump(t, .9, .012)))); return p, f
def walk(t):
    f = gait(t, .56, .06); p = {'lift': np.array([.012 * cyc(t, 1, .1), -.022 + .008 * cyc(t, 2, .15), 0]), 'hips': E(.012 * cyc(t, 2), .05 * cyc(t, 1, .25), .035 * cyc(t, 1, .02)), 'spine': E(0, -.045 * cyc(t, 1, .25), -.02 * cyc(t, 1)), 'chest': E(-.01 * cyc(t, 2), -.035 * cyc(t, 1, .25), -.02 * cyc(t, 1, .1)), 'tail1': E(.16, .05 * cyc(t, 1)), 'tail2': E(.05, .1 * cyc(t, 1, -.12)), 'tail3': E(-.05, .13 * cyc(t, 1, -.24)), 'tail4': E(-.15, .14 * cyc(t, 1, -.36)), 'jaw': rx(.05), 'scapL': rx(.16 * cyc(t, 1, .47)), 'scapR': rx(.16 * cyc(t, 1, -.03))}
    p.update(head(.0 + .02 * cyc(t, 2, .3), 0, 0, .32 + .035 * cyc(t, 2, .1))); p.update(ears((.0, .3, .12))); p.update(lids(.05)); return p, f
def wary(t):
    # Weight on the back legs, one paw off the ground, ready to go; the head low and the eyes up. Twice she leans in to smell, and thinks better of it.
    lean = sm((t - .14) / .14) * (1 - sm((t - .42) / .05)) + .6 * sm((t - .62) / .1) * (1 - sm((t - .84) / .05)); shy = bump(t, .47, .035) + .6 * bump(t, .885, .03); sn = cyc(t, 22) * lean; f = {k: (v + [0, 0, .05 if 'H' in k else .035], 0, 0) for k, v in base.items()}; f['toeHR'] = (base['toeHR'] + [0, 0, -.03], 0, 0); up = 1 - sm((lean - .55) / .4); f['toeFR'] = (base['toeFR'] + [0, .035 + .07 * up, .03 + .06 * lean], .75 * up + .1, .75 * up + .25)
    p = {'lift': np.array([.004, -.085 + .012 * lean, -.045 + .055 * lean - .03 * shy]), 'hips': E(.07 - .04 * lean), 'spine': E(-.09), 'chest': E(.13 + .05 * lean - .06 * shy), 'tail1': E(-.5 - .1 * shy), 'tail2': E(-.42, .04 * cyc(t)), 'tail3': E(-.5, .05 * cyc(t, 1, -.1)), 'tail4': E(-.35), 'scapL': rx(-.1), 'scapR': rx(.08), 'jaw': rx(.0)}
    p.update(head(-.20 + .1 * lean + .012 * sn - .08 * shy, .16 * (1 - lean) - .22 * shy, .04, .78 - .1 * lean - .16 * shy)); a = 1 - .55 * lean + .4 * shy; p.update(ears((-1.0 * a, .5 + .55 * a, .55 * a), (-.95 * a, .4 + .6 * a, .5 * a))); p.update(lids(-.22 + 1.1 * bump(t, .3, .013))); return p, f
def approach(t):
    # Slow, loose and a little sideways: soft ears, soft eyes, the tail going at half height.
    f = gait(t, .34, .042, .72); w = cyc(t, 3); p = {'lift': np.array([.01 * cyc(t, 1, .1), -.03 + .005 * cyc(t, 2, .15), 0]), 'hips': E(.01, .05 * w + .04 * cyc(t, 1, .25), .03 * cyc(t, 1)), 'spine': E(0, -.05 * w), 'chest': E(.03, -.03 * w), 'tail1': E(.42, .3 * w), 'tail2': E(.14, .3 * cyc(t, 3, -.06)), 'tail3': E(.04, .3 * cyc(t, 3, -.12)), 'tail4': E(-.1, .25 * cyc(t, 3, -.18)), 'scapL': rx(.12 * cyc(t, 1, .47)), 'scapR': rx(.12 * cyc(t, 1, -.03)), 'jaw': rx(.13 + .02 * cyc(t, 4))}
    p.update(head(-.06 + .02 * cyc(t, 2), .06 * cyc(t), .13 + .05 * cyc(t), .36)); p.update(ears((-.32, .75, .42), (-.28, .7, .36))); p.update(lids(.2 + .85 * bump(t, .5, .02))); return p, f
CL = {'idle': (idle, 6., 15, 0), 'walk': (walk, .92, 24, .56 / .64 / .92), 'wary': (wary, 5.2, 15, 0), 'approach': (approach, 1.7, 20, .34 / .72 / 1.7)}
arr = skinmesh(d); clips = {}
for k, (fn, dur, fps, sp) in CL.items():
    n = round(dur * fps) + 1; q = []; h = []
    for i in range(n): R, X = solve(*fn(i / (n - 1) % 1. if i < n - 1 else 0.)); q.append(quat(np.array(R))); h.append(X[IX['hips']])
    q = np.array(q)
    for i in range(1, n): q[i] *= np.where((q[i] * q[i - 1]).sum(-1, keepdims=True) < 0, -1, 1)
    arr['q_' + k] = np.round(q * 32767).astype(np.int16); arr['h_' + k] = np.round(np.array(h) * S).astype(np.int16); clips[k] = {'n': n, 'fps': fps, 'speed': round(sp, 3), 'dur': dur}
write(f'{OUT}/wolf.bin', {'s': S, 'bones': N, 'par': PAR.tolist(), 'joints': np.round(J, 5).tolist(), 'clips': clips}, arr)
