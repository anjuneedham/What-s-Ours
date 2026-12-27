"""Denny's hair. Run by denny.py, in its own names."""
# ---------- hair: drawn back from the face and bound, then a plait over the left shoulder
C0 = np.array([0, EY + .012, .012]); TIE = np.array([0, EY - .024, -.084]); axis = (TIE - C0) / np.linalg.norm(TIE - C0); e1 = np.array([1., 0, 0]); e2 = np.cross(axis, e1)
(hf, hA), = build([1]); hp = hA[:, :3]; hn = normals(hp, hf); hl = hairline(hp); ok = (hA[:, -1] > .5) & (hl > np.where(hp[:, 2] > .0, .0075, -.004)) & (np.linalg.norm(hp - C0, axis=1) < .16) & ~((np.abs(hp[:, 0]) > .0675) & (hp[:, 1] < EY + .001) & (hp[:, 2] > -.034) & (hp[:, 2] < .021)); hp, hf = cutout(hp, hf, ok[hf].all(1), 6); hn = normals(hp, hf); hl = hairline(hp)
def strandfield(p): r = p - C0; a = r @ axis; ph = np.arctan2(r @ e2, r @ e1); return ph, a, np.linalg.norm(r - a[:, None] * axis, axis=1)
def lift(p, hl): ph, a, rr = strandfield(p); return .0006 + smooth(-.003, .045, hl) * (.0065 + .003 * noise(np.cos(ph) * 3, np.sin(ph) * 3, a * 6, seed=81)) * (1 + .5 * smooth(.02, .06, p[:, 1] - EY))
hp = hp + hn * lift(hp, hl)[:, None]; hp = hp + (TIE - hp) * (.82 * smooth(.062, .010, np.linalg.norm(hp - TIE, axis=1)))[:, None]
def hairpaint(p, k, n, ph=None, a=None):
    if ph is None: ph, a, _ = strandfield(p)
    q = lambda fr, al, sd: noise(np.cos(ph) * fr, np.sin(ph) * fr, a * al, seed=sd); l1 = q(9, 4, 82); l2 = q(26, 5, 83); l3 = q(56, 6, 84); c = np.tile(SK('#2e1c12'), (len(p), 1)); c = mixin(c, '#5f3b25', .25 + .3 * l1 + .3 * l3); g = np.clip(1 + .22 * l2 + .3 * l3 + .15 * l1, .4, 1.7); return c * g[:, None], .0011 * (1 - np.abs(l1) * 1.6) + .0006 * l2 + .0004 * l3
HEAD = lambda p: np.eye(len(NAMES))[np.full(len(p), IX['head'])]
finish('cap', hp, hf, hairpaint, 3000, HEAD, 2 if not FAST else 1)
# What the bound hair does is how her year is told from behind: one plait over the shoulder (14), the same longer and tied with red (15), a thick loose tail down her back (16), two plaits in front with bone rings (17).
fine = np.linspace(0, 1, 150); TAIL = Y == 2; ROPES = []
def rope(way, wide):
    tt = np.linspace(0, 1, len(way)); path = np.stack([np.interp(fine, tt, way[:, i]) for i in range(3)], 1)
    for _ in range(40): path[1:-1] = path[1:-1] * .5 + (path[:-2] + path[2:]) * .25
    tg = unit(np.gradient(path, axis=0)); sideD = unit(np.cross(tg, unit(path * [1, 0, 1] + [0, 0, 1e-3]))); arc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]); r = dict(path=path, tg=tg, sideD=sideD, outD=np.cross(sideD, tg), W0=np.interp(fine, [0, .06, .3, .8, 1], [.010, .0085, .0092, .0075, .0055]) * wide, arc=arc); ROPES.append(r); return r
def braidw(p):
    h = smooth(1.13, 1.2, p[:, 1])[:, None]; w = D.weights(p, .03, ('chest', 'neck') if TAIL else ('chest', 'neck', 'clavL', 'clavR')); w[:, IX['clavL']] *= .4; w[:, IX['clavR']] *= .4; w /= w.sum(1, keepdims=True); return w * (1 - h) + HEAD(p) * h
