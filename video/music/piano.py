"""Videoga mos fortepiano kuyi (o'zimiz yozgan, mualliflik huquqi muammosi yo'q).
Ishlatish: python video/music/piano.py out.wav [ota|fasl]
Akkordlar sahnalarga moslangan (video/sahna/data/02-ota.js): sekin boşlanadi, oxirida yorug' major bilan tugaydi.
"""
import sys, wave
import numpy as np

SR = 44100
rng = np.random.default_rng(3)

def midi_hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)

def piano(m, length=3.5, vel=0.5):
    """Fortepianoga o'xşaş ton: garmonikalar, yuqorilari tezroq söniydi."""
    f = midi_hz(m); n = int(SR * length); t = np.arange(n) / SR
    out = np.zeros(n)
    for h, a in enumerate([1.0, 0.55, 0.3, 0.18, 0.1, 0.06, 0.03], start=1):
        fh = f * h * (1 + 0.0004 * h * h)  # ozgina noaniqlik — jonli tovuş
        if fh > SR / 2.2: break
        decay = (0.9 + 0.35 * h) * (f / 260) ** 0.35
        out += a * np.sin(2 * np.pi * fh * t + rng.random() * 6.28) * np.exp(-t * decay)
    att = np.minimum(1, t / 0.006)
    hammer = rng.normal(0, 1, n) * np.exp(-t * 90) * 0.04
    return (out * att + hammer) * vel

def pad(ms, length, vel=0.08):
    """Yumşoq fon (torli asbobga öxşaş), sekin kiradi va çiqadi."""
    n = int(SR * length); t = np.arange(n) / SR; out = np.zeros(n)
    for m in ms:
        for det in (-0.12, 0.0, 0.11):
            f = midi_hz(m) * 2 ** (det / 12)
            out += np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)
    env = np.minimum(1, t / 1.2) * np.minimum(1, (length - t) / 1.2).clip(0)
    return out * env * vel / len(ms)

def add(sig, at, pan=0.0):
    i = max(0, int(at * SR)); j = i + len(sig)
    L[i:j] += sig * (1 - pan) ** 0.5; R[i:j] += sig * (1 + pan) ** 0.5

# Notalar: A3=57, C4=60, ...
CH = {
    'Am': [45, 52, 57, 60, 64], 'F': [41, 48, 53, 57, 60], 'C': [36, 43, 48, 52, 55], 'G': [43, 50, 55, 59, 62],
    'Dm': [38, 45, 50, 53, 57], 'E': [40, 47, 52, 56, 59], 'Fmaj7': [41, 48, 52, 57, 60], 'Csus': [36, 43, 48, 53, 55],
}
# (boşlaniş, akkord, uslub, melodiya notalari) — har bir video uçun alohida reja
PLANS = {
  'ota': (35.0, [
    (0.0, 'Am', 'sparse', []), (2.3, 'F', 'sparse', []),
    (4.6, 'C', 'sparse', [67]), (7.0, 'G', 'sparse', [71, 69]),
    (9.4, 'Dm', 'sparse', [69]), (11.4, 'E', 'sparse', [68, 71]),
    (13.4, 'Am', 'flow', [72, 71]), (15.7, 'F', 'flow', [69, 72]),
    (18.0, 'C', 'full', [76, 74, 72]), (20.5, 'G', 'full', [74, 71]),
    (23.0, 'Fmaj7', 'full', [72, 76]), (25.2, 'G', 'full', [74, 79]),
    (27.4, 'C', 'full', [76, 79]), (29.3, 'F', 'full', [77, 76]), (31.2, 'Csus', 'flow', [77]), (32.6, 'C', 'end', [79, 76])]),
  'fasl': (37.0, [
    (0.0, 'Am', 'sparse', []), (2.1, 'F', 'sparse', []),
    (4.2, 'C', 'sparse', [67]), (6.0, 'G', 'sparse', [71]),
    (7.8, 'Am', 'sparse', [72]), (9.6, 'F', 'sparse', [69]),
    (11.4, 'C', 'sparse', [67, 72]), (13.2, 'G', 'sparse', [71]),
    (15.0, 'Dm', 'sparse', [69]), (17.3, 'E', 'sparse', [68, 71]),
    (19.6, 'F', 'flow', [72, 76]), (21.9, 'C', 'flow', [76, 79]),
    (24.2, 'Am', 'full', [76, 72]), (26.8, 'G', 'full', [74, 79]),
    (29.4, 'F', 'full', [77, 76]), (31.3, 'G', 'full', [79, 74]), (33.0, 'Csus', 'flow', [77]), (34.2, 'C', 'end', [79, 76])]),
}
DUR, PLAN = PLANS[sys.argv[2] if len(sys.argv) > 2 else 'ota']
N = int(SR * DUR)
L = np.zeros(N + SR * 6); R = np.zeros_like(L)
for k, (at, name, style, mel) in enumerate(PLAN):
    nxt = PLAN[k + 1][0] if k + 1 < len(PLAN) else DUR
    d = nxt - at; ns = CH[name]
    if style == 'end':
        for i, m in enumerate(ns):  # oxirgi akkord: sekin yoyilib, uzoq yangraydi
            add(piano(m, 7, 0.32), at + i * 0.09, -0.3 + i * 0.15)
        add(piano(ns[0] - 12, 7, 0.25), at, -0.2)
    else:
        seq = [ns[0], ns[1], ns[2], ns[3], ns[4], ns[3], ns[2], ns[1]]
        steps = 4 if style == 'sparse' else 8
        for i in range(steps):
            m = seq[i * (8 // steps)]
            v = (0.26 if style == 'sparse' else 0.22) * (1.15 if i == 0 else 1)
            add(piano(m, 3.2, v), at + i * d / steps + rng.normal(0, 0.006), -0.35 + 0.1 * (i % 4))
        if style != 'sparse':
            add(piano(ns[0] - 12, 4, 0.2), at, -0.25)  # bas
    for i, m in enumerate(mel):
        add(piano(m, 3.5, 0.33 if style != 'sparse' else 0.27), at + i * d / max(1, len(mel)) + 0.02, 0.25)
    if style in ('full', 'end', 'flow') and at >= 15:
        add(pad([ns[2] + 12, ns[3] + 12, ns[4] + 12], d + 1.5 if style != 'end' else 4.0, 0.05 if style == 'flow' else 0.07), at - 0.3)

# Reverb: söniyotgan şovqin bilan konvolyutsiya (zal ovozi)
def reverb(x, secs=2.6, mix=0.32):
    n = int(SR * secs); t = np.arange(n) / SR
    ir = rng.normal(0, 1, n) * np.exp(-t * 3.0); ir[: int(SR * 0.02)] = 0; ir /= np.abs(ir).sum() / 12
    m = len(x) + n - 1; size = 1 << (m - 1).bit_length()
    wet = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[: len(x)]
    return x * (1 - mix) + wet * mix

L, R = reverb(L), reverb(R)
st = np.stack([L, R], 1)[:N]
fade_in = np.minimum(1, np.arange(N) / (SR * 1.0)); fade_out = np.minimum(1, (N - np.arange(N)) / (SR * 3.5))
st *= (fade_in * fade_out)[:, None]
st = st / np.abs(st).max() * 0.85
pcm = (st * 32767).astype('<i2')
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('saved', sys.argv[1], f'{DUR}s')
