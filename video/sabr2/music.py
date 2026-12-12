# Synthesised soundtrack for video/sabr2, timed to the voice timeline.
# Usage: python3 video/sabr2/music.py video/sabr2/timeline.json OUTDIR  -> bed.wav (ducked under voice) + fx.wav
import sys, json, wave, numpy as np
tl = json.load(open(sys.argv[1])); outdir = sys.argv[2]
SR = 44100; END = tl['dur']; N = int((END + .5) * SR)
C = tl['cards']; T = [c['segs'][0][0] - .3 for c in C]
Y, A = C[4]['segs'][0][0], C[4]['segs'][1][0]          # "Yöq," / "Aslida..."
G, D = C[9]['segs'][0][0], C[10]['segs'][0][0]        # "Harakat sendan" / dawn
rng = np.random.default_rng(3)
tt = np.arange(N) / SR

def track(): return np.zeros((2, N))
def env(t0, t1, att, rel):
    e = np.clip((tt - t0) / att, 0, 1) * np.clip((t1 - tt) / rel, 0, 1)
    return e * e * (3 - 2 * e)
def tone(buf, f, t0, t1, amp, att=1.5, rel=1.5, parts=6, tilt=1.7, det=.0022):
    a, b = max(0, int((t0 - .01) * SR)), min(N, int((t1 + .01) * SR)); t = tt[a:b]; e = env(t0, t1, att, rel)[a:b]
    # three slightly detuned voices per channel (soft chorus), slow breathing swell
    swell = 1 + .12 * np.sin(2 * np.pi * .13 * t + f)
    for ch, side in ((0, -1), (1, 1)):
        s = np.zeros(b - a)
        for v, dv in enumerate((-det * 1.6, side * det * .4, det * 1.6)):
            for k in range(1, parts + 1):
                s += np.sin(2 * np.pi * f * k * (1 + dv) * t + k * 1.3 + ch + v * 2.1) / k ** tilt
        buf[ch, a:b] += amp / 1.7 * e * s * swell
def pluck(buf, f, t0, amp, dec=2.2, pan=0):
    a = int(t0 * SR); b = min(N, a + int(4 * SR)); t = tt[a:b] - t0
    s = sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * dec * k ** .7) / k ** 1.4 for k in range(1, 6))
    s *= np.clip(t / .004, 0, 1)
    buf[0, a:b] += amp * s * (1 - pan) ; buf[1, a:b] += amp * s * (1 + pan)
def lowpass(buf, fc):
    F = np.fft.rfft(buf, axis=1); fr = np.fft.rfftfreq(buf.shape[1], 1 / SR)
    return np.fft.irfft(F / np.sqrt(1 + (fr / fc) ** 4), n=buf.shape[1], axis=1)
def reverb(buf, sec=2.8, wet=.3):
    n = int(sec * SR); t = np.arange(n) / SR
    ir = np.stack([rng.standard_normal(n) * np.exp(-t * 6.9 / sec) for _ in range(2)])
    ir = lowpass(ir, 4000); ir /= np.abs(ir).sum(axis=1, keepdims=True) / 8
    L = buf.shape[1] + n; nf = 1 << (L - 1).bit_length()
    wetsig = np.fft.irfft(np.fft.rfft(buf, nf, axis=1) * np.fft.rfft(ir, nf, axis=1), nf, axis=1)[:, :buf.shape[1]]
    return buf * (1 - wet) + wetsig * wet
nt = lambda name: 440 * 2 ** ((dict(C=-9, Cs=-8, D=-7, Ds=-6, E=-5, F=-4, Fs=-3, G=-2, Gs=-1, A=0, As=1, B=2)[name[:-1]] + 12 * (int(name[-1]) - 4)) / 12)
def chord(buf, names, t0, t1, amp, att=1.2, rel=1.2):
    for i, n in enumerate(names): tone(buf, nt(n), t0, t1, amp * (1.3 if i == 0 else 1), att, rel)

# ---------- dark section: 0 .. Y ----------
dark = track()
chord(dark, ['A1', 'A2', 'E3', 'C4'], .2, T[2] + .6, .05, att=2.5)
chord(dark, ['F1', 'F2', 'C3', 'A3'], T[2] - .3, T[3] + .6, .05)
chord(dark, ['E1', 'E2', 'B2', 'Gs3'], T[3] - .3, Y + 2, .055)
dark = lowpass(dark, 900)
# tape stop at Y: playback slows to zero in .55 s
a, L = int(Y * SR), int(.55 * SR); u = np.arange(L) / L
pos = a + np.cumsum((1 - u) ** 1.6)
for ch in range(2):
    dark[ch, a:a + L] = np.interp(pos, np.arange(N), dark[ch]) * (1 - u) ** .5
    dark[ch, a + L:] = 0

