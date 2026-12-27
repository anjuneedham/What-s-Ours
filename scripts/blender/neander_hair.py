"""Neander's hair: red, thick and never combed; pushed back off the ridge and hanging to the collar. Run by denny.py, in its own names."""
C0 = np.array([0, EY + .012, .004]); AX = unit(np.array([[0, -.10, -1.]]))[0]; e1 = np.array([1., 0, 0]); e2 = np.cross(AX, e1); RG = np.random.default_rng(8); LONGER = 1 + .16 * Y; HUE = [.30, .088, .022]
(hf, hA), = build([1]); hp = hA[:, :3]; hl = hairline(hp); ok = (hA[:, -1] > .5) & (hl > -.004) & (np.linalg.norm(hp - C0, axis=1) < .19) & ~((np.abs(hp[:, 0]) > .0685) & (hp[:, 1] < EY + .001) & (hp[:, 2] > -.034) & (hp[:, 2] < .021)); hp, hf = cutout(hp, hf, ok[hf].all(1), 6); hn = normals(hp, hf); hl = hairline(hp)
def strandfield(p): r = p - C0; a = r @ AX; ph = np.arctan2(r @ e2, r @ e1); return ph, a, np.linalg.norm(r - a[:, None] * AX, axis=1)
def lift(p, hl): ph, a, rr = strandfield(p); return .0006 + smooth(-.003, np.where(p[:, 2] > .02, .075, .04), hl) * (.0095 + .0045 * noise(np.cos(ph) * 4, np.sin(ph) * 4, a * 9, seed=81)) * (1 + .35 * smooth(.02, .06, p[:, 1] - EY))
hp = hp + hn * lift(hp, hl)[:, None]
def hairpaint(p, k, n, ph=None, a=None):
    if ph is None: ph, a, _ = strandfield(p)
    q = lambda fr, al, sd: noise(np.cos(ph) * fr, np.sin(ph) * fr, a * al, seed=sd); l1 = q(9, 6, 82); l2 = q(26, 7, 83); l3 = q(56, 8, 84); c = np.tile(SK('#74381a'), (len(p), 1)); c = mixin(c, '#8c4521', .34 + .32 * l1 + .32 * l3); c = mixin(c, '#b56a30', .2 * np.clip(l2, 0, 1)); g = np.clip(1 + .22 * l2 + .3 * l3 + .15 * l1, .4, 1.7); return c * g[:, None], .0013 * (1 - np.abs(l1) * 1.6) + .0007 * l2 + .0004 * l3
HEAD = lambda p: np.eye(len(NAMES))[np.full(len(p), IX['head'])]; braidw = HEAD
finish('cap', hp, hf, hairpaint, 2200, HEAD, 2 if not FAST else 1)
capd = unit(hp - C0); capr = np.linalg.norm(hp - C0, axis=1); K = mu.kdtree.KDTree(len(capd)); [K.insert(a, i) for i, a in enumerate(capd)]; K.balance()
def radius(d): q = K.find_n(d, 5); w = np.array([1 / (r[2] + .004) ** 2 for r in q]); return float((w * capr[[r[1] for r in q]]).sum() / w.sum())
def fall(d0, L, up, n=9, wave=.0, down=.6, sink=0.):
    """A lock from its root: over the skull with the comb of a hand, then down on its own weight, round the neck and never through it."""
    p = C0 + d0 * (radius(d0) + up * .3 - sink); P = [p]; w = RG.random() * 6; sg = np.sign(d0[0]) or 1.
    for i in range(1, n):
        d = (p - C0) / np.linalg.norm(p - C0); t = i / (n - 1); e = AX - d * (AX @ d); e = e / max(np.linalg.norm(e), .15); g = max(0, smooth(.15, .9, t) * down * smooth(.055, .0, p[2]), .86 * smooth(.022, -.050, p[2])) + .7 * smooth(-.03, -.07, p[1] - EY); e = e * (1 - min(g, 1)) + np.array([0, -1., 0]) * min(g, 1); s_ = np.cross(d, e); s_ = s_ / max(np.linalg.norm(s_), 1e-6); e = e + s_ * wave * math.sin(w + t * 7); e = e / np.linalg.norm(e); p = p + e * L / (n - 1); d = (p - C0) / np.linalg.norm(p - C0)
        if p[1] > EY - .055: r = np.linalg.norm(p - C0); r0 = radius(d) + .0022 + up * (.5 + .5 * math.sin(math.pi * min(t * 1.2, 1))); p = C0 + d * (r0 + max(0, r - r0) * .6 * smooth(.02, -.05, p[1] - EY))
        else: q = np.array([p[0], p[2] + .012]); m = np.linalg.norm(q); k0 = .062 + up + .034 * smooth(-.045, -.10, p[1] - EY) * smooth(.03, -.03, p[2]) + .030 * smooth(-.12, -.17, p[1] - EY); k = k0 + (m - k0) * .82 if m > k0 else k0; p = np.array([q[0] / m * k, p[1], q[1] / m * k - .012])
        P.append(p)
    P = np.array(P); P[1:-1] = P[1:-1] * .5 + (P[:-2] + P[2:]) * .25; return P
