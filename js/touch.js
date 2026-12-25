/* Manette dessinée à l'écran, la même dans le jeu et sur la page du QR code : deux sticks, ✕ ○ □ △, L1 et R1.
   Pousser le stick gauche à fond fait sprinter. R1 seul protège le ballon, faute de L2. */
const Touch = (() => {
  const $ = id => document.getElementById(id), R = 52;
  const root = $('touch'), stick = $('stick'), knob = $('knob'), knob2 = $('knob2'), btns = [...root.querySelectorAll('[data-b]')];
  const state = {}, by = new Map();
  let move = { x: 0, z: 0, run: false }, skill = null, attack = true, touched = false;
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
  const aim = (x, y, l) => { const k = l > 26 ? 26 / l : 1; knob2.style.transform = `translate(${x * k}px,${y * k}px)`; };
  function press(name, el) { state[name] = { down: true, left: 4 }; el.classList.add('down'); if (navigator.vibrate) navigator.vibrate(8); }
  root.addEventListener('pointerdown', e => {
    e.preventDefault(); const el = e.target.closest('[data-b]'); try { root.setPointerCapture(e.pointerId); } catch (_) { /* doigt déjà levé */ }
    if (el) { const b = el.dataset.b; by.set(e.pointerId, { b, el }); press(b, el); return; }
    // Stick droit : un coup de pouce n'importe où dans la partie libre à droite
    if (e.clientX > innerWidth * 0.5) { by.set(e.pointerId, { right: true, x: e.clientX, y: e.clientY }); return; }
    if ([...by.values()].some(p => p.stick)) return;
    by.set(e.pointerId, { stick: true, x: e.clientX, y: e.clientY }); stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; stick.classList.add('on'); setStick(0, 0);
  });
  root.addEventListener('pointermove', e => {
    const p = by.get(e.pointerId); if (!p) return; const x = e.clientX - p.x, y = e.clientY - p.y;
    if (p.stick) { setStick(x, y); return; }
    if (p.right) { const l = Math.hypot(x, y); aim(x, y, l); if (l > 26 && !p.done) { p.done = true; skill = { x: x / l, z: y / l }; } else if (l < 14) p.done = false; }
  });
  const up = e => {
    const p = by.get(e.pointerId); if (!p) return; by.delete(e.pointerId);
    if (p.stick) { setStick(0, 0); stick.classList.remove('on'); stick.style.left = stick.style.top = ''; return; }
    if (p.right) { aim(0, 0, 0); return; }
    p.el.classList.remove('down'); state[p.b].down = false;
  };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  function reset() { by.clear(); for (const k in state) state[k] = { down: false, left: 0 }; for (const b of btns) b.classList.remove('down'); skill = null; stick.classList.remove('on'); stick.style.left = stick.style.top = ''; setStick(0, 0); aim(0, 0, 0); }

  function read() {
    const i = Sim.emptyInput(); if (!touched) return i;
    i.mx = move.x; i.mz = move.z; i.sprint = move.run;
    for (const k in state) { const b = state[k]; if (b.down || b.left > 0) i[k] = true; b.left--; } // un appui très bref est tenu au moins quatre lectures
    if (attack && i.fin && !(i.pass || i.shoot || i.lob || i.thru)) i.jockey = true;
    if (skill) { i.skill = skill; skill = null; }
    return i;
  }
  const ball = v => { attack = v; }; // vrai quand l'équipe a le ballon
  return { read, reset, ball, off, get on() { return touched; } };
})();
