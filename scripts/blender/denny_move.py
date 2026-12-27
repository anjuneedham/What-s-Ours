"""Denny standing easy, and Denny offering her hand. Needs denny.npz from denny.py."""
import os
from move import *
T_ = os.environ.get('TMP_OUT', '/tmp'); WHO = os.environ.get('WHO', 'denny'); AGE = int(os.environ.get('AGE', '14')); WHO += str(AGE) if AGE > 14 else ''; d = dict(np.load(f'{T_}/{WHO}.npz')); J = d['J']; N = [str(n) for n in d['names']]; PAR = d['par']; IX = {n: i for i, n in enumerate(N)}; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/look/data')
mover = Mover(J, N, PAR, (('leg', 'shin', 'foot', None, 1),)); F0 = {k + s: J[IX[k + s]].copy() for k in ('foot',) for s in 'LR'}
def hands(c, spread=0):
    p = {}
    for s, q in (('L', -1), ('R', 1)): p.update({'fin' + s: rz(q * (.22 + .3 * c)), 'tip' + s: rz(q * (.3 + .5 * c)), 'thumb' + s: E(.12, q * .25, q * .12)})
    return p
HANG = .50   # how far the arms swing in from the way they were modelled
def idle(t):
    br = cyc(t, 2); w = cyc(t, 1, .05); look = sm((t - .55) / .08) - sm((t - .8) / .08); p = {'lift': np.array([.011 * w, -.006 - .0015 * br, 0]), 'hips': E(.0, .02 * w, .022 * w), 'spine': E(.012 - .012 * br, -.015 * w, -.02 * w), 'chest': E(-.045 - .012 * br, .03 * look, -.012 * w), 'neck': E(-.05, .10 * look, .01), 'head': E(.05 + .03 * cyc(t, 1, .3), .22 * look, .035 * cyc(t, 1, .6)), 'clavL': rz(.012 * br), 'clavR': rz(-.012 * br), 'armL': E(.02 + .02 * cyc(t, 1, .2), 0, -.02 + .01 * w - HANG), 'armR': E(-.02 + .02 * cyc(t, 1, .7), 0, .02 + .01 * w + HANG), 'foreL': rx(-.06 - .03 * cyc(t, 1, .4)), 'foreR': rx(-.10 - .03 * cyc(t, 1, .9))}
    p.update(hands(.3 + .15 * cyc(t, 1, .5))); return p, {k: (v, 0, 0) for k, v in F0.items()}
def offer(t):
    # Down to the wolf's height, one hand held out low and still.
    br = cyc(t, 2); w = cyc(t); p = {'lift': np.array([.006 * w, -.062 - .002 * br, -.075]), 'hips': E(.22, -.1, 0), 'spine': E(.09 - .01 * br), 'chest': E(.12 - .012 * br, -.10), 'neck': E(-.14, .05), 'head': E(-.14 + .015 * w, .04, .07 + .02 * w), 'clavR': E(0, .12), 'armR': E(-1.0 + .02 * w, 0, .02 + HANG), 'foreR': E(-.28 + .02 * br), 'handR': E(-.12, 0, 0) @ ry(.5), 'armL': E(-.55, 0, -.02 - HANG), 'foreL': rx(-.35), 'handL': E(0)}
    p.update(hands(.25)); p['finR'] = rz(.10); p['tipR'] = rz(.14); f = {k: (v, 0, 0) for k, v in F0.items()}; return p, f
arr = {k[2:]: v for k, v in d.items() if k.startswith('a_')}; clips = record(mover, {'idle': (idle, 9., 12, 0), 'offer': (offer, 6., 12, 0)} if AGE == 14 else {}, arr)   # the clips are for the look test only
write(f'{OUT}/{WHO}.bin', {'s': S, 'bones': N, 'par': PAR.tolist(), 'joints': np.round(J, 5).tolist(), 'clips': clips, 'eye': np.round(d['eye'], 5).tolist(), 'hair': d['hair'].tolist(), 'iris': [str(k) for k in d['iris']], 'lash': str(d['lash']), 'h': round(float(d['h']), 4), 'knuck': np.round(d['knuck'], 4).tolist(), 'faces': [k[2:] for k in arr if k.startswith('m_')]}, arr)
