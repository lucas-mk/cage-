/* L'introduction : la vidéo part toute seule à la première visite, par-dessus le jeu qui se prépare derrière. Chargé avant le reste pour s'afficher tout de suite.
   Aucun bouton : un appui n'importe où met le son et le plein écran si le navigateur les bloquait, le suivant passe la vidéo et arrête son téléchargement. */
window.Intro = (() => {
  const $ = id => document.getElementById(id), box = $('intro'), msg = $('introMsg'), film = box.querySelector('video'), KEY = 'cage-intro', WAIT = 10000;
  let timer = 0, fade = 0, silent = false, blocked = false, full = false, down = false;
  const finger = matchMedia('(pointer:coarse)').matches; if (finger) document.body.classList.add('lying');
  const seen = () => { try { return !!localStorage.getItem(KEY); } catch (e) { return true; } }; // sans mémoire, elle reviendrait à chaque visite
  const slow = () => { const c = navigator.connection; return !!c && (c.saveData || (c.effectiveType && c.effectiveType !== '4g') || c.downlink < 2.5); };
  const say = (t, ms) => { clearTimeout(fade); msg.textContent = t; msg.classList.remove('off'); if (ms) fade = setTimeout(() => msg.classList.add('off'), ms); };
  const tip = () => say(blocked ? 'Appuie pour le son' : 'Appuie pour passer', 5000);
  function open(gesture) {
    if (!box.hidden) return;
    box.hidden = false; blocked = false; say('Chargement…'); if (gesture) wide();
    film.muted = silent; film.src = film.dataset.src; watch();
    film.play().catch(mute);
  }
  // Son refusé avant un premier appui : la vidéo part quand même, muette
  function mute(e) { if (box.hidden || e.name === 'AbortError') return; if (e.name !== 'NotAllowedError' || film.muted) return close(); film.muted = blocked = true; film.play().catch(e => { if (e.name !== 'AbortError') close(); }); }
  // Le vrai plein écran demande un geste. Au doigt il reste pour le jeu, à la souris il s'arrête avec la vidéo
  function wide() {
    const d = document, r = d.documentElement; if (d.fullscreenElement || !r.requestFullscreen) return;
    r.requestFullscreen({ navigationUI: 'hide' }).then(() => { if (box.hidden && !finger) return d.exitFullscreen(); full = true; const o = screen.orientation; if (finger && o && o.lock) return o.lock('landscape'); }).catch(() => {});
  }
  function press() {
    if (!blocked || silent) return close();
    blocked = false; wide(); film.muted = false; tip();
    film.play().catch(() => { if (!box.hidden) { film.muted = true; film.play().catch(close); } }); // une manette n'autorise pas toujours le son
  }
  // La vidéo n'avance plus depuis dix secondes : le jeu n'attend pas
  function watch() { clearTimeout(timer); timer = setTimeout(close, WAIT); }
  function close() {
    if (box.hidden) return;
    clearTimeout(timer); clearTimeout(fade); box.hidden = true;
    film.pause(); film.removeAttribute('src'); film.load();
    if (full && !finger && document.fullscreenElement) document.exitFullscreen().catch(() => {}); full = false;
    try { localStorage.setItem(KEY, '1'); } catch (e) { /* tant pis */ }
    if (api.done) api.done();
  }
  film.addEventListener('timeupdate', () => { if (box.hidden) return; watch(); if (msg.textContent === 'Chargement…' && film.currentTime > 0) tip(); });
  film.addEventListener('waiting', () => { if (!box.hidden) say('Chargement…'); });
  film.addEventListener('ended', close); film.addEventListener('error', () => { if (film.hasAttribute('src')) close(); });
  box.addEventListener('click', press);
  // Onglet caché : la vidéo attend le retour
  document.addEventListener('visibilitychange', () => { if (box.hidden) return; if (document.hidden) { film.pause(); clearTimeout(timer); } else { watch(); film.play().catch(() => {}); } });
  // Le clavier ne commande que l'introduction ; la touche qui la ferme ne valide rien dans le menu
  addEventListener('keydown', e => {
    if (box.hidden) { if (down && e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    e.stopImmediatePropagation(); if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = { Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Escape: 'back' }[e.code]; if (k || e.code === 'Tab') e.preventDefault();
    if (k && !e.repeat) { down = true; key(k); }
  }, true);
  addEventListener('keyup', () => { down = false; }, true);
  function key(k) { if (k === 'back' || k === 'start') close(); else if (k === 'ok') press(); }
  addEventListener('hashchange', () => { if (/^#[A-Z]{5}$/i.test(location.hash)) close(); }); // une invitation passe avant
  const api = { key, done: null, mute(v) { silent = v; if (v && !box.hidden) { film.muted = true; if (blocked) { blocked = false; tip(); } } }, replay(v) { silent = v; open(true); }, get open() { return !box.hidden; } };
  if (!window.CAGE_MANUAL && window === window.top && !/^#[A-Z]{5}$/i.test(location.hash) && !seen() && !slow() && !matchMedia('(prefers-reduced-motion:reduce)').matches) open();
  return api;
})();