out_ = lambda P: unit(P - np.where(P[:, 1:2] > EY - .055, C0, np.stack([0 * P[:, 0], P[:, 1], 0 * P[:, 0] - .012], 1)))
# Solid locks first, in rows from the nape up, so that the top ones lie over the others.
cl_v = []; cl_f = []; cl_k = []; LOCKS = []; o_ = 0; az = lambda a, el: np.array([math.sin(a) * math.cos(el), math.sin(el), math.cos(a) * math.cos(el)])
for el, n, a0, a1, L, wd in ((-.12, 15, 1.80, math.pi, .080, .0115), (.10, 17, 1.62, math.pi, .100, .0125), (.36, 19, 1.50, math.pi, .120, .0130), (.66, 17, 1.35, math.pi, .135, .0140), (.98, 11, 1.0, math.pi, .145, .0135)):
    for i in range(n):
        u = (i + .5) / n * 2 - 1; a = np.sign(u) * (math.pi - abs(u) * (math.pi - a0)) if u else math.pi; d0 = az(a + (RG.random() - .5) * .12, el + (RG.random() - .5) * .14); P = fall(d0, L * LONGER * (.8 + RG.random() * .45), .004 + RG.random() * .007, 9, .24, sink=.006); N_ = out_(P); w = wd * (.75 + RG.random() * .5) * np.interp(np.linspace(0, 1, 9), [0, .2, .6, 1], [.25, 1, .72, .03]); t = unit(np.gradient(P, axis=0)); sd = unit(np.cross(t, N_)); nn = np.cross(sd, t); th = np.linspace(0, 2 * math.pi, 6, endpoint=False)
        v = P[:, None] + sd[:, None] * (np.cos(th)[None, :, None] * w[:, None, None]) + nn[:, None] * (np.sin(th)[None, :, None] * w[:, None, None] * .38); I, Jn = np.meshgrid(np.arange(8), np.arange(6), indexing='ij'); I = I.ravel(); Jn = Jn.ravel(); cl_v.append(v.reshape(-1, 3)); cl_f.append(o_ + np.stack([I * 6 + Jn, I * 6 + (Jn + 1) % 6, (I + 1) * 6 + (Jn + 1) % 6, (I + 1) * 6 + Jn], 1)); cl_k.append(np.stack([np.tile(np.cos(th), 9), np.tile(np.sin(th), 9), np.repeat(np.linspace(0, L, 9), 6) * 1.5 + len(LOCKS)], 1)); LOCKS.append((P, N_, w)); o_ += 54
finish('locks', np.concatenate(cl_v), np.concatenate(cl_f), lambda p, k, n: (lambda c, h: (c * .45 + SK('#84401d') * .55, h * .6))(*hairpaint(p, k, n, np.arctan2(k[:, 1], k[:, 0]) * .5 + np.floor(k[:, 2] + .3) * 2.4, k[:, 2])), 3000, HEAD, 2, np.concatenate(cl_k))
HAIR = [k for k in parts if k not in CLOTH + FUR]
cards = dict(p=[], n=[], uv=[], c=[], idx=[], braid=[]); RIBS = []; PRI = 1.
def ribbon(pts, nor, w, shade, col, fade=1., braid=False):
    pts = np.array(pts); nor = unit(np.array(nor, float)); t = unit(np.gradient(pts, axis=0)); sd = unit(np.cross(t, nor)); o = sum(len(a) for a in cards['p']); m = len(pts); w = np.broadcast_to(w, m); u0 = col / 8; RIBS.append((o, m, PRI))
    for q, uu in ((-1, u0 + .004), (1, u0 + .121)): cards['p'].append(pts + sd * (w * q)[:, None]); cards['n'].append(unit(nor + sd * q * .35)); cards['uv'].append(np.stack([np.full(m, uu), np.linspace(0, 1, m) * fade], 1)); cards['c'].append(np.full(m, shade)); cards['braid'].append(np.full(m, braid))
    i = np.arange(m - 1) + o; cards['idx'].append(np.concatenate([np.stack([i, i + m, i + 1], 1), np.stack([i + 1, i + m, i + m + 1], 1)]))
