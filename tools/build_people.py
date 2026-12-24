"""Builds the game's characters from CC0 MakeHuman data.
usage: build_people.py <mpfb data folder> <system assets folder> <output folder>
Body shapes, outfits, colours and faces are mixed here; output is one .bin mesh and .json header per person."""
import sys, gzip, json, os, numpy as np
from PIL import Image, ImageDraw, ImageFilter
D, A, O = sys.argv[1:4]
def obj(p, only=None):
    v, t, f, g = [], [], [], ''
    for l in open(p, errors='ignore'):
        s = l.split()
        if not s: continue
        if s[0] == 'v': v.append([float(x) for x in s[1:4]])
        elif s[0] == 'vt': t.append([float(x) for x in s[1:3]])
        elif s[0] in 'go': g = s[1] if len(s) > 1 else ''
        elif s[0] == 'f' and (only is None or g == only): f.append([tuple(int(y) - 1 for y in x.split('/')[:2]) for x in s[1:]])
    return np.array(v), np.array(t), f
BV, BT, BF = obj(f'{D}/3dobjs/base.obj', 'body')
groups, g = {}, ''
for l in open(f'{D}/3dobjs/base.obj'):
    if l.startswith('g '): g = l.split()[1]
    elif l.startswith('f '): groups.setdefault(g, set()).update(int(x.split('/')[0]) - 1 for x in l.split()[1:])
def target(name):
    d = np.zeros_like(BV)
    for l in gzip.open(f'{D}/targets/{name}.target.gz', 'rt'):
        s = l.split()
        if len(s) == 4 and s[0][0] != '#': d[int(s[0])] += [float(x) for x in s[1:]]
    return d
RIG = json.load(open(f'{D}/rigs/standard/rig.game_engine.json')); RIG = RIG.get('bones', RIG)
WT = json.load(open(f'{D}/rigs/standard/weights.game_engine.json'))['weights']
order = []
def add(b):
    if b in order: return
    if RIG[b]['parent']: add(RIG[b]['parent'])
    order.append(b)
for b in RIG: add(b)
W = np.zeros((len(BV), len(order)))
for b, l in WT.items():
    if b in order:
        for i, w in l: W[int(i), order.index(b)] = w
def joint(v, e):
    return v[sorted(groups[e['cube_name']])].mean(0) if e.get('cube_name') in groups else v[e['vertex_indices']].mean(0) if e.get('vertex_indices') else v[e['vertex_index']]
def mhclo(p):
    vs, sc, dele, on, dl = [], {}, set(), False, False
    for l in open(p, errors='ignore'):
        s = l.split()
        if not s: on = False; continue
        if s[0] in ('x_scale', 'y_scale', 'z_scale'): sc[s[0][0]] = (int(s[1]), int(s[2]), float(s[3]))
        elif s[0] == 'obj_file': of = s[1]
        elif s[0] == 'verts': on = True; continue
        elif s[0] == 'delete_verts': dl = True; on = False; continue
        elif on and (s[0].isdigit()): vs.append([float(x) for x in s] if len(s) > 1 else [float(s[0])] * 3 + [1, 0, 0, 0, 0, 0]); continue
        if dl:
            i = 0
            while i < len(s):
                if i + 2 < len(s) and s[i + 1] == '-': dele.update(range(int(s[i]), int(s[i + 2]) + 1)); i += 3
                elif s[i].isdigit(): dele.add(int(s[i])); i += 1
                else: i += 1
    return np.array(vs), sc, dele, os.path.join(os.path.dirname(p), of)
def wear(v, path, puff=1.0, grow=0.0):
    m, sc, dele, of = mhclo(f'{A}/{path}.mhclo'); idx = m[:, :3].astype(int); w = m[:, 3:6]; k = np.ones(3)
    for i, a in enumerate('xyz'):
        if a in sc: k[i] = abs(v[sc[a][0]][i] - v[sc[a][1]][i]) / sc[a][2]
    pos = (v[idx] * w[..., None]).sum(1) + m[:, 6:9] * k * puff
    _, t, f = obj(of); ww = np.clip((W[idx] * w[..., None]).sum(1), 0, None)
    if grow:
        n = normals(pos, f); pos = pos + n * grow
    return pos, t, f, ww, dele