FRONT = np.array([TIE + [0, .002, .012], TIE + [.004, -.016, -.014], [.034, 1.176, -.062], [.071, 1.15, -.018], [.082, 1.135, .045], [.079, 1.09, .098], [.073, 1.03, .115], [.069, .97, .117], [.067, .91, .115], [.066, .875, .113]])
if Y >= 1: FRONT = np.concatenate([FRONT, [[.066, .835, .113]]])
def ring_(nm, r, at, d, col, dark, turns=5): c0 = r['path'][at]; t = r['tg'][at]; a_ = unit(np.cross(t, [0, 0, 1])[None])[0]; b_ = np.cross(a_, t); v, f = tube([c0 + a_ * math.cos(w) * d + b_ * math.sin(w) * d + t * (w * .00055 - .0016 * turns) for w in np.linspace(0, 2 * math.pi * turns, 14 * turns)], .0021, 5); finish(nm, v, f, lambda p, k, n: hide(p, k, 90, col, dark), 200 if Y == 3 else 460, braidw, 0)
def tuft(nm, r, L, w):
    e = r['path'][-1]; t = r['tg'][-1]; v, f = tube([e + t * q * L + np.array([.002, 0, .003]) * q * q for q in np.linspace(-.05, 1, 10)], np.array([.0062, .0075, .009, .0098, .0098, .009, .0078, .006, .004, .0015]) * w, 14, 1, (.3, 0, 1)); th = np.tile(np.linspace(0, 2 * math.pi, 14, endpoint=False), 10); finish(nm, v, f, lambda p, k, n: (lambda c, h: (c, h * .6))(*hairpaint(p, k, n, np.arctan2(k[:, 1], k[:, 0]) * 1., k[:, 2])), 240, braidw, 2, np.stack([np.cos(th), np.sin(th), np.repeat(np.arange(10) * .02, 14)], 1))
if TAIL:
    r = rope(np.array([TIE + [0, .002, .012], TIE + [0, -.010, -.020], [0, 1.185, -.120], [0, 1.13, -.150], [0, 1.06, -.168], [0, .99, -.170], [0, .92, -.160], [0, .875, -.150]]), 1.); W_ = np.interp(fine, [0, .10, .16, .45, .8, 1], [.010, .0095, .015, .024, .019, .004]); r['W0'] = W_ * .62
    v, f = tube(r['path'], W_, 18, .62, (1, 0, 0)); th = np.tile(np.linspace(0, 2 * math.pi, 18, endpoint=False), 150); finish('tail_', v, f, lambda p, k, n: hairpaint(p, k, n, np.arctan2(k[:, 1], k[:, 0]), k[:, 2]), 1100, braidw, 2, np.stack([np.cos(th), np.sin(th), np.repeat(r['arc'], 18) * .6], 1)); ring_('bindA', r, 13, .0125, '#8e3a1e', '#4d1c0e', 7)
else:
    for g, sg in enumerate((1, -1) if Y == 3 else (1,)):
        r = rope(FRONT * [sg, 1, 1] + ([sg * .010, 0, 0] if Y == 3 else [0, 0, 0]), .86 if Y == 3 else 1.); path, sideD, outD, W0, arc = (r[k] for k in ('path', 'sideD', 'outD', 'W0', 'arc')); PH = arc / .052 * 2 * math.pi
        for i in range(3):
            ph = PH + i * 2 * math.pi / 3; c = path + sideD * (np.sin(ph) * W0 * 1.02)[:, None] + outD * (np.sin(2 * ph) * W0 * .55)[:, None]; v, f = tube(c, W0 * .98, 14, 1.15, (.3, 0, 1)); th = np.tile(np.linspace(0, 2 * math.pi, 14, endpoint=False), 150); ln = np.repeat(arc, 14); key = np.stack([np.cos(th), np.sin(th), ln * 5 + i], 1)
            finish(f'plait{g}{i}', v, f, lambda p, k, n: (lambda c, h: (c, h * .45))(*hairpaint(p, k, n, np.arctan2(k[:, 1], k[:, 0]) + k[:, 2] * 1.2, k[:, 2] * .3)), 560 if Y == 3 else 900, braidw, 2)
        tuft(f'tuft{g}', r, .055, 1.); red = ('#9c3a1c', '#5a1d0d'); pale = ('#a98a5c', '#8a6b43'); ring_(f'bindA{g}', r, 5, .0145, *(red if Y == 1 else pale)); ring_(f'bindB{g}', r, 146, .0085, *(red if Y >= 1 else pale))
        if Y == 3:
            for q, at in enumerate((88, 104, 120)): ring_(f'bone{g}{q}', r, at, .0125, '#e2d6ba', '#b5a27c', 3)
