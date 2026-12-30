/* Tous les sons sont synthétisés, aucun fichier à charger. */
const Audio2 = (() => {
  const VOL = 0.66, rnd = (a, b) => a + Math.random() * (b - a), num = (v, a, b) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : a; };
  let ac, out, dry, wet, noise, crowdGain, muted = false, to = null, now = 0;
  const buf = {}, last = {};

  /* ---------- mise en route ---------- */
  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C(); out = ac.createGain(); out.gain.value = muted ? 0 : VOL;
    // Le compresseur garde les gros moments (but, super frappe) puissants sans saturer
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 8; lim.attack.value = 0.002; lim.release.value = 0.16;
    dry = ac.createGain(); dry.connect(lim); lim.connect(out); out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Écho court du stade
    const n = Math.floor(ac.sampleRate * 0.9), ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const k = i / n; lp += (Math.random() * 2 - 1 - lp) * (0.5 - 0.35 * k); q[i] = i < ac.sampleRate * 0.018 ? 0 : lp * Math.pow(1 - k, 3); } }
    wet = ac.createConvolver(); wet.buffer = ir; const wg = ac.createGain(); wg.gain.value = 0.5; wet.connect(wg); wg.connect(dry);
    // Fond du public : un souffle lointain, sans voix. Les voix en boucle fatiguaient l'oreille
    const far = ac.createBufferSource(), tone = ac.createBiquadFilter(); far.buffer = noise; far.loop = true; tone.type = 'bandpass'; tone.frequency.value = 620; tone.Q.value = 0.5;
    crowdGain = ac.createGain(); crowdGain.gain.value = 0; far.connect(tone); tone.connect(crowdGain); crowdGain.connect(dry); far.start();
    buf.applause = applause(3, 420); buf.clap = applause(0.3, 16);
    // Les voix des réactions se préparent hors du fil principal, sans saccade
    voices(3.6, 34, roar).then(b => { buf.roar = b; }); voices(1.7, 26, ooh).then(b => { buf.ooh = b; });
  }

  /* ---------- le public ---------- */
  const VOWEL = { a: [[720, 1], [1250, 0.6], [2700, 0.25]], o: [[430, 1], [820, 0.5], [2400, 0.08]], e: [[480, 1], [1750, 0.4], [2500, 0.2]] };
  function voices(dur, n, sing) {
    const O = window.OfflineAudioContext || window.webkitOfflineAudioContext, rate = 24000; if (!O) return Promise.resolve(null);
    try {
      const oc = new O(1, Math.floor(dur * rate), rate), mouths = {};
      for (const k in VOWEL) { const g = mouths[k] = oc.createGain(); for (const [f, v] of VOWEL[k]) { const b = oc.createBiquadFilter(), q = oc.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 5; q.gain.value = v; g.connect(b); b.connect(q); q.connect(oc.destination); } }
      for (let i = 0; i < n; i++) {
        const o = oc.createOscillator(), g = oc.createGain(), f = i % 3 ? rnd(105, 190) : rnd(210, 330); o.type = 'sawtooth'; g.gain.value = 0;
        o.connect(g); g.connect(mouths[sing(o.frequency, g.gain, f, dur, i)]); o.start();
      }
      return new Promise(done => { oc.oncomplete = e => done(level(e.renderedBuffer)); const p = oc.startRendering(); if (p && p.catch) p.catch(() => done(null)); });
    } catch (e) { return Promise.resolve(null); }
  }
  function level(b) { const d = b.getChannelData(0); let s = 0; for (const v of d) s += v * v; const k = 0.16 / (Math.sqrt(s / d.length) || 1); for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * k); return b; }
  function roar(f, g, f0, dur, i) {
    const t = rnd(0, 0.28), end = rnd(1.5, dur - 0.7), hi = f0 * rnd(1.7, 2.2);
    f.setValueAtTime(f0 * 1.2, 0); f.setTargetAtTime(hi, t, 0.09); for (let q = t + 0.4; q < end; q += 0.15) f.setTargetAtTime(hi * rnd(0.94, 1.05), q, 0.05); f.setTargetAtTime(f0, end, 0.4);
    g.setTargetAtTime(rnd(0.6, 1), t, 0.05); g.setTargetAtTime(0, end, 0.22); return i % 4 ? 'a' : 'e';
  }
  function ooh(f, g, f0, dur) {
    const t = rnd(0, 0.12); f.setValueAtTime(f0 * 1.25, 0); f.setTargetAtTime(f0 * 1.75, t, 0.1); f.setTargetAtTime(f0 * 0.95, t + 0.4, 0.35);
    g.setTargetAtTime(1, t, 0.05); g.setTargetAtTime(0, rnd(0.7, 0.95), 0.18); return 'o';
  }
  // Des mains qui claquent : n claquements répartis sur la durée, ou groupés s'il est court
  function applause(dur, n) {
    const rate = ac.sampleRate, b = ac.createBuffer(1, Math.floor(dur * rate), rate), d = b.getChannelData(0), short = dur < 1;
    for (let i = 0; i < n; i++) {
      const at = Math.floor((short ? rnd(0, 0.035) : Math.pow(Math.random(), 1.3) * (dur - 0.1)) * rate), w = 2 * Math.PI * rnd(900, 2100) / rate, r = 0.975, v = rnd(0.3, 1) * (short ? 0.05 : 0.04); let y1 = 0, y2 = 0;
      for (let j = 0; j < 0.03 * rate && at + j < d.length; j++) { const x = (Math.random() * 2 - 1) * Math.exp(-j / (0.004 * rate)), y = x + 2 * r * Math.cos(w) * y1 - r * r * y2; y2 = y1; y1 = y; d[at + j] += y * v * (short ? 1 : 1 - at / d.length); }
    }
    return b;
  }

  /* ---------- briques sonores : v = volume, d = durée, at = retard ---------- */
  const env = (v, a, d, at) => { const g = ac.createGain(), t = now + at; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(to); return g; };
  const tone = (type, f0, f1, v, d, at = 0, a = 0.003) => { const o = ac.createOscillator(), t = now + at; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(env(v, a, d, at)); o.start(t); o.stop(t + a + d + 0.02); };
  const hiss = (f, q, v, d, at = 0, f1 = f, a = 0.003, type = 'bandpass') => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), t = now + at; s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f1, t + a + d); s.connect(b); b.connect(env(v, a, d, at)); s.start(t, Math.random() * 2); s.stop(t + a + d + 0.02); };
  const modes = (list, k, v, d, at = 0) => list.forEach(([f, g, l]) => tone('sine', f * k, f * k * 0.995, v * g, d * l, at)); // objet frappé : plusieurs résonances
  const sample = (b, v, at = 0, rate = 1) => { if (!b) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(to); s.start(now + at); };
  const METAL = [[523, 1, 1], [1190, 0.6, 0.8], [1873, 0.45, 0.55], [2790, 0.25, 0.35]], WOOD = [[190, 1, 1], [410, 0.6, 0.6], [735, 0.35, 0.4]];
  const roarOr = (v, at = 0, rate = 1) => buf.roar ? sample(buf.roar, v, at, rate * rnd(0.97, 1.03)) : hiss(800, 0.4, v * 0.5, 2.4, at);
  const sigh = (v, at = 0) => buf.ooh ? sample(buf.ooh, v, at, rnd(0.96, 1.05)) : hiss(500, 0.6, v * 0.4, 0.9, at);
  const planks = (n, v, from, span) => { for (let i = 0; i < n; i++) modes(WOOD, rnd(1.2, 2.6), v * rnd(0.4, 1), 0.07, from + span * (i + Math.random()) / n); };
  function whistle(n) { // sifflet à bille : deux sons voisins, hachés par la bille
    for (let i = 0, at = 0; i < n; i++) {
      const long = i === n - 1, d = long ? 0.55 : 0.15, t = now + at, g = ac.createGain(), trill = ac.createOscillator(), depth = ac.createGain(), shake = ac.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.11, t + 0.012); g.gain.setValueAtTime(0.11, t + d - 0.05); g.gain.linearRampToValueAtTime(0, t + d); g.connect(to);
      trill.frequency.value = 32; depth.gain.value = 90; trill.connect(depth); shake.gain.value = 0.6; const am = ac.createGain(); am.gain.value = 0.35; trill.connect(am); am.connect(shake.gain); shake.connect(g); trill.start(t); trill.stop(t + d);
      for (const f of [2480, 2710]) { const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = f; depth.connect(o.frequency); o.connect(shake); o.start(t); o.stop(t + d); }
      hiss(2600, 3, 0.06, d, at); at += d + 0.08;
    }
  }
  // Corne du gyrophare, comme au hockey
  const horn = (v, d) => { for (const f of [155, 156.6, 196, 233.5]) { const o = ac.createOscillator(), b = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.94, now); o.frequency.exponentialRampToValueAtTime(f, now + 0.09); b.type = 'lowpass'; b.frequency.value = 1100; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(v, now + 0.05); g.gain.setValueAtTime(v, now + d - 0.12); g.gain.linearRampToValueAtTime(0, now + d); o.connect(b); b.connect(g); g.connect(to); o.start(now); o.stop(now + d); } };

  /* ---------- les sons du jeu ---------- */
  const FX = {
    kick: e => { const p = num(e.p, 0, 1), k = rnd(0.94, 1.07); tone('sine', 185 * k, 55, 0.42 + p * 0.4, 0.1); tone('triangle', 460 * k, 190, 0.14, 0.03); hiss(2100 * k, 0.9, 0.16 + p * 0.1, 0.035); },
    shot: e => {
      const p = num(e.p, 0, 1), k = rnd(0.95, 1.05); tone('sine', 240 * k, 40, 1, 0.2); tone('triangle', 620 * k, 150, 0.3, 0.05); hiss(1700, 0.7, 0.4 + p * 0.3, 0.06); hiss(500, 0.9, 0.08 + p * 0.2, 0.3, 0.03, 2200, 0.05);
      if (e.o) { tone('sine', 480, 1250, 0.1, 0.5, 0.08, 0.05); sigh(0.4, 0.45); } // surdosé : le ballon s'envole
    },
    touch: () => { tone('sine', 165 * rnd(0.92, 1.1), 75, 0.18, 0.05); hiss(1500, 1, 0.05, 0.025); },
    bounce: e => { const v = num(e.v, 0, 20); tone('sine', 150 * rnd(0.94, 1.06), 62, Math.min(0.34, v * 0.055), 0.08); hiss(900, 0.8, Math.min(0.1, v * 0.014), 0.04); },
    wall: e => { const v = num(e.v, 0, 40), g = Math.min(0.55, 0.08 + v * 0.022), k = rnd(0.92, 1.08); modes(WOOD, k, g, 0.2); hiss(520, 0.9, g * 0.7, 0.08); if (v > 9) planks(3, g * 0.3, 0.04, 0.16); },
    ref: e => { const v = num(e.v, 0, 20); tone('sine', 190, 70, Math.min(0.4, 0.1 + v * 0.03), 0.09); setTimeout(() => tone('triangle', 420, 250, 0.1, 0.14), 40); }, // « ouf »
    post: () => { modes(METAL, rnd(0.97, 1.03), 0.4, 1.3); tone('sine', 150, 60, 0.5, 0.1); hiss(3200, 0.8, 0.25, 0.03); sigh(0.65, 0.12); },
    far: () => { tone('square', 233, 220, 0.12, 0.14); tone('square', 175, 165, 0.12, 0.25, 0.16); },
    slide: () => { hiss(1500, 0.7, 0.5, 0.42, 0, 420, 0.02); tone('sine', 110, 55, 0.2, 0.1); },
    step: () => hiss(500, 0.7, 0.12, 0.1),
    run: e => { const v = num(e.v, 0, 12); hiss(rnd(300, 430), 0.8, 0.02 + v * 0.0055, 0.045); tone('sine', 95, 55, 0.012 * v, 0.04); },
    tackle: () => { tone('sine', 135, 42, 0.65, 0.13); hiss(800, 0.6, 0.35, 0.08); modes(WOOD, 1.7, 0.16, 0.06); },
    trip: () => { tone('sine', 135, 42, 0.65, 0.13); hiss(800, 0.6, 0.35, 0.08); modes(WOOD, 1.7, 0.16, 0.06); },
    boom: () => { // le joueur éclate en cubes, qui retombent, puis se reconstruit
      tone('sine', 190, 38, 0.8, 0.26); hiss(1400, 0.5, 0.6, 0.22, 0, 350); planks(9, 0.17, 0.16, 0.5);
      for (let i = 0; i < 6; i++) tone('triangle', 260 + i * 95, 300 + i * 100, 0.12, 0.05, 0.95 + i * 0.065);
    },
    emo: e => { const f = 440 + num(e.e, 1, 6) * 65; tone('triangle', f, f * 1.5, 0.18, 0.07); tone('triangle', f * 1.5, f * 1.52, 0.14, 0.09, 0.075); },
    super: () => { tone('sine', 130, 30, 1, 0.55); tone('sawtooth', 90, 1100, 0.28, 0.4); hiss(400, 0.5, 0.75, 0.75, 0, 4200, 0.02); tone('sine', 60, 34, 0.6, 0.7, 0.08); roarOr(0.35, 0.15, 1.1); },
    ready: () => [523, 659, 784, 1047].forEach((f, i) => { tone('triangle', f, f, 0.18, 0.16, i * 0.075); tone('sine', f * 2, f * 2, 0.05, 0.25, i * 0.075); }),
    crack: () => { hiss(1300, 0.6, 0.45, 0.09); modes(WOOD, 1.4, 0.4, 0.14); planks(4, 0.22, 0.03, 0.18); },
    break: e => { const s = e.s ? 0.6 : 1; tone('sine', 120 / s, 34, 0.9 * s, 0.32); hiss(900, 0.4, 0.8 * s, 0.35, 0, 260); modes(WOOD, 1, 0.5 * s, 0.25); planks(e.s ? 6 : 12, 0.3, 0.05, 0.75); },
    fans: () => { tone('sine', 175, 70, 0.45, 0.1); hiss(1500, 0.8, 0.3, 0.04); roarOr(0.45, 0.02, 1.15); },
    flare: () => { hiss(2600, 0.8, 0.2, 0.09); hiss(3600, 0.6, 0.075, 1.5, 0.05, 1900, 0.08); }, // fumigène : un craquement, puis un souffle qui s'éteint
    entry: () => { roarOr(0.45, 0.1); sample(buf.applause, 0.7, 0.3); },
    save: () => { tone('sine', 180, 55, 0.7, 0.14); hiss(1100, 0.7, 0.45, 0.06); sigh(0.55, 0.1); sample(buf.applause, 0.35, 0.5); },
    skill: () => { hiss(900, 1.2, 0.4, 0.17, 0, 3400, 0.03); tone('sine', 520, 980, 0.05, 0.12); },
    panic: () => [0, 90].forEach((t, i) => setTimeout(() => tone('triangle', 520 + i * 160, 980 + i * 160, 0.12, 0.08), t)),
    call: () => { tone('sine', 640, 900, 0.12, 0.09); tone('sine', 900, 900, 0.09, 0.1, 0.1); },
    jump: () => { tone('sine', 190, 520, 0.14, 0.2); hiss(600, 0.8, 0.14, 0.22, 0, 1700, 0.03); },
    flip: () => { hiss(500, 0.9, 0.26, 0.24, 0, 2600, 0.05); hiss(500, 0.9, 0.22, 0.24, 0.3, 2600, 0.05); tone('sine', 220, 760, 0.14, 0.4); },
    land: () => { tone('sine', 120, 45, 0.4, 0.09); hiss(500, 0.7, 0.18, 0.07); },
    beat: e => { sample(buf.clap, e.up ? 0.7 : 0.45, 0, rnd(0.95, 1.05)); if (e.up) tone('sine', 110, 45, 0.4, 0.14); },
    move: () => tone('triangle', 330 * rnd(0.97, 1.03), 300, 0.12, 0.035),
    ui: () => { modes(WOOD, 2.4, 0.07, 0.05); tone('triangle', 440, 560, 0.12, 0.05); },
    back: () => { modes(WOOD, 1.9, 0.07, 0.05); tone('triangle', 480, 320, 0.13, 0.07); },
    ok: () => { modes(WOOD, 2.4, 0.08, 0.06); [440, 660, 880].forEach((f, i) => tone('triangle', f, f, 0.17, 0.09, i * 0.055)); },
    card: e => { whistle(1); if (e.c) sigh(0.6, 0.35); },
    jail: () => { hiss(2400, 0.8, 0.3, 0.05); modes(METAL, 0.62, 0.42, 0.9); tone('sine', 120, 45, 0.6, 0.16); modes(METAL, 1.3, 0.16, 0.25, 0.2); }, // la grille claque, puis le verrou
    free: () => { modes(METAL, 0.9, 0.2, 0.5); [523, 784].forEach((f, i) => tone('triangle', f, f, 0.15, 0.1, 0.08 + i * 0.08)); },
    whistle: () => whistle(1), gold: () => whistle(2), end: () => { whistle(3); roarOr(0.6, 0.9); sample(buf.applause, 0.8, 1.1); },
    // Encaissé : la corne et le public restent, plus discrets, avec un « oh » de déception
    goal: e => { hiss(2600, 0.6, 0.3, 0.3, 0, 900); horn(e.sad ? 0.05 : 0.085, 1.5); if (e.sad) sigh(0.8, 0.05); roarOr(e.sad ? 0.4 : 1, 0.06); if (!e.sad) sample(buf.applause, 0.7, 1.4); },
    cup: () => { [[392, 0], [392, 0.16], [392, 0.32], [523, 0.48], [659, 0.8], [784, 1.12]].forEach(([f, t], i) => { const d = i > 2 ? 0.5 : 0.13; tone('sawtooth', f, f, 0.1, d, t, 0.012); tone('triangle', f * 1.5, f * 1.5, 0.1, d, t, 0.012); }); roarOr(0.9, 0.5); sample(buf.applause, 0.8, 0.9); }
  };
  const MENU = { move: 1, ui: 1, back: 1, ok: 1 }, NEAR = { run: 1, touch: 1, emo: 1, call: 1 }; // sans écho
  // pan : -1 à gauche de l'écran, 1 à droite
  function play(e, pan = 0) {
    if (!ac || !Object.hasOwn(FX, e.k)) return;
    const key = MENU[e.k] ? 'menu' : e.k; now = ac.currentTime; if (now - (last[key] ?? -1) < 0.045) return; last[key] = now; // un même son ne se double pas
    to = ac.createGain();
    if (ac.createStereoPanner && pan) { const s = ac.createStereoPanner(); s.pan.value = num(pan, -1, 1) * 0.6; to.connect(s); s.connect(dry); } else to.connect(dry);
    if (!MENU[e.k] && !NEAR[e.k]) to.connect(wet);
    FX[e.k](e);
  }
  // Un chant de supporters (js/chants.js) ; stop le fait taire en douceur
  function sing(b, v, pan) {
    if (!ac || !b) return null;
    const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime; s.buffer = b; g.gain.setValueAtTime(v, t); s.connect(g);
    let end = g; if (ac.createStereoPanner) { end = ac.createStereoPanner(); end.pan.value = pan; g.connect(end); } end.connect(dry);
    const far = ac.createGain(); far.gain.value = 0.7; end.connect(far); far.connect(wet); s.start();
    return { stop(d) { const n = ac.currentTime; g.gain.setTargetAtTime(0, n, d / 3); try { s.stop(n + d * 2); } catch (e) { /* déjà fini */ } } };
  }
  // La musique des menus (js/musique.js) : « len » secondes à partir de « edge », reprise à « pos ». Le fichier continue un peu après la fin : le morceau tombe sur son premier temps, puis s'éteint
  function music(b, v, edge, len, pos) {
    if (!ac || ac.state !== 'running') return null;
    const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime, end = t + len - pos, at = () => pos + ac.currentTime - t;
    s.buffer = b; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (pos ? 0.6 : 0.04)); g.gain.setTargetAtTime(0, end + 0.12, 0.09); s.connect(g); g.connect(out); s.start(t, edge + pos);
    return { at, stop(d) { const n = ac.currentTime, p = Math.min(at(), len); g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, d / 3); try { s.stop(n + d * 2); } catch (e) { /* déjà fini */ } return p; } };
  }
  return {
    start, play, sing, music,
    // Presque silencieux au calme, le fond ne monte que sur les temps forts
    crowd(v) { if (crowdGain) crowdGain.gain.setTargetAtTime(Math.max(0, v - 0.02) * 0.5, ac.currentTime, 0.25); },
    mute(v) { muted = v; if (out) out.gain.value = v ? 0 : VOL; }
  };
})();
