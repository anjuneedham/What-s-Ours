"""Movement: small rotations by name, and limbs solved so that a foot on the ground stays where it was put. Shared by every creature and person."""
import math, numpy as np
from pack import *
def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def E(x=0, y=0, z=0): return ry(y) @ rx(x) @ rz(z)
def turn(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + k + k @ k / (1 + c)
class Mover:
    """chains: (upper, lower, end, toe or None, bend) without the L/R; with a toe the end bone slopes by the given tilt, without one the target is the end joint itself."""
    def __init__(s, J, N, PAR, chains): s.J, s.N, s.PAR, s.chains = J, N, PAR, chains; s.IX = {n: i for i, n in enumerate(N)}; s.skip = {c + q for ch in chains for c in ch[:4] if c for q in "LR"}
    def rest(s, n): i = s.IX[n]; return s.J[i] - (s.J[s.PAR[i]] if s.PAR[i] >= 0 else 0)
    def solve(self, pose, feet):
        """pose: local turns by bone plus 'lift' (moves the hips). feet: by end-of-chain name: target, tilt, pitch."""
        N, IX, PAR, rest = self.N, self.IX, self.PAR, self.rest; R = [None] * len(N); W = [None] * len(N); X = [None] * len(N)
        def put(n, world=None):
            i = IX[n]; p = PAR[i]; R0 = W[p] if p >= 0 else np.eye(3); X[i] = (X[p] + R0 @ rest(n)) if p >= 0 else np.zeros(3)
            if n == 'hips': X[i] = X[i] + pose.get('lift', np.zeros(3))
            if world is None: R[i] = pose.get(n, np.eye(3)); W[i] = R0 @ R[i]
            else: W[i] = world; R[i] = R0.T @ world
        for n in N:
            if n not in self.skip: put(n)
        for s in 'LR':
            for a, b, c, t, bend in self.chains:
                goal, tilt, pitch = feet[(t or c) + s]; p = PAR[IX[a + s]]; o = X[p] + W[p] @ rest(a + s); k = goal - rx(tilt) @ rest(t + s) if t else goal; l1, l2 = np.linalg.norm(rest(b + s)), np.linalg.norm(rest(c + s)); v = k - o; L = np.linalg.norm(v); far = (l1 + l2) * .9985
                if L > far: v = v * far / L; k = o + v; L = far
                u = v / L; ca = np.clip((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1); side = np.cross(np.array([1., 0, 0]), u); side /= np.linalg.norm(side); e = o + u * l1 * ca - side * l1 * math.sqrt(1 - ca * ca) * bend; put(a + s, turn(rest(b + s), e - o)); put(b + s, turn(rest(c + s), k - e))
                if t: put(c + s, turn(rest(t + s), goal - k)); put(t + s, rx(pitch))
                else: put(c + s, rx(pitch))
        return R, X
def record(mover, clips, arr, only=None):
    """clips: name -> (function of 0..1 giving pose and feet, seconds, frames a second, ground speed). Adds tracks to arr, returns the header."""
    out = {}
    for k, (fn, dur, fps, sp) in clips.items():
        n = round(dur * fps) + 1; q = []; h = []
        for i in range(n): R, X = mover.solve(*fn(i / (n - 1) if i < n - 1 else 0.)); q.append(quat(np.array(R))); h.append(X[mover.IX['hips']])
        q = np.array(q)
        for i in range(1, n): q[i] *= np.where((q[i] * q[i - 1]).sum(-1, keepdims=True) < 0, -1, 1)
        arr['q_' + k] = np.round(q * 32767).astype(np.int16); arr['h_' + k] = np.round(np.array(h) * S).astype(np.int16); out[k] = {'n': n, 'fps': fps, 'speed': round(sp, 3), 'dur': dur}
    return out
def cyc(t, n=1, ph=0): return math.sin(2 * math.pi * (n * t + ph))
def bump(t, a, w): x = (t - a) / w; return math.exp(-x * x)
def sm(x): x = max(0., min(1., x)); return x * x * (3 - 2 * x)
