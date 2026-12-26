"""Shared by every person: the CC0 MakeHuman base already in the game, Loop subdivision, preview renders."""
from kit import *
import gzip, json, math, mathutils as mu
z_ = gzip.open(os.path.join(OUT, '../../actors/data/people.bin')).read(); n_ = int.from_bytes(z_[:4], 'little'); H = json.loads(z_[4:4 + n_]); TY = {'u8': np.uint8, 'i16': np.int16, 'u16': np.uint16, 'u32': np.uint32}
rd = lambda r: np.frombuffer(z_, TY[r[2]], r[1], 4 + n_ + r[0]); pt = lambda r: rd(r).reshape(-1, 3) / 20000.; BONES = H['bones']
SK = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)]) ** 2.2
g_ = lambda *a: np.exp(-sum(((p - c) / r) ** 2 for p, c, r in a))
def loop(f, A):
    """One step of Loop subdivision; every column of A is carried along."""
    n = len(A); e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); o = np.concatenate([f[:, 2], f[:, 0], f[:, 1]]); u, inv, cnt = np.unique(np.sort(e, 1), axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); opp = np.zeros((len(u), A.shape[1])); np.add.at(opp, inv, A[o]); inn = cnt == 2; mid = A[u].mean(1); E = np.where(inn[:, None], .75 * mid + opp / 8, mid)
    nb = np.zeros_like(A); k = np.zeros(n); a, b = u[inn].T; np.add.at(nb, a, A[b]); np.add.at(nb, b, A[a]); np.add.at(k, a, 1); np.add.at(k, b, 1); bd = np.zeros_like(A); kb = np.zeros(n); a, b = u[~inn].T; np.add.at(bd, a, A[b]); np.add.at(bd, b, A[a]); np.add.at(kb, a, 1); np.add.at(kb, b, 1)
    k1 = np.maximum(k, 1); beta = np.where(k == 3, 3 / 16, 3 / (8 * k1)); V = A * (1 - k1 * beta)[:, None] + nb * beta[:, None]; V = np.where((kb == 2)[:, None], .75 * A + bd / 8, np.where((kb > 0)[:, None], A, V)); ab, bc, ca = inv.reshape(3, -1) + n; q = np.concatenate([np.stack([f[:, 0], ab, ca], 1), np.stack([f[:, 1], bc, ab], 1), np.stack([f[:, 2], ca, bc], 1), np.stack([ab, bc, ca], 1)]); return q, np.concatenate([V, E])
def normals(p, f):
    n = np.zeros_like(p); c = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    for i in range(f.shape[1]): np.add.at(n, f[:, i], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def previews(names, spots, res=640, spp=20):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = spp; s.render.resolution_x = s.render.resolution_y = res; s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True; b = s.world.node_tree.nodes['Background']; b.inputs[0].default_value = (.62, .74, 1, 1); b.inputs[1].default_value = .7; l = bpy.data.lights.new('l', 'SUN'); l.energy = 3.4; l.angle = .06; l.color = (1, .87, .7); lo = bpy.data.objects.new('l', l); lo.rotation_euler = (math.radians(58), 0, math.radians(40)); s.collection.objects.link(lo); c = bpy.data.cameras.new('c'); c.lens = 85; o = bpy.data.objects.new('c', c); s.collection.objects.link(o); s.camera = o; s.view_settings.view_transform = 'AgX'
    for n, (at, yaw, d, pitch) in zip(names, spots):
        a = mu.Vector((at[0], -at[2], at[1])); v = mu.Vector((math.sin(yaw) * math.cos(pitch), -math.cos(yaw) * math.cos(pitch), math.sin(pitch))); o.location = a + v * d; o.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = n; s.render.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True)
def show(o, attr, rough=.5):
    m = bpy.data.materials.new('sk'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = attr; t.links.new(a.outputs[0], b.inputs['Base Color']); o.data.materials.clear(); o.data.materials.append(m)
