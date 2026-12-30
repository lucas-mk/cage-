/* Les chants des supporters : chaque sélection a son cri, scandé avec des claquements de mains, et son air. Tout est synthétisé, aucun enregistrement.
   Jamais en boucle : un chant dure dix secondes au plus, puis la tribune se tait un bon moment (GAP). Rien ici n'agit sur le match. */
const Chants = (() => {
  const RATE = 24000, GAP = [14, 26], rnd = (a, b) => a + Math.random() * (b - a);
  /* Une syllabe : sons, note (do central = 60), durée en temps. Les sons s'écrivent une lettre chacun (VOWEL et CONS), « - » est un silence.
     clap et drum : temps où l'on frappe, comptés depuis le début. */
  const la = (notes, words = 'lo') => notes.map(([n, d], i) => n ? [Array.isArray(words) ? words[i % words.length] : words, n, d] : ['-', 0, d]);
  const thrice = (word, len, claps) => ({ notes: [0, 1, 2].flatMap(() => word), clap: [0, 1, 2].flatMap(k => claps.map(c => c + k * len)), drum: [0, 1, 2].flatMap(k => [k * len, k * len + 1]) });
  const every = (n, from = 0) => Array.from({ length: n - from }, (_, i) => i + from);
  const SONGS = {
    // Début de la Marseillaise (Rouget de Lisle, 1792)
    'France': { cry: { bpm: 138, ...thrice([['a', 55, 0.5], ['le', 57, 0.5], ['le', 57, 0.5], ['bl2', 55, 1.5], ['-', 0, 3]], 6, [3.5, 4, 4.5]) },
      air: { bpm: 112, notes: la([[50, 0.25], [50, 0.75], [50, 0.25], [55, 1], [55, 1], [57, 1], [57, 1], [62, 1.5], [59, 0.5], [55, 0.75], [55, 0.25], [59, 0.75], [55, 0.25], [52, 1], [60, 2], [57, 0.75], [54, 0.25], [55, 2]]), drum: every(15).map(i => i + 1.25) } },
    // Air composé pour le jeu, syncopé
    'Brésil': { cry: { bpm: 126, ...thrice([['bra', 55, 1], ['ziu', 57, 1.5], ['-', 0, 1.5]], 4, [2.5, 3, 3.5]) },
      air: { bpm: 124, notes: la([[59, 0.75], [57, 0.75], [55, 0.5], [57, 1], [52, 1], [55, 0.75], [57, 0.75], [59, 0.5], [57, 2], [59, 0.75], [57, 0.75], [55, 0.5], [57, 1], [52, 1], [50, 0.75], [52, 0.75], [54, 0.5], [55, 2]], ['o', 'le', 'la']), drum: every(8).flatMap(i => [i * 2, i * 2 + 1.5]), clap: every(8).map(i => i * 2 + 1) } },
    'Pays-Bas': { cry: { bpm: 126, ...thrice([['hO', 57, 1], ['lant', 54, 1.5], ['-', 0, 1.5]], 4, [2.5, 3, 3.5]) },
      air: { bpm: 164, notes: la([[50, 1], [50, 0.5], [54, 0.5], [57, 1], [57, 1], [62, 1.5], [59, 0.5], [57, 2], [59, 1], [57, 0.5], [55, 0.5], [54, 1], [55, 1], [52, 3], [0, 1], [50, 1], [50, 0.5], [54, 0.5], [57, 1], [57, 1], [59, 1], [57, 1], [55, 1], [52, 1], [50, 3]]), drum: every(13).map(i => i * 2) } },
    'Croatie': { cry: { bpm: 126, ...thrice([['hEr', 55, 0.5], ['vat', 57, 1], ['ska', 55, 1], ['-', 0, 1.5]], 4, [2.5, 3, 3.5]) },
      air: { bpm: 126, notes: la([[52, 1], [55, 1], [57, 1], [59, 1], [60, 1], [59, 0.5], [57, 0.5], [59, 2], [57, 1], [57, 0.5], [59, 0.5], [57, 1], [55, 1], [54, 1], [55, 0.5], [54, 0.5], [52, 3]]), drum: every(16), clap: every(8).map(i => i * 2 + 1) } },
    // « La donna è mobile » (Verdi, 1851), un temps = une croche
    'Italie': { cry: { bpm: 126, ...thrice([['i', 55, 0.5], ['ta', 57, 1], ['lia', 55, 1], ['-', 0, 1.5]], 4, [2.5, 3, 3.5]) },
      air: { bpm: 236, notes: la([0, 1].flatMap(k => [[54, 1], [54, 1], [54, 1], [57, 1.5], [55, 0.5], [52, 1], [52, 1], [52, 1], [52, 1], [55, 1.5], [54, 0.5], k ? [50, 4] : [50, 1]]), 'la'), drum: every(8).map(i => i * 3) } },
    'Argentine': { cry: { bpm: 132, ...thrice([['ar', 55, 0.5], ['hEn', 55, 0.5], ['ti', 58, 1], ['na', 55, 1], ['-', 0, 1]], 4, [3, 3.5]) },
      air: { bpm: 150, notes: la([[50, 0.5], [55, 0.5], [55, 0.5], [57, 0.5], [59, 1], [59, 1], [57, 0.5], [55, 0.5], [57, 1], [52, 2], [50, 0.5], [54, 0.5], [54, 0.5], [55, 0.5], [57, 1], [57, 1], [55, 0.5], [54, 0.5], [55, 1], [59, 2], [62, 1], [60, 0.5], [59, 0.5], [57, 1], [54, 1], [55, 3]], ['o', 'lo', 'lo']), drum: every(23), clap: every(11).map(i => i * 2 + 1) } },
    // « When the Saints Go Marching In » (traditionnel)
    'Angleterre': { cry: { bpm: 126, ...thrice([['in', 57, 1], ['glEnt', 54, 1.5], ['-', 0, 1.5]], 4, [2.5, 3, 3.5]) },
      air: { bpm: 200, notes: la([[50, 1], [54, 1], [55, 1], [57, 4], [0, 1], [50, 1], [54, 1], [55, 1], [57, 4], [0, 1], [50, 1], [54, 1], [55, 1], [57, 2], [54, 2], [50, 2], [54, 2], [52, 5]]), drum: every(15).map(i => i * 2 + 3), clap: every(14).map(i => i * 2 + 4) } },
    // « Hymne à la joie » (Beethoven, 1824)
    'Allemagne': { cry: { bpm: 126, ...thrice([['dOiS', 57, 1], ['lant', 54, 1.5], ['-', 0, 1.5]], 4, [2.5, 3, 3.5]) },
      air: { bpm: 144, notes: la([[54, 1], [54, 1], [55, 1], [57, 1], [57, 1], [55, 1], [54, 1], [52, 1], [50, 1], [50, 1], [52, 1], [54, 1], [52, 1.5], [50, 0.5], [50, 3]]), drum: every(16) } }
  };

  /* ---------- la voix de la foule ---------- */
  // Voyelles : trois résonances de la bouche. Consonnes : g = voix qui passe, m = bouche, n = bruit [hauteur, volume], d = durée
  const VOWEL = { a: [730, 1250, 2600], e: [430, 1950, 2600], E: [580, 1750, 2500], i: [300, 2200, 2950], o: [430, 820, 2500], O: [600, 950, 2500], u: [320, 780, 2300], 2: [390, 1450, 2350] };
  const CONS = {
    l: { d: 0.06, g: 0.3, m: [350, 1150, 2600] }, n: { d: 0.07, g: 0.28, m: [270, 1050, 2200] }, r: { d: 0.05, g: 0.25, m: [450, 1200, 1700] },
    b: { d: 0.05, g: 0.04, m: [250, 750, 2200] }, d: { d: 0.05, g: 0.04, m: [280, 1700, 2600], n: [3600, 0.25] }, g: { d: 0.05, g: 0.04, m: [260, 1900, 2400], n: [1900, 0.25] },
    t: { d: 0.06, g: 0, n: [4200, 0.7] }, k: { d: 0.06, g: 0, n: [1900, 0.7] }, s: { d: 0.1, g: 0, n: [6000, 0.8] }, S: { d: 0.11, g: 0, n: [2900, 0.9] }, z: { d: 0.08, g: 0.15, n: [5600, 0.4] },
    h: { d: 0.07, g: 0, n: [1300, 0.45] }, v: { d: 0.06, g: 0.2, m: [280, 1000, 2300], n: [2600, 0.12] }
  };
  // Rangs de la tribune : taille de la bouche, octave, retard
  const ROWS = [[1, 0, 0], [0.95, 0, 0.03], [1.05, 0, 0.055], [0.98, 0, 0.02], [1.17, 12, 0.04], [1.24, 12, 0.01]];
  const EACH = 6, LEAD = 0.25, TAIL = 0.7, hz = n => 440 * Math.pow(2, (n - 69) / 12);

  function render(song) {
    const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O) return Promise.resolve(null);
    const beat = 60 / song.bpm, len = song.notes.reduce((s, q) => s + q[2], 0) * beat;
    try {
      const oc = new O(1, Math.ceil((LEAD + len + TAIL) * RATE), RATE), hiss = oc.createBuffer(1, RATE * 2, RATE), hd = hiss.getChannelData(0); for (let i = 0; i < hd.length; i++) hd[i] = Math.random() * 2 - 1;
      // La distance : aigus rognés et quelques échos rapprochés, qui fondent les voix en une foule
      const far = oc.createBiquadFilter(); far.type = 'lowpass'; far.frequency.value = 3600; far.Q.value = 0.4; far.connect(oc.destination);
      const mix = oc.createGain(); mix.connect(far); for (const [t, v] of [[0.027, 0.55], [0.049, 0.4], [0.083, 0.28]]) { const d = oc.createDelay(0.2), g = oc.createGain(); d.delayTime.value = t; g.gain.value = v; mix.connect(d); d.connect(g); g.connect(far); }
      for (const [size, up, late] of ROWS) {
        const mouth = oc.createGain(), wind = oc.createGain(), air = oc.createBufferSource(), breath = oc.createGain(), airF = oc.createBiquadFilter(), F = [0, 1, 2].map(i => { const f = oc.createBiquadFilter(), g = oc.createGain(); f.type = 'bandpass'; f.Q.value = [6, 9, 9][i]; f.frequency.value = [500, 1400, 2500][i]; g.gain.value = [1, 0.7, 0.35][i]; mouth.connect(f); f.connect(g); g.connect(mix); return f; });
        mouth.gain.value = 0; wind.gain.value = 0; airF.type = 'bandpass'; airF.Q.value = 1.2; air.buffer = hiss; air.loop = true; air.connect(airF); airF.connect(wind); wind.connect(mix); breath.gain.value = 0.5; air.connect(breath); breath.connect(mouth); air.start(0, rnd(0, 1.5));
        const V = Array.from({ length: EACH }, () => { const o = oc.createOscillator(), g = oc.createGain(); o.type = 'sawtooth'; o.detune.value = rnd(-24, 24); g.gain.value = rnd(0.5, 1) * (up ? 0.6 : 1) / EACH; o.connect(g); g.connect(mouth); o.start(); return { p: o.frequency, lag: rnd(0, 0.045), off: rnd(0.994, 1.006) }; });
        const shape = (m, t, k) => F.forEach((f, i) => f.frequency.setTargetAtTime(m[i] * size, t, k));
        const say = (c, t) => { const q = CONS[c]; mouth.gain.setTargetAtTime(q.g, t, 0.012); if (q.m) shape(q.m, t, 0.015); if (q.n) { airF.frequency.setValueAtTime(q.n[0], t); wind.gain.setTargetAtTime(q.n[1] * 0.35, t + (q.g ? 0 : q.d * 0.35), 0.008); wind.gain.setTargetAtTime(0, t + q.d, 0.012); } };
        let at = LEAD + late;
        for (const [word, note, d] of song.notes) {
          const s = d * beat; if (word === '-') { at += s; continue; }
          const w = [...word], a = w.findIndex(c => VOWEL[c]), z = w.length - [...w].reverse().findIndex(c => VOWEL[c]), on = w.slice(0, a), vow = w.slice(a, z), off = w.slice(z);
          let t = at - on.reduce((q, c) => q + CONS[c].d, 0); for (const c of on) { say(c, t); t += CONS[c].d; }
          const tail = off.reduce((q, c) => q + CONS[c].d, 0), end = at + s - Math.min(0.09, s * 0.25) - tail;
          if (!on.length) mouth.gain.setTargetAtTime(0.25, at - 0.03, 0.015); // deux voyelles de suite : la voix se reprend
          vow.forEach((c, i) => shape(VOWEL[c], at + i * Math.min(0.14, s * 0.4), 0.022));
          mouth.gain.setTargetAtTime(1, at, 0.02); mouth.gain.setTargetAtTime(0.72, at + 0.12, 0.2);
          t = end; for (const c of off) { say(c, t); t += CONS[c].d; } mouth.gain.setTargetAtTime(0, t, 0.035);
          // Chacun attrape la note un peu par-dessous, à son moment
          for (const v of V) { const f = hz(note + up) * v.off; v.p.setTargetAtTime(f * rnd(0.955, 0.985), at + v.lag - 0.05, 0.012); v.p.setTargetAtTime(f, at + v.lag + 0.03, 0.03); v.p.setTargetAtTime(f * 0.97, Math.max(at + v.lag + 0.06, end), 0.08); }
          at += s;
        }
      }
      return new Promise(done => { oc.oncomplete = e => done({ buf: hands(e.renderedBuffer, song, beat), len: LEAD + len, lead: LEAD, bpm: song.bpm }); const p = oc.startRendering(); if (p && p.catch) p.catch(() => done(null)); });
    } catch (e) { return Promise.resolve(null); }
  }
  // Voix au même niveau pour tous les chants, puis mains et grosse caisse par-dessus
  function hands(b, song, beat) {
    const d = b.getChannelData(0); let s = 0, n = 0; for (const v of d) if (Math.abs(v) > 1e-4) { s += v * v; n++; } const k = 0.17 / (Math.sqrt(s / (n || 1)) || 1); for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * k);
    for (const c of song.clap || []) for (let i = 0; i < 26; i++) {
      const at = Math.floor((LEAD + c * beat + 0.02 + rnd(0, 0.045)) * RATE), w = 2 * Math.PI * rnd(900, 2000) / RATE, r = 0.965, v = rnd(0.3, 1) * 0.07; let y1 = 0, y2 = 0;
      for (let j = 0; j < 0.03 * RATE && at + j < d.length; j++) { const y = (Math.random() * 2 - 1) * Math.exp(-j / (0.004 * RATE)) + 2 * r * Math.cos(w) * y1 - r * r * y2; y2 = y1; y1 = y; d[at + j] += y * v; }
    }
    for (const c of song.drum || []) { const at = Math.floor((LEAD + c * beat + 0.02) * RATE); let ph = 0; for (let j = 0; j < 0.28 * RATE && at + j < d.length; j++) { const t = j / RATE; ph += 2 * Math.PI * (62 + 70 * Math.exp(-t * 38)) / RATE; d[at + j] += Math.sin(ph) * Math.exp(-t * 14) * Math.min(1, t * 300) * 0.3; } }
    return b;
  }

  /* ---------- qui chante, et quand ---------- */
  let teams = [], songs = [null, null], ticket = 0, voice = null, side = -1, left = 0, bpm = 0, due = 0, next = null, on = true, last = ['', ''];
  const hush = (d = 0.3) => { if (voice) voice.stop(d); voice = null; side = -1; left = 0; };
  // Nouveau match : les chants des deux équipes se préparent hors du fil principal, l'un après l'autre
  async function load(names) {
    hush(); next = null; due = rnd(7, 12); const mine = ++ticket, old = teams, had = songs; teams = names.slice(); songs = [null, null];
    for (const t of [0, 1]) {
      const k = old.indexOf(names[t]); if (k >= 0 && had[k] && had[k].air) { songs[t] = had[k]; continue; }
      const q = SONGS[names[t]]; if (!q) continue; const got = {}; songs[t] = got;
      for (const kind of ['cry', 'air']) { const r = await render(q[kind]); if (mine !== ticket) return; got[kind] = r; }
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
  function tick(dt, m, b, open) {
    if (!on || !open) { if (voice) hush(); if (!open && m.phase !== 'over') next = null; return -1; }
    if (voice) { if ((left -= dt) <= 0) { voice = null; side = -1; due = rnd(...GAP); } return side; }
    if (next) { if ((next.wait -= dt) <= 0) { const q = next; next = null; if (!sing(q.t, q.kind, q.vol)) due = Math.min(due, 6); } return side; }
    if (m.phase !== 'play' || (due -= dt) > 0) return -1;
    // Au calme : plutôt l'équipe qui mène ou qui attaque. Le cri pousse vers le but ou relance ceux qui sont menés, l'air accompagne ceux qui mènent
    const gap = m.score[0] - m.score[1], push = b.x / (m.L / 2), t = Math.random() < Math.max(0.15, Math.min(0.85, 0.5 + gap * 0.12 + push * 0.3)) ? 0 : 1, lead = t ? -gap : gap, close = (t ? -push : push) > 0.45;
    const kind = close || lead < 0 ? 'cry' : last[t] === 'air' ? 'cry' : last[t] === 'cry' ? 'air' : Math.random() < 0.5 ? 'air' : 'cry';
    if (!sing(t, kind, 0.45)) due = 4; return side;
  }
  return { SONGS, render, load, event, tick, set(v) { on = v; if (!v) { hush(); next = null; } }, get side() { return side; }, get bpm() { return bpm; }, get ready() { return songs.every(s => s && s.cry && s.air); } };
})();