taper = lambda n: np.interp(np.linspace(0, 1, n), [0, .3, .7, 1], [.12, 1, .85, .25]); sh = lambda: .72 + RG.random() * .6
for P, N_, w in LOCKS:   # strands over and past every lock
    for k in range(4): PRI = 1.6 if k == 0 else .6; j = (RG.random() - .5) * 1.7; t = unit(np.gradient(P, axis=0)); sd = np.cross(t, N_); Q = P + N_ * (.0035 + .003 * RG.random()) + sd * (w * j)[:, None]; z_ = np.linspace(0, 1, 9) ** 3; Q += t[-1] * z_[:, None] * (.010 + .030 * RG.random()) + sd * (z_ * (RG.random() - .5) * .016)[:, None]; ribbon(Q, N_, (.0045 + RG.random() * .003) * taper(9), sh(), RG.integers(0, 5))
rim = np.where((hl < .007) & (hp[:, 1] > EY - .02))[0]; top = np.where(hl > .010)[0]; front = rim[hp[rim, 2] > .045]; long_ = rim[hp[rim, 2] < .012]
PRI = 1.
for i in RG.choice(long_, 170): fr = hp[i, 2] > .035; P = fall(capd[i], LONGER * (.10 + RG.random() * .07), .002 + RG.random() * .004, 9, .10 if fr else .22, -.35 if fr else .25); ribbon(P, out_(P), (.0038 + RG.random() * .003) * taper(9), sh(), RG.integers(0, 5))
for i in RG.choice(top, 230): P = fall(capd[i], LONGER * (.07 + RG.random() * .07), .002 + RG.random() * .008, 8, .36, .35 if hp[i, 2] < .02 else 0.); ribbon(P, out_(P), (.004 + RG.random() * .003) * taper(8), sh(), RG.integers(0, 5))
for i in RG.choice(top, 110): P = fall(capd[i], .05 + RG.random() * .06, .007 + RG.random() * .012, 7, .8, .3 if hp[i, 2] < .02 else 0.); ribbon(P, out_(P), (.0014 + RG.random() * .0014) * taper(7), sh(), RG.integers(0, 8))     # what sticks out
PRI = 1.2
def edge(d, L, out, wide):
    g = d - AX * (d @ AX); g = g / np.linalg.norm(g); d1 = d - AX * (.03 + RG.random() * .085); d1 /= np.linalg.norm(d1); q = C0 + d1 * (radius(d) + .0018); e = AX - d1 * (AX @ d1); e /= np.linalg.norm(e); j = (RG.random() - .5); s_ = np.cross(d1, e); ribbon([q + e * L * t + s_ * j * .022 * t * t + d1 * out * math.sin(t * 2.4) for t in np.linspace(0, 1, 5)], [d1] * 5, wide, .75 + RG.random() * .5, 5 + RG.integers(0, 3))
