/* Tous les sons sont synthétisés, aucun fichier à charger. */
const Audio2 = (() => {
  let ac, out, noise, crowdGain, muted = false;
  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.7; out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noise; s.loop = true;
    f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 0.5; crowdGain = ac.createGain(); crowdGain.gain.value = 0;
    s.connect(f).connect(crowdGain).connect(out); s.start();
  }
  const env = (v, a, d) => { const g = ac.createGain(), t = ac.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(out); return g; };
  const tone = (type, f0, f1, v, d) => { const o = ac.createOscillator(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(env(v, 0.004, d)); o.start(); o.stop(t + d + 0.05); };
  const hiss = (f, q, v, d, type = 'bandpass') => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(env(v, 0.004, d)); s.start(0, Math.random() * 2); s.stop(ac.currentTime + d + 0.05); };
  function whistle(n) {
    for (let i = 0; i < n; i++) setTimeout(() => {
      const d = i === n - 1 ? 0.5 : 0.16, o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain();
      o.type = 'square'; o.frequency.value = 2350; l.frequency.value = 38; lg.gain.value = 110; l.connect(lg).connect(o.frequency);
      o.connect(env(0.07, 0.01, d)); o.start(); l.start(); o.stop(ac.currentTime + d); l.stop(ac.currentTime + d);
    }, i * 230);
  }
  const FX = {
    kick: e => { tone('sine', 190, 55, 0.35 + e.p * 0.4, 0.11); hiss(1800, 0.8, 0.12, 0.04); },
    shot: e => { tone('sine', 230, 42, 0.95, 0.18); hiss(1300, 0.6, 0.35 + e.p * 0.2, 0.08); },
    touch: () => tone('sine', 150, 70, 0.14, 0.06),
    bounce: e => tone('sine', 130, 60, Math.min(0.3, e.v * 0.05), 0.08),
    wall: e => { tone('triangle', 120, 60, Math.min(0.6, 0.1 + e.v * 0.05), 0.16); hiss(420, 1, Math.min(0.4, e.v * 0.04), 0.14); },
    post: () => { tone('triangle', 880, 830, 0.5, 0.7); tone('sine', 1410, 1370, 0.25, 0.5); },
    far: () => tone('triangle', 300, 140, 0.4, 0.25),
    slide: () => hiss(900, 0.7, 0.2, 0.4), step: () => hiss(500, 0.7, 0.12, 0.1),
    tackle: () => { tone('sine', 120, 45, 0.5, 0.12); hiss(700, 0.6, 0.25, 0.09); },
    boom: () => { tone('square', 210, 50, 0.4, 0.2); hiss(1100, 0.5, 0.5, 0.22); [0, 70, 130, 210].forEach((t, i) => setTimeout(() => tone('triangle', 300 + i * 90, 200, 0.12, 0.05), 250 + t)); [0, 60, 120, 180, 240].forEach((t, i) => setTimeout(() => tone('triangle', 260 + i * 80, 300 + i * 90, 0.1, 0.05), 950 + t)); },
    emo: e => { tone('triangle', 500 + e.e * 60, 900 + e.e * 60, 0.16, 0.09); },
    super: () => { tone('sawtooth', 90, 900, 0.4, 0.35); hiss(2200, 0.4, 0.6, 0.6); }, ready: () => [523, 659, 784].forEach((f, i) => setTimeout(() => tone('triangle', f, f, 0.16, 0.12), i * 80)),
    crack: () => { hiss(900, 0.16, 0.5, 0.3); tone('square', 210, 90, 0.18, 0.2); },
    break: () => { hiss(500, 0.4, 0.9, 0.5); tone('square', 140, 35, 0.6, 0.35); },
    fans: () => { hiss(800, 0.5, 0.45, 0.9); tone('sine', 170, 70, 0.4, 0.12); },
    save: () => { tone('sine', 170, 60, 0.6, 0.14); hiss(300, 0.7, 0.4, 0.12); },
    skill: () => hiss(2600, 1.4, 0.13, 0.16), call: () => tone('sine', 620, 900, 0.1, 0.12),
    ui: () => tone('triangle', 420, 520, 0.12, 0.05), ok: () => tone('triangle', 420, 840, 0.2, 0.12),
    whistle: () => whistle(1), end: () => whistle(3), gold: () => whistle(2),
    goal: () => { hiss(700, 0.4, 0.5, 2.6); [262, 330, 392, 523].forEach((f, i) => setTimeout(() => tone('sawtooth', f, f, 0.09, 0.32), i * 90)); }
  };
  return {
    start, play(e) { if (ac && FX[e.k]) FX[e.k](e); },
    crowd(v) { if (crowdGain) crowdGain.gain.setTargetAtTime(v, ac.currentTime, 0.25); },
    mute(v) { muted = v; if (out) out.gain.value = v ? 0 : 0.7; }
  };
})();
