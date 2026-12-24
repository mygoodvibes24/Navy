// Renders the trailer's music and effects with the game's own sound code. node sound.js <folder with shot logs> <out.wav>
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), [, , dir, out] = process.argv, LEN = 31.5;
(async () => {
  const url = await require('../tests/serve')(), b = await chromium.launch(), p = await b.newPage(), log = fs.readdirSync(dir).filter(f => f.endsWith('.json')).flatMap(f => JSON.parse(fs.readFileSync(path.join(dir, f)))).sort((a, b) => a[0] - b[0]);
  p.on('pageerror', e => console.log('ERR', e.message)); await p.goto(url + 'style.css'); await p.addScriptTag({ url: url + 'js/audio.js' });
  const data = await p.evaluate(async ({ log, LEN }) => {
    let ac; window.AudioContext = function () { ac = new OfflineAudioContext(2, 48000 * LEN, 48000); return ac; }; Snd.init();
    const level = t => t < 7 ? 0 : t < 10.2 ? 1 : t < 13.6 ? 3 : t < 16.8 ? 1 : t < 18.3 ? 2 : t < 21.5 ? 1 : 3; let i = 0, last = 0; const at = t => { const L = level(t); for (let k = 0; k < (L !== last ? 60 : 1); k++) Snd.tick(L, 0.02, t > 13.6 && t < 16.8 || t > 18.3 && t < 21.5 ? 'crest' : 'yard'); last = L; while (i < log.length && log[i][0] <= t) { const [, n, v, pn, vol] = log[i++]; if (n !== 'radio') Snd.play(n, v, { p: pn, v: vol }); } };
    at(0); for (let t = 1 / 30; t < LEN - 0.05; t += 1 / 30) { const q = t; ac.suspend(q).then(() => { at(q); ac.resume(); }); } const buf = await ac.startRendering(), l = buf.getChannelData(0), r = buf.getChannelData(1), o = new Int16Array(l.length * 2); let peak = 0; for (let j = 0; j < l.length; j++) peak = Math.max(peak, Math.abs(l[j]), Math.abs(r[j])); for (let j = 0; j < l.length; j++) { o[j * 2] = l[j] / peak * 30000; o[j * 2 + 1] = r[j] / peak * 30000; }
    const u = new Uint8Array(o.buffer); let s = ''; for (let j = 0; j < u.length; j += 32768) s += String.fromCharCode(...u.subarray(j, j + 32768)); return { peak, d: btoa(s), used: i };
  }, { log, LEN });
  const pcm = Buffer.from(data.d, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); fs.writeFileSync(out, Buffer.concat([h, pcm])); console.log('peak', data.peak.toFixed(2), 'events', data.used, 'of', log.length); await b.close(); process.exit(0);
})();
