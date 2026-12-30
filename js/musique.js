/* La musique des menus : une boucle jouée par de vrais instruments échantillonnés, préparée par outils/musique.
   Elle se tait dès qu'un match commence et reprend où elle en était au retour. */
const Musique = (() => {
  const VOL = 0.42, EDGE = 0.25; // le fichier déborde de la boucle de chaque côté : on boucle à l'intérieur, sans blanc
  let pack = null, buf = null, asked = false, voice = null, pos = 0, on = true, want = false;
  const add = p => { pack = p; };
  // Le fichier n'est chargé que si on doit l'entendre ; dans cage.html, il est déjà dans la page
  const fetchPack = () => pack ? Promise.resolve() : new Promise(done => {
    const l = document.querySelector('link[rel=musique]'), s = document.createElement('script'); if (!l) return done();
    s.src = l.href; s.onload = s.onerror = () => { s.remove(); done(); }; document.head.append(s);
  });
  async function load() {
    asked = true; await fetchPack(); const O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!pack || !O) { setTimeout(() => { asked = false; }, 20000); return; } // réseau coupé : on retente plus tard
    try { const raw = Uint8Array.from(atob(pack.mp3), c => c.charCodeAt(0)).buffer; buf = await new Promise((ok, no) => { const p = new O(2, 1, 32000).decodeAudioData(raw, ok, no); if (p && p.catch) p.catch(no); }); pack.mp3 = ''; } catch (e) { /* muet plutôt que bloqué */ }
  }
  // À chaque image : play = on est dans un menu
  function tick(play) {
    want = play && on && !document.hidden;
    if (!want) { if (voice) { pos = voice.stop(0.5); voice = null; } return; }
    if (voice) return;
    if (!buf) { if (!asked) load(); return; }
    voice = Audio2.loop(buf, VOL, EDGE, pack.len, pos);
  }
  // Onglet caché : plus d'images, donc on se tait tout de suite
  document.addEventListener('visibilitychange', () => { if (document.hidden) tick(false); });
  return { add, tick, set(v) { on = v; }, get on() { return !!voice; }, get at() { return voice ? voice.at() : pos; } };
})();
