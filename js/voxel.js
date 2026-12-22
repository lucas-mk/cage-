/* Décor du jeu, en voxel : tout est fait de petits cubes, vu comme une maquette (flou de miniature). */
const Voxel = (() => {
  const T = THREE, PI = Math.PI, { SKIN, HAIR, tex, mesh, box, grp, seeded, lines, pitch, sun, kits, poseRig, yaw, ease } = Kit;
  const col = new T.Color(), FACE = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  // Cellules « x,y,z » -> couleur. Seules les faces visibles sont gardées, avec ombre de contact dans les coins.
  class Vox {
    constructor() { this.c = new Map(); }
    set(x, y, z, c) { this.c.set(x + ',' + y + ',' + z, c); return this; }
    has(x, y, z) { return this.c.has(x + ',' + y + ',' + z); }
    fill(x0, y0, z0, w, h, d, c) { for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) { const v = typeof c === 'function' ? c(x, y, z) : c; if (v) this.set(x0 + x, y0 + y, z0 + z, v); } return this; }
    geo(s, ox, oy, oz, rnd, vary = 0.05) {
      const P = [], N = [], C = [], I = [];
      for (const [k, c] of this.c) {
        const p = k.split(',').map(Number), sh = 1 + (rnd() - 0.5) * 2 * vary;
        for (const n of FACE) {
          if (this.has(p[0] + n[0], p[1] + n[1], p[2] + n[2])) continue;
          const a = n.findIndex(v => v), u = (a + 1) % 3, w = (a + 2) % 3, b = P.length / 3, ao = [];
          for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
            const q = p.slice(); q[a] += n[a] > 0 ? 1 : 0; q[u] += i; q[w] += j;
            P.push(q[0] * s + ox, q[1] * s + oy, q[2] * s + oz); N.push(...n);
            const at = (du, dw) => { const r = [p[0] + n[0], p[1] + n[1], p[2] + n[2]]; r[u] += du; r[w] += dw; return this.has(...r) ? 1 : 0; }, si = i * 2 - 1, sj = j * 2 - 1, e = at(si, 0), f = at(0, sj), o = e && f ? 3 : e + f + at(si, sj);
            ao.push(o); col.set(c).multiplyScalar(sh * (1 - o * 0.16)); C.push(col.r, col.g, col.b);
          }
          const t = ao[0] + ao[2] > ao[1] + ao[3] ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3]; if (n[a] < 0) t.reverse(); I.push(...t.map(v => v + b));
        }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
    }
  }
  const DIG = { 0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 5: [7, 4, 7, 1, 7], 7: [7, 1, 1, 2, 2], 9: [7, 5, 7, 1, 7] }; // chiffres 3 x 5

  function build(scene, m, { lite = false, half = true } = {}) {
    const root = grp(scene), R = seeded(1234), hx = m.L / 2, hz = m.W / 2, M4 = new T.Matrix4();
    scene.background = new T.Color('#86d3f7'); scene.fog = new T.Fog('#a9e0f7', 60, 150);
    root.add(new T.HemisphereLight('#dff2ff', '#7a8f5a', 1.75)); const light = sun(root, m, '#fff0cf', 2.9, [-17, 25, 14]); if (lite) light.shadow.mapSize.set(1024, 1024);
    const V = new T.MeshLambertMaterial({ vertexColors: true });
    const cubes = (list, s, cast = true) => { // list : [x, y, z, couleur, échelle]
      const im = new T.InstancedMesh(box(1, 1, 1), new T.MeshLambertMaterial({ color: '#fff' }), list.length), sv = s.length ? s : [s, s, s];
      list.forEach((q, i) => { const k = q[4] || 1; M4.makeScale(sv[0] * k, sv[1] * k, sv[2] * k).setPosition(q[0], q[1], q[2]); im.setMatrixAt(i, M4); im.setColorAt(i, col.set(q[3]).multiplyScalar(0.94 + R() * 0.12)); });
      im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false; root.add(im); return im;
    };
    // Pelouse en dalles de 25 cm, lignes en relief, touffes d'herbe
    const g = 4, nw = Math.round(m.L * g), nh = Math.round(m.W * g), A = '#5cb83f', B = '#50a838';
    const turf = tex(nw, nh, (c) => { for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const d = 0.93 + R() * 0.12; col.set(Math.floor(x / nw * 12) % 2 ? A : B); c.fillStyle = `rgb(${[col.r, col.g, col.b].map(v => Math.round(Math.pow(v, 1 / 2.2) * 255 * d)).join()})`; c.fillRect(x, y, 1, 1); } });
    turf.magFilter = T.NearestFilter; pitch(root, m, new T.MeshLambertMaterial({ map: turf }));
    const lc = document.createElement('canvas'); lc.width = nw; lc.height = nh; const lx = lc.getContext('2d', { willReadFrequently: true }); lines(lx, m, g, { line: '#fff', lw: 0.25 });
    const px = lx.getImageData(0, 0, nw, nh).data, ln = [], tuft = [];
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) if (px[(y * nw + x) * 4 + 3] > 105) ln.push([-hx + (x + 0.5) / g, 0.012, -hz + (y + 0.5) / g, '#fbfff4']); else if (R() < 0.022) tuft.push([-hx + (x + 0.5) / g, 0.03, -hz + (y + 0.5) / g, ['#74cc4f', '#46992f', '#85d65f'][Math.floor(R() * 3)]]);
    cubes(ln, [0.25, 0.05, 0.25], false); cubes(tuft, [0.11, 0.12, 0.11], false);
    const soil = mesh(new T.PlaneGeometry(260, 200), new T.MeshLambertMaterial({ color: '#7cc45a' }), 0, -0.05, 0, false, true); soil.rotation.x = -PI / 2; root.add(soil);
    // Muret de briques colorées
    const wall = [], BR = ['#ff6257', '#ffd046', '#3fb0ff', '#ffffff'], put = (x, z, h, k) => { for (let j = 0; j < h; j++) wall.push([x, 0.25 + j * 0.5, z, j === h - 1 ? '#ffffff' : BR[(k >> 2) % 4]]); };
    for (let i = 0; i < m.L * 2; i++) { put(-hx + 0.25 + i * 0.5, -hz - 0.25, 2, i); wall.push([-hx + 0.25 + i * 0.5, 0.05, hz + 0.25, BR[(i >> 2) % 4]]); }
    for (const s of [-1, 1]) for (let i = 0; i < m.W * 2; i++) { const z = -hz + 0.25 + i * 0.5; if (Math.abs(z) > m.gw / 2 + 0.1) put(s * (hx + 0.25), z, 2, i); }
    const wallM = cubes(wall, 0.5);
    // Buts
    const post = []; for (const s of [-1, 1]) { for (let y = 0; y < m.gh * 5; y++) for (const k of [-1, 1]) post.push([s * hx, 0.1 + y * 0.2, k * m.gw / 2, '#ffffff'], [s * (hx + Sim.NET), 0.1 + y * 0.2, k * m.gw / 2, '#dfe6ea', 0.7]); for (let z = -m.gw / 2; z <= m.gw / 2 + 0.01; z += 0.2) post.push([s * hx, m.gh, z, '#ffffff'], [s * (hx + Sim.NET), m.gh, z, '#dfe6ea', 0.7]); }
    const postM = cubes(post, 0.2);
    // Filets en panneaux, pour pouvoir en arracher un morceau
    const panel = [], q4 = new T.Quaternion(), e3 = new T.Euler(), p3 = new T.Vector3(), s3 = new T.Vector3(), D = Sim.NET;
    const sheet = (w, h, rx, ry, at) => { const a = Math.round(w / 0.6), b = Math.round(h / 0.6); for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) panel.push([...at((i + 0.5) / a - 0.5, (j + 0.5) / b - 0.5), rx, ry, w / a, h / b]); };
    for (const s of [-1, 1]) {
      sheet(m.gw, m.gh, 0, PI / 2, (u, v) => [s * (hx + D), (v + 0.5) * m.gh, u * m.gw]);
      sheet(D, m.gw, PI / 2, 0, (u, v) => [s * (hx + D / 2) + u * D, m.gh, v * m.gw]);
      for (const k of [-1, 1]) sheet(D, m.gh, 0, 0, (u, v) => [s * (hx + D / 2) + u * D, (v + 0.5) * m.gh, k * m.gw / 2]);
    }
    const nt = tex(64, 64, c => { c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 8; c.strokeRect(0, 0, 64, 64); }, { repeat: [2, 2] });
    const netM = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: nt, transparent: true, side: T.DoubleSide, depthWrite: false }), panel.length);
    panel.forEach((q, i) => netM.setMatrixAt(i, M4.compose(p3.set(q[0], q[1], q[2]), q4.setFromEuler(e3.set(q[3], q[4], 0)), s3.set(q[5], q[6], 1)))); netM.frustumCulled = false; root.add(netM);
    // Morceaux arrachés par les super frappes, et débris qui volent
    const bits = cubes(Array.from({ length: 70 }, (_, i) => [0, -5, 0, ['#ffffff', '#ff6257', '#ffd046', '#3fb0ff'][i % 4]]), 0.22), fly = []; let holes = 0, nb = 0;
    const smash = (list, quiet) => {
      if (list.length === holes) return;
      for (const h of list.slice(holes)) {
        for (const [im, L, r] of [[wallM, wall, 0.95], [postM, post, 0.6], [netM, panel, 0.75]]) { L.forEach((q, i) => { if (Math.hypot(q[0] - h.x, q[1] - h.y, q[2] - h.z) < r) im.setMatrixAt(i, M4.makeScale(0, 0, 0)); }); im.instanceMatrix.needsUpdate = true; }
        if (!quiet) for (let i = 0; i < 24; i++) fly[nb++ % 70] = { x: h.x, y: h.y, z: h.z, vx: (R() - 0.5) * 9 - Math.sign(h.x) * 3, vy: 2 + R() * 6, vz: (R() - 0.5) * 9, r: R() * 6, t: 0 };
      }
      holes = list.length;
    };
    const debris = dt => {
      fly.forEach((f, i) => { if (f.t > 4) return; f.t += dt; f.vy -= m.world.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.y < 0.1) { f.y = 0.1; f.vy *= -0.4; f.vx *= 0.6; f.vz *= 0.6; } const s = f.t > 3.99 ? 0 : 0.22 * Math.min(1, (4 - f.t) * 2), a = f.r + f.t * Math.hypot(f.vx, f.vz); bits.setMatrixAt(i, M4.compose(p3.set(f.x, f.y, f.z), q4.setFromEuler(e3.set(a, a * 0.7, 0)), s3.set(s, s, s))); });
      if (fly.length) bits.instanceMatrix.needsUpdate = true;
    };
    // Tribunes et public : trois modèles de spectateur, assis ou bras levés
    const st = [], seats = []; for (let r = 0; r < 6; r++) { for (let i = 0; i < m.L + 8; i++) { st.push([-hx - 3.5 + i, 0.45 + r * 0.8, -hz - 2.6 - r, r % 2 ? '#e9edf2' : '#d5dce6']); seats.push([-hx - 3.5 + i, 1.0 + r * 0.8, -hz - 2.75 - r, 0]); } for (let i = 0; i < m.W; i++) for (const s of [-1, 1]) { st.push([s * (hx + 4.6 + r), 0.45 + r * 0.8, -hz + 0.5 + i, r % 2 ? '#e9edf2' : '#d5dce6']); seats.push([s * (hx + 4.75 + r), 1.0 + r * 0.8, -hz + 0.5 + i, -s * PI / 2]); } }
    cubes(st, [1, 0.8, 1]); cubes(st.filter(q => q[1] > 0.5).map(q => [q[0], q[1] / 2 - 0.2, q[2], '#aeb9c7']), [1, 2.4, 1], false);
    const fans = []; const SH = ['#ff4d43', '#ff4d43', '#2d6df6', '#2d6df6', '#ffffff', '#ffd046', '#1f2a44', '#ff8fc0'];
    for (let k = 0; k < 16; k++) {
      const v = new Vox(), sk = SKIN[k % 6], h = HAIR[(k * 5) % 6], c = SH[k % 8], up = k % 3 === 0; v.fill(-2, 0, -1, 4, 4, 3, c).fill(-1, 4, -1, 3, 3, 3, sk).fill(-1, 6, -1, 3, 2, 3, k % 4 === 1 ? c : h).set(-1, 5, 1, '#1b1b22').set(1, 5, 1, '#1b1b22'); if (up) v.fill(-3, 3, 0, 1, 4, 1, c).fill(2, 3, 0, 1, 4, 1, c).set(-3, 7, 0, sk).set(2, 7, 0, sk); else v.fill(-3, 1, 0, 1, 3, 1, c).fill(2, 1, 0, 1, 3, 1, c);
      const mine = seats.filter((_, i) => (i * 7 + (i >> 3)) % 17 === k), im = new T.InstancedMesh(v.geo(0.13, 0, -0.18, 0, R), V, mine.length); mine.forEach((q, i) => im.setMatrixAt(i, M4.makeRotationY(q[3]).setPosition(q[0], q[1], q[2]))); im.castShadow = !lite; im.receiveShadow = !lite; im.frustumCulled = false; root.add(im); fans.push(im);
    }
    // Paysage en gros cubes : collines, arbres, nuages, montgolfière
    const land = []; for (let x = -46; x < 46; x += 2) for (let z = 0; z < 9; z++) { const h = Math.round(2 + z * 0.8 + Math.sin(x * 0.13) * 2.4 + Math.cos(x * 0.07 + z) * 2); land.push([x, h / 2 * 2 - 6, -hz - 14 - z * 2, ['#6dbd4e', '#62b047', '#79c85a'][Math.floor(R() * 3)]]); }
    cubes(land.map(q => [q[0], q[1], q[2], q[3]]), [2, 12, 2], false);
    const tree = (x, y, z, s, c) => { const v = new Vox(), r = 3 + Math.floor(R() * 2); v.fill(0, 0, 0, 1, 4, 1, '#8a5a36'); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let d = -r; d <= r; d++) if (a * a + b * b * 1.1 + d * d < r * r + R() * 3 - 0.5) v.set(a, b + 4 + r - 1, d, c[Math.floor(R() * c.length)]); root.add(mesh(v.geo(s, 0, 0, 0, R), V, x, y, z, false)); };
    const G1 = ['#3f9a46', '#4aab50', '#378a3f'], G2 = ['#ff9ec2', '#ffb3d0', '#f588b2'], G3 = ['#ffb03b', '#ff9a2e', '#ffc355'];
    for (let i = 0; i < 24; i++) tree(-44 + i * 3.8 + R() * 2, 0.5 + (i % 3) * 2.5, -hz - 11 - (i % 3) * 5, 0.5 + R() * 0.15, [G1, G1, G2, G1, G3][i % 5]);
    const cl = []; for (let i = 0; i < 9; i++) { const x = -48 + i * 12 + R() * 5, y = 17 + R() * 7, w = 3 + Math.floor(R() * 4); for (let a = 0; a < w; a++) for (let b = 0; b < 2; b++) for (let d = 0; d < 2; d++) if (!(b && (a === 0 || a === w - 1))) cl.push([x + a * 1.5, y + b * 1.5, -hz - 36 + d * 1.5, '#ffffff']); } cubes(cl, 1.5, false);

    // Joueurs : cubes de 7,5 cm, articulés
    const S = 0.075;
    const player = (team, kit, i, gk, num) => {
      const c = kits(team, kit, gk), sk = SKIN[(i * 2 + team) % 6], hr = HAIR[(i + team * 3) % 6], bt = ['#ff4f8b', '#d8ff3e', '#ff7a2f', '#39e0ff', '#ffffff'][(i + team) % 5], K = '#1a1a22', add = (p, v, ox, oy, oz) => p.add(mesh(v.geo(S, ox * S, oy * S, oz * S, R, 0.035), V, 0, 0, 0, true, true));
      const g0 = grp(scene), body = grp(g0), hips = grp(body, 0, 0.86, 0), torso = grp(hips, 0, 0.1, 0), head = grp(torso, 0, 0.62, 0);
      add(hips, new Vox().fill(0, 0, 0, 7, 3, 4, c.b), -3.5, -1.6, -2);
      const tv = new Vox().fill(0, 0, 0, 7, 8, 4, c.a); tv.fill(0, 7, 0, 7, 1, 4, (x) => x > 1 && x < 5 ? c.b : c.a); tv.fill(0, 0, 0, 7, 1, 4, c.b);
      const ds = String(num), w = ds.length * 4 - 1; [...ds].forEach((d, k) => DIG[d].forEach((row, y) => { for (let x = 0; x < 3; x++) if (row & (4 >> x)) { const X = 3 + Math.floor(w / 2) - (k * 4 + x); if (X >= 0 && X < 7) tv.set(X, 6 - y, 0, c.b); } })); tv.set(4, 5, 3, c.b).set(5, 5, 3, c.b);
      add(torso, tv, -3.5, 0.2, -2);
      const h = new Vox().fill(1, 0, 1, 3, 1, 3, sk).fill(-1, 1, -1, 7, 6, 7, sk); h.set(1, 4, 5, K).set(3, 4, 5, K).set(1, 3, 5, K).set(3, 3, 5, K).set(2, 1, 5, '#b5655a').set(2, 3, 6, sk).set(-2, 3, 2, sk).set(6, 3, 2, sk);
      const k = (i + team) % 5; h.fill(-1, 6, -1, 7, 2, 7, hr).fill(-1, 2, -1, 7, 4, 2, hr);
      if (k === 0) h.fill(-2, 5, -2, 9, 5, 7, (x, y, z) => (x === 0 || x === 8) && (y === 4 || z === 0) ? null : hr); if (k === 1) h.fill(-1, 8, -1, 7, 2, 7, hr); if (k === 2) h.fill(1, 8, 0, 3, 3, 3, hr); if (k === 3) h.fill(-1, 6, -1, 7, 2, 7, bt).fill(-1, 6, 6, 7, 1, 2, bt); if (k === 4) h.fill(2, 8, -1, 1, 2, 7, hr);
      add(head, h, -2.5, 0, -2.5); head.scale.setScalar(0.95);
      const limb = (p, x, y, v1, y1, l, v2, ox) => { const a = grp(p, x, y, 0); add(a, v1, -1.5, y1, -1.5); const b = grp(a, 0, -l, 0); add(b, v2, ox === undefined ? -1.5 : ox, 0, -1.5); return [a, b]; };
      const arms = [-1, 1].map(s => { const [a, b] = limb(torso, s * 0.375, 0.53, new Vox().fill(0, 0, 0, 3, 4, 3, (x, y) => y ? c.a : c.b), -2.9, 0.23, new Vox().fill(0, -5, 0, 3, 5, 3, sk)); return { a, b, s }; });
      const legs = [-1, 1].map(s => { const [a, b] = limb(hips, s * 0.145, -0.05, new Vox().fill(0, 0, 0, 3, 5, 3, (x, y) => y > 1 ? c.b : sk), -4.4, 0.33, new Vox().fill(0, -5, 0, 3, 5, 3, (x, y) => y === 4 ? c.b : c.a).fill(0, -6, 0, 3, 2, 5, (x, y, z) => z > 2 && y ? null : bt)); return { a, b, s }; });
      // Le même corps en gros cubes, pour l'explosion : [x, y, z, couleur]
      const B = 0.15, home = [], blk = (x0, y0, z0, w, h, d, f) => { for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) home.push([(x0 + x) * B, (y0 + y + 0.5) * B, (z0 + z) * B, typeof f === 'function' ? f(x, y, z) : f]); };
      for (const s of [-1, 1]) { blk(s > 0 ? 0.5 : -1.5, 0, -0.5, 2, 5, 2, (x, y) => y < 1 ? bt : y < 3 ? c.a : y === 3 ? sk : c.b); blk(s > 0 ? 2.1 : -3.1, 5, -0.3, 1, 5, 1, (x, y) => y > 2 ? c.a : sk); }
      blk(-1.5, 5, -0.5, 4, 5, 2, (x, y) => y ? c.a : c.b); blk(-1, 10, -1, 3, 3, 3, (x, y, z) => y > 1 || !z ? hr : sk);
      const bm = new T.InstancedMesh(box(B * 0.96, B * 0.96, B * 0.96), new T.MeshLambertMaterial({ color: '#fff' }), home.length), r1 = seeded(77 + i * 13 + team * 5);
      home.forEach((q, j) => { bm.setColorAt(j, col.set(q[3])); const a = r1() * PI * 2, v = 0.6 + r1() * 3.4; q.push(Math.cos(a) * v, 1.5 + r1() * 5.5, Math.sin(a) * v, r1() * 9 - 4.5, r1() * 0.25); });
      bm.castShadow = true; bm.receiveShadow = true; bm.frustumCulled = false; bm.visible = false; g0.parent.add(bm);
      return { g: g0, body, hips, torso, head, arms, legs, bm, home };
    };
    // Explosion : tout dépend de l'avancement t (0 à 1), donc identique au ralenti et à distance
    const burst = (r, v, t, push) => {
      const cy = Math.cos(yaw(v.h)), sy = Math.sin(yaw(v.h)), g = m.world.g * 0.8, tau = t * 1.6, bx = Math.cos(v.d) * push, bz = Math.sin(v.d) * push;
      r.home.forEach((q, j) => {
        const hx0 = q[0] * cy + q[2] * sy, hz0 = -q[0] * sy + q[2] * cy, land = (q[5] + Math.sqrt(q[5] * q[5] + 2 * g * q[1])) / g, w = Math.min(tau, land);
        const k = ease(clamp01((t - 0.55 - q[8] * 0.6) / 0.3)), x = hx0 + (q[4] + bx) * w, z = hz0 + (q[6] + bz) * w, y = Math.max(0.08, q[1] + q[5] * tau - g * tau * tau / 2);
        const a = q[7] * w * (1 - k); M4.compose(p3.set(v.x + x + (hx0 - x) * k, y + (q[1] - y) * k, v.z + z + (hz0 - z) * k), q4.setFromEuler(e3.set(a, yaw(v.h) + a * 0.6, 0)), s3.setScalar(1 + 0.45 * Math.min(1, t * 8) * (1 - k))); r.bm.setMatrixAt(j, M4);
      });
      r.bm.instanceMatrix.needsUpdate = true;
    };
    const clamp01 = v => Math.max(0, Math.min(1, v));
    const pose = (r, v, time) => {
      const b = v.a === 'boom', c = v.a === 'cele' && v.d === 5; r.g.visible = !b && !c; r.bm.visible = b || c;
      if (b) burst(r, v, v.t, 2.2); else if (c) burst(r, { ...v, d: 0 }, (v.t % 1.9) / 1.9, 0); else poseRig(r, v, time);
    };
    const bv = new Vox(); for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++) { const d = Math.hypot(x, y, z); if (d < 3.4) { const e = [Math.abs(x), Math.abs(y), Math.abs(z)].sort(); bv.set(x, y, z, (e[2] === 3 && e[0] + e[1] <= 1) || (e[0] === 2 && e[2] === 2) ? '#23232e' : '#ffffff'); } }
    const ball = grp(scene); ball.add(mesh(bv.geo(0.066, -0.033, -0.033, -0.033, R, 0.02), V));

    // Traînée de feu de la super frappe
    const trail = [], fire = new T.InstancedMesh(box(1, 1, 1), new T.MeshBasicMaterial({ color: '#fff' }), 40); for (let i = 0; i < 40; i++) fire.setColorAt(i, col.set(i < 8 ? '#fff3a0' : i < 20 ? '#ffb020' : i < 32 ? '#ff5a1f' : '#7a2a1a')); fire.frustumCulled = false; fire.visible = false; root.add(fire);
    const flame = b => {
      if (b.f) for (let i = 0; i < 4; i++) trail.unshift([b.x + (Math.random() - 0.5) * 0.4, b.y + (Math.random() - 0.5) * 0.4, b.z + (Math.random() - 0.5) * 0.4]); else if (trail.length) trail.splice(-3);
      if (trail.length > 40) trail.length = 40; fire.visible = trail.length > 0; if (!fire.visible) return;
      for (let i = 0; i < 40; i++) { const q = trail[i], s = q ? 0.42 * (1 - i / 44) : 0; fire.setMatrixAt(i, M4.makeScale(s, s, s).setPosition(q ? q[0] : 0, q ? q[1] : 0, q ? q[2] : 0)); } fire.instanceMatrix.needsUpdate = true;
    };

    // Flou de miniature : net au centre de l'image, doux en haut et en bas
    const rt = new T.WebGLRenderTarget(4, 4, { samples: lite ? 2 : 4, type: half ? T.HalfFloatType : T.UnsignedByteType }), qs = new T.Scene(), oc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sz = new T.Vector2();
    const pm = new T.ShaderMaterial({ depthTest: false, uniforms: { t: { value: rt.texture }, res: { value: new T.Vector2() } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform sampler2D t;uniform vec2 res;varying vec2 u;
      void main(){float d=smoothstep(.33,.62,abs(u.y-.45));vec3 c=texture2D(t,u).rgb;float w=1.;for(int i=1;i<22;i++){float f=float(i),a=f*2.39996,r=sqrt(f/22.)*d*9.*res.y/720.;c+=min(texture2D(t,u+vec2(cos(a),sin(a))*r/res).rgb,vec3(1.5));w+=1.;}c/=w;
      float l=dot(c,vec3(.25,.6,.15));c=mix(vec3(l),c,1.12);c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c,1.);}` });
    qs.add(new T.Mesh(new T.PlaneGeometry(2, 2), pm));
    const post_ = (r, s, cam) => { r.getDrawingBufferSize(sz); if (rt.width !== sz.x || rt.height !== sz.y) { rt.setSize(sz.x, sz.y); pm.uniforms.res.value.copy(sz); } r.setRenderTarget(rt); r.render(s, cam); r.setRenderTarget(null); r.render(qs, oc); };
    let last = 0; return { ball, player, pose, smash, flame, post: post_, dispose() { rt.dispose(); pm.dispose(); }, tick: (t, hype) => { debris(Math.min(0.05, t - last)); last = t; fans.forEach((f, i) => { f.position.y = Math.abs(Math.sin(t * (2.5 + hype * 6) + i * 1.3)) * (0.03 + hype * 0.32); }); } };
  }
  return { build };
})();
