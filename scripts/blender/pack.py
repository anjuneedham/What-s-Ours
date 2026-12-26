"""One gzipped file per creature: a JSON head and flat arrays. Read by src/look/rig.ts."""
import json, gzip, os, numpy as np
def quat(R):
    """Rotation matrices (...,3,3) to quaternions x,y,z,w."""
    m = R; t = np.stack([1 + m[..., 0, 0] - m[..., 1, 1] - m[..., 2, 2], 1 - m[..., 0, 0] + m[..., 1, 1] - m[..., 2, 2], 1 - m[..., 0, 0] - m[..., 1, 1] + m[..., 2, 2], 1 + m[..., 0, 0] + m[..., 1, 1] + m[..., 2, 2]], -1); k = t.argmax(-1); s = np.sqrt(np.take_along_axis(t, k[..., None], -1)[..., 0]) * 2
    a = m[..., 2, 1] - m[..., 1, 2]; b = m[..., 0, 2] - m[..., 2, 0]; c = m[..., 1, 0] - m[..., 0, 1]; d = m[..., 0, 1] + m[..., 1, 0]; e = m[..., 0, 2] + m[..., 2, 0]; f = m[..., 1, 2] + m[..., 2, 1]; q = np.stack([np.choose(k, [s * s / 4, d, e, a]), np.choose(k, [d, s * s / 4, f, b]), np.choose(k, [e, f, s * s / 4, c]), np.choose(k, [a, b, c, s * s / 4])], -1) / s[..., None]; return q / np.linalg.norm(q, axis=-1, keepdims=True)
def write(path, head, arrays):
    buf = bytearray(); refs = {}
    for k, a in arrays.items():
        while len(buf) % 4: buf.append(0)
        refs[k] = [len(buf), a.size, a.dtype.str[1:]]; buf += a.tobytes()
    h = json.dumps({**head, 'a': refs}, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); z = gzip.compress(np.uint32(len(h)).tobytes() + h + bytes(buf), 9, mtime=0); open(path, 'wb').write(z); print(os.path.basename(path), len(z) // 1024, 'KB')
S = 16000
def skinmesh(d, pre=''):
    p = d['p']; assert np.abs(p).max() * S < 32767, np.abs(p).max(); w = np.round(d['bw'] * 255).astype(int); w[:, 0] += 255 - w.sum(1); i8 = lambda a: np.round(np.clip(a, -1, 1) * 127).astype(np.int8)
    o = {pre + 'p': np.round(p * S).astype(np.int16), pre + 'n': i8(d['n']), pre + 'uv': np.round(np.clip(d['uv'], 0, 1) * 65535).astype(np.uint16), pre + 'bi': d['bi'].astype(np.uint8), pre + 'bw': w.astype(np.uint8), pre + 'i': d['idx'].astype(np.uint16)}
    if 'fur' in d: o[pre + 'fur'] = np.round(np.clip(d['fur'] / .12, 0, 1) * 255).astype(np.uint8); o[pre + 'fl'] = i8(d['fl'])
    return o
