/* La musique des menus : trois morceaux en alternance, joués par de vrais instruments échantillonnés et préparés par outils/musique.
   Elle se tait dès qu'un match commence ; au retour, on passe au morceau suivant. */
const Musique = (() => {
  const VOL = 0.42, EDGE = 0.25, NAMES = ['samba', 'funk', 'arcade'], GAP = 0.7; // le fichier déborde du morceau de chaque côté
  const packs = {}, bufs = {}, asked = {};
  let cur = Math.floor(Math.random() * NAMES.length), voice = null, pos = 0, on = true, due = 0;
  const add = (name, p) => { packs[name] = p; }, after = () => NAMES[(cur + 1) % NAMES.length];
  // Un morceau n'est chargé que juste avant son tour ; dans cage.html, tout est déjà dans la page
  const fetchPack = name => packs[name] ? Promise.resolve() : new Promise(done => {
    const l = document.querySelector(`link[href*="js/musique-${name}.js"]`), s = document.createElement('script'); if (!l) return done();
    s.src = l.href; s.onload = s.onerror = () => { s.remove(); done(); }; document.head.append(s);
  });
  async function load(name) {
    if (bufs[name] || asked[name]) return; asked[name] = true; await fetchPack(name); const p = packs[name], O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!p || !O) { setTimeout(() => { asked[name] = false; }, 20000); return; } // réseau coupé : on retente plus tard
    try { const raw = Uint8Array.from(atob(p.mp3), c => c.charCodeAt(0)).buffer; bufs[name] = await new Promise((ok, no) => { const q = new O(2, 1, 32000).decodeAudioData(raw, ok, no); if (q && q.catch) q.catch(no); }); asked[name] = false; } catch (e) { /* muet plutôt que bloqué */ }
  }
  const next = () => { delete bufs[NAMES[cur]]; cur = (cur + 1) % NAMES.length; pos = 0; }; // le morceau joué rend sa mémoire
  // À chaque image : play = on est dans un menu
  function tick(play) {
    if (!play || !on || document.hidden) { if (voice) { pos = voice.stop(0.5); voice = null; } if (!play && pos) next(); return; }
    const name = NAMES[cur];
    if (voice) { if (voice.at() < packs[name].len) return; voice = null; next(); due = performance.now() + GAP * 1000; return; } // fini : il s'éteint seul sur son dernier temps
    if (!bufs[name]) return load(name);
    if (performance.now() < due) return;
    voice = Audio2.music(bufs[name], VOL, EDGE, packs[name].len, pos); if (voice) load(after());
  }
  // Onglet caché : plus d'images, donc on se tait tout de suite
  document.addEventListener('visibilitychange', () => { if (document.hidden && voice) { pos = voice.stop(0.5); voice = null; } });
  return { add, tick, set(v) { on = v; }, get on() { return !!voice; }, get at() { return voice ? voice.at() : pos; }, get name() { return NAMES[cur]; }, skip(s) { if (voice) { voice.stop(0.1); voice = null; pos = packs[NAMES[cur]].len - s; } } };
})();
