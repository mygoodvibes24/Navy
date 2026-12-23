// Builds a level's scenery and answers questions about it: what is solid, what blocks sight, how to walk there.
window.World = class {
  constructor(def, done) {
    const { M, box, mesh, glow, flat, sph } = Models, T = THREE, S = this.scene = new T.Scene();
    this.def = def; this.W = def.map[0].length; this.D = def.map.length; this.X = this.W * 2; this.Z = this.D * 2;
    this.H = []; this.B = []; this.spin = [];
    const edge = (c, r) => !c || !r || c === this.W - 1 || r === this.D - 1;
    const tall = { c: 2.5, l: 1.1, T: 3.6 };
    for (let r = 0; r < this.D; r++) for (let c = 0; c < this.W; c++) {
      const k = def.map[r][c]; this.H.push(k === '#' ? (edge(c, r) ? def.edgeH : def.wallH) : k === 'G' ? 4 : tall[k] || 0); this.B.push(k !== '.');
    }
    const yard = def.kind === 'yard', hall = def.kind === 'hall', crest = def.kind === 'crest';
    const sky = hall ? '#0c0d1c' : '#141638'; S.background = new T.Color(sky); S.fog = new T.Fog(sky, 22, hall ? 62 : 120);
    S.add(new T.HemisphereLight('#7480d8', '#3a2b2c', hall ? 0.95 : 1.15));
    const moon = this.moon = new T.DirectionalLight('#93a5ff', hall ? 0.7 : 1.7), cx = this.X / 2, cz = this.Z / 2;
    moon.position.set(cx - 22, 42, cz + 20); moon.target.position.set(cx, 0, cz); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.05;
    Object.assign(moon.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 110 }); S.add(moon, moon.target);
    const floor = new T.Mesh(new T.PlaneGeometry(this.X, this.Z), M.floor.clone()); floor.material.map = M.floor.map.clone(); floor.material.map.repeat.set(this.X / 4, this.Z / 4);
    floor.rotation.x = -Math.PI / 2; floor.position.set(cx, 0, cz); floor.receiveShadow = true; S.add(floor);
    // Merge equal cells into rectangles so each block of wall is one mesh
    const used = new Set(); let n = 0;
    for (let r = 0; r < this.D; r++) for (let c = 0; c < this.W; c++) {
      const k = def.map[r][c]; if (k === '.' || used.has(r * 99 + c)) continue;
      const ok = (x, y) => y < this.D && x < this.W && def.map[y][x] === k && !used.has(y * 99 + x) && this.H[y * this.W + x] === this.H[r * this.W + c];
      let w = 1, d = 1; while (ok(c + w, r)) w++; for (;; d++) { let all = true; for (let i = 0; i < w; i++) all = all && ok(c + i, r + d); if (!all) break; }
      for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) used.add((r + y) * 99 + c + x);
      const x = c * 2 + w, z = r * 2 + d, h = this.H[r * this.W + c], put = (o, y = h / 2) => { o.position.set(x, y, z); S.add(o); return o; };
      if (k === '#') { put(box(w * 2, h, d * 2, M.wall, 4)); if (h > 1.5) put(box(w * 2 + 0.14, 0.18, d * 2 + 0.14, M.steel), h); }
      else if (k === 'c') { put(box(w * 2 - 0.06, h, d * 2 - 0.06, M.c[n++ % 3])); }
      else if (k === 'l') put(box(w * 2 - 0.1, h, d * 2 - 0.1, M.low));
      else if (k === 'G') { this.gate = put(box(w * 2, 4, 0.5, M.gate)); this.gatePos = { x, z: z + 1 }; const l = this.gateLamp = mesh(sph, glow('#ff4433'), x, 4.35, z + 0.6, 0.18, 0.18, 0.18); S.add(l); put(box(w * 2 + 0.8, 0.5, 1, M.steel), 4.3); }
      else if (k === 'T') {
        put(box(w * 2, 1.3, d * 2, M.steel)); const cy = put(new T.Mesh(new T.CylinderGeometry(2.6, 2.8, 2.3, 28), M.c[1]), 2.4); cy.castShadow = true;
        const rot = new T.Group(); for (let i = 0; i < 6; i++) { const b = box(4.4, 0.14, 0.3, M.gate); b.rotation.y = i * Math.PI / 6; rot.add(b); } put(rot, 3.75); this.spin.push(rot); put(mesh(new T.CylinderGeometry(0.5, 0.5, 5.4, 12), M.steel), 6.2);
      } else if (k === '~') { const p = new T.Mesh(new T.PlaneGeometry(w * 2, d * 2), new T.MeshStandardMaterial({ color: '#16305a', roughness: 0.12, metalness: 0.7, emissive: '#0a1c3c' })); p.rotation.x = -Math.PI / 2; put(p, 0.05); for (const s of [-1, 1]) { const e = put(box(w * 2, 0.22, 0.16, M.gate), 0.11); e.position.z += s * d; } }
    }
    if (hall) for (let x = 6; x < this.X; x += 12) { const b = box(0.5, 0.7, this.Z, M.steel); b.position.set(x, 8.4, cz); S.add(b); }
    else this.outdoors(yard, cx, cz);
    // Lamps: [column, row, breaker group]
    this.lamps = def.lamps.map(([c, r, g]) => {
      const p = this.at(c, r), y = hall ? 5.6 : 4.8, l = new T.PointLight('#ffa440', 60, 15, 1.7), bulb = mesh(sph, glow('#ffd08a'), p.x, y, p.z, 0.16, 0.12, 0.16);
      l.position.set(p.x, y - 0.3, p.z); bulb.castShadow = false;
      const shaft = new T.Mesh(new T.CylinderGeometry(0.2, 3.4, y, 28, 1, true), new T.MeshBasicMaterial({ color: '#ff9b3a', map: Models.fade, transparent: true, opacity: 0.16, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); shaft.position.set(p.x, y / 2, p.z);
      const hood = mesh(new T.ConeGeometry(0.42, 0.3, 14, 1, true), M.steel, p.x, y + 0.14, p.z), pole = mesh(new T.CylinderGeometry(0.02, 0.02, 3, 5), M.steel, p.x, y + 1.7, p.z);
      if (!hall) { const a = box(0.12, y + 0.4, 0.12, M.steel); a.position.set(p.x + 0.8, y / 2, p.z + 0.8); pole.scale.set(2, 0.38, 2); pole.rotation.set(0.8, 0, -0.8); pole.position.set(p.x + 0.4, y + 0.3, p.z + 0.4); S.add(a); }
      S.add(l, bulb, shaft, hood, pole); return { x: p.x, z: p.z, g, on: true, l, bulb, shaft };
    });
    const cabinet = (c, r, col) => { const p = this.at(c, r), b = box(0.7, 1.35, 0.4, M.steel), n = this.openSide(c, r), lamp = mesh(sph, glow(col), 0, 0.45, 0.22, 0.06, 0.06, 0.04), bar = mesh(new T.BoxGeometry(0.4, 0.3, 0.04), flat(col), 0, 0.1, 0.21); b.add(lamp, bar); b.position.set(p.x - n.x * 0.75, 0.72, p.z - n.z * 0.75); b.rotation.y = Math.atan2(n.x, n.z); S.add(b); return { x: p.x - n.x * 0.35, z: p.z - n.z * 0.35, lamp, bar, done: false }; };
    this.breakers = def.breakers.map(([c, r, g]) => ({ ...cabinet(c, r, '#ffb03a'), g }));
    this.panels = (def.panels || []).map(([c, r]) => cabinet(c, r, '#ff4a3a'));
    this.floods = (def.floods || []).map(([c, r, g], i) => {
      const p = this.at(c, r), l = new T.SpotLight('#fff0cc', 500, 40, 0.24, 0.35, 1.5), sx = p.x, sz = i % 2 ? this.Z + 3 : -3; l.position.set(sx, 13, sz); S.add(l, l.target);
      const beam = new T.Mesh(new T.CylinderGeometry(0.2, 3, 1, 24, 1, true), new T.MeshBasicMaterial({ color: '#ffe9b5', map: Models.fade, transparent: true, opacity: 0.2, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); S.add(beam);
      const post = box(0.5, 13, 0.5, M.steel); post.position.set(sx, 6.5, sz); S.add(post); return { ox: p.x, oz: p.z, x: p.x, z: p.z, g, on: true, l, beam, ph: i * 2.1 };
    });
    this.fill = new T.PointLight('#b9c0ff', 5, 6, 1.4); S.add(this.fill);
    this.items = (def.items || []).map(([kind, c, r]) => { const p = this.at(c, r), o = box(0.42, 0.28, 0.3, flat({ dart: '#3d8fa6', dress: '#e8e4d8', smoke: '#7f8b52' }[kind])), t = mesh(new T.BoxGeometry(0.2, 0.02, 0.07), glow({ dart: '#9fefff', dress: '#ff5544', smoke: '#e3ff9a' }[kind]), 0, 0.15, 0); o.add(t); o.position.set(p.x, 0.5, p.z); S.add(o); return { kind, x: p.x, z: p.z, o }; });
    if (def.key) { const p = this.at(...def.key), o = new T.Group(); o.add(mesh(new T.TorusGeometry(0.13, 0.035, 8, 18), glow('#ffc44d'), 0, 0.16, 0), mesh(new T.BoxGeometry(0.05, 0.36, 0.05), glow('#ffc44d'), 0, -0.12, 0), mesh(new T.BoxGeometry(0.13, 0.05, 0.05), glow('#ffc44d'), 0.06, -0.24, 0)); o.position.set(p.x, 1, p.z); S.add(o); this.items.push({ kind: 'key', x: p.x, z: p.z, o }); }
    const dg = new T.BufferGeometry(), dp = new Float32Array(900); for (let i = 0; i < 900; i += 3) { dp[i] = Math.random() * this.X; dp[i + 1] = Math.random() * 6; dp[i + 2] = Math.random() * this.Z; }
    dg.setAttribute('position', new T.BufferAttribute(dp, 3)); this.dust = new T.Points(dg, new T.PointsMaterial({ color: '#ffd9a0', size: 0.035, transparent: true, opacity: 0.5 })); S.add(this.dust);
  }
  outdoors(yard, cx, cz) {
    const { M, box, glow, mesh, flat, sph } = Models, T = THREE, S = this.scene;
    const star = new Float32Array(1800); for (let i = 0; i < 1800; i += 3) { const a = Math.random() * 6.3, e = 0.08 + Math.random() * 1.2; star[i] = cx + Math.cos(a) * Math.cos(e) * 230; star[i + 1] = Math.sin(e) * 230; star[i + 2] = cz + Math.sin(a) * Math.cos(e) * 230; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(star, 3)); S.add(new T.Points(g, new T.PointsMaterial({ color: '#dfe4ff', size: 0.9, fog: false })));
    const moon = mesh(sph, new T.MeshBasicMaterial({ color: '#f4ecd2', fog: false }), cx - 85, 82, cz - 170, 9, 9, 9); moon.castShadow = false; S.add(moon);
    const mesa = new T.MeshBasicMaterial({ color: '#26244f', fog: false });
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28, h = 14 + (i * 37 % 23), m = new T.Mesh(new T.CylinderGeometry(15 + i % 4 * 6, 27 + i % 3 * 7, h, 7), mesa); m.position.set(cx + Math.cos(a) * 185, h / 2 - (yard ? 4 : 14), cz + Math.sin(a) * 185); S.add(m); }
    const ground = new T.Mesh(new T.PlaneGeometry(500, 500), new T.MeshStandardMaterial({ color: yard ? '#38324a' : '#122448', roughness: yard ? 1 : 0.2, metalness: yard ? 0 : 0.6 })); ground.rotation.x = -Math.PI / 2; ground.position.set(cx, yard ? -0.1 : -16, cz); S.add(ground);
    if (yard) {
      const wall = new T.Mesh(new T.CylinderGeometry(70, 86, 34, 48, 1, true, Math.PI * 0.68, Math.PI * 0.64), M.dam.clone()); wall.material.map = M.dam.map.clone(); wall.material.map.repeat.set(16, 4); wall.material.side = T.DoubleSide; wall.material.fog = false; wall.material.emissive = new T.Color('#20204a'); wall.position.set(cx, 17, 44); S.add(wall);
      for (let i = -9; i < 10; i++) { const a = Math.PI + i * 0.1, l = mesh(sph, new T.MeshBasicMaterial({ color: '#ffb14f', fog: false }), cx + Math.sin(a) * 69, 35, 44 + Math.cos(a) * 69, 0.45, 0.45, 0.45); l.castShadow = false; S.add(l); }
      for (const s of [-1, 0, 1]) { const w = new T.Mesh(new T.PlaneGeometry(3.4, 30), new T.MeshBasicMaterial({ color: '#aab8e8', map: Models.falls, transparent: true, opacity: 0.6, fog: false })); const a = Math.PI + s * 0.3; w.position.set(cx + Math.sin(a) * 74, 15, 44 + Math.cos(a) * 74); w.rotation.y = s * 0.3; S.add(w); }
    } else {
      const face = box(this.X, 16, this.Z, M.dam, 6); face.position.set(cx, -8.1, cz); S.add(face);
      for (const x of [-7, this.X + 7]) { const t = box(12, 34, 20, M.dam, 6); t.position.set(x, 0, cz); S.add(t); for (let i = 0; i < 5; i++) { const w = mesh(new T.BoxGeometry(0.1, 1, 1.3), glow('#ffb557'), x + (x < 0 ? 6.05 : -6.05), 7 + i % 2 * 4, cz - 7 + i * 3.4); S.add(w); } }
      for (let i = 0; i < 70; i++) { const v = mesh(sph, new T.MeshBasicMaterial({ color: i % 3 ? '#ffbf6b' : '#fff0c9', fog: false }), cx - 90 + (i * 47 % 180), -14 + i % 5, this.Z + 50 + (i * 31 % 90), 0.35, 0.35, 0.35); v.castShadow = false; S.add(v); }
    }
  }
  at(c, r) { return { x: c * 2 + 1, z: r * 2 + 1 }; }
  i(x, z) { const c = Math.floor(x / 2), r = Math.floor(z / 2); return c < 0 || r < 0 || c >= this.W || r >= this.D ? -1 : r * this.W + c; }
  solid(x, z) { const i = this.i(x, z); return i < 0 || this.B[i]; }
  high(x, z) { const i = this.i(x, z); return i < 0 ? 0 : this.H[i]; }
  openSide(c, r) { for (const [x, z] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (this.B[(r - z) * this.W + c - x] && !this.B[(r + z) * this.W + c + x]) return { x, z }; return { x: 0, z: 1 }; }
  // Push a circle out of solid cells
  resolve(p, rad) {
    const c0 = Math.floor(p.x / 2), r0 = Math.floor(p.z / 2);
    for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) {
      if (!this.solid(c * 2 + 1, r * 2 + 1)) continue;
      const nx = Math.max(c * 2, Math.min(p.x, c * 2 + 2)), nz = Math.max(r * 2, Math.min(p.z, r * 2 + 2)), dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz);
      if (d < rad && d > 1e-5) { p.x = nx + dx / d * rad; p.z = nz + dz / d * rad; }
      else if (d <= 1e-5) { const o = [[c * 2 - p.x, 0], [c * 2 + 2 - p.x, 0], [0, r * 2 - p.z], [0, r * 2 + 2 - p.z]].sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0]; p.x += o[0] * 1.01; p.z += o[1] * 1.01; }
    }
  }
  sees(x, y, z, X, Y, Z, smokes) {
    const d = Math.hypot(X - x, Z - z), n = Math.ceil(d / 0.25);
    for (let i = 1; i < n; i++) { const t = i / n; if (this.high(x + (X - x) * t, z + (Z - z) * t) > y + (Y - y) * t) return false; }
    if (smokes) for (const s of smokes) { const t = Math.max(0, Math.min(1, ((s.x - x) * (X - x) + (s.z - z) * (Z - z)) / (d * d || 1))); if (Math.hypot(x + (X - x) * t - s.x, z + (Z - z) * t - s.z) < s.r) return false; }
    return true;
  }
  clear(a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.3), px = -(b.z - a.z) / (d || 1) * 0.45, pz = (b.x - a.x) / (d || 1) * 0.45; for (let i = 0; i <= n; i++) { const x = a.x + (b.x - a.x) * i / (n || 1), z = a.z + (b.z - a.z) * i / (n || 1); if (this.solid(x + px, z + pz) || this.solid(x - px, z - pz)) return false; } return true; }
  nearestOpen(x, z) { if (!this.solid(x, z)) return this.i(x, z); let best = -1, bd = 1e9; for (let i = 0; i < this.B.length; i++) if (!this.B[i]) { const p = this.at(i % this.W, i / this.W | 0), d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = i; } } return best; }
  path(a, b) {
    const s = this.nearestOpen(a.x, a.z), e = this.nearestOpen(b.x, b.z), from = new Map([[s, -1]]), q = [s], W = this.W;
    for (let k = 0; k < q.length && !from.has(e); k++) { const i = q[k]; for (const [c, r] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const j = i + c + r * W; if (this.B[j] !== false || from.has(j) || (c && r && (this.B[i + c] || this.B[i + r * W]))) continue; from.set(j, i); q.push(j); } }
    if (!from.has(e)) return null;
    const raw = []; for (let i = e; i !== -1; i = from.get(i)) raw.unshift(this.at(i % W, i / W | 0));
    const last = this.solid(b.x, b.z) ? raw[raw.length - 1] : { x: b.x, z: b.z }; raw[raw.length - 1] = last;
    const res = []; let cur = { x: a.x, z: a.z }, i = 0; while (i < raw.length) { let j = raw.length - 1; while (j > i && !this.clear(cur, raw[j])) j--; res.push(raw[j]); cur = raw[j]; i = j + 1; } return res;
  }
  light(x, z, y) {
    let v = this.def.kind === 'hall' ? 0.1 : 0.14;
    for (const l of this.lamps) { if (!l.on) continue; const d = Math.hypot(l.x - x, l.z - z); if (d < 9 && this.sees(l.x, 4.6, l.z, x, y, z)) v += (1 - d / 9) ** 1.2; }
    for (const f of this.floods) if (f.on && Math.hypot(f.x - x, f.z - z) < 3) v = 1;
    return Math.min(1, v);
  }
  power(g, on) { for (const l of this.lamps) if (l.g === g) { l.on = on; l.l.intensity = on ? 60 : 0; l.bulb.visible = l.shaft.visible = on; } for (const f of this.floods) if (f.g === g) { f.on = on; f.l.intensity = on ? 500 : 0; f.beam.visible = on; } for (const b of this.breakers) if (b.g === g) { b.done = !on; b.lamp.visible = on; } }
  unlock() { if (this.gateLamp) this.gateLamp.material.color.set('#5cff9a'); }
  update(dt, t, roar) {
    for (const s of this.spin) s.rotation.y += dt * (0.6 + roar * 9);
    for (const i of this.items) { i.o.rotation.y += dt * 1.5; }
    const p = this.dust.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i) + dt * 0.35; if (x > this.X) x = 0; p.setX(i, x); } p.needsUpdate = true;
    for (const f of this.floods) { f.x = f.ox + Math.sin(t * 0.45 + f.ph) * 8; f.z = f.oz + Math.sin(t * 0.63 + f.ph * 2) * 5.5; f.l.target.position.set(f.x, 0, f.z); const a = f.l.position, b = f.l.target.position; f.beam.position.lerpVectors(a, b, 0.5); f.beam.scale.y = a.distanceTo(b); f.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b).normalize()); }
  }
};