HAIR = [k for k in parts if k not in CLOTH + FUR]
HUE = [.105, .05, .026]
# Loose hair: soft-edged ribbons of strands laid over the solid hair, wisps along the hairline, locks that got away.
RG = np.random.default_rng(14); capd = unit(hp - C0); capr = np.linalg.norm(hp - C0, axis=1); K = mu.kdtree.KDTree(len(capd)); [K.insert(a, i) for i, a in enumerate(capd)]; K.balance()
def radius(d): q = K.find_n(d, 5); w = np.array([1 / (r[2] + .004) ** 2 for r in q]); return float((w * capr[[r[1] for r in q]]).sum() / w.sum())
cards = dict(p=[], n=[], uv=[], c=[], idx=[], braid=[]); RIBS = []; PRI = 1.; AX = unit((TIE - C0)[None])[0]
def ribbon(pts, nor, w, shade, col, fade=1., braid=False):
    pts = np.array(pts); nor = unit(np.array(nor)); t = unit(np.gradient(pts, axis=0)); sd = unit(np.cross(t, nor)); o = sum(len(a) for a in cards['p']); m = len(pts); w = np.broadcast_to(w, m); u0 = col / 8; RIBS.append((o, m, PRI))
    for q, uu in ((-1, u0 + .004), (1, u0 + .121)): cards['p'].append(pts + sd * (w * q)[:, None]); cards['n'].append(unit(nor + sd * q * .35)); cards['uv'].append(np.stack([np.full(m, uu), np.linspace(0, 1, m) * fade], 1)); cards['c'].append(np.full(m, shade)); cards['braid'].append(np.full(m, braid))
    i = np.arange(m - 1) + o; cards['idx'].append(np.concatenate([np.stack([i, i + m, i + 1], 1), np.stack([i + 1, i + m, i + m + 1], 1)]))
def combed(d0, up, w, stop=1., n=8, wob=.0, start=0.):
    ang = math.acos(np.clip(d0 @ AX, -1, 1)); P = []; N_ = []; side = unit(np.cross(d0, AX)[None])[0]; ph = RG.random() * 6
    for t in np.linspace(start, stop, n): d = (math.sin((1 - t) * ang) * d0 + math.sin(t * ang) * AX) / math.sin(ang); d = unit((d + side * wob * math.sin(ph + t * 5) * math.sin(math.pi * t))[None])[0]; r = radius(d) + .0024 + up * (.4 + .6 * math.sin(math.pi * min(1, t * 1.1))) ; P.append(C0 + d * r); N_.append(d)
    ribbon(P, N_, w * np.interp(np.linspace(0, 1, n), [0, .2, .7, 1], [.7, 1, .9, .45]), .75 + RG.random() * .55, RG.integers(0, 5))
rim = np.where((hl < np.where(hp[:, 2] > 0, .017, .007)) & (hp[:, 1] > EY - .02))[0]; top = np.where(hl > .012)[0]
for i in RG.choice(rim, 190): combed(capd[i], .0008 + RG.random() * .0022, .0035 + RG.random() * .003, .9 + RG.random() * .08, 9, .03)
for i in RG.choice(top, 170): combed(capd[i], .001 + RG.random() * .003, .004 + RG.random() * .003, .75 + RG.random() * .2, 7, .04)
for i in RG.choice(top, 46): combed(capd[i], .005 + RG.random() * .007, .0016 + RG.random() * .0014, .35 + RG.random() * .3, 7, .16)     # flyaways
tmp_ = rim[(np.abs(hp[rim, 0]) > .04) & (hp[rim, 2] > .02)]
for i in np.concatenate([RG.choice(rim, 420), RG.choice(tmp_, 200)]):   # the soft edge: fine short hairs that start in front of it, some of them far in front, none quite combed
    d = capd[i]; g = unit((d - AX * (d @ AX))[None])[0]; far = RG.random() ** 2; d1 = unit((d - AX * (.05 + far * .16))[None])[0]; q = C0 + d1 * (radius(d) + .0020); P = []; e = unit((AX - d1 * (AX @ d1))[None])[0]; j = RG.random() - .5; s_ = np.cross(d1, e); PRI = 1.2 if far < .5 else .7
    L = .012 + RG.random() * .024
    for t in np.linspace(0, 1, 5): P.append(q + e * L * t + s_ * (j * .024 * t * t + .0012 * math.sin(t * 5 + j * 20)) + d1 * (.0018 * math.sin(t * 2.2)))
    ribbon(P, [d1] * 5, (.0036 - .0014 * far) * (.7 + .6 * RG.random()), .8 + RG.random() * .4, 5 + RG.integers(0, 3))
