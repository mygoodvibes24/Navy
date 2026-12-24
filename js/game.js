// Rules: player, guards, missions, HUD and screens.
(async () => {
  const T = THREE, $ = id => document.getElementById(id), { human, pose } = People, V = (x, y, z) => new T.Vector3(x, y, z), sph = new T.SphereGeometry(1, 16, 12);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rnd = n => Math.random() * n;
  const R = View.init($('view')), cam = new T.PerspectiveCamera(60, 1, 0.08, 480), bar0 = $('loadbar'), prog = [0, 0], step0 = (i, v) => { prog[i] = v; bar0.style.width = (prog[0] + prog[1]) * 50 + '%'; };
  try { await Promise.all([View.load(v => step0(0, v)), People.load(['boone', 'guard', 'guard2', 'tanner'], v => step0(1, v)), Snd.ready]); } catch (e) { $('loadtext').textContent = 'The game files did not load. Check your connection and refresh.'; throw e; }
  const size = () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();
  // Muzzle flash, impact and smoke pictures
  const puffT = View.canvas(128, 128, (g, w) => { for (let i = 0; i < 26; i++) { const x = 64 + (Math.random() - 0.5) * 56, y = 64 + (Math.random() - 0.5) * 56, q = g.createRadialGradient(x, y, 1, x, y, 30); q.addColorStop(0, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); } }), flashT = View.canvas(128, 128, g => { g.translate(64, 64); g.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { g.rotate(0.7 + Math.random() * 0.3); g.beginPath(); g.moveTo(-5, 0); g.lineTo(0, -30 - Math.random() * 30); g.lineTo(5, 0); g.fill(); } const q = g.createRadialGradient(0, 0, 1, 0, 0, 28); q.addColorStop(0, '#fff'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-64, -64, 128, 128); });

  const GEAR = ['TRANQ PISTOL', 'RIVET', 'SMOKE', 'FIELD DRESSING'], NAMES = ['PATROL', 'CURIOUS', 'SEARCHING', 'HUNTING'];
  const BARKS = { curious: ['Who is there?', 'Did you hear that?', 'Hold on. Something moved.'], hunt: ['There! By the wall!', 'Intruder! Fire!', 'I see him!'], lost: ['Where did he go?', 'Spread out. Find him.'], body: ['Man down!', 'Hey! Wake up!'] };
  const FILES = ['Logbook. "Pay stopped in March. The company says we do not exist."', 'Photo of six men in a boat, 1968. Roy is the one laughing. I took it.', 'Flood map. Somebody drew a circle around the school.', 'Letter to the Navy, never sent. "I waited on that bank eleven days."', 'A list of families in the valley. Half of them are crossed out. Warned, maybe.', '"If Isaiah comes, let him come to me." He knew.'];
  const COL = ['#ffd9a0', '#ffb02e', '#ff8a3c', '#ff3b30'];
  let mode = 'menu', G = null, W = null, P = null, guards = [], fx = [], smokes = [], lines = [], lineT = 0, clock = 0, total = { time: 0, spotted: 0, downs: 0 }, shake = 0, after = null;
  let unlocked = 0; try { unlocked = clamp(+localStorage.coldMission || 0, 0, 2); } catch (e) {}
  Input.playing = () => mode === 'play';

  // ---------- setup ----------
  function load(n, cp) {
    const def = LEVELS[n]; if (W) { W.scene.traverse(o => { if (o.geometry && !o.isSkinnedMesh && !o.isSprite && o.geometry !== sph) o.geometry.dispose(); }); W.moon.shadow.dispose(); W.key.shadow.dispose(); }
    W = new World(def); W.light0 = new T.PointLight('#ffd08a', 0, 9, 1.6); W.scene.add(W.light0); fx = []; smokes = []; lines = []; lineT = 0; $('radio').hidden = true; $('toast').classList.remove('on');
    const s = cp ? cp.pos : W.at(...def.start), kit = cp ? cp.kit : { dart: 8, smoke: 2, dress: 1 };
    G = { n, def, t: 0, key: !!(cp && cp.key), panels: cp ? [...cp.panels] : [], cuts: cp ? [...cp.cuts] : [], cp, seen: 0, hintN: 0, level: 0, taunt: 14, bossHits: cp ? cp.boss || 0 : 0, flare: 6, files: cp ? [...cp.files] : [], start: cp ? cp.start : { ...total }, cps: new Set(cp ? cp.used : []) };
    P = { x: s.x, z: s.z, yaw: cp ? cp.yaw : def.yaw, pitch: 0.06, face: (cp ? cp.yaw : def.yaw) + Math.PI, hp: 100, ...kit, gear: 0, sneak: false, cover: null, vis: 0, noise: 0, step: 0, busy: 0, hold: 0, body: null, h: human('boone'), speed: 0, cool: 0, dist: 3.1, fire: 0, shot: 0, vel: { x: 0, z: 0 }, thr: 0, grab: null, side: 1, lift: 0 };
    W.scene.add(P.h.g); if (cp) total.files = cp.fileN;
    if (G.key) W.items = W.items.filter(i => i.kind !== 'key' || (W.scene.remove(i.o), false));
    G.panels.forEach(i => finish(W.panels[i])); G.cuts.forEach(g => W.power(g, false));
    guards = []; for (const r of def.guards) guards.push(guard(r)); if (def.boss) guards.push(guard(def.bossRoute, true));
    W.items = W.items.filter(i => i.kind !== 'file' || !G.files.includes(i.x) || (W.scene.remove(i.o), false)); if (cp) for (const i of cp.broken) smash(W.cams[i]);
    if (ready()) W.unlock();
    wedgeInit(); hud(true);
  }
  function guard(route, boss) {
    const pts = route.map(p => W.at(...p)), h = human(boss ? 'tanner' : guards.length % 2 ? 'guard2' : 'guard'); W.scene.add(h.g);
    const mark = new T.Mesh(new T.OctahedronGeometry(0.13), new T.MeshBasicMaterial({ color: COL[0], depthTest: false, transparent: true })); mark.renderOrder = 5; W.scene.add(mark);
    return { ...pts[0], route: pts, wp: 1, wait: rnd(2), face: 0, st: 0, sus: 0, last: null, path: null, h, mark, boss, down: false, sleepT: 0, dose: 0, cool: 1, held: 0, seen: 0, vel: { x: 0, z: 0 }, lost: 0, timer: 0, look: 0, speed: 0, id: Math.random() };
  }
  const finish = p => { p.done = true; p.lamp.visible = false; p.bar.material.color.set('#141416'); };
  const ready = () => G.n === 0 ? G.key && G.panels.length === 1 : G.n === 1 ? G.panels.length === 3 : false;
  // Patrol wedge drawn on the floor in front of each guard
  function wedgeInit() { for (const g of [...guards, ...W.cams]) { const b = new T.BufferGeometry(); b.setAttribute('position', new T.BufferAttribute(new Float32Array(19 * 3), 3)); const ix = []; for (let i = 1; i < 18; i++) ix.push(0, i + 1, i); b.setIndex(ix); g.wedge = new T.Mesh(b, new T.MeshBasicMaterial({ color: COL[0], transparent: true, opacity: 0.14, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); g.wedge.frustumCulled = false; W.scene.add(g.wedge); } }

  // ---------- cutscenes ----------
  // Each shot: [speaker, line, camera(k 0..1), setup]. Shots last as long as the spoken line.
  const orbit = (o, a, d, y, Y, fov, side = 0) => { const f = o.face + a; return [o.x + Math.sin(f) * d + Math.cos(f) * side, y, o.z + Math.cos(f) * d - Math.sin(f) * side, o.x, Y, o.z, fov]; }, mix = (a, b, k) => a + (b - a) * (k * k * (3 - 2 * k));
  const SCENES = {
    0: () => [
      ['OKAFOR', 'Kessari Dam, nineteen seventy-nine. Nine thousand people sleep in the valley below it.', k => [mix(34, 28, k), mix(15, 9, k), 47, 28, mix(11, 13, k), 0, 60]],
      ['OKAFOR', LEVELS[0].radio[0][1], k => orbit(guards[1], mix(1, 0.5, k), mix(4.6, 3.2, k), 1.1, 1.25, 44), () => { guards[1].wait = 99; }],
      ['BOONE', LEVELS[0].radio[1][1], k => orbit(P, mix(0.75, 0.35, k), mix(2.4, 1.5, k), 1.55, 1.52, 40)]],
    1: () => [
      ['OKAFOR', LEVELS[1].radio[0][1], k => [mix(8, 22, k), mix(7, 5.4, k), 32, mix(20, 34, k), 2, 38, 58]],
      ['BOONE', LEVELS[1].radio[1][1], k => orbit(P, mix(-0.7, -0.4, k), mix(2.2, 1.5, k), 1.5, 1.52, 40)]],
    2: () => { const b = guards.find(g => g.boss); b.wait = 99; b.face = 0.4; b.x = 51; b.z = 14.6; return [
      ['TANNER', LEVELS[2].radio[0][1], k => orbit(b, mix(0.9, 0.35, k), mix(4.2, 1.9, k), mix(0.8, 1.55, k), 1.5, 42)],
      ['BOONE', LEVELS[2].radio[1][1], k => orbit(P, mix(0.7, 0.4, k), mix(2.3, 1.5, k), 1.5, 1.52, 40)],
      ['TANNER', LEVELS[2].radio[2][1], k => orbit(b, mix(-0.3, -0.5, k), mix(1.5, 1.25, k), 1.6, 1.62, 38)]]; },
    end: () => { const b = guards.find(g => g.boss); P.grab = null; P.body = null; P.kneel = true; P.sneak = true; const a = b.face; P.x = b.x + Math.sin(a - 1.57) * 0.95; P.z = b.z + Math.cos(a - 1.57) * 0.95; W.resolve(P, 0.36); P.face = Math.atan2(b.x - P.x, b.z - P.z); return [
      ['BOONE', 'I went back for you twice. This makes three.', k => orbit(P, mix(0.9, 0.6, k), mix(2.6, 1.9, k), 1.15, 1, 42)],
      ['TANNER', 'You always were stubborn, Isaiah.', k => orbit(P, mix(-0.8, -0.5, k), 2.4, 1.3, 0.7, 40)],
      ['BOONE', 'Come on, Roy. Let us go home.', k => orbit(P, 2.6, mix(3, 6, k), mix(1.5, 3.2, k), 1.1, 50)],
      ['OKAFOR', 'Manual release is safe. The gates are holding. The valley never knew you were there.', k => [W.X / 2 + mix(6, -6, k), mix(9, 15, k), W.Z + 14, W.X / 2, 3, 6, 55]]]; }
  };
  let scene = null;
  function play(id, done) { const list = SCENES[id](); scene = { list, i: -1, t: 0, len: 0, done }; mode = 'scene'; Input.clear(); lines = []; lineT = 0; $('radio').hidden = true; for (const g of [...guards, ...W.cams]) { g.wedge.visible = false; if (g.mark) g.mark.visible = false; } document.body.classList.add('cine'); Snd.preload(list.map(s => s[1])); $('skip').textContent = Input.device === 'touch' ? 'Tap to skip' : Input.device === 'pad' ? 'A to skip' : 'Space to skip'; nextShot(); }
  function nextShot() { const s = scene.list[++scene.i]; if (!s) return endScene(); scene.t = 0; if (s[3]) s[3](); scene.len = Math.max(2.6, (Snd.voice(s[1], s[0] === 'OKAFOR') || 1.4 + s[1].length * 0.05) + 0.7); $('subwho').textContent = s[0]; $('subtext').textContent = s[1]; }
  function endScene() { const d = scene.done; scene = null; Snd.quiet(); document.body.classList.remove('cine'); P.cy = 0; W.rim.distance = 6; W.rim.intensity = 6; for (const g of guards) g.wait = Math.min(g.wait, 1); d(); }
  function runScene(dt) {
    if (scene.t + scene.i > 0.3 && Input.hit('skip')) return endScene(); if ((scene.t += dt) >= scene.len) { nextShot(); if (!scene) return; }
    G.t += dt; W.update(dt, G.t, 0, P); View.setHurt(0); fx = fx.filter(e => { e.t += dt; e.up(Math.min(1, e.t / e.len)); if (e.t < e.len) return true; W.scene.remove(e.o); return false; });
    P.h.g.position.set(P.x, 0, P.z); P.h.g.rotation.y = P.face; pose(P.h, dt, { speed: 0, crouch: P.kneel }); const said = scene.list[scene.i][0];
    for (const g of guards) { if (g.st === 0 && !g.down && g.wait < 50) enemy(g, dt); else { g.h.g.visible = true; g.h.g.position.set(g.x, 0, g.z); g.h.g.rotation.y = g.face; pose(g.h, dt, { speed: 0, rifle: true, down: g.down ? 1 : 0, look: Math.sin(G.t * 0.8) * 0.15 }); } g.wedge.visible = g.mark.visible = false; g.h.g.visible = true; } for (const c of W.cams) c.wedge.visible = false;
    const c = scene.list[scene.i][2](clamp(scene.t / scene.len, 0, 1)); cam.position.set(c[0], c[1], c[2]); cam.fov = c[6] + (cam.aspect < 1 ? 14 : 0); cam.updateProjectionMatrix(); cam.lookAt(c[3], c[4], c[5]); const near = said === 'BOONE' || said === 'TANNER' || c[1] < 2; if (near) { const dx = c[0] - c[3], dz = c[2] - c[5]; W.rim.position.set(c[3] + dx * 0.8 + dz * 0.5, 2.3, c[5] + dz * 0.8 - dx * 0.5); } W.rim.intensity = near ? 9 : 0; W.rim.distance = 9;
    for (const m of P.h.meshes) m.material.opacity = 1; Snd.tick(G.def.boss ? 1 : 0, 0.02, G.def.kind);
  }
  addEventListener('pointerdown', () => { if (mode === 'scene') Input.press('skip'); }); addEventListener('keydown', e => { if (mode === 'scene' && !e.repeat && /^(Space|Enter|Escape|KeyE)$/.test(e.code)) { e.preventDefault(); Input.press('skip'); } });

  // ---------- radio ----------
  const say = list => { lines.push(...list); };
  function radio(dt) {
    if (lineT > 0) { lineT -= dt; if (lineT <= 0) $('radio').hidden = true; return; }
    const l = lines.shift(); if (!l) return; Snd.play('radio'); $('radio').hidden = false; $('who').textContent = l[0]; $('said').textContent = l[1]; $('face').src = 'assets/faces/' + l[0].toLowerCase() + '.jpg'; lineT = Snd.voice(l[1], l[0] !== 'BOONE') + 0.5; if (lineT < 1) lineT = 2 + l[1].length * 0.045;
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
    if (P.busy > 0) { P.busy -= dt; sp = 0; } if (P.grab) takedown(dt); if (P.fire > 0) sp = Math.min(sp, 2.4); if (P.hold > 0) sp = 0;
    if (P.cover) {
      const k = P.cover, out = mx * k.nx + mz * k.nz; if (out > 0.75) { k.out += dt; if (k.out > 0.22) P.cover = null; } else k.out = 0;
      if (P.cover) { mx *= Math.abs(k.nz); mz *= Math.abs(k.nx); sp = Math.min(sp, 1.7); const X = P.x + Math.sign(mx) * 0.2, Z = P.z + Math.sign(mz) * 0.2; if (W.high(X - k.nx * 0.8, Z - k.nz * 0.8) < 1) mx = mz = 0; else k.low = W.high(P.x - k.nx * 0.8, P.z - k.nz * 0.8) < 1.5; }
    }
    P.x += mx * sp * dt; P.z += mz * sp * dt; W.resolve(P, 0.36); const moved = Math.hypot(P.x - was.x, P.z - was.z) / dt; P.speed += (moved - P.speed) * Math.min(1, dt * 14);
    const aiming = Input.aim || P.fire > 0; P.aiming = aiming; P.fire -= dt; if (P.shot > 0 && (P.shot -= dt) <= 0) fireDart(); P.vel.x = (P.x - was.x) / dt; P.vel.z = (P.z - was.z) / dt; let want = P.face; if (aiming && !P.body) want = P.yaw + Math.PI; else if (P.cover) want = Math.atan2(P.cover.nx, P.cover.nz); else if (P.body) want = Math.atan2(P.body.x - P.x, P.body.z - P.z); else if (amt > 0.1 && sp) want = Math.atan2(mx, mz); P.face += wrap(want - P.face) * (1 - Math.exp(-dt * 13));
    if (P.body) { const b = P.body, d = dist(b, P); if (d > 1.05) { b.x += (P.x - b.x) * (d - 1.05) / d; b.z += (P.z - b.z) * (d - 1.05) / d; W.resolve(b, 0.3); } }
    P.low = P.sneak || (P.cover && P.cover.low); P.step += P.speed * dt; const quiet = P.sneak || P.cover || P.body;
    if (P.step > (quiet ? 1.1 : P.speed > 4.4 ? 1.9 : 1.35)) { P.step = 0; const r = quiet ? 1.2 : P.speed > 4.4 ? 10.5 : 4.6; Snd.play('step', r / 10); noise(P.x, P.z, r); }
    P.vis = W.light(P.x, P.z, P.low ? 0.8 : 1.4);
    if (Input.hit('use')) useGear(); interact(dt);
    W.items = W.items.filter(i => { if (dist(i, P) > 1) return true; if (i.kind === 'file') { W.scene.remove(i.o); Snd.play('item'); G.files.push(i.x); total.files = (total.files || 0) + 1; toast('TANNER FILE ' + total.files + ' OF 6'); say([['BOONE', FILES[(total.files - 1) % 6]]]); return false; } if (i.kind !== 'key' && P[i.kind] >= { dart: 16, smoke: 3, dress: 3 }[i.kind]) return true; W.scene.remove(i.o); Snd.play('item'); if (i.kind === 'key') { G.key = true; if (ready()) W.unlock(); toast('GATE KEY'); say([['OKAFOR', ready() ? "That's the one. North gate, Lantern." : 'That is the key. But the gate is wired to a siren. Jam the box in the north-east corner first.']]); save(); } else { P[i.kind] += i.kind === 'dart' ? 5 : 1; toast({ dart: '+5 DARTS', smoke: '+1 SMOKE', dress: '+1 FIELD DRESSING' }[i.kind]); } return false; });
    for (const [a, b] of G.def.checkpoints) { const p = W.at(a, b), k = b >> 1; if (!G.cps.has(k) && dist(p, P) < 2.4 && G.level < 3) { G.cps.add(k); save(); } }
    if (P.thr > 0) P.thr = Math.max(0, P.thr - dt * 2.6); const gt = P.grab; P.h.g.position.set(P.x, 0, P.z); P.h.g.rotation.y = P.face;
    pose(P.h, dt, { speed: P.speed, vel: P.vel, crouch: P.low || (gt && gt.t > 0.8) || !!P.body, sway: gt ? clamp((0.85 - gt.t) * 3, 0, 1) : 0, grip: P.body ? grip(P.body) : null, aim: aiming && !P.body && !P.grab, pitch: P.pitch, throwing: P.thr ? 1 - P.thr : 0, grab: gt ? 1 : P.body || P.hold > 0 ? 1 : 0, drag: !!P.body || P.hold > 0, wall: P.cover && P.speed < 0.3 }); W.scene.updateMatrixWorld();
  }
  // Where the dragged guard's shoulders are, seen from Boone
  function grip(b) { const q = {}; P.h.g.updateMatrixWorld(); b.h.g.updateMatrixWorld(); for (const n of ['l', 'r']) { const p = V(); b.h.bones[b.h.R.ix('upperarm_' + n)].getWorldPosition(p); p.y += 0.04; q[n] = P.h.g.worldToLocal(p); } if (q.l.x < q.r.x) [q.l, q.r] = [q.r, q.l]; return q; }
  function forearm(g) { g.h.g.updateMatrixWorld(); const R = P.h.R, a = V(), b = V(); P.h.bones[R.ix('lowerarm_l')].getWorldPosition(a); P.h.bones[R.ix('hand_l')].getWorldPosition(b); const f = t => g.h.g.worldToLocal(a.clone().lerp(b, t)).add(V(0, -0.03, 0.05)); const q = { l: f(0.3), r: f(0.85) }; if (q.l.x < q.r.x) [q.l, q.r] = [q.r, q.l]; return q; }
  function save() { G.cp = { pos: { x: P.x, z: P.z }, yaw: P.yaw, key: G.key, panels: [...G.panels], cuts: [...G.cuts], used: [...G.cps], boss: G.bossHits, files: [...G.files], fileN: total.files || 0, broken: W.cams.map((c, i) => c.broken ? i : -1).filter(i => i >= 0), start: G.start, kit: { dart: Math.max(P.dart, 3), smoke: P.smoke, dress: P.dress } }; toast('CHECKPOINT'); Snd.play('save'); }
  // First thing hit along the aim ray
  function ray() {
    const eye = cam.position.clone(), look = fwd(); let cm = null; for (const c of W.cams) if (!c.broken) { const q = V(c.x, 2.8, c.z).sub(eye), k = q.dot(look); if (k > 1 && k < 30 && q.addScaledVector(look, -k).length() < 0.3 && W.sees(eye.x, eye.y, eye.z, c.x + Math.sin(c.base) * 0.5, 2.8, c.z + Math.cos(c.base) * 0.5)) cm = { p: eye.clone().addScaledVector(look, k), g: null, cam: c }; } if (cm) return cm;
    const o = cam.position.clone(), d = fwd(), skip = P.dist * 0.8, wide = Input.device === 'keys' ? 1 : 1.7; let hit = { p: o.clone().addScaledVector(d, 30), g: null };
    for (let t = skip; t < 34; t += 0.08) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < 0.02 || W.high(x, z) > y) { hit.p = V(x, Math.max(y, 0.02), z); break; }
      for (const g of guards) if (!g.down) { const r = Math.hypot(x - g.x, z - g.z); if (Math.hypot(r, y - 1.68) < 0.2 * wide) return { p: V(x, y, z), g, head: true }; if (y < 1.55 && r < 0.32 * wide) return { p: V(x, y, z), g }; } } return hit;
  }
  function useGear() {
    if (P.cool > 0 || P.busy > 0) return; const k = P.gear;
    if (k === 3) { if (!P.dress) return Snd.play('empty'); if (P.hp > 95) return toast('Already in good health'); P.dress--; P.hp = Math.min(100, P.hp + 50); P.cool = 1; Snd.play('item'); return; }
    const h = ray(), from = V(P.x, P.low ? 1 : 1.45, P.z); P.cool = 0.75; P.face = P.yaw + Math.PI;
    if (k === 0) {
      if (!P.dart) { toast('NO DARTS'); return Snd.play('empty'); } P.fire = 0.85; if (P.h.aim > 0.6) fireDart(); else P.shot = 0.2;
    } else { if (k === 2 && !P.smoke) { toast('NO SMOKE'); return Snd.play('empty'); } if (k === 2) P.smoke--; P.thr = 1; P.fire = 0; const to = h.p.clone(), l = to.clone().sub(from), n = l.length(); if (n > 18) to.copy(from).addScaledVector(l, 18 / n); const c = V(to.x, 0, to.z), q = { x: c.x, z: c.z }; W.resolve(q, 0.2); const o = new T.Mesh(new T.CylinderGeometry(k === 1 ? 0.03 : 0.04, k === 1 ? 0.045 : 0.04, k === 1 ? 0.07 : 0.14, 12), new T.MeshStandardMaterial({ color: k === 1 ? '#d8b070' : '#76824e', metalness: 0.5, roughness: 0.4 })); W.scene.add(o); const len = 0.35 + n / 22; fx.push({ o, t: 0, len, up(f) { o.position.lerpVectors(from, V(q.x, 0.06, q.z), f); o.position.y += Math.sin(f * Math.PI) * n * 0.14; o.rotation.set(f * 14, f * 5, 0); }, end() { if (k === 1) { Snd.play('rivet'); noise(q.x, q.z, 9.5); ring(q.x, q.z, 9.5); } else cloud(q.x, q.z); } }); }
  }
  function fireDart() {
    const h = ray(), m = People.muzzle(P.h), d = m.distanceTo(h.p); P.dart--; P.h.kick = 1; P.pitch -= 0.018; shake = 0.045; Snd.play('dart'); flash(m, 0.2, '#bfe9ff', 1.1); puff(m, 0.18, '#c8d4e4', 0.5);
    const o = new T.Group(), b = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.16, 6), new T.MeshBasicMaterial({ color: new T.Color(2, 6, 7) })), t = new T.Mesh(new T.ConeGeometry(0.02, 0.05, 6), new T.MeshBasicMaterial({ color: new T.Color(7, 2.4, 0.6) })); b.rotation.x = t.rotation.x = Math.PI / 2; t.position.z = -0.09; o.add(b, t); W.scene.add(o); o.lookAt(h.p); line(m, h.p, '#8fdcf2', 0.16);
    fx.push({ o, t: 0, len: Math.max(0.03, d / 90), up(f) { o.position.lerpVectors(m, h.p, f); o.lookAt(h.p); }, end() { hitDart(h); } });
  }
  function hitDart(h) {
    puff(h.p, h.g ? 0.22 : 0.3, h.g ? '#e8dccb' : '#a9a49a', 0.45); if (h.g) { $('hit').classList.remove('on'); void $('hit').offsetWidth; $('hit').classList.add('on'); Snd.play('hit'); h.g.flinch = 0.3; }
    if (h.cam) { smash(h.cam); Snd.play('power', 0, pan(h.cam)); toast('CAMERA DOWN'); noise(h.p.x, h.p.z, 5); } else if (!h.g) noise(h.p.x, h.p.z, 4); else if (h.g.boss) { toast('HIS PLATE STOPS DARTS'); h.g.sus = 1; investigate(h.g, P.x, P.z); } else if (h.head) sleep(h.g, 60); else { h.g.dose = h.g.dose || 5; if (h.g.st < 1) investigate(h.g, P.x, P.z); }
  }
  const smash = c => { c.broken = true; c.on = false; c.led.visible = false; c.hd.rotation.x = 0.95; };
  // A camera that sees Boone long enough calls the nearest two guards to that spot
  function camera(c, dt) {
    if (c.on) { if (!(c.sus > 0.12)) c.ph = (c.ph === undefined ? c.x : c.ph) + dt * 0.55; c.face = c.base + Math.sin(c.ph) * 0.75; c.hd.rotation.y = c.face - c.base; } const d = dist(c, P), v = c.on && d < 10 * (P.low ? 0.75 : 1) && Math.abs(wrap(Math.atan2(P.x - c.x, P.z - c.z) - c.face)) < 0.42 && W.sees(c.x + Math.sin(c.base) * 0.5, 2.75, c.z + Math.cos(c.base) * 0.5, P.x, P.low ? 0.85 : 1.5, P.z, smokes);
    c.sus = clamp(c.sus + dt * (v ? 0.6 + P.vis * 0.35 : -0.5), 0, 1); if (v && Math.random() < dt * 5) Snd.play('beep', c.sus, pan(c)); if (c.sus >= 1) { c.sus = 0; toast('CAMERA SAW YOU'); Snd.play('alarm', 0, pan(c)); guards.filter(g => !g.down && !g.boss).sort((a, b) => dist(a, c) - dist(b, c)).slice(0, 2).forEach(g => { investigate(g, P.x, P.z); g.st = Math.max(2, g.st); g.timer = 12; }); }
    c.st = c.sus > 0.05 ? 1 : 0; cone(c, 0.42, 10 * (P.low ? 0.75 : 1), c.on && d < 26);
  }
  function cone(g, ang, len, near) { g.wedge.visible = near; if (!near) return; const a = g.wedge.geometry.attributes.position; a.setXYZ(0, g.x, 0.05, g.z); for (let i = 0; i < 18; i++) { const t = g.face - ang + ang * 2 * i / 17, x = Math.sin(t), z = Math.cos(t); let l = g.hd ? 0.6 : 0.3; while (l < len && W.high(g.x + x * l, g.z + z * l) < (P.low ? 1 : 1.3)) l += 0.3; a.setXYZ(i + 1, g.x + x * l, 0.05, g.z + z * l); } a.needsUpdate = true; g.wedge.material.color.set(COL[g.st]); g.wedge.material.opacity = 0.06 + g.st * 0.02; }
  function flash(p, size, col, power) { const o = new T.Sprite(new T.SpriteMaterial({ map: flashT, color: new T.Color(col).multiplyScalar(5), blending: T.AdditiveBlending, transparent: true, depthWrite: false, rotation: rnd(6) })); o.position.copy(p); o.scale.setScalar(size); W.scene.add(o); W.light0.position.copy(p); W.light0.color.set(col); W.light0.intensity = power * 4; fx.push({ o, t: 0, len: 0.07, up(f) { o.scale.setScalar(size * (1 + f)); o.material.opacity = 1 - f * f; }, end() { W.light0.intensity = 0; } }); }
  function puff(p, size, col, len) { const o = new T.Sprite(new T.SpriteMaterial({ map: puffT, color: col, transparent: true, depthWrite: false, rotation: rnd(6) })); o.position.copy(p); W.scene.add(o); fx.push({ o, t: 0, len, up(f) { o.scale.setScalar(size * (0.6 + f * 1.8)); o.position.y = p.y + f * 0.15; o.material.opacity = 0.8 * (1 - f); } }); }
  function line(a, b, col, len) { const o = new T.Line(new T.BufferGeometry().setFromPoints([a, b]), new T.LineBasicMaterial({ color: col, transparent: true })); W.scene.add(o); fx.push({ o, t: 0, len, up(f) { o.material.opacity = 1 - f; } }); }
  function ring(x, z, r) { const o = new T.Mesh(new T.RingGeometry(0.96, 1, 48), new T.MeshBasicMaterial({ color: '#ffcf7a', transparent: true, side: T.DoubleSide, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.set(x, 0.07, z); W.scene.add(o); fx.push({ o, t: 0, len: 0.7, up(f) { o.scale.setScalar(0.2 + r * f); o.material.opacity = 0.6 * (1 - f); } }); }
  function cloud(x, z) { Snd.play('smoke', 0, pan({ x, z })); const s = { x, z, r: 2.7 }, o = new T.Group(); smokes.push(s); for (let i = 0; i < 26; i++) { const m = new T.Sprite(new T.SpriteMaterial({ map: puffT, color: G.def.kind === 'crest' ? '#6d6473' : '#69717d', transparent: true, opacity: 0, depthWrite: false, rotation: rnd(6) })), a = rnd(6.28), q = Math.sqrt(rnd(1)) * 2.2; m.position.set(Math.cos(a) * q, 0.3 + rnd(2), Math.sin(a) * q); m.r = 2.6 + rnd(1.6); m.v = rnd(1) - 0.5; o.add(m); } o.position.set(x, 0, z); W.scene.add(o); fx.push({ o, t: 0, len: 8, up(f) { const g = Math.min(1, f * 10), out = clamp((Math.hypot(x - cam.position.x, z - cam.position.z) - 2) / 3, 0.1, 1); o.children.forEach(m => { m.scale.setScalar(m.r * (0.3 + g * 0.7 + f * 0.5)); m.material.rotation += m.v * 0.006; m.material.opacity = 0.62 * out * g * Math.min(1, (1 - f) * 5) * clamp((Math.hypot(x + m.position.x - cam.position.x, m.position.y - cam.position.y, z + m.position.z - cam.position.z) - m.r * 0.45) / 1.6, 0.03, 1); }); }, end() { smokes = smokes.filter(q => q !== s); } }); }
  const pan = g => { const dx = g.x - P.x, dz = g.z - P.z, d = Math.hypot(dx, dz) || 1; return { p: clamp((dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / d, -1, 1) * Math.min(1, d / 5), v: clamp(1.25 - d / 30, 0.12, 1) }; };

  let holdFor = null;
  function interact(dt) {
    const a = Input.label('act'), e = Input.hit('act'); let text = '', opt = null;
    const near = guards.filter(g => !g.down && !g.run && !(g.safe > 0) && dist(g, P) < 1.75 && W.sees(P.x, 1.2, P.z, g.x, 1.2, g.z)).sort((x, y) => dist(x, P) - dist(y, P))[0];
    if (near && P.busy <= 0) { const back = Math.abs(wrap(Math.atan2(P.x - near.x, P.z - near.z) - near.face)) > 1.5; if (near.boss && W.floods.some(f => f.on)) text = 'CUT THE FLOODLIGHTS FIRST'; else if (back && (near.st < 3 || near.dose)) { text = a + ' - SUBDUE'; opt = () => subdue(near); } else if (!near.boss) text = 'GET BEHIND THEM'; }
    if (!opt && !text) {
      const use = (o, label, len, fn) => { text = a + ' (hold) - ' + label; if (Input.act) { if (holdFor !== o) { holdFor = o; P.hold = 0; } P.hold += dt; if (P.hold >= len) { P.hold = 0; holdFor = null; fn(); } $('holdbar').style.width = P.hold / len * 100 + '%'; } else P.hold = 0; };
      const pn = W.panels.find(p => !p.done && dist(p, P) < 1.5), br = W.breakers.find(b => !b.done && dist(b, P) < 1.5);
      if (pn) use(pn, G.n ? 'BREAK CONTROLS' : 'JAM SIREN', 2, () => { finish(pn); G.panels.push(W.panels.indexOf(pn)); Snd.play('power'); noise(pn.x, pn.z, 6); const n = G.panels.length; if (!G.n) { if (ready()) W.unlock(); say([['OKAFOR', G.key ? 'Siren is dead. Nobody will hear that gate open.' : 'Siren is dead. Now the key, in the pump office.']]); } if (n === 3) { W.unlock(); say([['OKAFOR', 'All three are down. But Tanner has a manual release on the crest. Take the north lift.']]); } save(); });
      else if (br) use(br, 'CUT POWER', 1, () => { W.power(br.g, false); Snd.play('power'); if (G.def.boss) { G.cuts.push(br.g); save(); const n = G.cuts.length; say(n === 3 ? [['TANNER', 'Dark, then. Like the river.'], ['OKAFOR', 'He is blind up there. Get behind him.']] : [['TANNER', n === 1 ? 'You always did hate the light.' : 'One lamp left, Isaiah. One is plenty.']]); const b = guards.find(g => g.boss); if (!b.down) investigate(b, br.x, br.z); } else { const g = guards.filter(g => !g.down && g.st < 2).sort((x, y) => dist(x, br) - dist(y, br))[0]; if (g) { investigate(g, br.x, br.z); g.fix = br; } } });
      else { P.hold = 0; if (W.gatePos && dist(W.gatePos, P) < 2.3) { if (!ready()) text = G.n === 0 ? G.key ? 'JAM THE SIREN FIRST' : 'LOCKED - FIND THE KEY' : 'LOCKED - BREAK ALL THREE CONTROLS'; else if (G.level === 3) text = 'LOSE THEM FIRST'; else { text = a + ' - OPEN GATE'; opt = leave; } } }
    } else P.hold = 0;
    if (!text && !P.body && guards.some(g => g.down && !g.boss && dist(g, P) < 1.7)) text = Input.label('drag') + ' (hold) - DRAG';
    if (!P.hold) $('holdbar').style.width = 0; if (e && opt) opt(); show('prompt', text);
  }
  function subdue(g) { P.busy = g.boss ? 1.35 : 1.65; P.cover = null; P.fire = 0; P.grab = { g, t: 0 }; g.held = 1; g.path = null; g.speed = 0; g.face = Math.atan2(g.x - P.x, g.z - P.z); g.wedge.visible = g.mark.visible = false; Snd.play('grab'); }
  // Both bodies are driven by one clock so arms, neck and fall line up
  function takedown(dt) {
    const k = P.grab, g = k.g; k.t += dt; P.face = g.face; const sx = Math.sin(g.face), cz = Math.cos(g.face), back = 0.36, m = Math.min(1, dt * 14); P.x += (g.x - sx * back - P.x) * m; P.z += (g.z - cz * back - P.z) * m;
    const w = clamp(k.t * 4, 0, 1) * clamp((0.85 - k.t) * 3, 0, 1); g.face += Math.cos(k.t * 9) * dt * 1.1 * w; g.x += Math.cos(g.face) * Math.sin(k.t * 7.5) * dt * 0.5 * w; g.z -= Math.sin(g.face) * Math.sin(k.t * 7.5) * dt * 0.5 * w; if (k.t > 0.25 && !k.s) { k.s = 1; Snd.play('scuff'); }
    if (k.t > 1.05 && !k.done) { k.done = 1; if (!g.boss) sleep(g, 1e9); else bossHit(g); g.held = 0; } if (k.t > (g.boss ? 1.3 : 1.6)) P.grab = null;
  }
  function bossHit(g) {
    const n = ++G.bossHits; if (n < 3) { toast(n === 1 ? 'HE BREAKS FREE' : 'STILL STANDING'); cloud(g.x, g.z); shake = 0.25; const far = [...g.route].sort((a, b) => dist(b, P) - dist(a, P))[0]; g.run = far; g.safe = 3; g.st = 0; g.sus = 0; g.path = null; G.flare = 5; say(n === 1 ? [['TANNER', 'Good. Still not good enough.'], ['BOONE', 'I am not here to beat you, Roy. I am here to stop you.'], ['OKAFOR', 'He is throwing flares. Keep out of the red light.']] : [['TANNER', 'You left me in that river!'], ['BOONE', 'I never stopped looking. One more, Roy. Then we go home.']]); G.taunt = 30; ['dress', 'smoke'].forEach((k, i) => { const q = { x: P.x + (i ? 0.7 : -0.7), z: P.z + 0.5 }; W.resolve(q, 0.3); W.items.push(W.item(k, q.x, q.z)); }); save(); }
    else { sleep(g, 1e9); guards.forEach(o => { o.st = 0; o.sus = 0; o.last = null; }); mode = 'end'; after = [2.2, () => play('end', win)]; lines = []; lineT = 0; }
  }
  function flare() { const a = rnd(6.28), q = { x: P.x + Math.cos(a) * 4, z: P.z + Math.sin(a) * 4 }; W.resolve(q, 0.4); q.x = clamp(q.x, 3, W.X - 3); q.z = clamp(q.z, 3, W.Z - 3); W.flares.push(q); const o = new T.Group(), l = new T.PointLight('#ff4a2c', 15, 12, 1.5), c = new T.Mesh(sph, new T.MeshBasicMaterial({ color: new T.Color(14, 3, 1.5) })); c.scale.setScalar(0.07); l.position.y = 0.6; o.add(l, c); o.position.set(q.x, 7, q.z); W.scene.add(o); Snd.play('flare', 0, pan(q)); fx.push({ o, t: 0, len: 9, up(f) { o.position.y = Math.max(0.12, 7 - f * 60); l.intensity = 15 * Math.min(1, (1 - f) * 6) * (0.8 + rnd(0.35)); }, end() { W.flares = W.flares.filter(e => e !== q); } }); }
  function sleep(g, t) { g.down = true; g.sleepT = t; g.st = 0; g.sus = 0; g.dose = 0; g.path = null; g.found = false; total.downs++; Snd.play('grab'); }

  // ---------- guards ----------
  function investigate(g, x, z) { if (g.st === 3) return; if (g.st === 0) { Snd.play('curious', 0, pan(g)); bark(g, 'curious'); } g.fix = null; g.st = Math.max(g.st, 1); g.last = { x, z }; g.path = null; g.timer = g.st === 2 ? 12 : 3.5; }
  let barkT = 0; function bark(g, kind) { if (clock < barkT || dist(g, P) > 24 || g.boss) return; barkT = clock + 2.2; const l = BARKS[kind]; const word = l[l.length * Math.random() | 0]; $('bark').textContent = word; const spoke = Snd.voice(word, false, pan(g)); $('bark').classList.add('on'); G.barkT = 1.8; if (!spoke) Snd.play('bark', { curious: 0, lost: 0.3, hunt: 1, body: 0.7 }[kind], pan(g)); }
  function hunt(g, call) { g.flank = 0; if (g.st !== 3) bark(g, 'hunt'); if (g.st !== 3 && !G.hunted) { G.hunted = true; total.spotted++; Snd.play('spotted'); shake = 0.12; } g.st = 3; g.lost = 0; g.sus = 1; g.path = null; g.last = { x: P.x, z: P.z }; if (call) for (const o of guards) if (o !== g && !o.down && dist(o, g) < 19 && o.st < 3) { o.st = 2; o.last = { x: P.x, z: P.z }; o.path = null; o.timer = 14; o.sus = 0.6; } }
  // One rule for both what a guard sees and the cone drawn on the ground
  const reach = g => (g.st === 3 ? 20 : 15 * (0.36 + 0.64 * P.vis) * (P.low ? 0.72 : 1)) * (g.boss ? 1.12 : 1);
  function canSee(g) {
    const d = dist(g, P), range = reach(g); if (d > range) return 0;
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
    if (g.laser && (g.down || g.held || g.run)) g.laser.visible = false;
    if (g.down) { if (P.body !== g && (g.sleepT -= dt) <= 0) { g.down = false; investigate(g, g.x, g.z); g.st = 2; g.timer = 10; } g.mark.visible = g.wedge.visible = false; if (P.body === g) g.face += wrap(Math.atan2(g.x - P.x, g.z - P.z) - g.face) * Math.min(1, dt * 8); pose(g.h, dt, { speed: 0, down: 1, rifle: true, lifted: P.body === g }); return place(); }
    if (g.dose && (g.dose -= dt) <= 0) return sleep(g, 40);
    if (g.held) { const k = P.grab; if (!k || k.g !== g) g.held = 0; else { place(); return pose(g.h, dt, { speed: 0, held: 1, crouch: k.t > 0.8, rifle: true, grip: forearm(g), sway: clamp((0.85 - k.t) * 3, 0, 1), look: Math.sin(G.t * 11) * 0.3 * clamp((0.85 - k.t) * 3, 0, 1) }); } }
    const px = g.x, pz = g.z; if (g.flinch > 0) g.flinch -= dt;
    if (g.safe > 0) g.safe -= dt;
    if (g.run) { if (walk(g, g.run, 6, dt)) { g.run = null; g.path = null; g.safe = 1.5; g.st = 2; g.timer = 8; g.last = { x: P.x, z: P.z }; } g.vel.x = (g.x - px) / dt; g.vel.z = (g.z - pz) / dt; place(); g.mark.visible = g.wedge.visible = false; return pose(g.h, dt, { speed: 6, vel: g.vel, rifle: true }); }
    const v = mode === 'play' ? canSee(g) : 0, m = g.boss ? 1.18 : 1; g.speed = 0; g.cool -= dt;
    if (v && g.st < 3) { g.sus += dt * (0.3 + v * 0.95 + (dist(g, P) < 3 ? 1.1 : 0)) * (0.55 + P.vis * 0.5) * (P.low ? 0.7 : 1); if (g.sus > 0.4 && (g.st !== 1 || dist(g.last, P) > 1.5)) { const s = g.sus; investigate(g, P.x, P.z); g.sus = s; } if (g.sus >= 1) hunt(g, true); } else if (g.st < 3) g.sus = Math.max(g.st ? 0.3 : 0, g.sus - dt * 0.2);
    if (g.boss && g.st < 3 && P.vis === 1 && W.floods.some(f => f.on && dist(f, P) < 3) && W.sees(P.x, 0.9, P.z, P.x, 9, P.z)) { g.flood = (g.flood || 0) + dt; if (g.flood > 0.8) { g.flood = 0; hunt(g, true); } } else g.flood = 0;
    if (g.st < 3) for (const b of guards) if (b.down && !b.found && b !== P.body) { const d = dist(b, g); if (d < 9 * (0.35 + W.light(b.x, b.z, 0.3)) && Math.abs(wrap(Math.atan2(b.x - g.x, b.z - g.z) - g.face)) < 0.8 && W.sees(g.x, 1.65, g.z, b.x, 0.4, b.z, smokes)) { b.found = true; g.wake = b; g.st = 2; g.timer = 14; g.last = { x: b.x, z: b.z }; g.path = null; Snd.play('curious', 0, pan(g)); bark(g, 'body'); } }
    if (g.st === 0) { if (g.wait > 0) { g.wait -= dt; g.face += Math.sin(G.t * 1.1 + g.id * 9) * dt * 0.5; } else if (walk(g, g.route[g.wp], 1.45 * m, dt)) { g.path = null; g.wp = (g.wp + 1) % g.route.length; g.wait = 1 + rnd(1.8); } }
    else if (g.st === 1) { if (g.sus > 0.42 && v) { g.speed = 0; g.face += clamp(wrap(Math.atan2(P.x - g.x, P.z - g.z) - g.face), -dt * 4, dt * 4); } else if (walk(g, g.last, 1.9 * m, dt)) { if (g.fix) { W.power(g.fix.g, true); Snd.play('empty'); g.fix = null; } g.face += Math.sin(G.t * 1.6) * dt * 1.5; if ((g.timer -= dt) < 0) { g.st = 0; g.sus = 0; g.path = null; } } }
    else if (g.st === 2) { g.timer -= dt; if (walk(g, g.last, 2.9 * m, dt)) { if (g.wake) { if (g.wake.down && dist(g.wake, g) < 2.2) g.wake.sleepT = 0; g.wake = null; } g.look += dt; g.face += Math.sin(G.t * 2.1) * dt * 2.2; if (g.look > 1.6) { g.look = 0; g.path = null; g.last = { x: clamp(g.last.x + rnd(14) - 7, 3, W.X - 3), z: clamp(g.last.z + rnd(14) - 7, 3, W.Z - 3) }; } } if (g.timer < 0) { g.st = 0; g.sus = 0; g.path = null; } }
    else {
      const d = dist(g, P); if (v) { g.lost = 0; g.seen = Math.min(4, g.seen + dt); g.last = { x: P.x, z: P.z }; g.face += clamp(wrap(Math.atan2(P.x - g.x, P.z - g.z) - g.face), -dt * 6, dt * 6); if (d > 9) { g.path = null; walk(g, g.last, 3.1 * m, dt); } else g.path = null; if (g.cool <= 0 && d < 20) shoot(g, d); }
      else { g.lost += dt; g.seen = Math.max(0, g.seen - dt); if (g.lost > 0.8 && !g.flank) { g.flank = 1; const a = Math.atan2(g.last.x - g.x, g.last.z - g.z) + (g.id > 0.5 ? 1.3 : -1.3); if (g.id < 0.75) { const q = { x: clamp(g.last.x + Math.sin(a) * 4.5, 2.5, W.X - 2.5), z: clamp(g.last.z + Math.cos(a) * 4.5, 2.5, W.Z - 2.5) }; if (!W.solid(q.x, q.z)) g.last = q; } } if (!g.path || !g.rp || (g.rp -= dt) < 0) { g.path = null; g.rp = 0.6; } walk(g, g.last, 3.7 * m, dt); if (g.lost > 5) { bark(g, 'lost'); g.st = 2; g.timer = 15; g.look = 0; g.path = null; } }
    }
    if (g.speed > 0.3 && (g.stepT = (g.stepT || 0) + g.speed * dt) > 1.3) { g.stepT = 0; if (dist(g, P) < 13) Snd.play('gstep', 0, pan(g)); }
    if (g.boss) { // red sight line warns before each shot
      if (!g.laser) { g.laser = new T.Line(new T.BufferGeometry().setFromPoints([V(), V()]), new T.LineBasicMaterial({ color: new T.Color(5, 0.4, 0.3), transparent: true })); g.laser.frustumCulled = false; W.scene.add(g.laser); } g.laser.visible = g.st === 3 && v > 0 && g.cool < 0.45; if (g.laser.visible) { const m = People.muzzle(g.h), a = g.laser.geometry.attributes.position; a.setXYZ(0, m.x, m.y, m.z); a.setXYZ(1, P.x, P.low ? 0.8 : 1.2, P.z); a.needsUpdate = true; g.laser.material.opacity = 1 - g.cool; }
    }
    place(); const sx = g.x - cam.position.x, sz = g.z - cam.position.z, fw = fwd(), ahead = sx * fw.x + sz * fw.z, dc = Math.hypot(sx, sz), seen = ahead > -1.5 && dc < 60; g.h.g.visible = seen;
    if (seen && (dc < 32 || (g.skip = !g.skip))) { const k = Math.min(0.1, dt * (dc < 32 ? 1 : 2)); pose(g.h, k, { speed: Math.hypot(g.x - px, g.z - pz) / dt, vel: { x: (g.x - px) / dt, z: (g.z - pz) / dt }, rifle: true, aim: g.st === 3 && v > 0, pitch: v ? Math.atan2(0.5, dist(g, P)) * (P.low ? 1 : 0.3) : 0, look: g.st === 2 || g.wait > 0 ? Math.sin(G.t * 1.3 + g.id * 9) * 0.5 : 0, held: g.flinch > 0 ? 0.4 : 0 }); }
    const show = g.st > 0 || g.sus > 0.05; g.mark.visible = show; g.mark.position.set(g.x, 2.2, g.z); g.mark.rotation.y += dt * (2 + g.st * 2); g.mark.scale.setScalar(0.6 + g.sus * 0.9); g.mark.material.color.set(COL[g.st || 1]).multiplyScalar(1.6);
    const near = dist(g, P) < 26; cone(g, g.st > 1 ? 1 : 0.68, reach(g), near);
  }
  function shoot(g, d) { g.cool = (g.boss ? 0.95 : 0.62) + rnd(0.45); Snd.play('shot', 0, pan(g)); g.h.kick = 1; W.scene.updateMatrixWorld(); const hit = Math.random() < clamp(0.5 + g.seen * 0.13 - d * 0.02 - P.speed * 0.055 - (P.cover ? 0.15 : 0), 0.12, 0.9), a = People.muzzle(g.h), b = V(P.x + (hit ? 0 : rnd(2) - 1), P.low ? 0.8 : 1.2, P.z + (hit ? 0 : rnd(2) - 1)); line(a, b, '#ffe08a', 0.09); flash(a, 0.4, '#ffb45c', 2.6); if (!hit) { puff(b, 0.3, '#a9a49a', 0.4); return; } P.hp -= 13; red = 0.6; P.hold = 0; shake = 0.2; Snd.play('hurt'); if (P.hp <= 0) { P.hp = 0; mode = 'end'; after = [1.6, () => { document.exitPointerLock && document.exitPointerLock(); screen('dead'); }]; P.dead = true; } }

  // ---------- flow ----------
  function leave() { mode = 'end'; Snd.play('power'); toast('GATE OPEN'); const n = G.n + 1; unlocked = Math.max(unlocked, n); try { localStorage.coldMission = unlocked; } catch (e) {} after = [0.9, () => begin(n)]; }
  function begin(n, cp) {
    if (!cp) { $('cardN').textContent = 'Mission ' + (n + 1); $('cardT').textContent = LEVELS[n].name; $('cardP').textContent = LEVELS[n].place; }
    const kit = P && G && !cp && n === G.n + 1 ? { dart: Math.max(8, P.dart), smoke: Math.max(1, P.smoke), dress: Math.max(1, P.dress) } : null; screen(cp ? null : 'card'); mode = 'load';
    setTimeout(() => { load(n, cp); if (kit) Object.assign(P, kit); G.kit = kit; frameCam(1); View.draw(W.scene, cam); after = [cp ? 0.05 : 2.2, () => { screen(null); mode = 'play'; Input.clear(); $('lock').hidden = Input.device !== 'keys' || !!document.pointerLockElement; if (!cp) { const rest = LEVELS[n].radio.slice(n === 2 ? 3 : 2); play(n, () => { mode = 'play'; Input.clear(); frameCam(1); say(rest); }); } }]; }, 60);
  }
  const retry = () => { const cp = G.cp; if (cp) return begin(G.n, cp); total = { ...G.start }; begin(G.n); };
  function win() { Snd.quiet(); if (document.exitPointerLock) document.exitPointerLock(); const s = total.spotted, r = s === 0 ? 'GHOST' : s < 3 ? 'SHADOW' : s < 7 ? 'OPERATOR' : 'LOUD', m = Math.floor(total.time / 60), q = Math.floor(total.time % 60); $('rank').textContent = r; $('stats').innerHTML = [['Time', m + ':' + String(q).padStart(2, '0')], ['Times spotted', s], ['Takedowns', total.downs], ['Tanner files', (total.files || 0) + ' / 6']].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); screen('win'); }
  function screen(id) { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id; document.body.classList.toggle('ingame', !id); if (id && id !== 'card') mode = id; if (Input.device === 'pad' && id) { const b = document.querySelector('#' + id + ' button'); if (b) b.focus(); } }
  function menu() { Snd.quiet(); total = { time: 0, spotted: 0, downs: 0 }; load(0); P.x = 20.5; P.z = 40; P.face = 0.35; guards[0].x = 25.5; guards[0].z = 31.5; $('radio').hidden = true; $('continue').hidden = !unlocked; $('continue').textContent = 'Continue: ' + LEVELS[unlocked].name; screen('menu'); }
  let paused = 0, red = 0; const pause = () => { if (mode !== 'play') return; paused = performance.now(); screen('pause'); if (document.pointerLockElement) document.exitPointerLock(); };
  const start = n => { Snd.init(); Input.lock(); total = { time: 0, spotted: 0, downs: 0 }; G = null; begin(n); };
  $('start').onclick = () => start(0); $('continue').onclick = () => start(unlocked);
  $('resume').onclick = () => { Input.clear(); screen(null); mode = 'play'; Input.lock(); }; $('restart').onclick = $('again').onclick = () => { Input.lock(); retry(); };
  $('quit').onclick = $('home').onclick = menu; let back = 'menu'; for (const b of document.querySelectorAll('.controls')) b.onclick = () => { back = mode; screen('controls'); }; $('back').onclick = () => screen(back);
  for (const b of document.querySelectorAll('.mute')) b.onclick = () => { const m = Snd.mute(); for (const q of document.querySelectorAll('.mute')) q.textContent = 'Sound: ' + (m ? 'off' : 'on'); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('keydown', e => { if (e.code !== 'Escape' || e.repeat) return; if (mode === 'controls') screen(back); else if (mode === 'pause' && performance.now() - paused > 350) $('resume').click(); });

  // ---------- view ----------
  function frameCam(dt) {
    const f = fwd(), right = V(Math.cos(P.yaw), 0, -Math.sin(P.yaw)), aim = P.aiming && mode === 'play' && !P.body, gt = P.grab, y = (P.low ? 1.22 : 1.64) + (aim ? 0.1 : 0) + (P.cover ? 0.22 : 0); P.cy = P.cy ? P.cy + (y - P.cy) * Math.min(1, dt * 9) : y;
    if (P.cover && !aim) { const t = Input.x; if (Math.abs(t) > 0.3) P.side = Math.sign(t); } else P.side = 1; P.sh = P.sh === undefined ? 0.6 : P.sh + ((aim ? 0.68 : P.cover ? 0.7 : 0.58) * (cam.aspect < 1 ? 0.6 : 1) * P.side - P.sh) * Math.min(1, dt * 7);
    const want = gt ? 1.95 : aim ? 1.12 : P.cover ? 2.7 : 2.75, sg = Math.sign(P.sh) || 1, o = V(P.x, P.cy, P.z); let s = 0; while (s < Math.abs(P.sh) && W.high(o.x + right.x * sg * (s + 0.24), o.z + right.z * sg * (s + 0.24)) < o.y + 0.05) s += 0.05; o.addScaledVector(right, s * sg);
    // Pull in when a wall is behind, and rise over the shoulder so Boone stays in frame
    const span = up => { let l = 0.15; const ok = q => { const h = o.y + up * Math.min(1, q / 0.8) - f.y * q; for (const k of [-0.15, 0.15]) if (W.high(o.x - f.x * q + right.x * k, o.z - f.z * q + right.z * k) > h - 0.1) return false; if (gt || P.body) for (const p of W.posts) if (p.r < 0.3 && Math.hypot(o.x - f.x * q - p.x, o.z - f.z * q - p.z) < 0.3) return false; return h > 0.2; }; while (l < want && ok(l + 0.14)) l += 0.07; return l; };
    let l = span(0), up = 0; if (l < want * 0.75) { const l2 = span(0.9); if (l2 > l + 0.4) { l = l2; up = 0.9; } else up = clamp(1.3 - l, 0, 0.55); } P.lift += (up - P.lift) * Math.min(1, dt * 8);
    P.dist = l < P.dist ? l : P.dist + (l - P.dist) * Math.min(1, dt * 6); cam.position.copy(o).addScaledVector(f, -P.dist); cam.position.y += P.lift; if (shake > 0) { cam.position.x += rnd(shake) - shake / 2; cam.position.y += rnd(shake) - shake / 2; shake -= dt * 0.4; }
    const look = cam.position.clone().add(f); look.y -= P.lift * (aim ? 0 : 0.34); cam.lookAt(look); const fv = gt ? 50 : aim ? 47 : Input.sprint && P.speed > 4.4 ? 68 : 61, fa = cam.aspect < 1 ? 9 : 0; if (Math.abs(cam.fov - fv - fa) > 0.1) { cam.fov += (fv + fa - cam.fov) * Math.min(1, dt * 9); cam.updateProjectionMatrix(); }
    W.rim.position.set(P.x - f.x * 0.9 - right.x * 0.9, P.cy + 0.9, P.z - f.z * 0.9 - right.z * 0.9);
    const ghost = clamp((cam.position.distanceTo(V(P.x, P.cy - 0.1, P.z)) - 0.45) / 0.5, 0.25, 1); for (const m of P.h.meshes) { const q = m.material, t = ghost < 0.98; if (q.userData.t !== t) { q.userData.t = t; q.transparent = t || !!q.alphaTest; q.needsUpdate = true; } q.opacity = ghost; }
  }
  const cache = {}; function show(id, v) { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; $(id).classList.toggle('empty', v === ''); } } function bar(id, v) { const s = Math.round(v * 100); if (cache[id] !== s) { cache[id] = s; $(id).style.width = s + '%'; } }
  function hud() {
    bar('hp', P.hp / 100); bar('lit', P.vis); bar('loud', clamp(P.noise, 0, 1)); show('status', NAMES[G.level]); if (cache.lv !== G.level) { cache.lv = G.level; $('status').dataset.l = G.level; }
    const n = [P.dart, '', P.smoke, P.dress]; show('gearname', GEAR[P.gear]); for (let i = 0; i < 4; i++) { show('n' + i, String(n[i])); } if (cache.gear !== P.gear) { cache.gear = P.gear; document.querySelectorAll('.slot').forEach((s, i) => s.classList.toggle('on', i === P.gear)); }
    const b = guards.find(g => g.boss); show('goal', G.def.boss ? (G.cuts.length < 3 ? `${G.def.goal} (${G.cuts.length}/3)` : `${G.def.goal2} (${G.bossHits}/3)`) : ready() ? G.def.goal2 : G.n === 1 ? `${G.def.goal} (${G.panels.length}/3)` : G.key ? G.def.goalB : G.def.goal); show('mask', G.def.kind === 'hall' ? (roar() > 0.4 ? 'TURBINES ROARING - MOVE' : 'TURBINES RESTING') : ''); $('cross').classList.toggle('on', !!P.aiming); const ws = guards.filter(g => !g.down && !g.held && (g.sus > 0.08 || g.st > 0) && dist(g, P) < 28).sort((x, y) => y.sus - x.sus).slice(0, 4); document.querySelectorAll('#warn i').forEach((e, i) => { const g = ws[i]; e.style.display = g ? '' : 'none'; if (g) { e.style.transform = `rotate(${wrap(Math.atan2(g.x - P.x, -(g.z - P.z)) + P.yaw)}rad)`; e.style.setProperty('--f', Math.round((g.st === 3 ? 1 : g.sus) * 100) + '%'); e.style.color = COL[g.st || 1]; } }); 
    // Objective marker
    let t = null; if (G.def.boss) t = G.cuts.length < 3 ? W.breakers.filter(x => !x.done).sort((x, y) => dist(x, P) - dist(y, P))[0] : b; else if (ready()) t = W.gatePos; else if (G.n === 0 && !G.key) t = W.at(...G.def.key); else t = W.panels.filter(x => !x.done).sort((x, y) => dist(x, P) - dist(y, P))[0];
    if (t) { const q = V(t.x, 2.3, t.z).project(cam); let x = q.x, y = q.y; if (q.z > 1) { x = -x; y = -0.8; if (Math.abs(x) < 0.5) x = x < 0 ? -0.88 : 0.88; } x = clamp(x, -0.88, 0.88); y = clamp(y, -0.5, 0.66); $('marker').style.transform = `translate(${(x + 1) / 2 * innerWidth}px,${(1 - y) / 2 * innerHeight}px)`; show('far', Math.round(dist(t, P)) + ' m'); }
  }
  function tick(dt) {
    clock += dt; if (after) { after[0] -= dt; if (after[0] <= 0) { const f = after[1]; after = null; f(); } }
    if (!W || mode === 'load') return; if (mode === 'scene') return runScene(dt);
    if (mode === 'play' || mode === 'end') {
      G.t += dt; if (mode === 'play') { total.time += dt; player(dt); } else { if (P.grab) takedown(dt); P.h.g.position.set(P.x, 0, P.z); pose(P.h, dt, { speed: 0, down: P.dead, grab: P.grab ? 1 : 0 }); }
      for (const g of guards) enemy(g, dt); for (const c of W.cams) camera(c, dt); const L = Math.max(0, ...guards.map(g => g.down ? 0 : g.st)); G.level = L; if (L < 2) G.hunted = false;
      if (G.def.boss && G.bossHits && mode === 'play' && (G.flare -= dt) < 0) { G.flare = G.bossHits > 1 ? 7 : 11; const b = guards.find(g => g.boss); if (!b.down && !b.run) flare(); }
      if (G.def.boss && G.cuts.length < 3 && mode === 'play' && (G.taunt -= dt) < 0) { G.taunt = 32; if (!lines.length) say([['TANNER', ['They wrote us off, Isaiah. Both of us.', 'You taught me to swim at night. Remember?', 'The water was always going to win.'][G.t / 32 % 3 | 0]]]); }
      const live = fx; fx = []; const keep = live.filter(e => { e.t += dt; e.up(Math.min(1, e.t / e.len)); if (e.t < e.len) return true; W.scene.remove(e.o); if (e.end) e.end(); return false; }); fx = keep.concat(fx);
      radio(dt); W.update(dt, G.t, roar(), P); red = Math.max(0, red - dt * 1.6); View.setHurt(Math.max(red, P.hp < 35 ? (35 - P.hp) / 60 + Math.sin(G.t * 5) * 0.06 : 0)); if (G.barkT > 0 && (G.barkT -= dt) <= 0) $('bark').classList.remove('on'); if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
      frameCam(dt); hud(); Snd.tick(L, G.def.kind === 'hall' ? 0.03 + roar() * 0.3 : 0.02, G.def.kind); if (mode === 'play' && Input.hit('pause')) pause(); if (Input.hit('mute')) document.querySelector('.mute').click();
    }
  }
  let prev = performance.now(); function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - prev) / 1000); prev = now; if (window.COLD.hold) return; Input.poll(dt); tick(dt); if (W && mode !== 'load' && mode !== 'menu' && !(mode === 'controls' && back === 'menu')) { View.draw(W.scene, cam); View.pace(dt * 1000); } }
  // Hook used by the automated tests
  window.COLD = { hold: false, step(dt, n = 1) { for (let i = 0; i < n; i++) { Input.poll(dt); tick(dt); } }, draw() { W.scene.updateMatrixWorld(); View.draw(W.scene, cam); }, cam: () => cam.position, camera: cam, flare, get s() { return { mode, G, W, P, guards, total, smokes }; }, begin, start, hunt, play, skip() { if (mode === 'scene') endScene(); }, wake() { lines = []; lineT = 0; } };
  menu(); $('loading').remove(); requestAnimationFrame(frame);
})();
