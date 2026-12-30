"""Musiques du menu : partitions originales, jouées par la banque d'instruments FluidR3 (voir LISEZMOI.md).
python musique.py [samba|funk|arcade] : écrit out/<nom>.wav (une boucle), out/<nom>.mp3 (à écouter) et out/<nom>-boucle.mp3 (pour le jeu)."""
import sys, os, random, subprocess, json
import numpy as np, soundfile as sf, mido
from scipy.signal import butter, sosfilt

SF2, SR = os.environ.get('SF2', '/usr/share/sounds/sf2/FluidR3_GM.sf2'), 44100
NOTE = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def n(s):  # « F#5 » -> 78
    return NOTE[s[0]] + s.count('#') - s.count('b') + 12 * (int(s[-1]) + 1)
QUAL = {'': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'm7': [0, 3, 7, 10], 'M7': [0, 4, 7, 11], '6': [0, 4, 7, 9], '9': [0, 4, 10, 14], 'm9': [0, 3, 10, 14], '69': [0, 4, 9, 14], 'sus': [0, 5, 7, 10], '7#9': [0, 4, 10, 15]}
def chord(c):  # « F#m7 » -> (fondamentale, notes)
    k = 2 if len(c) > 1 and c[1] in '#b' else 1
    return NOTE[c[0]] + c[:k].count('#') - c[1:k].count('b'), QUAL[c[k:]]
def voicing(c, low, k=4):  # accord serré au-dessus de « low »
    r, q = chord(c); out = sorted(low + (r + i - low) % 12 for i in q[-k:] if True); return out

class Piece:
    def __init__(s, bpm, bars, swing=0.0, seed=7):
        s.bpm, s.bars, s.swing, s.r, s.parts = bpm, bars, swing, random.Random(seed), {}
        s.step = 60 / bpm / 4
    def part(s, name, prog, gain, pan=0, rev=0.2, hp=0, lp=0, drums=False):
        s.parts[name] = dict(prog=prog, gain=gain, pan=pan, rev=rev, hp=hp, lp=lp, drums=drums, ev=[])
    def add(s, name, bar, at, dur, notes, vel, tight=0.004, strum=0.0):
        t = (bar * 16 + at + (s.swing if int(at) % 2 else 0)) * s.step
        for i, p in enumerate(notes if isinstance(notes, (list, tuple)) else [notes]):
            p = n(p) if isinstance(p, str) else p
            s.parts[name]['ev'].append((max(0, t + s.r.uniform(-tight, tight) + i * strum), dur * s.step * 0.94, p, max(1, min(127, int(vel + s.r.uniform(-6, 6))))))
    def line(s, name, bar, text, vel=96, up=0):  # « 0:A4/3 3:C5/3 » : départ:note/durée, en doubles croches
        for w in text.split():
            at, x = w.split(':'); p, d = x.split('/'); at, d = float(at), float(d)
            s.add(name, bar, at, d, n(p) + up, vel + (6 if at % 4 == 0 else 0))
    def hits(s, name, bar, pat, note, vel, soft=0.5):  # X accent, x normal, o fantôme
        for i, c in enumerate(pat):
            if c != '.': s.add(name, bar, i, 1, note, vel * {'X': 1.2, 'x': 1, 'o': soft}[c], 0.003)

    def stem(s, name, loops=3):
        q = s.parts[name]
        if q['prog'] == 'puce': x = chip(s, q, loops)
        else:
            mid = mido.MidiFile(ticks_per_beat=960); tr = mido.MidiTrack(); mid.tracks.append(tr); ch = 9 if q['drums'] else 0
            tr.append(mido.MetaMessage('set_tempo', tempo=500000)); tr.append(mido.Message('program_change', channel=ch, program=q['prog']))
            tr.append(mido.Message('control_change', channel=ch, control=91, value=0)); L = s.bars * 16 * s.step; ev = []
            for k in range(loops):
                for t, d, p, v in q['ev']: ev += [(t + k * L, 1, p, v), (t + k * L + d, 0, p, 0)]
            ev.sort(); last = 0
            for t, on, p, v in ev:
                tk = round(t * 1920); tr.append(mido.Message('note_on' if on else 'note_off', channel=ch, note=p, velocity=v, time=tk - last)); last = tk
            f = f'tmp/{name}'; mid.save(f + '.mid')
            subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.7', '-r', str(SR), '-F', f + '.wav', SF2, f + '.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            x = sf.read(f + '.wav')[0]
        N = int(round(loops * s.bars * 16 * s.step * SR)); x = np.vstack([x, np.zeros((max(0, N - len(x)), 2))])[:N]
        if q['hp']: x = sosfilt(butter(2, q['hp'], 'high', fs=SR, output='sos'), x, axis=0)
        if q['lp']: x = sosfilt(butter(2, q['lp'], 'low', fs=SR, output='sos'), x, axis=0)
        e = np.sqrt(np.mean(x[np.abs(x).max(axis=1) > 1e-3] ** 2)) if x.any() else 1; x = x / e * 0.1 * 10 ** (q['gain'] / 20)
        a = (q['pan'] + 1) * np.pi / 4; return x * [np.cos(a) * 1.414, np.sin(a) * 1.414]

