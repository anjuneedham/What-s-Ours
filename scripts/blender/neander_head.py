"""Neander at fourteen: the same base and the same hand as Denny's face, resculpted as a Neanderthal boy. Use it through WHO=neander python denny.py, or alone for a quick look."""
import denny_head as D
from denny_head import *
BOY = H['bodies']['boy']; softer = D.young; be_ = pt(BOY['hair']['@eyes']['p']); be_ = be_[be_[:, 0] > 0]; BE = np.array([0, (be_[:, 1].min() + be_[:, 1].max()) / 2, be_[:, 2].max()])
D.GROW = GROW = 1.05 - .03 * OLD; D.LONG = LONG = .02 - .045 * OLD; D.DROP = DROP = -LONG * (-.012 - MOUTH)
D.TINT.update(skin='#c99a78', flush='#c4644a', red=1.35, pale='#dcb08c', socket='#a26a52', freckle='#8d4e2c', dots=.75, many=.12, full=.84, cover=1.22, hairs=1150, start=(-.16, .28), seam=.0019, lip='#ac6b55', lip2='#b97361', part='#5a2a22', brow='#451c0c', by=.0192, bh=1.5, arch=.55, lash='#4a2412', rim='#80483a', scalp='#4d2110', hands='#b3785a', iris='#4b4a2c', iris2='#8f8a4e')
def blend(p):
    """Some of the base's boy in the jaw, nose and skull, none of him round the eyes or mouth, where her lids and lips are better."""
    q = (pt(BOY['p']) - BE) * .955 + np.array([0, EY, L_[:, 2].max()]); x, y, z = p.T; v = y - EY; ax = np.abs(x); t = .38 * smooth(-.16, -.10, v) * (ax < .1); t *= 1 - np.maximum(g_((ax, EX, .026), (v, 0, .018)), g_((ax, 0, .032), (v, MOUTH, .020))); return p + (q - p) * np.clip(t, 0, 1)[:, None]
_g = pt(B['p']).copy(); _b = blend(_g); D.pt = lambda r, _pt=D.pt: _b.copy() if r is B['p'] else _pt(r)
def young(p):
    """Low long skull with a bun behind, a ridge over both eyes, a big broad nose, a face that comes forward in the middle and runs back at the chin."""
    p = softer(p); x, y, z = p.T.copy(); v = y - EY; ax = np.abs(x); s = np.sign(x); face = smooth(.02, .06, z) * smooth(-.13, -.1, v); d = np.zeros_like(p); up = smooth(.040, .095, v); on = smooth(-.12, -.07, v)
    # skull
    d[:, 1] -= on * np.clip(v - .034, 0, 1) * .10; d[:, 2] -= on * np.clip(.012 - z, 0, 1) * .12; d[:, 2] -= on * .008 * g_((v, -.004, .030), (ax, 0, .045)) * smooth(-.03, -.07, z); d[:, 2] -= .013 * up * smooth(.0, .06, z); d[:, 0] += x * .035 * on * smooth(.05, -.02, z)
    # the ridge: one bar with two arches, thickest over the inner half of each eye, then a shallow dip above it
    arch = .0225 + .0035 * np.sin(np.clip(ax / .055, 0, 1) * 2.6); bar = smooth(.070, .034, ax); d[:, 2] += face * (.0034 * np.where(v > arch, g_((v - arch, 0, .017)), g_((v - arch, 0, .0095))) * bar * (1 - .08 * g_((ax, 0, .007))) - .0012 * g_((v, .050, .010)) * smooth(.06, .03, ax)); d[:, 1] -= face * .0014 * g_((v, .016, .008)) * bar
    d[:, 0] += s * face * .0022 * g_((ax, .056, .014), (v, .020, .012))
    # nose: broad, big and rounded, wide at the root
    n = g_((ax, 0, .020), (v, -.038, .013)); d[:, 0] += x * face * (.40 * n + .36 * g_((ax, 0, .014), (v, -.012, .016))); d[:, 2] += face * (.0050 * g_((ax, 0, .014), (v, -.018, .018)) + .0032 * g_((ax, 0, .016), (v, -.038, .010))); d[:, 1] -= face * .0024 * g_((ax, 0, .014), (v, -.036, .009))
    d[:, 2] += face * .0020 * g_((ax, 0, .020), (v, MOUTH - DROP + .0035, .0040))   # the upper lip turned a little to the light
    # the middle of the face forward, cheeks swept back from it, chin slipping away under the lip
    d[:, 2] += face * (.0034 * g_((ax, 0, .036), (v, -.042, .022)) - .0022 * g_((ax, .046, .014), (v, -.028, .016)) - .0088 * g_((ax, 0, .028), (v, -.103, .017))); d[:, 0] += x * face * (.05 * g_((v, MOUTH, .016)) * smooth(.034, .024, ax)); d[:, 0] += s * .0030 * smooth(.02, .05, ax) * g_((v, -.082, .022)) * smooth(-.01, .03, z)
    d[:, 2] += OLD * face * (.0016 * g_((v - arch, 0, .012)) * bar + .0016 * g_((ax, 0, .012), (v, -.016, .016)) + .0022 * g_((ax, 0, .022), (v, -.100, .015)) - .0016 * g_((ax, .040, .015), (v, -.048, .018))); d[:, 0] += s * OLD * .0030 * smooth(.02, .05, ax) * g_((v, -.085, .024)) * smooth(-.03, .02, z)
    return p + d
_h = D.hairline; D.hairline = lambda p: _h(p) + .0032 * noise(p[:, 0] * 62 + 9, p[:, 2] * 62, seed=18) + .0016 * noise(p[:, 0] * 170, p[:, 2] * 170, seed=19)
def dots(x, y, z, cell=.0031):   # round ones, of different sizes, thrown at random
    P = np.stack([x, y, z], 1) / cell; I = np.floor(P); out = np.zeros(len(x))
    for i in np.ndindex(3, 3, 3): c = I + np.array(i) - 1; h = [hashf(c[:, 0], c[:, 1], c[:, 2], np.full(len(x), k)) for k in range(5)]; r = (.10 + .24 * h[4] ** 2) * (h[3] > .22); out = np.maximum(out, np.clip(1.6 - np.linalg.norm(P - c - np.stack(h[:3], 1), axis=1) / np.maximum(r, 1e-3), 0, 1) * (.55 + .45 * h[2]))
    return out
D.dots = dots
D.young = young; D.LASH = LASH = young(pt(B['hair']['@lash']['p'])); paint, build, express, eyeball, hairline = D.paint, D.build, D.express, D.eyeball, D.hairline
if __name__ == '__main__':
    T_ = os.environ['TMP_OUT']; s = fresh(); (f, A), = build([3]); p = A[:, :3]; n = normals(p, f); c, h = paint(p, LASH); o = mesh('d', y_up(p + n * h[:, None]), f, col={'col': c}); show(o, 'col')
    for q in (1, -1): a, b, d = eyeball(q); show(mesh('e', y_up(a), b, col={'col': d}), 'col', .05)
    v = (0, EY - .03, .03); previews([f'{T_}/_p{i}.png' for i in range(3)], [(v, 0, .8, 0), (v, .7, .8, 0), (v, 1.57, .8, 0)], 560, 14)
