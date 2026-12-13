# "Baxşi ota" — 1-sahna ovozi: gaplar + Xorazmona musiqa (dutor, doira) + effektlar.
# Usage: python3 video/xorazm/audio.py
# Kirish: build/src/{ota1,ota2,ota3,qozi4}.wav (ovoz yozuvlari git'ga kirmaydi)
# Chiqish: build/s1.json (vaqtlar, og'iz harakati), build/s1_mix.wav
import json, os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'alifbo'))
from audio import SR, t_, env_ad, pluck_fast, bell, noise, lp, hp, add, f, load, save, sfx_whoosh, sfx_sparkle, sfx_boing, sfx_pop

B = os.path.join(HERE, 'build')
rng = np.random.default_rng(3)


def trim(x, th=.012):
    i = np.where(np.abs(x) > th)[0]
    return x[max(0, i[0] - 600):i[-1] + 1200] if len(i) else x


def level(x, db=-19):
    m = np.abs(x) > .01
    return x * (10 ** (db / 20) / np.sqrt((x[m] ** 2).mean())) if m.any() else x


def tremor(x, fr=5.2, depth=.012, am=.06, seed=0):
    """Keksalik titroği: o'zgaruvchan kechikish (pitch) + amplituda."""
    n = np.arange(len(x)); r = np.random.default_rng(seed)
    k = max(4, len(x) // (SR // 3))
    wob = np.interp(n, np.linspace(0, len(x), k), 1 + .15 * r.standard_normal(k))
    ph = np.cumsum(2 * np.pi * fr * wob / SR)
    d = depth * SR / (2 * np.pi * fr) * (1 + np.sin(ph)) + 2
    idx = n - d; i0 = np.clip(np.floor(idx).astype(int), 0, len(x) - 2); fr_ = idx - np.floor(idx)
    return (x[i0] * (1 - fr_) + x[i0 + 1] * fr_) * (1 + am * np.sin(ph + .7))


# ------------------------------------------------------------ timeline
ota = [tremor(level(trim(load(os.path.join(B, 'src', f'ota{i}.wav')))), seed=i) for i in (1, 2, 3)]
qozi = level(trim(load(os.path.join(B, 'src', 'qozi4.wav'))), -18)

T = {}
T['l1'] = 1.6                                   # "Hov, sehrli qo'nmi!"
l1e = T['l1'] + len(ota[0]) / SR
T['wobble'] = l1e + .25                         # qo'n chayqaladi
T['crack'] = T['wobble'] + 1.35                 # "ŞARAQ!"
T['fly'] = T['crack'] + .15                     # Ö uchib chiqadi
T['land'] = T['crack'] + 1.15                   # Ö yerga "DUM!"
T['l2'] = T['land'] + .35                       # "Boy-boy! Ö harfi!"
l2e = T['l2'] + len(ota[1]) / SR
T['l3'] = l2e + .45                             # "Adabiy tildagi ... bera gal!"
l3e = T['l3'] + len(ota[2]) / SR
T['lamb'] = l3e + .15                           # qo'zichoq sakrab keladi
T['l4'] = T['lamb'] + 1.0                       # "Ma-a-a! Novi bo akan yana, ota?!"
l4e = T['l4'] + len(qozi) / SR
DUR = l4e + 2.6
T['end'] = l4e + .5

N = int(DUR * SR)
v_ota, v_qozi = np.zeros(N), np.zeros(N)
add(v_ota, ota[0], T['l1']); add(v_ota, ota[1], T['l2']); add(v_ota, ota[2], T['l3']); add(v_qozi, qozi, T['l4'])


def mouth(v):
    k = SR // 30; m = np.sqrt(np.add.reduceat(v ** 2, np.arange(0, len(v), k)) / k)
    m = np.minimum(1, m / .12); return [round(float(a), 3) for a in m]


# ------------------------------------------------------------ music: lazgi ruhidagi dutor + doira
def dutor(freq, dur, g=1.):
    # ikki torli dutor: uzilgan tor + biroz "jiz" (tebranuvchi harmonikalar)
    t = t_(dur)
    s = sum(np.sin(2 * np.pi * freq * k * t * (1 + .0015 * k)) * (.75 ** k) * np.exp(-t * (1.8 + k * 1.1)) for k in range(1, 8))
    return s * np.minimum(1, t / .004) * g


def doira(kind):
    if kind == 'dum':
        t = t_(.35); fr = 70 + 60 * np.exp(-t * 25)
        return np.sin(2 * np.pi * np.cumsum(fr) / SR) * env_ad(len(t), .002, .16) + .25 * lp(noise(.35), .1) * env_ad(len(t), .001, .03)
    if kind == 'tak':
        x = hp(noise(.12), .35) * env_ad(int(SR * .12), .001, .035)
        t = t_(.12); return x * .9 + .3 * np.sin(2 * np.pi * 420 * t) * env_ad(len(t), .001, .03)
    x = hp(noise(.25), .6) * env_ad(int(SR * .25), .002, .09)   # zang (jingles)
    return x * .45


def music(start, dur, bpm=126):
    """6/8 lazgi ritmi, D hijoz (D Eb F# G A Bb C) ohang, dutor bo'g'ini."""
    out = np.zeros(N); e = 60 / bpm / 2          # sakkizlik nota davomiyligi
    pat = ['dum', None, 'tak', 'tak', 'dum', 'tak']
    mel = [('D', 5), ('Eb', 5), ('F#', 5), ('G', 5), ('A', 5), ('G', 5), ('F#', 5), ('Eb', 5), ('D', 5), None, ('A', 4), ('D', 5)]
    nt = {'Eb': 'D#', 'Bb': 'A#'}
    i, t = 0, start
    while t < start + dur:
        bar = i // 6
        k = pat[i % 6]
        if k: add(out, doira(k), t, .55 if k == 'dum' else .32)
        if i % 3 == 0: add(out, doira('zang'), t + e * .5, .25)
        if i % 6 == 0:  # dutor bo'g'ini (D + A)
            add(out, dutor(f('D', 3), 1.4), t, .35); add(out, dutor(f('A', 3), 1.4), t + .01, .22)
        m = mel[(i // 2) % len(mel)] if i % 2 == 0 and bar % 4 != 3 else None
        if m: add(out, dutor(f(nt.get(m[0], m[0]), m[1] - 1), .7), t, .3)
        i += 1; t += e
    return out


def shimmer(d):
    """Sehrli qo'nning tovushi: yumshoq qo'ng'iroqlar to'lqini."""
    out = np.zeros(int(SR * d)); notes = [('D', 6), ('F#', 6), ('A', 6), ('D', 7), ('A', 6), ('F#', 6)]
    for k in range(int(d / .18)):
        n, o = notes[k % len(notes)]; add(out, bell(f(n, o), 1.0), k * .18, .18 + .1 * np.sin(k))
    return out


def crack():
    d = .9; t = t_(d)
    boom = np.sin(2 * np.pi * np.cumsum(55 + 90 * np.exp(-t * 14)) / SR) * env_ad(len(t), .002, .35)
    snap = hp(noise(d), .4) * env_ad(len(t), .0005, .06)
    crunch = np.zeros(len(t))
    for k in range(9): add(crunch, hp(noise(.05), .3) * env_ad(int(SR * .05), .001, .015), .02 + k * .035 + rng.uniform(0, .02), .6)
    return boom * 1.2 + snap * .9 + crunch * .7


def knock():
    t = t_(.18); return np.sin(2 * np.pi * np.cumsum(150 + 80 * np.exp(-t * 30)) / SR) * env_ad(len(t), .001, .05)


def land():
    t = t_(1.2)
    boom = np.sin(2 * np.pi * np.cumsum(45 + 70 * np.exp(-t * 10)) / SR) * env_ad(len(t), .002, .45)
    return boom * 1.4 + .35 * lp(noise(1.2), .05) * env_ad(len(t), .002, .2)


def chirp():
    """Qushcha chug'urlashi (boshlanishdagi tong muhiti)."""
    out = np.zeros(int(SR * .5))
    for k in range(rng.integers(2, 5)):
        d = rng.uniform(.04, .08); t = t_(d); f0 = rng.uniform(3200, 4600)
        tone = np.sin(2 * np.pi * np.cumsum(f0 + 1600 * np.sin(np.pi * t / d) * rng.choice([-1, 1])) / SR)
        add(out, tone * env_ad(len(t), .005, d * .6), k * rng.uniform(.07, .11), .5)
    return out


def cluck():
    """Tovuq "qaq-qaq": qisqa burunli tovush + shovqin."""
    d = .13; t = t_(d); f0 = rng.uniform(520, 640)
    tone = np.sign(np.sin(2 * np.pi * np.cumsum(f0 * (1 + .5 * np.exp(-t * 30))) / SR)) * .4
    return lp(tone + .3 * noise(d), .25) * env_ad(len(t), .003, .07)


def steps(d, rate=14):
    out = np.zeros(int(SR * d))
    for k in range(int(d * rate)): add(out, lp(noise(.03), .2) * env_ad(int(SR * .03), .001, .012), k / rate, .5)
    return out


sfx = np.zeros(N)
for k in range(6): add(sfx, chirp(), .15 + k * .28 + rng.uniform(0, .1), .18)
add(sfx, sfx_whoosh(1.2), .3, .25)                      # kamera pastga tushadi
add(sfx, steps(1.25), T['end'] + .05, .5)              # tovuq yugurib o'tadi
for k in range(5): add(sfx, cluck(), T['end'] + .1 + k * .22, .55)
add(sfx, shimmer(T['crack'] - .2), .1, .55)
for k in range(4): add(sfx, knock(), T['wobble'] + k * .32, .5)
add(sfx, crack(), T['crack'], 1.0)
add(sfx, sfx_whoosh(.9), T['fly'], .8)
add(sfx, sfx_sparkle(), T['fly'] + .3, .5)
add(sfx, land(), T['land'], 1.0)
add(sfx, sfx_sparkle(), T['land'] + .05, .45)
add(sfx, sfx_boing(), T['lamb'], .55); add(sfx, sfx_boing(), T['lamb'] + .45, .45)
add(sfx, sfx_pop(), T['end'], .5)

mus = np.zeros(N)
intro = np.zeros(N)
add(intro, dutor(f('D', 3), 3.0), .05, .25); add(intro, dutor(f('A', 3), 3.0), .07, .15)  # sirli boshlanish
mus += intro
mus += music(T['land'] - .05, DUR - T['land'])

voice = v_ota * 1.05 + v_qozi
talk = lp(np.minimum(1, np.abs(voice) * 6), .0008)
talk = np.minimum(1, lp(talk, .0004) * 2.5)
fade = np.minimum(1, (N - np.arange(N)) / (SR * 1.6))
out = voice + mus * (.55 - .4 * talk) * fade + sfx * .5 * (1 - .55 * talk)
out = out / (np.max(np.abs(out)) + 1e-9) * .89
raw = os.path.join(B, 's1_mix_raw.wav'); save(raw, out)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9', '-ar', str(SR), os.path.join(B, 's1_mix.wav')], check=True)
lines = [{'id': 'l1', 'who': 'ota', 't0': T['l1'], 't1': l1e, 'text': "Hov, sehrli qo'nmi!"},
         {'id': 'l2', 'who': 'ota', 't0': T['l2'], 't1': l2e, 'text': 'Boy-boy! Ö harfi!'},
         {'id': 'l3', 'who': 'ota', 't0': T['l3'], 't1': l3e, 'text': "Adabiy tildagi yangi harflardan Xorazmça sözlar, Baxşi otadan! Xorazm şevasi qızıq bölsa, bera gal!"},
         {'id': 'l4', 'who': 'qozi', 't0': T['l4'], 't1': l4e, 'text': 'Ma-a-a! Novi bo akan yana, ota?!'}]
json.dump({'duration': round(DUR, 3), 'T': {k: round(v, 3) for k, v in T.items()}, 'lines': lines,
           'mouth': {'ota': mouth(v_ota), 'qozi': mouth(v_qozi)}}, open(os.path.join(B, 's1.json'), 'w'))
print('s1', round(DUR, 2), {k: round(v, 2) for k, v in T.items()})
