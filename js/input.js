/* Manettes (disposition standard) et clavier. Le clavier lit la position des touches : ZQSD sur AZERTY = WASD sur QWERTY. */
const Input = (() => {
  const keys = new Set(), last = {};
  let used = 'kb', blocked = false, tapSkill = false, tapEmo = 0;
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return; if (!e.repeat && e.code === 'KeyH') tapSkill = true; if (!e.repeat && /^Digit[1-6]$/.test(e.code)) tapEmo = +e.code[5]; keys.add(e.code); if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); used = 'kb'; });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  function pads() {
    try { return [...navigator.getGamepads()].filter(g => g && g.connected && g.buttons.length >= 10); }
    catch (e) { blocked = true; return []; }
  }
  const policy = document.permissionsPolicy || document.featurePolicy;
  if (!navigator.getGamepads || (policy && policy.features && policy.features().includes('gamepad') && !policy.allowsFeature('gamepad'))) blocked = true;
  const isPS = g => /054c|dualsense|dualshock|playstation|wireless controller/i.test(g.id) && !/xbox/i.test(g.id);
  const dead = (x, y) => { const m = Math.hypot(x, y); if (m < 0.18) return [0, 0]; const k = Math.min(1, (m - 0.18) / 0.72) / m; return [x * k, y * k]; };
  function readPad(g) {
    const i = Sim.emptyInput(), b = n => !!(g.buttons[n] && g.buttons[n].pressed), v = n => g.buttons[n] ? g.buttons[n].value : 0;
    [i.mx, i.mz] = dead(g.axes[0] || 0, g.axes[1] || 0);
    const cross = [12, 15, 13, 14].findIndex(b) + 1, ck = 'x' + g.index; if (cross && last[ck] !== cross) i.emo = cross; last[ck] = cross; // croix : émotes
    const l = Math.hypot(i.mx, i.mz); if (l > 1) { i.mx /= l; i.mz /= l; }
    Object.assign(i, { pass: b(0), shoot: b(1), lob: b(2), thru: b(3), sw: b(4), fin: b(5), jockey: v(6) > 0.3, sprint: v(7) > 0.3 });
    const rx = g.axes[2] || 0, ry = g.axes[3] || 0, m = Math.hypot(rx, ry), was = last[g.index];
    if (m > 0.7 && !was) i.skill = { x: rx / m, z: ry / m };
    last[g.index] = m > (was ? 0.4 : 0.7);
    if (l > 0.3 || m > 0.5 || g.buttons.some(q => q.pressed)) { used = 'pad'; if (Touch.on) Touch.off(); }
    return i;
  }
  function readKeys(face) {
    const i = Sim.emptyInput(), k = c => keys.has(c);
    i.mx = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0);
    i.mz = (k('KeyS') || k('ArrowDown') ? 1 : 0) - (k('KeyW') || k('ArrowUp') ? 1 : 0);
    if (i.mx && i.mz) { i.mx *= 0.707; i.mz *= 0.707; }
    Object.assign(i, { pass: k('KeyJ'), shoot: k('KeyK'), lob: k('KeyL'), thru: k('KeyI'), fin: k('KeyU'), jockey: k('KeyO'), sw: k('Space'), sprint: k('ShiftLeft') || k('ShiftRight') });
    if (tapSkill) { i.skill = i.mx || i.mz ? { x: i.mx, z: i.mz } : face; tapSkill = false; }
    if (tapEmo) { i.emo = tapEmo; tapEmo = 0; }
    return i;
  }
  const merge = (a, b) => { const o = { ...a }; for (const k in b) if (k === 'mx' || k === 'mz') o[k] = Math.abs(b[k]) > Math.abs(a[k]) ? b[k] : a[k]; else o[k] = a[k] || b[k]; return o; };
  // Seul : tout pilote le joueur 1. À deux : une manette chacun, ou clavier + manette.
  function match(two, face) {
    const p = pads(), t = Touch.read(face), kb = merge(readKeys(face), t), g = p.map(readPad);
    if (!two) return [g.reduce(merge, kb), null];
    return g.length > 1 ? [merge(g[0], kb), g[1]] : [kb, g[0] || Sim.emptyInput()];
  }
  const held = {};
  function nav() { // appuis pour les menus, avec répétition du stick
    const out = [];
    for (const g of pads()) {
      const b = n => !!(g.buttons[n] && g.buttons[n].pressed), x = g.axes[0] || 0, y = g.axes[1] || 0;
      const s = { left: b(14) || x < -0.6, right: b(15) || x > 0.6, up: b(12) || y < -0.6, down: b(13) || y > 0.6, ok: b(0), back: b(1), start: b(9), lb: b(4), rb: b(5) };
      for (const k in s) {
        const id = g.index + k, now = performance.now();
        if (!s[k]) { held[id] = 0; continue; }
        used = 'pad';
        if (!held[id]) { held[id] = now + 380; out.push(k); }
        else if (now > held[id] && ['left', 'right', 'up', 'down'].includes(k)) { held[id] = now + 130; out.push(k); }
      }
    }
    return out;
  }
  function rumble(i, strong, weak, ms) {
    const g = pads()[i]; const a = g && g.vibrationActuator;
    if (a && a.playEffect) try { a.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {}); } catch (e) { /* pas de vibreur */ }
  }
  function labels() {
    const g = pads()[0], pad = used === 'pad' && g;
    if (!pad) return { pass: 'J', shoot: 'K', lob: 'L', thru: 'I', pad: false };
    return isPS(g) ? { pass: '✕', shoot: '○', lob: '□', thru: '△', pad: true } : { pass: 'A', shoot: 'B', lob: 'X', thru: 'Y', pad: true };
  }
  return { match, nav, pads, rumble, labels, get blocked() { return blocked; }, get used() { return used; } };
})();