def chip(s, q, loops):  # voix de console : onde carrée ou triangle, léger vibrato
    L = s.bars * 16 * s.step; x = np.zeros(int((loops * L + 1) * SR))
    for t, d, p, v in q['ev']:
        m = int((d + 0.05) * SR); u = np.arange(m) / SR; f = 440 * 2 ** ((p - 69) / 12) * (1 + 0.004 * np.sin(2 * np.pi * 5.5 * u) * np.clip(u * 5 - 0.8, 0, 1)); ph = np.cumsum(f) / SR
        w = np.zeros(m); k = 1
        while k * f[0] < 13000 and k < 60:  # somme d'harmoniques : pas de repliement
            a = np.sin(np.pi * k * q.get('duty', 0.25)) / k if q.get('duty', 0.25) else (k % 2) * (-1) ** (k // 2) / k ** 2; w += a * np.sin(2 * np.pi * k * ph) if q.get('duty', 0.25) == 0 else a * np.cos(2 * np.pi * k * ph); k += 1
        w *= np.minimum(1, u / 0.003) * (0.45 + 0.55 * np.exp(-u * q.get('dec', 6))) * np.clip((d + 0.03 - u) / 0.03, 0, 1) * v / 127
        for j in range(loops): i = int((t + j * L) * SR); x[i:i + m] += w
    return np.stack([x, x], 1)

def render(name, s):
    os.makedirs('tmp', exist_ok=True); os.makedirs('out', exist_ok=True); r = np.random.default_rng(3)
    dry = wet = 0
    for k, q in s.parts.items(): x = s.stem(k); dry = dry + x; wet = wet + x * q['rev']
    # Salle : bruit qui s'éteint, plus sourd avec le temps
    m = int(1.4 * SR); ir = r.normal(size=(m, 2)) * np.exp(-np.arange(m) / SR * 5.2)[:, None]; ir[:int(0.012 * SR)] = 0; ir = sosfilt(butter(1, [250, 5200], 'band', fs=SR, output='sos'), ir, axis=0); ir /= np.sqrt((ir ** 2).sum(0))
    M = len(dry) + m; w = np.fft.irfft(np.fft.rfft(wet, M, axis=0) * np.fft.rfft(ir, M, axis=0), M, axis=0)[:len(dry)]
    x = dry + w; x = x / np.abs(x).max() * 0.7; sf.write('tmp/mix.wav', x, SR)
    # Compression douce, puis niveau fixe ; on garde la boucle du milieu, ses queues de notes se rejoignent
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'tmp/mix.wav', '-af', 'highpass=f=32,acompressor=threshold=-20dB:ratio=2.5:attack=15:release=180:makeup=2,loudnorm=I=-16:TP=-1.5:LRA=11:linear=true,aresample=44100', 'tmp/master.wav'], check=True)
    x = sf.read('tmp/master.wav')[0]; N = int(round(s.bars * 16 * s.step * SR)); a = N; loop = x[a:a + N].copy()
    c = int(0.025 * SR); f = np.linspace(0, 1, c)[:, None]; loop[-c:] = loop[-c:] * (1 - f) + x[a - c:a] * f  # la fin se fond dans ce qui précède le début : raccord exact
    sf.write(f'out/{name}.wav', loop, SR)
    # Le fichier du jeu déborde de 0,5 s de chaque côté : la boucle se fait dans la matière, sans blanc
    e = SR // 2; sf.write('tmp/b.wav', np.vstack([loop[-e:], loop, loop[:e]]), SR)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'tmp/b.wav', '-ar', '32000', '-b:a', '80k', f'out/{name}-boucle.mp3'], check=True)
    f = np.ones(N + 4 * SR); y = np.vstack([loop, loop[:4 * SR]]); f[N:] = np.linspace(1, 0, 4 * SR); sf.write('tmp/e.wav', y * f[:, None], SR)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'tmp/e.wav', '-b:a', '160k', f'out/{name}.mp3'], check=True)
    json.dump({'len': N / SR, 'bpm': s.bpm}, open(f'out/{name}.json', 'w')); print(name, round(N / SR, 2), 's')

