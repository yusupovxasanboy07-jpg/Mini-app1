# Music bed + sound effects + final mix for one letter video.
# Usage: python3 video/alifbo/audio.py sh   (run voice.py first)
# Everything is synthesised here (no samples), so there is nothing to license.
import json, os, subprocess, sys, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 48000
rng = np.random.default_rng(7)


def t_(d):
    return np.arange(int(SR * d)) / SR


def env_ad(n, a=.005, d=.3):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / d)


def pluck(freq, dur, bright=.5):
    """Karplus-Strong string (ukulele-ish)."""
    n, p = int(SR * dur), max(2, int(SR / freq))
    buf = rng.uniform(-1, 1, p) * .5
    out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = (buf[i % p] * bright + buf[(i + 1) % p] * (1 - bright)) * .996
    return out


def pluck_fast(freq, dur, decay=.6):
    # cheap pluck: a few harmonics with fast decay
    t = t_(dur)
    s = sum(np.sin(2 * np.pi * freq * k * t) * (.7 ** k) * np.exp(-t * (2.5 + k * 1.6) / decay) for k in range(1, 6))
    return s * np.minimum(1, t / .003)


def bell(freq, dur=1.2):
    t = t_(dur)
    s = np.sin(2 * np.pi * freq * t) + .35 * np.sin(2 * np.pi * freq * 2.76 * t) * np.exp(-t * 6) + .2 * np.sin(2 * np.pi * freq * 5.4 * t) * np.exp(-t * 10)
    return s * env_ad(len(t), .002, .45)


def noise(d):
    return rng.uniform(-1, 1, int(SR * d))


def lp(x, a):
    y = np.empty_like(x); acc = 0.
    for i, v in enumerate(x):
        acc += a * (v - acc); y[i] = acc
    return y


def hp(x, a):
    return x - lp(x, a)


def add(buf, sig, t, g=1.):
    i = int(t * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[:j - i] * g


NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}


def f(name, octv):
    return NOTE[name] * 2 ** (octv - 4)


# ---------------------------------------------------------------- music bed
CHORDS = [('C', ['C', 'E', 'G']), ('G', ['G', 'B', 'D']), ('A', ['A', 'C', 'E']), ('F', ['F', 'A', 'C'])]
MELODY = [  # (beat, note, octave) over 4 bars, cheerful pentatonic hook
    (0, 'E', 5), (1, 'G', 5), (2, 'A', 5), (3, 'G', 5), (4, 'D', 5), (5, 'E', 5), (6, 'D', 5), (7.5, 'B', 4),
    (8, 'C', 5), (9, 'E', 5), (10, 'A', 5), (11, 'G', 5), (12, 'F', 5), (13, 'E', 5), (14, 'D', 5), (15, 'C', 5)]


