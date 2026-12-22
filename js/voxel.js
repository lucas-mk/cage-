/* Décor du jeu, en voxel : tout est fait de petits cubes, vu comme une maquette (flou de miniature). */
const Voxel = (() => {
  const T = THREE, PI = Math.PI, { SKIN, HAIR, tex, mesh, box, grp, seeded, lines, pitch, sun, net, kits, poseRig } = Kit;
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
    cubes(wall, 0.5);
    // Buts
    const post = []; for (const s of [-1, 1]) { for (let y = 0; y < m.gh * 5; y++) for (const k of [-1, 1]) post.push([s * hx, 0.1 + y * 0.2, k * m.gw / 2, '#ffffff'], [s * (hx + Sim.NET), 0.1 + y * 0.2, k * m.gw / 2, '#dfe6ea', 0.7]); for (let z = -m.gw / 2; z <= m.gw / 2 + 0.01; z += 0.2) post.push([s * hx, m.gh, z, '#ffffff'], [s * (hx + Sim.NET), m.gh, z, '#dfe6ea', 0.7]); }
    cubes(post, 0.2); net(root, m, 'rgba(255,255,255,.95)', 8, 0.3);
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
      return { g: g0, body, hips, torso, head, arms, legs };
    };
    const bv = new Vox(); for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++) { const d = Math.hypot(x, y, z); if (d < 3.4) { const e = [Math.abs(x), Math.abs(y), Math.abs(z)].sort(); bv.set(x, y, z, (e[2] === 3 && e[0] + e[1] <= 1) || (e[0] === 2 && e[2] === 2) ? '#23232e' : '#ffffff'); } }
    const ball = grp(scene); ball.add(mesh(bv.geo(0.066, -0.033, -0.033, -0.033, R, 0.02), V));

    // Flou de miniature : net au centre de l'image, doux en haut et en bas
    const rt = new T.WebGLRenderTarget(4, 4, { samples: lite ? 2 : 4, type: half ? T.HalfFloatType : T.UnsignedByteType }), qs = new T.Scene(), oc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sz = new T.Vector2();
    const pm = new T.ShaderMaterial({ depthTest: false, uniforms: { t: { value: rt.texture }, res: { value: new T.Vector2() } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform sampler2D t;uniform vec2 res;varying vec2 u;
      void main(){float d=smoothstep(.33,.62,abs(u.y-.45));vec3 c=texture2D(t,u).rgb;float w=1.;for(int i=1;i<22;i++){float f=float(i),a=f*2.39996,r=sqrt(f/22.)*d*9.*res.y/720.;c+=min(texture2D(t,u+vec2(cos(a),sin(a))*r/res).rgb,vec3(1.5));w+=1.;}c/=w;
      float l=dot(c,vec3(.25,.6,.15));c=mix(vec3(l),c,1.12);c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c,1.);}` });
    qs.add(new T.Mesh(new T.PlaneGeometry(2, 2), pm));
    const post_ = (r, s, cam) => { r.getDrawingBufferSize(sz); if (rt.width !== sz.x || rt.height !== sz.y) { rt.setSize(sz.x, sz.y); pm.uniforms.res.value.copy(sz); } r.setRenderTarget(rt); r.render(s, cam); r.setRenderTarget(null); r.render(qs, oc); };
    return { ball, player, pose: poseRig, post: post_, dispose() { rt.dispose(); pm.dispose(); }, tick: (t, hype) => fans.forEach((f, i) => { f.position.y = Math.abs(Math.sin(t * (2.5 + hype * 6) + i * 1.3)) * (0.03 + hype * 0.32); }) };
  }
  return { build };
})();
