// Draws the captions and end card as see-through pictures, one per frame. node titles.js <out> [first] [last] [step]
const { chromium } = require('playwright'), path = require('path'), { SHOTS, overlay } = require('./film.js'), [, , out, a = '0', z = '945', st = '1'] = process.argv;
(async () => {
  const url = await require('../tests/serve')(), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 }); await p.route('**/*.js', q => q.abort()); await p.goto(url);
  await p.evaluate(() => { document.body.innerHTML = ''; }); await p.evaluate(overlay); await p.addStyleTag({ content: 'html,body{background:transparent!important}' });
  await p.evaluate(async () => { await Promise.all([document.fonts.load('800 50px "Big Shoulders Stencil Display"'), document.fonts.load('700 30px Barlow')]); await document.fonts.ready; });
  for (let i = +a; i < +z; i += +st) { const T = i / 30, [n, s] = Object.entries(SHOTS).find(([, s]) => i >= Math.round(s[0] * 30) && i < Math.round(s[1] * 30)); await p.evaluate(v => OV(...v), [n, T - s[0], s[1] - s[0], T]); await p.screenshot({ omitBackground: true, path: path.join(out, 'o' + String(i).padStart(4, '0') + '.png') }); }
  await b.close(); process.exit(0);
})();
