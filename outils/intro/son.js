/* Bande-son de l'introduction : les vrais bruitages du jeu (js/audio.js) et la deuxième moitié de js/musique-arcade.js, calculés d'un bloc. Son.make() renvoie un WAV en base 64. */
const Son = (() => {
  const RATE = 48000, { bar, BAR, M0, HITS, CLACK } = Film, LEN = HITS + 4.1;
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  // [instant, bruitage, côté]
  const cues = () => {
    const L = [], on = (t, k, o = {}, pan = 0) => L.push([t, { k, ...o }, pan]);
    for (let i = 0; i < 20; i++) on(0.35 + 1.75 * Math.pow(i / 20, 0.75), i % 3 ? 'move' : 'touch', {}, (i % 5 - 2) / 3);
    on(2.12, 'bounce', { v: 7 }); CLACK.forEach((t, i) => on(t, 'jail', {}, [-0.8, 0.8, -0.3, 0.3][i])); on(3.5, 'entry');
    for (let i = 0; i < 7; i++) on(bar(1) + 0.12 + i * BAR / 7, 'run', { v: 12 }, i % 2 ? 0.3 : -0.3);
    on(bar(2), 'flare', {}, -0.5); on(bar(2) + 0.3, 'flare', {}, 0.5); on(bar(4) + 1.3, 'whistle'); on(bar(5), 'shot', { p: 0.2 });
    for (let i = 0; i < 8; i++) on(bar(5) + 0.2 + i * 0.22, 'run', { v: 12 }, i % 2 ? 0.2 : -0.2);
    on(bar(6) + 0.08, 'slide', {}, 0.3); on(bar(6) + 0.5, 'boom'); on(bar(7) + 0.14, 'card', { c: 1 }); on(bar(7.5), 'jail');
    for (let i = 0; i < 3; i++) on(bar(8) + 0.05 + i * 0.24, 'step', {}, i % 2 ? 0.4 : -0.4); on(bar(8) + 0.72, 'panic'); on(bar(8) + 0.82, 'emo', { e: 6 });
    for (let i = 0; i < 6; i++) on(bar(8) + 0.95 + i * 0.15, 'run', { v: 12 }, i % 2 ? 0.5 : -0.5);
    for (let i = 0; i < 4; i++) on(bar(9 + i / 2), i === 3 ? 'jump' : 'skill'); for (let i = 0; i < 12; i++) on(bar(9) + 0.1 + i * 0.22, 'run', { v: 10 }, i % 2 ? 0.2 : -0.2);
    on(bar(11) + 0.02, 'shot', { p: 0.8 }, 0.5); on(bar(11) + 0.62, 'save', {}, -0.2); on(bar(11) + 1.45, 'land');
    on(bar(12) + 0.38, 'skill'); on(bar(12) + 0.4, 'kick', { p: 0.2 }); on(bar(12) + 1.36, 'touch'); on(bar(13) + 0.42, 'kick', { p: 0.9 }); on(bar(13) + 0.7, 'call', {}, 0.5);
    on(bar(14) + 0.1, 'flip'); on(bar(15), 'super'); on(bar(15), 'shot', { p: 1 }); const G = bar(15.12); on(G + 0.437, 'boom'); on(G + 0.52, 'break'); on(G + 0.56, 'goal');
    on(bar(15.6) + 0.45, 'jump'); on(bar(15.6) + 0.74, 'boom'); const N = HITS - bar(16.22), st = N * 0.9 / 13; for (let i = 0; i < 13; i++) on(bar(16.22) + i * st + 0.17, i < 8 ? 'touch' : 'tackle', {}, (i < 8 ? i / 3.5 - 1 : (i - 8) / 2 - 1) * 0.8);
    on(HITS, 'break'); on(HITS + 0.02, 'end'); return L;
  };
  async function make() {
    const oc = new OfflineAudioContext(2, Math.ceil(LEN * RATE), RATE); window.AudioContext = function () { return oc; };
    await load('../../js/audio.js'); let mp3; window.Musique = { add: (_, p) => { mp3 = p.mp3; } }; await load('../../js/musique-arcade.js');
    Audio2.start(); await new Promise(r => setTimeout(r, 2500)); // les voix du public se préparent
    const buf = await oc.decodeAudioData(Uint8Array.from(atob(mp3), c => c.charCodeAt(0)).buffer), s = oc.createBufferSource(), f = oc.createBiquadFilter(), g = oc.createGain(), m = oc.createDynamicsCompressor(); s.buffer = buf; f.type = 'lowpass'; f.Q.value = 0.8;
    // Ralenti du retourné : la musique passe sous l'eau, puis tout s'ouvre à la frappe
    const F = f.frequency, a = bar(14), z = bar(15); F.setValueAtTime(20000, 0); F.setValueAtTime(20000, a); F.exponentialRampToValueAtTime(420, a + 0.35); F.setValueAtTime(420, z - 0.5); F.exponentialRampToValueAtTime(1500, z - 0.02); F.linearRampToValueAtTime(20000, z);
    g.gain.setValueAtTime(1.35, 0); m.threshold.value = -4; m.ratio.value = 12; s.connect(f); f.connect(g); g.connect(oc.destination); s.start(M0, 0.25 + 16 * BAR);
    // Grondement grave du début, souffle qui monte avant la frappe
    const drone = (f0, f1, t0, t1, v) => { const o = oc.createOscillator(), q = oc.createGain(); o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t1); q.gain.setValueAtTime(0, t0); q.gain.linearRampToValueAtTime(v, t1 - 0.05); q.gain.linearRampToValueAtTime(0, t1); o.connect(q); q.connect(oc.destination); o.start(t0); o.stop(t1); };
    drone(48, 62, 0, 2.35, 0.12); drone(96, 124, 0, 2.35, 0.05); drone(55, 110, bar(14) + 0.4, z, 0.16); for (let t = bar(14) + 0.25; t < z - 0.3; t += BAR / 4) drone(70, 42, t, t + 0.16, 0.34);
    const by = new Map(), at = (t, fn) => { const k = Math.round(t * RATE / 128); by.set(k, [...(by.get(k) || []), fn]); };
    for (const [t, e, pan] of cues()) at(t, () => Audio2.play(e, pan)); for (const [t, v] of [[2.35, 0.25], [3.5, 0.45], [bar(3), 0.3], [bar(9), 0.2], [bar(11), 0.35], [bar(14), 0.12], [bar(15.3), 0.9], [HITS + 2.5, 0.3]]) at(t, () => Audio2.crowd(v));
    for (const [k, l] of by) oc.suspend(k * 128 / RATE).then(() => { l.forEach(x => x()); oc.resume(); });
    const r = await oc.startRendering(), L = r.getChannelData(0), R = r.getChannelData(1), n = L.length, d = new DataView(new ArrayBuffer(44 + n * 4)), w = (o, t) => [...t].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); d.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 2, true); d.setUint32(24, RATE, true); d.setUint32(28, RATE * 4, true); d.setUint16(32, 4, true); d.setUint16(34, 16, true); w(36, 'data'); d.setUint32(40, n * 4, true);
    let peak = 0; for (let i = 0; i < n; i++) { const e = Math.min(1, (n - i) / RATE / 1.2); [L, R].forEach((c, k) => { peak = Math.max(peak, Math.abs(c[i])); d.setInt16(44 + i * 4 + k * 2, Math.max(-1, Math.min(1, Math.tanh(c[i] * 0.85 * e))) * 32000, true); }); }
    const b = new Uint8Array(d.buffer); let t = ''; for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768)); return { wav: btoa(t), peak };
  }
  return { make };
})();