def normals(v, f):
    n = np.zeros_like(v)
    for q in f:
        i = [x[0] for x in q]; c = np.cross(v[i[1]] - v[i[0]], v[i[2]] - v[i[0]])
        if len(i) == 4: c = c + np.cross(v[i[2]] - v[i[0]], v[i[3]] - v[i[0]])
        for j in i: n[j] += c
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def pack(v, t, f, w):
    n = normals(v, f); m, P, N, U, J, K, I = {}, [], [], [], [], [], []
    for q in f:
        r = []
        for vi, ti in q:
            if (vi, ti) not in m:
                m[vi, ti] = len(P); P.append(v[vi]); N.append(n[vi]); U.append(t[ti]); j = np.argsort(-w[vi])[:4]; x = w[vi][j]; s = x.sum(); J.append(j); K.append(x / s if s > 0 else [1, 0, 0, 0])
            r.append(m[vi, ti])
        for a in range(1, len(r) - 1): I += [r[0], r[a], r[a + 1]]
    return P, N, U, J, K, I
def tex(src, dst, size, fn=None, alpha=False):
    im = Image.open(f'{A}/{src}').convert('RGBA'); bg = Image.new('RGBA', im.size, (90, 90, 90, 255))
    if not alpha: im = Image.alpha_composite(bg, im).convert('RGB')
    if fn: im = fn(im)
    im = im.resize((size, size), Image.LANCZOS)
    if alpha: im = im.quantize(128, method=Image.FASTOCTREE)
    im.save(f'{O}/{dst}', **({} if alpha else {'quality': 84}))
def cloth(col, gain=1.0, keep=False):
    # Turn civilian fabric into plain dyed cotton: keep weave and wear, drop print and hue
    def fn(im):
        w = np.asarray(im).shape; r = np.random.default_rng(3); n = r.normal(0, .035, w[:2]); big = np.asarray(Image.fromarray((r.random((40, 40)) * 255).astype('uint8')).resize((w[1], w[0]), Image.BICUBIC)).astype(float) / 255 - .5
        l = np.asarray(im).astype(float).mean(2) / 255; k = 1 + n + big * .16 + (np.clip((l - .25) * .9, -.3, .3) if keep else 0)
        return Image.fromarray((np.clip(np.array(col) * k[..., None] * gain, 0, 1) * 255).astype('uint8'))
    return fn
def beard(v, amount, grey):
    def fn(im):
        S = im.size[0]; m = Image.new('L', im.size, 0); d = ImageDraw.Draw(m); jaw = v[sorted(groups['joint-jaw'])].mean(0) if 'joint-jaw' in groups else None; hd = np.array(HEAD); 
        my = joint(v, {'cube_name': 'joint-mouth'})[1] - .017; front = hd[3]; half = hd[4]
        for q in BF:
            c = v[[x[0] for x in q]].mean(0); dy = c[1] - my; side = abs(c[0]) / half; back = front - c[2]
            if dy < -.085 or back > .125: continue
            lips = abs(c[0]) < .03 and -.012 < dy < .011; low = dy < -.004 + max(0, side - .55) * .13; tash = abs(c[0]) < .037 and .010 < dy < .021; burn = side > .86 and dy < .05
            if (low and not lips) or tash or burn: d.polygon([(BT[x[1]][0] * S, (1 - BT[x[1]][1]) * S) for x in q], fill=255)
        m = np.asarray(m.filter(ImageFilter.GaussianBlur(S / 190))).astype(float) / 255; n = np.random.default_rng(5).random((S, S)); n = np.asarray(Image.fromarray((n * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.8))).astype(float) / 255
        a = np.asarray(im).astype(float) / 255; k = np.clip(m ** 1.5 * amount * (0.35 + n * 1.0), 0, 0.9)[..., None]; c = np.where((n > 0.6)[..., None], np.array(grey), np.array([0.035, 0.028, 0.025])); return Image.fromarray((np.clip(a * (1 - k) + c * k, 0, 1) * 255).astype('uint8'))
    return fn