# ---------- Samba de tribune : guitare, basse, flûte puis cuivres, batterie de rue ----------
def samba():
    s = Piece(104, 32, swing=0.10)
    s.part('surdo', 0, 0, 0, 0.12, drums=True); s.part('kit', 0, -4, 0.05, 0.12, hp=90, drums=True); s.part('mains', 0, -9, -0.35, 0.18, hp=300, drums=True); s.part('petites', 0, -11, 0.4, 0.18, hp=400, drums=True)
    s.part('basse', 33, 0, 0, 0.03, lp=2600); s.part('guitare', 24, -5, -0.3, 0.15, hp=140); s.part('piano', 4, -10, 0.35, 0.2, hp=200)
    s.part('flute', 73, -4, 0.08, 0.35); s.part('vibra', 11, -9, -0.15, 0.3); s.part('trompette', 56, -3.5, 0.18, 0.3, hp=180); s.part('sax', 66, -7, -0.2, 0.25, hp=150); s.part('trombone', 57, -7, -0.05, 0.25)
    A = ['FM7', 'Em7 A7', 'Dm7 G7', 'CM7', 'FM7', 'Em7 A7', 'Dm7 G7', 'C69']; B = ['Am7', 'D9', 'G7', 'CM7', 'FM7', 'Bb9', 'Am7 D9', 'Gsus G7']; C = ['FM7', 'G7', 'Em7', 'Am7', 'Dm7', 'G7', 'CM7', 'Gsus G7']
    MA = ['0:A4/3 3:C5/3 6:E5/6 12:D5/2 14:C5/2', '0:D5/3 3:B4/3 6:G4/4 10:A4/2 12:C#5/4', '0:D5/3 3:F5/3 6:A5/6 12:G5/2 14:F5/2', '0:E5/6 6:C5/2 8:G4/6', '0:A4/3 3:C5/3 6:E5/6 12:D5/2 14:C5/2', '0:D5/3 3:B4/3 6:G5/4 10:E5/2 12:C#5/4', '0:F5/3 3:E5/3 6:D5/2 8:B4/3 11:G4/3 14:B4/2', '0:C5/8 10:G4/2 12:A4/2 14:B4/2']
    MB = ['0:E5/2 3:E5/1 6:G5/2 8:E5/2 11:D5/1 12:C5/3', '0:D5/2 3:D5/1 6:F#5/2 8:D5/6', '0:D5/2 3:D5/1 6:F5/2 8:D5/2 11:C5/1 12:B4/3', '0:C5/2 3:D5/1 4:E5/9', '0:A5/2 3:A5/1 6:G5/2 8:F5/2 11:E5/1 12:F5/3', '0:Ab5/2 3:Ab5/1 6:F5/2 8:D5/6', '0:E5/3 3:C5/3 6:A4/2 8:D5/3 11:F#5/3 14:A5/2', '0:G5/9']
    MC = ['0:A4/2 2:C5/2 4:E5/2 6:C5/2 8:A5/4', '0:B4/2 2:D5/2 4:F5/2 6:D5/2 8:G5/4', '0:G4/2 2:B4/2 4:D5/2 6:B4/2 8:G5/4', '0:A4/2 2:C5/2 4:E5/2 6:C5/2 8:G5/4', '0:F4/2 2:A4/2 4:C5/2 6:A4/2 8:F5/4', '0:G4/2 2:B4/2 4:D5/2 6:F5/2 8:B5/4', '0:C5/2 2:E5/2 4:G5/2 6:E5/2 8:B5/4', '0:C5/2 2:D5/2 4:F5/2 6:G5/2 8:B4/2 10:D5/2 12:F5/2 14:B4/2']
    for b in range(32):
        sec, i = b // 8, b % 8; ch = (A, B, A, C)[sec][i].split(); full = sec in (1, 2); calm = sec == 3 and i < 6; at = lambda k: ch[0] if len(ch) == 1 or k < 8 else ch[1]
        # percussions
        for k, (nt, v) in {0: (41, 62), 4: (41, 104), 7: (43, 58), 8: (41, 66), 12: (41, 112), 15: (43, 52)}.items(): s.add('surdo', b, k, 2, nt, v)
        if not calm:
            s.hits('kit', b, 'x..xx..xx..xx..x', 36, 78, 0.6); s.hits('kit', b, 'o.oXo.ooXo.oXo.o' if full else 'o..x..o.x..ox..o', 38 if full else 37, 62, 0.4); s.hits('kit', b, 'x.x.x.x.x.x.x.x.', 42, 50)
        s.hits('mains', b, 'Xooxooxoxooxooxo' if full else 'xo.xoox.xo.xoox.', 54, 62, 0.5); s.hits('mains', b, 'xoxoxoxoxoxoxoxo', 70, 56, 0.55)
        s.hits('petites', b, 'x.x..x.x..x.xx..' if b % 2 else 'x..x.x..x.x..x..', 67 if b % 4 < 2 else 68, 60)
        if full: s.hits('petites', b, 'x.x.xx.x.x.xx.x.', 76, 58)
        if sec == 0 or sec == 3: s.hits('petites', b, '..x...xx..x...x.', 63, 60)
        if i == 7:  # relance
            for k, nt in zip(range(8, 16), [38, 38, 50, 50, 47, 47, 43, 43]): s.add('kit', b, k, 1, nt, 66 + 4 * (k - 8))
        if b in (8, 24): s.add('kit', b, 0, 8, 49, 84)
        # basse : fondamentale et quinte, appui avant le temps
        for h in (0, 8):
            r, q = chord(at(h)); r = 28 + (r - 28) % 12; f = r + (7 if 7 in q else 5); f = f if f < 45 else f - 12
            if calm: s.add('basse', b, h, 6, r, 92); continue
            s.add('basse', b, h, 3, r, 104); s.add('basse', b, h + 3, 1, r, 76); s.add('basse', b, h + 4, 2.6, f if h == 0 or len(ch) > 1 else r + 12, 96); s.add('basse', b, h + 7, 1, f, 80)
        # guitare : accords syncopés ; piano électrique : tenues
        for k, d in ((0, 2), (3, 2), (6, 1.5), (9, 2), (12, 1.5), (14, 1.6)): s.add('guitare', b, k, d, voicing(at(k), 57), 74 if k else 84, strum=0.007)
        for h in ((0,) if len(ch) == 1 else (0, 8)):
            if sec: s.add('piano', b, h, 14 if len(ch) == 1 else 7, voicing(at(h), 60), 58)
        # airs
        if sec in (0, 2):
            s.line('flute', b, MA[i], 92, 12); s.line('vibra', b, MA[i], 70)
        if sec == 2:  # les cuivres répondent
            for k, d in ((10, 1), (13, 1.5)) if i % 2 else ((8, 1), (11, 1), (14, 1)):
                v = voicing(at(k), 58); s.add('trombone', b, k, d, v[0], 78); s.add('sax', b, k, d, v[1:3], 76); s.add('trompette', b, k, d, v[-1] + (12 if v[-1] < 67 else 0), 74)
        if sec == 1:
            s.line('trompette', b, MB[i], 100); s.line('trombone', b, MB[i], 88, -12)
            for w in MB[i].split():  # le sax suit une tierce ou une quarte dessous, dans l'accord
                k, x = w.split(':'); p, d = x.split('/'); t = n(p); r, q = chord(at(float(k))); low = max((t - j for j in range(3, 9) if (t - j - r) % 12 in [z % 12 for z in q]), default=t - 5); s.add('sax', b, float(k), float(d), low, 86)
        if sec == 3: s.line('vibra', b, MC[i], 84); (i % 2 or i > 5) and s.line('flute', b, {1: '8:G5/2 10:F5/2 12:D5/4', 3: '8:G5/2 10:E5/2 12:C5/4', 5: '8:B5/2 10:G5/2 12:F5/4', 6: '4:G5/2 6:E5/2 8:B5/6', 7: '0:A5/6 6:G5/8'}.get(i), 84, 12 if i < 5 else 0)
    return s

