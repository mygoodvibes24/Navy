// All sound is synthesised here; there are no audio files.
window.Snd = (() => {
  let verb, fxBus, falls, gust, pads = null, ac, out, music, echo, noiseBuf, hum, windG, next = 0, beat = 0, mood = 0, muted = false;
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  function init() {
    if (ac) { ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    ac = new A();
    out = ac.createGain(); out.gain.value = muted ? 0 : 0.7;
    const comp = ac.createDynamicsCompressor(); out.connect(comp).connect(ac.destination);
    music = ac.createGain(); music.gain.value = 0.5; music.connect(out);
    echo = ac.createDelay(1); echo.delayTime.value = 0.41;
    const fb = ac.createGain(), lp = ac.createBiquadFilter();
    fb.gain.value = 0.45; lp.frequency.value = 1500;
    echo.connect(lp).connect(fb).connect(echo); lp.connect(music);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Room: a generated reverb tail every effect and pad feeds a little of
    const ir = ac.createBuffer(2, ac.sampleRate * 2.2, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let l = 0; for (let i = 0; i < q.length; i++) { const k = i / q.length; l += (Math.random() * 2 - 1 - l) * (0.7 - k * 0.55); q[i] = l * (1 - k) ** 3.2; } }
    verb = ac.createConvolver(); verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = 0.5; verb.connect(vg).connect(out); fxBus = ac.createGain(); fxBus.connect(out); const send = ac.createGain(); send.gain.value = 0.28; fxBus.connect(send).connect(verb);
    windG = loop(260, 0.03); hum = loop(120, 0); falls = loop(700, 0); gust = loop(420, 0);
    next = ac.currentTime + 0.1;
  }
  function loop(freq, vol) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f).connect(g).connect(out); s.start(); return g;
  }
  let bus = null; const T0 = d => d || bus || fxBus;
  function tone(f, t, len, vol, type = 'sine', to, dest) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(T0(dest)); o.start(t); o.stop(t + len + 0.02); return g;
  }
  function hiss(t, len, vol, freq, type = 'bandpass', dest) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(T0(dest)); s.start(t, Math.random()); s.stop(t + len);
  }
  const BASS = [33,0,0,33,0,0,36,0,33,0,0,31,0,0,28,0], LEAD = [57,0,0,0,0,60,0,0,0,0,0,56,0,0,0,0,0,0,52,0,0,0,0,0,57,0,64,0,0,0,0,0];
  // Slow detuned strings under everything; brighter and tenser as the guards wake up
  const CHORD = [[45, 52, 57, 60], [41, 48, 57, 60], [43, 50, 55, 58], [40, 47, 56, 59]];
  function pad(t, notes, len) { const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(260 + mood * 320, t); f.frequency.linearRampToValueAtTime(420 + mood * 700, t + len * 0.5); f.frequency.linearRampToValueAtTime(240 + mood * 300, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.055, t + len * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + len * 1.15); f.connect(g); g.connect(music); g.connect(verb); for (const n of notes) for (const d of [-7, 6]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = d + Math.random() * 3; o.connect(f); o.start(t); o.stop(t + len * 1.2); } }
  function tick(level, roar, place) {
    if (!ac) return;
    mood += (level - mood) * 0.05;
    hum.gain.setTargetAtTime(roar, ac.currentTime, 0.4); falls.gain.setTargetAtTime(place === 'yard' ? 0.07 : 0.0, ac.currentTime, 1); gust.gain.setTargetAtTime(place === 'crest' ? 0.05 + 0.05 * Math.sin(ac.currentTime * 0.5) * Math.sin(ac.currentTime * 0.23) : 0, ac.currentTime, 0.6);
    if (next < ac.currentTime - 1) next = ac.currentTime;
    while (next < ac.currentTime + 0.15) {
      const s = beat % 16, hot = mood > 1.4, t = next;
      if (beat % 32 === 0) { const c = CHORD[(beat / 32 | 0) % 4], sec = 60 / (hot ? 132 : 88) / 4 * 32; pad(t, mood > 1.4 ? [...c, c[0] + 13] : c, sec); }
      if (mood > 0.4 && !hot && s % 2 === 0) tone(hz([69, 0, 70, 0, 69, 0, 64, 0][s / 2]) || 1, t, 0.12, [0.05, 0, 0.05, 0, 0.05, 0, 0.05, 0][s / 2] || 0.0002, 'triangle', 0, music);
      if (hot && s % 2 === 0) { tone(hz(33 + [0, 0, 3, 0, 1, 0, 6, 5][s / 2]), t, 0.17, 0.26, 'sawtooth', 0, music); if (s % 4 === 0) tone(110, t, 0.2, 0.55, 'sine', 40, music); }
      if (BASS[s] && !hot) tone(hz(BASS[s] + 12), t, hot ? 0.22 : 0.5, 0.3, 'triangle', 0, music);
      if (s % 8 === 0) tone(95, t, 0.25, 0.35 + mood * 0.08, 'sine', 45, music);
      if (mood > 0.4 && s % 4 === 2) hiss(t, 0.06, 0.12, 2400, 'bandpass', music);
      if (mood > 0.4 && (s === 6 || s === 11)) tone(220, t, 0.12, 0.16, 'sine', 150, music);
      if (hot) { hiss(t, 0.035, s % 2 ? 0.07 : 0.13, 6500, 'highpass', music); if (s % 8 === 4) hiss(t, 0.16, 0.3, 1300, 'bandpass', music); }
      const n = LEAD[beat % 32];
      if (n && (Math.floor(beat / 32) % 3 !== 2)) { const g = tone(hz(n), t, 0.9, 0.1, 'sawtooth', 0, music); g.connect(echo); }
      next += 60 / (hot ? 132 : 88) / 4; beat++;
    }
  }
  const fx = {
    step(v) { const t = ac.currentTime, k = 0.85 + Math.random() * 0.3; tone(95 * k, t, 0.07, 0.05 + v * 0.13, 'sine', 48); hiss(t, 0.05, 0.05 + v * 0.13, 520 * k, 'lowpass'); hiss(t + 0.045, 0.06, 0.012 + v * 0.05, 2600 * k); },
    scuff() { const t = ac.currentTime; for (let i = 0; i < 4; i++) hiss(t + i * 0.13, 0.11, 0.14, 700 + Math.random() * 900); },
    beep(v) { tone(1250 + v * 500, ac.currentTime, 0.05, 0.12, 'square'); },
    alarm() { for (let i = 0; i < 4; i++) tone(i % 2 ? 620 : 830, ac.currentTime + i * 0.16, 0.15, 0.16, 'square'); },
    // Not words: a throaty shout shaped by two vowel filters
    bark(v) { const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; const n = 2 + (v > 0.5 ? 0 : 1); for (let i = 0; i < n; i++) { const s = t + i * 0.17; o.frequency.setValueAtTime(118 + v * 70, s); o.frequency.linearRampToValueAtTime((i === n - 1 && v < 0.5 ? 165 : 96) + v * 40, s + 0.15); g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(0.5 + v * 0.35, s + 0.025); g.gain.linearRampToValueAtTime(0.0001, s + 0.155); } for (const [f, q] of [[620, 6], [1180, 8], [2500, 9]]) { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); b.frequency.linearRampToValueAtTime(f * 0.75, t + 0.5); b.Q.value = q; o.connect(b).connect(g); } g.connect(T0()); o.start(t); o.stop(t + 0.7); },
    dart() { const t = ac.currentTime; hiss(t, 0.03, 0.5, 5200, 'highpass'); hiss(t, 0.16, 0.5, 900); tone(210, t, 0.1, 0.4, 'sine', 60); hiss(t + 0.07, 0.03, 0.22, 3800); tone(1900, t + 0.075, 0.03, 0.07, 'square', 900); },
    hit() { const t = ac.currentTime; tone(240, t, 0.09, 0.35, 'sine', 90); hiss(t, 0.05, 0.25, 700); tone(1320, t + 0.02, 0.07, 0.08, 'triangle'); },
    gstep() { hiss(ac.currentTime, 0.08, 0.16, 360, 'lowpass'); hiss(ac.currentTime + 0.02, 0.04, 0.05, 2200); },
    flare() { hiss(ac.currentTime, 2.4, 0.3, 2600); tone(500, ac.currentTime, 0.5, 0.08, 'sawtooth', 180); },
    empty() { tone(1500, ac.currentTime, 0.03, 0.1, 'square'); },
    rivet() { [2100, 1650, 2400].forEach((f, i) => tone(f, ac.currentTime + i * 0.09, 0.12, 0.2 / (i + 1), 'triangle')); },
    smoke() { hiss(ac.currentTime, 1.4, 0.35, 900); },
    grab() { hiss(ac.currentTime, 0.2, 0.3, 300, 'lowpass'); tone(110, ac.currentTime + 0.3, 0.25, 0.4, 'sine', 45); },
    shot() { const t = ac.currentTime; hiss(t, 0.02, 0.9, 4200, 'highpass'); hiss(t, 0.14, 0.9, 1500, 'lowpass'); tone(150, t, 0.16, 0.7, 'sine', 42); hiss(t + 0.05, 0.9, 0.16, 520, 'lowpass'); },
    hurt() { tone(150, ac.currentTime, 0.2, 0.4, 'sawtooth', 70); },
    curious() { tone(330, ac.currentTime, 0.14, 0.14, 'triangle'); tone(311, ac.currentTime + 0.15, 0.3, 0.14, 'triangle'); },
    spotted() { [110, 116.5, 164.8].forEach(f => tone(f, ac.currentTime, 0.9, 0.17, 'sawtooth', f * 0.7)); tone(70, ac.currentTime, 0.6, 0.5, 'sine', 35); },
    radio() { hiss(ac.currentTime, 0.1, 0.14, 1900); tone(940, ac.currentTime + 0.08, 0.05, 0.06, 'square'); },
    power() { tone(120, ac.currentTime, 0.7, 0.3, 'sawtooth', 30); hiss(ac.currentTime, 0.1, 0.3, 2500); },
    item() { tone(523, ac.currentTime, 0.1, 0.12, 'triangle'); tone(784, ac.currentTime + 0.09, 0.2, 0.12, 'triangle'); },
    save() { tone(392, ac.currentTime, 0.3, 0.1); tone(587, ac.currentTime + 0.12, 0.4, 0.1); }
  };
  // Spoken lines: assets/voice/<key>.mp3, with lengths listed in lines.json
  let lens = {}, talking = null; const clips = {}, key = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const ready = fetch('assets/voice/lines.json').then(r => r.json()).then(j => { lens = j; }).catch(() => {});
  const clip = k => clips[k] = clips[k] || fetch('assets/voice/' + k + '.mp3').then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).catch(() => { delete clips[k]; });
  // Starts a line and returns its length in seconds, or 0 when there is no recording
  function voice(text, radio, at) {
    const k = key(text), n = lens[k]; if (!n) return 0; if (!ac) return n; const mine = at ? {} : talking = {};
    if (!at) quiet(); if (!at) talking = mine; clip(k).then(b => { if (!b || muted || (!at && talking !== mine)) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = at ? at.v * 0.9 : 1.15; let o = s; if (radio) { const h = ac.createBiquadFilter(), l = ac.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 420; l.type = 'lowpass'; l.frequency.value = 3300; s.connect(h).connect(l); o = l; } if (at && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = at.p; o.connect(p); o = p; } o.connect(g).connect(at ? fxBus : out); s.start(); mine.s = s; if (!at) { music.gain.setTargetAtTime(0.24, ac.currentTime, 0.15); s.onended = () => { if (talking === mine) music.gain.setTargetAtTime(0.5, ac.currentTime, 0.5); }; } }); return n;
  }
  function quiet() { if (talking && talking.s) try { talking.s.stop(); } catch (e) {} talking = null; if (ac) music.gain.setTargetAtTime(0.5, ac.currentTime, 0.4); }
  return { init, tick, voice, quiet, ready, key, preload: l => { if (ac) for (const t of l) if (lens[key(t)]) clip(key(t)); }, mute() { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.7; return muted; },
    play(n, v, at) { if (!ac || muted) return; if (at) { const g = ac.createGain(); g.gain.value = at.v; if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = at.p; g.connect(p).connect(fxBus); } else g.connect(fxBus); bus = g; } fx[n](v || 0); bus = null; } };
})();
