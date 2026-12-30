/* Outils 3D partagés : textures dessinées, lignes du terrain, filets, et animation des joueurs articulés. */
const Kit = (() => {
  const T = THREE, clamp = Sim.clamp, PI = Math.PI;
  const SKIN = ['#f1c7a3', '#8a5535', '#d79b6c', '#5b3623', '#e8b48a', '#a86f45'];
  const HAIR = ['#20150f', '#120d0b', '#6b3a1c', '#17110e', '#c98a3a', '#2a1a12'];
  // Personnage composé par le joueur : que des indices, pour voyager en ligne sans risque
  const LOOK = {
    sk: SKIN, hs: ['Court', 'Afro', 'Brosse', 'Chignon', 'Crête', 'Long', 'Chauve', 'Iroquoise', 'Queue de cheval', 'Couettes', 'Dreadlocks', 'Mulet'],
    hc: ['#20150f', '#6b3a1c', '#c98a3a', '#f2d16b', '#d8482f', '#e9e9ee', '#ff5fa8', '#39c6ff', '#45c95a', '#8a4fe0'],
    ac: ['Rien', 'Casquette', 'Bandeau', 'Lunettes', 'Couronne', 'Bonnet de Noël', 'Casque viking', 'Haut-de-forme', 'Cow-boy', 'Casque audio', 'Auréole'],
    fa: ['Rien', 'Barbe', 'Moustache', 'Peinture', 'Cache-œil', 'Masque'],
    bd: ['Normal', 'Grand', 'Petit', 'Costaud', 'Grosse tête'],
    ex: ['Rien', 'Cape', 'Gants', 'Sac à dos', 'Ailes', 'Queue de dino', 'Brassard'],
    bt: ['#ff4f8b', '#d8ff3e', '#ff7a2f', '#39e0ff', '#ffffff', '#23212e', '#45c95a', '#ffc928'],
    ce: ['Saut', 'Avion', 'Robot', 'Salto', 'En cubes', 'Toupie', 'Pompes', 'Muscles']
  };
  const cleanLook = o => {
    const r = {}; o = o && typeof o === 'object' ? { ...o } : {}; if (o.fa === undefined && +o.ac === 5) { o.ac = 0; o.fa = 1; } // la barbe était un accessoire
    for (const k in LOOK) r[k] = clamp(Math.floor(+o[k]) || 0, 0, LOOK[k].length - 1);
    r.nb = clamp(Math.floor(+o.nb) || 10, 1, 99); return r;
  };
  const GKC = [['#ffd21f', '#1b1b1b'], ['#19c37d', '#0c3b2a']];

  const tex = (w, h, draw, opt = {}) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (opt.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...opt.repeat); }
    return t;
  };
  const mesh = (g, m, x = 0, y = 0, z = 0, cast = true, recv = false) => {
    const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = recv; return o;
  };
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  const cap = (r, l, s = 10) => new T.CapsuleGeometry(r, l, 4, s);
  const grp = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  // Suite pseudo-aléatoire stable : le décor ne change pas d'un chargement à l'autre
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

  function lines(c, m, s, o) {
    const W = m.L * s, H = m.W * s, g = (m.zone || m.gw / 2 + 2.6) * s, i = 0.25 * s;
    c.strokeStyle = o.line; c.fillStyle = o.line; c.lineWidth = o.lw * s; c.lineJoin = 'round';
    c.strokeRect(i, i, W - 2 * i, H - 2 * i);
    c.beginPath(); c.moveTo(W / 2, i); c.lineTo(W / 2, H - i); c.stroke();
    c.beginPath(); c.arc(W / 2, H / 2, (m.box ? 7 : 3) * s, 0, 7); c.stroke();
    c.beginPath(); c.arc(W / 2, H / 2, 0.22 * s, 0, 7); c.fill();
    if (m.box && !m.zone) { // grand terrain : surface de réparation, surface de but, point et arc de cercle
      for (const e of [1, -1]) {
        const at = x => e > 0 ? x : W - x, d = m.box * s, w = (m.gw / 2 + 8) * s, d2 = 4.5 * s, w2 = (m.gw / 2 + 3) * s, a = Math.acos((m.box - 8) / 6);
        for (const [p, q] of [[d, w], [d2, w2]]) { c.beginPath(); c.moveTo(at(i), H / 2 - q); c.lineTo(at(p), H / 2 - q); c.lineTo(at(p), H / 2 + q); c.lineTo(at(i), H / 2 + q); c.stroke(); }
        c.beginPath(); c.arc(at(8 * s), H / 2, 0.22 * s, 0, 7); c.fill();
        c.beginPath(); c.arc(at(8 * s), H / 2, 6 * s, e > 0 ? -a : PI - a, e > 0 ? a : PI + a); c.stroke();
      }
      return;
    }
    c.beginPath(); c.arc(i, H / 2, g, -PI / 2, PI / 2); c.stroke();
    c.beginPath(); c.arc(W - i, H / 2, g, PI / 2, PI * 1.5); c.stroke();
    for (const x of [6 * s, W - 6 * s]) { c.beginPath(); c.arc(x, H / 2, 0.16 * s, 0, 7); c.fill(); }
  }
  function pitch(root, m, mat) {
    const p = new T.Mesh(new T.PlaneGeometry(m.L, m.W), mat); p.rotation.x = -PI / 2; p.receiveShadow = true; root.add(p); return p;
  }
  function sun(root, m, color, power, pos) {
    const l = new T.DirectionalLight(color, power); l.position.set(...pos); l.castShadow = true;
    l.shadow.mapSize.set(2048, 2048);
    const c = l.shadow.camera, a = Math.min(m.L / 2 + 6, 42); c.left = -a; c.right = a; c.top = a * 0.75; c.bottom = -a * 0.75; c.near = 1; c.far = 110;
    l.shadow.bias = -0.0006; l.shadow.normalBias = 0.03; root.add(l); return l;
  }
  const yaw = h => Math.atan2(Math.cos(h), Math.sin(h));
  const ease = t => t * t * (3 - 2 * t);
  const kits = (team, kit, gk) => {
    if (gk) { const [a, b] = kit.gk || GKC[team]; return { a, b, sh: b, so: a, nu: b }; }
    return { a: kit.c, b: kit.s, sh: kit.sh || kit.s, so: kit.so || kit.c, nu: kit.nu || kit.s };
  };

  function poseRig(r, v, time) {
    const run = clamp(v.v / 8.3, 0, 1), ph = v.ph, a = v.a, t = v.t;
    r.g.position.set(v.x, v.y, v.z); r.g.rotation.y = yaw(v.h);
    r.body.rotation.set(0, 0, 0); r.body.position.set(0, 0, 0);
    r.torso.rotation.set(0.06 + run * 0.42, Math.sin(ph) * run * 0.22, 0); r.head.rotation.set(-run * 0.32, 0, 0);
    r.hips.rotation.set(0, 0, 0);
    r.hips.position.y = 0.86 + Math.abs(Math.cos(ph)) * run * 0.09 - 0.03 + Math.sin(time * 2.4 + ph) * 0.008;
    r.legs.forEach(l => { const s = Math.sin(ph) * l.s; l.a.rotation.set(-s * run * 1.05, 0, l.s * 0.03); l.b.rotation.x = 0.1 + run * (0.35 + 0.95 * Math.max(0, Math.cos(ph) * l.s)); });
    r.arms.forEach(l => { const s = -Math.sin(ph) * l.s; l.a.rotation.set(-s * run * 0.95, 0, l.s * (0.16 + run * 0.12)); l.b.rotation.set(-0.35 - run * 0.95, 0, 0); });
    const L = r.legs, A = r.arms;
    if (a === 'kick') {
      const k = t < 0.25 ? 0.5 - t * 6 : -1 + ease(clamp((t - 0.25) / 0.75, 0, 1));
      L[1].a.rotation.x = k * 1.35; L[1].b.rotation.x = t < 0.25 ? 0.9 - t * 3 : 0.1; L[0].a.rotation.x = 0.15; L[0].b.rotation.x = 0.15;
      r.torso.rotation.x = -0.12; r.torso.rotation.y = -k * 0.45; A[0].a.rotation.set(-0.7, 0, -0.9); A[1].a.rotation.set(0.7, 0, 0.7);
    } else if (a === 'head') { r.body.position.y = Math.sin(t * PI) * 0.45; r.torso.rotation.x = -0.35 + t * 0.9; A.forEach(l => l.a.rotation.set(-0.5, 0, l.s * 1.1)); }
    else if (a === 'bike') { // retourné : dos au but, il bascule en arrière, la jambe fouette au-dessus de la tête, puis il retombe sur le dos. v.d : hauteur du ballon
      const u = ease(clamp(t / 0.2, 0, 1)), w = ease(clamp((t - 0.24) / 0.2, 0, 1)), up = ease(clamp((t - 0.72) / 0.28, 0, 1)), k = u * (1 - up), y = clamp(v.d - 0.65, 0.55, 1.5);
      r.body.rotation.x = -1.75 * k + 0.2 * w * k; r.body.position.y = (y * (1 - w) + 0.2 * w) * k; r.body.position.z = 0.75 * k;
      const s = clamp((t - 0.08) / 0.12, 0, 1), d = clamp((t - 0.24) / 0.2, 0, 1); // ciseaux : une jambe monte, l'autre redescend
      L[1].a.rotation.x = (-0.2 - 1.35 * s + d * 0.9) * k; L[1].b.rotation.x = (1.2 * (1 - s) + 0.1) * k; L[0].a.rotation.x = (-1.3 * (1 - s) + 0.1 - d * 0.5) * k; L[0].b.rotation.x = (0.6 + d * 0.5) * k;
      r.torso.rotation.set(0.1, 0, 0); r.head.rotation.x = 0.45 * k; A.forEach(l => { l.a.rotation.set(0.5 * k, 0, l.s * 1.35 * k); l.b.rotation.x = -0.3; });
    } else if (a === 'diver') { // tête plongeante : corps à l'horizontale à la hauteur du ballon, puis glissade sur le ventre
      const u = ease(clamp(t / 0.18, 0, 1)), w = ease(clamp((t - 0.24) / 0.2, 0, 1)), up = ease(clamp((t - 0.75) / 0.25, 0, 1)), k = u * (1 - up), y = clamp(v.d - 0.15, 0.3, 1.2);
      r.body.rotation.x = 1.45 * k; r.body.position.y = (y * (1 - w) + 0.2 * w) * k; r.body.position.z = -0.75 * k; r.torso.rotation.set(-0.12 * k, 0, 0); r.head.rotation.x = -0.65 * k;
      A.forEach(l => { l.a.rotation.set((0.7 - w * 2.6) * k, 0, l.s * (1 - w * 0.6) * k); l.b.rotation.x = -0.3; }); L.forEach(l => { l.a.rotation.x = (0.25 + l.s * 0.18) * k; l.b.rotation.x = (0.5 + l.s * 0.3) * k; });
    } else if (a === 'volley') { // volée : buste penché sur le côté, jambe à l'horizontale
      const k = t < 0.364 ? ease(clamp(t / 0.25, 0, 1)) : 1 - ease(clamp((t - 0.6) / 0.4, 0, 1)), hi = clamp(v.d, 0.5, 1.4), side = L[1].s, w = ease(clamp((t - 0.12) / 0.24, 0, 1)), top = 0.75 + hi * 0.6; // w : la jambe passe de l'arrière à l'horizontale
      r.body.rotation.set(-0.12 * w * k, side * (0.5 - w * 0.9) * k, -side * 0.22 * hi * k); r.body.position.y = 0.14 * hi * k * w; r.torso.rotation.set(-0.35 * w * k, -side * 0.35 * k, 0);
      L[1].a.rotation.set((0.95 - w * (0.95 + top)) * k, 0, side * 0.2 * k); L[1].b.rotation.x = (1.3 * (1 - w) + 0.05) * k; L[0].a.rotation.set(0.12 * k, 0, 0); L[0].b.rotation.x = 0.2;
      A.forEach(l => { l.a.rotation.set(-l.s * side * 0.6 * k, 0, l.s * 1.2 * k); l.b.rotation.x = -0.25; });
    }
    else if (a === 'jump') { const k = Math.sin(t * PI); A.forEach(l => { l.a.rotation.set(0, 0, l.s * 2.7 * k); l.b.rotation.x = -0.2; }); L.forEach(l => { l.a.rotation.x = -0.5 * k; l.b.rotation.x = 1.3 * k; }); }
    else if (a === 'flip') { const u = -ease(clamp(t, 0, 1)) * PI * 2, k = Math.sin(t * PI); r.body.rotation.x = u; r.body.position.y = (1 - Math.cos(u)) * 0.8; r.body.position.z = Math.sin(u) * -0.8; L.forEach(l => { l.a.rotation.x = -1.3 * k; l.b.rotation.x = 1.6 * k; }); }
    else if (a === 'spin') r.body.rotation.y = -t * PI * 2;
    else if (a === 'cut' || a === 'feint') { r.body.rotation.z = Math.sin(t * PI) * 0.38 * -v.d; L[1].a.rotation.z = 0.5; }
    else if (a === 'step') { const q = t * PI, k = Math.sin(q); L[1].a.rotation.set(-0.75 * k, 0, Math.cos(q) * 0.55 * v.d); r.body.rotation.z = -v.d * 0.24 * k; r.torso.rotation.y = v.d * 0.4 * k; A.forEach(l => l.a.rotation.set(0, 0, l.s * 0.9 * k)); } // passement : la jambe passe au-dessus du ballon
    else if (a === 'scoop') { const k = Math.sin(clamp(t * 1.1, 0, 1) * PI); L[1].a.rotation.x = -1.35 * k; L[1].b.rotation.x = 0.9 * k; r.torso.rotation.x = -0.25 * k; A.forEach(l => l.a.rotation.set(0, 0, l.s * 1.1 * k)); } // le ballon monte sur le cou-de-pied
    else if (a === 'duped') { const k = ease(clamp(Math.min(t * 6, (1 - t) * 3), 0, 1)); r.torso.rotation.set(0.55 * k, Math.sin(t * 9) * 0.5 * k, 0); r.head.rotation.x = 0.4 * k; r.hips.position.y -= 0.14 * k; L.forEach(l => { l.a.rotation.set(0, 0, l.s * 0.42 * k); l.b.rotation.x = 0.4 * k; }); A.forEach(l => l.a.rotation.set(Math.sin(t * 20) * 0.5 * k, 0, l.s * 1.2 * k)); } // défenseur battu, jambes écartées
    else if (a === 'drag') { L[1].a.rotation.x = -0.7 + t; r.torso.rotation.x = -0.1; }
    else if (a === 'tackle') { L[1].a.rotation.x = -1.15 * Math.sin(Math.min(1, t * 1.7) * PI); L[1].b.rotation.x = 0; L[0].b.rotation.x = 0.7; r.hips.position.y -= 0.12; }
    else if (a === 'slide') {
      const k = ease(clamp(Math.min(t * 7, (1 - t) * 4), 0, 1));
      r.body.rotation.x = -1.18 * k; r.body.position.y = 0.16 * k; L[1].a.rotation.x = -0.35 * k; L[1].b.rotation.x = 0; L[0].a.rotation.x = -0.6 * k; L[0].b.rotation.x = 1.5 * k; A.forEach(l => l.a.rotation.set(0.9 * k, 0, l.s * 0.9 * k));
    } else if (a === 'smother') { // gardien couché vers l'avant, bras tendus vers le ballon
      const k = ease(clamp(Math.min(t * 8, (1 - t) * 4), 0, 1)); r.body.rotation.x = 1.42 * k; r.body.position.y = 0.2 * k; r.head.rotation.x = -0.7 * k; A.forEach(l => { l.a.rotation.set(-2.9 * k, 0, -l.s * 0.12 * k); l.b.rotation.x = -0.1; });
    } else if (a === 'call') { A[0].a.rotation.set(0, 0, -2.75 + Math.sin(time * 12) * 0.2); A[0].b.rotation.x = 0; // il lève le bras pour demander le ballon
    } else if (a === 'fall') { const k = ease(clamp(Math.min(t * 5, (1 - t) * 4), 0, 1)); r.body.rotation.x = 1.4 * k; r.body.position.y = 0.2 * k; A.forEach(l => l.a.rotation.set(-2.4 * k, 0, l.s * 0.4)); }
    else if (a === 'nab') A.forEach(l => { l.a.rotation.set(-0.35, 0, l.s * 2.5); l.b.rotation.x = -0.5; }); // carton rouge : les mains en l'air
    else if (a === 'cuff') { A.forEach(l => { l.a.rotation.set(0.75, 0, -l.s * 0.3); l.b.rotation.x = -0.4; }); r.torso.rotation.x += 0.1; r.head.rotation.x = 0.4; } // emmené, mains dans le dos
    else if (a === 'push') A.forEach(l => { l.a.rotation.set(-1.45, 0, -l.s * 0.12); l.b.rotation.x = -0.1; });
    else if (a === 'cell') { const k = Math.max(0, Math.sin(time * 0.9 + (v.c || 0) * 1.7)) * Math.sin(time * 19); A.forEach(l => { l.a.rotation.set(-1.35, 0, l.s * 0.12); l.b.rotation.x = -0.25; }); r.torso.rotation.x = 0.12 + k * 0.07; r.head.rotation.set(0.05, k * 0.25, 0); } // accroché aux barreaux, qu'il secoue par moments
    else if (a === 'dive') {
      const k = ease(clamp(Math.min(t * 6, (1 - t) * 5), 0, 1)), side = -v.d * Math.sin(yaw(v.h));
      r.body.rotation.z = -side * 1.4 * k; r.body.position.y = 0.2 * k; A.forEach(l => { l.a.rotation.set(0, 0, l.s * (PI - 0.25) * k); l.b.rotation.x = 0; });
    } else if (a === 'hold' || a === 'throw') A.forEach(l => { l.a.rotation.set(a === 'throw' ? -2.4 + t * 1.6 : -0.95, 0, -l.s * 0.18); l.b.rotation.x = -0.7; });
    else if (a === 'cele') { // v.d : célébration choisie, 5 (éclater en cubes) est traitée par le décor
      const at = v.c || 0, q = time * 7 + at; // décalage fixe par joueur : la foulée ne doit pas emballer le geste
      if (v.d === 2) { r.torso.rotation.set(0.5, 0, Math.sin(time * 4) * 0.35); A.forEach(l => { l.a.rotation.set(0, 0, l.s * 1.5); l.b.rotation.x = 0; }); } // avion
      else if (v.d === 3) { const k = clamp(Math.sin((time * 4 + at) * PI / 2) * 5, -1, 1); r.torso.rotation.set(0, k * 0.5, 0); r.head.rotation.y = -k * 0.5; r.hips.position.y -= 0.05; A.forEach(l => { const u = (1 + l.s * k) / 2; l.a.rotation.set(-1.55 * u, 0, l.s * 0.25); l.b.rotation.x = -1.5 * (1 - u); }); } // robot
      else if (v.d === 4) { const k = (v.t * 0.9 + at * 0.03) % 1, f = clamp(k / 0.6, 0, 1); r.body.position.y = Math.sin(f * PI) * 1.3 + f * 0; r.body.rotation.x = -ease(f) * PI * 2; r.body.position.y += (1 - Math.cos(r.body.rotation.x)) * 0.8; r.body.position.z = Math.sin(r.body.rotation.x) * -0.8; } // salto
      else if (v.d === 6) { r.body.rotation.y = time * 11 + at; r.hips.position.y -= 0.04; A.forEach(l => { l.a.rotation.set(0, 0, l.s * 1.5); l.b.rotation.x = 0; }); L[1].a.rotation.x = -0.9; L[1].b.rotation.x = 1.5; } // toupie
      else if (v.d === 7) { const k = (1 + Math.sin(time * 7 + at)) / 2; r.body.rotation.x = 1.42; r.body.position.y = 0.16 + k * 0.2; r.head.rotation.x = -0.5; A.forEach(l => { l.a.rotation.set(-1.5 - (1 - k) * 0.5, 0, l.s * 0.35); l.b.rotation.x = -(1 - k) * 1.1; }); } // pompes
      else if (v.d === 8) { const k = Math.sin(time * 5 + at); r.torso.rotation.set(0, k * 0.35, 0); A.forEach(l => { l.a.rotation.set(0, 0, l.s * 1.55); l.b.rotation.set(0, 0, l.s * (1.5 + k * 0.25)); }); } // muscles
      else { r.body.position.y = Math.abs(Math.sin(q)) * 0.28; A.forEach(l => { l.a.rotation.set(0, 0, l.s * (2.5 + Math.sin(time * 9) * 0.25)); l.b.rotation.x = -0.15; }); }
    }
  }

  return { SKIN, HAIR, LOOK, cleanLook, tex, mesh, box, grp, seeded, lines, pitch, sun, kits, poseRig, yaw, ease };
})();
