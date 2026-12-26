"""Shared helpers for the Blender scripts. Run with a Python that has bpy 5.x: python cliff.py"""
import os, numpy as np, bpy
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../src/look/data'); os.makedirs(OUT, exist_ok=True)
SRC = os.environ.get('POLYHAVEN', '/home/user/art-src/polyhaven')
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def hashf(*c):
    h = np.zeros(np.broadcast(*c).shape, np.uint32)
    for i, k in enumerate(c): h = (h ^ (np.asarray(k).astype(np.int64) & 0xffffffff).astype(np.uint32) * np.uint32([374761393, 668265263, 2147483647, 1274126177][i])) * np.uint32(1103515245) ; h ^= h >> np.uint32(15)
    h = h * np.uint32(2246822519); h ^= h >> np.uint32(13); return (h & 0xffffff).astype(np.float32) / 0xffffff
def noise(*p, seed=0):
    """Value noise, -1..1, in any number of dimensions."""
    p = np.broadcast_arrays(*p); i = [np.floor(q) for q in p]; f = [q - k for q, k in zip(p, i)]; f = [q * q * q * (q * (q * 6 - 15) + 10) for q in f]; out = 0
    for c in range(1 << len(p)):
        w = 1; k = []
        for d in range(len(p)): b = c >> d & 1; w = w * (f[d] if b else 1 - f[d]); k.append(i[d] + b)
        out = out + w * hashf(*k, np.full_like(k[0], seed))
    return out * 2 - 1
def fbm(*p, oct=5, gain=.5, seed=0):
    a = 1; s = 0; n = 0
    for o in range(oct): s = s + a * noise(*[q * 2.03 ** o + o * 17.3 for q in p], seed=seed + o); n += a; a *= gain
    return s / n
def fresh(): bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.render.threads_mode = 'FIXED'; s.render.threads = 3; return s
def mesh(name, v, f, uv=None, col=None, smooth_=True):
    """v (n,3) in Blender space, f (m,3|4), uv per vertex, col {name: (n,3)}"""
    m = bpy.data.meshes.new(name); v = np.asarray(v, np.float32); f = np.asarray(f, np.int32); k = f.shape[1]
    m.vertices.add(len(v)); m.vertices.foreach_set('co', v.ravel()); m.loops.add(f.size); m.loops.foreach_set('vertex_index', f.ravel()); m.polygons.add(len(f)); m.polygons.foreach_set('loop_start', np.arange(0, f.size, k)); m.update(calc_edges=True); m.validate()
    if smooth_: m.polygons.foreach_set('use_smooth', np.ones(len(m.polygons), bool))
    if uv is not None: u = m.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', np.asarray(uv, np.float32)[f.ravel()].ravel())
    for n, c in (col or {}).items(): a = m.color_attributes.new(n, 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([np.asarray(c, np.float32), np.ones((len(v), 1), np.float32)], 1).ravel())
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
def co(o): v = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', v); return v.reshape(-1, 3)
def only(o, *more):
    bpy.ops.object.select_all(action='DESELECT')
    for q in (*more, o): q.select_set(True)
    bpy.context.view_layer.objects.active = o
def decimate(o, tris): m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / sum(len(p.vertices) - 2 for p in o.data.polygons); only(o); bpy.ops.object.modifier_apply(modifier='d')
def image(name, w, h, data=None, noncolor=True):
    i = bpy.data.images.new(name, w, h, alpha=False, float_buffer=True); i.colorspace_settings.name = 'Non-Color' if noncolor else 'sRGB'
    if data is not None: i.pixels.foreach_set(np.concatenate([data, np.ones((h, w, 1))], 2).astype(np.float32).ravel())
    return i
def read(i): a = np.empty(i.size[0] * i.size[1] * 4, np.float32); i.pixels.foreach_get(a); return a.reshape(i.size[1], i.size[0], 4)[..., :3]
def save(name, a, q=85):
    """a: (h,w,3) 0..1, row 0 at the bottom, already in display space."""
    h, w = a.shape[:2]; i = bpy.data.images.new('s' + name, w, h, alpha=False); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(np.concatenate([np.clip(a, 0, 1), np.ones((h, w, 1))], 2).astype(np.float32).ravel()); s = bpy.context.scene.render.image_settings; s.file_format = 'WEBP'; s.quality = q; s.color_mode = 'RGB'; bpy.context.scene.view_settings.view_transform = 'Raw'; p = os.path.join(OUT, name); i.save_render(p); print(name, os.path.getsize(p) // 1024, 'KB', w, h)
def bake(kind, low, high, size, samples=16, ext=.02, margin=8, **k):
    """Selected-to-active bake of `high` onto `low`; returns the pixels."""
    w, h = size; img = image('bake', w, h); mat = bpy.data.materials.new('b'); mat.use_nodes = True; n = mat.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; mat.node_tree.nodes.active = n; keep = list(low.data.materials); low.data.materials.clear(); low.data.materials.append(mat)
    s = bpy.context.scene; s.cycles.samples = samples; b = s.render.bake; b.use_selected_to_active = high is not None; b.cage_extrusion = ext; b.max_ray_distance = ext * 2.5; b.margin = margin; only(low, *([high] if high else [])); bpy.ops.object.bake(type=kind, **k); a = read(img).copy(); low.data.materials.clear()
    for m in keep: low.data.materials.append(m)
    return a
def vcol(o, attr):
    """Material that shows a colour attribute as light, for EMIT bakes."""
    m = bpy.data.materials.new(attr); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = attr; e = t.nodes.new('ShaderNodeEmission'); o_ = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(a.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], o_.inputs[0]); o.data.materials.clear(); o.data.materials.append(m)
def export(name, objs, **k):
    only(objs[0], *objs[1:]); p = os.path.join(OUT, name); bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_materials='NONE', **k); print(name, os.path.getsize(p) // 1024, 'KB')
def y_up(v): return np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)   # game (x,y up,z) -> Blender
