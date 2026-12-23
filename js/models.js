// Procedural textures, characters and scenery.
window.Models = (() => {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z);
  function tex(base, draw, size = 256) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, size, size);
    for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.05)'; const s = 1 + Math.random() * 5; g.fillRect(Math.random() * size, Math.random() * size, s, s); }
    if (draw) draw(g, size);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  const stain = (g, s, col, n) => { for (let i = 0; i < n; i++) { const x = Math.random() * s, y = Math.random() * s * 0.4, h = 30 + Math.random() * 110, k = g.createLinearGradient(0, y, 0, y + h); k.addColorStop(0, col); k.addColorStop(1, 'transparent'); g.fillStyle = k; g.fillRect(x, y, 2 + Math.random() * 7, h); } };
  const std = (map, o) => new T.MeshStandardMaterial({ map, roughness: 0.85, ...o });
  const ribs = (g, s) => { for (let x = 0; x < s; x += 16) { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x, 0, 5, s); g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(x + 6, 0, 3, s); } stain(g, s, 'rgba(70,25,8,.7)', 16); };
  const M = {
    floor: std(tex('#5f6068', (g, s) => { g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 3; g.strokeRect(0, 0, s, s); for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(10,14,30,.25)'; g.beginPath(); g.ellipse(Math.random() * s, Math.random() * s, 15 + Math.random() * 38, 9 + Math.random() * 18, Math.random() * 3, 0, 7); g.fill(); } }), { roughness: 0.5, metalness: 0.15 }),
    wall: std(tex('#777069', (g, s) => { g.fillStyle = 'rgba(0,0,0,.3)'; for (let y = 0; y < s; y += 64) g.fillRect(0, y, s, 2); g.fillRect(0, 0, 2, s); stain(g, s, 'rgba(60,34,18,.45)', 12); })),
    c: [std(tex('#8b4326', ribs), { metalness: 0.25 }), std(tex('#33566a', ribs), { metalness: 0.25 }), std(tex('#77703f', ribs), { metalness: 0.25 })],
    low: std(tex('#777a63', (g, s) => { g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 9; g.strokeRect(5, 5, s - 10, s - 10); g.beginPath(); g.moveTo(0, 0); g.lineTo(s, s); g.stroke(); })),
    steel: std(tex('#4d5a62', (g, s) => stain(g, s, 'rgba(90,40,14,.5)', 9)), { metalness: 0.45, roughness: 0.5 }),
    dam: std(tex('#6c6a72', (g, s) => { g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < s; y += 32) g.fillRect(0, y, s, 2); stain(g, s, 'rgba(20,20,30,.5)', 18); })),
    gate: std(tex('#a2621a', (g, s) => { g.fillStyle = '#17161c'; for (let i = -s; i < s; i += 64) { g.beginPath(); g.moveTo(i, s); g.lineTo(i + 32, s); g.lineTo(i + 32 + s, 0); g.lineTo(i + s, 0); g.fill(); } }))
  };
  // Fades light shafts out towards the floor
  const fade = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 0, 128); k.addColorStop(0, '#fff'); k.addColorStop(0.5, '#555'); k.addColorStop(1, '#000'); g.fillStyle = k; g.fillRect(0, 0, 4, 128); return new T.CanvasTexture(c); })();
  const falls = tex('#51618f', (g, s) => { for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(225,232,255,${Math.random() * 0.4})`; g.fillRect(Math.random() * s, 0, 1 + Math.random() * 5, s); } });
  const flat = (color, o) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...o });
  const glow = color => new T.MeshBasicMaterial({ color });
  // Box whose texture repeats every `u` metres
  function box(w, h, d, mat, u = 2) {
    const g = new T.BoxGeometry(w, h, d), a = g.attributes.uv, k = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let i = 0; i < 24; i++) { const f = k[i >> 2]; a.setXY(i, a.getX(i) * f[0] / u, a.getY(i) * f[1] / u); }
    const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
  }
  const mesh = (g, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; return o; };
  const cap = (r, l) => new T.CapsuleGeometry(r, l, 4, 10), sph = new T.SphereGeometry(1, 16, 12);

  // Figures face +z. Joints are groups so pose() can animate them.
  function human(kind) {
    const L = {
      boone: { skin: '#70432a', top: '#343a44', leg: '#3b3e44', boot: '#15161a', strap: '#7c6a46' },
      guard: { skin: ['#b98a68', '#8a5c40', '#d0a284'][Math.random() * 3 | 0], top: '#596052', leg: '#474a45', boot: '#1c1a19', strap: '#2f2c28' },
      tanner: { skin: '#c49a7c', top: '#70291d', leg: '#2b2a2e', boot: '#121214', strap: '#1d1d20' },
      okafor: { skin: '#6d4029', top: '#c9c4b4', leg: '#30343a', boot: '#111', strap: '#2c3547' }
    }[kind];
    const skin = flat(L.skin, { roughness: 0.65 }), top = flat(L.top), leg = flat(L.leg), boot = flat(L.boot), strap = flat(L.strap), dark = flat('#0d0c0e');
    const g = new T.Group(), hip = new T.Group(), torso = new T.Group(), head = new T.Group(); hip.position.y = 0.95; g.add(hip); hip.add(torso);
    hip.add(mesh(cap(0.15, 0.06), leg, 0, 0, 0, 1.15, 1, 0.85));
    torso.add(mesh(cap(0.17, 0.26), top, 0, 0.3, 0, 1.18, 1, 0.8), mesh(cap(0.1, 0.24), top, 0, 0.47, 0, 1, 1, 1));
    torso.children[1].rotation.z = Math.PI / 2;
    const belt = mesh(new T.CylinderGeometry(0.19, 0.19, 0.06, 14), strap, 0, 0.07, 0, 1, 1, 0.82); torso.add(belt);
    for (const s of [-1, 1]) { const b = mesh(new T.BoxGeometry(0.05, 0.46, 0.31), strap, s * 0.11, 0.33, 0); torso.add(b, mesh(new T.BoxGeometry(0.09, 0.1, 0.07), strap, s * 0.12, 0.12, 0.16)); }
    head.position.y = 0.7; torso.add(head, mesh(cap(0.06, 0.08), skin, 0, 0.59, 0));
    head.add(mesh(sph, skin, 0, 0.05, 0, 0.105, 0.135, 0.12), mesh(sph, skin, 0, -0.03, 0.025, 0.08, 0.08, 0.09), mesh(sph, skin, 0, 0.025, 0.12, 0.024, 0.03, 0.025));
    for (const s of [-1, 1]) {
      head.add(mesh(sph, skin, s * 0.106, 0.03, 0, 0.018, 0.033, 0.026), mesh(sph, flat('#e8e2d6'), s * 0.041, 0.055, 0.102, 0.018, 0.011, 0.012), mesh(sph, dark, s * 0.041, 0.055, 0.111, 0.009, 0.01, 0.007));
      head.add(mesh(new T.BoxGeometry(0.045, 0.011, 0.02), dark, s * 0.042, 0.083, 0.108));
    }
    head.add(mesh(new T.BoxGeometry(0.05, 0.009, 0.01), flat('#4a2119'), 0, -0.032, 0.115));
    if (kind === 'boone') {
      head.add(mesh(sph, dark, 0, 0.105, -0.018, 0.127, 0.115, 0.13), mesh(sph, dark, 0, -0.068, 0.045, 0.076, 0.045, 0.072));
      for (const s of [-1, 1]) head.add(mesh(sph, flat('#45413f'), s * 0.098, 0.075, 0.03, 0.02, 0.03, 0.035), mesh(sph, dark, s * 0.08, -0.03, 0.04, 0.022, 0.05, 0.045));
      const lamp = mesh(new T.CylinderGeometry(0.035, 0.035, 0.05, 10), glow('#ffab3d'), -0.17, 0.52, 0.12); lamp.rotation.x = Math.PI / 2; torso.add(lamp);
      torso.add(mesh(new T.BoxGeometry(0.24, 0.3, 0.11), strap, 0, 0.32, -0.19));
    } else if (kind === 'guard') {
      head.add(mesh(new T.CylinderGeometry(0.115, 0.125, 0.09, 14), leg, 0, 0.145, 0), mesh(new T.BoxGeometry(0.17, 0.015, 0.11), leg, 0, 0.108, 0.14));
      torso.add(mesh(cap(0.068, 0.05), flat('#b2461f'), 0.27, 0.36, 0));
    } else if (kind === 'tanner') {
      head.add(mesh(sph, flat('#c9c0ac'), 0, 0.12, -0.025, 0.112, 0.085, 0.118));
      torso.add(mesh(new T.BoxGeometry(0.36, 0.36, 0.33), flat('#2c2c31', { metalness: 0.5, roughness: 0.4 }), 0, 0.34, 0), mesh(new T.CylinderGeometry(0.15, 0.18, 0.12, 10, 1, true), top, 0, 0.58, 0));
      top.side = T.DoubleSide;
    } else head.add(mesh(sph, dark, 0, 0.1, -0.03, 0.118, 0.105, 0.12), mesh(sph, dark, 0, 0.1, -0.15, 0.06, 0.06, 0.06));
    const limb = (x, y, parent, r, a, b, m1, m2, end, endM) => {
      const u = new T.Group(), l = new T.Group(); u.position.set(x, y, 0); l.position.y = -a; u.add(mesh(cap(r, a - r), m1, 0, -a / 2, 0), l);
      l.add(mesh(cap(r * 0.82, b - r), m2, 0, -b / 2, 0), end); end.material = endM; end.castShadow = true; parent.add(u); return [u, l];
    };
    const legs = [-1, 1].map(s => limb(s * 0.1, -0.03, hip, 0.085, 0.44, 0.42, leg, leg, mesh(new T.BoxGeometry(0.11, 0.1, 0.27), boot, 0, -0.42, 0.05), boot));
    const arms = [-1, 1].map(s => limb(s * 0.25, 0.48, torso, 0.06, 0.29, 0.26, top, kind === 'boone' ? skin : top, mesh(sph, skin, 0, -0.29, 0, 0.045, 0.06, 0.05), skin));
    let gun = null;
    if (kind === 'boone') { gun = new T.Group(); gun.add(mesh(new T.BoxGeometry(0.03, 0.2, 0.045), dark, 0, -0.07, 0.03), mesh(new T.BoxGeometry(0.04, 0.05, 0.05), dark, 0, 0, 0.05), mesh(new T.CylinderGeometry(0.018, 0.018, 0.16, 8), dark, 0, -0.22, 0.04)); gun.position.y = -0.3; arms[0][1].add(gun); gun.visible = false; }
    else if (kind !== 'okafor') { gun = new T.Group(); gun.add(mesh(new T.BoxGeometry(0.05, 0.08, 0.6), dark), mesh(new T.BoxGeometry(0.04, 0.17, 0.05), dark, 0, -0.1, 0.08), mesh(new T.CylinderGeometry(0.013, 0.013, 0.3, 6), dark, 0, 0.01, 0.42)); gun.children[2].rotation.x = Math.PI / 2; gun.position.set(0, 0.25, 0.34); torso.add(gun); }
    return { g, hip, torso, head, legs, arms, gun, kind, c: 0, ph: 0, low: 0 };
  }
  // o: speed m/s, crouch 0/1, aim, pitch, down, grab, wall
  function pose(h, dt, o) {
    const k = 1 - Math.exp(-dt * 12);
    h.c += ((o.crouch ? 1 : 0) - h.c) * k; h.low += ((o.down ? 1 : 0) - h.low) * (1 - Math.exp(-dt * 6));
    h.ph += dt * (o.speed > 0.1 ? 2.6 + o.speed * 1.75 : 0);
    const c = h.c, a = Math.min(1, o.speed / 3.2) * (o.speed > 0.1 ? 0.35 + o.speed * 0.07 : 0), s = Math.sin(h.ph), br = Math.sin(performance.now() / 700) * 0.015;
    const live = 1 - h.low;
    h.hip.position.y = (0.95 - c * 0.3 + Math.abs(s) * a * 0.05) * live + 0.18 * h.low; h.hip.rotation.x = -1.5 * h.low;
    h.torso.rotation.x = (c * 0.55 + a * 0.16 + br) * live; h.torso.rotation.y = s * a * 0.18; h.head.rotation.x = -c * 0.45 * live;
    [[-1, 0], [1, 1]].forEach(([d, i]) => {
      h.legs[i][0].rotation.x = (-c * 1.0 + s * d * a * 1.15) * live; h.legs[i][1].rotation.x = (c * 1.55 + Math.max(0, Math.cos(h.ph) * -d) * a * 1.5) * live;
      let u = -s * d * a * 1.1 - c * 0.35, l = -0.25 - a * 0.9 - c * 0.5, z = d * 0.1;
      if (o.rifle) { u = -0.75; l = -0.95; z = -d * 0.28; if (o.aim) { u = -1.15; l = -0.5; } }
      else if (o.grab) { u = -1.25; l = -0.7; z = -d * 0.35; }
      else if (o.aim) { u = -1.5 - c * 0.5 - (o.pitch || 0); l = -0.05; z = i ? -0.5 : 0.08; }
      else if (o.wall) { u = 0.25 - c * 0.4; l = -0.3; z = d * 0.4; }
      const A = h.arms[i]; A[0].rotation.x += (u * live - A[0].rotation.x) * k; A[1].rotation.x += (l * live - A[1].rotation.x) * k; A[0].rotation.z += (z + d * h.low * 0.6 - A[0].rotation.z) * k;
    });
    if (h.kind === 'boone') h.gun.visible = !!o.aim && !o.throwing; else if (h.gun) h.gun.visible = h.low < 0.4;
  }
  // Head shots for the radio panel, taken from the same models
  function portraits(renderer) {
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 0.1, 10), res = {};
    sc.background = new T.Color('#232448'); const a = new T.DirectionalLight('#ffc27a', 4), b = new T.DirectionalLight('#7d8cff', 3); a.position.set(2, 2, 3); b.position.set(-3, 1, -1); sc.add(a, b, new T.AmbientLight('#8a88b0', 1.3));
    cam.position.set(0.3, 1.73, 1.2); cam.lookAt(0, 1.64, 0); renderer.setPixelRatio(1); renderer.setSize(192, 192, false);
    for (const n of ['boone', 'okafor', 'tanner']) { const h = human(n); sc.add(h.g); renderer.render(sc, cam); res[n.toUpperCase()] = renderer.domElement.toDataURL(); sc.remove(h.g); }
    return res;
  }
  return { M, V, box, mesh, flat, glow, human, pose, portraits, sph, tex, fade, falls };
})();