for sg in (1, -1):
    PRI = 2.
    for k in range(17):   # what has come loose before the ear: thin, bent, every one its own length, curling back in under the cheekbone
        z0 = .006 + RG.random() * .042; a = np.array([sg * (.0655 - max(0, z0 - .02) * .28), EY + .016 + RG.random() * .026, z0]); u_ = RG.random(); L = .046 + .090 * u_ ** 1.3; c = RG.random() * 6; m = .0025 + RG.random() * .0045; tilt = (RG.random() - .62) * .030; P = []
        for t in np.linspace(0, 1, 10): P.append(a + [sg * (.0095 * math.sin(t * 2.7) + .0048 - .004 * t * t), -L * (t - .10 * t * t), m * (math.sin(t * (3.5 + 3 * u_) + c) - math.sin(c)) + tilt * t * t])
        ribbon(P, [[sg, .25, .55]] * 10, (.0016 + RG.random() * .0024) * np.interp(np.linspace(0, 1, 10), [0, .15, .45, 1], [.35, 1, .8, .12]), .8 + RG.random() * .45, RG.integers(0, 6))
    for k in range(6):   # and over the temple, following the brow round
        th = .74 + RG.random() * .40; d = np.array([sg * math.sin(th) * .93, .34 + RG.random() * .10, math.cos(th) * .93]); d /= np.linalg.norm(d); p0 = C0 + d * (radius(d) + .0014); L = .018 + RG.random() * .026; ribbon([p0 + np.array([sg * (.016 * t + .004 * math.sin(t * 3)), -L * t, -.012 * t * t - .004 * t]) for t in np.linspace(0, 1, 7)], [d] * 7, (.0010 + RG.random() * .0012) * np.interp(np.linspace(0, 1, 7), [0, .3, 1], [.3, 1, .15]), .85 + RG.random() * .4, 5 + RG.integers(0, 3))
PRI = 1.
for k in range(12): a = np.array([(RG.random() - .5) * .07, EY - .066, -.062 + RG.random() * .01]); L = .025 + RG.random() * .035; ribbon([a + [(RG.random() - .5) * .002 + a[0] * .15 * t, -L * t, -.004 * math.sin(t * 3) + .012 * t] for t in np.linspace(0, 1, 5)], [[a[0] * 4, .2, -1]] * 5, .0022, .9, 5 + RG.integers(0, 3))
PRI = .6
for r in ROPES:   # fluff on the plait, or the hair of the tail itself
    path, tg, sideD, outD, W0 = (r[k] for k in ('path', 'tg', 'sideD', 'outD', 'W0'))
    for k in range(230 if TAIL else 150 // len(ROPES)):
        i = RG.integers(16 if TAIL else 6, 118 if TAIL else 140); th = RG.random() * 6.283; r_ = sideD[i] * math.cos(th) + outD[i] * math.sin(th)
        if TAIL: n_ = 7; j = np.linspace(i, min(149, i + 22 + RG.integers(0, 22)), n_).astype(int); rr = (sideD[j] * math.cos(th) * 1.62 + outD[j] * math.sin(th)); ribbon(path[j] + rr * (W0[j] * 1.02)[:, None] + r_ * (.003 * np.linspace(0, 1, n_) ** 2)[:, None] * RG.random(), unit(rr), (.0035 + .003 * RG.random()) * np.interp(np.linspace(0, 1, n_), [0, .3, 1], [.5, 1, .3]), .75 + RG.random() * .55, RG.integers(0, 5), braid=True)
        else: q = path[i] + r_ * W0[i] * 1.55; L = .010 + RG.random() * .02; ribbon([q + tg[i] * L * t + r_ * (.0045 * t * t * RG.random() + .0008) for t in np.linspace(0, 1, 4)], [r_] * 4, .0012 + RG.random() * .0014, .8 + RG.random() * .5, 5 + RG.integers(0, 3), braid=True)
