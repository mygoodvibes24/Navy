// Films the game with its touch controls on a sideways phone screen. node phone.js <out> [frame step]
const { chromium } = require('playwright'), path = require('path'), [, , out, st = '1'] = process.argv, N = 99;
(async () => {
  const url = await require('../tests/serve')(), b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 780, height: 360 }, deviceScaleFactor: 1.3 }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.addInitScript(() => { let s = 7; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; }); await p.goto(url); await p.waitForFunction(() => window.COLD && !document.getElementById('loading'), null, { timeout: 90000 });
  await p.evaluate(async () => {
    COLD.hold = true; COLD.start(0); for (let i = 0; i < 900 && COLD.s.mode !== 'play'; i++) { COLD.step(1 / 30); COLD.skip(); if (i % 30 === 0) await new Promise(r => setTimeout(r)); }
    COLD.wake(); Input.setTouch(true); Input.device = 'touch'; document.body.dataset.device = 'touch'; document.getElementById('lock').hidden = true; document.getElementById('toast').style.display = 'none'; const { P, guards } = COLD.s; guards.forEach((g, i) => { if (i) { g.x = 3; g.z = 3 + i; g.wait = 99; } });
    Object.assign(guards[0], { x: 33, z: 35.5, face: Math.PI, wait: 0, path: null, st: 0, sus: 0, route: [{ x: 33, z: 29 }], wp: 0 }); Object.assign(P, { x: 32.6, z: 40.5, yaw: -0.08, face: Math.PI, pitch: 0.1, sneak: true, cy: 0 });
    window.GO = t => { const y = t < 2.6 ? -1 : 0, x = Math.sin(t * 2.2) * 0.25; Input.poll = () => Object.assign(Input, { x, y, sprint: false, aim: t > 2.5, drag: false, act: false }); if (t > 2.95 && !window.shot) { window.shot = 1; Input.press('use'); } guards[0].sus = 0; if (guards[0].st < 3 && !guards[0].down) guards[0].st = 0; P.yaw = Math.atan2(-(guards[0].x - P.x - 0.5), -(guards[0].z - P.z)); COLD.step(1 / 30); document.getElementById('stick').classList.toggle('on', y !== 0); document.getElementById('knob').style.transform = `translate(${x * 40}px,${y * 36}px)`; for (const b of document.querySelectorAll('[data-k]')) b.classList.toggle('on', b.dataset.k === 'aim' && t > 2.5 || b.dataset.k === 'use' && t > 2.95 || b.dataset.k === 'sneak'); };
    for (let i = 0; i < 30; i++) { GO(0); }
  });
  for (let i = 0; i < N; i++) { const s = i % +st === 0; await p.evaluate(([t, s]) => { GO(t); if (s) COLD.draw(); }, [i / 30, s]); if (s) await p.screenshot({ type: 'jpeg', quality: 92, path: path.join(out, 'p' + String(i).padStart(3, '0') + '.jpg') }); }
  await b.close(); process.exit(0);
})();
