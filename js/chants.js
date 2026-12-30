/* Les chants des supporters : chaque sélection a son cri, scandé avec des claquements de mains, et son air. Une foule de voix différentes, préparée d'avance par outils/chants.
   Jamais en boucle : un chant dure une dizaine de secondes, puis la tribune se tait un bon moment (GAP). Rien ici n'agit sur le match. */
const Chants = (() => {
  const GAP = [14, 26], FILES = { 'France': 'fr', 'Brésil': 'br', 'Pays-Bas': 'nl', 'Croatie': 'hr', 'Italie': 'it', 'Argentine': 'ar', 'Angleterre': 'en', 'Allemagne': 'de' }, rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- les enregistrements ---------- */
  const packs = {}, add = (name, p) => { packs[name] = p; };
  // Seuls les chants des deux équipes du match sont chargés ; dans cage.html, tout est déjà dans la page
  const fetchPack = name => packs[name] || !FILES[name] ? Promise.resolve(packs[name]) : new Promise(done => {
    const l = document.querySelector(`link[href*="js/chant-${FILES[name]}.js"]`), s = document.createElement('script'); if (!l) return done(null);
    s.src = l.href; s.onload = () => { s.remove(); done(packs[name]); }; s.onerror = () => { s.remove(); done(null); }; document.head.append(s);
  });
  async function open(r) {
    const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O || !r) return null;
    try { const raw = Uint8Array.from(atob(r.mp3), c => c.charCodeAt(0)).buffer, buf = await new Promise((ok, no) => { const p = new O(1, 1, 24000).decodeAudioData(raw, ok, no); if (p && p.catch) p.catch(no); }); return { buf, len: buf.duration - 0.8, bpm: r.bpm }; } catch (e) { return null; } // muet plutôt que bloqué
  }

  /* ---------- qui chante, et quand ---------- */
  let teams = [], songs = [null, null], ticket = 0, voice = null, side = -1, left = 0, bpm = 0, due = 0, next = null, on = true, last = ['', ''];
  const hush = (d = 0.3) => { if (voice) voice.stop(d); voice = null; side = -1; left = 0; };
  // Nouveau match : les chants des deux équipes se chargent pendant l'entrée des joueurs
  async function load(names) {
    hush(); next = null; due = rnd(7, 12); const mine = ++ticket, old = teams, had = songs; teams = names.slice(); songs = [null, null];
    for (const t of [0, 1]) {
      const k = old.indexOf(names[t]); if (k >= 0 && had[k] && had[k].air) { songs[t] = had[k]; continue; }
      const q = await fetchPack(names[t]); if (mine !== ticket) return; if (!q) continue; const got = {}; songs[t] = got;
      for (const kind of ['cry', 'air']) { const r = await open(q[kind]); if (mine !== ticket) return; got[kind] = r; }
    }
  }
  function sing(t, kind, vol) {
    const s = songs[t] && songs[t][kind]; if (!s) return false; hush();
    voice = Audio2.sing(s.buf, vol, t ? -0.45 : 0.45); if (!voice) return false; // l'équipe 0 a sa tribune à droite
    side = t; left = s.len; bpm = s.bpm; last[t] = kind; return true;
  }
  const plan = (t, kind, wait, vol) => { next = { t, kind, wait, vol }; };
  // Réagit aux évènements du match
  function event(e, m) {
    if (e.k === 'goal') { hush(); plan(e.team ? 1 : 0, 'air', 2.6, 0.62); } // la clameur d'abord, puis l'air du buteur
    else if (e.k === 'end') { hush(); plan(m.score[0] > m.score[1] ? 0 : 1, 'air', 2.8, 0.62); }
    else if (e.k === 'entry') plan(0, 'cry', 1.6, 0.42);
    else if (e.k === 'ready' && !voice && !next) plan(e.team ? 1 : 0, 'cry', 0.8, 0.42);
  }
  // À chaque image ; renvoie l'équipe qui chante, ou -1
  function tick(dt, m, b, live) {
    if (!on || !live) { if (voice) hush(); if (!live && m.phase !== 'over') next = null; return -1; }
    if (voice) { if ((left -= dt) <= 0) { voice = null; side = -1; due = rnd(...GAP); } return side; }
    if (next) { if ((next.wait -= dt) <= 0) { const q = next; next = null; if (!sing(q.t, q.kind, q.vol)) due = Math.min(due, 6); } return side; }
    if (m.phase !== 'play' || (due -= dt) > 0) return -1;
    // Au calme : plutôt l'équipe qui mène ou qui attaque. Le cri pousse vers le but ou relance ceux qui sont menés, l'air accompagne ceux qui mènent
    const gap = m.score[0] - m.score[1], push = b.x / (m.L / 2), t = Math.random() < Math.max(0.15, Math.min(0.85, 0.5 + gap * 0.12 + push * 0.3)) ? 0 : 1, lead = t ? -gap : gap, close = (t ? -push : push) > 0.45;
    const kind = close || lead < 0 ? 'cry' : last[t] === 'air' ? 'cry' : last[t] === 'cry' ? 'air' : Math.random() < 0.5 ? 'air' : 'cry';
    if (!sing(t, kind, 0.45)) due = 4; return side;
  }
  return { add, load, event, tick, set(v) { on = v; if (!v) { hush(); next = null; } }, get side() { return side; }, get bpm() { return bpm; }, song: (t, k) => songs[t] && songs[t][k], get ready() { return songs.every(s => s && s.cry && s.air); } };
})();
