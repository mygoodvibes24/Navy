// Draws the captions and end card as see-through pictures, one per frame. node titles.js <out> <phone frames> [first] [last] [step]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), { overlay } = require('./film.js'), EDIT = require('./edit.js'), [, , out, phone, a = '0', z = '915', st = '1'] = process.argv;
(async () => {
  const url = await require('../tests/serve')(), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 }); await p.route('**/*.js', q => q.abort()); await p.goto(url);
  await p.evaluate(() => { document.body.innerHTML = ''; }); await p.evaluate(overlay); await p.addStyleTag({ content: 'html,body{background:transparent!important}' });
  await p.evaluate(async () => { await Promise.all([document.fonts.load('800 50px "Big Shoulders Stencil Display"'), document.fonts.load('700 30px Barlow')]); await document.fonts.ready; });
  for (let i = +a; i < +z; i += +st) { const T = i / 30, [n, ...s] = EDIT.find(s => i >= Math.round(s[1] * 30) && i < Math.round(s[2] * 30)); if (n === 'phone') await p.evaluate(async d => { const e = document.getElementById('scr'); e.src = d; await e.decode(); }, 'data:image/jpeg;base64,' + fs.readFileSync(path.join(phone, 'p' + String(i - Math.round(s[0] * 30)).padStart(3, '0') + '.jpg')).toString('base64')); await p.evaluate(v => OV(...v), [n, T - s[0], s[1] - s[0], T]); await p.screenshot({ omitBackground: true, path: path.join(out, 'o' + String(i).padStart(4, '0') + '.png') }); }
  await b.close(); process.exit(0);
})();
