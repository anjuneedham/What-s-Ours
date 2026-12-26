"""Bodies as soft shapes: round-ended cones belonging to bones, melted together. Shared by every creature and person."""
from kit import *
bpy.utils.expose_bundled_modules(); import openvdb as vdb
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)
class Flesh:
    def __init__(s, names): s.names = names; s.ix = {n: i for i, n in enumerate(names)}; s.L = []
    def add(s, b, a, c, ra, rb=None, k=.03, sx=1., cut=False): s.L.append((s.ix[b], np.array(a, np.float32), np.array(c, np.float32), ra, ra if rb is None else rb, k, sx, cut)); return s
    def both(s, b, a, c, *r, **k):
        for n, q in (('L', 1), ('R', -1)): s.add(b.replace('*', n), (q * a[0], *a[1:]), (q * c[0], *c[1:]), *r, **k)
    @staticmethod
    def dist(l, p):
        _, a, c, ra, rb, k, sx, _ = l; sc = np.array([1 / sx, 1, 1], np.float32); q = (p - a) * sc; ab = (c - a) * sc; t = np.clip(q @ ab / max(ab @ ab, 1e-9), 0, 1); d = q - t[:, None] * ab; return np.sqrt((d * d).sum(1)) - (ra + (rb - ra) * t)
    def field(s, p, W=None, skip=(), grow=0.):
        d = np.full(len(p), 9., np.float32); w = None if W is None else np.full((len(p), len(s.names)), 9., np.float32)
        for l in s.L:
            if l[0] in skip: continue
            e = s.dist(l, p); k = l[5]
            if l[7]: g = np.clip(k - np.abs(d + e), 0, None) / k; d = np.maximum(d, -e) + g * g * k * .25
            else:
                g = np.clip(k - np.abs(d - e), 0, None) / k; d = np.minimum(d, e) - g * g * k * .25
                if w is not None: w[:, l[0]] = np.minimum(w[:, l[0]], e)
        return (d - grow, w) if W is not None else d - grow
    def grad(s, p, e=.0012, **k): I = np.eye(3, dtype=np.float32) * e; return np.stack([s.field(p + I[i], **k) - s.field(p - I[i], **k) for i in range(3)], 1) / (2 * e)
    def shell(s, step, lo, hi, **k):
        """Quads on the surface, facing out, settled exactly on it."""
        lo = np.array(lo, float); n = np.ceil((np.array(hi) - lo) / step).astype(int) + 1; out = np.empty(n, np.float32); y, z = np.meshgrid(np.arange(n[1]), np.arange(n[2]), indexing='ij')
        for i in range(n[0]): out[i] = s.field((lo + step * np.stack([np.full(y.size, i), y.ravel(), z.ravel()], 1)).astype(np.float32), **k).reshape(n[1], n[2])
        g = vdb.FloatGrid(9.); g.copyFromArray(np.clip(out, -4 * step, 4 * step)); v, q = g.convertToQuads(0.); v = (v * step + lo).astype(np.float32); q = q.astype(np.int64)
        for _ in range(2): d = s.field(v, **k); v = v - unit(s.grad(v, **k)) * d[:, None] * .95
        n = unit(s.grad(v, **k)); fn = np.cross(v[q[:, 1]] - v[q[:, 0]], v[q[:, 2]] - v[q[:, 0]]); return v, (q[:, ::-1] if (fn * n[q[:, 0]]).sum() < 0 else q)
    def weights(s, p, soft, only=None):
        _, w = s.field(p, W=1)
        if only is not None: w[:, [i for i, n in enumerate(s.names) if n not in only]] = 9
        w = np.exp(-np.clip(w - w.min(1, keepdims=True), 0, 1) / np.broadcast_to(soft, len(p))[:, None]); w[w < .03] = 0; o = np.argsort(-w, 1)[:, 4:]; np.put_along_axis(w, o, 0, 1); return w / w.sum(1, keepdims=True)
def split(v, q):
    """Every quad into four, attributes carried."""
    e = np.sort(np.stack([q, np.roll(q, -1, 1)], -1).reshape(-1, 2), 1); u, inv = np.unique(e, axis=0, return_inverse=True); nv = len(v); E = inv.reshape(-1, 4) + nv; F = np.arange(len(q)) + nv + len(u); return np.concatenate([v, v[u].mean(1), v[q].mean(1)]), np.concatenate([np.stack([q[:, i], E[:, i], F, E[:, i - 1]], 1) for i in range(4)])
def corners(low):
    """A Blender mesh as flat game arrays: vertex index per corner-vertex, normals, uv, triangles (game axes)."""
    m = low.data; m.calc_loop_triangles(); T = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('loops', T); L = len(m.loops); li = np.empty(L, np.int32); m.loops.foreach_get('vertex_index', li); n = np.empty(L * 3, np.float32); m.corner_normals.foreach_get('vector', n); n = n.reshape(-1, 3); uv = np.empty(L * 2, np.float32); m.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    key = np.round(np.concatenate([li[:, None], uv * 8192], 1)).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); return li[first], np.stack([n[first, 0], n[first, 2], -n[first, 1]], 1), uv[first], inv.ravel()[T].reshape(-1, 3)
def unwrap(low, angle=62, margin=.004): only(low); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(angle), island_margin=margin, area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT')
def game(o): v = co(o); return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1).astype(np.float32)
def cutout(v, f, keep, ease=10):
    """Keep some faces, drop loose points, and ease the cut edge into a clean line."""
    f = f[keep]; u = np.unique(f); re = np.full(len(v), -1); re[u] = np.arange(len(u)); v = v[u].astype(float); f = re[f]; e = np.sort(np.stack([f, np.roll(f, -1, 1)], -1).reshape(-1, 2), 1); k, n = np.unique(e, axis=0, return_counts=True); k = k[n == 1]
    for _ in range(ease): a = np.zeros_like(v); c = np.zeros(len(v)); np.add.at(a, k[:, 0], v[k[:, 1]]); np.add.at(a, k[:, 1], v[k[:, 0]]); np.add.at(c, k.ravel(), 1); m = c == 2; v[m] = .5 * v[m] + .5 * a[m] / 2
    return v, f
