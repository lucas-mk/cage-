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
  // Stick : petite zone morte, pleine course dès 72 % d'inclinaison, réponse vive au milieu
  const dead = (x, y) => { const m = Math.hypot(x, y); if (m < 0.14) return [0, 0]; const k = Math.pow(Math.min(1, (m - 0.14) / 0.58), 0.65) / m; return [x * k, y * k]; };
  // Certains navigateurs livrent la manette dans l'ordre brut du constructeur : on la remet dans l'ordre standard
  const linux = () => /linux/i.test(navigator.platform || '') && !/android/i.test(navigator.userAgent);
  const RAW = {
    psWin: { b: [1, 2, 0, 3, 4, 5, 6, 7, 8, 9], r: [2, 5] },
    psLinux: { b: [0, 1, 3, 2, 4, 5, 6, 7, 8, 9], r: [3, 4] },
    xbLinux: { b: [0, 1, 2, 3, 4, 5, -2, -5, 6, 7], r: [3, 4] } // négatif : gâchette lue sur un axe
  };
  function norm(g) {
    if (g.mapping === 'standard') return { i: g.index, a: [0, 1, 2, 3].map(n => g.axes[n] || 0), v: n => g.buttons[n] ? Math.max(g.buttons[n].value, g.buttons[n].pressed ? 1 : 0) : 0 };
    const R = isPS(g) ? (linux() ? RAW.psLinux : RAW.psWin) : linux() ? RAW.xbLinux : null, base = rest[g.index] || (rest[g.index] = [...g.axes]), ax = n => Math.abs(base[n] || 0) > 0.5 ? 0 : g.axes[n] || 0; // un axe qui ne repose pas au centre n'est pas un stick
    const hat = g.axes[9], cross = hat !== undefined && hat >= -1 && hat <= 1 ? Math.round((hat + 1) * 3.5) : -1;
    return { i: g.index, a: [ax(0), ax(1), R ? ax(R.r[0]) : 0, R ? ax(R.r[1]) : 0], v: n => {
      if (n >= 12 && n <= 15) return cross === [0, 4, 6, 2][n - 12] || (!R && g.buttons[n] && g.buttons[n].pressed) ? 1 : 0;
      const k = R ? R.b[n] : n; if (k === undefined) return 0; if (k < 0) return g.axes[-k] === base[-k] ? 0 : ((g.axes[-k] || 0) + 1) / 2; return g.buttons[k] ? Math.max(g.buttons[k].value, g.buttons[k].pressed ? 1 : 0) : 0;
    } };
  }
  const rest = {}, flick = {};
  function readPad(g) {
    const p = norm(g), i = Sim.emptyInput(), v = p.v, b = n => v(n) > 0.5, now = performance.now();
    let x = p.a[0], y = p.a[1], raw = Math.hypot(x, y); const f = flick[p.i] || (flick[p.i] = { t: -1e9, x: 0, y: 0 });
    // Un stick lâché rebondit un instant dans l'autre sens : ce n'est pas une commande
    if (raw > 0.6) Object.assign(f, { t: now, x, y }); else if (now - f.t < 110 && x * f.x + y * f.y < 0) x = y = 0;
    [i.mx, i.mz] = dead(x, y);
    const cross = [12, 15, 13, 14].findIndex(b) + 1, ck = 'x' + p.i; if (cross && last[ck] !== cross) i.emo = cross; last[ck] = cross; // croix : émotes
    const l = Math.hypot(i.mx, i.mz); if (l > 1) { i.mx /= l; i.mz /= l; }
    Object.assign(i, { pass: b(0), shoot: b(1), lob: b(2), thru: b(3), sw: b(4), fin: b(5), jockey: v(6) > 0.2, sprint: v(7) > 0.2 });
    const rx = p.a[2], ry = p.a[3], m = Math.hypot(rx, ry), was = last[p.i];
    if (m > 0.6 && !was) i.skill = { x: rx / m, z: ry / m };
    last[p.i] = m > (was ? 0.35 : 0.6);
    if (l > 0.3 || m > 0.5 || g.buttons.some(q => q.pressed)) { used = 'pad'; if (Touch.on) Touch.off(); }
    return i;
  }
  const turn = { a: null, t: 0, k: -1e9 };
  function readKeys(face) {
    const i = Sim.emptyInput(), k = c => keys.has(c);
    i.mx = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0);
    i.mz = (k('KeyS') || k('ArrowDown') ? 1 : 0) - (k('KeyW') || k('ArrowUp') ? 1 : 0);
    if (i.mx && i.mz) { i.mx *= 0.707; i.mz *= 0.707; }
    // Clavier : pendant la jauge de tir, la direction tourne peu à peu, pour viser entre les huit directions
    const now = performance.now(), dt = Math.min(0.05, (now - turn.t) / 1000); turn.t = now; if (k('KeyK')) turn.k = now;
    if (!i.mx && !i.mz) { if (now - turn.k > 80) turn.a = null; }
    else {
      const to = Math.atan2(i.mz, i.mx), e = turn.a === null ? 0 : Sim.wrap(to - turn.a);
      turn.a = turn.a === null || now - turn.k > 80 ? to : Sim.wrap(turn.a + Sim.clamp(e, -3.2 * dt, 3.2 * dt)); i.mx = Math.cos(turn.a); i.mz = Math.sin(turn.a);
    }
    Object.assign(i, { pass: k('KeyJ'), shoot: k('KeyK'), lob: k('KeyL'), thru: k('KeyI'), fin: k('KeyU'), jockey: k('KeyO'), sw: k('Space'), sprint: k('ShiftLeft') || k('ShiftRight') });
    if (tapSkill) { i.skill = i.mx || i.mz ? { x: i.mx, z: i.mz } : face; tapSkill = false; }
    if (tapEmo) { i.emo = tapEmo; tapEmo = 0; }
    return i;
  }
  const merge = (a, b) => { const o = { ...a }; for (const k in b) if (k === 'mx' || k === 'mz') o[k] = Math.abs(b[k]) > Math.abs(a[k]) ? b[k] : a[k]; else o[k] = a[k] || b[k]; return o; };
  // Seul : tout pilote le joueur 1. À deux : une manette chacun, ou clavier + manette.
  function match(two, face) {
    const p = pads(), t = Touch.read(), kb = merge(readKeys(face), t), g = p.map(readPad);
    if (!two) return [g.reduce(merge, kb), null];
    return g.length > 1 ? [merge(g[0], kb), g[1]] : [kb, g[0] || Sim.emptyInput()];
  }
  // Les appareils d'un joueur : 'kb' (clavier et tactile) ou des numéros de manette. Débranchée, une manette ne fait rien
  const device = (list, face) => list.map(d => one(d, face)).reduce(merge);
  function one(d, face) {
    if (d === 'kb') return merge(readKeys(face), Touch.read());
    const g = pads().find(q => q.index === d); return g ? readPad(g) : Sim.emptyInput();
  }
  const held = {};
  function nav() { // appuis pour les menus, avec répétition du stick
    const out = [];
    for (const g of pads()) {
      const p = norm(g), b = n => p.v(n) > 0.5, x = p.a[0], y = p.a[1];
      const s = { left: b(14) || x < -0.6, right: b(15) || x > 0.6, up: b(12) || y < -0.6, down: b(13) || y > 0.6, ok: b(0), back: b(1), start: b(9), lb: b(4), rb: b(5) };
      for (const k in s) {
        const id = g.index + k, now = performance.now();
        if (!s[k]) { held[id] = 0; continue; }
        used = 'pad';
        if (!held[id]) { held[id] = now + 380; out.push([k, g.index]); }
        else if (now > held[id] && ['left', 'right', 'up', 'down'].includes(k)) { held[id] = now + 130; out.push([k, g.index]); }
      }
    }
    return out;
  }
  function rumble(i, exact, strong, weak, ms) {
    const g = exact ? pads().find(q => i.includes(q.index)) : pads()[i]; const a = g && g.vibrationActuator;
    if (a && a.playEffect) try { a.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {}); } catch (e) { /* pas de vibreur */ }
  }
  function labels() {
    if (Touch.on) return { pass: '✕', shoot: '○', lob: '□', thru: '△', l1: 'L1', r1: 'R1', dir: 'le stick gauche', pad: true };
    const g = pads()[0], pad = used === 'pad' && g;
    if (!pad) return { pass: 'J', shoot: 'K', lob: 'L', thru: 'I', l1: 'Espace', r1: 'U', dir: 'la direction', pad: false };
    return isPS(g) ? { pass: '✕', shoot: '○', lob: '□', thru: '△', l1: 'L1', r1: 'R1', dir: 'le stick', pad: true } : { pass: 'A', shoot: 'B', lob: 'X', thru: 'Y', l1: 'LB', r1: 'RB', dir: 'le stick', pad: true };
  }
  return { match, device, nav, pads, rumble, labels, get blocked() { return blocked; }, get used() { return used; } };
})();
