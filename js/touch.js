/* Commandes tactiles : stick flottant à gauche, boutons à droite.
   Pousser le stick à fond fait sprinter. Glisser le doigt hors de Tir ou Passe change la frappe. */
const Touch = (() => {
  const $ = id => document.getElementById(id), R = 52;
  const classic = document.body.classList.contains('manette'); // page manette : boutons d'une vraie manette, sans variantes à glisser
  const root = $('touch'), stick = $('stick'), knob = $('knob'), btns = [...root.querySelectorAll('[data-b]')];
  const state = {}, by = new Map();
  let move = { x: 0, z: 0, run: false }, skill = null, mod = null, modLeft = 0, attack = true, touched = false, soft = false;
  const on = () => { if (!touched) document.body.classList.add('touch'); touched = true; };
  const off = () => { touched = false; document.body.classList.remove('touch'); reset(); };
  // Un vrai doigt suffit à les afficher ; sur téléphone elles sont là d'emblée
  if (matchMedia('(pointer:coarse) and (hover:none)').matches) on();
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') on(); }, true);
  root.addEventListener('contextmenu', e => e.preventDefault());

  function setStick(x, y) {
    const l = Math.hypot(x, y), k = l > R ? R / l : 1, n = Math.min(1, l / R);
    move = l < 9 ? { x: 0, z: 0, run: false } : { x: x / l * n, z: y / l * n, run: l > R * 1.18 };
    knob.style.transform = `translate(${x * k}px,${y * k}px)`; stick.classList.toggle('run', move.run);
  }
  const aim = (x, y, l) => { const k = l > 26 ? 26 / l : 1, e = $('knob2'); if (e) e.style.transform = `translate(${x * k}px,${y * k}px)`; };
  function press(name, el) { state[name] = { down: true, left: 4 }; el.classList.add('down'); if (navigator.vibrate) navigator.vibrate(8); }
  root.addEventListener('pointerdown', e => {
    e.preventDefault(); const el = e.target.closest('[data-b]'); try { root.setPointerCapture(e.pointerId); } catch (_) { /* doigt déjà levé */ }
    if (el) { const b = el.dataset.b; by.set(e.pointerId, { b, el, x: e.clientX, y: e.clientY }); if (b !== 'extra') press(b, el); else { soft = !attack; if (soft) press('fin', el); else el.classList.add('down'); } return; }
    // Stick droit : un coup de pouce n'importe où dans la partie libre à droite
    if (classic && e.clientX > innerWidth * 0.5) { by.set(e.pointerId, { right: true, x: e.clientX, y: e.clientY }); return; }
    if (e.clientX > innerWidth * 0.5 || [...by.values()].some(p => p.stick)) return;
    by.set(e.pointerId, { stick: true, x: e.clientX, y: e.clientY }); stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; stick.classList.add('on'); setStick(0, 0);
  });
  root.addEventListener('pointermove', e => {
    const p = by.get(e.pointerId); if (!p) return; const x = e.clientX - p.x, y = e.clientY - p.y;
    if (p.stick) { setStick(x, y); return; }
    if (p.right) { const l = Math.hypot(x, y); aim(x, y, l); if (l > 26 && !p.done) { p.done = true; skill = { x: x / l, z: y / l }; } else if (l < 14) p.done = false; return; }
    if (!classic && attack && (p.b === 'shoot' || p.b === 'pass' || p.b === 'thru')) { const l = Math.hypot(x, y); p.mod = l < 36 ? null : -y > Math.abs(x) ? 'sw' : p.b === 'thru' ? null : 'fin'; mod = p.mod; modLeft = Infinity; p.el.dataset.mod = p.mod || ''; }
  });
  const up = e => {
    const p = by.get(e.pointerId); if (!p) return; by.delete(e.pointerId);
    if (p.stick) { setStick(0, 0); stick.classList.remove('on'); if (classic) stick.style.left = stick.style.top = ''; return; }
    if (p.right) { aim(0, 0, 0); return; }
    p.el.classList.remove('down'); p.el.dataset.mod = ''; if (p.b === 'pass' && attack && !classic) state.pass.left = 4;
    if (p.b === 'extra') { if (soft) state.fin.down = false; else if (e.type === 'pointerup') { const x = e.clientX - p.x, y = e.clientY - p.y, l = Math.hypot(x, y); skill = l > 24 ? { x: x / l, z: y / l } : 'tap'; } return; }
    state[p.b].down = false; if (p.mod) modLeft = 6; // la variante doit survivre au lever du doigt
  };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  function reset() { by.clear(); for (const k in state) state[k] = { down: false, left: 0 }; for (const b of btns) { b.classList.remove('down'); b.dataset.mod = ''; } skill = mod = null; stick.classList.remove('on'); setStick(0, 0); }

  function read(face) {
    const i = Sim.emptyInput(); if (!touched) return i;
    i.mx = move.x; i.mz = move.z; i.sprint = move.run; i.touch = !classic && Object.keys(state).some(k => state[k].down || state[k].left > 0);
    // Avec le ballon, Passe part au lever du doigt pour laisser le temps de glisser vers une variante
    for (const k in state) { if (k === 'pass' && attack && !classic && state[k].down) continue; const b = state[k]; if (b.down || b.left > 0) i[k] = true; b.left--; } // un appui très bref est tenu au moins quatre lectures
    if (mod) { if (modLeft-- > 0) i[mod] = true; else mod = null; }
    if (skill) { const l = Math.hypot(move.x, move.z); i.skill = skill !== 'tap' ? skill : l > 0.3 ? { x: move.x / l, z: move.z / l } : face; skill = null; }
    return i;
  }
  // Libellés selon la situation, fournis par le jeu
  function label(t, atk, fixed) {
    attack = atk; for (const b of btns) if (t[b.dataset.b]) b.firstElementChild.textContent = t[b.dataset.b];
    root.querySelector('[data-b=sw]').hidden = fixed;
  }
  return { read, reset, label, off, get on() { return touched; } };
})();
