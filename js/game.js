// Rules: player, guards, missions, HUD and screens.
(() => {
  const T = THREE, $ = id => document.getElementById(id), { V, human, pose, mesh, glow, sph } = Models;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rnd = n => Math.random() * n;
  const R = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.35;
  const faces = Models.portraits(R), cam = new T.PerspectiveCamera(60, 1, 0.08, 480);
  const size = () => { R.setPixelRatio(Math.min(devicePixelRatio, 1.6)); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();

  const GEAR = ['TRANQ PISTOL', 'RIVET', 'SMOKE', 'FIELD DRESSING'], NAMES = ['PATROL', 'CURIOUS', 'SEARCHING', 'HUNTING'];
  const COL = ['#ffd9a0', '#ffb02e', '#ff8a3c', '#ff3b30'];
  let mode = 'menu', G = null, W = null, P = null, guards = [], fx = [], smokes = [], lines = [], lineT = 0, clock = 0, total = { time: 0, spotted: 0, downs: 0 }, shake = 0, after = null;
  let unlocked = 0; try { unlocked = clamp(+localStorage.coldMission || 0, 0, 2); } catch (e) {}
  Input.playing = () => mode === 'play';

  // ---------- setup ----------
  function load(n, cp) {
    const def = LEVELS[n]; if (W) W.scene.traverse(o => { if (o.geometry && o.geometry !== sph) o.geometry.dispose(); });
    W = new World(def); fx = []; smokes = []; lines = []; lineT = 0; $('radio').hidden = true; $('toast').classList.remove('on');
    const s = cp ? cp.pos : W.at(...def.start), kit = cp ? cp.kit : { dart: 8, smoke: 2, dress: 1 };
    G = { n, def, t: 0, key: !!(cp && cp.key), panels: cp ? [...cp.panels] : [], cuts: cp ? [...cp.cuts] : [], cp, seen: 0, hintN: 0, level: 0, taunt: 14, bossHits: 0, start: cp ? cp.start : { ...total }, cps: new Set(cp ? cp.used : []) };
    P = { x: s.x, z: s.z, yaw: cp ? cp.yaw : def.yaw, pitch: 0.06, face: (cp ? cp.yaw : def.yaw) + Math.PI, hp: 100, ...kit, gear: 0, sneak: false, cover: null, vis: 0, noise: 0, step: 0, busy: 0, hold: 0, body: null, h: human('boone'), speed: 0, cool: 0, dist: 3.1 };
    W.scene.add(P.h.g);
    if (G.key) W.items = W.items.filter(i => i.kind !== 'key' || (W.scene.remove(i.o), false));
    G.panels.forEach(i => finish(W.panels[i])); G.cuts.forEach(g => W.power(g, false));
    guards = def.guards.map(r => guard(r)); if (def.boss) guards.push(guard(def.bossRoute, true));
    if (ready()) W.unlock();
    wedgeInit(); hud(true);
  }
  function guard(route, boss) {
    const pts = route.map(p => W.at(...p)), h = human(boss ? 'tanner' : 'guard'); W.scene.add(h.g);
    const mark = new T.Mesh(new T.OctahedronGeometry(0.13), new T.MeshBasicMaterial({ color: COL[0], depthTest: false, transparent: true })); mark.renderOrder = 5; W.scene.add(mark);
    return { ...pts[0], route: pts, wp: 1, wait: rnd(2), face: 0, st: 0, sus: 0, last: null, path: null, h, mark, boss, down: false, sleepT: 0, dose: 0, cool: 1, lost: 0, timer: 0, look: 0, speed: 0, id: Math.random() };
  }
  const finish = p => { p.done = true; p.lamp.visible = false; p.bar.material.color.set('#26262c'); };
  const ready = () => G.n === 0 ? G.key : G.n === 1 ? G.panels.length === 3 : false;
  // Patrol wedge drawn on the floor in front of each guard
  function wedgeInit() { for (const g of guards) { const b = new T.BufferGeometry(); b.setAttribute('position', new T.BufferAttribute(new Float32Array(19 * 3), 3)); const ix = []; for (let i = 1; i < 18; i++) ix.push(0, i + 1, i); b.setIndex(ix); g.wedge = new T.Mesh(b, new T.MeshBasicMaterial({ color: COL[0], transparent: true, opacity: 0.14, depthWrite: false, side: T.DoubleSide })); g.wedge.frustumCulled = false; W.scene.add(g.wedge); } }

  // ---------- radio ----------
  const say = list => { lines.push(...list); };
  function radio(dt) {
    if (lineT > 0) { lineT -= dt; if (lineT <= 0) $('radio').hidden = true; return; }
    const l = lines.shift(); if (!l) return; Snd.play('radio'); $('radio').hidden = false; $('who').textContent = l[0]; $('said').textContent = l[1]; $('face').src = faces[l[0]]; lineT = 2 + l[1].length * 0.045;
  }
  let toastT = 0; function toast(s) { $('toast').textContent = s; $('toast').classList.add('on'); toastT = 2.4; }

  // ---------- player ----------
  function noise(x, z, r, hard) { const q = r * (hard ? 1 : 1 - roar() * 0.8); if (r > 1.5) P.noise = Math.max(P.noise, q / 11); for (const g of guards) { if (g.down || g.st === 3) continue; if (Math.hypot(g.x - x, g.z - z) < q) { g.sus = Math.max(g.sus, 0.5); investigate(g, x, z); } } }
  function roar() { if (G.def.kind !== 'hall') return 0; const t = G.t % 15; return t < 8 ? 0 : clamp(Math.min(t - 8, 15 - t), 0, 1); }
  function takeCover() {
    if (P.cover) { P.cover = null; return; }
    let best = null; const c0 = Math.floor(P.x / 2), r0 = Math.floor(P.z / 2);
    for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) { const h = W.high(c * 2 + 1, r * 2 + 1); if (h < 1) continue; const nx = clamp(P.x, c * 2, c * 2 + 2), nz = clamp(P.z, r * 2, r * 2 + 2), dx = P.x - nx, dz = P.z - nz, d = Math.hypot(dx, dz); if (d < 1.5 && d > 0.01 && (!best || d < best.d)) best = { d, h, nx: Math.abs(dx) >= Math.abs(dz) ? Math.sign(dx) : 0, nz: Math.abs(dx) >= Math.abs(dz) ? 0 : Math.sign(dz) }; }
    if (!best) return toast('No cover close enough'); P.cover = { nx: best.nx, nz: best.nz, low: best.h < 1.5, out: 0 }; P.x -= best.nx * (best.d - 0.42); P.z -= best.nz * (best.d - 0.42);
  }
  const fwd = () => V(-Math.sin(P.yaw) * Math.cos(P.pitch), -Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch));
  function player(dt) {
    P.yaw -= Input.lookX; P.pitch = clamp(P.pitch + Input.lookY, -0.75, 0.85); Input.lookX = Input.lookY = 0; P.cool -= dt; P.noise = Math.max(0, P.noise - dt * 1.4);
    for (let i = 0; i < 4; i++) if (Input.hit('g' + i)) P.gear = i; if (Input.hit('next')) P.gear = (P.gear + 1) % 4; if (Input.hit('prev')) P.gear = (P.gear + 3) % 4;
    if (Input.hit('sneak')) { P.sneak = !P.sneak; } if (Input.hit('cover')) takeCover();
    if (Input.hit('radio')) { const h = G.def.hints; if (!lines.length && lineT <= 0) say([['OKAFOR', h[G.hintN++ % h.length]]]); }
    const s = Math.sin(P.yaw), c = Math.cos(P.yaw); let mx = Input.x * c + Input.y * s, mz = -Input.x * s + Input.y * c; const amt = Math.hypot(mx, mz), was = { x: P.x, z: P.z };
    let sp = P.sneak ? 1.75 : 3.3; if (Input.sprint && !P.sneak && !Input.aim && amt > 0.5) sp = 5.6; if (Input.aim) sp = Math.min(sp, 1.7);
    P.body = Input.drag ? P.body || guards.find(g => g.down && !g.boss && dist(g, P) < 1.7) : null; if (P.body) { sp = 1.3; P.cover = null; }
    if (P.busy > 0) { P.busy -= dt; sp = 0; } if (P.hold > 0) sp = 0;
    if (P.cover) {
      const k = P.cover, out = mx * k.nx + mz * k.nz; if (out > 0.75) { k.out += dt; if (k.out > 0.22) P.cover = null; } else k.out = 0;
      if (P.cover) { mx *= Math.abs(k.nz); mz *= Math.abs(k.nx); sp = Math.min(sp, 1.7); const X = P.x + Math.sign(mx) * 0.2, Z = P.z + Math.sign(mz) * 0.2; if (W.high(X - k.nx * 0.8, Z - k.nz * 0.8) < 1) mx = mz = 0; else k.low = W.high(P.x - k.nx * 0.8, P.z - k.nz * 0.8) < 1.5; }
    }
    P.x += mx * sp * dt; P.z += mz * sp * dt; W.resolve(P, 0.36); const moved = Math.hypot(P.x - was.x, P.z - was.z) / dt; P.speed += (moved - P.speed) * Math.min(1, dt * 14);
    let want = P.face; if (Input.aim) want = P.yaw + Math.PI; else if (P.cover) want = Math.atan2(P.cover.nx, P.cover.nz); else if (P.body) want = Math.atan2(P.body.x - P.x, P.body.z - P.z); else if (amt > 0.1 && sp) want = Math.atan2(mx, mz); P.face += wrap(want - P.face) * (1 - Math.exp(-dt * 13));
    if (P.body) { const b = P.body, d = dist(b, P); if (d > 1.05) { b.x += (P.x - b.x) * (d - 1.05) / d; b.z += (P.z - b.z) * (d - 1.05) / d; W.resolve(b, 0.3); } }
    P.low = P.sneak || (P.cover && P.cover.low); P.step += P.speed * dt; const quiet = P.sneak || P.cover || P.body;
    if (P.step > (quiet ? 1.1 : P.speed > 4.4 ? 1.9 : 1.35)) { P.step = 0; const r = quiet ? 1.2 : P.speed > 4.4 ? 10.5 : 4.6; Snd.play('step', r / 10); noise(P.x, P.z, r); }
    P.vis = W.light(P.x, P.z, P.low ? 0.8 : 1.4);
    if (Input.hit('use')) useGear(); interact(dt);
    W.items = W.items.filter(i => { if (dist(i, P) > 1) return true; if (i.kind !== 'key' && P[i.kind] >= { dart: 16, smoke: 3, dress: 3 }[i.kind]) return true; W.scene.remove(i.o); Snd.play('item'); if (i.kind === 'key') { G.key = true; W.unlock(); toast('GATE KEY'); say([['OKAFOR', "That's the one. North gate, Lantern."]]); save(); } else { P[i.kind] += i.kind === 'dart' ? 5 : 1; toast({ dart: '+5 DARTS', smoke: '+1 SMOKE', dress: '+1 FIELD DRESSING' }[i.kind]); } return false; });
    for (const [a, b] of G.def.checkpoints) { const p = W.at(a, b), k = b >> 1; if (!G.cps.has(k) && dist(p, P) < 2.4 && G.level < 3) { G.cps.add(k); save(); } }
    pose(P.h, dt, { speed: P.speed, crouch: P.low, aim: Input.aim, throwing: P.gear > 0, pitch: -P.pitch, grab: P.busy > 0 || P.body || P.hold > 0, wall: !!P.cover }); P.h.g.position.set(P.x, 0, P.z); P.h.g.rotation.y = P.face;
  }
  function save() { G.cp = { pos: { x: P.x, z: P.z }, yaw: P.yaw, key: G.key, panels: [...G.panels], cuts: [...G.cuts], used: [...G.cps], start: G.start, kit: { dart: Math.max(P.dart, 3), smoke: P.smoke, dress: P.dress } }; toast('CHECKPOINT'); Snd.play('save'); }
  // First thing hit along the aim ray
  function ray() {
    const o = cam.position.clone(), d = fwd(), skip = P.dist * 0.8, wide = Input.device === 'keys' ? 1 : 1.7; let hit = { p: o.clone().addScaledVector(d, 30), g: null };
    for (let t = skip; t < 34; t += 0.08) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < 0.02 || W.high(x, z) > y) { hit.p = V(x, Math.max(y, 0.02), z); break; }
      for (const g of guards) if (!g.down) { const r = Math.hypot(x - g.x, z - g.z); if (Math.hypot(r, y - 1.68) < 0.2 * wide) return { p: V(x, y, z), g, head: true }; if (y < 1.55 && r < 0.32 * wide) return { p: V(x, y, z), g }; } } return hit;
  }
  function useGear() {
    if (P.cool > 0 || P.busy > 0) return; const k = P.gear;
    if (k === 3) { if (!P.dress) return Snd.play('empty'); if (P.hp > 95) return toast('Already in good health'); P.dress--; P.hp = Math.min(100, P.hp + 50); P.cool = 1; Snd.play('item'); return; }
    const h = ray(), from = V(P.x, P.low ? 1 : 1.45, P.z); P.cool = 0.75; P.face = P.yaw + Math.PI;
    if (k === 0) {
      if (!P.dart) { toast('NO DARTS'); return Snd.play('empty'); } P.dart--; Snd.play('dart'); line(from, h.p, '#a7f1ff', 0.12); shake = 0.05;
      if (!h.g) noise(h.p.x, h.p.z, 4); else if (h.g.boss) { toast('HIS PLATE STOPS DARTS'); h.g.sus = 1; investigate(h.g, P.x, P.z); } else if (h.head) sleep(h.g, 60); else { h.g.dose = h.g.dose || 5; if (h.g.st < 1) investigate(h.g, P.x, P.z); }
    } else { if (k === 2 && !P.smoke) { toast('NO SMOKE'); return Snd.play('empty'); } if (k === 2) P.smoke--; const to = h.p.clone(), l = to.clone().sub(from), n = l.length(); if (n > 18) to.copy(from).addScaledVector(l, 18 / n); const c = V(to.x, 0, to.z), q = { x: c.x, z: c.z }; W.resolve(q, 0.2); const o = mesh(sph, k === 1 ? glow('#ffcf7a') : Models.flat('#7f8b52'), 0, 0, 0, 0.07, 0.07, 0.07); W.scene.add(o); const len = 0.35 + n / 22; fx.push({ o, t: 0, len, up(f) { o.position.lerpVectors(from, V(q.x, 0.06, q.z), f); o.position.y += Math.sin(f * Math.PI) * n * 0.14; }, end() { if (k === 1) { Snd.play('rivet'); noise(q.x, q.z, 9.5); ring(q.x, q.z, 9.5); } else cloud(q.x, q.z); } }); }
  }
  function line(a, b, col, len) { const o = new T.Line(new T.BufferGeometry().setFromPoints([a, b]), new T.LineBasicMaterial({ color: col, transparent: true })); W.scene.add(o); fx.push({ o, t: 0, len, up(f) { o.material.opacity = 1 - f; } }); }
  function ring(x, z, r) { const o = new T.Mesh(new T.RingGeometry(0.96, 1, 48), new T.MeshBasicMaterial({ color: '#ffcf7a', transparent: true, side: T.DoubleSide, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.set(x, 0.07, z); W.scene.add(o); fx.push({ o, t: 0, len: 0.7, up(f) { o.scale.setScalar(0.2 + r * f); o.material.opacity = 0.6 * (1 - f); } }); }
  function cloud(x, z) { Snd.play('smoke'); const s = { x, z, r: 2.7 }, o = new T.Group(); smokes.push(s); for (let i = 0; i < 16; i++) { const m = mesh(sph, new T.MeshLambertMaterial({ color: '#8f93a8', transparent: true, opacity: 0.35, depthWrite: false }), rnd(4) - 2, 0.4 + rnd(1.8), rnd(4) - 2); m.castShadow = false; m.r = 0.8 + rnd(0.7); o.add(m); } o.position.set(x, 0, z); W.scene.add(o); fx.push({ o, t: 0, len: 8, up(f) { const g = Math.min(1, f * 12); o.children.forEach(m => { m.scale.setScalar(m.r * (g + f * 0.4)); m.material.opacity = 0.36 * Math.min(1, (1 - f) * 5); }); }, end() { smokes = smokes.filter(q => q !== s); } }); }

  let holdFor = null;
  function interact(dt) {
    const a = Input.label('act'), e = Input.hit('act'); let text = '', opt = null;
    const near = guards.filter(g => !g.down && dist(g, P) < 1.75 && W.sees(P.x, 1.2, P.z, g.x, 1.2, g.z)).sort((x, y) => dist(x, P) - dist(y, P))[0];
    if (near && P.busy <= 0) { const back = Math.abs(wrap(Math.atan2(P.x - near.x, P.z - near.z) - near.face)) > 1.5; if (near.boss && W.floods.some(f => f.on)) text = 'CUT THE FLOODLIGHTS FIRST'; else if (back && (near.st < 3 || near.dose)) { text = a + ' - SUBDUE'; opt = () => subdue(near); } else if (!near.boss) text = 'GET BEHIND THEM'; }
    if (!opt && !text) {
      const use = (o, label, len, fn) => { text = a + ' (hold) - ' + label; if (Input.act) { if (holdFor !== o) { holdFor = o; P.hold = 0; } P.hold += dt; if (P.hold >= len) { P.hold = 0; holdFor = null; fn(); } $('holdbar').style.width = P.hold / len * 100 + '%'; } else P.hold = 0; };
      const pn = W.panels.find(p => !p.done && dist(p, P) < 1.5), br = W.breakers.find(b => !b.done && dist(b, P) < 1.5);
      if (pn) use(pn, 'BREAK CONTROLS', 2, () => { finish(pn); G.panels.push(W.panels.indexOf(pn)); Snd.play('power'); noise(pn.x, pn.z, 6); const n = G.panels.length; if (n === 3) { W.unlock(); say([['OKAFOR', 'All three are down. But Tanner has a manual release on the crest. Take the north lift.']]); } save(); });
      else if (br) use(br, 'CUT POWER', 1, () => { W.power(br.g, false); Snd.play('power'); if (G.def.boss) { G.cuts.push(br.g); save(); const n = G.cuts.length; say(n === 3 ? [['TANNER', 'Dark, then. Like the river.'], ['OKAFOR', 'He is blind up there. Get behind him.']] : [['TANNER', n === 1 ? 'You always did hate the light.' : 'One lamp left, Isaiah. One is plenty.']]); const b = guards.find(g => g.boss); if (!b.down) investigate(b, br.x, br.z); } else { const g = guards.filter(g => !g.down && g.st < 2).sort((x, y) => dist(x, br) - dist(y, br))[0]; if (g) { investigate(g, br.x, br.z); g.fix = br; } } });
      else { P.hold = 0; if (W.gatePos && dist(W.gatePos, P) < 2.3) { if (!ready()) text = G.n === 0 ? 'LOCKED - FIND THE KEY' : 'LOCKED - BREAK ALL THREE CONTROLS'; else if (G.level === 3) text = 'LOSE THEM FIRST'; else { text = a + ' - OPEN GATE'; opt = leave; } } }
    } else P.hold = 0;
    if (!text && !P.body && guards.some(g => g.down && !g.boss && dist(g, P) < 1.7)) text = Input.label('drag') + ' (hold) - DRAG';
    if (!P.hold) $('holdbar').style.width = 0; if (e && opt) opt(); show('prompt', text);
  }
  function subdue(g) {
    P.busy = 0.8; P.face = Math.atan2(g.x - P.x, g.z - P.z); Snd.play('grab'); P.cover = null;
    if (!g.boss) return sleep(g, 1e9);
    if (++G.bossHits === 1) { toast('HE BREAKS FREE'); cloud(g.x, g.z); const far = [...g.route].sort((a, b) => dist(b, P) - dist(a, P))[0]; g.x = far.x; g.z = far.z; g.st = 2; g.timer = 9; g.last = { x: P.x, z: P.z }; g.path = null; g.sus = 0; say([['TANNER', 'Good. Still not good enough.'], ['BOONE', 'I am not here to beat you, Roy. I am here to stop you.']]); G.taunt = 25; }
    else { sleep(g, 1e9); guards.forEach(o => { o.st = 0; o.sus = 0; o.last = null; }); mode = 'end'; after = [6.5, win]; lines = []; lineT = 0; say([['BOONE', 'I went back for you twice. This makes three.'], ['OKAFOR', 'Manual release is safe. The gates are holding.']]); }
  }
  function sleep(g, t) { g.down = true; g.sleepT = t; g.st = 0; g.sus = 0; g.dose = 0; g.path = null; g.found = false; total.downs++; Snd.play('grab'); }

  // ---------- guards ----------
  function investigate(g, x, z) { if (g.st === 3) return; if (g.st === 0) Snd.play('curious'); g.fix = null; g.st = Math.max(g.st, 1); g.last = { x, z }; g.path = null; g.timer = g.st === 2 ? 12 : 3.5; }
  function hunt(g, call) { if (g.st !== 3 && !G.hunted) { G.hunted = true; total.spotted++; Snd.play('spotted'); shake = 0.12; } g.st = 3; g.lost = 0; g.sus = 1; g.path = null; g.last = { x: P.x, z: P.z }; if (call) for (const o of guards) if (o !== g && !o.down && dist(o, g) < 19 && o.st < 3) { o.st = 2; o.last = { x: P.x, z: P.z }; o.path = null; o.timer = 14; o.sus = 0.6; } }
  function canSee(g) {
    const d = dist(g, P), range = (g.st === 3 ? 22 : 15 * (0.38 + 0.62 * P.vis) * (P.low ? 0.8 : 1)) * (g.boss ? 1.15 : 1); if (d > range) return 0;
    const a = Math.abs(wrap(Math.atan2(P.x - g.x, P.z - g.z) - g.face)); if (a > (g.st > 1 ? 1 : 0.68) && !(d < 1.1 && !P.low)) return 0;
    if (!W.sees(g.x, 1.65, g.z, P.x, P.low ? 0.85 : 1.55, P.z, smokes)) return 0; return 1 - d / range * 0.8;
  }
  function walk(g, to, sp, dt) {
    if (!g.path) { g.path = W.path(g, to) || []; } let n = g.path[0]; if (!n) { g.speed = 0; return true; }
    const d = dist(g, n); if (d < 0.18) { g.path.shift(); if (!g.path.length) { g.speed = 0; return true; } n = g.path[0]; }
    const a = Math.atan2(n.x - g.x, n.z - g.z), off = wrap(a - g.face); g.face += clamp(off, -dt * (g.st > 1 ? 7 : 3.6), dt * (g.st > 1 ? 7 : 3.6)); const k = Math.abs(off) > 0.9 ? 0.1 : 1, m = Math.min(sp * k * dt, dist(g, n)); g.x += Math.sin(a) * m; g.z += Math.cos(a) * m; g.speed = sp * k; return false;
  }
  function enemy(g, dt) {
    const place = () => { g.h.g.position.set(g.x, 0, g.z); g.h.g.rotation.y = g.face; };
    if (g.down) { if (P.body !== g && (g.sleepT -= dt) <= 0) { g.down = false; investigate(g, g.x, g.z); g.st = 2; g.timer = 10; } g.mark.visible = g.wedge.visible = false; pose(g.h, dt, { speed: 0, down: 1 }); return place(); }
    if (g.dose && (g.dose -= dt) <= 0) return sleep(g, 40);
    const v = mode === 'play' ? canSee(g) : 0, m = g.boss ? 1.18 : 1; g.speed = 0; g.cool -= dt;
    if (v && g.st < 3) { g.sus += dt * (0.35 + v * 1.9) * (0.5 + P.vis * 0.9) * (g.st ? 1.5 : 1); if (g.sus > 0.4 && (g.st !== 1 || dist(g.last, P) > 1.5)) { const s = g.sus; investigate(g, P.x, P.z); g.sus = s; } if (g.sus >= 1) hunt(g, true); } else if (g.st < 3) g.sus = Math.max(g.st ? 0.3 : 0, g.sus - dt * 0.2);
    if (g.boss && g.st < 3 && P.vis === 1 && W.floods.some(f => f.on && dist(f, P) < 3) && W.sees(P.x, 0.9, P.z, P.x, 9, P.z)) { g.flood = (g.flood || 0) + dt; if (g.flood > 0.8) { g.flood = 0; hunt(g, true); } } else g.flood = 0;
    if (g.st < 3) for (const b of guards) if (b.down && !b.found && b !== P.body) { const d = dist(b, g); if (d < 9 * (0.35 + W.light(b.x, b.z, 0.3)) && Math.abs(wrap(Math.atan2(b.x - g.x, b.z - g.z) - g.face)) < 0.8 && W.sees(g.x, 1.65, g.z, b.x, 0.4, b.z, smokes)) { b.found = true; g.wake = b; g.st = 2; g.timer = 14; g.last = { x: b.x, z: b.z }; g.path = null; Snd.play('curious'); } }
    if (g.st === 0) { if (g.wait > 0) { g.wait -= dt; g.face += Math.sin(G.t * 1.1 + g.id * 9) * dt * 0.5; } else if (walk(g, g.route[g.wp], 1.45 * m, dt)) { g.path = null; g.wp = (g.wp + 1) % g.route.length; g.wait = 1 + rnd(1.8); } }
    else if (g.st === 1) { if (g.sus > 0.42 && v) { g.speed = 0; g.face += clamp(wrap(Math.atan2(P.x - g.x, P.z - g.z) - g.face), -dt * 4, dt * 4); } else if (walk(g, g.last, 1.9 * m, dt)) { if (g.fix) { W.power(g.fix.g, true); Snd.play('empty'); g.fix = null; } g.face += Math.sin(G.t * 1.6) * dt * 1.5; if ((g.timer -= dt) < 0) { g.st = 0; g.sus = 0; g.path = null; } } }
    else if (g.st === 2) { g.timer -= dt; if (walk(g, g.last, 2.9 * m, dt)) { if (g.wake) { if (g.wake.down && dist(g.wake, g) < 2.2) g.wake.sleepT = 0; g.wake = null; } g.look += dt; g.face += Math.sin(G.t * 2.1) * dt * 2.2; if (g.look > 1.6) { g.look = 0; g.path = null; g.last = { x: clamp(g.last.x + rnd(14) - 7, 3, W.X - 3), z: clamp(g.last.z + rnd(14) - 7, 3, W.Z - 3) }; } } if (g.timer < 0) { g.st = 0; g.sus = 0; g.path = null; } }
    else {
      const d = dist(g, P); if (v) { g.lost = 0; g.last = { x: P.x, z: P.z }; g.face += clamp(wrap(Math.atan2(P.x - g.x, P.z - g.z) - g.face), -dt * 6, dt * 6); if (d > 9) { g.path = null; walk(g, g.last, 3.1 * m, dt); } else g.path = null; if (g.cool <= 0 && d < 20) shoot(g, d); }
      else { g.lost += dt; if (!g.path || !g.rp || (g.rp -= dt) < 0) { g.path = null; g.rp = 0.6; } walk(g, g.last, 3.7 * m, dt); if (g.lost > 4.5) { g.st = 2; g.timer = 15; g.look = 0; g.path = null; } }
    }
    pose(g.h, dt, { speed: g.speed, rifle: true, aim: g.st === 3 }); place();
    const show = g.st > 0 || g.sus > 0.05; g.mark.visible = show; g.mark.position.set(g.x, 2.2, g.z); g.mark.rotation.y += dt * (2 + g.st * 2); g.mark.scale.setScalar(0.6 + g.sus * 0.9); g.mark.material.color.set(COL[g.st || 1]);
    const near = dist(g, P) < 26; g.wedge.visible = near; if (near) { const a = g.wedge.geometry.attributes.position, ang = g.st > 1 ? 1 : 0.68, len = g.st === 3 ? 13 : 5.7 + 9.3 * P.vis * 0.7; a.setXYZ(0, g.x, 0.05, g.z); for (let i = 0; i < 18; i++) { const t = g.face - ang + ang * 2 * i / 17, x = Math.sin(t), z = Math.cos(t); let l = 0.3; while (l < len && W.high(g.x + x * l, g.z + z * l) < 1.3) l += 0.3; a.setXYZ(i + 1, g.x + x * l, 0.05, g.z + z * l); } a.needsUpdate = true; g.wedge.material.color.set(COL[g.st]); g.wedge.material.opacity = 0.13 + g.st * 0.05; }
  }
  function shoot(g, d) { g.cool = (g.boss ? 0.75 : 1.05) + rnd(0.5); Snd.play('shot'); const hit = Math.random() < clamp(0.85 - d * 0.035 - P.speed * 0.045, 0.15, 0.8), a = V(g.x + Math.sin(g.face) * 0.8, 1.35, g.z + Math.cos(g.face) * 0.8), b = V(P.x + (hit ? 0 : rnd(2) - 1), P.low ? 0.8 : 1.2, P.z + (hit ? 0 : rnd(2) - 1)); line(a, b, '#ffe08a', 0.09); if (!hit) return; P.hp -= g.boss ? 13 : 10; P.hold = 0; shake = 0.2; Snd.play('hurt'); $('hurt').classList.remove('on'); void $('hurt').offsetWidth; $('hurt').classList.add('on'); if (P.hp <= 0) { P.hp = 0; mode = 'end'; after = [1.6, () => { document.exitPointerLock && document.exitPointerLock(); screen('dead'); }]; P.dead = true; } }

  // ---------- flow ----------
  function leave() { mode = 'end'; Snd.play('power'); toast('GATE OPEN'); const n = G.n + 1; unlocked = Math.max(unlocked, n); try { localStorage.coldMission = unlocked; } catch (e) {} after = [0.9, () => begin(n)]; }
  function begin(n, cp) {
    if (!cp) { $('cardN').textContent = 'Mission ' + (n + 1); $('cardT').textContent = LEVELS[n].name; $('cardP').textContent = LEVELS[n].place; }
    const kit = P && G && !cp && n === G.n + 1 ? { dart: Math.max(8, P.dart), smoke: Math.max(1, P.smoke), dress: Math.max(1, P.dress) } : null; screen(cp ? null : 'card'); mode = 'load';
    setTimeout(() => { load(n, cp); if (kit) Object.assign(P, kit); G.kit = kit; frameCam(1); R.render(W.scene, cam); after = [cp ? 0.05 : 2.2, () => { screen(null); mode = 'play'; Input.clear(); $('lock').hidden = Input.device !== 'keys' || document.pointerLockElement; if (!cp) say(LEVELS[n].radio); }]; }, 60);
  }
  const retry = () => { const cp = G.cp; if (cp) return begin(G.n, cp); total = { ...G.start }; begin(G.n); };
  function win() { if (document.exitPointerLock) document.exitPointerLock(); const s = total.spotted, r = s === 0 ? 'GHOST' : s < 3 ? 'SHADOW' : s < 7 ? 'OPERATOR' : 'LOUD', m = Math.floor(total.time / 60), q = Math.floor(total.time % 60); $('rank').textContent = r; $('stats').innerHTML = [['Time', m + ':' + String(q).padStart(2, '0')], ['Times spotted', s], ['Takedowns', total.downs]].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); screen('win'); }
  function screen(id) { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id; document.body.classList.toggle('ingame', !id); if (id && id !== 'card') mode = id; if (Input.device === 'pad' && id) { const b = document.querySelector('#' + id + ' button'); if (b) b.focus(); } }
  function menu() { total = { time: 0, spotted: 0, downs: 0 }; load(0); P.x = 19; P.z = 40; P.face = 0.55; $('continue').hidden = !unlocked; $('continue').textContent = 'Continue: ' + LEVELS[unlocked].name; screen('menu'); }
  const pause = () => { if (mode !== 'play') return; screen('pause'); if (document.pointerLockElement) document.exitPointerLock(); };
  const start = n => { Snd.init(); Input.lock(); total = { time: 0, spotted: 0, downs: 0 }; G = null; begin(n); };
  $('start').onclick = () => start(0); $('continue').onclick = () => start(unlocked);
  $('resume').onclick = () => { Input.clear(); screen(null); mode = 'play'; Input.lock(); }; $('restart').onclick = $('again').onclick = () => { Input.lock(); retry(); };
  $('quit').onclick = $('home').onclick = menu; let back = 'menu'; for (const b of document.querySelectorAll('.controls')) b.onclick = () => { back = mode; screen('controls'); }; $('back').onclick = () => screen(back);
  for (const b of document.querySelectorAll('.mute')) b.onclick = () => { const m = Snd.mute(); for (const q of document.querySelectorAll('.mute')) q.textContent = 'Sound: ' + (m ? 'off' : 'on'); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('keydown', e => { if (e.code === 'Escape' && mode === 'controls') screen(back); });

  // ---------- view ----------
  function frameCam(dt) {
    const f = fwd(), right = V(Math.cos(P.yaw), 0, -Math.sin(P.yaw)), aim = Input.aim && mode === 'play', y = (P.low ? 1.12 : 1.62) + (P.cover ? 0.25 : 0); P.cy = P.cy ? P.cy + (y - P.cy) * Math.min(1, dt * 9) : y;
    const want = aim ? 1.55 : P.cover ? 3.7 : 3.1, side = aim ? 0.55 : 0.68, o = V(P.x, P.cy, P.z); let s = 0; while (s < side && W.high(o.x + right.x * (s + 0.25), o.z + right.z * (s + 0.25)) < o.y + 0.1) s += 0.06; o.addScaledVector(right, s);
    let l = 0.2; const free = q => { for (const k of [-0.16, 0.16]) if (W.high(o.x - f.x * q + right.x * k, o.z - f.z * q + right.z * k) > o.y - f.y * q - 0.12) return false; return o.y - f.y * q > 0.18; }; while (l < want && free(l + 0.15)) l += 0.08;
    P.dist = l < P.dist ? l : P.dist + (l - P.dist) * Math.min(1, dt * 7); cam.position.copy(o).addScaledVector(f, -P.dist); if (shake > 0) { cam.position.x += rnd(shake) - shake / 2; cam.position.y += rnd(shake) - shake / 2; shake -= dt * 0.4; }
    cam.lookAt(cam.position.clone().add(f)); const fv = aim ? 46 : Input.sprint && P.speed > 4.4 ? 66 : 60; if (Math.abs(cam.fov - fv) > 0.1) { cam.fov += (fv - cam.fov) * Math.min(1, dt * 10); cam.updateProjectionMatrix(); } P.h.g.visible = P.dist > 1.05; W.fill.position.set(P.x - f.x * 1.6 - right.x * 0.8, 2.4, P.z - f.z * 1.6 - right.z * 0.8);
  }
  const cache = {}; function show(id, v) { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; $(id).classList.toggle('empty', v === ''); } } function bar(id, v) { const s = Math.round(v * 100); if (cache[id] !== s) { cache[id] = s; $(id).style.width = s + '%'; } }
  function hud() {
    bar('hp', P.hp / 100); bar('lit', P.vis); bar('loud', clamp(P.noise, 0, 1)); show('status', NAMES[G.level]); if (cache.lv !== G.level) { cache.lv = G.level; $('status').dataset.l = G.level; }
    const n = [P.dart, '', P.smoke, P.dress]; show('gearname', GEAR[P.gear]); for (let i = 0; i < 4; i++) { show('n' + i, String(n[i])); } if (cache.gear !== P.gear) { cache.gear = P.gear; document.querySelectorAll('.slot').forEach((s, i) => s.classList.toggle('on', i === P.gear)); }
    const b = guards.find(g => g.boss); show('goal', G.def.boss ? (G.cuts.length < 3 ? `${G.def.goal} (${G.cuts.length}/3)` : G.def.goal2) : ready() ? G.def.goal2 : G.n === 1 ? `${G.def.goal} (${G.panels.length}/3)` : G.def.goal); show('mask', G.def.kind === 'hall' ? (roar() > 0.4 ? 'TURBINES ROARING - MOVE' : 'TURBINES RESTING') : ''); $('cross').classList.toggle('on', Input.aim); 
    // Objective marker
    let t = null; if (G.def.boss) t = G.cuts.length < 3 ? W.breakers.filter(x => !x.done).sort((x, y) => dist(x, P) - dist(y, P))[0] : b; else if (ready()) t = W.gatePos; else if (G.n === 0) t = W.at(...G.def.key); else t = W.panels.filter(x => !x.done).sort((x, y) => dist(x, P) - dist(y, P))[0];
    if (t) { const q = V(t.x, 2.3, t.z).project(cam); let x = q.x, y = q.y; if (q.z > 1) { x = -x; y = -0.8; if (Math.abs(x) < 0.5) x = x < 0 ? -0.88 : 0.88; } x = clamp(x, -0.88, 0.88); y = clamp(y, -0.5, 0.66); $('marker').style.transform = `translate(${(x + 1) / 2 * innerWidth}px,${(1 - y) / 2 * innerHeight}px)`; show('far', Math.round(dist(t, P)) + ' m'); }
  }
  function tick(dt) {
    clock += dt; if (after) { after[0] -= dt; if (after[0] <= 0) { const f = after[1]; after = null; f(); } }
    if (!W || mode === 'load') return;
    if (mode === 'play' || mode === 'end') {
      G.t += dt; if (mode === 'play') { total.time += dt; player(dt); } else pose(P.h, dt, { speed: 0, down: P.dead, crouch: 0 });
      for (const g of guards) enemy(g, dt); const L = Math.max(0, ...guards.map(g => g.down ? 0 : g.st)); G.level = L; if (L < 2) G.hunted = false;
      if (G.def.boss && G.cuts.length < 3 && mode === 'play' && (G.taunt -= dt) < 0) { G.taunt = 32; if (!lines.length) say([['TANNER', ['They wrote us off, Isaiah. Both of us.', 'You taught me to swim at night. Remember?', 'The water was always going to win.'][G.t / 32 % 3 | 0]]]); }
      fx = fx.filter(e => { e.t += dt; e.up(Math.min(1, e.t / e.len)); if (e.t < e.len) return true; W.scene.remove(e.o); if (e.end) e.end(); return false; });
      radio(dt); W.update(dt, G.t, roar()); if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
      frameCam(dt); hud(); Snd.tick(L, G.def.kind === 'hall' ? 0.03 + roar() * 0.3 : 0.02); if (mode === 'play' && Input.hit('pause')) pause(); if (Input.hit('mute')) document.querySelector('.mute').click();
    } else if (mode === 'menu' || (mode === 'controls' && back === 'menu')) {
      W.update(dt, clock, 0); pose(P.h, dt, { speed: 0 }); P.h.g.position.set(P.x, 0, P.z); P.h.g.rotation.y = P.face; P.h.g.visible = true; W.fill.position.set(P.x + 1, 2.1, P.z + 1.7); const a = Math.sin(clock * 0.12) * 0.1, wide = innerWidth > innerHeight; cam.position.set(P.x + 0.5 + a * 3, 1.25, P.z + (wide ? 3.1 : 4)); cam.fov = 48; cam.updateProjectionMatrix(); cam.lookAt(P.x - (wide ? 0.95 : 0), wide ? 1.55 : 1.1, P.z - 1); for (const g of guards) { g.wedge.visible = g.mark.visible = false; pose(g.h, dt, { speed: 0, rifle: true }); g.h.g.position.set(g.x, 0, g.z); }
    }
  }
  let prev = performance.now(); function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - prev) / 1000); prev = now; if (window.COLD.hold) return; Input.poll(dt); tick(dt); if (W && mode !== 'load') R.render(W.scene, cam); }
  // Hook used by the automated tests
  window.COLD = { hold: false, step(dt, n = 1) { for (let i = 0; i < n; i++) { Input.poll(dt); tick(dt); } }, draw() { R.render(W.scene, cam); }, cam: () => cam.position, get s() { return { mode, G, W, P, guards, total, smokes }; }, begin, start, hunt, wake() { lines = []; lineT = 0; } };
  menu(); $('loading').remove(); requestAnimationFrame(frame);
})();