for i in np.concatenate([RG.choice(rim, 330), RG.choice(front, 330)]): edge(capd[i], .014 + RG.random() * .024, .0006 + RG.random() * .0024, .0032 + RG.random() * .002)     # the edge: short hairs at every angle, starting in front of it
PRI = 1.6
if Y >= 2:   # a thin plait at the temple, one at sixteen and one each side at seventeen
    for sg in ((1,) if Y == 2 else (1, -1)):
        q0 = np.array([sg * .073, EY + .020, .008]); L = .135 + .02 * (Y - 2); pth = np.array([q0 + [sg * (.010 * math.sin(t * 2.2)), -L * t, .020 * t + .010 * math.sin(t * 3)] for t in np.linspace(0, 1, 60)]); tg_ = unit(np.gradient(pth, axis=0)); sd_ = unit(np.cross(tg_, np.tile([sg, 0, .2], (60, 1)))); ou_ = np.cross(sd_, tg_); w_ = np.interp(np.linspace(0, 1, 60), [0, .1, .85, 1], [.0025, .0042, .0036, .0015])
        for i in range(3): ph = np.linspace(0, L / .024 * 2 * math.pi, 60) + i * 2 * math.pi / 3; v, f = tube(pth + sd_ * (np.sin(ph) * w_)[:, None] + ou_ * (np.sin(2 * ph) * w_ * .55)[:, None], w_, 7, 1.1, (.3, 0, 1)); th = np.tile(np.linspace(0, 2 * math.pi, 7, endpoint=False), 60); finish(f'thin{sg}{i}', v, f, lambda p, k, n: (lambda c, h: (c, h * .3))(*hairpaint(p, k, n, np.arctan2(k[:, 1], k[:, 0]), k[:, 2])), 330, HEAD, 1, np.stack([np.cos(th), np.sin(th), np.repeat(np.linspace(0, L, 60), 7) * 4 + i], 1))
        v, f = tube([pth[50] + (sd_[50] * math.cos(w) + ou_[50] * math.sin(w)) * .0062 + tg_[50] * (w * .0006) for w in np.linspace(0, 2 * math.pi * 4, 48)], .0018, 5); finish(f'tie{sg}', v, f, lambda p, k, n: hide(p, k, 90, '#d2b98c', '#7a5c39') if Y == 2 else hide(p, k, 90, '#b04a24', '#5a1d0d'), 240, HEAD, 0)
    HAIR = [k for k in parts if k not in CLOTH + FUR]
for sg in (1, -1):
    for k in range(14):   # before the ear: short, bent, no two alike
        z0 = .020 + RG.random() * .028; a = np.array([sg * (.0665 - max(0, z0 - .02) * .28), EY + .012 + RG.random() * .014, z0]); L = .035 + RG.random() * .045; c = RG.random() * 6; m = .004 + RG.random() * .005; ribbon([a + [sg * (.004 * math.sin(t * 2.6) + .003), -L * t, m * math.sin(t * 4 + c) - m * math.sin(c) - .014 * t * t] for t in np.linspace(0, 1, 8)], [[sg, .25, .4]] * 8, (.0020 + RG.random() * .0028) * taper(8), sh(), RG.integers(0, 6))
    for k in range(5):   # and what has slid down over the temple
        d = az(sg * (.75 + RG.random() * .5), .50 + RG.random() * .12); p0 = C0 + d * (radius(d) + .002); L = .030 + RG.random() * .022; c = (RG.random() - .3) * .014; ribbon([p0 + np.array([sg * (.020 * t + c * t * t), -L * t, .010 * math.sin(t * 2.4) - .012 * t]) for t in np.linspace(0, 1, 7)], [d] * 7, (.0016 + RG.random() * .0016) * taper(7), sh(), RG.integers(0, 6))
SKV = hA[:, :3]; SKN = normals(SKV, build([1])[0][0]); KS = mu.kdtree.KDTree(len(SKV)); [KS.insert(a, i) for i, a in enumerate(SKV)]; KS.balance()
def clear(P):   # lies on the skin, never in it
    for i, p in enumerate(P):
        for q, k, _ in KS.find_n(p, 1): P[i] = p + SKN[k] * max(0, .0022 + .0016 * i / len(P) - (p - SKV[k]) @ SKN[k])
    return P
for a0, L, bend in ((-.42, .026, -.30), (-.30, .032, -.22), (-.05, .022, .25), (.10, .028, .32), (.24, .020, .18), (.50, .030, .30), (.62, .024, .2)):   # over the forehead, none as low as his eyes
    ridx = front[np.argmin(np.abs(np.arctan2(hp[front, 0], hp[front, 2]) - a0))]; r0 = hp[ridx] + capd[ridx] * .002 + np.array([0, .007, -.003])
    for k in range(5): j = RG.random() - .5; l = L * 1.45 * (.75 + RG.random() * .5); ribbon(clear([r0 + np.array([j * .009 + (bend + j * .3) * l * t * t, .003 * math.sin(t * 2.2) - l * t * t - .1 * l * t, .010 * math.sin(t * 1.7) + .004 * t]) for t in np.linspace(0, 1, 7)]), [capd[ridx]] * 7, (.0016 + RG.random() * .0016) * taper(7), sh(), RG.integers(0, 5))