def cast(o, d, A3):
    a, e1, e2 = A3; p = np.cross(d, e2); det = (e1 * p).sum(1); ok = abs(det) > 1e-12; inv = np.where(ok, 1 / np.where(ok, det, 1), 0); t = o - a; u = (t * p).sum(1) * inv; q = np.cross(t, e1); w = (q @ d) * inv; r = (e2 * q).sum(1) * inv
    h = ok & (u >= 0) & (w >= 0) & (u + w <= 1) & (r > 0); return r[h].min() if h.any() else None
def rig_vest(c, arm, wa, ch):
    # Chest rig cut as clean strips laid over the shirt: a band round the ribs and two shoulder straps
    v = c[0]; tri = np.array([[q[0][0], q[i][0], q[i + 1][0]] for q in c[2] for i in range(1, len(q) - 1)]); tri = tri[(arm[tri] < .5).all(1)]; A3 = (v[tri[:, 0]], v[tri[:, 1]] - v[tri[:, 0]], v[tri[:, 2]] - v[tri[:, 0]])
    P, T, F = [], [], []; mid = v[(arm < .2) & (v[:, 1] > wa) & (v[:, 1] < ch)]; zc = (mid[:, 2].min() + mid[:, 2].max()) / 2
    def grid(rows, su, sv):
        n = len(rows[0]); rows = np.array(rows); base = len(P)
        for i, r in enumerate(rows):
            for j, p in enumerate(r): P.append(p); T.append([j / (n - 1) * su, i / (len(rows) - 1) * sv])
        for i in range(len(rows) - 1):
            for j in range(n - 1): k = base + i * n + j; F.append([(x, x) for x in (k, k + 1, k + n + 1, k + n)])
    N = 56; ys = np.linspace(wa + .02, ch - .2, 12); R = np.zeros((len(ys), N))
    for i, y in enumerate(ys):
        for j in range(N): a = j / N * 2 * np.pi; d = np.array([np.sin(a), 0, np.cos(a)]); r = cast(np.array([0, y, zc]) + d * .7, -d, A3); R[i, j] = .7 - r if r else np.nan
        bad = np.isnan(R[i]); R[i][bad] = np.interp(np.where(bad)[0], np.where(~bad)[0], R[i][~bad])
    for _ in range(3): R = (R + np.roll(R, 1, 1) + np.roll(R, -1, 1)) / 3
    lift = np.array([.004] + [.02] * (len(ys) - 2) + [.004]); ys[0] += .003; ys[-1] -= .003
    grid([[[np.sin(a) * (R[i, j % N] + lift[i]), y, zc + np.cos(a) * (R[i, j % N] + lift[i])] for j in range(N + 1) for a in [j / N * 2 * np.pi]] for i, y in enumerate(ys)], .8, .3)
    for s in (-1, 1):
        rows = []; cy = ch - .215
        for xo, l in ((-.031, .003), (-.028, .021), (0, .024), (.028, .021), (.031, .003)):
            row = []
            for a in np.linspace(0, np.pi, 26):
                x = s * (.098 + .012 * np.sin(a)) + xo; d = np.array([0, np.sin(a), np.cos(a)]); r = cast(np.array([x, cy, zc]) + d * .7, -d, A3); r = .7 - r if r else (row[-1][3] if row else .13); row.append([x, 0, 0, r, a])
            rr = np.array([q[3] for q in row]); 
            for _ in range(4): rr[1:-1] = (rr[:-2] + rr[1:-1] * 2 + rr[2:]) / 4
            rows.append([[q[0], cy + np.sin(q[4]) * (k + l), zc + np.cos(q[4]) * (k + l)] for q, k in zip(row, rr)])
        grid(rows[::-1], .5, .06)
    P = np.array(P); near = np.array([np.argmin(((v - p) ** 2).sum(1) + (arm > .5) * 9) for p in P]); return P, np.array(T), F, c[3][near]