# ---------- Funk de vestiaire : basse slappée, clavinet, guitare muette, cuivres ----------
def funk():
    s = Piece(102, 24, swing=0.16, seed=11)
    s.part('kit', 0, 0, 0, 0.1, drums=True); s.part('perc', 0, -11, 0.35, 0.15, hp=300, drums=True); s.part('basse', 36, 0, 0, 0.02, lp=4500); s.part('clavi', 7, -8, 0.4, 0.1, hp=250); s.part('guitare', 28, -10, -0.45, 0.12, hp=300); s.part('orgue', 16, -13, 0, 0.25, hp=200)
    s.part('trompette', 56, -4, 0.15, 0.28, hp=180); s.part('sax', 66, -5, -0.15, 0.25, hp=150); s.part('trombone', 57, -7, 0, 0.25)
    A = ['Em7', 'Em7', 'A9', 'A9', 'Em7', 'Em7', 'CM7', 'B7#9']; B = ['Am7', 'D9', 'GM7', 'CM7', 'Am7', 'D9', 'Em7', 'B7#9']
    BL = '0:R/2 3:R/1 5:O/1 6:7/1 8:R/1.5 10:5/1 11:7/1 13:O/1 14:7/1.5'
    MA = ['0:E5/1 2:E5/1 3:G5/2 6:A5/2 8:B5/4', '6:A5/1 7:G5/1 8:E5/2 11:D5/1 12:E5/3', '0:E5/1 2:E5/1 3:G5/2 6:A5/2 8:C#6/4', '6:B5/1 7:A5/1 8:G5/2 11:E5/1 12:G5/3', '0:E5/1 2:E5/1 3:G5/2 6:A5/2 8:B5/4', '6:A5/1 7:G5/1 8:E5/2 11:D5/1 12:E5/3', '0:G5/3 3:E5/3 6:C5/2 8:G5/3 11:E5/3 14:C5/2', '0:D#5/2 3:F#5/1 6:A5/2 8:B5/5']
    MB = ['0:C6/3 3:B5/3 6:A5/5', '0:A5/3 3:B5/3 6:F#5/5 12:E5/2 14:F#5/2', '0:G5/3 3:A5/3 6:B5/5 12:A5/2 14:G5/2', '0:E5/8 10:G5/2 12:B5/3', '0:C6/3 3:B5/3 6:A5/5 12:B5/2 14:C6/2', '0:D6/3 3:C6/3 6:A5/5 12:F#5/3', '0:G5/2 3:F#5/1 4:E5/6 12:D5/1 14:E5/1', '0:F#5/2 3:A5/1 6:B5/2 8:D#5/5']
    for b in range(24):
        sec, i = b // 8, b % 8; c = (A, A, B)[sec][i]; r, q = chord(c); r = 28 + (r - 28) % 12; third = 7
        s.hits('kit', b, 'X..x..x...xx....' if b % 2 else 'X.....xx..x..x..', 36, 92); s.hits('kit', b, '....X..o.o..X..o', 38, 92, 0.38); s.hits('kit', b, 'xoxoxoxoxoxoxo.o', 42, 62, 0.55); s.add('kit', b, 14, 2, 46, 58)
        s.hits('perc', b, 'x.xox.xox.xox.xo', 54, 58, 0.5); s.hits('perc', b, '..x..xx...x..xx.', 63, 62)
        if sec: s.hits('perc', b, '....x.......x...', 39, 90)
        if b in (8, 16): s.add('kit', b, 0, 8, 49, 82)
        if i == 7:
            for k, nt in zip((8, 10, 11, 12, 13, 14, 15), (38, 38, 50, 47, 47, 43, 38)): s.add('kit', b, k, 1, nt, 86)
        for w in ('0:R/2 3:R/1 6:5/1.5 8:O/2 11:O/1 14:7/1.5' if sec == 2 else BL).split():
            k, x = w.split(':'); d, l = x.split('/'); s.add('basse', b, float(k), float(l), r + {'R': 0, 'O': 12, '5': 7, '7': 11 if 11 in q else 10}[d], 108 if d == 'R' else 94)
        v = voicing(c, 60)
        for k, d in ((2, 0.8), (3, 0.6), (6, 1), (10, 0.8), (11, 0.6), (13, 1)): s.add('clavi', b, k, d, v[-3:], 82)
        for k in range(16): s.add('guitare', b, k, 0.45, v[-2:], 88 if k in (4, 7, 12, 15) else 46)
        if sec == 2: s.add('orgue', b, 0, 15, v, 62)
        if sec == 0:  # d'abord le groove, avec des piqûres de cuivres
            if i % 2:
                for k, d in ((10, 1), (12, 2.5)): s.add('trompette', b, k, d, v[-1] + 12, 92); s.add('sax', b, k, d, v[-2] + 12, 88); s.add('trombone', b, k, d, v[0], 86)
        else:
            M = (MA if sec == 1 else MB)[i]; s.line('sax' if sec == 2 else 'trompette', b, M, 100, -12 if sec == 2 else 0); s.line('trombone' if sec == 1 else 'trompette', b, M, 84, -12 if sec == 1 else 0)
            if sec == 1: s.line('sax', b, M, 88, -12)
    return s

