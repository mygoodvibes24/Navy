// Shoots the main menu pictures inside the game. node tools/menu_art.js [wide|tall]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => {
  const url = await require('../tests/serve')(), tall = process.argv[2] === 'tall', b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: tall ? { width: 540, height: 960 } : { width: 960, height: 540 }, deviceScaleFactor: 2 }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.route('**/js/view.js', q => q.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.resolve(__dirname, '../js/view.js'), 'utf8').replace('phone ? 1.5 : 1.75', '2') }));
  await p.goto(url); await p.waitForFunction(() => window.COLD && !document.getElementById('loading'), null, { timeout: 90000 });
  await p.evaluate(async tall => {
    COLD.hold = true; COLD.start(0); for (let i = 0; i < 900 && COLD.s.mode !== 'play'; i++) { COLD.step(1 / 30); COLD.skip(); if (i % 30 === 0) await new Promise(r => setTimeout(r)); }
    const { P, W, guards } = COLD.s, c = COLD.camera; P.x = 33; P.z = 33.2; P.face = tall ? 0.75 : 0.85; COLD.step(1 / 30, 2); P.x = 33; P.z = 33.2; P.h.g.position.set(33, 0, 33.2); P.h.g.rotation.y = P.face; for (let i = 0; i < 60; i++) People.pose(P.h, 1 / 30, { speed: 0, aim: 1, pitch: -0.05 });
    guards.forEach((g, i) => { g.wedge.visible = g.mark.visible = false; g.h.g.visible = i < 2; if (i < 2) { g.h.g.position.set(i ? 27.5 : 23.5, 0, i ? 25.5 : 27); g.h.g.rotation.y = i ? 2.6 : 1.2; } }); W.cams.forEach(q => { q.wedge.visible = false; }); for (const m of P.h.meshes) m.material.opacity = 1;
    if (tall) { c.position.set(33.55, 1.12, 35.9); c.fov = 58; } else { c.position.set(32.35, 1.15, 36.5); c.fov = 42; } c.updateProjectionMatrix(); c.lookAt(tall ? 33.25 : 32.2, tall ? 1.72 : 1.72, 32); W.rim.position.set(35.1, 2.3, 34.9); W.rim.intensity = 12; W.rim.distance = 7; W.light0.position.set(31.6, 2.2, 31.6); W.light0.color.set('#8fb4ff'); W.light0.intensity = 14; document.body.classList.remove('ingame'); document.querySelectorAll('.screen').forEach(e => e.style.display = 'none'); COLD.draw();
  }, tall);
  await p.screenshot({ type: 'jpeg', quality: 86, path: path.resolve(__dirname, '../assets/menu' + (tall ? '-tall' : '') + '.jpg') }); await b.close(); process.exit(0);
})();
