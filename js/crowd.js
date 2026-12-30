/* Le public : chaque moitié de tribune soutient une équipe, celle qui attaque de ce côté. Elle s'excite avec le match, craque des fumigènes et lance des petits papiers. Visuel seulement. */
const Crowd = (() => {
  const T = THREE, PI = Math.PI, clamp = Sim.clamp, rnd = (a, b) => a + Math.random() * (b - a), any = l => l[Math.floor(Math.random() * l.length)];
  const KIT_A = '#ff00ff', KIT_B = '#00ffff'; // couleurs témoins, remplacées à l'affichage par celles de l'équipe soutenue
  // Chaque supporter bouge dans la carte graphique, à son propre rythme : aucun calcul par personne et par image
  const HEAD = `
    attribute float arm; uniform vec2 uWild, uBeat;
    float fanSide() { return step(instanceMatrix[3].x, 0.); }
  `, MOVE = `
    float side = fanSide(), wild = mix(uWild.x, uWild.y, side), beat = mix(uBeat.x, uBeat.y, side);
    float h = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453), ph = beat * (.88 + h * .24) + h * 6.283;
    if (arm > .5) { float a = smoothstep(.2, .6, wild + h * .24 - .12) * (2.65 + .4 * sin(ph * 2.)), c = cos(a), s = sin(a); vec2 q = transformed.yz - vec2(.5, .065); transformed.yz = vec2(q.x * c + q.y * s, q.y * c - q.x * s) + vec2(.5, .065); }
    transformed.y += abs(sin(ph)) * (.03 + wild * wild * (.3 + .3 * h));
    transformed.x += sin(beat * .5) * wild * .16;
    transformed.z += smoothstep(.55, 1., wild) * (.1 + .35 * h);
  `;

  // seats : [x, y, z, orientation] ; land : pose un papier au sol
  function* build(root, m, { V, Vox, R, seats, SKIN, HAIR, kit, place, lite, calm, land }) {
    const U = { uWild: { value: new T.Vector2() }, uBeat: { value: new T.Vector2() }, uKit: { value: [0, 1].flatMap(t => [new T.Color(kit[t].c), new T.Color(kit[t].s)]) } };
    const M = V.clone(), D = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    M.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + HEAD + 'uniform vec3 uKit[4];')
        .replace('#include <color_vertex>', `#include <color_vertex>
          { bool right = fanSide() > .5; if (color.g < .001 && color.r > .3) vColor.rgb = color.r * (right ? uKit[2] : uKit[0]); else if (color.r < .001 && color.g > .3) vColor.rgb = color.g * (right ? uKit[3] : uKit[1]); }`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>' + MOVE);
    };
    D.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>' + MOVE); };
    const SH = [KIT_A, KIT_A, KIT_A, KIT_B, KIT_A, '#ffffff', KIT_B, '#1f2a44'];
    for (let k = 0; k < 16; k++) {
      const v = new Vox(), sk = SKIN[k % 6], h = place === 3 ? '#ffffff' : HAIR[(k * 5) % 6], c = SH[k % 8], up = k % 5 === 0; v.fill(-2, 0, -1, 4, 4, 3, c).fill(-1, 4, -1, 3, 3, 3, sk).fill(-1, 6, -1, 3, 2, 3, k % 4 === 1 ? c : h).set(-1, 5, 1, '#1b1b22').set(1, 5, 1, '#1b1b22');
      if (up) v.fill(-3, 3, 0, 1, 4, 1, c).fill(2, 3, 0, 1, 4, 1, c).set(-3, 7, 0, sk).set(2, 7, 0, sk); else for (const x of [-3, 2]) v.fill(x, 1, 0, 1, 3, 1, c).set(x, 0, 0, sk);
      const g = v.geo(0.13, 0, -0.18, 0, R), P = g.attributes.position, N = g.attributes.normal, arm = new Float32Array(P.count);
      // Une face appartient à un bras si elle est à l'extérieur du tronc
      if (!up) for (let i = 0; i < P.count; i += 4) { const x = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2) + P.getX(i + 3)) / 4; if (Math.abs(x) > 0.261 || (Math.abs(x) > 0.259 && x * N.getX(i) < 0)) arm.fill(1, i, i + 4); }
      g.setAttribute('arm', new T.BufferAttribute(arm, 1));
      const mine = seats.filter((_, i) => (i * 7 + (i >> 3)) % 17 === k), im = new T.InstancedMesh(g, M, mine.length), M4 = new T.Matrix4();
      mine.forEach((q, i) => im.setMatrixAt(i, M4.makeRotationY(q[3]).setPosition(q[0], q[1], q[2]))); im.customDepthMaterial = D; im.castShadow = im.receiveShadow = !lite; im.frustumCulled = false; root.add(im); yield;
    }

    const m4 = new T.Matrix4(), q4 = new T.Quaternion(), e3 = new T.Euler(), p3 = new T.Vector3(), s3 = new T.Vector3(), col = new T.Color(), white = new T.Color('#ffffff');
    const pool = (geo, mat, n) => { const im = new T.InstancedMesh(geo, mat, n); for (let i = 0; i < n; i++) { im.setMatrixAt(i, m4.makeScale(0, 0, 0)); im.setColorAt(i, white); } im.frustumCulled = false; im.visible = false; root.add(im); return im; };
    const stand = [0, 1].map(t => seats.filter(q => (q[0] < 0 ? 1 : 0) === t && Math.abs(q[0]) > 2)), back = stand.map(l => l.filter(q => !q[3]));

    /* ---------- fumigènes ---------- */
    const FN = lite ? 6 : 14, SN = lite ? 170 : 560, flares = [], puffs = []; let pn = 0;
    const glowT = Kit.tex(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
    const smoke = pool(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ color: '#fff', transparent: true, opacity: 0.74, depthWrite: false }), SN);
    const core = pool(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: '#fff' }), FN), glow = pool(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: glowT, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }), FN);
    const tint = t => { const c = new T.Color(kit[t].c), h = {}; c.getHSL(h); return h.l < 0.12 ? new T.Color(kit[t].s) : c; }, TINT = [0, 1].map(tint); // un fumigène noir ne se verrait pas
    const light = (t, n, span = 1.6) => {
      for (let i = 0; i < (lite ? Math.ceil(n / 2) : n); i++) {
        if (flares.length >= FN) return; const q = any(Math.random() < 0.75 ? back[t] : stand[t]);
        flares.push({ x: q[0], y: q[1] + 1.15, z: q[2] + 0.1, t: -rnd(0, span), life: rnd(9, 15), c: TINT[t], due: 0, ph: rnd(0, 6) });
      }
    };
    const burn = (dt, time) => {
      for (let i = flares.length - 1; i >= 0; i--) if ((flares[i].t += dt) > flares[i].life) flares.splice(i, 1);
      core.visible = glow.visible = flares.length > 0;
      for (let i = 0; i < FN && flares.length; i++) {
        const f = flares[i], on = f && f.t > 0 ? Math.min(1, f.t * 5, (f.life - f.t) * 1.5) : 0;
        if (!on) { m4.makeScale(0, 0, 0); core.setMatrixAt(i, m4); glow.setMatrixAt(i, m4); continue; }
        const x = f.x + Math.sin(time * 2.2 + f.ph) * 0.22, fl = calm ? 1 : 0.92 + 0.08 * Math.sin(time * 9 + f.ph); // lueur douce, sans clignotement
        core.setMatrixAt(i, m4.makeScale(0.17 * on, 0.3 * on, 0.17 * on).setPosition(x, f.y, f.z)); core.setColorAt(i, col.copy(f.c).lerp(white, 0.75));
        glow.setMatrixAt(i, m4.makeScale(4.2 * on * fl, 4.2 * on * fl, 1).setPosition(x, f.y, f.z + 0.3)); glow.setColorAt(i, col.copy(f.c).lerp(white, 0.25));
        for (f.due += dt * (lite ? 5 : 9); f.due > 1; f.due--) { const j = pn++ % SN; puffs[j] = { x, y: f.y + 0.2, z: f.z, vx: rnd(-0.25, 0.55), vy: rnd(1.1, 1.9), vz: rnd(-0.6, 0.05), t: 0, life: rnd(3.4, 5.4), s: rnd(1, 1.9), a: rnd(0, 3) }; smoke.setColorAt(j, col.copy(f.c).lerp(white, rnd(0, 0.16))); smoke.instanceColor.needsUpdate = true; }
      }
      core.instanceMatrix.needsUpdate = glow.instanceMatrix.needsUpdate = core.instanceColor.needsUpdate = glow.instanceColor.needsUpdate = true;
      let live = false;
      puffs.forEach((p, i) => {
        if (!p) return; p.t += dt; const k = p.t / p.life; if (k >= 1) { puffs[i] = null; smoke.setMatrixAt(i, m4.makeScale(0, 0, 0)); return; } live = true;
        p.x += p.vx * dt; p.y += p.vy * dt * (1 - k * 0.7); p.z += p.vz * dt; const s = p.s * Math.min(1, 0.25 + k * 2.2) * Math.min(1, (1 - k) * 2.5);
        smoke.setMatrixAt(i, m4.compose(p3.set(p.x, p.y, p.z), q4.setFromEuler(e3.set(p.a, p.a + p.t * 0.4, 0)), s3.setScalar(s)));
      });
      if (smoke.visible || live) smoke.instanceMatrix.needsUpdate = true; smoke.visible = live;
    };

    /* ---------- petits papiers ---------- */
    const PN = lite ? 110 : 300, paper = pool(new T.BoxGeometry(0.19, 0.025, 0.13), new T.MeshLambertMaterial({ color: '#fff' }), PN), air = []; let an = 0;
    const toss = (t, x, z) => {
      const from = back[t].filter(q => Math.abs(q[0] - x) < 5);
      for (let i = 0; i < (lite ? 22 : 55); i++) {
        const j = an++ % PN, q = any(from.length ? from : back[t]), a = rnd(0, 2 * PI), r = Math.random() * 3.4, c = any(['#ffffff', '#ffffff', kit[t].c, kit[t].s]);
        air[j] = { x0: q[0], y0: q[1] + 0.9, z0: q[2], x1: x + Math.cos(a) * r * 1.4, z1: Math.max(-m.W / 2 + 0.2, z + Math.sin(a) * r), t: -rnd(0, 1.3), life: rnd(2, 3.6), up: rnd(1.8, 4), a: rnd(0, 6), c };
        paper.setColorAt(j, col.set(c)); paper.setMatrixAt(j, m4.makeScale(0, 0, 0));
      }
      paper.instanceColor.needsUpdate = true;
    };
    const rain = (dt, keep) => {
      let live = false;
      air.forEach((p, i) => {
        if (!p) return; p.t += dt; live = true; if (p.t < 0) return; const k = p.t / p.life;
        if (k >= 1) { air[i] = null; paper.setMatrixAt(i, m4.makeScale(0, 0, 0)); if (keep) land(m4.compose(p3.set(p.x1, 0.03, p.z1), q4.setFromEuler(e3.set(0, p.a, 0)), s3.set(0.19, 0.025, 0.13)), p.c); return; }
        const e = 1 - (1 - k) * (1 - k), w = Math.sin(p.t * 5 + p.a) * 0.3 * (1 - k);
        paper.setMatrixAt(i, m4.compose(p3.set(p.x0 + (p.x1 - p.x0) * e + w, 0.03 + p.y0 * (1 - k) + p.up * 4 * k * (1 - k) * (1 - k * 0.4), p.z0 + (p.z1 - p.z0) * e), q4.setFromEuler(e3.set(p.t * 5 + p.a, p.a, p.t * 3.5)), s3.setScalar(1)));
      });
      if (paper.visible || live) paper.instanceMatrix.needsUpdate = true; paper.visible = live;
    };

    /* ---------- humeur ---------- */
    const heat = [0, 0], wild = [0, 0]; opened = [false, false]; let hot = false, choir = -1, tempo = 0;
    const feel = (t, v) => { heat[t] = Math.max(heat[t], v); };
    // Réagit aux évènements du match ; renvoie vrai si des fumigènes viennent d'être craqués
    const on = (e, m, drill) => {
      const l = m.ball.last, t = l ? l.team : -1;
      if (e.k === 'goal') { feel(e.team ? 1 : 0, 1); heat[e.team ? 0 : 1] = 0; if (!drill) light(e.team ? 1 : 0, 7); return !drill; }
      if (e.k === 'shot' && t >= 0) feel(t, 0.55); if (e.k === 'super' || e.k === 'ready') feel(e.team ? 1 : 0, 0.8);
      if (e.k === 'post' || e.k === 'fans') { feel(0, 0.75); feel(1, 0.75); } if (e.k === 'save') { feel(0, 0.6); feel(1, 0.6); } if (e.k === 'boom' || e.k === 'break') { feel(0, 0.45); feel(1, 0.45); }
      if (drill) return false;
      if (e.k === 'ready') { light(e.team ? 1 : 0, 2, 0.6); return true; }
      if (e.k === 'paper') { const first = !opened[+!!e.team]; opened[+!!e.team] = true; toss(e.team ? 1 : 0, clamp(+e.x || 0, -m.L / 2, m.L / 2), clamp(+e.z || 0, -m.W / 2, m.W / 2)); if (first && !m.score[0] && !m.score[1]) { feel(+!!e.team, 0.9); light(+!!e.team, 5, 0.4); return true; } }
      if (e.k === 'end') { light(m.score[0] > m.score[1] ? 0 : 1, 8, 2.5); return true; }
      return false;
    };
    const tick = (time, dt, m, b, keep, drill) => {
      // Fin de match serrée : toute la tribune est debout
      const tight = !drill && m.phase !== 'over' && (m.gold || (m.time < 30 && m.time > 0 && Math.abs(m.score[0] - m.score[1]) < 2)); if (tight && !hot) { light(0, 2); light(1, 2); } hot = tight;
      for (const t of [0, 1]) {
        heat[t] *= Math.exp(-dt * 0.13); if (m.phase === 'over' && m.score[t] > m.score[1 - t]) heat[t] = 1;
        const near = m.phase === 'play' ? clamp(((t ? -b.x : b.x) / (m.L / 2) - 0.35) / 0.55, 0, 1) : 0, want = clamp(Math.max(heat[t], 0.08 + near * 0.35 + (tight ? 0.35 : 0), t === choir ? 0.62 : 0), 0, 1) * (calm ? 0.4 : 1);
        wild[t] += (want - wild[t]) * (1 - Math.exp(-dt * (want > wild[t] ? 6 : 1.5)));
      }
      U.uWild.value.set(...wild); const B = U.uBeat.value; const pace = t => t === choir ? Math.PI * tempo / 60 : 2.2 + wild[t] * 6.5; B.x += dt * pace(0); B.y += dt * pace(1); // la tribune qui chante saute en mesure
      burn(dt, time); rain(dt, keep);
    };
    return { on, tick, sing(t, bpm) { choir = t; tempo = bpm > 170 ? bpm / 2 : bpm; }, wild, flares, air, dispose() { M.dispose(); D.dispose(); } };
  }
  return { build };
})();
