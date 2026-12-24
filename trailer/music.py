# Original score for the trailer. python music.py <soundfont.sf2> <out.wav>   (needs fluidsynth, mido, numpy, scipy, soundfile)
import sys, os, subprocess, tempfile, numpy as np, soundfile as sf, mido
from scipy.signal import butter, sosfilt
SR, LEN, T0, BPM = 48000, 30.5, 4.9, 126; Q = 60 / BPM; BAR = Q * 4; bar = lambda n: T0 + n * BAR; rng = np.random.default_rng(3)
notes = []  # time, length, channel, pitch, velocity
def N(t, d, ch, p, v): notes.append((max(0, t), d, ch, p, int(min(127, v))))
STR, TREM, HORN, BONE, CHOIR, TIMP, TAIKO, BASS, PIZZ, DR = 0, 1, 2, 3, 4, 5, 6, 7, 8, 9; PROG = {STR: 48, TREM: 44, HORN: 60, BONE: 57, CHOIR: 52, TIMP: 47, TAIKO: 116, BASS: 38, PIZZ: 45}
ROOT = [38, 34, 31, 33, 38, 39, 33, 38]; CH = [(62, 65, 69), (62, 65, 70), (62, 67, 70), (61, 64, 69), (62, 65, 69), (63, 67, 70), (61, 64, 67), (62, 65, 69)]
def osti(n, v, top=False):  # driving low strings, accents 3+3+2+3+3+2
    r = ROOT[n % 8]; r += 12 if r < 36 else 0; pat = [0, 0, 7, 0, 0, 8, 0, 7, 0, 0, 7, 0, 0, 3, 1, 0]
    for i, p in enumerate(pat):
        a = i in (0, 3, 6, 8, 11, 14); N(bar(n) + i * Q / 4, Q / 5, STR, r + p, v + (22 if a else 0)); N(bar(n) + i * Q / 4, Q / 6, PIZZ, r + 12 + p, v + (14 if a else -8))
        if top: N(bar(n) + i * Q / 4, Q / 6, STR, r + 24 + p, v - 14 + (18 if a else 0))
def bass(n, v):
    for i in range(8): N(bar(n) + i * Q / 2, Q / 2.4, BASS, ROOT[n % 8] + (12 if i in (3, 6) else 0), v + (12 if i in (0, 3, 6) else 0))
