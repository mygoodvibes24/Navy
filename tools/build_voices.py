# Speaks every line of dialogue with Kokoro (Apache 2.0) into assets/voice. python build_voices.py <kokoro.onnx> <voices.bin> [worker 0-2]
import re, sys, json, subprocess, os, tempfile, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out = root + '/assets/voice'; os.makedirs(out, exist_ok=True)
src = open(root + '/js/levels.js').read() + open(root + '/js/game.js').read(); Q = r"""("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')"""; un = lambda s: re.sub(r'\\(.)', r'\1', s[1:-1]); L = {}
for who, rest in re.findall(r"\['(OKAFOR|BOONE|TANNER)', ([^\]]*\]?)", src):
    for q in re.findall(Q, rest): L[un(q)] = who
grab = lambda name, a, b: re.findall(Q, src[src.index(name):][:src[src.index(name):].index(b)])
for q in re.findall(r"hints: \[(.*?)\]\n", src): L.update({un(x): 'OKAFOR' for x in re.findall(Q, q)})
for q in grab('const FILES', '[', '];'): L[un(q)] = 'BOONE'
for q in grab("'They wrote us off", '', ']'): L[un(q)] = 'TANNER'
for q in grab('const BARKS', '{', '};'): L[un(q)] = 'GUARD'
L = {k: v for k, v in L.items() if len(k) > 5}
def key(s):
    h = 5381
    for c in s: h = (h * 33 ^ ord(c)) & 0xffffffff
    d = ''
    while h: h, r = divmod(h, 36); d = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + d
    return d
V = {'BOONE': ('am_onyx', .94), 'OKAFOR': ('af_kore', 1.03), 'TANNER': ('bm_george', .9), 'GUARD': ('am_fenrir', 1.12)}; w = int(sys.argv[3]) if len(sys.argv) > 3 else None; lens = {}; k = Kokoro(sys.argv[1], sys.argv[2])
for i, (t, who) in enumerate(sorted(L.items())):
    if w is not None and i % 3 != w: continue
    v, s = V[who]; a, sr = k.create(t.replace('...', ', '), voice=v if who != 'GUARD' or i % 2 else 'am_echo', speed=s, lang='en-us'); nz = np.where(abs(a) > .01)[0]; a = a[max(0, nz[0] - 300):nz[-1] + 1800]; a = a / abs(a).max() * .9; f = tempfile.mktemp('.wav'); sf.write(f, a, sr)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f, '-ac', '1', '-b:a', '56k', f'{out}/{key(t)}.mp3'], check=True); os.remove(f); lens[key(t)] = round(len(a) / sr, 2)
json.dump(lens, open(f'{out}/lines{"" if w is None else w}.json', 'w')); print(len(lens), 'lines', round(sum(lens.values())), 's', sorted(set(L.values())))