# ---------- Arcade : voix de vieille console sur une vraie batterie ----------
def arcade():
    s = Piece(126, 32, seed=5)
    s.part('kit', 0, 0, 0, 0.1, drums=True); s.part('basse', 38, -1, 0, 0.02, lp=3000)
    for k, g, p, duty, dec, rev in (('air', -4, 0, 0.25, 3, 0.3), ('second', -10, 0.4, 0.5, 4, 0.3), ('arpege', -12, -0.45, 0.125, 14, 0.25)): s.part(k, 'puce', g, p, rev, hp=150, lp=9000); s.parts[k].update(duty=duty, dec=dec)
    s.part('nappe', 89, -14, 0, 0.3, hp=250)
    A = ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G']; B = ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'G']
    MA = ['0:G4/2 2:C5/2 4:E5/4 8:D5/2 10:E5/2 12:C5/4', '0:B4/2 2:D5/2 4:G5/6 10:F5/2 12:D5/4', '0:C5/2 2:E5/2 4:A5/4 8:G5/2 10:A5/2 12:E5/4', '0:F5/3 3:E5/3 6:C5/2 8:A4/6', '0:G4/2 2:C5/2 4:E5/4 8:D5/2 10:E5/2 12:G5/4', '0:B5/3 3:A5/3 6:G5/4 10:D5/2 12:G5/4', '0:A5/3 3:G5/3 6:F5/2 8:E5/3 11:F5/3 14:A5/2', '0:G5/8 8:D5/2 10:E5/2 12:F5/2 14:D5/2']
    MB = ['0:E5/6 6:C5/2 8:A4/2 10:C5/2 12:E5/4', '0:F5/6 6:E5/2 8:C5/4 12:A4/4', '0:G5/6 6:E5/2 8:C5/2 10:E5/2 12:G5/4', '0:A5/3 3:G5/3 6:D5/2 8:B4/6', '0:C6/6 6:B5/2 8:A5/4 12:E5/4', '0:A5/6 6:G5/2 8:F5/4 12:C5/4', '0:D5/2 2:F5/2 4:A5/4 8:G5/2 10:F5/2 12:D5/4', '0:B4/3 3:D5/3 6:G5/2 8:B5/6']
    for b in range(32):
        sec, i = b // 8, b % 8; c = (A, A, B, A)[sec][i]; r, q = chord(c); r = 33 + (r - 33) % 12
        s.hits('kit', b, 'X...x...X...x.x.' if sec else 'X.......X.x.....', 36, 98); s.hits('kit', b, '....X.......X..o', 38, 92, 0.4); s.hits('kit', b, 'x.xox.xox.xox.xo', 42, 56, 0.5); s.hits('kit', b, '..x...x...x...x.', 46, 44) if sec > 1 else None; s.hits('kit', b, '....x.......x...', 39, 74) if sec else None
        if b % 8 == 0 and b: s.add('kit', b, 0, 8, 49, 84)
        if i == 7:
            for k, nt in zip(range(10, 16), (38, 38, 50, 47, 45, 43)): s.add('kit', b, k, 1, nt, 88)
        for k in range(0, 16, 2): s.add('basse', b, k, 1.6, r + (12 if k % 4 else 0), 104 if k % 4 == 0 else 88)
        t = [60 + (r + z - 60) % 12 for z in q]; t.sort(); t.append(t[0] + 12)
        for k in range(16): s.add('arpege', b, k, 0.9, t[(0, 1, 2, 3, 2, 1, 0, 2)[k % 8]] + 12, 90, 0)
        s.add('nappe', b, 0, 16, t[:3], 60); M = (MA, MA, MB, MA)[sec][i]; s.line('air', b, M, 100, 0)
        if sec:
            for w in M.split():  # seconde voix, dans l'accord
                k, x = w.split(':'); p, d = x.split('/'); z = n(p); low = next(z - j for j in range(3, 12) if (z - j - r) % 12 in q); s.add('second', b, float(k), float(d), low, 90)
    return s

if __name__ == '__main__':
    for k in sys.argv[1:] or ['samba', 'funk', 'arcade']: render(k, globals()[k]())