def drums(n, lvl):
    b = bar(n)
    for i in (0, 6, 8, 11): N(b + i * Q / 4, .3, TAIKO, 40 if i else 36, 92 + 8 * lvl)
    if lvl > 0:
        for i in (0, 3, 8, 10): N(b + i * Q / 4, .1, DR, 36, 112)
        for i in (4, 12): N(b + i * Q / 4, .1, DR, 40, 112); N(b + i * Q / 4, .1, DR, 38, 90)
        for i in range(16): N(b + i * Q / 4, .05, DR, 42, 62 + (22 if i % 4 == 2 else 0))
    if lvl > 1:
        for i in range(16): N(b + i * Q / 4, .05, DR, 38, 34 + (26 if i % 3 == 0 else 0))
    if lvl > 0 and n % 4 == 3:
        for i in range(8): N(b + (12 + i / 2) * Q / 4, .1, DR, 48 - i // 2 * 2 + (1 if i > 5 else 0), 84 + i * 5)
def pad(n, v, ch=CHOIR):
    for p in CH[n % 8]: N(bar(n), BAR * .98, ch, p, v)
MEL = {0: [(0, 2, 62), (2, .5, 63), (2.5, .5, 62), (3, 1, 57)], 1: [(0, 3, 58), (3, 1, 55)], 2: [(0, 1.5, 57), (1.5, .5, 58), (2, 2, 62)], 3: [(0, 2, 61), (2, 1, 64), (3, 1, 67)], 4: [(0, 2.5, 69), (2.5, .5, 67), (3, 1, 65)], 5: [(0, 3, 67), (3, .5, 65), (3.5, .5, 63)]}
def mel(n, m, v, oct=0):
    for b, d, p in MEL[m]: N(bar(n) + b * Q, d * Q * .95, HORN, p + oct, v); N(bar(n) + b * Q, d * Q * .95, BONE, p - 12 + oct, v - 14)
def hit(t, v=120):
    for p in (26, 38, 45, 50): N(t, .55, BONE, p + 12 if p < 30 else p, v - 8); N(t, .7, STR, p, v - 6)
    N(t, 1, TIMP, 38, v); N(t, 1, TAIKO, 36, v); N(t, 1, DR, 49, v - 22); N(t, .2, DR, 36, v)
hit(0, 112)
for p in (50, 57, 62): N(0, 4.4, TREM, p, 74)
for n in (-2, -1): osti(n, 72); drums(n, 0); bass(n, 74)
for i in range(6): N(bar(-1) + (2.5 + i / 4) * Q, .1, DR, 38, 60 + i * 9)
hit(bar(0))
for n in (0, 1): osti(n, 76); bass(n, 86); drums(n, 1)
hit(bar(2), 110)
for n, m in ((2, 0), (3, 1), (4, 2)): osti(n, 78); bass(n, 88); drums(n, 1); pad(n, 66); mel(n, m, 96)
hit(bar(5))
for n, m in ((5, 4), (6, 5)): osti(n, 86, True); bass(n, 94); drums(n, 2); pad(n, 82); mel(n, m, 110)
for p in (50, 57, 65, 69): N(bar(7), BAR * .97, TREM, p, 78)          # breath before the phone
N(bar(7), 1, TIMP, 38, 100)
for i in range(12): N(bar(7) + (1 + i / 4) * Q, .1, TIMP, 38, 44 + i * 5)
hit(bar(8))
for n in (8, 9, 10): osti(n, 82, n > 8); bass(n, 92); drums(n, 1 if n < 10 else 2); pad(n, 70); mel(n, n - 8, 100)
hit(bar(11)); osti(11, 90, True); bass(11, 96); drums(11, 2); pad(11, 86, CHOIR); mel(11, 4, 112)
END = bar(12) + 2 * Q
for i in range(8): N(bar(12) + i * Q / 4, .12, STR, 50 + [0, 0, 1, 0, 3, 1, 6, 7][i], 90 + i * 4); N(bar(12) + i * Q / 4, .1, DR, 38, 60 + i * 8); N(bar(12) + i * Q / 4, .1, TAIKO, 40, 80 + i * 5)
hit(END, 127)
for p in (62, 65, 69): N(END, 1.6, CHOIR, p, 92)
m = mido.MidiFile(ticks_per_beat=960); tr = mido.MidiTrack(); m.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(120))); ev = [(0, mido.Message('program_change', channel=c, program=p)) for c, p in PROG.items()] + [(0, mido.Message('program_change', channel=9, program=16))]
for c, (v, pn) in {STR: (104, 48), TREM: (90, 74), HORN: (112, 44), BONE: (98, 80), CHOIR: (86, 64), TIMP: (110, 64), TAIKO: (118, 64), BASS: (84, 64), PIZZ: (88, 86), DR: (92, 64)}.items(): ev += [(0, mido.Message('control_change', channel=c, control=7, value=v)), (0, mido.Message('control_change', channel=c, control=10, value=pn)), (0, mido.Message('control_change', channel=c, control=91, value=20 if c in (BASS, DR) else 60))]
for t, d, c, p, v in notes: ev += [(round(t * 1920) + 1, mido.Message('note_on', channel=c, note=p, velocity=max(1, v))), (round((t + d) * 1920), mido.Message('note_off', channel=c, note=p))]
ev.sort(key=lambda e: (e[0], e[1].type != 'note_off')); last = 0
for t, x in ev: tr.append(x.copy(time=t - last)); last = t
d = tempfile.mkdtemp(); m.save(d + '/a.mid'); subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.5', '-r', str(SR), '-R', '1', '-C', '0', '-F', d + '/a.wav', sys.argv[1], d + '/a.mid'], check=True); x = sf.read(d + '/a.wav')[0]; L = int(LEN * SR); x = np.pad(x, ((0, max(0, L - len(x))), (0, 0)))[:L]; x /= abs(x).max()
# Electronics: gated pulse, sub booms, risers
t = np.arange(L) / SR; syn = np.zeros(L)
for n in range(-2, 12):
    if n == 7: continue
    for i in range(16):
        s = int((bar(n) + i * Q / 4) * SR); k = int(Q / 4 * SR); e = np.arange(k) / SR; f = 440 * 2 ** ((ROOT[n % 8] + 12 - 69) / 12); w = sum(((e * f * dt) % 1 - .5) for dt in (.995, 1, 1.006)); syn[s:s + k] += w * np.exp(-e * (16 if i % 4 else 9)) * (.5 if i % 4 else .8)
syn = sosfilt(butter(4, [90, 1500 ], 'band', fs=SR, output='sos'), syn)
for h in (0, bar(0), bar(2), bar(5), bar(8), bar(11), END):
    s = int(h * SR); k = min(L - s, int(1.6 * SR)); e = np.arange(k) / SR; syn[s:s + k] += 2.6 * np.sin(2 * np.pi * (38 * e + 26 * (1 - np.exp(-e * 9)) / 9 * 3)) * np.exp(-e * 2.6)
ris = np.zeros(L)
for h, d2 in ((bar(0), 1.6), (bar(2), 1), (bar(5), 1.4), (bar(8), 1.7), (bar(11), 1.2)):
    k = int(d2 * SR); s = int(h * SR) - k; e = np.linspace(0, 1, k); ris[s:s + k] += sosfilt(butter(2, [1200, 9000], 'band', fs=SR, output='sos'), rng.standard_normal(k)) * e ** 3
x += np.stack([syn, syn], 1) * .11 + np.stack([ris, np.roll(ris, 300)], 1) * .16
x = np.tanh(x * 1.5); fade = np.clip((LEN - t) / .5, 0, 1); x = x * fade[:, None]; sf.write(sys.argv[2], x / abs(x).max() * .9, SR, subtype='PCM_16'); print('bars', [round(bar(n), 2) for n in range(13)], 'end', round(END, 2))
