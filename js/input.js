// Keyboard + mouse, controller and touch all feed one state and all stay live at once.
window.Input = (() => {
  const $ = id => document.getElementById(id), keys = {}, hit = {}, pad = {}, touch = { x: 0, y: 0, held: {} };
  const I = { x: 0, y: 0, lookX: 0, lookY: 0, sprint: false, aim: false, drag: false, act: false, device: 'keys', touchOn: false, playing: () => false, press: k => { hit[k] = true; } };
  let mouseAim = false, sens = 1, padOld = [], stickId = null, lookId = null, lx = 0, ly = 0, sx = 0, sy = 0, navT = 0;
  const MAP = { KeyE: 'act', KeyC: 'sneak', Space: 'cover', KeyR: 'radio', Digit1: 'g0', Digit2: 'g1', Digit3: 'g2', Digit4: 'g3', Escape: 'pause', KeyM: 'mute' };
  const use = d => { if (I.device !== d) { I.device = d; document.body.dataset.device = d; } };
  addEventListener('keydown', e => { if (I.playing() && /^(Space|Arrow|Tab)/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; if (MAP[e.code]) hit[MAP[e.code]] = true; if (I.playing()) use('keys'); });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseAim = false; touch.held = {}; touch.x = touch.y = 0; });
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') use('touch'); }, true);
  const cv = $('view');
  addEventListener('contextmenu', e => { if (I.playing()) e.preventDefault(); });
  I.lock = () => { if (I.device === 'touch' || !cv.requestPointerLock) return; try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} };
  cv.addEventListener('mousedown', e => { if (!I.playing()) return; use('keys'); if (e.button === 2) mouseAim = true; if (document.pointerLockElement !== cv) { I.lock(); if (e.button === 0) { if (I.triedLock) hit.use = true; I.triedLock = true; } } else if (e.button === 0) hit.use = true; });
  addEventListener('mouseup', e => { if (e.button === 2) mouseAim = false; });
  addEventListener('mousemove', e => { if (!I.playing() || Math.abs(e.movementX) > 300) return; if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2 && I.device !== 'touch') use('keys'); I.lookX += e.movementX * 0.0024 * sens; I.lookY += e.movementY * 0.002 * sens; });
  addEventListener('wheel', e => { if (I.playing()) hit[e.deltaY > 0 ? 'next' : 'prev'] = true; }, { passive: true });
  let locked = false; document.addEventListener('pointerlockchange', () => { const now = document.pointerLockElement === cv; if (locked && !now && I.playing()) hit.pause = true; locked = now; $('lock').hidden = now || I.device !== 'keys'; });
  // Touch
  I.setTouch = on => { I.touchOn = on; document.body.classList.toggle('touch', on); for (const b of document.querySelectorAll('.touchtoggle')) b.textContent = 'Phone controls: ' + (on ? 'on' : 'off'); if (!on) { touch.x = touch.y = 0; touch.held = {}; stickId = lookId = null; } try { localStorage.coldTouch = on ? 1 : 0; } catch (e) {} };
  let saved; try { saved = localStorage.coldTouch; } catch (e) {}
  I.setTouch(saved !== undefined ? saved === '1' : matchMedia('(pointer: coarse)').matches);
  for (const b of document.querySelectorAll('.touchtoggle')) b.onclick = () => I.setTouch(!I.touchOn);
  const zone = $('touchzone'), knob = $('knob'), base = $('stick');
  zone.addEventListener('pointerdown', e => { use('touch'); zone.setPointerCapture(e.pointerId); if (e.clientX < innerWidth * 0.42 && stickId === null) { stickId = e.pointerId; sx = e.clientX; sy = e.clientY; base.style.left = sx + 'px'; base.style.top = sy + 'px'; base.classList.add('on'); } else if (lookId === null) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; } });
  zone.addEventListener('pointermove', e => {
    if (e.pointerId === stickId) { let x = (e.clientX - sx) / 55, y = (e.clientY - sy) / 55; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } touch.x = x; touch.y = y; knob.style.transform = `translate(${x * 40}px,${y * 40}px)`; }
    else if (e.pointerId === lookId) { I.lookX += (e.clientX - lx) * 0.0062 * sens; I.lookY += (e.clientY - ly) * 0.005 * sens; lx = e.clientX; ly = e.clientY; }
  });
  const end = e => { if (e.pointerId === stickId) { stickId = null; touch.x = touch.y = 0; knob.style.transform = ''; base.classList.remove('on'); base.style.left = base.style.top = ''; } if (e.pointerId === lookId) lookId = null; };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  for (const b of document.querySelectorAll('[data-k]')) {
    const k = b.dataset.k; b.addEventListener('pointerdown', e => { e.preventDefault(); use('touch'); if (k === 'aim') touch.held.aim = !touch.held.aim; else { touch.held[k] = true; hit[k] = true; } if (b.classList.contains('t')) b.classList.toggle('on', !!touch.held[k]); });
    const up = () => { if (k !== 'aim') { touch.held[k] = false; if (b.classList.contains('t')) b.classList.remove('on'); } }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
  }
  const PADMAP = ['act', 'sneak', 'cover', 'dragtap', 'prev', 'next', '', 'use', 'radio', 'pause', '', '', 'g0', 'g2', 'g3', 'g1'];
  const dz = v => Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84;
  function menuPad(b, dy) {
    const list = [...document.querySelectorAll('.screen:not([hidden]) button:not([hidden])')]; if (!list.length) { if ((b(0) && !padOld[0]) || (b(9) && !padOld[9])) hit.skip = true; return; }
    let i = list.indexOf(document.activeElement); const now = performance.now(), d = b(12) ? -1 : b(13) ? 1 : dy < -0.5 ? -1 : dy > 0.5 ? 1 : 0;
    if (d && now > navT) { navT = now + 220; i = (i + d + list.length) % list.length; list[i].focus(); } if (!d) navT = 0;
    if (b(0) && !padOld[0]) (i < 0 ? list[0] : list[i]).click();
    if (b(9) && !padOld[9]) list[0].click();
  }
  I.poll = dt => {
    let px = 0, py = 0, p = null; try { p = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(g => g && g.connected && g.buttons.length > 9); } catch (e) {}
    pad.aim = pad.drag = pad.act = pad.sprint = false;
    if (p) {
      const b = i => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.4)); px = dz(p.axes[0] || 0); py = dz(p.axes[1] || 0);
      const rx = dz(p.axes[2] || 0), ry = dz(p.axes[3] || 0), any = p.buttons.some((_, i) => b(i)) || px || py || rx || ry;
      if (any) use('pad');
      if (I.playing()) {
        for (let i = 0; i < 16; i++) if (b(i) && !padOld[i] && PADMAP[i]) hit[PADMAP[i]] = true;
        const k = b(6) ? 1.5 : 2.9; I.lookX += rx * Math.abs(rx) * dt * k * sens; I.lookY += ry * Math.abs(ry) * dt * k * 0.7 * sens;
        pad.aim = b(6); pad.drag = b(3); pad.act = b(0); pad.sprint = b(10) || b(11);
      } else menuPad(b, py);
      padOld = p.buttons.map((_, i) => b(i));
    }
    const kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), ky = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    let x = kx + px + touch.x, y = ky + py + touch.y; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } I.x = x; I.y = y;
    I.sprint = !!(keys.ShiftLeft || keys.ShiftRight || pad.sprint || Math.hypot(touch.x, touch.y) > 0.97); I.aim = !!(mouseAim || pad.aim || touch.held.aim); I.drag = !!(keys.KeyF || pad.drag || touch.held.drag); I.act = !!(keys.KeyE || pad.act || touch.held.act);
  };
  I.hit = k => { const v = hit[k]; hit[k] = false; return !!v; };
  I.clear = () => { for (const k in hit) hit[k] = false; I.lookX = I.lookY = 0; touch.held = {}; mouseAim = false; for (const b of document.querySelectorAll('.t')) b.classList.remove('on'); };
  I.setSens = v => { sens = v; };
  I.label = k => ({ keys: { act: 'E', drag: 'F' }, pad: { act: 'A', drag: 'Y' }, touch: { act: 'ACT', drag: 'DRAG' } })[I.device][k];
  document.body.dataset.device = 'keys'; return I;
})();