def person(name, shape, height, items, skin, hide_extra=()):
    global HEAD
    v = BV.copy()
    for n, a in shape: v = v + target(n) * a
    body = sorted({x[0] for q in BF for x in q}); lo = v[body][:, 1].min(); s = height / (v[body][:, 1].max() - lo)
    v = (v - [0, lo, 0]) * s
    neck = joint(v, RIG['head']['head']); top = v[body][:, 1].max(); hb = np.array([v[i] for i in body if v[i][1] > neck[1]]); HEAD = (neck[1] - 0.02, top, hb[:, 2].min(), hb[:, 2].max(), abs(hb[:, 0]).max())
    parts, dele = [], set()
    for label, path, opt in items:
        r = wear(v, path, **opt); dele |= r[4]; parts.append((label, r[:4]))
    c = dict(parts)['cloth']; arm = c[3][:, [order.index(b) for b in order if 'arm' in b or 'hand' in b or 'thigh' in b]].sum(1); ch, wa = joint(v, RIG['neck_01']['head'])[1], joint(v, RIG['spine_01']['head'])[1]
    parts.append(('vest', rig_vest(c, arm, wa, ch)))
    f = [q for q in BF if not all(x[0] in dele for x in q)]; parts.insert(0, ('skin', (v, BT, f, W)))
    head = {'bones': [[b, order.index(RIG[b]['parent']) if RIG[b]['parent'] else -1, [round(float(x), 5) for x in joint(v, RIG[b]['head'])], [round(float(x), 5) for x in joint(v, RIG[b]['tail'])]] for b in order], 'parts': [], 'head': [round(float(x), 4) for x in HEAD], 'waist': round(float(wa), 4)}
    blob = b''
    sole = min((min(p[1] for p in d[0]) for l, d in parts if l == 'boots'), default=0); head['sole'] = round(float(-sole), 4)
    for label, d in parts:
        P, N, U, J, K, I = pack(*d); n = len(P); off = len(blob)
        blob += np.asarray(P, '<f4').tobytes() + np.round(np.asarray(U) * 65535).clip(0, 65535).astype('<u2').tobytes()
        nn = np.zeros((n, 4), 'i1'); nn[:, :3] = np.round(np.asarray(N) * 127); blob += nn.tobytes() + np.asarray(J, 'u1').tobytes()
        kk = np.round(np.asarray(K) * 255).astype(int); kk[:, 0] += 255 - kk.sum(1); blob += kk.astype('u1').tobytes() + np.asarray(I, '<u2' if n < 65536 else '<u4').tobytes(); blob += b'\0' * (-len(blob) % 4)
        head['parts'].append({'name': label, 'at': off, 'verts': n, 'index': len(I)})
    open(f'{O}/{name}.bin', 'wb').write(blob); json.dump(head, open(f'{O}/{name}.json', 'w'), separators=(',', ':')); print(name, {p['name']: p['index'] // 3 for p in head['parts']}, len(blob) // 1024, 'KB', 'sole', head['sole'])
    tex(skin[0], f'{name}_skin.jpg', 2048, beard(v, *skin[1]) if skin[1] else None)
M = 'macrodetails/'
lids = lambda a, b=0: [(f'eyes/{s}-eye-{n}', k) for s in 'lr' for n, k in (('height2-decr', a), ('height1-decr', a * .6), ('height3-decr', a * .6), ('bag-incr', b)) if k]
person('boone', lids(.85, .25) + [(M + 'african-male-young', 1), (M + 'universal-male-young-maxmuscle-averageweight', .75), (M + 'universal-male-young-averagemuscle-averageweight', .25)], 1.84,
  [('cloth', 'clothes/male_casualsuit03/male_casualsuit03', {}), ('boots', 'clothes/shoes02/shoes02', {}), ('hair', 'hair/afro01/afro01', {'puff': .5}), ('eyes', 'eyes/low-poly/low-poly', {}), ('brows', 'eyebrows/eyebrow001/eyebrow001', {})], ('skins/middleage_african_male/middleage_darkskinned_male_diffuse.png', (.8, [.12, .115, .11])))
person('guard2', lids(.7, .3) + [(M + 'african-male-young', .35), (M + 'caucasian-male-young', .65), (M + 'universal-male-young-averagemuscle-averageweight', .5), (M + 'universal-male-young-maxmuscle-averageweight', .5)], 1.83,
  [('cloth', 'clothes/male_casualsuit03/male_casualsuit03', {}), ('boots', 'clothes/shoes02/shoes02', {}), ('hair', 'hair/short02/short02', {'puff': .45}), ('eyes', 'eyes/low-poly/low-poly', {}), ('brows', 'eyebrows/eyebrow002/eyebrow002', {})], ('skins/middleage_caucasian_male/middleage_lightskinned_male_diffuse.png', (.75, [.1, .08, .07])))
person('guard', lids(.6) + [(M + 'caucasian-male-young', .6), (M + 'asian-male-young', .4), (M + 'universal-male-young-averagemuscle-averageweight', 1)], 1.79,
  [('cloth', 'clothes/male_casualsuit03/male_casualsuit03', {}), ('boots', 'clothes/shoes02/shoes02', {}), ('hair', 'hair/short02/short02', {'puff': .45}), ('eyes', 'eyes/low-poly/low-poly', {}), ('brows', 'eyebrows/eyebrow002/eyebrow002', {})], ('skins/young_caucasian_male/young_lightskinned_male_diffuse.png', (.45, [.2, .15, .12])))
person('okafor', lids(.45) + [(M + 'african-female-young', 1), (M + 'universal-female-young-averagemuscle-averageweight', 1)], 1.7,
  [('cloth', 'clothes/male_casualsuit03/male_casualsuit03', {}), ('boots', 'clothes/shoes02/shoes02', {}), ('hair', 'hair/afro01/afro01', {'puff': .8}), ('eyes', 'eyes/low-poly/low-poly', {}), ('brows', 'eyebrows/eyebrow004/eyebrow004', {})], ('skins/young_african_female/' + [x for x in os.listdir(f'{A}/skins/young_african_female') if 'diff' in x and x.endswith('.png')][0], None))
person('tanner', lids(.8, .5) + [(M + 'caucasian-male-old', .35), (M + 'caucasian-male-young', .65), (M + 'universal-male-young-maxmuscle-averageweight', .9), (M + 'universal-male-old-maxmuscle-averageweight', .1)], 1.9,
  [('cloth', 'clothes/male_casualsuit03/male_casualsuit03', {}), ('boots', 'clothes/shoes02/shoes02', {}), ('hair', 'hair/short02/short02', {'puff': .8}), ('eyes', 'eyes/low-poly/low-poly', {}), ('brows', 'eyebrows/eyebrow003/eyebrow003', {})], ('skins/old_caucasian_male/' + [x for x in sorted(os.listdir(f'{A}/skins/old_caucasian_male')) if x.endswith('.png') and 'diff' in x][0], (.5, [.6, .57, .53])))
tex('clothes/male_casualsuit03/male_casualsuit03_diffuse.png', 'cloth.jpg', 1024, cloth([.62, .62, .62]))
tex('clothes/male_casualsuit03/male_casualsuit03_normal.png', 'cloth_n.jpg', 1024)
tex('clothes/shoes02/shoes02_diffuse.png', 'boots.jpg', 512, cloth([.21, .18, .155], 1, True))
tex('hair/afro01/' + [x for x in os.listdir(f'{A}/hair/afro01') if 'diff' in x][0], 'afro.png', 512, None, True)
im = Image.open(f'{A}/hair/short02/short02_diffuse.png').convert('RGBA'); a = np.asarray(im).astype(float); l = a[..., :3].mean(2); k = np.clip(l / l[a[..., 3] > 128].mean() * 150, 0, 255); Image.fromarray(np.dstack([k, k, k, a[..., 3]]).astype('uint8')).resize((512, 512), Image.LANCZOS).save(f'{O}/short.png')
r = np.random.default_rng(1); y, x = np.mgrid[0:256, 0:256]; w = .8 + .1 * np.sin(x * np.pi / 2) * np.sin(y * np.pi / 2) + r.normal(0, .05, (256, 256)); Image.fromarray((np.clip(w, 0, 1) * 255).astype('uint8')).convert('RGB').save(f'{O}/canvas.jpg', quality=85)
tex('eyes/materials/brown_eye.png', 'eyes.png', 256, None, True)
tex('eyebrows/eyebrow001/eyebrow001.png', 'brows.png', 256, None, True)
