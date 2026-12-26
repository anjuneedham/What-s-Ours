"""Measures what scripts/music-check.mjs rendered: loudness, peaks, tuning, clicks, spectrum, silence, repetition. python3 scripts/music_sum.py OUTDIR [insts sounds takes hour]"""
import sys, json, wave, os, collections
import numpy as np
d = sys.argv[1]; want = sys.argv[2:] or ['insts', 'sounds', 'takes', 'hour']; J = json.load(open(d + '/log.json'))
def read(p):
    w = wave.open(p); x = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2) / 32768; return x, w.getframerate()
def db(v): return 20 * np.log10(max(v, 1e-9))
def kw(x, sr):  # K-weighting, done in the frequency domain
    n = len(x); X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(n, 1 / sr) + 1e-6
    hp = (f / 38) ** 2 / np.sqrt((1 - (f / 38) ** 2) ** 2 + (2 * f / 38) ** 2); sh = 1 + 0.585 / (1 + (1650 / f) ** 4); return np.fft.irfft(X * (hp * sh)[:, None], n, axis=0)
def phone(x, sr):  # roughly what a phone speaker lets through
    X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / sr) + 1e-6; return np.fft.irfft(X * (1 / np.sqrt(1 + (380 / f) ** 6))[:, None], len(x), axis=0)
def lufs(x, sr):
    y = kw(x, sr); w = int(.4 * sr); h = int(.1 * sr); e = np.array([np.sum(np.mean(y[i:i + w] ** 2, 0)) for i in range(0, len(y) - w, h)]); l = -.691 + 10 * np.log10(e + 1e-12); g = e[l > -70]
    if not len(g): return -99, -99, l
    g2 = g[-.691 + 10 * np.log10(g) > -.691 + 10 * np.log10(g.mean()) - 10]; return -.691 + 10 * np.log10(g2.mean()), l.max(), l
def bands(x, sr):
    X = np.abs(np.fft.rfft(x.mean(1))) ** 2; f = np.fft.rfftfreq(len(x), 1 / sr); t = X.sum() + 1e-12; return [100 * X[(f >= a) & (f < b)].sum() / t for a, b in [(0, 60), (60, 200), (200, 500), (500, 2000), (2000, 6000), (6000, 20000)]]
def f0(x, sr, guess):
    m = x.mean(1); a = int(.5 * sr) if len(m) > sr * 1.2 else int(.02 * sr); s = m[a:a + int(sr * .5)]; s = s * np.hanning(len(s)); X = np.fft.rfft(s, len(s) * 8); ac = np.fft.irfft(np.abs(X) ** 2); lo, hi = int(sr / guess / 1.3), int(sr / guess * 1.3) + 2; k = lo + np.argmax(ac[lo:hi]); y0, y1, y2 = ac[k - 1:k + 2]; k = k + .5 * (y0 - y2) / (y0 - 2 * y1 + y2); return sr / k
B = '  <60 60-200 200-500 .5-2k 2-6k  >6k'
if 'insts' in want and 'inst' in J:
    print('%-14s %5s %6s %6s %7s %6s %7s' % ('instrument', 'ms', 'peak', 'lufs', 'cents', 'seam', 'length'), B)
    for k, v in J['inst'].items():
        x, sr = read(f'{d}/inst/{k}.wav'); c = 1200 * np.log2(f0(x, sr, v['hz']) / v['hz']) if v['hz'] else 0; seam = 0
        if v['loop']: a, b = int(v['loop'][0] * sr), min(len(x) - 1, int(v['loop'][1] * sr)); m = x[:, 0]; seam = abs(m[a] - m[b - 1]) / (np.abs(np.diff(m[a - 2000:a + 2000])).max() + 1e-9)
        print('%-14s %5.0f %6.1f %6.1f %7.1f %6.2f %6.1fs' % (k, v['ms'], db(np.abs(x).max()), lufs(x, sr)[1], c, seam, len(x) / sr), ' '.join('%5.0f' % q for q in bands(x, sr)))
if 'sounds' in want and 'sfx' in J:
    print('%-16s %5s %6s %6s %6s' % ('sound', 'ms', 'peak', 'lufs', 'len'), B)
    for k, v in J['sfx'].items(): x, sr = read(f'{d}/sfx/{k}.wav'); print('%-16s %5.0f %6.1f %6.1f %5.1fs' % (k, v['ms'], db(np.abs(x).max()), lufs(np.pad(x, ((0, sr // 2), (0, 0))), sr)[1], len(x) / sr), ' '.join('%5.0f' % q for q in bands(x, sr)))
if 'takes' in want:
    print('%-18s %6s %6s %6s %6s %5s %5s %5s %5s' % ('take', 'peak', 'lufs', 'max', 'phone', 'quiet', 'clip', 'click', 'peakN'), B)
    for k, v in J.items():
        if k in ('inst', 'sfx', 'hour') or not os.path.exists(f'{d}/{k}.wav'): continue
        x, sr = read(f'{d}/{k}.wav'); L, M, l = lufs(x, sr); m = x.mean(1); dd = np.abs(np.diff(m, 2)); loc = np.convolve(dd, np.ones(2000) / 2000, 'same') + 1e-5; click = int(((dd / loc > 60) & (dd > .02)).sum())
        print('%-18s %6.1f %6.1f %6.1f %6.1f %4.0f%% %5d %5d %5d' % (k, db(np.abs(x).max()), L, M, lufs(phone(x, sr), sr)[0], 100 * np.mean(l < -50), (np.abs(x) > .995).sum(), click, v['peak']), ' '.join('%5.0f' % q for q in bands(x, sr)))
if 'hour' in want and 'hour' in J:
    h = J['hour']; r = np.array(h['rms']); print('hour: %d sections, %d notes, peak %d, dropped %d, missed %d, silent %.0f%% of the 15 minutes rendered' % (len(h['log']), h['played'], h['peak'], h['dropped'], h['missed'], 100 * np.mean(r < .003)))
    q = 0; best = 0
    for v in r: q = q + 1 if v < .003 else 0; best = max(best, q)
    N = sorted(h['notes']); G = np.diff([x[0] for x in N]); print('silences over 12 s: %d, longest %d s, together %.0f%% of the hour' % ((G > 12).sum(), G.max(), G[G > 12].sum() / 36)); S = h['log'] + [{'t': 3600}]; sig = []
    for a, b in zip(S, S[1:]): n = [x for x in N if a['t'] - .05 <= x[0] < b['t'] - .05]; sig.append((a['name'], tuple((x[1], round(x[2])) for x in n)))
    c = collections.Counter(sig); print('sections heard more than once, note for note:', sum(v - 1 for v in c.values()), 'of', len(sig)); nm = collections.Counter(a for a, _ in sig); print(nm.most_common(40))
    mel = [x for x in N if x[4] == 'voice']; g = collections.Counter(tuple((m[1], round(m[2])) for m in mel[i:i + 8]) for i in range(len(mel) - 8)); print('8-note melody runs: %d, distinct %.0f%%, most repeated %d times' % (sum(g.values()), 100 * len(g) / sum(g.values()), g.most_common(1)[0][1]))
