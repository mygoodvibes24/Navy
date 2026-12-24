// Skinned characters. Bodies come from assets/people (see tools/build_people.py).
// Movement is procedural: feet are planted by distance travelled and hands are solved onto the weapon.
window.People = (() => {
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), DATA = {}, TEX = {}, L = (a, b, k) => a + (b - a) * k, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = k => k * k * (3 - 2 * k), E = new T.Euler();
  const rot = (x, y = 0, z = 0) => Q().setFromEuler(E.set(x, y, z, 'YXZ')), UP = V(0, 1, 0);
  const LOOK = {
    boone: { shirt: '#4c5a58', legs: '#625b45', vest: '#8a7750', hair: 'afro', hairCol: '#4a4542', skin: '#ffffff', brow: '#120d0b' },
    guard: { shirt: '#7d7450', legs: '#50493a', vest: '#4b4636', hair: 'short', hairCol: '#4a3423', skin: '#d9b49c', brow: '#3a2a1e' },
    guard2: { shirt: '#6a6f52', legs: '#454238', vest: '#3f3d33', hair: 'short', hairCol: '#1d1612', skin: '#b98a68', brow: '#17100c' },
    tanner: { shirt: '#7c3024', legs: '#33302f', vest: '#26272b', hair: 'short', hairCol: '#d9d4c8', skin: '#dcbcaa', brow: '#b8b0a2' },
    okafor: { shirt: '#c8c1ac', legs: '#39465a', vest: '#39465a', hair: 'afro', hairCol: '#3a3230', skin: '#ffffff', brow: '#100b0a', noVest: 1 }
  };
  async function load(kinds, tick) {
    const base = 'assets/people/', tl = new T.TextureLoader(); let n = 0; const files = ['cloth.jpg', 'cloth_n.jpg', 'boots.jpg', 'canvas.jpg', 'afro.png', 'short.png', 'eyes.png', 'brows.png', ...kinds.map(k => k + '_skin.jpg')], all = files.length + kinds.length, done = () => tick && tick(++n / all);
    await Promise.all(files.map(async f => { const t = await tl.loadAsync(base + f); if (!f.includes('_n')) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; TEX[f.split('.')[0]] = t; done(); }));
    await Promise.all(kinds.map(async k => { const [j, b] = await Promise.all([fetch(base + k + '.json').then(r => r.json()), fetch(base + k + '.bin').then(r => r.arrayBuffer())]); DATA[k] = prep(k, j, b); done(); }));
  }
  function prep(kind, j, buf) {
    const look = LOOK[kind], geo = {}, mats = {}, tint = [new T.Color(look.shirt), new T.Color(look.legs)];
    for (const p of j.parts) {
      const g = new T.BufferGeometry(), n = p.verts; let o = p.at; const at = (A, k, s, norm) => { const a = new A(buf, o, n * k); o += a.byteLength; return new T.BufferAttribute(a, k, norm); };
      g.setAttribute('position', at(Float32Array, 3)); g.setAttribute('uv', at(Uint16Array, 2, 0, true)); g.setAttribute('normal', at(Int8Array, 4, 0, true)); g.setAttribute('skinIndex', at(Uint8Array, 4)); g.setAttribute('skinWeight', at(Uint8Array, 4, 0, true));
      g.setIndex(new T.BufferAttribute(n < 65536 ? new Uint16Array(buf, o, p.index) : new Uint32Array(buf, o, p.index), 1));
      if (p.name === 'cloth') { const c = new Float32Array(n * 3), pos = g.attributes.position; for (let i = 0; i < n; i++) { const t = tint[pos.getY(i) > j.waist - 0.03 ? 0 : 1]; c[i * 3] = t.r; c[i * 3 + 1] = t.g; c[i * 3 + 2] = t.b; } g.setAttribute('color', new T.BufferAttribute(c, 3)); }
      geo[p.name] = g;
    }
    const M = o => new T.MeshStandardMaterial(o); // subtle rim keeps people readable against dark walls
    mats.skin = M({ map: TEX[kind + '_skin'], color: look.skin, roughness: 0.62 }); mats.cloth = M({ map: TEX.cloth, normalMap: TEX.cloth_n, vertexColors: true, roughness: 0.92, side: T.DoubleSide }); TEX.canvas.wrapS = TEX.canvas.wrapT = T.RepeatWrapping; TEX.canvas.repeat.set(5, 5); mats.vest = M({ map: TEX.canvas, bumpMap: TEX.canvas, bumpScale: 1.2, color: look.vest, roughness: 0.85, side: T.DoubleSide }); mats.boots = M({ map: TEX.boots, roughness: 0.6 });
    mats.hair = look.hair && M({ map: TEX[look.hair], color: look.hairCol, alphaTest: 0.35, roughness: 0.9, side: T.DoubleSide }); mats.eyes = M({ map: TEX.eyes, roughness: 0.15 }); mats.brows = M({ map: TEX.brows, color: look.brow, alphaTest: 0.3, transparent: true, side: T.DoubleSide });
    for (const k in mats) if (mats[k]) mats[k].onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float rimK = pow(1. - saturate(dot(normalize(vViewPosition), normal)), 3.); totalEmissiveRadiance += rimK * diffuseColor.rgb * vec3(.32,.42,.75);' + (k === 'skin' ? `\n totalEmissiveRadiance += diffuseColor.rgb * vec3(${kind === 'boone' ? '.085,.08,.085' : '.02,.02,.022'});` : '')); if (k === 'skin') s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float hl=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));outgoingLight*=hl>.32?(.32+(hl-.32)/(1.+(hl-.32)*2.6))/hl:1.;\n#include <opaque_fragment>'); };
    const names = j.bones.map(b => b[0]), ix = n => names.indexOf(n), head = n => V(...j.bones[ix(n)][2]), R = { names, ix, parent: j.bones.map(b => b[1]), pos: j.bones.map(b => V(...b[2])) };
    R.off = R.pos.map((p, i) => R.parent[i] < 0 ? p.clone() : p.clone().sub(R.pos[R.parent[i]]));
    const frame = (d, p) => { const y = d.clone().normalize().negate(), x = V().crossVectors(y, p).normalize(), z = V().crossVectors(x, y); return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); };
    R.frame = frame; R.limb = {};
    for (const s of ['l', 'r']) {
      const side = s === 'l' ? 1 : -1, sh = head('upperarm_' + s), el = head('lowerarm_' + s), wr = head('hand_' + s), hipP = head('thigh_' + s), kn = head('calf_' + s), an = head('foot_' + s);
      const f = head('middle_01_' + s).sub(wr).normalize(), n = V().crossVectors(head('index_01_' + s).sub(wr), head('pinky_01_' + s).sub(wr)).normalize(); if (n.dot(V(-side * 0.6, -0.8, 0)) < 0) n.negate();
      R.limb[s] = { side, a: sh.distanceTo(el), b: el.distanceTo(wr), ua: frame(el.clone().sub(sh), V(0, 0, -1)).invert(), la: frame(wr.clone().sub(el), V(0, 0, -1)).invert(), ha: frame(f, n).invert(), curl: V().crossVectors(f, n).normalize(), c: hipP.distanceTo(kn), d: kn.distanceTo(an), ul: frame(kn.clone().sub(hipP), V(0, 0, 1)).invert(), ll: frame(an.clone().sub(kn), V(0, 0, 1)).invert() };
      R.limb[s].palm = head('middle_01_' + s).distanceTo(wr);
    }
    return { j, geo, mats, R };
  }
  // ---------- weapons (own designs) ----------
  const steel = () => new T.MeshStandardMaterial({ color: '#4a5058', roughness: 0.32, metalness: 0.85 }), black = () => new T.MeshStandardMaterial({ color: '#23262b', roughness: 0.5, metalness: 0.4 }), wood = () => new T.MeshStandardMaterial({ color: '#7a4a26', roughness: 0.55 });
  const part = (g, m, x, y, z, rx = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; return o; }, B = (x, y, z) => new T.BoxGeometry(x, y, z), C = (r, l, r2 = r) => new T.CylinderGeometry(r, r2, l, 16);
  function rounded(w, h, d, r = 0.006) { const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b - r); s.lineTo(a, -b - r); s.lineTo(a + r, -b); s.lineTo(a + r, b); s.lineTo(a, b + r); s.lineTo(-a, b + r); s.lineTo(-a - r, b); s.lineTo(-a - r, -b); const g = new T.ExtrudeGeometry(s, { depth: d - r * 2, bevelSize: r * 0.6, bevelThickness: r, bevelSegments: 2, steps: 1 }); g.translate(0, 0, -d / 2 + r); return g; }
  function pistol() { // gas dart pistol: origin at the grip, +z forward
    const g = new T.Group(), s = steel(), b = black(); g.slide = new T.Group();
    g.slide.add(part(rounded(0.034, 0.036, 0.205), s, 0, 0.062, 0.055), part(B(0.004, 0.01, 0.01), b, 0, 0.085, 0.145), part(B(0.022, 0.01, 0.012), b, 0, 0.085, -0.035)); for (let i = 0; i < 5; i++) g.slide.add(part(B(0.036, 0.024, 0.003), b, 0, 0.063, -0.038 + i * 0.008));
    g.add(g.slide, part(rounded(0.03, 0.026, 0.175), b, 0, 0.034, 0.05), part(rounded(0.031, 0.125, 0.052, 0.008), wood(), 0, -0.03, -0.018, -0.2), part(B(0.012, 0.005, 0.055), b, 0, -0.004, 0.045), part(B(0.012, 0.035, 0.005), b, 0, 0.012, 0.072), part(B(0.008, 0.024, 0.007), s, 0, 0.012, 0.035, 0.25));
    g.add(part(C(0.0195, 0.175), b, 0, 0.062, 0.245, Math.PI / 2), part(C(0.021, 0.012), s, 0, 0.062, 0.17, Math.PI / 2), part(C(0.021, 0.01), s, 0, 0.062, 0.328, Math.PI / 2), part(C(0.013, 0.09), s, 0, 0.022, 0.12, Math.PI / 2));
    g.muzzle = V(0, 0.062, 0.34); g.grip = { r: V(0, -0.025, -0.018), l: V(0.006, -0.04, 0.012) }; return g;
  }
  function rifle(kind) { // stocky battle carbine with side-swept magazine
    const g = new T.Group(), s = steel(), b = black(), w = kind === 'tanner' ? black() : wood();
    g.add(part(rounded(0.042, 0.075, 0.26), b, 0, 0.045, 0.06), part(rounded(0.04, 0.052, 0.2), w, 0, 0.045, 0.29), part(C(0.0115, 0.33), s, 0, 0.055, 0.5, Math.PI / 2), part(C(0.017, 0.055), b, 0, 0.055, 0.66, Math.PI / 2), part(B(0.006, 0.045, 0.012), b, 0, 0.09, 0.6), part(B(0.02, 0.022, 0.03), b, 0, 0.095, 0.02));
    g.add(part(rounded(0.032, 0.11, 0.045, 0.007), w, 0, -0.03, -0.02, -0.28), part(rounded(0.028, 0.16, 0.055, 0.006), s, 0, -0.06, 0.12, 0.2), part(rounded(0.036, 0.085, 0.22, 0.01), w, 0, 0.015, -0.19, 0.06), part(B(0.038, 0.1, 0.012), b, 0, 0.008, -0.305), part(B(0.05, 0.008, 0.09), s, 0, 0.086, 0.09));
    g.muzzle = V(0, 0.055, 0.69); g.grip = { r: V(0, -0.02, -0.02), l: V(0, 0.018, 0.3) }; return g;
  }
  // ---------- build ----------
  function human(kind) {
    const D = DATA[kind], R = D.R, g = new T.Group(), tilt = new T.Group(), bones = R.names.map((n, i) => { const b = new T.Bone(); b.name = n; b.position.copy(R.off[i]); return b; }); g.add(tilt);
    R.parent.forEach((p, i) => (p < 0 ? tilt : bones[p]).add(bones[i])); g.updateMatrixWorld(true); const skel = new T.Skeleton(bones), h = { g, tilt, bones, kind, D, R, w: R.pos.map(p => p.clone()), q: R.pos.map(() => Q()), ph: 0, c: 0, low: 0, mv: V(), aim: 0, kick: 0, run: 0, grab: 0, held: 0, wall: 0, lean: 0, lift: 0, t: Math.random() * 9, meshes: [] };
    for (const p in D.geo) { if (p === 'vest' && LOOK[kind].noVest) continue; const m = new T.SkinnedMesh(D.geo[p], D.mats[p]); m.castShadow = p !== 'eyes' && p !== 'brows'; m.receiveShadow = true; m.frustumCulled = false; tilt.add(m); m.bind(skel, new T.Matrix4()); h.meshes.push(m); }
    const on = (b, o, x, y, z) => { const p = R.pos[R.ix(b)]; o.position.set(x - p.x, y - p.y, z - p.z); bones[R.ix(b)].add(o); return o; }, H = D.j.head, wa = D.j.waist, mat = (c, r = 0.8, m = 0) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), sp = n => R.pos[R.ix(n)];
    const zc = sp('spine_02').z, canvas = D.mats.vest, dark = mat('#1d1d1f', 0.6);
    if (kind !== 'okafor') {
      const front = zc + 0.178, belt = on('pelvis', part(new T.TorusGeometry(0.165, 0.021, 6, 28), dark, 0, 0, 0, Math.PI / 2), 0, wa - 0.055, zc + 0.012); belt.scale.set(1.05, 0.8, 1.6);
      for (const x of [-0.105, 0, 0.105]) on('spine_01', part(rounded(0.088, 0.125, 0.05, 0.012), canvas), x, wa + 0.09, front + (x ? -0.012 : 0.006)); for (const s of [-1, 1]) if (kind !== 'boone' || s > 0) on('pelvis', part(rounded(0.05, 0.12, 0.09, 0.012), canvas), s * 0.185, wa - 0.075, zc + 0.02);
    }
    if (kind === 'boone') {
      const hs = on('pelvis', part(rounded(0.05, 0.17, 0.075, 0.012), dark), -0.205, wa - 0.15, zc + 0.02); hs.rotation.x = 0.05;
      on('spine_03', part(rounded(0.25, 0.32, 0.12, 0.035), canvas), 0, wa + 0.26, zc - 0.185); on('spine_03', part(rounded(0.18, 0.12, 0.05, 0.02), mat('#6e5f3e')), 0, wa + 0.2, zc - 0.26); on('spine_03', part(C(0.055, 0.27), mat('#514a35')), 0, wa + 0.45, zc - 0.17).rotation.z = Math.PI / 2;
      const la = new T.Group(); la.add(part(C(0.026, 0.05), dark, 0, 0, 0, Math.PI / 2), part(C(0.021, 0.006), new T.MeshBasicMaterial({ color: '#ffb04a' }), 0, 0, 0.027, Math.PI / 2)); on('spine_03', la, 0.115, wa + 0.33, zc + 0.15);
    } else if (kind.startsWith('guard')) {
      const cw = H[4] * 1.1, cz = (H[2] + H[3]) / 2, d = (H[3] - H[2]) / 2 * 1.06, y = H[0] + (H[1] - H[0]) * 0.7, m = mat(kind === 'guard' ? '#5d5539' : '#474a3a', 0.95), dome = new T.Mesh(new T.SphereGeometry(1, 28, 12, 0, 6.3, 0, 1.6), m); dome.scale.set(cw * 1.07, (H[1] - y) * 1.42, d * 1.08); dome.castShadow = true; on('head', dome, 0, y, cz - 0.005); const band = new T.Mesh(new T.CylinderGeometry(1.015, 1.02, 0.035, 28, 1, true), mat('#4a432d', 0.95)); band.scale.set(cw * 1.075, 1.25, d * 1.085); on('head', band, 0, y + 0.012, cz - 0.005);
      const brim = new T.Mesh(new T.CylinderGeometry(0.1, 0.106, 0.008, 28, 1, false, -1.15, 2.3), m); brim.scale.set(0.92, 1, 1.12); brim.rotation.x = 0.3; brim.castShadow = true; on('head', brim, 0, y + 0.004, cz + d * 0.42);
      const ua = sp('upperarm_l'), el = sp('lowerarm_l'), arm = new T.Mesh(new T.CylinderGeometry(0.063, 0.061, 0.075, 18, 1, true), mat('#c4501f', 0.9)); arm.quaternion.setFromUnitVectors(V(0, -1, 0), el.clone().sub(ua).normalize()); const mid = ua.clone().lerp(el, 0.5); on('upperarm_l', arm, mid.x, mid.y, mid.z - 0.004);
    } else if (kind === 'tanner') { const pl = mat('#33363c', 0.45, 0.5); on('spine_02', part(rounded(0.29, 0.31, 0.04, 0.03), pl), 0, wa + 0.24, zc + 0.165); on('spine_02', part(rounded(0.3, 0.35, 0.04, 0.03), pl), 0, wa + 0.25, zc - 0.14); for (const s of [-1, 1]) { const c = on('spine_03', part(rounded(0.12, 0.03, 0.17, 0.012), pl), s * 0.15, wa + 0.455, zc + 0.01); c.rotation.z = -s * 0.32; } }
    if (kind !== 'okafor') { h.gun = kind === 'boone' ? pistol() : rifle(kind); g.add(h.gun); h.gp = V(0, 1.1, 0.35); h.gq = Q(); }
    h.stand = R.pos[R.ix('pelvis')].y; h.ank = R.pos[R.ix('foot_l')].y; h.sole = D.j.sole; return h;
  }
  // ---------- pose ----------
  const X = V(), Y = V(), tq = Q(), FIN = { index: 0.82, middle: 0.95, ring: 1.05, pinky: 1.12 }, JNT = { '01': 0.85, '02': 1.15, '03': 0.75 };
  function setB(h, n, q) { const i = h.R.ix(n), p = h.R.parent[i]; h.q[i].copy(q); if (p >= 0) { h.w[i].copy(h.R.off[i]).applyQuaternion(h.q[p]).add(h.w[p]); h.bones[i].quaternion.copy(tq.copy(h.q[p]).invert().multiply(q)); } else h.bones[i].quaternion.copy(q); }
  function solve(h, up, lo, end, target, pole, a, b, ru, rl) { // two-bone reach
    const i = h.R.ix(up), s = h.w[i].copy(h.R.off[i]).applyQuaternion(h.q[h.R.parent[i]]).add(h.w[h.R.parent[i]]), d = X.copy(target).sub(s), len = cl(d.length(), 0.08, a + b - 0.004); d.normalize(); const k = (a * a + len * len - b * b) / (2 * len), hgt = Math.sqrt(Math.max(0, a * a - k * k)), pp = Y.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(), el = V().copy(s).addScaledVector(d, k).addScaledVector(pp, hgt), e = V().copy(s).addScaledVector(d, len), P = pp.clone();
    setB(h, up, h.R.frame(el.clone().sub(s), P).multiply(ru)); setB(h, lo, h.R.frame(e.clone().sub(el), P).multiply(rl)); return e;
  }
  // o: speed, vel {x,z} in world, face, crouch, aim, pitch, rifle, down, grab 0..1, held 0..1, wall, throwing 0..1, alert
  function pose(h, dt, o) {
    const R = h.R, k = r => 1 - Math.exp(-dt * r), sp = o.speed || 0, ez = (n, v, r) => { h[n] += (v - h[n]) * k(r); return h[n]; }; h.t += dt; h.kick *= Math.exp(-dt * 11);
    const c = ez('c', o.crouch ? 1 : 0, 9), aim = ez('aim', o.aim ? 1 : 0, 14), run = ez('run', cl((sp - 3.6) / 1.5), 7), grab = ez('grab', o.grab || 0, 10), held = ez('held', o.held || 0, 10), wall = ez('wall', o.wall && !o.aim ? 1 : 0, 9), thr = o.throwing || 0; h.low = o.down ? Math.min(1, h.low + dt * 1.25) : Math.max(0, h.low - dt * 1.4); const low = sm(h.low), fall = Math.sin(h.low * Math.PI);
    const f = h.g.rotation.y, vx = o.vel ? o.vel.x : Math.sin(f) * sp, vz = o.vel ? o.vel.z : Math.cos(f) * sp; X.set(vx * Math.cos(f) - vz * Math.sin(f), 0, vx * Math.sin(f) + vz * Math.cos(f)); h.mv.lerp(X, k(12)); const s = h.mv.length(), go = cl(s / 0.7) * (1 - low), dx = s > 0.05 ? h.mv.x / s : 0, dz = s > 0.05 ? h.mv.z / s : 1;
    const stride = L(0.85 + 0.44 * s, 1 + 0.42 * s, run) * L(1, 0.78, c), duty = L(0.63, 0.37, cl((s - 1.4) / 3.6)), A = stride * duty / 2; h.ph = (h.ph + s * dt / stride) % 1; const tau = Math.PI * 2, bob = Math.cos(h.ph * tau * 2), sway = Math.sin(h.ph * tau), br = Math.sin(h.t * 1.7) * 0.006;
    // pelvis and spine
    const py = h.stand + h.sole - 0.025 - c * 0.31 - 0.04 * run - bob * (0.018 + 0.03 * run) * go - fall * 0.32 - held * 0.1 - grab * 0.1, lean = c * 0.42 + run * 0.24 + go * 0.05 - wall * 0.16 - held * 0.28 + grab * 0.1 + (o.drag ? grab * 0.55 : 0) + aim * (o.rifle ? 0.08 : 0.03) + fall * 0.35, twist = sway * go * (0.09 + 0.1 * run);
    const pel = rot(lean * 0.25, twist, -sway * 0.03 * go); h.w[0].set(0, 0, 0); h.q[0].identity(); h.bones[0].quaternion.identity(); const pi = R.ix('pelvis'); h.w[pi].set(R.pos[pi].x + sway * 0.018 * go, py, R.pos[pi].z - c * 0.1 - lean * 0.05); h.bones[pi].position.copy(h.w[pi]).sub(R.pos[0]); h.q[pi].copy(pel); h.bones[pi].quaternion.copy(pel);
    const blade = aim * (o.rifle ? -0.5 : -0.12) * (1 - low), tw = -twist * 1.3; for (const [n, a] of [['spine_01', 0.45], ['spine_02', 0.75], ['spine_03', 1]]) setB(h, n, rot(lean * a + br + (o.sway ? Math.cos(h.t * 9) * 0.05 * o.sway : 0) - (o.pitch || 0) * -0.35 * aim * a, L(twist, tw, a) + blade * a, (o.sway || 0) * Math.sin(h.t * 7.5) * 0.13 * a));
    const look = o.look || 0, hp = (o.pitch || 0) * aim + fall * 0.4 - held * 0.25; setB(h, 'neck_01', rot(lean * 0.4 + hp * 0.4, look * 0.5, 0)); setB(h, 'head', rot(hp * 0.8 + 0.03 + c * 0.05 + (1 - aim) * Math.sin(h.t * 0.6) * 0.03, look + (1 - aim) * Math.sin(h.t * 0.37) * 0.12 * (1 - go), aim * (o.rifle ? 0.16 : 0)));
    // legs
    for (const n of ['l', 'r']) {
      const m = R.limb[n], p = (h.ph + (n === 'l' ? 0 : 0.5)) % 1; let along, up = 0, toe = 0; if (p < duty) { const t = p / duty; along = L(A, -A, t); toe = t > 0.62 ? (t - 0.62) * 1.5 * cl(s / 2) : t < 0.15 ? -(0.15 - t) * 1.8 : 0; if (t > 0.62) up = (t - 0.62) * 0.13; } else { const t = (p - duty) / (1 - duty); along = L(-A, A, sm(t)); up = Math.sin(t * Math.PI) * L(0.075, 0.2, cl(s / 5)) + Math.sin(Math.min(1, t * 1.7) * Math.PI) * 0.16 * run; toe = L(0.7 + 0.5 * run, -0.28, sm(t)); }
      const sx = m.side * (0.115 + c * 0.035 + aim * 0.035), sz = m.side * (0.075 + c * 0.14 + aim * 0.06 + wall * -0.04) - 0.01 + (c * -0.02), t = V(L(sx, m.side * L(0.085, 0.05, run) + dx * along, go), h.ank + h.sole + up * go, L(sz, dz * along - c * 0.02, go)); t.x += fall * m.side * 0.05; t.z += fall * 0.12 * m.side - held * 0.14;
      const kneeOut = m.side * (0.14 + c * 0.32); solve(h, 'thigh_' + n, 'calf_' + n, 'foot_' + n, t, V(kneeOut, 0.12, 1).normalize(), m.c, m.d, m.ul, m.ll); setB(h, 'foot_' + n, rot(toe * go + low * 0.55, m.side * (0.2 + c * 0.1) * (1 - go * 0.7), 0)); setB(h, 'ball_' + n, rot(p < duty ? 0 : toe * go * 0.4 + low * 0.5, m.side * 0.2 * (1 - go * 0.7), 0));
    }
    // clavicles, then the weapon, then hands on the weapon
    const chest = h.q[R.ix('spine_03')], cp = h.w[R.ix('spine_03')], at = (x, y, z) => V(x, y, z).applyQuaternion(chest).add(cp); for (const n of ['l', 'r']) setB(h, 'clavicle_' + n, chest.clone().multiply(rot(0, 0, R.limb[n].side * (0.05 + aim * 0.05 + grab * 0.1))));
    const swing = n => { const d = R.limb[n].side, w = sway * d * -1; return V(d * L(0.265, 0.23, run) + d * c * 0.02, py + L(-0.1, 0.13, run) + Math.abs(w) * 0.05 * go + c * 0.2, 0.05 + w * go * L(L(0.2, 0.08, c), 0.3, run) + c * 0.19 + run * 0.09); };
    const hands = {}, sh = h.w[R.ix('neck_01')]; let sup = 1;
    if (h.gun) {
      const gp = V(), gq = Q(), pit = o.pitch || 0; if (o.rifle) { if (aim > 0.5) { const e = rot(pit, 0, 0); gp.set(-0.105, sh.y + 0.005, sh.z + 0.2); gq.copy(e); } else { gp.copy(at(-0.13, -0.055 - run * 0.02, 0.21)); gq.copy(rot(L(0.55, 0.15, run) + Math.sin(h.t * 1.7) * 0.01, L(0.95, 0.8, run), 0)); } }
      else if (aim > 0.5) { const e = V(0, 0, 0.57).applyQuaternion(rot(pit, 0, 0)); gp.set(-0.045, sh.y + 0.02, sh.z).add(e); gq.copy(rot(pit, 0, 0)); }
      else { const pq = h.q[pi]; gp.copy(V(-0.212, -0.075, 0.005).applyQuaternion(pq).add(h.w[pi])); gq.copy(pq).multiply(rot(1.5 - c * 0.35, 0, -0.06)); sup = 0; } // holstered on the right hip
      gp.z -= h.kick * 0.07; gp.y += h.kick * 0.025; gq.multiply(rot(-h.kick * (o.rifle ? 0.1 : 0.42), 0, 0)); if (h.gun.slide) h.gun.slide.position.z = -Math.max(0, h.kick - 0.35) * 0.055;
      if (o.fresh || (!o.rifle && aim < 0.06)) { h.gp.copy(gp); h.gq.copy(gq); } h.gp.lerp(gp, k(aim > 0.02 && aim < 0.98 ? 16 : 26)); h.gq.slerp(gq, k(20)); h.sup = L(h.sup === undefined ? 1 : h.sup, sup * (1 - thr) * (1 - grab) * (1 - held), k(12));
      const loose = Math.max(low, held * 0.999); h.gun.visible = kindShow(h, o); h.gun.position.copy(h.gp); h.gun.quaternion.copy(h.gq); if (loose > 0.02 && o.rifle) { h.gun.position.lerp(V(-0.45, 0.05, 0.25), sm(cl(loose * 1.5))); h.gun.quaternion.slerp(rot(0, 0.7, 1.5), sm(cl(loose * 1.5))); }
      const fw = V(0, 0, 1).applyQuaternion(h.gq), lf = V(1, 0, 0).applyQuaternion(h.gq), gu = V(0, 1, 0).applyQuaternion(h.gq), pt = v => v.clone().applyQuaternion(h.gq).add(h.gp); hands.r = { f: fw.clone().multiplyScalar(0.9).addScaledVector(gu, -0.42).normalize(), n: lf.clone(), p: pt(h.gun.grip.r), curl: 1.15 };
      hands.l = o.rifle ? { f: lf.clone().multiplyScalar(-0.75).addScaledVector(fw, 0.6).addScaledVector(gu, 0.25).normalize(), n: gu.clone(), p: pt(h.gun.grip.l), curl: 0.85 } : { f: fw.clone().multiplyScalar(0.95).addScaledVector(gu, -0.2).addScaledVector(lf, -0.25).normalize(), n: lf.clone().negate(), p: pt(h.gun.grip.l), curl: 1.05 };
    }
    for (const n of ['r', 'l']) {
      const m = R.limb[n], H = hands[n], free = swing(n); let w = H ? (n === 'l' ? h.sup : (1 - Math.max(grab, held)) * (o.rifle ? 1 : sm(cl(aim * 5)))) * (1 - low) : 0; const tgt = free.clone(); let ff = null, nn = null, curl = 0.45 + run * 0.6 + c * 0.45;
      const pole = V(m.side * L(0.5, 0.75, aim), -0.75 - run * 0.1, -0.55 - run * 0.8); if (H) { const wr = H.p.clone().addScaledVector(H.f, -m.palm * 0.86).addScaledVector(H.n, -0.028); tgt.lerp(wr, w); if (w > 0.5) { ff = H.f; nn = H.n; curl = H.curl; } }
      if (thr && n === 'l') { const a = L(-1.9, 1.1, thr); tgt.lerp(V(0.27, sh.y + 0.02 + Math.cos(a * 0.8) * 0.28, sh.z + Math.sin(a) * 0.42), 1); curl = thr > 0.6 ? 0.1 : 1; }
      if (grab > 0.01) { const a = o.drag ? V(m.side * 0.13, py + 0.02, 0.44) : n === 'l' ? V(-0.09, sh.y - 0.06, 0.46) : V(-0.1, sh.y - 0.14, 0.2); if (o.grip) a.copy(o.grip[n]); tgt.lerp(a, grab); if (grab > 0.5) { ff = null; curl = o.drag ? 1.3 : 1.05; } }
      if (held > 0.01) { const a = o.grip ? o.grip[n].clone() : V(m.side * 0.1 - 0.02, sh.y - 0.07, sh.z + 0.2); a.y += Math.sin(h.t * 13 + m.side * 2) * 0.018 * (o.sway || 0); tgt.lerp(a, held); curl = 1.25; }
      if (low > 0.01) { tgt.lerp(V(m.side * 0.42, sh.y - 0.33 + (n === 'l' ? 0.18 : 0), 0.0), low); curl = L(curl, 0.35, low); }
      const wrist = solve(h, 'upperarm_' + n, 'lowerarm_' + n, 'hand_' + n, tgt, pole.applyQuaternion(chest), m.a, m.b, m.ua, m.la); if (!ff) { ff = wrist.clone().sub(h.w[R.ix('lowerarm_' + n)]).normalize(); nn = V(-m.side, 0, 0.15); nn.addScaledVector(ff, -nn.dot(ff)).normalize(); }
      setB(h, 'hand_' + n, R.frame(ff, nn).multiply(m.ha)); const tr = n === 'r' && H && w > 0.5; for (const fn of ['index', 'middle', 'ring', 'pinky']) for (const j of ['01', '02', '03']) h.bones[R.ix(`${fn}_${j}_${n}`)].quaternion.copy(tr && fn === 'index' ? Q().setFromAxisAngle(m.curl, j === '01' ? (o.aim ? 0.35 : 0.1) : 0.55) : Q().setFromAxisAngle(m.curl, curl * FIN[fn] * JNT[j])); for (const j of ['02', '03']) h.bones[R.ix(`thumb_${j}_${n}`)].quaternion.copy(Q().setFromAxisAngle(m.curl, curl * 0.35));
    }
    ez('lift', o.lifted ? 1 : 0, 7); h.tilt.rotation.x = -(1.5 - 0.42 * h.lift) * sm(cl(h.low * 1.7 - 0.7)); h.tilt.position.y = 0.13 * sm(cl(h.low * 1.7 - 0.7)); h.tilt.position.z = 0.75 * sm(cl(h.low * 1.7 - 0.7));
  }
  const kindShow = () => true;
  const muzzle = h => h.gun.localToWorld(h.gun.muzzle.clone());
  return { load, human, pose, muzzle, rounded, part };
})();