# ---------- warm section: A .. end ----------
warm = track()
chord(warm, ['C2', 'G2', 'E3', 'C4'], A + .2, T[5] + .6, .045, att=3)
chord(warm, ['F2', 'C3', 'A3', 'F4'], T[5] - .3, T[6] + .6, .045)
chord(warm, ['A2', 'E3', 'C4', 'E4'], T[6] - .3, T[7] + .6, .045)
mid = (T[7] + T[8]) / 2
chord(warm, ['F2', 'C3', 'A3', 'C4'], T[7] - .3, mid + .6, .045)
chord(warm, ['G2', 'D3', 'B3', 'D4'], mid - .3, T[8] + .6, .045)
chord(warm, ['C2', 'G2', 'E3', 'C4'], T[8] - .3, G + .3, .045)
for i, n in enumerate(['C2', 'G2', 'C3', 'E3', 'G3', 'C4', 'E4']): tone(warm, nt(n), G - 1.6, D + .8, .05 if i else .07, att=1.6, rel=1)
for i, n in enumerate(['C2', 'G2', 'D3', 'E3', 'G3', 'C4', 'D4', 'G4']): tone(warm, nt(n), D - .4, END - .2, .048, att=2, rel=4)
warm = lowpass(warm, 2600)
shine = track()
for n, ph in (('G5', 0), ('C6', 1.3), ('E6', 2.1), ('D6', 2.9)):
    tone(shine, nt(n), D + .5 + ph, END - .2, .012, att=2.5, rel=4, parts=2, det=.004)
shine *= .75 + .25 * np.sin(2 * np.pi * 3.2 * tt)
warm += shine
# soft piano at each card change
def arp(names, t0, amp=.09):
    for i, n in enumerate(names): pluck(warm if t0 > Y else dark2, nt(n), t0 + i * .22, amp, pan=(-.3, .1, .35)[i % 3])
dark2 = track()
arp(['A3'], T[1], .07); arp(['F3'], T[2], .07); arp(['E3'], T[3], .07)
arp(['C4', 'E4', 'G4'], A + .4); arp(['F3', 'A3', 'C4'], T[5]); arp(['A3', 'C4', 'E4'], T[6])
arp(['F3', 'A3', 'C4'], T[7]); arp(['C4', 'E4', 'G4'], T[8]); arp(['C4', 'G4', 'C5', 'E5'], D, .08)
bed = reverb(dark + dark2 + warm, 3.2, .35)

# ---------- fx (not ducked) ----------
fx = track()
# heartbeat, speeding up from card 3 to "Yöq"
t, hb = T[2] + .4, []
while t < Y - .25:
    k = (t - T[2]) / (Y - T[2]); hb.append((t, k)); t += 60 / (62 + 36 * k)
for t0, k in hb:
    for off, g in ((0, 1), (.17, .6)):
        a = int((t0 + off) * SR); b = min(N, a + int(.35 * SR)); x = tt[a:b] - t0 - off
        s = np.sin(2 * np.pi * (38 * x + 30 * (1 - np.exp(-x * 25)) / 25)) * np.exp(-x * 13) * np.clip(x / .005, 0, 1)
        fx[:, a:b] += (.18 + .3 * k) * g * s
# riser on "Balki men xato qilyapmanmi?"
a, b = int(T[3] * SR), int(Y * SR); x = np.clip(tt[a:b] - T[3], 0, None); Lr = Y - T[3]; k = x / Lr
sweep = np.sin(2 * np.pi * 180 * Lr / np.log(5) * (5 ** k - 1)) * k ** 2.2 * .07
noise = np.convolve(rng.standard_normal(b - a), np.ones(6) / 6, 'same') * k ** 3 * .09
fx[0, a:b] += sweep + noise; fx[1, a:b] += sweep - noise * .5
# "Yöq": boom + noise hit + long bell
def boom(t0, amp, f0=58, dec=1.1):
    a = int(t0 * SR); b = min(N, a + int(4 * SR)); x = tt[a:b] - t0
    ph = 2 * np.pi * (28 * x + (f0 - 28) * (1 - np.exp(-x * 4)) / 4)
    s = np.sin(ph) * np.exp(-x / dec) * np.clip(x / .003, 0, 1)
    hit = np.convolve(rng.standard_normal(b - a), np.ones(30) / 30, 'same') * np.exp(-x * 14) * 3
    fx[:, a:b] += amp * (s + hit)
