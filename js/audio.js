// All sound is synthesised here; there are no audio files.
window.Snd = (() => {
  let ac, out, music, echo, noiseBuf, hum, windG, next = 0, beat = 0, mood = 0, muted = false;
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
    windG = loop(260, 0.05); hum = loop(120, 0);
    next = ac.currentTime + 0.1;
  }
  function loop(freq, vol) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f).connect(g).connect(out); s.start(); return g;
  }
  function tone(f, t, len, vol, type = 'sine', to, dest) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(dest || out); o.start(t); o.stop(t + len + 0.02); return g;
  }
  function hiss(t, len, vol, freq, type = 'bandpass', dest) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(dest || out); s.start(t, Math.random()); s.stop(t + len);
  }
  const BASS = [33,0,0,33,0,0,36,0,33,0,0,31,0,0,28,0], LEAD = [57,0,0,0,0,60,0,0,0,0,0,56,0,0,0,0,0,0,52,0,0,0,0,0,57,0,64,0,0,0,0,0];
  function tick(level, roar) {
    if (!ac) return;
    mood += (level - mood) * 0.05;
    hum.gain.setTargetAtTime(roar, ac.currentTime, 0.4);
    if (next < ac.currentTime - 1) next = ac.currentTime;
    while (next < ac.currentTime + 0.15) {
      const s = beat % 16, hot = mood > 1.4, t = next;
      if (BASS[s]) tone(hz(BASS[s] + 12), t, hot ? 0.22 : 0.5, 0.3, 'triangle', 0, music);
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
    step(v) { hiss(ac.currentTime, 0.07, 0.05 + v * 0.12, 420, 'lowpass'); },
    dart() { hiss(ac.currentTime, 0.09, 0.25, 3200); tone(700, ac.currentTime, 0.06, 0.1, 'square', 200); },
    empty() { tone(1500, ac.currentTime, 0.03, 0.1, 'square'); },
    rivet() { [2100, 1650, 2400].forEach((f, i) => tone(f, ac.currentTime + i * 0.09, 0.12, 0.2 / (i + 1), 'triangle')); },
    smoke() { hiss(ac.currentTime, 1.4, 0.35, 900); },
    grab() { hiss(ac.currentTime, 0.2, 0.3, 300, 'lowpass'); tone(110, ac.currentTime + 0.3, 0.25, 0.4, 'sine', 45); },
    shot() { hiss(ac.currentTime, 0.2, 0.55, 1200, 'lowpass'); tone(170, ac.currentTime, 0.12, 0.3, 'square', 50); },
    hurt() { tone(150, ac.currentTime, 0.2, 0.4, 'sawtooth', 70); },
    curious() { tone(330, ac.currentTime, 0.14, 0.14, 'triangle'); tone(311, ac.currentTime + 0.15, 0.3, 0.14, 'triangle'); },
    spotted() { [110, 116.5, 164.8].forEach(f => tone(f, ac.currentTime, 0.9, 0.17, 'sawtooth', f * 0.7)); tone(70, ac.currentTime, 0.6, 0.5, 'sine', 35); },
    radio() { hiss(ac.currentTime, 0.1, 0.14, 1900); tone(940, ac.currentTime + 0.08, 0.05, 0.06, 'square'); },
    power() { tone(120, ac.currentTime, 0.7, 0.3, 'sawtooth', 30); hiss(ac.currentTime, 0.1, 0.3, 2500); },
    item() { tone(523, ac.currentTime, 0.1, 0.12, 'triangle'); tone(784, ac.currentTime + 0.09, 0.2, 0.12, 'triangle'); },
    save() { tone(392, ac.currentTime, 0.3, 0.1); tone(587, ac.currentTime + 0.12, 0.4, 0.1); }
  };
  return { init, tick, mute() { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.7; return muted; },
    play(n, v) { if (ac && !muted) fx[n](v || 0); } };
})();
