# Per-sentence "tone" processing of the voice: level, space (reverb), softness, echo on "Yöq".
import sys, json, wave, numpy as np
src, tlf, dst = sys.argv[1:4]
w = wave.open(src); SR = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(float) / 32768; w.close()
tl = json.load(open(tlf)); C = tl['cards']; N = len(x); tt = np.arange(N) / SR
rng = np.random.default_rng(5)
#            gain dB, reverb send, softness(0..1)
STYLE = [(0, .05, 0), (0, .08, 0), (-1, .10, .15), (-2, .16, .45), (2, .10, 0), (0, .18, 0),
         (0, .16, 0), (0, .12, 0), (.5, .16, 0), (1.5, .32, 0), (0, .20, 0), (-1, .05, 0)]
def curve(vals):
    """piecewise-constant per card with 120 ms smooth ramps"""
    c = np.full(N, vals[0], float)
    for i in range(1, len(C)):
        t0 = C[i]['segs'][0][0] - .25; a = int(t0 * SR); r = int(.12 * SR)
        c[a:a + r] = np.linspace(c[a - 1], vals[i], r); c[a + r:] = vals[i]
    return c
gain = 10 ** (curve([s[0] for s in STYLE]) / 20); send = curve([s[1] for s in STYLE]); soft = curve([s[2] for s in STYLE])
def lowpass(sig, fc):
    F = np.fft.rfft(sig); fr = np.fft.rfftfreq(len(sig), 1 / SR); return np.fft.irfft(F / np.sqrt(1 + (fr / fc) ** 4), n=len(sig))
dry = x * gain
dry = dry * (1 - soft) + lowpass(dry, 3500) * soft * 1.15        # softer, more inward
# plate-like reverb: pre-delay 35 ms, 2.6 s decay, darkened tail, stereo
def ir(sec, pre=.035):
    n = int(sec * SR); t = np.arange(n) / SR
    out = []
    for _ in range(2):
        s = rng.standard_normal(n) * np.exp(-t * 6.9 / sec); s = lowpass(s, 5500)
        s[:int(pre * SR)] = 0; out.append(s / np.sqrt((s ** 2).sum()))
    return out
def conv(sig, h):
    L = len(sig) + len(h); nf = 1 << (L - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(sig, nf) * np.fft.rfft(h, nf), nf)[:len(sig)]
hL, hR = ir(2.6)
wetin = lowpass(dry * send, 7000)
wet = [conv(wetin, hL) * .55, conv(wetin, hR) * .55]
# "Yöq,": slap echoes ringing into the freeze
a, b = C[4]['segs'][0]; seg = np.zeros(N); i0, i1 = int(a * SR), int(b * SR); seg[i0:i1] = dry[i0:i1]
echo = np.zeros((2, N))
for k, (d, g) in enumerate([(.28, .45), (.56, .28), (.84, .17), (1.12, .1)]):
    sh = int(d * SR); e = lowpass(np.roll(seg, sh), 3000 - k * 500) * g
    echo[k % 2] += e; echo[(k + 1) % 2] += e * .5
echo[0] += conv(echo[0], hL) * .6; echo[1] += conv(echo[1], hR) * .6
L = dry + wet[0] + echo[0]; R = dry + wet[1] + echo[1]
y = np.stack([L, R]); y *= .89 / np.abs(y).max()
w = wave.open(dst, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((np.clip(y.T, -1, 1) * 32767).astype(np.int16).tobytes()); w.close(); print('ok')
