/* L'introduction : écran de départ puis vidéo, par-dessus le jeu qui se prépare derrière. Chargé avant le reste pour s'afficher tout de suite.
   La vidéo n'est demandée qu'après un appui, et son téléchargement s'arrête dès qu'on passe. */
window.Intro = (() => {
  const $ = id => document.getElementById(id), box = $('intro'), film = box.querySelector('video'), KEY = 'cage-intro', WAIT = 10000;
  let playing = false, timer = 0, silent = false, down = false;
  const seen = () => { try { return !!localStorage.getItem(KEY); } catch (e) { return true; } }; // sans mémoire, elle reviendrait à chaque visite
  const slow = () => { const c = navigator.connection; return !!c && (c.saveData || (c.effectiveType && c.effectiveType !== '4g') || c.downlink < 2.5); };
  function open() {
    if (!box.showModal || box.open) return false;
    film.poster = film.dataset.poster; $('introMsg').textContent = ''; box.classList.remove('on'); box.showModal(); $('introGo').focus(); return true;
  }
  function start() {
    if (playing || !box.open) return;
    playing = true; box.classList.add('on'); $('introSkip').focus(); $('introMsg').textContent = 'Chargement…';
    film.muted = silent; film.src = film.dataset.src; watch();
    // Une manette n'autorise pas toujours le son : plutôt l'image seule que rien
    film.play().catch(e => { if (!playing || e.name !== 'NotAllowedError') return; film.muted = true; film.play().catch(close); });
  }
  // La vidéo n'avance plus depuis dix secondes : le jeu n'attend pas
  function watch() { clearTimeout(timer); timer = setTimeout(close, WAIT); }
  function close() {
    if (!box.open) return;
    clearTimeout(timer); playing = false;
    if (film.hasAttribute('src')) { film.pause(); film.removeAttribute('src'); film.load(); }
    try { localStorage.setItem(KEY, '1'); } catch (e) { /* tant pis */ }
    box.close(); if (api.done) api.done();
  }
  film.addEventListener('timeupdate', () => { if (playing) { $('introMsg').textContent = ''; watch(); } });
  film.addEventListener('waiting', () => { if (playing) $('introMsg').textContent = 'Chargement…'; });
  film.addEventListener('ended', close); film.addEventListener('error', () => { if (playing) close(); });
  $('introGo').onclick = start; $('introSkip').onclick = close;
  box.addEventListener('cancel', e => { e.preventDefault(); close(); });
  // Onglet caché : la vidéo attend le retour
  document.addEventListener('visibilitychange', () => { if (!playing) return; if (document.hidden) { film.pause(); clearTimeout(timer); } else { watch(); film.play().catch(() => {}); } });
  // Le clavier ne commande que l'introduction ; la touche qui la ferme ne valide rien dans le menu
  addEventListener('keydown', e => {
    if (!box.open) { if (down && e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    e.stopImmediatePropagation(); if (e.ctrlKey || e.metaKey || e.altKey || e.code === 'Tab') return;
    const k = { Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Escape: 'back', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'left', ArrowDown: 'right' }[e.code]; if (!k) return;
    e.preventDefault(); if (!e.repeat) { down = true; key(k); }
  }, true);
  addEventListener('keyup', () => { down = false; }, true);
  function key(k) {
    if (k === 'back' || (playing && (k === 'ok' || k === 'start'))) return close();
    if (k === 'start') return start();
    if (k === 'ok') return document.activeElement === $('introSkip') ? close() : start();
    if (!playing) (k === 'left' || k === 'up' ? $('introGo') : $('introSkip')).focus();
  }
  addEventListener('hashchange', () => { if (/^#[A-Z]{5}$/i.test(location.hash)) close(); }); // une invitation passe avant
  const api = { key, done: null, mute(v) { silent = v; if (playing) film.muted = v; }, replay(v) { silent = v; if (open()) start(); }, get open() { return box.open; }, get playing() { return playing; } };
  if (!window.CAGE_MANUAL && window === window.top && !/^#[A-Z]{5}$/i.test(location.hash) && !seen() && !slow() && !matchMedia('(prefers-reduced-motion:reduce)').matches) open();
  return api;
})();