def bell(f, t0, amp):
    a = int(t0 * SR); b = min(N, a + int(6 * SR)); x = tt[a:b] - t0
    for r, d, g in ((1, 4.5, 1), (2.76, 2.6, .5), (5.4, 1.3, .25), (8.93, .7, .12)):
        fx[0, a:b] += amp * g * np.sin(2 * np.pi * f * r * .998 * x) * np.exp(-x / d)
        fx[1, a:b] += amp * g * np.sin(2 * np.pi * f * r * 1.002 * x) * np.exp(-x / d)
boom(Y, .55); bell(nt('E5'), Y + .02, .06)
# swell into "Harakat sendan", soft impact on it
a, b = int((G - 1.8) * SR), int(G * SR); x = (tt[a:b] - (G - 1.8)) / 1.8
sw = np.convolve(rng.standard_normal(b - a), np.ones(3) / 3, 'same') * x ** 3 * .1
fx[0, a:b] += sw; fx[1, a:b] += np.roll(sw, 50)
boom(G, .3, 50, 1.5); bell(nt('C6'), G + .02, .025)
# soft whooshes on the other card changes
for i, t0 in enumerate(T[1:], 1):
    if i in (4, 9): continue
    a = int((t0 - .35) * SR); b = a + int(.7 * SR); x = np.linspace(0, 1, b - a)
    w = np.convolve(rng.standard_normal(b - a), np.ones(12) / 12, 'same') * np.sin(np.pi * x) ** 2 * .05
    fx[0, a:b] += w * (1 - x); fx[1, a:b] += w * x
# ---------- opening hook: hit at 0, riser into the first word, then a pulse until the heartbeat ----------
V0 = C[0]['segs'][0][0]                      # first word
boom(.05, .5, 62, 1.3); bell(nt('A4'), .06, .03)
a0, b0 = int(.25 * SR), int(V0 * SR); k = np.linspace(0, 1, b0 - a0)
rise = np.diff(np.concatenate([[0], rng.standard_normal(b0 - a0)])) * k ** 2.5 * .05
tone_r = np.sin(2 * np.pi * (110 * (V0 - .25) / np.log(4)) * (4 ** k - 1)) * k ** 2 * .05
fx[0, a0:b0] += rise + tone_r; fx[1, a0:b0] += -rise + tone_r
BPM = 80; beat = 60 / BPM; RH_END = T[2] - .15
def kick(t0, amp):
    a = int(t0 * SR); b = min(N, a + int(.45 * SR)); x = tt[a:b] - t0
    s = np.sin(2 * np.pi * (45 * x + 70 * (1 - np.exp(-x * 30)) / 30)) * np.exp(-x * 9) * np.clip(x / .002, 0, 1)
    fx[:, a:b] += amp * s
def snap(t0, amp):
    a = int(t0 * SR); b = min(N, a + int(.25 * SR)); x = tt[a:b] - t0
    nz = np.diff(np.concatenate([[0], rng.standard_normal(b - a)]))
    s = (nz * .6 + np.sin(2 * np.pi * 190 * x) * .5) * np.exp(-x * 22)
    fx[0, a:b] += amp * s; fx[1, a:b] += amp * s * .8
def tick(t0, amp, pan):
    a = int(t0 * SR); b = min(N, a + int(.06 * SR)); x = tt[a:b] - t0
    nz = np.diff(np.diff(np.concatenate([[0, 0], rng.standard_normal(b - a)]))) * np.exp(-x * 90)
    fx[0, a:b] += amp * nz * (1 - pan); fx[1, a:b] += amp * nz * (1 + pan)
BEATS = []
t = V0; n = 0
while t < RH_END:
    k = min(1, (t - V0) / 1.5)                   # fade in over the first bars
    kick(t, .32 * k + .1); BEATS.append(round(t, 3))
    if n % 2 == 1: snap(t, .07 * k)
    tick(t + beat / 2, .018 * k, .4 if n % 2 else -.4)
    t += beat; n += 1
json.dump(BEATS, open(f'{outdir}/beats.json', 'w'))
fx = reverb(fx, 2.4, .25)

def save(buf, name, peak=.9):
    buf = buf * (peak / max(1e-9, np.abs(buf).max()))
    fade = np.clip((END - tt) / 2.5, 0, 1); buf *= fade
    w = wave.open(f'{outdir}/{name}', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(buf.T, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
save(bed, 'bed.wav'); save(fx, 'fx.wav')
print('ok', round(END, 2), 'Y', Y, 'A', A, 'G', G, 'D', D)
