/* Décor du jeu, en voxel : tout est fait de petits cubes, vu comme une maquette (flou de miniature). */
const Voxel = (() => {
  const T = THREE, PI = Math.PI, { SKIN, HAIR, LOOK, tex, mesh, box, grp, seeded, lines, pitch, sun, kits, poseRig, yaw, ease } = Kit;
  const col = new T.Color(), FACE = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  // Une cellule tient en un seul nombre, bien plus rapide à retrouver qu'un texte (coordonnées de -512 à 511)
  const key = (x, y, z) => x + 512 + (y + 512) * 1024 + (z + 512) * 1048576, cell = k => [k % 1024 - 512, Math.floor(k / 1024) % 1024 - 512, Math.floor(k / 1048576) - 512];
  // Cellules -> couleur. Seules les faces visibles sont gardées, avec ombre de contact dans les coins.
  class Vox {
    constructor() { this.c = new Map(); }
    set(x, y, z, c) { this.c.set(key(x, y, z), c); return this; }
    has(x, y, z) { return this.c.has(key(x, y, z)); }
    fill(x0, y0, z0, w, h, d, c) { for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) { const v = typeof c === 'function' ? c(x, y, z) : c; if (v) this.set(x0 + x, y0 + y, z0 + z, v); } return this; }
    // Cases occupées, dans un tableau plein : bien plus rapide à consulter que la Map, qui sert à l'ordre et aux couleurs
    grid() {
      const l = [1e9, 1e9, 1e9], h = [-1e9, -1e9, -1e9], cells = []; for (const [k, c] of this.c) { const p = cell(k); cells.push([p[0], p[1], p[2], c]); for (let a = 0; a < 3; a++) { if (p[a] < l[a]) l[a] = p[a]; if (p[a] > h[a]) h[a] = p[a]; } }
      const w = h[0] - l[0] + 3, d = w * (h[1] - l[1] + 3), g = new Uint8Array(cells.length ? d * (h[2] - l[2] + 3) : 0), o = 1 - l[0] + (1 - l[1]) * w + (1 - l[2]) * d; // une case vide tout autour
      for (const p of cells) g[o + p[0] + p[1] * w + p[2] * d] = 1; return { g, o, step: [1, w, d], cells };
    }
    // Le même objet en cubes deux fois plus fins, arêtes adoucies. paint(x, y, z, couleur) : retouche d'un petit cube
    fine(paint) {
      const out = new Vox(), { g, o, step, cells } = this.grid();
      for (const [X, Y, Z, c] of cells) {
        const at = o + X + Y * step[1] + Z * step[2];
        for (let i = 0; i < 8; i++) {
          const a = i & 1, b = i >> 1 & 1, d = i >> 2; let e = 0;
          for (let k = 0; k < 3; k++) { const n = (k ? k > 1 ? d : b : a) ? step[k] : -step[k]; if (!g[at + n] && g[at - n]) e++; }
          if (e < 2) { const x = X * 2 + a, y = Y * 2 + b, z = Z * 2 + d; out.set(x, y, z, paint ? paint(x, y, z, c) || c : c); }
        }
      }
      return out;
    }
    geo(s, ox, oy, oz, rnd, vary = 0.05) {
      const P = [], N = [], C = [], I = [], { g, o, step, cells } = this.grid(), O = [ox, oy, oz], tone = new Map(), q = [0, 0, 0], ao = [0, 0, 0, 0];
      for (const p of cells) {
        const sh = 1 + (rnd() - 0.5) * 2 * vary, at = o + p[0] + p[1] * step[1] + p[2] * step[2]; let t = tone.get(p[3]); if (!t) { col.set(p[3]); tone.set(p[3], t = [col.r, col.g, col.b]); }
        for (let k = 0; k < 6; k++) {
          const a = k >> 1, up = !(k & 1), n = at + (up ? step[a] : -step[a]); if (g[n]) continue;
          const u = (a + 1) % 3, w = (a + 2) % 3, b = P.length / 3;
          for (let v = 0; v < 4; v++) {
            const i = v === 1 || v === 2 ? 1 : 0, j = v > 1 ? 1 : 0; q[a] = p[a] + (up ? 1 : 0); q[u] = p[u] + i; q[w] = p[w] + j;
            P.push(q[0] * s + O[0], q[1] * s + O[1], q[2] * s + O[2]); N.push(FACE[k][0], FACE[k][1], FACE[k][2]);
            const du = i ? step[u] : -step[u], dw = j ? step[w] : -step[w], e = g[n + du], f = g[n + dw], c = e && f ? 3 : e + f + g[n + du + dw], l = sh * (1 - c * 0.16);
            ao[v] = c; C.push(t[0] * l, t[1] * l, t[2] * l);
          }
          const r = ao[0] + ao[2] > ao[1] + ao[3] ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3]; if (!up) r.reverse(); for (const v of r) I.push(v + b);
        }
      }
      const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); G.setAttribute('color', new T.Float32BufferAttribute(C, 3)); G.setIndex(I); return G;
    }
  }
  const DIG = { 2: [7, 1, 7, 4, 7], 3: [7, 1, 7, 1, 7], 4: [5, 5, 7, 1, 1], 6: [7, 4, 7, 5, 7], 8: [7, 5, 7, 5, 7], 0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 5: [7, 4, 7, 1, 7], 7: [7, 1, 1, 2, 2], 9: [7, 5, 7, 1, 7] }; // chiffres 3 x 5

  const shade = (c, k) => '#' + new T.Color(c).multiplyScalar(k).getHexString();
  // Ambiance de chaque terrain
  const PLACES = [
    null, // le parc : voir MOOD
    { sky: '#ff9f7d', fog: ['#ffb591', 70, 190], hemi: ['#ffe3d6', '#6a5a7a', 1.7], sun: ['#ffd3a1', 2.7], turf: ['#2f74c8', '#2a69b8'], line: '#ffffff', tuft: [], soil: '#4a4560', cloud: '#ffd9cf' },
    { sky: '#6fdcf5', fog: ['#a5ecf7', 80, 200], hemi: ['#eafaff', '#c9a96a', 1.7], sun: ['#fff2cf', 2.9], turf: ['#f2d793', '#eacb80'], line: '#1f6fd0', tuft: ['#fff3d0', '#d9b667', '#ff9e86'], soil: '#efd08a', cloud: '#ffffff' },
    { sky: '#0a0f24', fog: ['#0a0f24', 150, 400], hemi: ['#c9d4ff', '#4a4d63', 1.35], sun: ['#ffffff', 3.1], turf: ['#b4b8c8', '#a7abbd'], line: '#ffd046', tuft: ['#8f94a8', '#c9cddb', '#7d8297'], soil: '#8d91a5', cloud: null }
  ];
  // Le parc, en fin de journée ou de nuit. dome : dégradé du ciel ; at : position du soleil ; rim : lumière à contre-jour ; far : teinte du paysage ; bloom, cut : force et seuil du halo ; warm, cool : teinte des clairs et des sombres
  const MOOD = {
    soir: { sky: '#f6c79a', dome: ['#4f78c4', '#9db4dc', '#ffd3a0', '#ffb877'], fog: ['#f3c6a0', 60, 170], hemi: ['#c3d3ff', '#8f9a55', 1.75], sun: ['#ffd095', 4.7], at: [-26, 21, 13], rim: ['#ff9d62', 1.1, [16, 9, -26]], turf: ['#5dba3e', '#48a236'], line: '#fbf8f4', tuft: ['#6cc646', '#52a83a', '#83cf4e'], soil: '#7aa850', cloud: '#ffdcc4', far: '#ffffff', bloom: 0.5, cut: 1.25, warm: [1.04, 1.0, 0.93], cool: [0.94, 0.98, 1.08] },
    nuit: { sky: '#111c40', dome: ['#070c20', '#0f1a3f', '#22356e', '#38518f'], fog: ['#1a2a58', 50, 190], hemi: ['#a9bdff', '#3a4a4a', 1.15], sun: ['#f2f6ff', 3.5], at: [-20, 27, 15], rim: ['#8fb4ff', 1.5, [18, 16, -24]], turf: ['#4fa53d', '#3d8c36'], line: '#ffffff', tuft: ['#5cb347', '#45983c', '#6dbd50'], soil: '#2c4a3c', cloud: null, far: '#4a5a8c', bloom: 0.8, cut: 1.5, warm: [1.0, 1.0, 1.0], cool: [0.9, 0.97, 1.14] }
  };
  // Images de travail du flou et du halo : les mêmes d'un décor à l'autre, sinon chaque changement les redemande à la carte graphique
  let lens = null;
  const lenses = (lite, half) => {
    if (lens) return lens; const type = half ? T.HalfFloatType : T.UnsignedByteType, small = () => new T.WebGLRenderTarget(4, 4, { type, depthBuffer: false }), full = n => new T.WebGLRenderTarget(n, n, { samples: lite ? 2 : 4, type });
    return lens = { rt: full(4), b1: small(), b2: small(), tiny: full(16) };
  };
  // Construit par étapes : chaque « yield » est un endroit où l'on peut s'arrêter pour laisser passer une image, et reprendre à la suivante
  function* build(scene, m, { lite = false, half = true, place = 0, calm = false, kit } = {}) {
    const night = place === Sim.NIGHT; if (night) place = 0; // même terrain, autre lumière
    const W = place ? { far: '#ffffff', bloom: 0.45, cut: 1.2, warm: [1, 1, 1], cool: [0.97, 0.99, 1.04], ...(PLACES[place] || PLACES[1]) } : MOOD[night ? 'nuit' : 'soir'];
    const root = grp(scene), R = seeded(1234), hx = m.L / 2, hz = m.W / 2, M4 = new T.Matrix4();
    scene.background = new T.Color(W.sky); scene.fog = new T.Fog(...W.fog);
    root.add(new T.HemisphereLight(...W.hemi)); const light = sun(root, m, ...W.sun, W.at || [-17, 25, 14]); if (W.rim) { const l = new T.DirectionalLight(W.rim[0], W.rim[1]); l.position.set(...W.rim[2]); root.add(l); } if (lite) light.shadow.mapSize.set(1024, 1024);
    const V = new T.MeshLambertMaterial({ vertexColors: true }), VF = new T.MeshLambertMaterial({ vertexColors: true, color: W.far });
    // Grand terrain : la lumière suit la caméra, pour que les ombres restent nettes sur la partie visible
    const LX0 = light.position.x, slack = Math.max(0, hx + 6 - 42), ext = Math.max(0, hx - 33); if (slack) root.add(light.target); // ext : mètres de paysage à ajouter de chaque côté
    const follow = x => { if (!slack) return; x = Math.round(Sim.clamp(x, -slack, slack)); light.position.x = LX0 + x; light.target.position.x = x; };
    // Ciel en dégradé
    if (W.dome) { const t = tex(4, 256, c => { const g = c.createLinearGradient(0, 0, 0, 256); [0, 0.28, 0.44, 0.5].forEach((q, i) => g.addColorStop(q, W.dome[i])); c.fillStyle = g; c.fillRect(0, 0, 4, 256); }), d = new T.Mesh(new T.SphereGeometry(190, 24, 24), new T.MeshBasicMaterial({ map: t, side: T.BackSide, fog: false, depthWrite: false })); d.renderOrder = -1; root.add(d); }
    const cubes = (list, s, cast = true) => { // list : [x, y, z, couleur, échelle]
      const im = new T.InstancedMesh(box(1, 1, 1), new T.MeshLambertMaterial({ color: '#fff' }), list.length), sv = s.length ? s : [s, s, s];
      list.forEach((q, i) => { const k = q[4] || 1; M4.makeScale(sv[0] * k, sv[1] * k, sv[2] * k).setPosition(q[0], q[1], q[2]); im.setMatrixAt(i, M4); im.setColorAt(i, col.set(q[3]).multiplyScalar(0.94 + R() * 0.12)); });
      im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false; root.add(im); return im;
    };
    // Pelouse en dalles de 12,5 cm (25 sur téléphone) : bandes de tonte croisées, nuances larges, usure devant les buts et au centre, brins d'herbe
    const g = lite ? 4 : 8, nw = Math.round(m.L * g), nh = Math.round(m.W * g), [A, B] = W.turf.map(c => new T.Color(c));
    const grid = Array.from({ length: 4096 }, () => R()), nz = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j), at = (a, b) => grid[((b & 63) << 6) + (a & 63)]; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
    const worn = (x, z) => place ? 0 : Math.max(0, 1 - Math.hypot((Math.abs(x) - hx + 1.2) / 3.2, z / (m.gw * 0.75)), 0.75 - Math.hypot(x, z) / 3.4) * (0.2 + nz(x * 1.7 + 40, z * 1.7 + 40));
    const WORN = new T.Color('#a89a55'), DRY = new T.Color('#9db04a'), DEEP = new T.Color('#2f7a3a');
    yield; const im = new ImageData(nw, nh);
    for (let y = 0; y < nh; y++) {
      if (y % 16 === 15) yield;
      for (let x = 0; x < nw; x++) {
        const X = x / g - hx, Z = y / g - hz, big = nz(X * 0.16 + 9, Z * 0.16 + 9), mid = nz(X * 0.8 + 20, Z * 0.8), i = (y * nw + x) * 4;
        col.copy(Math.floor(x / nw * 14) % 2 ? A : B); if (!place) { if (Math.floor(y / nh * 8) % 2) col.multiplyScalar(0.93); col.lerp(DRY, Math.max(0, big - 0.6) * 0.4).lerp(DEEP, Math.max(0, 0.45 - big) * 0.6); }
        const w = worn(X, Z); if (w > 0.12 && R() < w * 1.5) col.lerp(WORN, Math.min(0.75, w * 1.3));
        if (night) { let l = 0; for (const a of [-1, 1]) for (const b of [-1, 1]) l += Math.exp(-(((X - a * hx * 0.42) / (hx * 0.42)) ** 2 + ((Z - b * hz * 0.38) / (hz * 0.6)) ** 2)); col.multiplyScalar(0.42 + 0.72 * Math.min(1, l * 0.8)); }
        else if (!place) { const l = nz(X * 0.05 + 3, Z * 0.05 + 7); col.multiplyScalar(0.86 + l * 0.3); col.r *= 1 + l * 0.16; }
        col.multiplyScalar(0.9 + mid * 0.12 + R() * 0.1); im.data[i] = Math.pow(col.r, 1 / 2.2) * 255; im.data[i + 1] = Math.pow(col.g, 1 / 2.2) * 255; im.data[i + 2] = Math.pow(col.b, 1 / 2.2) * 255; im.data[i + 3] = 255;
      }
    }
    yield; const turf = tex(nw, nh, c => c.putImageData(im, 0, 0));
    turf.magFilter = T.NearestFilter; pitch(root, m, new T.MeshLambertMaterial({ map: turf }));
    const lc = document.createElement('canvas'); lc.width = nw; lc.height = nh; const lx = lc.getContext('2d', { willReadFrequently: true }); lines(lx, m, g, { line: '#fff', lw: lite ? 0.25 : 0.2 });
    yield; const px = lx.getImageData(0, 0, nw, nh).data, ln = [], tuft = [], dens = lite ? 0.006 : 0.022;
    for (let y = 0; y < nh; y++) { if (y % 32 === 31) yield; for (let x = 0; x < nw; x++) { const X = -hx + (x + 0.5) / g, Z = -hz + (y + 0.5) / g; if (px[(y * nw + x) * 4 + 3] > 105) { if (R() > worn(X, Z) * 0.2) ln.push([X, 0.008, Z, W.line]); } else if (W.tuft.length && R() < dens * (Math.max(0, nz(X * 0.5, Z * 0.5 + 30) - 0.42) * 5 + 4 * Math.max(0, Math.abs(Z) - hz + 1.1)) * (1 - Math.min(1, worn(X, Z) * 2))) tuft.push([X, 0.03, Z, W.tuft[Math.floor(R() * 3)], 0.6 + R() * 0.8]); } }
    yield; cubes(ln, [1 / g, 0.03, 1 / g], false); yield; if (tuft.length) cubes(tuft, place ? [0.09, 0.1, 0.09] : [0.045, 0.1, 0.045], false);
    const soil = mesh(new T.PlaneGeometry(260, 200), new T.MeshLambertMaterial({ color: W.soil }), 0, place === 1 ? -22 : -0.05, 0, false, true); soil.rotation.x = -PI / 2; root.add(soil);
    yield;
    // Couloir autour du terrain, fermé par un muret bas
    const OUT = Sim.OUT, lane = mesh(new T.PlaneGeometry(m.L + 2 * OUT, m.W + 2 * OUT), new T.MeshLambertMaterial({ color: [night ? '#a8694f' : '#c9805a', '#6d6590', '#e6c98a', '#959ab0'][place] }), 0, -0.02, 0, false, true); lane.rotation.x = -PI / 2; root.add(lane);
    const rim = []; for (let x = -hx - OUT - 0.25; x <= hx + OUT + 0.3; x += 0.5) { if (Math.abs(x) > (m.law ? 6.6 : 2.7)) rim.push([x, 0.3, -hz - OUT - 0.25, '#e9edf2']); rim.push([x, 0.02, hz + OUT + 0.25, '#e9edf2']); } for (let z = -hz - OUT + 0.25; z < hz + OUT; z += 0.5) for (const s of [-1, 1]) rim.push([s * (hx + OUT + 0.25), 0.3, z, '#e9edf2']);
    cubes(rim, [0.5, 0.6, 0.5]);
    yield;
    // Clôture de briques colorées, par panneaux destructibles : le cinquième champ relie chaque brique à son panneau
    const wall = [], BR = ['#ff6257', '#ffd046', '#3fb0ff', '#ffffff'], put = (x, z, h, k, id) => { for (let j = 0; j < h; j++) wall.push(Object.assign([x, 0.25 + j * 0.5, z, h > 1 && j === h - 1 ? '#ffffff' : BR[(k >> 2) % 4]], { id })); };
    for (let i = 0; i < m.L * 2; i++) { const x = -hx + 0.25 + i * 0.5; put(x, -hz - 0.25, 2, i, Sim.panel(m, 0, x)); put(x, hz + 0.25, 1, i, Sim.panel(m, 1, x)); }
    for (const s of [-1, 1]) for (let i = 0; i < m.W * 2; i++) { const z = -hz + 0.25 + i * 0.5; if (Math.abs(z) > m.gw / 2 + 0.1) put(s * (hx + 0.25), z, 2, i, Sim.panel(m, s > 0 ? 3 : 2, z)); }
    const wallM = cubes(wall, 0.5);
    // Portillon : devant le tunnel, la clôture s'enfonce dans le sol pendant l'entrée des équipes. k : 0 fermé, 1 ouvert
    const door = wall.map((q, i) => i).filter(i => wall[i][2] < -hz && Math.abs(wall[i][0]) < 2); let ajar = 0;
    const gate = k => { if (k === ajar) return; ajar = k; for (const i of door) { const q = wall[i]; wallM.setMatrixAt(i, M4.makeScale(0.5, 0.5, 0.5).setPosition(q[0], q[1] - 1.1 * k, q[2])); } wallM.instanceMatrix.needsUpdate = true; };
    yield;
    // Zone interdite, avec les petites cages
    if (m.zone) for (const s of [-1, 1]) { const z = mesh(new T.CircleGeometry(m.zone, 28, s > 0 ? PI / 2 : -PI / 2, PI), new T.MeshBasicMaterial({ color: '#ff6257', transparent: true, opacity: 0.34, depthWrite: false }), s * hx, 0.03, 0, false); z.rotation.x = -PI / 2; root.add(z); }
    yield;
    // Buts
    const haloT = tex(128, 128, c => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,60,45,1)'); g.addColorStop(0.25, 'rgba(255,40,30,.55)'); g.addColorStop(1, 'rgba(255,20,20,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
    const beamT = tex(128, 64, c => { const g = c.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, 'rgba(255,60,45,.95)'); g.addColorStop(1, 'rgba(255,20,20,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 27); c.lineTo(128, 0); c.lineTo(128, 64); c.lineTo(0, 37); c.fill(); });
    const post = []; for (const s of [-1, 1]) { for (let y = 0; y < m.gh * 5; y++) for (const k of [-1, 1]) post.push([s * hx, 0.1 + y * 0.2, k * m.gw / 2, '#ffffff'], [s * (hx + Sim.NET), 0.1 + y * 0.2, k * m.gw / 2, '#dfe6ea', 0.7]); for (let z = -m.gw / 2; z <= m.gw / 2 + 0.01; z += 0.2) post.push([s * hx, m.gh, z, '#ffffff'], [s * (hx + Sim.NET), m.gh, z, '#dfe6ea', 0.7]); }
    const postM = cubes(post, 0.2);
    yield;
    // Gyrophare de but, sur un mât derrière chaque cage : s'allume quand le ballon est dedans
    const LY = m.gh + 0.75, LX = hx + Sim.NET + 0.25, lamps = [-1, 1].map(s => {
      const g = grp(root); g.position.set(s * LX, 0, 0);
      g.add(mesh(box(0.16, LY - 0.2, 0.16), new T.MeshLambertMaterial({ color: '#dfe6ea' }), 0, (LY - 0.2) / 2, 0), mesh(box(0.8, 0.2, 0.8), new T.MeshLambertMaterial({ color: '#23232e' }), 0, LY - 0.2, 0));
      const bulb = mesh(box(0.6, 0.6, 0.6), new T.MeshBasicMaterial({ color: '#7a1f1c' }), 0, LY + 0.2, 0, false), on = grp(g), turn = grp(on); g.add(bulb); on.position.y = LY + 0.2;
      const add = (map, w, h, o) => new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, transparent: true, opacity: o, side: T.DoubleSide, depthWrite: false }));
      const halo = new T.Sprite(new T.SpriteMaterial({ map: haloT, transparent: true, opacity: 0.8, depthWrite: false })); halo.scale.setScalar(5.5); on.add(halo);
      for (const k of [0, PI]) for (const r of [0, PI / 2]) { const a = grp(turn), q = add(beamT, 7, 2.4, 0.75); a.rotation.y = k; q.position.x = 3.5; q.rotation.x = r; a.add(q); }
      const spot = add(haloT, 11, 11, 0.55); spot.rotation.x = -PI / 2; spot.position.set(-s * 3.5, 0.06 - LY - 0.2, 0); on.add(spot);
      on.visible = false; return { s, bulb, on, turn, halo };
    });
    const lamp = (side, t) => lamps.forEach(l => { const v = l.s === side; if (l.on.visible !== v) { l.on.visible = v; l.bulb.material.color.set(v ? '#ff4a3d' : '#7a1f1c'); } if (v) { l.turn.rotation.y = t * 5; l.halo.scale.setScalar(5.5 + Math.sin(t * 5) * 0.6); } });
    yield;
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
    yield;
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
    yield;
    // Objets à casser : drapeaux, caisses, tonneaux et bancs
    const PROP = {
      flag: () => new Vox().fill(0, 0, 0, 1, 12, 1, '#ffffff').fill(1, 9, 0, 4, 3, 1, '#ff6257'),
      crate: () => new Vox().fill(-3, 0, -3, 7, 7, 7, (x, y, z) => [x, y, z].filter(v => v === 0 || v === 6).length > 1 ? '#8a5a36' : '#c98d52'),
      barrel: () => new Vox().fill(-3, 0, -3, 7, 9, 7, (x, y, z) => (x % 6 === 0 && z % 6 === 0) ? null : y === 2 || y === 6 ? '#ffffff' : '#3fb0ff'),
      bench: () => new Vox().fill(-8, 0, -1, 2, 3, 3, '#4b4657').fill(7, 0, -1, 2, 3, 3, '#4b4657').fill(-9, 3, -2, 19, 1, 5, '#ffd046')
    }, props = m.props.map(q => { const g = mesh(PROP[q.k]().geo(0.12, -0.06, 0, -0.06, R), V, q.x, 0, q.z); root.add(g); return g; });
    const spray = (x, y, z, n, f) => { for (let i = 0; i < n; i++) { const a = R() * 2 * PI, v = 1 + R() * f; fly[nb++ % 70] = { x: x + (R() - 0.5) * 1.4, y: y + R() * 0.6, z: z + (R() - 0.5) * 1.4, vx: Math.cos(a) * v, vy: 2 + R() * 5, vz: Math.sin(a) * v, r: R() * 6, t: 0 }; } };
    // État de la clôture et des objets : fissuré = briques de travers et assombries, cassé = gravats au sol
    const seen = {}, fence = (dmg, quiet) => {
      for (const k in dmg) {
        if (seen[k] === dmg[k]) continue; seen[k] = dmg[k]; const id = +k, gone = dmg[k] > 1;
        if (id >= 400) { const g = props[id - 400]; if (g && gone) { g.visible = false; if (!quiet) spray(g.position.x, 0.4, g.position.z, 16, 4); } continue; }
        let x = 0, z = 0, n = 0;
        wall.forEach((q, i) => {
          if (q.id !== id) return; x += q[0]; z += q[2]; n++;
          const h = Math.sin(i * 12.9) * 0.5, w = Math.sin(i * 7.7);
          if (!gone) { wallM.setMatrixAt(i, M4.compose(p3.set(q[0] + h * 0.12, q[1], q[2] + w * 0.07), q4.setFromEuler(e3.set(h * 0.25, w * 0.35, h * 0.3)), s3.set(0.45, 0.45, 0.45))); wallM.setColorAt(i, col.set(q[3]).multiplyScalar(0.62)); }
          else { const c = i % 3 ? 0 : 0.17; wallM.setMatrixAt(i, M4.compose(p3.set(q[0] + h * 0.7, 0.07, q[2] + w * 0.6), q4.setFromEuler(e3.set(0, h * 6, 0)), s3.set(c, c, c))); }
        });
        wallM.instanceMatrix.needsUpdate = true; if (wallM.instanceColor) wallM.instanceColor.needsUpdate = true;
        if (n && !quiet) spray(x / n, 0.4, z / n, gone ? 26 : 5, gone ? 6 : 2);
      }
    };
    const debris = dt => {
      fly.forEach((f, i) => { if (f.t > 4) return; f.t += dt; f.vy -= m.world.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.y < 0.1) { f.y = 0.1; f.vy *= -0.4; f.vx *= 0.6; f.vz *= 0.6; } const s = f.t > 3.99 ? 0 : 0.22 * Math.min(1, (4 - f.t) * 2), a = f.r + f.t * Math.hypot(f.vx, f.vz); bits.setMatrixAt(i, M4.compose(p3.set(f.x, f.y, f.z), q4.setFromEuler(e3.set(a, a * 0.7, 0)), s3.set(s, s, s))); });
      if (fly.length) bits.instanceMatrix.needsUpdate = true;
    };
    yield;
    // Tribunes, et le public (js/crowd.js)
    const st = [], seats = []; for (let r = 0; r < (place ? 2 : 6); r++) { for (let i = 0; i < m.L + 8; i++) { st.push([-hx - 3.5 + i, 0.45 + r * 0.8, -hz - OUT - 1.1 - r, !place ? (((i >> 2) + r) % 2 ? (night ? '#6d86c8' : '#5f86cf') : (night ? '#c9d3ea' : '#f1ece4')) : r % 2 ? '#e9edf2' : '#d5dce6']); seats.push([-hx - 3.5 + i, 1.0 + r * 0.8, -hz - OUT - 1.25 - r, 0]); } for (let i = 0; i < m.W; i++) for (const s of [-1, 1]) { st.push([s * (hx + OUT + 1.1 + r), 0.45 + r * 0.8, -hz + 0.5 + i, !place ? (((i >> 2) + r) % 2 ? (night ? '#6d86c8' : '#5f86cf') : (night ? '#c9d3ea' : '#f1ece4')) : r % 2 ? '#e9edf2' : '#d5dce6']); seats.push([s * (hx + OUT + 1.25 + r), 1.0 + r * 0.8, -hz + 0.5 + i, -s * PI / 2]); } }
    yield;
    // Tunnel des joueurs au milieu de la tribune du fond, un montant aux couleurs de chaque équipe
    const free = q => q[2] > -hz - OUT - 5.6 && q[2] < -hz - OUT && Math.abs(q[0]) < 3; for (const l of [st, seats]) l.splice(0, l.length, ...l.filter(q => !free(q)));
    { const v = new Vox().fill(-5, 0, 0, 10, 7, 10, (x, y, z) => { const a = x < 5 ? 0 : 1, inn = x > 1 && x < 8 && y < 5; if (inn) return z ? null : '#0d1120'; if (z < 9) return (x > 0 && x < 9 && y < 6) ? '#1b2136' : '#aeb9c7'; return y === 6 ? '#ffffff' : kit ? (y + x) % 2 ? kit[a].c : kit[a].s : '#3fb0ff'; }); root.add(mesh(v.geo(0.5, 0, 0, -hz - OUT - 5, R), V, 0, 0, 0, true, true)); }
    yield;
    // Prisons : une cage par équipe de chaque côté du tunnel, à la place des premiers rangs. La grille s'ouvre quand quelqu'un entre ou sort
    const CX = Sim.CELL, pens = []; // ouvertes sur le dessus et claires au fond, pour qu'on voie le prisonnier
    if (m.law) {
      for (const l of [st, seats]) l.splice(0, l.length, ...l.filter(q => !(q[2] > -hz - OUT - 3.2 && q[2] < -hz - OUT && Math.abs(q[0]) < 6.9)));
      for (const t of [0, 1]) {
        const s = t ? 1 : -1, K1 = kit ? kit[t].c : BR[t * 2], G = '#4a5268', g = grp(root, s * CX, 0, -hz - OUT);
        const v = new Vox().fill(-8, 0, -11, 16, 1, 11, '#7d8597').fill(-8, 1, -11, 16, 11, 1, (x, y) => (x + (y >> 1 & 1) * 2) % 4 === 0 || y % 2 === 0 ? '#c9cfdb' : '#e6eaf1').fill(-8, 12, -11, 16, 1, 1, G).fill(-8, 12, -1, 16, 1, 1, G).fill(-8, 12, -10, 1, 1, 9, G).fill(7, 12, -10, 1, 1, 9, G).fill(-8, 13, -1, 16, 2, 1, (x, y) => (x >> 1) % 2 ? K1 : '#ffffff').fill(-6, 1, -10, 12, 2, 2, '#8a5a36');
        for (const x of [-8, 7]) { v.fill(x, 1, -1, 1, 11, 1, G); for (let z = -9; z < -1; z += 3) v.fill(x, 1, z, 1, 11, 1, G); }
        g.add(mesh(v.geo(0.22, 0, 0, 0, R, 0.03), V, 0, 0, 0, true, true));
        // Barreaux fins et sans ombre portée : on voit qui est derrière
        const grille = (n, lock) => { const w = new Vox(), P = '#dfe5ef'; for (let x = 0; x < n; x += 4) w.fill(x, 2, 0, 1, 22, 1, P); for (const y of [2, 9, 23]) w.fill(0, y, 0, n, 1, 1, P); if (lock) w.fill(0, 7, 0, 3, 4, 2, '#ffd046'); return mesh(w.geo(0.11, 0, 0, -0.055, R, 0.03), V, 0, 0, 0, false); };
        const fix = grille(13), d = grp(g, 1.54, 0, -0.11), w = grille(15, true); fix.position.set(-1.54, 0, -0.11); w.position.x = -1.65; g.add(fix); d.add(w); pens.push({ d, k: 0 });
      }
    }
    // Grille ouverte tant qu'un joueur passe la porte
    const jail = (v, dt) => pens.forEach((c, t) => { const on = v.p.some((p, i) => m.players[i].team === t && (p.a === 'cuff' || p.a === 'free') && p.z < -hz - 0.5); c.k += ((on ? 1 : 0) - c.k) * (1 - Math.exp(-dt * 12)); c.d.rotation.y = c.k * 1.9; });
    cubes(st, [1, 0.8, 1]); cubes(st.filter(q => q[1] > 0.5).map(q => [q[0], q[1] / 2 - 0.2, q[2], '#aeb9c7']), [1, 2.4, 1], false);
    yield; const crowd = yield* Crowd.build(root, m, { V: night ? new T.MeshLambertMaterial({ vertexColors: true, color: '#8f9cd0' }) : V, Vox, R, seats, SKIN, HAIR, kit, place, lite, calm, land: (mat, c) => mark(mat, c) });
    const sway = [], blink = [];
    if (!place) {
      const zb = -hz - OUT, glowT = tex(128, 128, c => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,250,235,.5)'); g.addColorStop(1, 'rgba(255,240,210,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
      // Panneaux lumineux au pied des tribunes, écrits en pixels
      const word = 'VOXEL FOOTBALL', led = (w, x, z, ry) => {
        const pw = Math.round(w * 12), t = tex(pw, 12, c => { for (let i = 0; i * 80 < pw; i++) { const k = i % 2; c.fillStyle = k ? (kit ? kit[(i >> 1) % 2].c : '#3fb0ff') : '#16264a'; c.fillRect(i * 80, 0, 80, 12); c.fillStyle = k ? (kit ? kit[(i >> 1) % 2].s : '#fff') : '#ffe9b0'; c.font = 'bold 10px monospace'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText(k && kit ? String(kit[(i >> 1) % 2].n || '').toUpperCase() : word.slice(0, k ? 5 : 14), i * 80 + 40, 6.5, 76); } });
        t.magFilter = T.NearestFilter; const o = mesh(new T.PlaneGeometry(w, 1), new T.MeshBasicMaterial({ map: t, color: night ? '#ffffff' : '#d8d2cc' }), x, 0.55, z, false); o.rotation.y = ry; root.add(o);
      };
      const from = m.law ? 6.7 : 2.9, half = hx + OUT - from; led(half, -(from + half / 2), zb + 0.06, 0); led(half, from + half / 2, zb + 0.06, 0); led(m.W + 2 * OUT, -hx - OUT - 0.06 + 0.12, 0, PI / 2); led(m.W + 2 * OUT, hx + OUT - 0.06, 0, -PI / 2);
      yield;
      // Mur du fond coiffé d'une guirlande de fanions
      const back = [], pen = [], C2 = kit ? [kit[1].c, kit[1].s, kit[0].c, kit[0].s] : BR; for (let x = -hx - 4; x <= hx + 4; x += 1) { if (Math.abs(x) < 2.8) continue; for (let y = 0; y < 3; y++) back.push([x, 5.0 + y * 0.6, zb - 7.2, y === 2 ? '#f4f0ea' : night ? '#2a3a6c' : '#33508f']); }
      cubes(back, [1, 0.6, 0.6]);
      for (let x = -hx - 4; x <= hx + 4; x += 0.8) { const u = ((x + hx + 4) % 8) / 8, y = 8.2 - 4 * u * (1 - u) * 1.1; pen.push([x, y, zb - 6.8, C2[(x < 0 ? 0 : 2) + (Math.round(x / 0.8) & 1)]], [x, y - 0.24, zb - 6.8, C2[(x < 0 ? 0 : 2) + (Math.round(x / 0.8) & 1)], 0.55]); }
      cubes(pen, [0.44, 0.3, 0.08], false); const pole = []; for (let x = -hx - 4; x <= hx + 4.1; x += 8) for (let y = 0; y < 8; y++) pole.push([x, 6.6 + y * 0.22, zb - 6.85, '#f4f0ea']); cubes(pole, [0.16, 0.24, 0.16], false);
      // Grands drapeaux agités dans la tribune
      for (let i = 0; i < 10; i++) { const x = (i - 4.5) * (m.L / 10.5) + (i < 5 ? -1 : 1), t = x < 0 ? 1 : 0, K2 = kit ? kit[t] : { c: '#ff6257', s: '#fff' }, v = new Vox().fill(0, 0, 0, 1, 20, 1, '#e8dcc6').fill(1, 11, 0, 13, 8, 1, (a, b) => i % 3 === 0 ? (a < 4 ? K2.c : a < 9 ? '#ffffff' : K2.s) : i % 3 === 1 ? (b % 4 < 2 ? K2.c : K2.s) : (a > 4 && a < 9 && b > 1 && b < 6 ? K2.s : K2.c)), f = grp(root, x, 2.2 + (i % 3) * 0.8, zb - 2.4 - (i % 3)); f.add(mesh(v.geo(0.17, 0, 0, 0, R), V, 0, 0, 0, true, true)); sway.push(f); yield; }
      // Quatre pylônes d'éclairage
      for (const [x, z] of [[-hx - 9.5, zb - 6], [hx + 9.5, zb - 6], [-13, zb - 9.5], [13, zb - 9.5]]) {
        const v = new Vox(); for (let y = 0; y < 19; y++) { v.set(0, y, 0, '#c9d0dc').set(2, y, 0, '#c9d0dc'); if (y % 3 === 0) v.set(1, y, 0, '#aab3c4'); } v.fill(-4, 19, 0, 11, 7, 1, '#39435f'); const o = mesh(v.geo(0.5, -0.75, 0, 0, R), V, x, 0, z, true); root.add(o);
        const lp = []; for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) lp.push([x - 2 + a, 10.25 + b * 1.05, z + 0.55, night ? '#ffffff' : '#fff0c8']); const im = cubes(lp, [0.72, 0.72, 0.2], false); im.material.emissive.set(night ? '#ffffff' : '#ffdf9a'); im.material.emissiveIntensity = night ? 2.4 : 0.7;
        const h = new T.Sprite(new T.SpriteMaterial({ map: glowT, transparent: true, opacity: night ? 0.75 : 0.25, blending: T.AdditiveBlending, depthWrite: false, fog: false })); h.scale.setScalar(night ? 20 : 9); h.position.set(x, 11.3, z + 1); root.add(h); yield;
      }
      if (night) { // étoiles, et flashs de téléphones dans le public
        const st = []; for (let i = 0; i < 200; i++) st.push([-100 + R() * 200, 22 + R() * 60, zb - 110 + R() * 10, '#ffffff', 0.4 + R()]); const q = cubes(st, 0.34, false); q.material = new T.MeshBasicMaterial({ color: '#dfe8ff', fog: false });
        const n = 90, fl = seats.filter(() => R() < 0.2).slice(0, n), im = cubes(fl.map(q => [q[0], q[1] + 0.75, q[2] + 0.3, '#ffffff']), 0.11, false); im.material = new T.MeshBasicMaterial({ color: '#f4f8ff' }); blink.push([im, fl]);
      }
    }
    yield;
    // Paysage en gros cubes, propre à chaque terrain
    const wave = grp(root), vox = (v, s, x, y, z) => root.add(mesh(v.geo(s, 0, 0, 0, R), VF, x, y, z, false)), pick = l => l[Math.floor(R() * l.length)];
    const ballOf = (v, r, cy, c, sq = 1) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let d = -r; d <= r; d++) if (a * a + b * b * sq + d * d < r * r + R() * 3 - 0.5) v.set(a, b + cy, d, c(a, b, d)); return v; };
    if (W.cloud) { const cl = []; for (let i = 0; i < 9; i++) { const x = (-48 + i * 12) * (1 + ext / 48) + R() * 5, y = 17 + R() * 7, w = 3 + Math.floor(R() * 4); for (let a = 0; a < w; a++) for (let b = 0; b < 2; b++) for (let d = 0; d < 2; d++) if (!(b && (a === 0 || a === w - 1))) cl.push([x + a * 1.5, y + b * 1.5, -hz - 36 + d * 1.5, W.cloud]); } cubes(cl, 1.5, false); }
    if (place === 0) { // collines et arbres
      const land = []; const far = 56 + 2 * Math.ceil(ext); for (let x = -far; x < far; x += 2) for (let z = 0; z < 9; z++) { const h = Math.round(2 + z * 0.8 + Math.sin(x * 0.13) * 2.4 + Math.cos(x * 0.07 + z) * 2); land.push([x, h - 6, -hz - 14 - z * 2, pick(['#6dbd4e', '#62b047', '#79c85a'])]); }
      cubes(land, [2, 12, 2], false).material.color.set(W.far); yield;
      const G1 = ['#3f9a46', '#4aab50', '#378a3f'], G2 = ['#ff9ec2', '#ffb3d0', '#f588b2'], G3 = ['#ffb03b', '#ff9a2e', '#ffc355'];
      const nt = 30 + Math.ceil(ext / 1.9); for (let i = 0; i < nt; i++) { yield; const r = 3 + Math.floor(R() * 2), c = [G1, G1, G2, G1, G3][i % 5]; vox(ballOf(new Vox().fill(0, 0, 0, 1, 4, 1, '#8a5a36'), r, 4 + r - 1, () => pick(c), 1.1), 0.5 + R() * 0.15, -55 - ext + i * 3.8 + R() * 2, 0.5 + (i % 3) * 2.5, -hz - 11 - (i % 3) * 5); }
    } else if (place === 1) { // toit d'immeuble, la ville autour
      const slab = mesh(box(m.L + 26, 24, m.W + 20), new T.MeshLambertMaterial({ color: '#8d8799' }), 0, -12.06, -1, false, true); root.add(slab);
      const bl = [], win = [], C = ['#6b5b8c', '#8a5f86', '#a86c7c', '#55528a', '#c07f74'];
      const tower = (x, z, w, h) => { const c = pick(C); for (let y = -22; y < h; y += w) bl.push([x, y + w / 2, z, c, w]); for (let y = -8; y < h - 1; y += 1.5) for (let a = -w / 2 + 0.9; a < w / 2 - 0.4; a += 1.4) if (R() < 0.6) win.push([x + a, y, z + w / 2, R() < 0.7 ? '#ffe08a' : '#fff4cf']); };
      for (let i = 0; i < 15; i++) tower((-60 + i * 8.6) * (1 + ext / 60) + R() * 2, -hz - 20 - R() * 6, 6, 1 + R() * 15); for (let i = 0; i < 14; i++) tower((-60 + i * 9) * (1 + ext / 60), -hz - 40, 8, 10 + R() * 16);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) tower(s * (hx + 24 + R() * 5), -hz + 2 + i * 9, 6, -5 + R() * 9);
      yield; cubes(bl, 1, false); yield; cubes(win, [0.7, 0.8, 0.12], false);
      const tank = new Vox(); for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if (x * x + z * z < 12) for (let y = 4; y < 11; y++) tank.set(x, y, z, y === 10 ? '#5b3b2c' : x % 2 ? '#a5683f' : '#955c37'); for (const x of [-2, 2]) for (const z of [-2, 2]) tank.fill(x, 0, z, 1, 4, 1, '#4b4657');
      vox(tank, 0.6, -hx - 7, 0, -hz - 5); vox(new Vox().fill(0, 0, 0, 1, 16, 1, '#d9d4e6').fill(-2, 10, 0, 5, 1, 1, '#d9d4e6').set(0, 16, 0, '#ff4d43'), 0.5, hx + 8, 0, -hz - 6);
    } else if (place === 2) { // mer, palmiers, parasols, voilier
      const sea = mesh(new T.PlaneGeometry(260, 90), new T.MeshLambertMaterial({ color: '#23b5d6' }), 0, 0.02, -hz - 61, false, true); sea.rotation.x = -PI / 2; root.add(sea);
      const foam = []; for (let x = -60 - Math.ceil(ext); x < 60 + ext; x += 1) for (let k = 0; k < 4; k++) if (k === 0 || R() < 0.25) foam.push([x, 0.08, -hz - 16.5 - k * 7 + Math.sin(x * 0.4 + k) * 0.8, '#ffffff']);
      const fm = cubes(foam, [1, 0.25, 0.6], false); root.remove(fm); wave.add(fm);
      for (let i = 0; i < 16; i++) { yield; const v = new Vox(), h = 9 + Math.floor(R() * 4); for (let y = 0; y < h; y++) v.set(Math.round(y * y / 60), y, 0, y % 2 ? '#a9743f' : '#8f5f33'); const o = Math.round(h * h / 60); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) for (let k = 0; k < 6; k++) v.set(o + a * k, h + (k < 3 ? 1 : 3 - k + 1), b * k, k % 2 ? '#3fa94d' : '#58c25a'); vox(v, 0.55, (-55 + i * 7.3) * (1 + ext / 55) + R() * 2, 0, -hz - 11.5 - R() * 2); }
      for (let i = 0; i < 12; i++) { yield; const v = new Vox().fill(0, 0, 0, 1, 7, 1, '#ffffff'), c = pick(['#ff6257', '#ffd046', '#3fb0ff']); for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const d = Math.max(Math.abs(a), Math.abs(b)); if (Math.abs(a) + Math.abs(b) < 7) v.set(a, 8 - Math.floor(d / 2), b, (a + b + 20) % 4 < 2 ? c : '#ffffff'); } const s = i % 2 ? 1 : -1; vox(v, 0.4, s * (hx + 13 + R() * 12), 0, -hz + i * 2.6); }
      const b = new Vox().fill(-5, 0, -1, 11, 2, 3, '#ffffff').fill(-4, -1, -1, 9, 1, 3, '#ff6257').fill(0, 2, 0, 1, 12, 1, '#8a5a36'); for (let y = 0; y < 10; y++) b.fill(1, 3 + y, 0, Math.ceil((10 - y) * 0.6), 1, 1, '#fff6e0'); vox(b, 0.9, 14, 0.8, -hz - 34);
    } else { // Lune : cratères, étoiles, la Terre, une fusée
      const st = []; for (let i = 0; i < 260; i++) st.push([-90 + R() * 180, 3 + R() * 60, -hz - 85 - R() * 20, '#ffffff', 0.5 + R() * 1.2]);
      const sm = cubes(st, 0.45, false); sm.material.emissive.set('#cfd8ff');
      const rk = []; for (let i = 0; i < 16; i++) { const x = (-48 + i * 6.4) * (1 + ext / 48) + R() * 3, z = -hz - 13 - R() * 14, r = 1.5 + R() * 2.5; for (let a = 0; a < 22; a++) rk.push([x + Math.cos(a / 22 * 2 * PI) * r, 0.2 + R() * 0.25, z + Math.sin(a / 22 * 2 * PI) * r, pick(['#9da1b5', '#b7bbca', '#868aa0']), 0.8 + R() * 0.5]); }
      for (let x = -60 - 3 * Math.ceil(ext / 3); x < 60 + ext; x += 3) for (let k = 0; k < 3; k++) rk.push([x, Math.sin(x * 0.2 + k * 2) * 1.2 + k - 3.2, -hz - 34 - k * 4, pick(['#7b7f95', '#8a8ea3']), 5]);
      yield; cubes(rk, 0.8, false); yield;
      const earth = ballOf(new Vox(), 8, 0, (a, b, d) => Math.abs(b) > 6 ? '#ffffff' : Math.sin(a * 0.7 + b * 0.4) + Math.cos(b * 0.9 - d * 0.5) > 0.5 ? '#58c25a' : '#2f7fe0'), em = mesh(earth.geo(1.1, 0, 0, 0, R), new T.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: '#223355' }), -14, 13, -hz - 62, false); root.add(em); wave.userData.earth = em;
      const v = new Vox(); for (let y = 0; y < 14; y++) { const r = y > 10 ? 13 - y : 2; v.fill(-r, y + 2, -r, r * 2 + 1, 1, r * 2 + 1, y > 10 ? '#ff4d43' : y === 7 ? '#3fb0ff' : '#f2f4fa'); } for (const s of [-1, 1]) v.fill(s * 3, 0, 0, 1, 5, 1, '#ff4d43').set(s * 4, 0, 0, '#ff4d43').set(s * 4, 1, 0, '#ff4d43'); vox(v, 0.7, hx + 3, 0, -hz - 13);
    }

    yield;
    // Joueurs : cubes de 7,5 cm coupés en deux, articulés ; en match sur téléphone, ils restent entiers
    const S = 0.075, BIT = 0.15;
    const blobM = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.5, map: tex(64, 64, c => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(10,24,30,1)'); g.addColorStop(0.45, 'rgba(10,24,30,.55)'); g.addColorStop(1, 'rgba(10,24,30,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) }), blobG = new T.PlaneGeometry(1.25, 1.25);
    const player = (team, kit, i, gk, num, look, to = scene) => {
      const c = kits(team, kit, gk), sk = look ? SKIN[look.sk] : SKIN[(i * 2 + team) % 6], hr = look ? LOOK.hc[look.hc] : HAIR[(i + team * 3) % 6], bt = look ? LOOK.bt[look.bt] : ['#ff4f8b', '#d8ff3e', '#ff7a2f', '#39e0ff', '#ffffff'][(i + team) % 5], K = '#1a1a22', shirt = (q, y = 0) => kit.r && !gk && (kit.pat === 'check' ? (q >> 1) + (y >> 1) : q) % 2 ? kit.r : c.a, fine = !lite || to !== scene, add = (p, v, ox, oy, oz, paint) => p.add(mesh((fine ? v.fine(paint) : v).geo(fine ? S / 2 : S, ox * S, oy * S, oz * S, R, 0.03), V, 0, 0, 0, true, true));
      const trim = c.a === c.b ? '#ffffff' : c.b;
      const g0 = grp(to), body = grp(g0), hips = grp(body, 0, 0.86, 0), torso = grp(hips, 0, 0.1, 0), head = grp(torso, 0, 0.62, 0);
      add(hips, new Vox().fill(0, 0, 0, 7, 3, 4, c.sh), -3.5, -1.6, -2, (x, y, z, q) => (x === 0 || x === 13) && z > 2 && z < 5 ? (c.sh === c.a ? trim : c.a) : y === 5 ? shade(q, 0.86) : q);
      const tv = new Vox().fill(0, 0, 0, 7, 8, 4, shirt); tv.fill(0, 7, 0, 7, 1, 4, (x) => x > 1 && x < 5 ? c.b : shirt(x, 7)); tv.fill(0, 0, 0, 7, 1, 4, c.b);
      const ds = String(num), w = ds.length * 4 - 1; [...ds].forEach((d, k) => DIG[d].forEach((row, y) => { for (let x = 0; x < 3; x++) if (row & (4 >> x)) { const X = 3 + Math.floor(w / 2) - (k * 4 + x); if (X >= 0 && X < 7) tv.set(X, 6 - y, 0, c.nu); } })); tv.set(4, 5, 3, c.b).set(5, 5, 3, c.b);
      add(torso, tv, -3.5, 0.2, -2, (x, y, z, q) => q === c.nu && z < 2 ? z ? shirt(x >> 1, y >> 1) : q : y === 1 ? shade(q, 0.8) : (x < 1 || x > 12) && y < 13 ? shade(q, 0.84) : Math.sin(y * 1.3 + x * 0.55 + z) > 0.86 && y < 12 ? shade(q, 0.92) : q);
      const h = new Vox().fill(1, 0, 1, 3, 1, 3, sk).fill(-1, 1, -1, 7, 6, 7, sk); h.set(1, 4, 5, K).set(3, 4, 5, K).set(1, 3, 5, K).set(3, 3, 5, K).set(2, 1, 5, '#b5655a').set(2, 3, 6, sk).set(-2, 3, 2, sk).set(6, 3, 2, sk);
      const fa = look ? look.fa | 0 : 0, ex = look ? look.ex | 0 : 0, bd = look ? look.bd | 0 : 0, k = look ? [-1, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13][look.hs] : (i + team) % 5, ac = look ? look.ac : 0; if (k === 12) h.fill(-1, 6, -1, 7, 1, 2, hr).fill(-2, 3, -1, 1, 3, 4, hr).fill(6, 3, -1, 1, 3, 4, hr).fill(1, 6, 1, 3, 1, 3, hr); else if (k === 13) h.fill(-1, 6, -1, 7, 1, 7, hr); else if (k !== 6) h.fill(-1, 6, -1, 7, 2, 7, hr);
      if (k !== 6) h.fill(-1, 2, -1, 7, 4, 2, hr);
      if (k === 0) h.fill(-2, 5, -2, 9, 5, 7, (x, y, z) => (x === 0 || x === 8) && (y === 4 || z === 0) ? null : hr); if (k === 1) h.fill(-1, 8, -1, 7, 2, 7, hr); if (k === 2) h.fill(1, 8, 0, 3, 3, 3, hr); if (k === 3) h.fill(-1, 6, -1, 7, 2, 7, bt).fill(-1, 6, 6, 7, 1, 2, bt); if (k === 4) h.fill(2, 8, -1, 1, 2, 7, hr);
      if (k === 5) h.fill(-2, -1, -2, 9, 8, 3, hr).fill(-2, 3, 1, 1, 4, 3, hr).fill(6, 3, 1, 1, 4, 3, hr);
      if (ac === 1) h.fill(-2, 6, -2, 9, 3, 8, bt).fill(-1, 6, 6, 7, 1, 3, bt); if (ac === 2) h.fill(-2, 5, -2, 9, 1, 9, (x, y, z) => x % 8 && z % 8 ? null : bt);
      if (ac === 3) h.fill(-1, 4, 6, 7, 1, 1, K).fill(0, 3, 6, 2, 1, 1, '#2b4f9e').fill(3, 3, 6, 2, 1, 1, '#2b4f9e');
      if (ac === 4) h.fill(-1, 8, -1, 7, 3, 7, (x, y, z) => (x % 6 && z % 6) || (y === 2 && (x + z) % 2) ? null : (y === 1 && (x + z) % 4 === 2 ? '#ff4d43' : '#ffc928'));
      const hat = [1, 5, 6, 7, 8].includes(ac), top = hat ? 5 : 8; // sous un chapeau, la coiffure ne dépasse pas
      if (k === 7 && !hat) h.fill(2, 8, -2, 1, 5, 9, (x, y, z) => y > 3 && (z < 1 || z > 7) ? null : hr);
      if (k === 8) h.fill(1, 4, -4, 3, 3, 3, hr).fill(1, 0, -5, 3, 5, 2, hr).fill(1, 5, -2, 3, 1, 1, bt);
      if (k === 9) for (const q of [-4, 6]) h.fill(q, 1, 0, 3, 5, 3, hr).fill(q, 5, 0, 3, 1, 3, bt);
      if (k === 10) h.fill(-2, -1, -2, 9, top, 7, (x, y, z) => (x === 0 || x === 8 || z === 0) && (x + z) % 2 === 0 ? hr : null);
      if (k === 11) h.fill(-1, -2, -2, 7, 8, 2, hr).fill(0, -3, -2, 5, 1, 2, hr);
      const fc = k === 6 ? '#4a2c1a' : hr;
      if (fa === 1) h.fill(-1, 0, 5, 7, 3, 2, (x, y) => x === 3 && y === 1 ? '#b5655a' : (x % 6 === 0 && !y) ? null : fc);
      if (fa === 2) h.fill(0, 2, 6, 5, 1, 1, fc).set(-1, 1, 6, fc).set(5, 1, 6, fc);
      if (fa === 3) for (const q of [-1, 4]) h.fill(q, 2, 5, 2, 1, 1, bt).fill(q, 1, 5, 2, 1, 1, '#ffffff');
      if (fa === 4) h.fill(3, 3, 6, 2, 2, 1, K).fill(-1, 5, 6, 7, 1, 1, K);
      if (fa === 5) h.fill(-1, 3, 6, 7, 2, 1, (x, y) => (x === 2 || x === 4) && !y ? '#ffffff' : bt).fill(-2, 4, -2, 1, 1, 8, bt).fill(6, 4, -2, 1, 1, 8, bt);
      if (ac === 5) h.fill(-2, 5, -2, 9, 2, 9, '#ffffff').fill(-1, 7, -1, 7, 2, 7, '#e0322b').fill(0, 9, 0, 5, 1, 4, '#e0322b').fill(1, 10, -1, 3, 1, 3, '#e0322b').fill(1, 8, -4, 2, 2, 3, '#e0322b').fill(1, 6, -5, 2, 2, 2, '#ffffff');
      if (ac === 7) h.fill(-3, 7, -3, 11, 1, 11, K).fill(-1, 8, -1, 7, 6, 7, (x, y) => y === 0 ? bt : K);
      if (ac === 8) h.fill(-4, 7, -3, 13, 1, 11, '#8a5a36').set(-4, 8, 2, '#8a5a36').set(8, 8, 2, '#8a5a36').fill(-1, 8, -1, 7, 3, 7, (x, y) => y === 0 ? bt : '#a06a40');
      if (ac === 9) { h.fill(-2, 8, 1, 9, 1, 2, K); for (const q of [-3, 6]) h.fill(q, 2, 0, 2, 4, 4, bt); for (const q of [-2, 6]) h.fill(q, 5, 1, 1, 4, 2, K); }
      if (ac === 10) h.fill(-1, 11, -1, 7, 1, 7, (x, y, z) => (x % 6 && z % 6) || (x % 6 === 0 && z % 6 === 0) ? null : '#ffe36b');
      if (ac === 6) { h.fill(-2, 6, -2, 9, 3, 9, (x, y, z) => y === 0 ? '#c8892f' : y === 2 && (x % 8 === 0 || z % 8 === 0) ? null : '#aab4c6'); for (const q of [-1, 1]) { const e = q < 0 ? -3 : 7; h.set(e, 7, 2, '#fff6e0').set(e + q, 8, 2, '#fff6e0').set(e + q, 9, 2, '#fff6e0').set(e + q, 10, 2, '#fff6e0'); } }
      add(head, h, -2.5, 0, -2.5, (x, y, z, q) => {
        const hs = ((x * 7 + z * 13 + (y >> 2) * 5) % 5 + 5) % 5;
        if (z === 11 && !ac && !fa) { const ex_ = x === 2 || x === 3 || x === 6 || x === 7; if (ex_ && y === 9) return sk; if (ex_ && y === 8 && (x === 3 || x === 7) && q === K) return '#ffffff'; if (ex_ && y === 10 && q === sk) return shade(hr, 1.15); if ((x === 0 || x === 9) && y === 5 && q === sk) return shade(sk, 0.88); if (y === 3 && (x === 3 || x === 6)) return '#a4564e'; }
        return q === hr ? shade(hr, [0.78, 1.25, 1, 1.5, 0.9][hs]) : q === sk && y < 3 ? shade(sk, 0.86) : q;
      }); head.scale.setScalar(bd === 4 ? 1.35 : bd === 2 ? 1.08 : 0.95); if (bd) g0.scale.set(...[[1, 1, 1], [1.04, 1.16, 1.04], [0.9, 0.78, 0.9], [1.28, 1.02, 1.22], [1, 1, 1]][bd]);
      const limb = (p, x, y, v1, y1, l, v2, ox, p1, p2) => { const a = grp(p, x, y, 0); add(a, v1, -1.5, y1, -1.5, p1); const b = grp(a, 0, -l, 0); add(b, v2, ox === undefined ? -1.5 : ox, 0, -1.5, p2); return [a, b]; };
      const arms = [-1, 1].map(s => { const [a, b] = limb(torso, s * 0.375, 0.53, new Vox().fill(0, 0, 0, 3, 4, 3, (x, y) => y ? kit.pat ? shirt(x, y) : shirt(y) : c.b), -2.9, 0.23, new Vox().fill(0, -5, 0, 3, 5, 3, (x, y) => ex === 2 && y < 3 ? bt : sk), undefined, (x, y, z, q) => y === 2 ? shade(q, 0.8) : q); if (ex === 2) add(b, new Vox().fill(0, -6, -1, 4, 3, 4, bt), -2, 0, -1.5); if (ex === 6 && s < 0) add(a, new Vox().fill(0, 0, 0, 4, 2, 4, '#ffd046'), -2, -1.6, -2); return { a, b, s }; });
      const legs = [-1, 1].map(s => { const [a, b] = limb(hips, s * 0.145, -0.05, new Vox().fill(0, 0, 0, 3, 5, 3, (x, y) => y > 1 ? c.sh : sk), -4.4, 0.33, new Vox().fill(0, -5, 0, 3, 5, 3, (x, y) => y === 4 ? c.b : c.so).fill(0, -6, 0, 3, 2, 5, (x, y, z) => z > 2 && y ? null : bt), undefined, (x, y, z, q) => y === 0 ? shade(q, 0.86) : q, (x, y, z, q) => y === -12 ? (bt === '#ffffff' ? '#c4c8d4' : '#f4f4f0') : y === -9 && z > 4 ? '#ffffff' : y === -3 ? trim : y === -2 && q === c.b ? c.so : q); return { a, b, s }; });
      let cape = null;
      if (ex === 1) { cape = grp(torso, 0, 0.6, -0.2); add(cape, new Vox().fill(0, -13, 0, 8, 13, 1, (x, y) => y === 0 && x % 3 === 1 ? null : y > 11 ? '#ffd046' : bt), -4, 0, -1); }
      if (ex === 3) add(torso, new Vox().fill(0, 0, 0, 6, 7, 3, (x, y, z) => z === 0 && y === 3 ? K : bt).fill(1, 0, -1, 4, 3, 1, '#ffd046'), -3, 0.6, -5);
      if (ex === 4) add(torso, new Vox().fill(-9, 0, 0, 18, 8, 1, (x, y) => { const e = Math.abs(x - 8.5) - 0.5; return e < 1 || y > 3 + e * 0.7 || y < e * 0.8 - 1.2 ? null : (Math.floor(e) + y) % 3 ? '#ffffff' : '#d9e6ff'; }), 0, 2, -3.2);
      if (ex === 5) add(hips, new Vox().fill(1, 0, 4, 3, 3, 2, '#45c95a').fill(1, 0, 2, 3, 2, 2, '#45c95a').fill(2, 0, 0, 1, 1, 2, '#45c95a').set(2, 3, 4, '#ffd046').set(2, 2, 2, '#ffd046'), -2.5, -1.4, -8);
      // Le même corps en gros cubes, pour l'explosion : [x, y, z, couleur]
      const B = BIT, home = [], blk = (x0, y0, z0, w, h, d, f) => { for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) home.push([(x0 + x) * B, (y0 + y + 0.5) * B, (z0 + z) * B, typeof f === 'function' ? f(x, y, z) : f]); };
      for (const s of [-1, 1]) { blk(s > 0 ? 0.5 : -1.5, 0, -0.5, 2, 5, 2, (x, y) => y < 1 ? bt : y < 3 ? c.so : y === 3 ? sk : c.sh); blk(s > 0 ? 2.1 : -3.1, 5, -0.3, 1, 5, 1, (x, y) => y > 2 ? c.a : sk); }
      blk(-1.5, 5, -0.5, 4, 5, 2, (x, y) => y ? shirt(x, y) : c.b); blk(-1, 10, -1, 3, 3, 3, (x, y, z) => y > 1 || !z ? hr : sk);
      const bm = new T.InstancedMesh(box(B * 0.96, B * 0.96, B * 0.96), new T.MeshLambertMaterial({ color: '#fff' }), home.length), r1 = seeded(77 + i * 13 + team * 5);
      home.forEach((q, j) => { bm.setColorAt(j, col.set(q[3])); const a = r1() * PI * 2, v = 0.6 + r1() * 3.4; q.push(Math.cos(a) * v, 1.5 + r1() * 5.5, Math.sin(a) * v, r1() * 9 - 4.5, r1() * 0.25); });
      bm.castShadow = true; bm.receiveShadow = true; bm.frustumCulled = false; bm.visible = false; g0.parent.add(bm);
      // Rang de chaque cube selon l'ordre où il touche le sol
      const rank = []; home.map((q, j) => [q[5] + q[1], j]).sort((a, b) => a[0] - b[0]).forEach((e, i) => { rank[e[1]] = i; });
      const blob = new T.Mesh(blobG, blobM); blob.rotation.x = -PI / 2; blob.renderOrder = 1; g0.add(blob);
      return { blob, cape, g: g0, body, hips, torso, head, arms, legs, bm, home, rank, left: new Set(), t0: 1 };
    };
    yield;
    // Traces au sol, gardées jusqu'à la fin du match : sillons des tacles et cubes des joueurs désintégrés. Une fois la réserve pleine, les plus anciennes laissent la place
    const MARKS = lite ? 3000 : 9000, markM = cubes(Array.from({ length: MARKS }, () => [0, -5, 0, '#ffffff']), 1, false), cells = new Map(), owner = []; let nm = 0; markM.count = 0;
    const mark = (mat, color, key) => {
      const i = nm++ % MARKS; if (owner[i] !== undefined) cells.delete(owner[i]); owner[i] = key; if (key !== undefined) cells.set(key, i);
      markM.setMatrixAt(i, mat); markM.setColorAt(i, col.set(color)); markM.count = Math.min(nm, MARKS);
      markM.instanceMatrix.addUpdateRange(i * 16, 16); markM.instanceColor.addUpdateRange(i * 3, 3); markM.instanceMatrix.needsUpdate = markM.instanceColor.needsUpdate = true;
    };
    yield;
    // Coup de balai : les cubes proches s'envolent un à un
    const wipe = (x, z) => {
      const M = markM.instanceMatrix.array;
      for (let i = 0; i < markM.count; i++) {
        const j = i * 16; if (Math.abs(M[j + 12] - x) > 1.3 || Math.abs(M[j + 14] - z) > 1.3 || !M[j + 15] || M[j + 13] < -1 || Math.random() > 0.07) continue;
        if (Math.random() < 0.3) clod[dn++ % DN] = { x: M[j + 12], y: 0.1, z: M[j + 14], vx: Math.random() * 3 - 1.5, vy: 1.5 + Math.random() * 1.5, vz: Math.random() * 3 - 1.5, t: 0 };
        markM.setMatrixAt(i, M4.makeScale(0, 0, 0).setPosition(0, -5, 0)); markM.instanceMatrix.addUpdateRange(j, 16); markM.instanceMatrix.needsUpdate = true;
        if (owner[i] !== undefined) { cells.delete(owner[i]); owner[i] = undefined; }
      }
    };
    // Tacle : la terre retournée suit une grille de 20 cm, et des mottes restent sur les bords
    const EARTH = [['#8a5a36', '#7a4e2e', '#9a6a42'], ['#1d3f78', '#244c8c', '#19376a'], ['#c79a54', '#b98b47', '#d3a862'], ['#6f7388', '#646880', '#7d8297']][place] || ['#8a5a36'], CLOD = W.tuft.length ? [...W.turf, ...W.tuft] : W.turf, was = [];
    const any = l => l[Math.floor(Math.random() * l.length)];
    const scar = (p, i) => {
      const o = was[i], on = p.a === 'slide' || p.a === 'tackle'; was[i] = on ? { x: p.x, z: p.z } : null;
      if (!on || !o) return; const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz); if (d < 1e-3 || d > 2) { if (d <= 2) was[i] = o; return; }
      const nx = -dz / d, nz = dx / d;
      for (let s = 0; s < d; s += 0.1) for (const w of p.a === 'slide' ? [-0.2, 0, 0.2] : [0]) {
        const cx = Math.round((o.x + dx * s / d + nx * w) / 0.2), cz = Math.round((o.z + dz * s / d + nz * w) / 0.2), key = cx + ',' + cz;
        if (cells.has(key) || (w && Math.random() < 0.3)) continue;
        mark(M4.makeScale(0.2, 0.05, 0.2).setPosition(cx * 0.2, 0.014 + Math.random() * 0.012, cz * 0.2), any(EARTH), key);
        if (Math.random() < 0.38) { const e = (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.35), k = 0.08 + Math.random() * 0.08; mark(M4.compose(p3.set(cx * 0.2 + nx * e, k * 0.45, cz * 0.2 + nz * e), q4.setFromEuler(e3.set(0, Math.random() * 3, 0)), s3.setScalar(k)), any(Math.random() < 0.6 ? CLOD : EARTH)); }
      }
    };
    // Explosion : tout dépend de l'avancement t (0 à 1), donc identique au ralenti et à distance
    // stay : ces cubes-là ne reviennent pas sur le joueur. keep : on les laisse vraiment au sol (pas pendant un ralenti)
    const burst = (r, v, t, push, stay, keep) => {
      if (t < r.t0) r.left = new Set(); r.t0 = t;
      const cy = Math.cos(yaw(v.h)), sy = Math.sin(yaw(v.h)), g = m.world.g * 0.8, tau0 = t * 1.6, bx = Math.cos(v.d) * push, bz = Math.sin(v.d) * push;
      r.home.forEach((q, j) => {
        const hx0 = q[0] * cy + q[2] * sy, hz0 = -q[0] * sy + q[2] * cy, land = (q[5] + Math.sqrt(q[5] * q[5] + 2 * g * q[1])) / g, down = stay && r.rank[j] < r.home.length * 0.6, tau = down ? tau0 * Math.max(1, land / 1.4) : tau0, w = Math.min(tau, land);
        const k = down ? 0 : ease(clamp01((t - 0.55 - q[8] * 0.6) / 0.3)), x = hx0 + (q[4] + bx) * w, z = hz0 + (q[6] + bz) * w, y = Math.max(0.08, q[1] + q[5] * tau - g * tau * tau / 2);
        const a = q[7] * w * (1 - k); M4.compose(p3.set(v.x + x + (hx0 - x) * k, y + (q[1] - y) * k, v.z + z + (hz0 - z) * k), q4.setFromEuler(e3.set(a, yaw(v.h) + a * 0.6, 0)), s3.setScalar(1 + 0.45 * Math.min(1, t * 8) * (1 - k))); r.bm.setMatrixAt(j, M4);
        if (down && keep && tau >= land && !r.left.has(j)) { r.left.add(j); if (Math.abs(v.x + x) < hx + OUT - 0.1 && Math.abs(v.z + z) < hz + OUT - 0.1) mark(M4.scale(s3.setScalar(BIT * 0.96)), q[3]); }
      });
      r.bm.instanceMatrix.needsUpdate = true;
    };
    const clamp01 = v => Math.max(0, Math.min(1, v));
    const pose = (r, v, time, keep) => {
      const b = v.a === 'boom', c = v.a === 'cele' && v.d === 5; r.g.visible = !b && !c; r.blob.position.y = 0.035 - (v.y || 0); r.bm.visible = b || c;
      if (b) burst(r, v, v.t, 2.2, true, keep); else if (c) burst(r, { ...v, d: 0 }, (v.t % 1.9) / 1.9, 0); else { poseRig(r, v, time); if (r.cape) r.cape.rotation.x = 0.12 + Math.min(1, v.v / 8) * 0.95 + Math.sin(time * 9 + v.x) * 0.06; }
    };
    // Balayeurs : gilet orange, casquette et balai ; un point d'exclamation quand ils paniquent
    const crew = i => {
      const r = player(i, { c: '#ff7a1a', s: '#3b4a6b' }, i + 2, false, '', { sk: i ? 4 : 1, hs: 0, hc: i ? 0 : 5, ac: 1, bt: 5 });
      const v = new Vox().fill(0, 0, 0, 1, 17, 1, '#c98d52').fill(-3, -1, -1, 7, 1, 3, '#7a4e2e').fill(-3, -4, -1, 7, 3, 3, (x, y) => (x + y) % 2 ? '#ffd046' : '#f0b429'), n = new Vox().fill(0, 0, 0, 2, 2, 2, '#ff3b30').fill(0, 3, 0, 2, 5, 2, '#ff3b30');
      r.broom = grp(r.body, 0, 0.3, 0.42); r.broom.add(mesh(v.geo(S, -S / 2, 0, -S / 2, R), V, 0, 0, 0)); r.bang = grp(r.g, 0, 2.05, 0); r.bang.add(mesh(n.geo(S, -S, 0, -S, R), V, 0, 0, 0)); return r;
    };
    const sweeper = (r, w, time, keep) => {
      const a = w.a, work = a === 'sweep', panic = a === 'panic', q = Math.sin(time * 7 + w.ph); pose(r, { ...w, a: a === 'boom' || a === 'fall' ? a : null }, time, keep);
      r.bang.visible = panic; r.bang.position.y = 2.05 + Math.abs(Math.sin(time * 9)) * 0.15;
      r.broom.visible = !panic; r.broom.rotation.set(work ? 0.35 : 0, 0, work ? q * 0.5 : 0); r.broom.position.set(work ? q * 0.3 : 0.42, work ? 0.27 : 0.32, work ? 0.5 : 0.25);
      if (panic) r.arms.forEach(l => { l.a.rotation.set(-2.7 + Math.sin(time * 22 + l.s) * 0.35, 0, l.s * 0.35); l.b.rotation.x = -0.2; });
      else if (work) { r.torso.rotation.set(0.28, q * 0.35, 0); r.arms.forEach(l => { l.a.rotation.set(-0.85, 0, -l.s * 0.3); l.b.rotation.x = -0.5; }); }
      if (work && keep) wipe(w.x + Math.cos(w.h) * 0.4, w.z + Math.sin(w.h) * 0.4);
    };
    // Arbitre : maillot rayé noir et blanc, le reste en noir, un sifflet à la bouche quand il siffle
    const referee = () => {
      const r = player(0, { c: '#17171c', s: '#17171c', r: '#ffffff' }, 0, false, '', { sk: 2, hs: 0, hc: 0, ac: 0, bt: 5 });
      r.pipe = mesh(new Vox().fill(0, 0, 0, 1, 1, 2, '#ffd046').geo(S, -S / 2, 0, 0, R), V, 0, 0.1, 0.26); r.head.add(r.pipe); r.q = [0, 0, 0]; r.at = 0;
      r.card = mesh(box(0.3, 0.42, 0.05), new T.MeshLambertMaterial({ color: '#ffd21f', emissive: '#5a4400' }), 0, -0.45, 0); r.arms[1].b.add(r.card); r.card.visible = false; return r;
    };
    const judge = (r, v, time, keep) => {
      r.g.visible = !!v; if (!v) { r.bm.visible = false; return; }
      pose(r, { ...v, a: v.a === 'boom' || v.a === 'hold' ? v.a : null }, time, keep); const f = 1 - Math.exp(-clamp01(time - r.at) * 14); r.at = time; const show = v.a === 'yellow' || v.a === 'red'; r.pipe.visible = v.a === 'blow' || v.a === 'end' || show;
      r.card.visible = show; if (show) { r.card.material.color.set(v.a === 'red' ? '#ff2a1f' : '#ffd21f'); r.card.material.emissive.set(v.a === 'red' ? '#7a0a05' : '#6a5000'); }
      ['blow', 'point', 'end'].forEach((k, i) => { r.q[i] += ((v.a === k || (!i && show)) - r.q[i]) * f; });
      const [up, to, end] = r.q, turn = (l, x, z, k) => { l.a.rotation.x += (x - l.a.rotation.x) * k; l.a.rotation.z += (z - l.a.rotation.z) * k; l.b.rotation.x *= 1 - k; };
      turn(r.arms[1], 0, r.arms[1].s * 2.95, up); turn(r.arms[1], -1.5, 0, to); r.arms.forEach(l => turn(l, 0, l.s * 2.6, end));
    };
    // Arbitre assistant : le même maillot, une casquette jaune et un drapeau, qu'il range pour emmener un joueur
    const helper = () => {
      const r = player(1, { c: '#17171c', s: '#17171c', r: '#ffffff' }, 1, false, '', { sk: 1, hs: 0, hc: 2, ac: 1, bt: 1 });
      r.flag = mesh(new Vox().fill(0, -10, 0, 1, 11, 1, '#e8dcc6').fill(1, -10, 0, 6, 5, 1, (x, y) => (x >> 1) + (y >> 1) & 1 ? '#ff3b30' : '#ffd046').geo(0.09, -0.045, -0.3, -0.045, R), V); r.arms[1].b.add(r.flag); return r;
    };
    const assist = (r, v, time, keep) => { r.g.visible = !!v; if (!v) return; pose(r, v, time, keep); r.flag.visible = !v.a; };
    const bv = new Vox(); for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++) { const d = Math.hypot(x, y, z); if (d < 3.4) { const e = [Math.abs(x), Math.abs(y), Math.abs(z)].sort(); bv.set(x, y, z, (e[2] === 3 && e[0] + e[1] <= 1) || (e[0] === 2 && e[2] === 2) ? '#23232e' : '#ffffff'); } }
    const ball = grp(scene); ball.add(mesh(bv.fine().geo(0.033, -0.033, -0.033, -0.033, R, 0.02), V));

    yield;
    // Traînée de feu de la super frappe
    const trail = [], fire = new T.InstancedMesh(box(1, 1, 1), new T.MeshBasicMaterial({ color: '#fff' }), 40); for (let i = 0; i < 40; i++) fire.setColorAt(i, col.set(i < 8 ? '#fff3a0' : i < 20 ? '#ffb020' : i < 32 ? '#ff5a1f' : '#7a2a1a')); fire.frustumCulled = false; fire.visible = false; root.add(fire);
    let hot = 1;
    const flame = b => {
      if (b.f && b.f !== hot) { hot = b.f; trail.length = 0; for (let i = 0; i < 40; i++) fire.setColorAt(i, col.set(hot === 2 ? '#ffffff' : i < 8 ? '#fff3a0' : i < 20 ? '#ffb020' : i < 32 ? '#ff5a1f' : '#7a2a1a')); fire.instanceColor.needsUpdate = true; }
      if (b.f === 2) trail.unshift([b.x, b.y, b.z]); else if (b.f) for (let i = 0; i < 4; i++) trail.unshift([b.x + (Math.random() - 0.5) * 0.4, b.y + (Math.random() - 0.5) * 0.4, b.z + (Math.random() - 0.5) * 0.4]); else if (trail.length) trail.splice(-3);
      if (hot === 2 && trail.length > 11) trail.length = 11; // frappe ou passe appuyée : simple sillage blanc
      if (trail.length > 40) trail.length = 40; fire.visible = trail.length > 0; if (!fire.visible) return;
      for (let i = 0; i < 40; i++) { const q = trail[i], s = !q ? 0 : hot === 2 ? 0.24 * (1 - i / 12) : 0.42 * (1 - i / 44); fire.setMatrixAt(i, M4.makeScale(s, s, s).setPosition(q ? q[0] : 0, q ? q[1] : 0, q ? q[2] : 0)); } fire.instanceMatrix.needsUpdate = true;
    };

    yield;
    // Mottes soulevées par les sprints, les virages et les tacles
    const DN = 60, dirt = cubes(Array.from({ length: DN }, (_, i) => [0, -5, 0, [...W.turf, W.tuft[0] || '#ffffff'][i % 3]]), 0.12, false), clod = []; let dn = 0;
    const dust = (v, dt, keep) => {
      if (keep) v.p.forEach(scar);
      v.p.forEach(p => { const sl = p.a === 'slide' || p.a === 'tackle'; if (p.a === 'boom' || p.v < 6 || Math.random() > dt * (sl ? 60 : p.v > 7.6 ? 16 : 5)) return; clod[dn++ % DN] = { x: p.x - Math.cos(p.h) * 0.2, y: 0.05, z: p.z - Math.sin(p.h) * 0.2, vx: -Math.cos(p.h) * 1.5 + Math.random() * 2 - 1, vy: 1.5 + Math.random() * 2, vz: -Math.sin(p.h) * 1.5 + Math.random() * 2 - 1, t: 0 }; });
      clod.forEach((c, i) => { c.t += dt; c.vy -= 11 * dt; c.x += c.vx * dt; c.y = Math.max(0.03, c.y + c.vy * dt); c.z += c.vz * dt; const s = 0.12 * Math.max(0, 1 - c.t / 0.6); dirt.setMatrixAt(i, M4.makeScale(s, s, s).setPosition(c.x, c.y, c.z)); });
      if (clod.length) dirt.instanceMatrix.needsUpdate = true;
    };

    yield;
    // Flou de miniature : net au centre de l'image, doux en haut et en bas
    const { rt, b1, b2, tiny } = lenses(lite, half), qs = new T.Scene(), oc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sz = new T.Vector2();
    const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
    // Halo autour des zones très claires, calculé au quart de la taille
    const blur = (src, first) => new T.ShaderMaterial({ depthTest: false, uniforms: { t: { value: src.texture }, d: { value: new T.Vector2() } }, vertexShader: VS, fragmentShader: `uniform sampler2D t;uniform vec2 d;varying vec2 u;
      vec3 g(vec2 p){vec3 c=min(texture2D(t,p).rgb,vec3(4.));${first ? 'float l=max(c.r,max(c.g,c.b));c*=smoothstep(' + W.cut.toFixed(2) + ',' + (W.cut + 0.6).toFixed(2) + ',l);' : ''}return c;}
      void main(){vec3 c=g(u)*.16;for(int i=1;i<7;i++){float f=float(i),w=.16*exp(-f*f/14.);c+=(g(u+d*f)+g(u-d*f))*w;}gl_FragColor=vec4(c,1.);}` });
    const m1 = blur(rt, true), m2 = blur(b1, false);
    const pm = new T.ShaderMaterial({ depthTest: false, uniforms: { t: { value: rt.texture }, h: { value: b2.texture }, res: { value: new T.Vector2() }, bloom: { value: lite ? 0 : W.bloom }, warm: { value: new T.Vector3(...W.warm) }, cool: { value: new T.Vector3(...W.cool) } }, vertexShader: VS, fragmentShader: `uniform sampler2D t,h;uniform vec2 res;uniform float bloom;uniform vec3 warm,cool;varying vec2 u;
      void main(){float d=smoothstep(.38,.7,abs(u.y-.45));vec3 c=texture2D(t,u).rgb;float w=1.;for(int i=1;i<22;i++){float f=float(i),a=f*2.39996,r=sqrt(f/22.)*d*7.*res.y/720.;c+=min(texture2D(t,u+vec2(cos(a),sin(a))*r/res).rgb,vec3(1.5));w+=1.;}c/=w;
      c+=texture2D(h,u).rgb*bloom;float l=dot(c,vec3(.25,.6,.15));c=mix(vec3(l),c,1.1);c*=mix(cool,warm,smoothstep(.05,.6,l));
      c=mix(c,.7+.3*(1.-exp(-(c-.7)/.3)),step(.7,c));c*=1.-.16*smoothstep(.45,.95,length((u-.5)*vec2(1.15,1.)));
      c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c,1.);}` });
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), pm); qs.add(quad);
    const pass = (r, mat, to) => { quad.material = mat; r.setRenderTarget(to); r.render(qs, oc); };
    const post_ = (r, s, cam) => { r.getDrawingBufferSize(sz); if (rt.width !== sz.x || rt.height !== sz.y) { rt.setSize(sz.x, sz.y); b1.setSize(Math.max(1, sz.x >> 2), Math.max(1, sz.y >> 2)); b2.setSize(b1.width, b1.height); }
      if (pm.uniforms.res.value.x !== sz.x || pm.uniforms.res.value.y !== sz.y) { const w = b1.width, h = b1.height; m1.uniforms.d.value.set(1.3 / w, 0); m2.uniforms.d.value.set(0, 1.3 / h); pm.uniforms.res.value.copy(sz); } r.setRenderTarget(rt); r.render(s, cam); if (!lite) { pass(r, m1, b1); pass(r, m2, b2); } pass(r, pm, null); };
    // Tout est dessiné une fois d'avance dans une image minuscule (gyrophare, éclats, joueurs en cubes) : sinon la carte graphique prépare ces effets en plein but, et l'image saccade.
    // wait : on attend, sans bloquer, que la carte graphique ait fini de préparer ses programmes
    function* warm(r, cam, wait) {
      const aim = f => { r.setRenderTarget(tiny); f(); r.setRenderTarget(null); };
      aim(() => { r.compile(scene, cam); r.compile(new T.Mesh(quad.geometry, m1), oc); r.compile(new T.Mesh(quad.geometry, m2), oc); }); r.compile(new T.Mesh(quad.geometry, pm), oc);
      while (wait && !r.info.programs.every(p => p.isReady())) yield 'wait';
      const was = [], all = []; scene.traverse(o => { was.push([o, o.visible, o.frustumCulled]); o.frustumCulled = false; o.visible = !(o.isMesh || o.isSprite); if (!o.visible) all.push(o); });
      for (let i = 0; i < all.length;) {
        const lot = []; for (let w = 0; i < all.length && w < 24000 && lot.length < 24; i++) { const o = all[i]; lot.push(o); w += o.geometry.attributes.position.count + (o.isInstancedMesh ? o.count * 6 : 0); }
        for (const o of lot) for (let q = o; q; q = q.parent) q.visible = true;
        aim(() => r.render(scene, cam)); for (const o of lot) o.visible = false; yield;
      }
      was.forEach(([o, v, f]) => { o.visible = v; o.frustumCulled = f; });
    }
    // Titre du jeu en deux lignes : VOXEL aux couleurs de la clôture, posé sur FOOTBALL en blanc, chaque lettre sur une plaque sombre qui la détoure
    const title = () => {
      const G = {
        V: '##..##/##..##/##..##/##..##/######/.####./..##..', O: '.####./######/##..##/##..##/##..##/######/.####.', X: '##..##/######/.####./..##../.####./######/##..##', E: '######/######/##..../#####./##..../######/######', L: '##..../##..../##..../##..../##..../######/######',
        F: '######/######/##..../#####./#####./##..../##....', T: '######/######/..##../..##../..##../..##../..##..', B: '#####./######/##..##/#####./##..##/######/#####.', A: '.####./######/##..##/######/######/##..##/##..##'
      }, g = new T.Group(), left = -32 * 0.14, letters = [], TOP = 9 * 0.14;
      const line = (word, s, base, color) => [...word].forEach((ch, n) => {
        const v = new Vox(), on = []; G[ch].split('/').forEach((l, y) => [...l].forEach((k, x) => { if (k === '#') on.push([x, 7 - y]); }));
        for (const [x, y] of on) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) v.fill(x + a, y + b, 0, 1, 1, 3, '#16264a');
        for (const [x, y] of on) v.set(x, y, 3, color(n));
        const o = mesh(v.geo(s, left + (n * 8 + 1) * s, base, -2 * s, R, 0.03), V, 0, 0, 0, true, true); g.add(o); letters.push(o);
      });
      line('FOOTBALL', 0.14, 0, () => '#ffffff'); line('VOXEL', 0.18, TOP, n => BR[[0, 1, 2, 0, 1][n]]);
      return { g, letters, stand: { x: 3.62, y: TOP } }; // place du personnage : sur FOOTBALL, à droite de VOXEL
    };
    // Coupe et confettis de la remise des prix
    const trophy = to => {
      const v = new Vox(), Y = '#ffc928', O = '#e89b12'; v.fill(-2, 0, -2, 5, 1, 5, '#5b3b2c').fill(-1, 1, -1, 3, 1, 3, O).fill(0, 2, 0, 1, 2, 1, Y).fill(-1, 4, -1, 3, 1, 3, O).fill(-2, 5, -2, 5, 3, 5, (x, y, z) => x % 4 && z % 4 && y === 2 ? O : Y);
      for (const s of [-1, 1]) v.fill(s * 3, 7, 0, 1, 1, 1, Y).fill(s * 4, 6, 0, 1, 2, 1, Y).fill(s * 3, 5, 0, 1, 1, 1, Y); return to.add(mesh(v.geo(0.085, -0.04, 0, -0.04, R), V)) && to.children[to.children.length - 1];
    };
    const confetti = to => {
      const N = 110, im = new T.InstancedMesh(box(0.09, 0.09, 0.03), new T.MeshLambertMaterial({ color: '#fff' }), N), q = Array.from({ length: N }, (_, i) => { im.setColorAt(i, col.set(['#ff6257', '#ffd046', '#3fb0ff', '#ffffff', '#58c25a'][i % 5])); return [(R() - 0.5) * 10, R() * 6, (R() - 0.5) * 4, 0.7 + R() * 0.8, R() * 6]; });
      im.frustumCulled = false; to.add(im); return t => { q.forEach((c, i) => im.setMatrixAt(i, M4.compose(p3.set(c[0] + Math.sin(t + c[4]) * 0.3, 6 - (c[1] + t * c[3]) % 6, c[2]), q4.setFromEuler(e3.set(t * 3 + c[4], t * 2, c[4])), s3.set(1, 1, 1)))); im.instanceMatrix.needsUpdate = true; };
    };
    let last = 0; return { follow, ball, crowd, player, crew, sweeper, referee, judge, helper, assist, jail, title, trophy, confetti, pose, smash, fence, gate, lamp, flame, dust, warm, post: post_, dispose() { m1.dispose(); m2.dispose(); pm.dispose(); crowd.dispose(); }, tick: t => { debris(Math.min(0.05, t - last)); last = t; sway.forEach((f, i) => { f.rotation.z = Math.sin(t * 2.1 + i * 1.7) * 0.22; f.rotation.y = Math.sin(t * 1.3 + i) * 0.35; }); for (const [im, l] of blink) { l.forEach((q, i) => { const on = Math.sin(t * 1.7 + i * 2.4) > 0.55 ? 1 : 0; im.setMatrixAt(i, M4.makeScale(0.11 * on, 0.11 * on, 0.11 * on).setPosition(q[0], q[1] + 0.75, q[2] + 0.3)); }); im.instanceMatrix.needsUpdate = true; } wave.position.z = Math.sin(t * 0.8) * 1.2; if (wave.userData.earth) wave.userData.earth.rotation.y = t * 0.08; } };
  }
  return { build };
})();
