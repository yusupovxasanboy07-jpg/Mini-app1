# Builds the narration for one letter: one TTS clip per line (Madina, child-friendly prosody),
# trimmed, joined with the pauses from the letter file, cleaned up, plus a timeline and a
# mouth-movement envelope for the mascot.
# Usage: python3 video/alifbo/voice.py sh        -> video/alifbo/build/sh/{long,short}.{wav,json}
import asyncio, json, os, subprocess, sys, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 48000
FPS = 30
VOICE = 'uz-UZ-MadinaNeural'
CA = '/root/.ccr/ca-bundle.crt'


# The TTS voice does not know the 2026 letters, so it is fed the old spelling;
# a letter said on its own is read by its name (Sha, Cha, ...). The screen keeps the new letters.
import re
NAMES = {'Ş': 'Sha', 'Ç': 'Cha', 'Ö': "O'", 'Ğ': "G'"}
OLD = {'Ş': 'Sh', 'ş': 'sh', 'Ç': 'Ch', 'ç': 'ch', 'Ö': "O'", 'ö': "o'", 'Ğ': "G'", 'ğ': "g'"}


def spoken(text):
    text = re.sub(r"(?<![\w'])([ŞÇÖĞ])(?![\w'])", lambda m: NAMES[m.group(1)], text)
    return ''.join(OLD.get(c, c) for c in text)


def tts_lines(lines, out):
    if os.path.exists(CA):  # the session proxy re-signs TLS
        import certifi
        certifi.where = lambda: CA
    import edge_tts

    async def run():
        for ln in lines:
            p = os.path.join(out, ln['id'] + '.mp3')
            say = ln.get('say') or spoken(ln['text'])
            key = f"{say}|{ln.get('pitch', 25)}|{ln.get('rate', -8)}"
            kp = p + '.key'
            if os.path.exists(p) and os.path.exists(kp) and open(kp).read() == key:
                continue
            print('  tts:', say)
            await edge_tts.Communicate(say, VOICE, rate=f"{ln.get('rate', -8):+d}%",
                                       pitch=f"{ln.get('pitch', 25):+d}Hz").save(p)
            open(kp, 'w').write(key)
    asyncio.run(run())


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def trim(x, db=-42):
    thr = 10 ** (db / 20)
    win = int(SR * .01)
    env = np.sqrt(np.convolve(x * x, np.ones(win) / win, 'same'))
    idx = np.where(env > thr)[0]
    if not len(idx):
        return x
    a, b = max(0, idx[0] - int(SR * .03)), min(len(x), idx[-1] + int(SR * .08))
    y = x[a:b].copy()
    f = int(SR * .01)
    y[:f] *= np.linspace(0, 1, f); y[-f:] *= np.linspace(1, 0, f)
    return y


def write_wav(path, x):
    x = np.clip(x, -1, 1)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


CHAIN = ('highpass=f=85,equalizer=f=280:t=q:w=1.2:g=-2.5,equalizer=f=3200:t=q:w=1:g=2.5,'
         'equalizer=f=9000:t=q:w=1:g=2,acompressor=threshold=-21dB:ratio=3:attack=6:release=90:makeup=2,'
         'aecho=0.85:0.6:23|37:0.10|0.06,alimiter=limit=0.9')


def build(name, ids, data, clips, outdir, lead=3.2, tail=2.5):
    parts, tl, t = [np.zeros(int(SR * lead), np.float32)], [], lead
    lines = {l['id']: l for l in data['lines']}
    for i in ids:
        ln, c = lines[i], clips[i]
        d = len(c) / SR
        tl.append({'id': i, 'scene': ln['scene'], 'text': ln['text'], 'fx': ln.get('fx'), 't0': round(t, 3), 't1': round(t + d, 3)})
        gap = ln.get('gap', .5) if name == 'long' else min(ln.get('gap', .5), 1.0)
        parts += [c, np.zeros(int(SR * gap), np.float32)]
        t += d + gap
    parts.append(np.zeros(int(SR * tail), np.float32))
    x = np.concatenate(parts)
    raw = os.path.join(outdir, f'{name}_raw.wav'); write_wav(raw, x)
    out = os.path.join(outdir, f'{name}.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', CHAIN, '-ar', str(SR), out], check=True)
    y = load(out)
    hop = SR // FPS
    env = [float(np.sqrt(np.mean(y[k:k + hop] ** 2))) for k in range(0, len(y), hop)]
    m = max(env) or 1
    env = [round(min(1, e / m * 1.6), 3) for e in env]
    json.dump({'duration': round(len(y) / SR, 3), 'lines': tl, 'mouth': env},
              open(os.path.join(outdir, f'{name}.json'), 'w'), ensure_ascii=False)
    print(name, round(len(y) / SR, 1), 's')


def main(key):
    data = json.load(open(os.path.join(HERE, 'letters', key + '.json')))
    outdir = os.path.join(HERE, 'build', key); clipdir = os.path.join(outdir, 'clips')
    os.makedirs(clipdir, exist_ok=True)
    tts_lines(data['lines'], clipdir)
    clips = {l['id']: trim(load(os.path.join(clipdir, l['id'] + '.mp3'))) for l in data['lines']}
    build('long', [l['id'] for l in data['lines']], data, clips, outdir)
    build('short', data['short'], data, clips, outdir, lead=0.9, tail=1.5)


if __name__ == '__main__':
    main(sys.argv[1])