def music(dur, bpm=112):
    beat = 60 / bpm
    L = int(SR * (dur + 2))
    mus, drums = np.zeros(L), np.zeros(L)
    kick = np.sin(2 * np.pi * np.cumsum(np.linspace(150, 45, int(SR * .25))) / SR) * env_ad(int(SR * .25), .002, .09)
    shaker = hp(noise(.06), .5) * env_ad(int(SR * .06), .004, .018)
    clap = sum(np.roll(hp(noise(.18), .25) * env_ad(int(SR * .18), .001, .05), int(SR * k * .011)) for k in range(3)) / 2
    cache = {}
    nb = int(dur / beat) + 1
    for b in range(nb):
        t = b * beat
        bar = b // 4
        name, tri = CHORDS[bar % 4]
        # ukulele strum on every beat, down-up feel
        for k, n in enumerate(tri + [tri[0]]):
            o = 4 if k < 3 else 5
            key = (n, o)
            if key not in cache:
                cache[key] = pluck_fast(f(n, o), 1.0, .5)
            add(mus, cache[key], t + k * .012, .16 if b % 2 == 0 else .1)
        if b % 2 == 1:  # off-beat up-strum
            for k, n in enumerate(reversed(tri)):
                add(mus, cache[(n, 4)], t + beat / 2 + k * .01, .07)
        # bass
        if b % 2 == 0:
            tb = t_(beat * 1.8)
            bs = np.sin(2 * np.pi * f(name if name != 'A' else 'A', 2) * tb) * env_ad(len(tb), .01, .5)
            add(mus, bs, t, .28)
        # drums
        if b % 4 in (0, 2):
            add(drums, kick, t, .55)
        if b % 4 in (1, 3):
            add(drums, clap, t, .16)
        add(drums, shaker, t + beat / 2, .1); add(drums, shaker, t, .06)
        # glockenspiel melody every other 4-bar phrase
        phrase = (b // 16) % 2
        if phrase == 0:
            for (mb, n, o) in MELODY:
                if int(mb) == b % 16:
                    add(mus, bell(f(n, o)), t + (mb - int(mb)) * beat, .12)
    out = mus + drums
    return out[:int(SR * dur)]


# ---------------------------------------------------------------- sound effects
def sfx_pop():
    t = t_(.12)
    return np.sin(2 * np.pi * np.cumsum(np.linspace(380, 900, len(t))) / SR) * env_ad(len(t), .001, .035)


def sfx_whoosh(d=.55):
    x = noise(d)
    e = np.sin(np.linspace(0, np.pi, len(x))) ** 2
    out, acc = np.zeros_like(x), 0.
    for i, v in enumerate(x):
        a = .02 + .25 * e[i]
        acc += a * (v - acc); out[i] = acc
    return out * e * 1.6


def sfx_sparkle():
    out = np.zeros(int(SR * 1.2))
    for k, (n, o) in enumerate([('C', 6), ('E', 6), ('G', 6), ('C', 7), ('E', 7)]):
        add(out, bell(f(n, o), .8), k * .06, .5)
    return out


def sfx_ding():
    return bell(f('E', 6), 1.0) + .6 * bell(f('B', 6), 1.0)


def sfx_roar():
    d = 1.1; t = t_(d)
    n = lp(noise(d), .08)
    am = 1 + .6 * np.sin(2 * np.pi * 28 * t)
    low = np.sin(2 * np.pi * (70 + 15 * np.sin(2 * np.pi * 3 * t)) * t)
    e = np.minimum(1, t / .12) * np.exp(-np.maximum(0, t - .5) * 4)
    return (n * 2.2 * am + low * .5) * e


def sfx_squeak():
    t = t_(.35)
    return np.sin(2 * np.pi * np.cumsum(np.linspace(700, 1400, len(t)) + 60 * np.sin(2 * np.pi * 18 * t)) / SR) * env_ad(len(t), .01, .15)


def sfx_boing():
    t = t_(.5)
    fr = 180 + 220 * np.exp(-t * 9) * (1 + .5 * np.sin(2 * np.pi * 14 * t))
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * env_ad(len(t), .002, .18)


def sfx_drumroll(d):
    out = np.zeros(int(SR * d))
    sn = hp(noise(.08), .3) * env_ad(int(SR * .08), .001, .03)
    k, t = 0, 0.
    while t < d:
        add(out, sn, t, .25 + .5 * t / d)
        t += .055 - .015 * t / d
    return out


def sfx_scribble(d):
    x = hp(noise(d), .15)
    t = t_(d)
    return x * (.5 + .5 * np.abs(np.sin(2 * np.pi * 5 * t))) * .35


def sfx_tada():
    out = np.zeros(int(SR * 1.6))
    for k, (n, o) in enumerate([('C', 5), ('E', 5), ('G', 5)]):
        add(out, pluck_fast(f(n, o), 1.2, .9), k * .07, .5)
    for n, o in [('C', 5), ('E', 5), ('G', 5), ('C', 6)]:
        add(out, pluck_fast(f(n, o), 1.4, 1.2), .3, .35)
    add(out, sfx_sparkle(), .3, .5)
    return out


def events(tl):
    """Sound effects keyed to the narration timeline (the page uses the same timeline for visuals)."""
    by = {l['id']: l for l in tl['lines']}
    ev, seen = [], set()
    for l in tl['lines']:
        if l['scene'] not in seen:
            seen.add(l['scene'])
            if l['scene'] != 'intro':
                ev.append((l['t0'] - .45, 'whoosh', .5))
    def at(i, key='t0', d=0.):
        return by[i][key] + d if i in by else None
    plan = [
        ('l1', 't1', .05, 'pop', .9), ('l1', 't1', .1, 'sparkle', .45), ('l5', 't0', 0, 'sparkle', .5),
        ('l3', 't1', .15, 'boing', .35), ('l4', 't1', .15, 'boing', .35),
        ('w1b', 't0', -.05, 'pop', .8), ('w1b', 't0', 0, 'sparkle', .35), ('w1d', 't0', 0, 'roar', .55),
        ('w2b', 't0', -.05, 'pop', .8), ('w2b', 't0', 0, 'sparkle', .35), ('w2c', 't0', .1, 'squeak', .25), ('w2c', 't0', .8, 'squeak', .22), ('w2c', 't0', 1.5, 'squeak', .25),
        ('w3b', 't0', -.05, 'pop', .8), ('w3b', 't0', 0, 'sparkle', .35),
        ('g3', 't0', -.05, 'ding', .5), ('g3', 't0', .25, 'ding', .45), ('g3', 't0', .5, 'ding', .45), ('g3', 't0', .9, 'sparkle', .45),
        ('s4', 't0', 0, 'sparkle', .45),
        ('r2', 't0', -.05, 'pop', .7), ('r3', 't0', -.05, 'pop', .7), ('r4', 't0', -.05, 'pop', .7),
        ('o1', 't0', 0, 'tada', .55),
    ]
    for i, key, d, name, g in plan:
        tt = at(i, key, d)
        if tt is not None:
            ev.append((tt, name, g))
    if 'g2' in by and 'g3' in by:
        ev.append((by['g2']['t1'] + .1, ('drumroll', by['g3']['t0'] - by['g2']['t1'] - .2), .45))
    if 's2' in by:
        ev.append((by['s2']['t0'], ('scribble', 2.4), .35))
    if 's3' in by:
        ev.append((by['s3']['t0'] + .6, ('scribble', .9), .35))
    return ev


SFX = {'pop': sfx_pop, 'whoosh': sfx_whoosh, 'sparkle': sfx_sparkle, 'ding': sfx_ding, 'roar': sfx_roar,
       'squeak': sfx_squeak, 'boing': sfx_boing, 'tada': sfx_tada}


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def save(path, x):
    x = np.clip(x, -1, 1)
    st = np.stack([x, x], 1)
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((st * 32767).astype(np.int16).tobytes())


def mix(key, name):
    d = os.path.join(HERE, 'build', key)
    tl = json.load(open(os.path.join(d, f'{name}.json')))
    voice = load(os.path.join(d, f'{name}.wav'))
    dur = tl['duration']
    L = len(voice)
    bed = music(dur)[:L]
    bed = np.pad(bed, (0, L - len(bed)))
    # duck the music under the voice (smooth envelope from the mouth curve)
    env = np.repeat(np.array(tl['mouth']), SR // 30)[:L]
    env = np.pad(env, (0, L - len(env)))
    talk = lp(np.minimum(1, env * 3), .0006)
    gain = .34 - .27 * talk
    fade = np.minimum(1, np.arange(L) / (SR * .4)) * np.minimum(1, (L - np.arange(L)) / (SR * 2.0))
    sfx = np.zeros(L)
    for t, what, g in events(tl):
        sig = SFX[what]() if isinstance(what, str) else (sfx_drumroll if what[0] == 'drumroll' else sfx_scribble)(max(.3, what[1]))
        add(sfx, sig, max(0, t), g)
    out = voice * 1.0 + bed * gain * fade * .55 + sfx * .34 * (1 - .65 * talk)
    out = out / (np.max(np.abs(out)) + 1e-9) * .89
    raw = os.path.join(d, f'{name}_mix_raw.wav'); save(raw, out)
    final = os.path.join(d, f'{name}_mix.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', 'loudnorm=I=-15:TP=-1.5:LRA=9', '-ar', str(SR), final], check=True)
    json.dump([[round(t, 3), w if isinstance(w, str) else w[0]] for t, w, g in events(tl)], open(os.path.join(d, f'{name}_sfx.json'), 'w'))
    print('mixed', final)


if __name__ == '__main__':
    for n in ('long', 'short'):
        mix(sys.argv[1], n)
