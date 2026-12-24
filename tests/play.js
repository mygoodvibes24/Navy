// Run: node tests/play.js [screenshot folder] [yard|dart|hall|crest|pad|phone]   (needs Playwright). Plays all three missions through the real input layer.
const { chromium } = require('playwright'), path = require('path'), out = process.argv[2], part = process.argv[3] || 'all', run = n => part === 'all' || part === n;
(async () => {
  const url = await require('./serve')(), ready = q => q.waitForFunction(() => window.COLD && COLD.s && COLD.s.W && !document.getElementById('loading'), null, { timeout: 90000 });
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errs = [];
  p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => m.type() === 'error' && !/ERR_|Failed to load/.test(m.text()) && errs.push(m.text()));
  const shot = async n => { if (out) { await p.evaluate(() => COLD.draw()); await p.screenshot({ path: path.join(out, n + '.png') }); } };
  let bad = 0; const ok = (n, v) => { console.log(v ? 'ok  ' : 'FAIL', n); if (!v) bad++; };
  await p.goto(url); await ready(p); await p.evaluate(() => { COLD.hold = true; }); await shot('menu');
  // Advance the game clock directly; drawing every frame is what makes software graphics slow. The phone part keeps the live loop.
  const till = n => p.evaluate(async n => { for (let i = 0; i < 900; i++) { COLD.step(1 / 30); COLD.skip(); if (COLD.s.mode === 'play' && COLD.s.G.n === n) return true; if (i % 30 === 0) await new Promise(r => setTimeout(r)); } return false; }, n);
  ok('nobody can be left inside a block', await p.evaluate(() => LEVELS.every(L => { const w = new World(L); for (let i = 0; i < 4000; i++) { const q = { x: Math.random() * w.X, z: Math.random() * w.Z }; w.resolve(q, 0.36); if (w.solid(q.x, q.z)) return false; } return true; })));
  ok('every map row is even, every target reachable', await p.evaluate(() => LEVELS.every(L => { const w = new World(L), s = w.at(...L.start), pts = [...L.guards.flat(), ...L.breakers, ...(L.panels || []), ...L.items.map(i => i.slice(1)), ...L.checkpoints, ...(L.bossRoute || []), ...(L.key ? [L.key] : [])]; const no = pts.filter(q => w.B[q[1] * w.W + q[0]] || !w.path(s, w.at(...q))); if (no.length) console.log(L.name, JSON.stringify(no)); return L.map.every(r => r.length === w.W) && !no.length; })));
  const go = async n => { await p.evaluate(n => COLD.start(n), n); if (!await till(n)) throw Error('mission ' + (n + 1) + ' never started'); };
  const step = (s) => p.evaluate(s => COLD.step(1 / 30, s * 30), s), tp = (x, z) => p.evaluate(([x, z]) => { const P = COLD.s.P; P.x = x; P.z = z; P.cover = null; }, [x, z]);
  const quiet = () => p.evaluate(() => COLD.s.guards.forEach(g => { if (!g.boss) { g.down = true; g.sleepT = 1e9; } }));
  if (run('yard')) {
  await go(0); await step(0.5); await shot('m1');
  const z0 = await p.evaluate(() => COLD.s.P.z); await p.keyboard.down('w'); await step(1); await p.keyboard.up('w'); ok('W walks forward', await p.evaluate(z => COLD.s.P.z < z - 1.5, z0));
  await p.keyboard.press('c'); await step(0.3); ok('C sneaks', await p.evaluate(() => COLD.s.P.sneak));
  await p.evaluate(() => { const { P, guards: [g] } = COLD.s; g.x = 33; g.z = 39; g.face = 0; g.wait = 9; P.x = 33; P.z = 37.8; P.yaw = Math.PI; }); await step(0.1); await shot('takedown'); await p.keyboard.press('e'); await step(0.7); await shot('takedown2'); await step(1.1); ok('E subdues from behind', await p.evaluate(() => COLD.s.guards[0].down));
  await p.keyboard.down('f'); await p.keyboard.down('s'); await step(1); await p.keyboard.up('f'); await p.keyboard.up('s'); ok('F drags', await p.evaluate(() => Math.hypot(COLD.s.guards[0].x - 33, COLD.s.guards[0].z - 39) > 0.4));
  await p.evaluate(() => { const { P, guards } = COLD.s, g = guards[1]; P.sneak = false; P.x = 45; P.z = 47; P.yaw = 0; P.pitch = 0; g.x = 45; g.z = 41; g.face = 0; g.wait = 20; g.path = null; g.st = 0; }); await step(2.5); await shot('hunted'); ok('guard spots and hunts', await p.evaluate(() => COLD.s.total.spotted === 1 && COLD.s.G.level === 3)); await step(12); ok('gunfire can down Boone', await p.evaluate(() => COLD.s.P.hp < 60));
  }
  if (run('dart')) {
  await go(0);
  await p.evaluate(() => { const { P, guards } = COLD.s; guards.slice(1).forEach(g => { g.down = true; g.sleepT = 1e9; }); const g = guards[0]; g.x = 27; g.z = 41; g.face = Math.PI; g.wait = 99; P.x = 26.4; P.z = 46.5; P.yaw = 0; P.pitch = 0.0; }); await p.mouse.move(640, 360); await p.mouse.down({ button: 'right' }); await step(0.6);
  await p.evaluate(() => { const { P, guards: [g] } = COLD.s; for (let k = 0; k < 6; k++) { COLD.step(1 / 60); Input.lookX = Input.lookY = 0; } P.yaw = Math.atan2(-(g.x - P.x - 0.55), -(g.z - P.z)); P.pitch = 0; }); await step(0.1); await shot('aim');
  await p.evaluate(() => { const { P, guards: [g] } = COLD.s; for (let k = 0; k < 20; k++) { const c = COLD.cam(); P.yaw = Math.atan2(-(g.x - c.x), -(g.z - c.z)); P.pitch = Math.atan2(c.y - 1.68, Math.hypot(g.x - c.x, g.z - c.z)); COLD.step(1 / 60); } Input.press('use'); }); await step(0.3); await p.mouse.up({ button: 'right' }); ok('head dart sleeps guard', await p.evaluate(() => COLD.s.guards[0].down && COLD.s.P.dart === 7));
  await tp(5, 41.2); await p.keyboard.press('Space'); await step(0.2); await shot('cover');
  await tp(29, 15); await step(0.2); ok('key picked up', await p.evaluate(() => COLD.s.G.key)); await p.evaluate(() => { const { W, P } = COLD.s; P.x = W.panels[0].x; P.z = W.panels[0].z; }); await p.keyboard.down('e'); await step(2.4); await p.keyboard.up('e'); ok('siren jammed', await p.evaluate(() => COLD.s.G.panels.length === 1)); await tp(26, 3); await step(0.2); await shot('gate'); await p.keyboard.press('e'); await step(0.1); ok('gate leads to mission 2', await till(1));
  }
  if (run('yard')) {
  // The gun must be on screen and fire from its muzzle even without aiming first
  await go(0); await quiet(); await step(0.3); await p.evaluate(() => { COLD.s.P.dart0 = COLD.s.P.dart; Input.press('use'); }); await step(0.27); await shot('hipfire'); ok('firing without aiming raises the gun', await p.evaluate(() => COLD.s.P.h.gun.visible && COLD.s.P.h.aim > 0.5 && COLD.s.P.dart === COLD.s.P.dart0 - 1));
  }
  if (run('pad')) {
  await go(0); await quiet(); await p.evaluate(() => { const { W, P, G } = COLD.s, i = W.items.find(i => i.kind === 'file'); G.cps.clear(); P.x = i.x; P.z = i.z; COLD.step(1 / 30, 3); }); const one = await p.evaluate(() => COLD.s.total.files); await tp(29, 15); await step(0.2); await p.evaluate(() => COLD.begin(0, COLD.s.G.cp)); await till(0); ok('files are kept once across a checkpoint', one === 1 && await p.evaluate(() => COLD.s.total.files === 1 && COLD.s.W.items.filter(i => i.kind === 'file').length === 1));
  }
  if (run('hall')) {
  await go(0); await quiet(); await p.evaluate(() => { const { P, W } = COLD.s; P.x = 24; P.z = 39; P.yaw = 0; P.pitch = 0.3; P.gear = 2; COLD.step(1 / 30); Input.press('use'); COLD.step(1 / 30, 60); }); ok('thrown smoke makes a cloud', await p.evaluate(() => COLD.s.smokes.length === 1)); await shot('smoke'); await step(9); ok('smoke clears', await p.evaluate(() => !COLD.s.smokes.length));
  await p.evaluate(() => { const { P, W } = COLD.s, c = W.cams[0]; P.pitch = 0; P.x = c.x + Math.sin(c.base) * 5; P.z = c.z + Math.cos(c.base) * 5; for (let i = 0; i < 300 && !(c.sus > 0.5); i++) COLD.step(1 / 30); }); ok('security camera notices Boone', await p.evaluate(() => COLD.s.W.cams[0].sus > 0.5)); await shot('camera');
  await p.evaluate(() => { const { P, W } = COLD.s; W.power(0, false); }); ok('breaker blinds the camera', await p.evaluate(() => !COLD.s.W.cams[0].on));
  await go(1); await step(0.5); await shot('m2'); await quiet();
  for (let i = 0; i < 3; i++) { await p.evaluate(i => { const { W, P } = COLD.s; P.x = W.panels[i].x; P.z = W.panels[i].z; }, i); await p.keyboard.down('e'); await step(2.4); await p.keyboard.up('e'); await step(0.1); } ok('three panels broken', await p.evaluate(() => COLD.s.G.panels.length === 3));
  }
  if (run('crest')) {
  await go(2); await step(1); await shot('m3'); await quiet(); await p.evaluate(() => { COLD.s.guards.find(g => g.boss).x = 3; });
  for (let i = 0; i < 3; i++) { await p.evaluate(i => { const { W, P } = COLD.s; P.hp = 100; P.x = W.breakers[i].x; P.z = W.breakers[i].z; }, i); await p.keyboard.down('e'); await step(1.4); await p.keyboard.up('e'); await step(0.1); } ok('floodlights cut', await p.evaluate(() => COLD.s.G.cuts.length === 3));
  for (let i = 0; i < 3; i++) { await p.evaluate(() => { const { P, guards } = COLD.s, g = guards.find(g => g.boss); g.run = null; g.safe = 0; P.hp = 100; g.x = 35; g.z = 9; g.st = 0; g.sus = 0; g.wait = 5; g.path = null; g.face = 0; P.x = 35; P.z = 7.8; P.yaw = Math.PI; P.sneak = true; }); await step(0.1); if (!i) await shot('boss'); await p.keyboard.press('e'); await step(1.6); if (!i) { const mash = await p.evaluate(() => { for (let k = 0; k < 60; k++) { const { P, guards } = COLD.s, g = guards.find(g => g.boss); P.x = g.x - Math.sin(g.face); P.z = g.z - Math.cos(g.face); Input.press('act'); COLD.step(1 / 30); } return COLD.s.G.bossHits; }); ok('mashing act cannot skip the boss', mash === 1); } if (i < 2) ok('Tanner breaks free ' + (i + 1), await p.evaluate(i => COLD.s.G.bossHits === i + 1 && !COLD.s.guards.find(g => g.boss).down, i)); } await step(3); ok('ending scene plays', await p.evaluate(() => COLD.s.mode === 'scene')); await shot('ending'); await step(40); ok('Tanner subdued, win screen', await p.evaluate(() => COLD.s.mode === 'win')); await shot('win');
  }
  if (run('phone')) {
  await p.evaluate(() => COLD.start(0)); const m = await p.evaluate(async () => { let seen = 0; for (let i = 0; i < 1800; i++) { COLD.step(1 / 30); if (COLD.s.mode === 'scene') seen++; if (COLD.s.mode === 'play') break; if (i % 30 === 0) await new Promise(r => setTimeout(r)); } return [seen, COLD.s.mode]; }); ok('intro scene plays through to the mission', m[0] > 200 && m[1] === 'play');
  }
  if (run('pad')) {
  // Controller: fake a standard pad
  await go(0); await p.evaluate(() => { window.fake = { connected: true, axes: [0, -1, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [fake]; }); const q = await p.evaluate(() => COLD.s.P.z); await step(1); ok('left stick walks', await p.evaluate(q => COLD.s.P.z < q - 1.5 && Input.device === 'pad', q)); await p.evaluate(() => { fake.axes[1] = 0; fake.buttons[1].pressed = true; }); await step(0.1); ok('B sneaks', await p.evaluate(() => COLD.s.P.sneak)); await p.keyboard.press('2'); await step(0.1); ok('keyboard still works with pad connected', await p.evaluate(() => COLD.s.P.gear === 1));
  await p.evaluate(() => { fake.buttons[1].pressed = false; fake.buttons[9].pressed = true; }); await step(0.1); ok('Menu button pauses', await p.evaluate(() => COLD.s.mode === 'pause')); await p.evaluate(() => { fake.buttons[9].pressed = false; }); await step(0.1); await p.evaluate(() => { fake.buttons[0].pressed = true; }); await step(0.1); ok('A resumes', await p.evaluate(() => COLD.s.mode === 'play'));
  }
  if (run('phone')) {
  const m = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }); m.on('pageerror', e => errs.push(e.stack)); await m.goto(url); await ready(m); if (out) await m.screenshot({ path: path.join(out, 'phone-menu.png') }); ok('phone controls default on', await m.evaluate(() => Input.touchOn)); await m.tap('#menu .touchtoggle'); ok('toggle turns them off', await m.evaluate(() => !Input.touchOn)); await m.tap('#menu .touchtoggle'); await m.tap('#start'); await m.waitForFunction(() => COLD.s.mode === 'scene', null, { timeout: 60000 }); await m.waitForTimeout(900); await m.touchscreen.tap(400, 180); await m.waitForFunction(() => COLD.s.mode === 'play', null, { timeout: 60000 }); await m.evaluate(() => { COLD.hold = true; }); await m.tap('[data-k=sneak]'); await m.evaluate(() => { COLD.step(1 / 30, 9); COLD.draw(); }); ok('touch SNEAK works', await m.evaluate(() => COLD.s.P.sneak)); await m.tap('[data-k=g2]'); await m.evaluate(() => COLD.step(1 / 30, 2)); ok('touch gear slot works', await m.evaluate(() => COLD.s.P.gear === 2)); if (out) { await m.screenshot({ path: path.join(out, 'phone.png') }); await m.setViewportSize({ width: 390, height: 844 }); await m.evaluate(() => COLD.draw()); await m.screenshot({ path: path.join(out, 'portrait.png') }); }
  }
  ok('no page errors', !errs.length); if (errs.length) console.log(errs.slice(0, 4).join('\n')); await b.close(); process.exit(bad ? 1 : 0);
})();
