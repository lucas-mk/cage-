/* L'introduction du jeu, filmée image par image dans le vrai décor (js/voxel.js), sans l'ordinateur ni les règles : chaque plan est une petite mise en scène.
   Film.open(n) prépare le plan n, Film.shoot(i) dessine son image i. Le montage est calé sur js/musique-arcade.js : 126 à la minute, une mesure = BAR. */
const Film = (() => {
  const T = THREE, PI = Math.PI, FPS = 60, BAR = 240 / 126, M0 = 4.3; // M0 : début de la musique
  const q = new URLSearchParams(location.search), W = +(q.get('w') || 1280), H = +(q.get('h') || 720);
  const out = document.getElementById('out'); out.width = W; out.height = H; const g2 = out.getContext('2d');
  const rd = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); rd.setSize(W, H, false); rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFSoftShadowMap;
  const cam = new T.PerspectiveCamera(30, W / H, 0.05, 260);
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ez = k => { k = cl(k); return k * k * (3 - 2 * k); }, out3 = k => 1 - (1 - cl(k)) ** 3, inn = (t, a, b) => cl((t - a) / (b - a));
  const seed = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const HERO = 4, BAD = 9; // le héros à la crête rouge, et son rival
  const LOOKS = { [HERO]: { sk: 0, hs: 4, hc: 4, ac: 0, fa: 0, bd: 0, ex: 0, bt: 3, ce: 0, nb: 10 }, [BAD]: { sk: 1, hs: 6, hc: 0, ac: 0, fa: 1, bd: 3, ex: 0, bt: 2, ce: 0, nb: 9 } };
  const NIGHT = Sim.NIGHT, sets = {};
  let S = null, shot = null, X = {}, time = 0;

  /* ---------- le plateau ---------- */
  function stage(place) {
    if (sets[place]) return sets[place];
    const kit = Teams.dress([0, 1]), m = Sim.create({ n: 5, minutes: 3, humans: [], place, law: true }), scene = new T.Scene(); m.phase = 'film'; m.time = 90;
    let r = Voxel.build(scene, m, { place, kit, half: true }), n = r.next(); while (!n.done) n = r.next(); const st = n.value;
    kit.forEach((k, t) => Teams.lineup(k, 5, false).forEach((j, i) => { const p = m.players[t * 5 + i]; p.num = j.num; p.look = LOOKS[p.id] || j.look; }));
    const actors = m.players.map(p => st.player(p.team, kit[p.team], p.gk ? 0 : p.slot + 1, p.gk, LOOKS[p.id] ? p.look.nb : p.num, p.look));
    const soft = Kit.tex(256, 256, c => { const g = c.createRadialGradient(128, 128, 0, 128, 128, 128); for (let i = 0; i <= 16; i++) { const k = i / 16; g.addColorStop(k, `rgba(255,250,238,${(Math.pow(1 - k, 3.2) * 0.9).toFixed(4)})`); } c.fillStyle = g; c.fillRect(0, 0, 256, 256); });
    scene.traverse(o => { if (o.isSprite && o.position.y > 11 && o.position.y < 11.5) { o.material.map = soft; o.scale.multiplyScalar(1.3); } }); // de près, le bord du halo du jeu se verrait
    const s = { m, scene, st, kit, actors, crew: [st.crew(0), st.crew(1)], ref: st.referee(), cop: st.helper(), wild: null }; return sets[place] = s;
  }
  // Éclairage du stade, pylône par pylône : k = [0..1] x 4
  function power(k) {
    if (!S.pow) { const L = [], P = [], G = [], B = []; S.scene.traverse(o => { if (o.isLight) L.push([o, o.intensity]); else if (o.isSprite && o.position.y > 11 && o.position.y < 11.5) G.push([o.material, o.material.opacity]); else if (o.isInstancedMesh && o.material.emissiveIntensity > 2) P.push([o.material, o.material.emissiveIntensity]); else if (o.isMesh && o.material.isMeshBasicMaterial && o.material.map && o.geometry.type !== 'CircleGeometry' && !o.isInstancedMesh && !o.material.transparent) B.push([o.material, o.material.color.clone()]); }); S.pow = { L, P, G, B }; }
    const a = k.reduce((x, y) => x + y, 0) / 4, { L, P, G, B } = S.pow;
    L.forEach(([l, v]) => { l.intensity = v * mix(l.isHemisphereLight ? 0.22 : l.castShadow ? 0.05 : 0.6, 1, a); }); P.forEach(([m, v], i) => { m.emissiveIntensity = v * k[i % 4]; }); G.forEach(([m, v], i) => { m.opacity = v * k[i % 4]; }); B.forEach(([m, c]) => m.color.copy(c).multiplyScalar(mix(0.16, 1, a)));
  }

  /* ---------- la mise en scène ---------- */
  const away = () => ({ x: 0, y: -50, z: 0, h: 0, v: 0, ph: 0, a: null, t: 0, d: 1, c: 0 });
  let V, view, over;
  const at = (i, o) => Object.assign(V.p[i], { y: 0 }, o);
  const look = (x, y, z, a, b, c, fov = 30, roll = 0) => { view = { x, y, z, a, b, c, fov, roll }; };
  const ph = d => d * 2.1; // foulée selon la distance parcourue
  const heat = (a, b) => { S.st.crowd.wild[0] = a; S.st.crowd.wild[1] = b; };
  const flares = team => S.st.crowd.on({ k: 'ready', team }, S.m), lots = team => S.st.crowd.on({ k: 'goal', team }, S.m);
  const pre = s => { for (let i = 0; i < s * 20; i++) { time += 0.05; S.st.crowd.tick(time, 0.05, S.m, { x: 0 }, false, true); } };
  const shake = (t, a, d = 9) => { const k = t < 0 ? 0 : a * Math.exp(-t * d); return [Math.sin(t * 71) * k, Math.sin(t * 93 + 1) * k]; };

  // De nuit, le titre du jeu paraît terne : ses lettres reçoivent plus de lumière et des couleurs plus franches (s : saturation)
  const vivid = (list, k, s) => { let M; for (const o of list) { M = M || Object.assign(o.material.clone(), { color: new T.Color(k, k, k) }); o.material = M; const c = o.geometry.attributes.color; for (let i = 0; i < c.count; i++) { const v = [c.getX(i), c.getY(i), c.getZ(i)], l = v[0] * 0.25 + v[1] * 0.6 + v[2] * 0.15; c.setXYZ(i, ...v.map(x => Math.max(0, l + (x - l) * s))); } c.needsUpdate = true; } };
  const shots = [];
  const add = (id, from, to, place, init, frame) => shots.push({ id, from, to, place, init, frame });
  const bar = n => M0 + (n - 1) * BAR; // début de la mesure n

  // 1. Un ballon se construit dans le noir, puis le stade s'allume
  const CLACK = [2.35, 2.72, 3.09, 3.46];
  add('noyau', 0, M0, NIGHT, () => {
    const L = [], R = seed(5); for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++) { const d = Math.hypot(x, y, z); if (d >= 3.4) continue; const e = [Math.abs(x), Math.abs(y), Math.abs(z)].sort(); L.push([x, y, z, (e[2] === 3 && e[0] + e[1] <= 1) || (e[0] === 2 && e[2] === 2) ? '#23232e' : '#ffffff', d]); }
    L.sort((a, b) => a[4] - b[4]); const im = new T.InstancedMesh(new T.BoxGeometry(0.064, 0.064, 0.064), new T.MeshLambertMaterial({ color: '#fff' }), L.length), c = new T.Color(); im.frustumCulled = false; im.castShadow = im.receiveShadow = true;
    L.forEach((p, i) => { im.setColorAt(i, c.set(p[3])); const a = R() * 2 * PI, r = 1.2 + R() * 2.6; p.f = [Math.cos(a) * r, 0.3 + R() * 2.4, Math.sin(a) * r, R() * 9 - 4, R() * 9 - 4]; p.at = i ? 0.35 + 1.75 * Math.pow(i / L.length, 0.75) : 0.02; }); S.scene.add(im); X.im = im; X.L = L;
  }, t => {
    const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), p3 = new T.Vector3(), s3 = new T.Vector3(), done = t > 2.2;
    X.im.visible = !done; V.b = { x: 0, y: done ? 0.235 : -9, z: 0 };
    X.L.forEach((p, i) => { const k = cl((t - p.at + 0.42) / 0.42), e = k * k * k, w = 1 - e, s = k <= 0 ? 0 : Math.min(1, k * 3) * (1 + 0.5 * Math.exp(-Math.max(0, t - p.at) * 14) * (k >= 1)); M.compose(p3.set(p[0] * 0.066 + p.f[0] * w, 0.235 + p[1] * 0.066 + p.f[1] * w, p[2] * 0.066 + p.f[2] * w), Q.setFromEuler(E.set(p.f[3] * w, p.f[4] * w, 0)), s3.setScalar(s)); X.im.setMatrixAt(i, M); }); X.im.instanceMatrix.needsUpdate = true;
    power(CLACK.map(c => t < c ? 0 : t < c + 0.05 ? 1.3 : t < c + 0.1 ? 0.35 : 1)); const on = cl((t - 2.4) / 1); heat(on * 0.9, on * 0.9); if (t > 3.46 && !X.f) { X.f = 1; lots(0); lots(1); }
    const u = ez((t - 2.25) / 2.3), a = 0.5 - t * 0.17, r = mix(1.75 - t * 0.12, 11.5, u); look(Math.sin(a) * r, mix(0.36, 3.1, u), Math.cos(a) * r, 0, mix(0.27, 3.4, u), mix(0, -14, u), mix(30, 42, u)); over.black = 1 - ez(t / 0.5);
  });

  // 2. Le tunnel : les crampons, puis les deux files de face
  const march = (t, z0, v, gap = 1.5, w = 0.85) => { for (let i = 0; i < 10; i++) { const s = i < 5 ? -1 : 1, n = [4, 1, 2, 3, 0][i % 5], z = z0 + v * t - (i % 5) * gap - (s > 0 ? 0.35 : 0); at((i < 5 ? 0 : 5) + n, { x: s * w, y: z < -29 ? -50 : 0, z, h: PI / 2, v: v * 1.5, ph: ph(z) * 1.25 + i }); } };
  const refOn = o => { V.r = { ...away(), y: 0, h: PI / 2, ...o }; };
  add('crampons', bar(1), bar(2), NIGHT, () => { pre(1); lots(0); lots(1); pre(3); }, t => {
    heat(0.8, 0.8); S.st.gate(1); march(t, -18.9, 2.4, 1.35); const z = -18.9 + 2.4 * t; look(mix(-3.0, -2.5, t / 2), 0.34, z + 1.1, 0.1, 0.52, z - 1.0, 34); });
  add('entree', bar(2), bar(3), NIGHT, () => { lots(0); lots(1); pre(4); }, t => {
    heat(0.9, 0.9); S.st.gate(1); march(t, -18.4, 2.6, 1.5, 1.45); const z = -18.4 + 2.6 * t; refOn({ x: 0, z: z + 0.9, v: 3.6, ph: ph(z) * 1.25, a: 'hold' }); V.b = { x: 0, y: 1.05, z: z + 1.25 }; look(mix(-1.5, 1.1, ez(t / 2)), mix(0.6, 1.5, t / 2), z + mix(6.6, 5.9, t / 2), 0, 1.5, z - 1, 36); });
  // 3. Les visages
  add('visages', bar(3), bar(4), NIGHT, () => { lots(0); lots(1); pre(4); }, t => {
    heat(0.6, 0.6); [4, 1, 2, 3, 0].forEach((n, i) => { at(n, { x: -0.6 - i * 1.1, z: -6, h: PI / 2 }); at(5 + n, { x: 0.6 + i * 1.1, z: -6, h: PI / 2 }); });
    const x = mix(-4.6, 4.8, mix(t / BAR, ez(t / BAR), 0.35)); look(x - 0.55, 1.62, -3.85, x + 0.5, 1.66, -6, 32); X.turn = x; });
  // 4. Face à face, et le coup de sifflet
  add('duel', bar(4), bar(5), NIGHT, () => { lots(0); lots(1); pre(5); }, t => {
    heat(0.7, 0.7); const k = t / BAR, lean = ez(k * 1.4) * 0.12; at(HERO, { x: -0.72 + lean, z: 0, h: 0.5 }); at(BAD, { x: 0.78 - lean, z: 0, h: PI - 0.5 }); refOn({ x: 0.05, z: -2.6, a: t > 1.3 ? 'blow' : null, t: 0 }); V.b = { x: 0, y: 0.235, z: 0 };
    X.after = () => { S.actors[HERO].head.rotation.x = 0.12; S.actors[BAD].head.rotation.x = 0.14; }; look(mix(-0.5, 0.25, k), 1.5, mix(3.7, 2.75, ez(k)), 0.02, 1.62, 0, 30); });
  // 5. Le ballon est lancé
  add('course', bar(5), bar(6), NIGHT, () => { flares(0); pre(2); }, t => {
    heat(0.5, 0.5); const v = 9, x = -15 + v * t, z = 2 + Math.sin(t * 2) * 0.5, tch = Math.abs(Math.sin(ph(x) / 2)); at(HERO, { x, z, h: Math.cos(t * 2) * 0.11, v, ph: ph(x) }); V.b = { x: x + 0.75 + tch * 0.55, y: 0.235, z: z + 0.1 };
    at(BAD, { x: x - 1.9 + t * 0.35, z: z - 1.35, h: 0.1, v: 9.4, ph: ph(x) + 1.4 }); at(7, { x: x - 3.4 + t * 0.2, z: z + 1.1, h: -0.05, v: 9.2, ph: ph(x) + 3 }); at(2, { x: x + 1.5, z: z - 6, h: 0, v, ph: ph(x) + 2 });
    const k = t / BAR; look(x + mix(5.4, 3.6, k), mix(0.45, 0.75, k), z + mix(2.4, 3.6, k), x - 0.4, 1.05, z - 0.3, 36, 0.05); });
  // 6. Le tacle qui éclate un joueur en cubes
  const HIT = 0.5;
  add('tacle', bar(6), bar(7), NIGHT, () => { flares(1); pre(2); }, t => {
    const s = t < HIT ? t : HIT + (t - HIT) * 0.42, v = 8, x = -4 + v * Math.min(s, HIT); heat(0.7, 0.7);
    if (s < HIT) at(2, { x, z: 3, h: 0, v, ph: ph(x) }); else at(2, { x, z: 3, h: 0, a: 'boom', t: (s - HIT) / 1.6, d: 0.9 });
    const u = s - HIT, bx = 1.5 + u * 5.2 * (1 - Math.max(0, u) * 0.3), bz = 1.35 + u * 5.2; at(BAD, { x: bx - 1.6, z: bz, h: 0.72, v: 6, ph: 1, a: 'slide', t: cl(0.1 + s * 0.62, 0, 0.74) });
    V.b = s < HIT ? { x: x + 0.8, y: 0.235, z: 3 } : { x: x + 0.8 + u * 9, y: 0.235 + Math.max(0, u * 7 - u * u * 8), z: 3 + u * 3 }; at(6, { x: -9 + 7 * s, z: -2, h: 0.2, v: 7, ph: ph(7 * s) });
    const [a, b] = shake(t - HIT, 0.16); look(mix(3.6, 2.4, t / 2) + a, 0.62 + b, mix(8.2, 7.4, t / 2), mix(-0.6, 0.6, ez(t / HIT)), 1.05, 2.8, 36, -0.04); over.flash = t > HIT ? 0.4 * Math.exp(-(t - HIT) * 22) : 0; });
  // 7. Carton rouge… et prison
  add('carton', bar(7), bar(7.5), NIGHT, () => { flares(1); flares(0); pre(3); }, t => {
    heat(0.85, 0.3); refOn({ x: 0, z: 0, h: PI / 2 - 0.25, a: t > 0.14 ? 'red' : null }); at(BAD, { x: 1.55, z: 1.35, h: -2.2, a: t > 0.5 ? 'nab' : null }); look(mix(-0.75, -0.55, t), 0.75, mix(4.3, 3.8, t), 0.42, 1.95, 0, 37, 0.05); });
  add('prison', bar(7.5), bar(8), NIGHT, () => { flares(1); pre(3); }, t => {
    heat(0.5, 0.2); const cx = Sim.CELL; at(BAD, { x: cx, z: -20 - Sim.OUT - 0.72, h: PI / 2, a: 'cell', c: 0 }); V.k = { ...away(), y: 0, x: cx + 2.1, z: -23.1, h: PI / 2 + 0.5 };
    X.after = () => { const r = S.actors[BAD]; r.torso.rotation.x = 0.12 + Math.sin(t * 26) * 0.08; r.head.rotation.y = Math.sin(t * 13) * 0.3; }; const [a, b] = shake(t, 0.1, 7); look(cx - 0.7 + a, 1.75 + b, -20.75, cx + 0.25, 1.5, -24.6, mix(50, 45, t)); });
  // 8. Les balayeurs ramassent les restes, et le jeu revient sur eux
  add('balayeurs', bar(8), bar(9), NIGHT, () => {
    pre(1); const R = seed(9), im = new T.InstancedMesh(new T.BoxGeometry(0.15, 0.15, 0.15), new T.MeshLambertMaterial({ color: '#fff' }), 70), c = new T.Color(), M = new T.Matrix4(); for (let i = 0; i < 70; i++) { const a = R() * 7, r = Math.sqrt(R()) * 2.6; im.setMatrixAt(i, M.makeRotationY(R() * 3).setPosition(Math.cos(a) * r, 0.075, 5 + Math.sin(a) * r * 0.7)); im.setColorAt(i, c.set(['#2344b8', '#2344b8', '#ffffff', '#e1262d', '#f1c7a3'][i % 5])); } im.castShadow = im.receiveShadow = true; im.frustumCulled = false; S.scene.add(im); X.im = im;
  }, t => {
    heat(0.4, 0.4); const P = 0.72, w = (x, z, h, run, hh, p) => { const u = Math.max(0, t - P - 0.16), d = 7.5 * u; return t < P ? { x, y: 0, z, h, v: 0, ph: p, a: 'sweep', t: 0, d: 1 } : { x: x + Math.cos(hh) * d, y: t < P + 0.2 ? Math.sin((t - P) / 0.2 * PI) * 0.35 : 0, z: z + Math.sin(hh) * d, h: hh, v: u ? 7.5 : 0, ph: ph(d) + p, a: 'panic', t: 0, d: 1 }; };
    V.s = [w(-0.95, 5.2, 0.9, 1, 1.25, 0), w(1.15, 5.0, 2.3, 1, 1.9, 2)];
    const v = 10, z = -8.2 + v * t * 0.72, X0 = 0.2; at(HERO, { x: X0, z, h: PI / 2, v, ph: ph(z) }); V.b = { x: X0 + 0.15, y: 0.235, z: z + 1.1 }; at(7, { x: X0 - 1.7, z: z - 1.2, h: PI / 2, v, ph: ph(z) + 2 }); at(6, { x: X0 + 1.9, z: z - 1.9, h: PI / 2, v, ph: ph(z) + 4 }); at(3, { x: X0 - 3.6, z: z - 0.6, h: PI / 2, v, ph: ph(z) + 1 });
    const [a, b] = shake(t - P, 0.05, 2); look(0.3 + a, 1.15 + b, mix(11.2, 11.6, t / 2), 0.05, 1.15, 4, 32); });
  // 9. La même course sur quatre terrains
  const run = (name, i, place) => add(name, bar(9 + i / 2), bar(9.5 + i / 2), place, () => { flares(0); flares(1); pre(3); }, t => {
    const T0 = i * BAR / 2 + t, v = 9.2, x = -17.5 + v * T0, z = 3, moon = place === 3, k = cl((t - 0.08) / 0.95), y = moon ? 4 * 2.1 * k * (1 - k * 0.92) * 0.98 : 0; heat(0.6, 0.6);
    at(HERO, { x, y, z, h: 0, v: moon ? 5 : v, ph: moon ? 1.9 : ph(x) }); V.b = { x: x + 0.95 + (moon ? 0.5 : 0.4 * Math.abs(Math.sin(ph(x) / 2))), y: 0.235 + (moon ? y * 1.12 : 0), z: 3.1 }; at(7, { x: x - 2.4, z: z - 0.9, h: 0.05, v, ph: ph(x) + 2.2 });
    if (moon) X.after = () => { const r = S.actors[HERO]; r.arms.forEach(l => { l.a.rotation.set(-0.5, 0, l.s * 1.5); l.b.rotation.x = -0.2; }); };
    look(x + 1.3, 0.95 + y * 0.35, z + 6.6, x + 0.35, 1.3 + y * 0.62, z, 34); over.flash = 0.35 * Math.exp(-t * 26); });
  run('parc', 0, 0); run('toit', 1, 1); run('plage', 2, 2); run('lune', 3, 3);
  // 10. L'arrêt du gardien
  const SAVE = 0.62;
  add('arret', bar(11), bar(12), NIGHT, () => { flares(1); pre(3); const l = new T.PointLight('#dfe8ff', 60, 30); l.position.set(-25, 5, 4); S.scene.add(l); }, t => {
    const s = t < SAVE - 0.12 ? t : t < SAVE + 0.5 ? SAVE - 0.12 + (t - SAVE + 0.12) * 0.32 : SAVE - 0.12 + 0.62 * 0.32 + (t - SAVE - 0.5), C = SAVE - 0.08; heat(0.8, 0.8); // ralenti autour du contact
    const k = cl(s / C), u = s - C, B0 = [-17, 0.3, -5], B1 = [-31.2, 1.75, 1.95]; V.b = u < 0 ? { x: mix(B0[0], B1[0], k), y: mix(B0[1], B1[1], k) + Math.sin(k * PI) * 0.5, z: mix(B0[2], B1[2], k), f: 2 } : { x: B1[0] + u * 5, y: B1[1] + u * 6 - u * u * 6, z: B1[2] + u * 7 };
    const j = cl((s - C + 0.34) / 0.34), f = cl(u / 0.4); at(0, { x: -31.5, z: mix(-0.5, 0.55, out3(j)) + f * 0.5, y: Math.sin(cl((s - C + 0.34) / 0.75) * PI) * 1.05, h: 0, a: j > 0 ? 'dive' : null, t: cl(j * 0.17 + f * 0.4, 0, 0.7), d: 1, v: 0 });
    at(BAD, { x: -17.6 - Math.min(s, 0.3) * 2, z: -5.3, h: 2.8, a: 'kick', t: cl(0.2 + s * 2) }); at(1, { x: -23, z: -6, h: 2.6, v: 3, ph: s * 8 });
    const [a, b] = shake(t - SAVE, 0.1); look(-26.9 + a, 0.75 + b, mix(2.9, 2.3, t / 2), -31.6, 1.4, 1.1, 42, -0.05); over.flash = t > SAVE ? 0.25 * Math.exp(-(t - SAVE) * 20) : 0; });
  // 11. Le sombrero
  add('sombrero', bar(12), bar(13), NIGHT, () => { flares(1); pre(3); }, t => {
    heat(0.6, 0.5); const G = 0.38, F = 0.98, x = t < G ? -2.4 + 5 * t : -0.5 + (t - G) * 5.2, u = cl((t - G) / F), zz = 2 + Math.sin(cl((t - G) / 0.9) * PI) * 1.15;
    at(HERO, { x, z: zz, h: t < G ? 0 : Math.cos(cl((t - G) / 0.9) * PI) * 0.7, v: t < G ? 5 : 6, ph: ph(x) * 1.2, a: t > G - 0.12 && t < G + 0.28 ? 'scoop' : null, t: (t - G + 0.12) / 0.4 });
    V.b = t < G ? { x: x + 0.65, y: 0.235, z: 2 } : u < 1 ? { x: mix(0.15, 5.0, u), y: 0.235 + 4 * 2.75 * u * (1 - u), z: 2 } : { x: 5 + (t - G - F) * 5.2, y: 0.235 + Math.abs(Math.sin((t - G - F) * 7)) * 0.3, z: 2 };
    at(BAD, { x: 2.35 - Math.min(t, G) * 1.2, z: 2, h: PI, v: t < G ? 2.5 : 0, ph: t * 6, a: t > G ? 'duped' : null, t: cl((t - G) / 1.7) }); at(8, { x: 8 - t, z: -4, h: PI, v: 2, ph: t * 5 });
    X.after = () => { if (t > G) { const r = S.actors[BAD]; r.head.rotation.x = -0.75 * ez((t - G) * 4) * (1 - ez((t - 1.1) * 3)); } }; const k = t / BAR; look(mix(0.4, 2.6, k), mix(0.75, 1.05, k), mix(8.8, 8.2, k), mix(0.4, 2.5, ez(k)), 1.45, 2, 34); });
  // 12. Le centre qui monte dans la lumière
  add('centre', bar(13), bar(14), NIGHT, () => { flares(0); pre(3); }, t => {
    heat(0.8, 0.6); const K = 0.42, x = 14 + 8 * Math.min(t, K), u = Math.max(0, t - K); at(3, { x: x + u * 1.2, z: 13, h: t < K ? 0 : -0.9, v: t < K ? 8 : 2, ph: ph(x), a: t > K - 0.09 ? 'kick' : null, t: cl(t - K + 0.09, 0, 1) * 2.2 });
    V.b = u ? { x: x + 0.6 + u * 5.2, y: 0.3 + u * 7.5 - u * u * 2.6, z: 13 - u * 8.2, f: 2 } : { x: x + 0.6, y: 0.235, z: 13 }; at(HERO, { x: 20 + t * 2.6, z: -0.5, h: 0.1, v: 7, ph: ph(t * 7), a: t < 1 ? 'call' : null }); at(6, { x: 19.4 + t * 2.4, z: -2.2, h: 0.1, v: 7, ph: ph(t * 7) + 2 }); at(5, { x: 31.6, z: 0, h: PI });
    const k = ez((t - K) / 1.1); look(mix(12.6, 13.4, t / 2), 0.55, mix(17.4, 17, t / 2), mix(x + 0.4, V.b.x, k), mix(0.95, V.b.y * 0.86, k), mix(13, V.b.z, k), mix(38, 25, k)); });
  // 13. Le retourné, au ralenti
  const BX = 24.6, BY = 2.0; // point de frappe
  add('retourne', bar(14), bar(15.12), NIGHT, () => { lots(0); lots(1); pre(4); }, t => {
    const k = t / BAR, c = k < 1 ? 0.24 * (0.18 + 0.82 * k) : 0.24 + (t - BAR) * 0.5; heat(0.35, 0.35); at(HERO, { x: BX, z: 0, h: PI, a: 'bike', t: c, d: BY }); V.b = k < 1 ? { x: BX + 0.35 - (1 - k) * 0.9, y: BY + (1 - k) * 1.5, z: (1 - k) * 3.2 } : { x: BX + 0.35 + (t - BAR) * 26, y: BY - (t - BAR) * 1.5, z: 0, f: 1 };
    at(BAD, { x: BX - 2.2, z: -2.4, h: 0.5, v: 1.5, ph: 1 + t }); at(6, { x: BX - 5, z: -4.2, h: 0.4, v: 1.5, ph: 3 + t });
    const a = mix(2.5, 0.95, ez(k * 0.95)), r = mix(5.6, 4.5, k); look(BX + Math.cos(a) * r, mix(0.5, 0.95, k), Math.sin(a) * r, BX, mix(1.55, 1.5, k), 0, 36, mix(-0.08, 0.04, k)); over.flash = k > 1 ? 0.75 * Math.exp(-(t - BAR) * 16) : 0; });
  // 14. La frappe en feu emporte le gardien et la cage
  const GO = 0.52;
  add('but', bar(15.12), bar(15.6), NIGHT, () => { lots(0); pre(3); S.m.phase = 'goal'; }, t => {
    const k = t / GO, x = mix(25.4, 32.8, k), z = mix(0, -0.6, k); heat(1, 0.1); V.b = { x: Math.min(x, 38), y: mix(1.9, 1.5, cl(k)), z, f: 1 }; const hit = GO * 0.84; if (t < hit) at(5, { x: 31.5, z: mix(0.5, -0.1, k), h: PI, a: 'dive', t: cl(k * 0.16), d: -1, y: 0.35 * k }); else at(5, { x: 31.5, z: -0.2, h: PI, a: 'boom', t: (t - hit) / 1.6 * 0.8, d: 0 });
    if (t > GO && !X.net) { X.net = 1; S.st.smash([{ x: 34, y: 1.5, z: -0.6 }]); } if (t > GO) S.st.lamp(1, time);
    const [a, b] = shake(t - hit, 0.3); look(mix(21.5, 25.2, cl(k)) + a, mix(2.5, 1.9, cl(k)) + b, mix(2.4, 2.2, cl(k)), 33, 1.45, -0.3, mix(44, 40, k)); });
  // 15. La tribune explose, le héros aussi
  add('joie', bar(15.6), bar(16.22), NIGHT, () => { lots(0); pre(1.5); lots(0); pre(1.6); S.m.phase = 'goal'; }, t => {
    heat(1, 0); const E = 0.74, v = 7, z = -9.5 - v * Math.min(t, 0.45), x = 17 + t * 0.6; S.st.lamp(1, time); if (t < E) at(HERO, { x, z, y: t > 0.45 ? Math.sin((t - 0.45) / (E - 0.45) * PI * 0.6) * 1.1 : 0, h: t < 0.45 ? -PI / 2 : PI / 2, v: t < 0.45 ? v : 0, ph: ph(z), a: t > 0.45 ? 'jump' : null, t: (t - 0.45) / 0.55 }); else at(HERO, { x, z, y: 0, h: PI / 2, a: 'boom', t: (t - E) / 1.6 + 0.02, d: PI / 2 });
    [2, 3, 1].forEach((n, i) => at(n, { x: x + [-4.4, 4.2, -6.4][i], z: z + 2.2 + i * 0.5 - t * 2, h: -PI / 2, v: 7, ph: ph(t * 7) + i * 2, a: 'call' })); const [a, b] = shake(t - E, 0.14); look(x - 0.9 + a, 0.7 + b, z + 4.3, x + 0.1, 1.75, z, 42, 0.03); over.flash = 0.9 * inn(t, 1.08, 1.18); });
  // 16. Le titre
  const HITS = M0 + 16 * BAR; // dernier accord
  add('titre', bar(16.22), HITS + 4.1, NIGHT, () => { lots(0); lots(1); pre(3); const l = X.l = S.st.title(); S.scene.add(l.g); vivid(l.letters, 1.85, 1.35); l.g.position.set(0, 0, 10); X.top = new T.Group(); l.g.add(X.top); X.h = S.st.player(0, S.kit[0], 0, false, 10, LOOKS[HERO], X.top); X.cf = S.st.confetti(X.cg = new T.Group()); X.cg.position.set(0, 0, 10.2); X.cg.scale.setScalar(1.15); S.scene.add(X.cg); X.o = X.l.letters.map((_, i) => i < 8 ? i + 5 : i - 8); }, t => {
    const N = HITS - bar(16.22), st = N * 0.9 / 13; heat(1, 1); const l = X.l, land = N; // VOXEL d'abord dans l'ordre d'ajout : FOOTBALL (0 à 7) puis VOXEL (8 à 12)
    l.letters.forEach((o, i) => { const k = cl((t - i * st) / 0.24) - 1, e = 1 + 2.4 * k * k * k + 1.4 * k * k; o.visible = t >= i * st; if (i < 8) o.position.y = (e - 1) * 1.6; else o.position.y = (1 - out3((t - i * st) / 0.2)) * 4; });
    const f = cl((t - land + 0.42) / 0.42), y = t < land ? 9 * (1 - f * f) : 0, on = t > land - 0.42, c = t - land; X.top.visible = on;
    S.st.pose(X.h, { x: l.stand.x, y: l.stand.y + y, z: 0, h: PI / 2 + 0.12, v: 0, ph: 0, a: c < 0 ? 'jump' : c < 0.35 ? 'land' : 'cele', t: c < 0 ? 0.5 : c - 0.35, d: 8, c: 0 }, time); if (c >= 0 && c < 0.35) { X.h.hips.position.y -= 0.2 * Math.sin(c / 0.35 * PI); X.h.legs.forEach(g => { g.a.rotation.x = -0.6 * Math.sin(c / 0.35 * PI); g.b.rotation.x = 1.2 * Math.sin(c / 0.35 * PI); }); }
    X.cg.visible = c > 0; if (c > 0) X.cf(c); const [a, b] = shake(c, 0.22, 7), d = mix(11.8, 12.7, out3(t / 5.5)); look(Math.sin(-0.12 + t * 0.035) * d + a, mix(1.1, 2.0, ez(t / 4)) + b, 10 + d, 0, 1.95, 10, 30); over.flash = Math.max(c > 0 ? 0.55 * Math.exp(-c * 12) : 0, 0.6 * Math.exp(-t * 16)); over.black = ez((c - 3.45) / 0.6); });

  /* ---------- tournage ---------- */
  const frames = s => [Math.round(s.from * FPS), Math.round(s.to * FPS)];
  function open(n) {
    if (S && X.keep) S.scene.children.slice().forEach(o => { if (!X.keep.has(o)) S.scene.remove(o); });
    shot = shots[n]; Math.random = seed(1000 + n * 77); S = stage(shot.place); X = { keep: new Set(S.scene.children) }; time = 10 + shot.from; S.m.phase = 'film'; V = { p: S.m.players.map(away), s: [away(), away()], r: null, k: null, b: { x: 0, y: -9, z: 0 } }; if (shot.place === NIGHT) power([1, 1, 1, 1]); S.st.gate(0); S.st.lamp(0, 0); shot.init(); X.last = null; return frames(shot);
  }
  function shoot(i, draw = true) { // i : numéro d'image dans le film
    const t = i / FPS - shot.from, dt = 1 / FPS; time += dt; over = { black: 0, flash: 0 }; X.after = null; V.p.forEach(p => Object.assign(p, away())); V.s = [away(), away()]; V.r = V.k = null; V.b = { x: 0, y: -9, z: 0 };
    shot.frame(Math.max(0, t), dt); const { st, m } = S, w = st.crowd.wild.slice();
    st.crowd.tick(time, dt, m, { x: 0 }, false, true); st.crowd.wild[0] = w[0]; st.crowd.wild[1] = w[1];
    V.p.forEach((p, k) => st.pose(S.actors[k], p, time)); V.s.forEach((p, k) => st.sweeper(S.crew[k], p, time)); st.judge(S.ref, V.r, time); st.assist(S.cop, V.k, time); if (X.after) X.after();
    const b = V.b, l = X.last; st.ball.position.set(b.x, b.y, b.z); if (l && Math.hypot(b.x - l.x, b.z - l.z) < 3 && b.y > -5) { const dx = b.x - l.x, dz = b.z - l.z, d = Math.hypot(dx, dz); if (d > 1e-4) st.ball.rotateOnWorldAxis(new T.Vector3(dz / d, 0, -dx / d), d / 0.23); } X.last = { ...b };
    st.flame(b); st.tick(time); st.dust(V, dt, false); if (!draw) return;
    cam.position.set(view.x, view.y, view.z); cam.up.set(Math.sin(view.roll), Math.cos(view.roll), 0); cam.lookAt(view.a, view.b, view.c); cam.fov = view.fov; cam.updateProjectionMatrix(); st.follow(view.a); st.post(rd, S.scene, cam);
    g2.globalAlpha = 1; g2.drawImage(rd.domElement, 0, 0, W, H); for (const [c, a] of [['#fff6e0', over.flash], ['#000', over.black]]) if (a > 0.004) { g2.globalAlpha = cl(a); g2.fillStyle = c; g2.fillRect(0, 0, W, H); } g2.globalAlpha = 1;
  }
  const still = () => out.toDataURL('image/jpeg', 0.96);
  return { FPS, BAR, M0, HITS, CLACK, shots, open, shoot, still, frames, bar };
})();
