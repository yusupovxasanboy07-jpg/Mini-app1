# "Baxt" (3D rasmli versiya) — ovoz: quvnoq ukulele (1-qism) -> yurak urishi -> yomg'ir va g'amgin pianino (2-qism).
# Usage: python3 video/baxt/audio.py   ->  video/baxt/build/mix.wav
# Hamma tovush shu yerda sintez qilinadi (litsenziya muammosi yo'q).
import os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'alifbo'))
from audio import SR, t_, env_ad, pluck_fast, bell, add, f, save, sfx_whoosh

T = dict(shut=6.0, dark=6.6, open=7.1, look=8.3, text=10.4, end=15.5)
N = int(SR * T['end'])
rng = np.random.default_rng(5)


def smooth(x, k):   # oddiy past chastota filtri (tez)
    return np.convolve(x, np.ones(k) / k, 'same')


def strum(chord, t0, buf, g=.32, down=True):
    for i, (n, o) in enumerate(chord if down else chord[::-1]):
        add(buf, pluck_fast(f(n, o), 1.2, .5), t0 + i * .012, g)


def piano(freq, dur=3.):
    t = t_(dur)
    s = sum(np.sin(2 * np.pi * freq * k * t) * (.55 ** k) * np.exp(-t * (.9 + k * .7)) for k in range(1, 6))
    return s * np.minimum(1, t / .004)


def heartbeat():
    t = t_(.35)
    thump = lambda: np.sin(2 * np.pi * np.cumsum(48 + 40 * np.exp(-t * 25)) / SR) * env_ad(len(t), .002, .07)
    out = np.zeros(int(SR * .6)); add(out, thump(), 0, 1); add(out, thump(), .22, .7)
    return out


# ---- 1-qism: quvnoq ukulele (C - G - Am - F), 100 bpm
happy = np.zeros(N)
beat = 60 / 100
prog = [[('C', 4), ('E', 4), ('G', 4), ('C', 5)], [('G', 3), ('D', 4), ('G', 4), ('B', 4)],
        [('A', 3), ('E', 4), ('A', 4), ('C', 5)], [('F', 3), ('C', 4), ('F', 4), ('A', 4)]]
pattern = [(0, 1, .34), (1, 1, .22), (1.5, 0, .2), (2.5, 0, .22), (3, 1, .26), (3.5, 0, .2)]
t = .15
while t < T['shut'] + .3:
    ch = prog[int(t / (4 * beat)) % 4]
    for off, dn, g in pattern:
        if t + off * beat < T['shut'] + .3: strum(ch, t + off * beat, happy, g, bool(dn))
    t += 4 * beat
mel = ['E5', 'G5', 'A5', 'G5', 'E5', 'D5', 'C5', 'D5', 'E5', 'G5', 'C6', 'A5', 'G5', 'E5', 'D5', 'C5']
for i, m in enumerate(mel):
    tt = .15 + 4 * beat * .5 + i * beat
    if tt < T['shut']: add(happy, bell(f(m[:-1], int(m[-1])), 1.0), tt, .22)
k = np.arange(N) / SR
happy *= np.clip((T['shut'] + .35 - k) / .6, 0, 1)            # ko'z yumilganda so'nadi

# ---- 2-qism: g'amgin pianino (Am - F - C - E)
sadm = np.zeros(N)
notes = [('A', 3), ('C', 4), ('E', 4), ('F', 3), ('A', 3), ('C', 4), ('C', 3), ('E', 3), ('G', 3), ('E', 3), ('G#', 3), ('B', 3)]
for i in range(len(notes)):
    tt = T['open'] + .2 + i * .62
    add(sadm, piano(f(*notes[i]), 3.2), tt, .28)
for j, (n, o) in enumerate([('A', 2), ('F', 2), ('C', 2), ('E', 2)]):
    add(sadm, piano(f(n, o), 4.), T['open'] + .2 + j * 1.86, .35)
for n, o in [('A', 2), ('E', 3), ('A', 3), ('C', 4), ('E', 4)]:            # yozuv chiqqanda yakuniy akkord
    add(sadm, piano(f(n, o), 4.), T['text'] + .1, .22)
add(sadm, bell(f('E', 5), 2.), T['text'] + .7, .12)

# ---- effektlar
sfx = np.zeros(N)
eng = (np.sin(2 * np.pi * 52 * k) + .5 * np.sin(2 * np.pi * 104 * k + 1) + .25 * np.sin(2 * np.pi * 156 * k)) * (1 + .15 * np.sin(2 * np.pi * 7 * k))
sfx += eng * .05 * np.where((k > T['shut']) & (k < T['open']), .2, 1)    # dvigatel
road = smooth(rng.uniform(-1, 1, N), 40) * 1.4
sfx += road * .05 * np.where(k < T['dark'], 1, .6)
add(sfx, sfx_whoosh(.5), T['shut'] - .1, .25)
add(sfx, heartbeat(), T['dark'] + .02, .9)
add(sfx, heartbeat(), T['dark'] + .75, .6)
# yomg'ir: xira shovqin + tomchilar
rain = rng.uniform(-1, 1, N); rain = rain - smooth(rain, 6); rain = smooth(rain, 3)
rain *= np.clip((k - T['open'] + .1) / .5, 0, 1)
for i in range(int((T['end'] - T['open']) * 25)):
    d = t_(.02); add(sfx, np.sin(2 * np.pi * rng.uniform(1800, 4200) * d) * env_ad(len(d), .001, .006), T['open'] + rng.uniform(0, T['end'] - T['open']), .05)
sfx += rain * .16
# uzoqdagi momaqaldiroq
d = t_(3.); thunder = smooth(rng.uniform(-1, 1, len(d)), 120) * 6 * env_ad(len(d), .3, 1.1)
add(sfx, thunder, T['look'] - .4, .5)

out = happy * .9 + sadm + sfx
out[k < .4] *= (k[k < .4] / .4)
out *= np.clip((T['end'] - k) / 1.2, 0, 1)
out = out / np.max(np.abs(out)) * .9
os.makedirs(os.path.join(HERE, 'build'), exist_ok=True)
raw = os.path.join(HERE, 'build', 'mix_raw.wav'); save(raw, out)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', str(SR), os.path.join(HERE, 'build', 'mix.wav')], check=True)
print('ok', T['end'])
