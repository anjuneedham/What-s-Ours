"""Lighter copies of the rock wall for the game's land: the same surface and pictures, fewer triangles. Run after cliff.py."""
import gzip, json
from kit import *
from pack import write
from flesh import corners, game
raw = gzip.decompress(open(os.path.join(OUT, 'cliff.bin'), 'rb').read()); n = int(np.frombuffer(raw, '<u4', 1)[0]); head = json.loads(raw[4:4 + n]); at = 4 + n
get = lambda k: np.frombuffer(raw, np.dtype(head['a'][k][2]), head['a'][k][1], at + head['a'][k][0])
p = get('p').reshape(-1, 3) / head['s']; uv = get('uv').reshape(-1, 2) / 65535; f = get('i').reshape(-1, 3)
for tag, tris in (('a', 20000), ('b', 5000)):
    fresh(); o = mesh('cliff', y_up(p.astype(np.float32)), f, uv); decimate(o, tris); vi, _, u, idx = corners(o); q = game(o)[vi]
    write(os.path.join(HERE, '../../src/world/data', f'cliff_{tag}.bin'), {'s': 60}, {'p': np.round(q * 60).astype(np.int16), 'uv': np.round(u.clip(0, 1) * 65535).astype(np.uint16), 'i': idx.astype(np.uint16)}); print(tag, len(vi), len(idx), q.min(0), q.max(0))
