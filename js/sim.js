/* Règles et physique du match. Aucun rendu ici : ce fichier tourne aussi sous Node pour les tests.
   Repère : x = longueur du terrain, z = largeur, y = hauteur, en mètres.
   L'équipe 0 attaque vers +x, l'équipe 1 vers -x. */
const Sim = (() => {
  const DT = 1 / 60, R = 0.17;
  const DRILL = { L: 43, W: 27, gw: 4.8 }; // l'entraînement garde son terrain : ses exercices sont placés au mètre près
  const SIZES = {
    1: { L: 36, W: 23, gw: 4.8 },
    2: { L: 43, W: 27, gw: 4.8 },
    3: { L: 48, W: 30, gw: 4.8 },
    4: { L: 56, W: 35, gw: 5.2 },
    5: { L: 65, W: 40, gw: 5.6 },
    11: { L: 88, W: 56, gw: 7.2, box: 11 } // box : profondeur de la surface, où le gardien a droit aux mains (6 m ailleurs)
  };
  // Terrains : gravité, freinage du ballon au sol, rebond
  const PLACES = [{ g: 15, roll: 1, bounce: 0.52 }, { g: 15, roll: 0.8, bounce: 0.58 }, { g: 15, roll: 1.7, bounce: 0.36 }, { g: 5.5, roll: 0.75, bounce: 0.68 }], NIGHT = 4; // NIGHT : le parc de nuit, mêmes réglages que le parc
  // Petites cages : pas de gardien, but de 2,2 m sur 1,2 m. zone = demi-cercle où personne n'entre, sauf pour un ballon qui y traîne
  const MINI = { gw: 2.2, gh: 1.2, zone: 3 };
  const GH = 2.3, NET = 1.5;
  const JOG = 6, SPRINT = 9.1;
  // Joueurs de champ : d = profondeur par rapport au ballon, w = place dans la largeur
  const SHAPES = {
    1: [{ d: 0, w: 0 }],
    2: [{ d: -6, w: -0.22 }, { d: 6, w: 0.24 }],
    3: [{ d: -8, w: 0 }, { d: 3, w: -0.32 }, { d: 5, w: 0.32 }],
    5: [{ d: -13, w: 0 }, { d: -5, w: -0.28 }, { d: -4, w: 0.28 }, { d: 4, w: -0.3 }, { d: 8, w: 0.18 }],
    4: [{ d: -9, w: 0 }, { d: 0, w: -0.35 }, { d: 1, w: 0.35 }, { d: 8, w: 0 }],
    // À onze, un 4-3-3 ; w est vu dans le sens de l'attaque (négatif à gauche), voir wideOf
    10: [{ d: -22, w: -0.1 }, { d: -22, w: 0.1 }, { d: -17, w: -0.34 }, { d: -17, w: 0.34 }, { d: -10, w: 0 }, { d: 0, w: -0.17 }, { d: 2, w: 0.17 }, { d: 12, w: -0.32 }, { d: 12, w: 0.32 }, { d: 16, w: 0 }]
  };
  SHAPES[11] = [{ d: -26, w: 0 }, ...SHAPES[10]]; // petites cages : un défenseur de plus à la place du gardien
  const wideOf = (m, t, q) => m.f > 5 ? q.w * dirOf(t) : q.w;
  // Niveau de l'ordinateur. read = temps pour lire une passe adverse, room = distance laissée au porteur, greed = envie de tirer, mean = tacles sans ballon par minute, iq = justesse des choix (passe, démarquage, couverture), duo = envie de combiner (une-deux, troisième joueur)
  const LEVELS = [
    { speed: 0.78, read: 0.6, steal: 0.1, tackle: 0.12, err: 2.6, gk: 0.6, think: 0.62, react: 0.27, skill: 0.03, room: 2.3, greed: 0.4, sup: 0.12, mean: 0.8, duo: 0.2, iq: 0.35 },
    { speed: 0.86, read: 0.42, steal: 0.3, tackle: 0.3, err: 1.9, gk: 0.74, think: 0.42, react: 0.2, skill: 0.15, room: 1.9, greed: 0.7, sup: 0.3, mean: 1.8, duo: 0.45, iq: 0.6 },
    { speed: 0.94, read: 0.25, steal: 0.8, tackle: 0.6, err: 1.4, gk: 0.88, think: 0.3, react: 0.16, skill: 0.35, room: 0.9, greed: 0.85, sup: 0.6, mean: 3, duo: 0.75, iq: 1 }
  ];
  // Coéquipiers et gardien du joueur humain, identiques à tous les niveaux
  const MATE = { speed: 1, read: 0.2, steal: 1.9, tackle: 0.9, err: 1, gk: 0.95, think: 0.3, react: 0.14, skill: 0.1, room: 0.8, greed: 1, sup: 0, duo: 1, iq: 1, mate: true };
  const SQUAD = { ...MATE, speed: 0.93, steal: 0.7, tackle: 0.4, read: 0.35, gk: 0.86, room: 1.3 }; // à onze, dix partenaires aussi forts étoufferaient l'adversaire
  // Secondes pour atteindre le trait blanc : très court, le bon dosage se joue à quelques centièmes. Au-delà, zone rouge de 90 % : geste surdosé
  const RED = 0.9, CHARGE = { shoot: 0.15, lob: 0.16, thru: 0.15, pass: 0.2 };
  const DIP = 1.9; // ballons lobés : ils retombent plus vite, pour arriver tôt sans perdre de hauteur
  const TOL = 4 * Math.PI / 180;
  const BTN = ['pass', 'shoot', 'lob', 'thru', 'sw'];

  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const hyp = Math.hypot;
  const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 0.75;
  const PI2 = Math.PI / 2;
  const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const segDist = (px, pz, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1e-6;
    const t = clamp(((px - ax) * dx + (pz - az) * dz) / l, 0, 1);
    return hyp(px - ax - dx * t, pz - az - dz * t);
  };

  const emptyInput = () => ({ mx: 0, mz: 0, sprint: false, jockey: false, fin: false, pass: false, shoot: false, lob: false, thru: false, sw: false, skill: null });

  /* humans : l'équipe de chaque humain, par exemple [0] ou [0, 0, 1].
     Seul dans son équipe, on la pilote entière en changeant de joueur. À plusieurs, chacun garde le même
     joueur du début à la fin, l'attaque d'abord et le gardien en dernier ; l'ordinateur joue les autres.
     own : chacun garde son joueur, même seul dans son équipe ; l'ordinateur joue les autres.
     solo : un joueur par humain et personne d'autre, les équipes peuvent être inégales. Toujours en petites cages.
     law : arbitre sévère, avec cartons et prison. */
  function create({ n = 5, minutes = 3, level = 1, humans = [0], place = 0, mini = false, solo = false, own = false, drill = false, entry = false, law = false } = {}) {
    const size = [0, 1].map(t => solo ? humans.filter(h => h === t).length : n); if (solo) { mini = own = true; n = Math.max(...size); }
    const m = {
      n, solo, own, size, world: PLACES[place] || PLACES[0], sup: [0, 0], broken: [], dmg: {}, celes: {}, ...(drill ? DRILL : SIZES[n]), gh: GH, zone: 0, ...(mini ? MINI : {}), mini: !!mini, f: mini ? n : n - 1, players: [], score: [0, 0], time: minutes * 60, gold: false,
      phase: 'kickoff', pt: 0, ev: [], lastScorer: null, clock: 0, kickTeam: 0,
      lv: [0, 1].map(t => humans.includes(t) ? (n > 5 ? SQUAD : MATE) : LEVELS[level]),
      ctrl: humans.map((t, i) => {
        const rank = humans.slice(0, i).filter(h => h === t).length, fixed = own || humans.filter(h => h === t).length > 1;
        const star = solo ? t * size[0] + rank : t * n + (rank < n - 1 ? n - 1 - rank : 0); // le joueur qui porte le personnage de cet humain
        return { t, fixed, star, pid: fixed ? star : -1, prev: {}, charge: null, buf: null, dead: {}, far: 0, skillCd: 0, inp: null };
      }),
      stats: [0, 1].map(() => ({ shots: 0, on: 0, pass: 0, ok: 0, poss: 0, tackles: 0 })),
      ball: { x: 0, y: R, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, owner: null, last: null, target: null, shot: null, curve: null, net: false, hold: 0 },
      path: []
    };
    m.chain = [[], []]; m.props = propsOf(m); m.dirt = []; m.fair = !drill; // dirt : endroits salis par les tacles et les explosions
    m.crew = [-1, 1].map((s, i) => ({ i, st: 'wait', x: s * 6, z: -m.W / 2 - 2.2, y: 0, vx: 0, vz: 0, h: Math.PI / 2, ph: i * 2, act: null, wait: 14 + i * 7, busy: 0, calm: 0, slow: 0 }));
    m.ref = drill ? null : { x: 2.2, z: -4.6, y: 0, vx: 0, vz: 0, h: Math.PI / 2, ph: 0, act: null, go: false, show: null };
    m.law = law && !drill; if (m.law) for (const w of m.crew) w.x = (w.i ? 1 : -1) * 10; m.cop = m.law ? { x: 8, z: -m.W / 2 - LINE, y: 0, vx: 0, vz: 0, h: Math.PI / 2, ph: 0 } : null;
    for (let t = 0; t < 2; t++) {
      for (let i = 0; i < size[t]; i++) {
        m.players.push({
          id: m.players.length, team: t, num: [mini ? 6 : 1, 10, 7, 9, 5][i] || i + 1, gk: !mini && i === 0, slot: mini ? i : i - 1,
          x: 0, y: 0, z: 0, vx: 0, vz: 0, wx: 0, wz: 0, h: t ? Math.PI : 0, stam: 1, ph: rnd(6),
          act: null, noBall: 0, think: rnd(0.3), run: 0, safe: 0, zip: 0, spr: false, aim: null, seed: rnd(100), card: 0, jail: null
        });
      }
    }
    kickoff(m, Math.random() < 0.5 ? 0 : 1); m.entry = entry ? enter(m) : null;
    return m;
  }

  const dirOf = t => t ? -1 : 1;
  const ctlOf = (m, p) => m.ctrl.find(c => c && c.pid === p.id);
  const ctlsOf = (m, t) => m.ctrl.filter(c => c && c.t === t);
  const mates = (m, p) => m.players.filter(q => q.team === p.team && q !== p && !q.jail);
  const field = (m, t) => m.players.filter(q => q.team === t && !q.gk && !q.out && !q.still && !q.jail);
  const keeper = (m, t) => m.players.find(q => q.team === t && q.gk);
  const near = (list, x, z) => {
    let b = null, bd = 1e9;
    for (const q of list) { const d = hyp(q.x - x, q.z - z); if (d < bd) { bd = d; b = q; } }
    return { p: b, d: bd };
  };

  function kickoff(m, team) {
    const b = m.ball;
    m.phase = 'kickoff'; m.pt = 0; m.kickTeam = team;
    Object.assign(b, { x: 0, y: R, z: 0, vx: 0, vy: 0, vz: 0, owner: null, last: null, target: null, shot: null, curve: null, net: false, hold: 0 });
    if (m.ref) Object.assign(m.ref, { act: null, x: 2.2, z: -4.6, vx: 0, vz: 0, h: Math.PI / 2, go: false });
    for (const p of m.players) {
      if (p.out || p.jail) continue;
      const s = dirOf(p.team);
      if (p.gk) { p.x = -s * (m.L / 2 - 0.8); p.z = 0; }
      else {
        const f = SHAPES[m.solo ? m.size[p.team] : m.f][p.slot];
        p.x = -s * clamp(7 - f.d * (m.f > 5 ? 1.05 : 0.5), 4, m.L / 2 - 5); p.z = wideOf(m, p.team, f) * m.W;
      }
      Object.assign(p, { vx: 0, vz: 0, wx: 0, wz: 0, y: 0, h: s > 0 ? 0 : Math.PI, act: null, noBall: 0, run: 0, safe: 0, post: null, giver: null, at: null });
    }
    m.wing = null; m.chain = [[], []]; const f = field(m, team); if (!f.length) f.push(...field(m, 1 - team)); if (!f.length) return; // plus personne : le match va s'arrêter
    const taker = f[f.length - 1], sup = f[f.length - 2], s = dirOf(taker.team);
    taker.x = -s * 0.6; taker.z = 0;
    if (sup) { sup.x = -s * 3.5; sup.z = m.W * 0.2; }
    b.owner = taker;
    for (const c of m.ctrl) if (c) {
      c.charge = c.buf = null; c.dead = {};
      if (!c.fixed) c.pid = c.t === team ? taker.id : near(field(m, c.t), 0, 0).p.id;
    }
  }

  /* ---------- entrée des équipes ---------- */
  // Les deux files sortent du tunnel derrière l'arbitre, s'alignent face à la caméra et saluent, puis chacun court à sa place.
  // Les temps ne dépendent que du format : l'hôte et les invités ont les mêmes sans se les envoyer
  function enter(m) {
    const hz = m.W / 2, z0 = -hz - OUT - 4, z = -hz * 0.45, many = Math.max(...m.size) > 5, gap = many ? 0.17 : 0.28, line = 0.9 + Math.max(...m.size) * gap + (z - z0) / 8, r = m.ref;
    for (const p of m.players) {
      const s = -dirOf(p.team), i = p.id - p.team * m.size[0];
      p.way = { t: 0.55 + i * gap, x: s * (1.5 + i * (many ? 0.85 : 1.15)), hx: p.x, hz: p.z }; Object.assign(p, { x: s * 0.7, y: -50, z: z0, h: Math.PI / 2 });
    }
    Object.assign(r, { x: 0, z: z0, h: Math.PI / 2, hold: true }); m.phase = 'entry';
    return { z, line, go: line + 1.3, end: line + 3.3 };
  }
  function walk(o, x, z, v, dt, face) {
    const dx = x - o.x, dz = z - o.z, d = hyp(dx, dz), k = Math.min(v, d * 6) / (d || 1), a = Math.min(1, dt * 12);
    o.vx += (dx * k - o.vx) * a; o.vz += (dz * k - o.vz) * a; o.x += o.vx * dt; o.z += o.vz * dt;
    const s = hyp(o.vx, o.vz), want = s > 1.2 ? Math.atan2(o.vz, o.vx) : face; o.h = wrap(o.h + clamp(wrap(want - o.h), -10 * dt, 10 * dt)); o.ph += s * dt * 2.1; return d;
  }
  function entering(m, dt) {
    const E = m.entry, r = m.ref, b = m.ball, t = m.pt, gate = -m.W / 2 + 0.8, go = t > E.go, down = Math.PI / 2;
    for (const p of m.players) {
      const w = p.way; if (p.out || t < w.t) continue; p.y = 0;
      if (go) { if (!w.v) w.v = clamp(hyp(w.hx - p.x, w.hz - p.z) / 1.6, 3, m.f > 5 ? 20 : 13.5); walk(p, w.hx, w.hz, w.v, dt, p.team ? Math.PI : 0); }
      else walk(p, p.z < gate ? p.x : w.x, p.z < gate ? gate + 1 : E.z, 8, dt, down);
      const hi = !go && t > E.line; p.cele = hi && m.ctrl.some(c => c && c.star === p.id); p.since = E.line; p.wave = hi && !p.cele; // le joueur d'un humain fait sa célébration, les autres lèvent le bras
    }
    if (!go) walk(r, 0, t > 0.2 ? E.z : r.z, 8, dt, down);
    else if (r.hold) { if (walk(r, 0, -0.5, 9, dt, down) < 0.4) { r.hold = false; Object.assign(b, { x: 0, y: R, z: 0 }); } } // il pose le ballon au centre
    else walk(r, 2.2, -4.6, 6, dt, down);
    if (r.hold) Object.assign(b, { x: r.x + Math.cos(r.h) * 0.35, y: 1.05, z: r.z + Math.sin(r.h) * 0.35 });
    if (t > E.end) skip(m);
  }
  // Fin de l'entrée, à son terme ou parce qu'un joueur la passe : tout le monde est à sa place pour le coup d'envoi
  function skip(m) {
    if (m.phase !== 'entry') return;
    for (const p of m.players) { p.cele = p.wave = false; p.since = 0; } m.ref.hold = false; kickoff(m, m.kickTeam);
    for (const c of m.ctrl) if (c) c.dead = Object.fromEntries(BTN.map(k => [k, true])); // le bouton qui a passé l'entrée ne joue pas le ballon
  }

  // Un humain qui s'en va emmène son joueur (partie « un joueur chacun ») ; s'il revient, son joueur rentre dans son camp
  function bench(m, id, out) {
    const p = m.players[id], b = m.ball; if (!p || !!p.out === out) return;
    if (b.owner === p) { b.owner = null; b.last = p; b.hold = 0; } if (b.target === p) b.target = null;
    p.out = out; p.jail = null; p.cele = false; Object.assign(p, { x: -dirOf(p.team) * m.L / 4, z: 0, y: out ? -50 : 0, vx: 0, vz: 0, wx: 0, wz: 0, act: out ? { k: 'boom', t: 0, dur: Infinity, vx: 0, vz: 0 } : null, noBall: 0 });
    if (out && !field(m, p.team).length) for (const q of m.players) if (q.team === p.team && q.jail) Object.assign(q, { jail: null, act: null, x: -dirOf(q.team) * m.L / 4, z: 0, y: 0 }); // plus personne sur le terrain : la prison se vide
  }

  // Entraînement : place les joueurs de la liste, { numéro: [x, z, immobile] }, sort les autres et donne le ballon à owner. Le jeu reprend aussitôt
  function stage(m, list, owner) {
    for (const p of m.players) {
      const q = list[p.id]; bench(m, p.id, !q); p.still = !!(q && q[2]); if (!q) continue;
      Object.assign(p, { x: q[0], z: q[1], y: 0, vx: 0, vz: 0, wx: 0, wz: 0, h: p.team ? Math.PI : 0, act: null, noBall: 0, run: 0, safe: 0, stam: 1, aim: null, cele: false, dance: 0 });
    }
    const o = m.players[owner];
    Object.assign(m.ball, { x: o.x + dirOf(o.team) * 0.5, y: R, z: o.z, vx: 0, vy: 0, vz: 0, owner: o, last: o, target: null, shot: null, curve: null, deep: null, net: false, hold: 0, dip: 0, bank: 0, gap: -1, hop: 0, wild: 0, toss: 0, pk: null });
    m.phase = 'play'; m.pt = 0; m.party = 0; m.lost = 0;
    // Un bouton encore enfoncé ne compte pas pour l'essai suivant
    for (const c of m.ctrl) if (c) { c.charge = c.buf = null; c.lift = 0; c.dead = Object.fromEntries(BTN.map(k => [k, !!c.prev[k]])); c.pid = o.team === c.t ? o.id : c.star; }
  }

  /* ---------- clôture destructible ---------- */
  // Autour du terrain, un couloir de OUT mètres. La clôture est faite de panneaux d'environ 2 m : 0 intact, 1 fissuré, 2 cassé (m.dmg).
  // Côtés : 0 et 1 = longueurs (z négatif, positif), 2 et 3 = lignes de but (x négatif, positif). 400 et plus = objets à casser.
  const OUT = 4, TH = 0.5;
  const nPan = m => [Math.round(m.L / 2), Math.max(2, Math.round((m.W - m.gw) / 4))];
  function panel(m, side, t) {
    const [nx, nz] = nPan(m);
    if (side < 2) return side * 100 + clamp(Math.floor((t + m.L / 2) / m.L * nx), 0, nx - 1);
    return side * 100 + (t > 0 ? 50 : 0) + clamp(Math.floor((Math.abs(t) - m.gw / 2) / (m.W / 2 - m.gw / 2) * nz), 0, nz - 1);
  }
  function panelAt(m, id) {
    const [nx, nz] = nPan(m), side = Math.floor(id / 100), i = id % 100, g = m.gw / 2;
    if (side < 2) return { x: -m.L / 2 + (i + 0.5) * m.L / nx, z: (side ? 1 : -1) * (m.W / 2 + TH / 2) };
    return { x: (side === 3 ? 1 : -1) * (m.L / 2 + TH / 2), z: (i >= 50 ? 1 : -1) * (g + (i % 50 + 0.5) * (m.W / 2 - g) / nz) };
  }
  // Objets : drapeaux de corner, caisses, tonneaux et bancs dans le couloir
  function propsOf(m) {
    const hx = m.L / 2, hz = m.W / 2, l = [];
    for (const a of [-1, 1]) for (const c of [-1, 1]) l.push({ k: 'flag', x: a * (hx - 0.35), z: c * (hz - 0.35) }, { k: 'crate', x: a * hx * 0.62, z: c * (hz + 3) }, { k: 'bench', x: a * hx * 0.26, z: c * (hz + 3.2) }, { k: 'barrel', x: a * (hx + 3), z: c * hz * 0.7 });
    return l;
  }
  const broke = (m, id) => (m.dmg[id] || 0) > 1;
  function hurt(m, id, n) {
    if (broke(m, id)) return;
    m.dmg[id] = Math.min(2, (m.dmg[id] || 0) + n);
    const q = id < 400 ? panelAt(m, id) : m.props[id - 400]; m.ev.push({ k: broke(m, id) ? 'break' : 'crack', x: q.x, z: q.z, s: id >= 400 ? 1 : 0 });
  }
  // Où est ce point ? -1 sur le terrain, sinon le côté du couloir
  function reg(m, x, z) {
    if (Math.abs(z) >= m.W / 2 + TH / 2) return z > 0 ? 1 : 0;
    return Math.abs(x) >= m.L / 2 + TH / 2 ? (x > 0 ? 3 : 2) : -1;
  }
  // Garde un joueur ou un ballon porté du bon côté de ce qui est encore debout. (rx, rz) : d'où il vient. bash(id) : casse-t-il le panneau ?
  function solid(m, o, r, rx, rz, bash) {
    const hx = m.L / 2, hz = m.W / 2, g = m.gw / 2 + 0.17, bx = hx + NET + 0.5;
    o.x = clamp(o.x, -hx - OUT + r, hx + OUT - r); o.z = clamp(o.z, -hz - OUT + r, hz + OUT - r);
    const sx = Math.sign(o.x) || 1, sz = Math.sign(o.z) || 1;
    if (Math.abs(o.x) <= hx + TH && Math.abs(o.z) > hz - r && Math.abs(o.z) < hz + TH + r) {
      const id = panel(m, sz > 0 ? 1 : 0, o.x); if (!broke(m, id) && !(bash && bash(id))) o.z = sz * (Math.abs(rz) < hz + TH / 2 ? hz - r : hz + TH + r);
    }
    if (Math.abs(o.z) <= hz + TH && Math.abs(o.z) >= g && Math.abs(o.x) > hx - r && Math.abs(o.x) < hx + TH + r) {
      const id = panel(m, sx > 0 ? 3 : 2, o.z); if (!broke(m, id) && !(bash && bash(id))) o.x = sx * (Math.abs(rx) < hx + TH / 2 ? hx - r : hx + TH + r);
    }
    if (Math.abs(o.z) < g + r && Math.abs(o.x) > hx - r && Math.abs(o.x) < bx + r) { // la cage
      if (Math.abs(rx) <= hx && Math.abs(o.z) < g) o.x = sx * (hx - r);
      else if (Math.abs(rz) >= g) o.z = (Math.sign(rz) || 1) * (g + r);
      else if (Math.abs(rx) > hx) o.x = sx * (bx + r);
    }
  }
  // Prochain point à rejoindre pour aller là-bas : par la brèche la plus proche, et par les coins du couloir
  function route(m, p, tx, tz) {
    const w = path(m, p, tx, tz), g = m.gw / 2 + 0.6, bx = m.L / 2 + NET + 0.5, sx = Math.sign(p.x);
    // Derrière une cage : on en fait le tour
    if (reg(m, p.x, p.z) > 1 && Math.min(p.z, w.z) < g && Math.max(p.z, w.z) > -g && (Math.abs(p.x) < bx + 0.3 || Math.abs(w.x) < bx + 0.3) && !(Math.abs(p.z) >= g && Math.abs(w.z) >= g && p.z * w.z > 0))
      return Math.abs(p.x) < bx + 0.35 ? { x: sx * (bx + 0.9), z: p.z } : Math.abs(w.z) < g ? w : { x: sx * (bx + 0.9), z: Math.sign(w.z) * (g + 0.2) };
    return w;
  }
  function path(m, p, tx, tz) {
    const hx = m.L / 2, hz = m.W / 2, c = reg(m, tx, tz), corner = Math.abs(p.x) > hx + TH / 2 && Math.abs(p.z) > hz + TH / 2;
    let a = reg(m, p.x, p.z); const alt = corner ? (p.x > 0 ? 3 : 2) : a;
    const turn = (from, to) => { // d'un côté du couloir à un autre
      const z = from < 2 ? from : to < 2 ? to : p.z > 0 ? 1 : 0, x = from > 1 ? from : to > 1 ? to : p.x + tx > 0 ? 3 : 2;
      return { x: (x === 3 ? 1 : -1) * (hx + 2.3), z: (z ? 1 : -1) * (hz + 2.3) };
    };
    if (a === c || (alt === c && a >= 0)) return { x: tx, z: tz };
    if (a >= 0 && c >= 0) return turn(corner && c < 2 ? alt : a, c);
    let h = null, bd = 1e9, side = 0; const on = a >= 0 ? a : c;
    for (const k in m.dmg) {
      const id = +k; if (id >= 400 || !broke(m, id)) continue;
      const q = panelAt(m, id), e = Math.floor(id / 100), d = hyp(q.x - p.x, q.z - p.z) + hyp(q.x - tx, q.z - tz) + (e === on || (a >= 0 && e === alt) ? 0 : 14);
      if (d < bd) { bd = d; h = q; side = e; }
    }
    if (!h) return { x: clamp(tx, -hx + 0.5, hx - 0.5), z: clamp(tz, -hz + 0.5, hz - 0.5) };
    if (a >= 0 && side !== a && side !== alt) return turn(corner && side < 2 ? alt : a, side);
    const nx = side > 1 ? Math.sign(h.x) : 0, nz = side < 2 ? Math.sign(h.z) : 0, w = a >= 0 ? 1 : -1, lat = nx ? Math.abs(p.z - h.z) : Math.abs(p.x - h.x), q = lat > 0.7 ? w : -w;
    return { x: h.x + nx * q * 1.1, z: h.z + nz * q * 1.1 };
  }

  /* ---------- ballon ---------- */
  // Les supporters renvoient le ballon : le plus souvent sur le terrain, sinon il retombe derrière la clôture
  const FENCE = 1.3, BACK = 0.6;
  function fans(m, b, live) {
    const hx = m.L / 2, hz = m.W / 2, end = Math.abs(b.x) - hx > Math.abs(b.z) - hz, sx = Math.sign(b.x), sz = Math.sign(b.z), pick = (lo, hi) => live ? rnd(lo, hi) : (lo + hi) / 2;
    const deep = !live || Math.random() < BACK ? -pick(3, 9) : pick(1.2, OUT - 1); // mètres au-delà de la clôture
    const x = end ? sx * (hx + deep) : clamp(b.x + pick(-4, 4), -hx + 2, hx - 2), z = end ? clamp(b.z + pick(-4, 4), -hz + 2, hz - 2) : sz * (hz + deep);
    const y = Math.max(b.y, 1.6), T = 0.95 * Math.pow(15 / m.world.g, 0.5);
    b.y = y; b.vx = (x - b.x) / T; b.vz = (z - b.z) / T; b.vy = (R - y + 0.5 * m.world.g * T * T) / T;
    b.wild = b.dip = 0; b.curve = b.shot = b.target = null; b.hop = deep < 0 ? 1 : 0; b.toss = 1;
    if (live) m.ev.push({ k: 'fans' });
  }
  function stepBall(m, b, dt, live) {
    const ox = b.x, oz = b.z;
    if (b.curve) { b.vx += b.curve.ax * dt; b.vz += b.curve.az * dt; if ((b.curve.t -= dt) <= 0) b.curve = null; }
    if (b.y > R + 0.001 || b.vy > 0) b.vy -= m.world.g * (b.dip || 1) * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.y <= R) {
      b.y = R; if (b.dip) { b.dip = 0; b.vx *= 0.45; b.vz *= 0.45; } // passe lobée : l'effet freine le ballon au rebond
      if (b.vy < -1.4) { if (live) m.ev.push({ k: 'bounce', v: -b.vy }); b.vy *= -m.world.bounce; b.vx *= 0.88; b.vz *= 0.88; }
      else b.vy = 0;
      if (live && b.curve) b.curve = null;
    }
    if (b.y <= R + 0.01) {
      const s = hyp(b.vx, b.vz), k = s > 0 ? Math.max(0, s - (2.4 + 0.3 * s) * m.world.roll * dt) / s : 0;
      b.vx *= k; b.vz *= k;
    }
    const hx = m.L / 2, hz = m.W / 2, sx = Math.sign(b.x);
    if (b.net) {
      if (Math.abs(b.x) > hx + NET - R) { b.x = sx * (hx + NET - R); b.vx *= -0.12; b.vz *= 0.4; }
      if (Math.abs(b.z) > m.gw / 2 - R) { b.z = Math.sign(b.z) * (m.gw / 2 - R); b.vz *= -0.15; }
      if (b.y > m.gh - R) { b.y = m.gh - R; b.vy = Math.min(0, b.vy); }
      if (Math.abs(b.x) < hx + R) { b.x = sx * (hx + R); b.vx = Math.abs(b.vx) * sx * 0.2; }
      return;
    }
    const g2 = m.gw / 2, sz = Math.sign(b.z), back = () => { if (b.bank) { b.bank = 1; b.bt = 0; } b.shot = null; };
    // Venu du couloir, un ballon levé passe par-dessus la clôture ; dans l'autre sens, elle le garde sur le terrain
    if (reg(m, ox, oz) < 0 && Math.abs(b.x) < hx - R && Math.abs(b.z) < hz - R) b.hop = 0;
    // Surdosé : au-dessus de la clôture ou de la barre, plus rien ne le retient. Dans la tribune, les supporters le renvoient
    if (b.wild) {
      const dx = Math.abs(b.x) - hx - OUT, dz = Math.abs(b.z) - hz - OUT, e = Math.max(dx, dz);
      if (b.vy <= 0 && (b.y <= R || e < 0 && b.y < 0.9)) b.wild = 0;
      else if (e > 0 && (b.y < 1.6 + e * 0.8 || e > (b.z > 0 && dz > dx ? 2 : 6))) { fans(m, b, live); return; }
      else if (b.y > (Math.abs(b.z) < m.gw / 2 + 0.17 && Math.abs(b.x) > hx - R ? m.gh + 0.17 : FENCE)) { if (live && e > -OUT) back(); return; }
    }
    const entering = b.hop || (b.y > 0.95 && reg(m, ox, oz) >= 0 && (Math.abs(oz) > hz ? b.vz * oz < 0 : b.vx * ox < 0));
    // Un panneau arrête le ballon, ou cède : un tir violent le casse, une frappe forte le fissure
    const holds = (id, v) => {
      if (broke(m, id) || b.gap === id || entering) return false;
      const sup = b.shot && b.shot.sup, n = sup || v >= 27 ? 2 : v >= 15 ? 1 : 0;
      if (live && n) { hurt(m, id, n); if (sup) for (const k of [id - 1, id + 1]) if (panel(m, Math.floor(k / 100), k >= 200 ? panelAt(m, k).z : panelAt(m, k).x) === k) hurt(m, k, 2); }
      if ((live ? m.dmg[id] || 0 : (m.dmg[id] || 0) + n) < 2) return true;
      b.gap = id; b.vx *= 0.5; b.vz *= 0.5; b.curve = null; if (live) back(); return false;
    };
    const hit = (v, k = 'wall') => {
      b.curve = null; if (!live) return;
      back(); if (v > 1) m.ev.push({ k, v });
      if (b.target && reg(m, b.x, b.z) >= 0 && reg(m, b.target.x, b.target.z) < 0) b.target = null; // la passe reste dans le couloir, elle n'arrivera pas
    };
    if (b.toss && Math.abs(b.z) < hz + OUT - R && Math.abs(b.x) < hx + OUT - R) b.toss = 0; // renvoyé par la tribune : il franchit le bord librement
    if (!b.toss && Math.abs(b.z) > hz + OUT - R) { const v = Math.abs(b.vz); b.z = sz * (hz + OUT - R); b.vz *= -0.6; hit(v); }
    if (!b.toss && Math.abs(b.x) > hx + OUT - R) { const v = Math.abs(b.vx); b.x = sx * (hx + OUT - R); b.vx *= -0.6; hit(v); }
    if (Math.abs(b.x) <= hx + TH && Math.abs(b.z) > hz - R && Math.abs(b.z) < hz + TH + R && holds(panel(m, sz > 0 ? 1 : 0, b.x), Math.abs(b.vz))) {
      const w = Math.abs(oz) < hz + TH / 2 ? 1 : -1, v = Math.abs(b.vz); b.z = sz * (w > 0 ? hz - R : hz + TH + R); b.vz = -sz * w * v * 0.7; b.vx *= 0.92; hit(v);
    }
    if (Math.abs(b.z) >= g2 + 0.17) {
      if (Math.abs(b.z) <= hz + TH && Math.abs(b.x) > hx - R && Math.abs(b.x) < hx + TH + R && holds(panel(m, sx > 0 ? 3 : 2, b.z), Math.abs(b.vx))) {
        const w = Math.abs(ox) < hx + TH / 2 ? 1 : -1, v = Math.abs(b.vx); b.x = sx * (w > 0 ? hx - R : hx + TH + R); b.vx = -sx * w * v * 0.6; hit(v);
      }
    } else if (b.hop) { /* passe au-dessus de la cage */
    } else if (Math.abs(ox) > hx + R + 0.05) { // derrière la cage : le filet renvoie
      if (b.y < m.gh + 0.1 && Math.abs(b.x) < hx + NET + 0.1 + R) {
        const v = hyp(b.vx, b.vz); if (Math.abs(oz) >= g2 + 0.17) { b.z = Math.sign(oz) * (g2 + 0.17); b.vz *= -0.3; } else { b.x = sx * (hx + NET + 0.1 + R); b.vx = sx * Math.abs(b.vx) * 0.3; }
        hit(v);
      }
    } else if (Math.abs(b.x) > hx - R) {
      const az = Math.abs(b.z);
      const hole = az < g2 - 0.12 && b.y < m.gh - 0.1;
      // Petites cages : un tir parti de son propre camp ne compte pas, la cage le renvoie
      const far = m.mini && b.last && sx === dirOf(b.last.team) && b.from * sx < 0, inside = hole && !far;
      if (hole && far && live) m.ev.push({ k: 'far', team: b.last.team });
      if (inside) { if (Math.abs(b.x) > hx + R) { b.net = true; b.curve = null; } }
      else {
        if (live) smash(m, sx * hx, b.y, b.z);
        const post = !(hole && far) && az < g2 + 0.17 && b.y < m.gh + 0.17;
        b.x = sx * (hx - R); b.vx *= post ? -0.62 : -0.6; b.curve = null;
        if (post) b.vz += rnd(-3, 3) * (live ? 1 : 0);
        if (live) { back(); m.ev.push({ k: post ? 'post' : 'wall', v: Math.abs(b.vx) }); }
      }
    }
  }

  // Une super frappe arrache un morceau de la cage, jusqu'à la fin du match
  function smash(m, x, y, z) {
    if (!m.ball.shot || !m.ball.shot.sup || m.broken.length >= 12) return;
    m.broken.push({ x, y, z }); m.ev.push({ k: 'break' });
  }
  // Jauge de super frappe, commune à l'équipe
  function gain(m, t, v) {
    if (m.sup[t] >= 1) return;
    m.sup[t] = Math.min(1, m.sup[t] + v); if (m.sup[t] >= 1) m.ev.push({ k: 'ready', team: t });
  }

  // Belle action : gestes enchaînés sans perdre le ballon. Chacun rapporte plus que le précédent à la jauge. Renvoie la longueur de la série
  function style(m, p, name, v) {
    const t = p.team; if (!ctlsOf(m, t).length) { gain(m, t, v); return 0; }
    const l = m.chain[t]; if (l[l.length - 1] !== name) l.push(name); if (l.length > 8) l.shift();
    gain(m, t, v * (1 + 0.25 * (l.length - 1))); return l.length;
  }

  function predict(m) {
    const b = m.ball, c = { ...b, curve: b.curve && { ...b.curve } };
    m.path = [];
    for (let i = 1; i <= 64; i++) { stepBall(m, c, 0.05, false); m.path.push({ x: c.x, y: c.y, z: c.z, t: i * 0.05, net: c.net }); }
  }
  // Trajet jusqu'à un point, détour par une brèche compris
  const trip = (m, p, x, z) => hyp(x - p.x, z - p.z) + (reg(m, p.x, p.z) < 0 !== reg(m, x, z) < 0 ? 12 : 0);
  // Premier point où ce joueur peut rejoindre le ballon. Sur une profondeur, il court devant lui au lieu de revenir vers le ballon
  function intercept(m, p) {
    const v = SPRINT * 0.92;
    const s = dirOf(p.team), run = m.ball.target === p && m.ball.deep;
    for (const q of m.path) if (q.y < 1.5 && (!run || q.x * s > m.ball.deep.x) && !q.net && hyp(q.x - p.x, q.z - p.z) < v * q.t + 0.5) return q;
    return m.path[m.path.length - 1];
  }

  /* ---------- gestes avec le ballon ---------- */
  function act(p, k, dur, extra) { p.act = { k, t: 0, dur, ...extra }; }

  // Le joueur éclate en cubes, puis se reconstruit
  const gone = p => !!p.jail || (!!p.act && p.act.k === 'boom');
  function boom(m, p, dir, push) {
    act(p, 'boom', 1.6, { vx: Math.cos(dir) * push, vz: Math.sin(dir) * push, d: dir || 0.01 }); p.noBall = 1.6; p.y = 0;
    soil(m, p.x + Math.cos(dir) * push * 0.4, p.z + Math.sin(dir) * push * 0.4, 1.3);
    m.ev.push({ k: 'boom', id: p.id });
  }

  /* ---------- balayeurs ---------- */
  // Deux balayeurs attendent derrière la clôture du fond. Ils viennent nettoyer les vieilles traces quand le jeu est loin, et détalent dès qu'il approche
  function soil(m, x, z, r = 0) {
    for (const [a, c] of r ? [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]] : [[0, 0]]) {
      const q = { x: x + a, z: z + c, t: m.clock };
      if (Math.abs(q.x) < m.L / 2 - 1 && Math.abs(q.z) < m.W / 2 - 0.5) m.dirt.push(q);
    }
    if (m.dirt.length > 400) m.dirt.splice(0, m.dirt.length - 400);
  }
  const AGE = 15, STINT = 20; // les traces restent au moins 15 s ; un passage dure au plus 20 s
  // Distance du jeu à ce point, en comptant où le ballon sera dans moins d'une seconde
  function danger(m, x, z) {
    const b = m.ball, v = b.owner || b, k = clamp(((x - b.x) * v.vx + (z - b.z) * v.vz) / (v.vx * v.vx + v.vz * v.vz + 0.01), 0, 0.9);
    return hyp(b.x + v.vx * k - x, b.z + v.vz * k - z);
  }
  // Petits papiers lancés par les supporters de l'équipe t, devant leur tribune, du côté où elle attaque : les balayeurs iront les ramasser
  function litter(m, t, n) {
    if (!m.fair) return;
    for (let i = 0; i < n; i++) {
      const x = dirOf(t) * rnd(4, m.L / 2 - 5), z = -m.W / 2 + rnd(1.5, 6.5);
      soil(m, x, z, 1.7); m.ev.push({ k: 'paper', team: t, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 });
    }
  }
  function crew(m, dt) {
    const b = m.ball, hx = m.L / 2, hz = m.W / 2, live = m.phase === 'play';
    for (const w of m.crew) {
      let tx = w.x, tz = w.z, v = 0;
      if (w.act) {
        w.act.t += dt; const k = w.act.t / w.act.dur, s = w.act.k === 'boom' ? Math.max(0, 1 - k * 4) : Math.max(0, 1 - k * 2);
        w.vx = (w.act.vx || 0) * s; w.vz = (w.act.vz || 0) * s; if (k >= 1) { w.act = null; w.st = 'flee'; w.calm = 0; }
      } else {
        const out = w.z < -hz - 0.6, near = danger(m, w.x, w.z), scared = live && !out && near < (w.st === 'flee' ? 8 : 5);
        if (scared && w.st !== 'flee') { if ((w.slow += dt) > 0.3) { w.st = 'flee'; w.calm = 0; m.ev.push({ k: 'panic' }); if (Math.random() < 0.2) act(w, 'fall', 0.7, { vx: w.vx, vz: w.vz }); } } else if (!scared) w.slow = 0;
        if (w.st === 'wait') {
          w.wait -= dt; tx = (w.i ? 1 : -1) * (m.law ? 10 : 6); tz = -hz - 2.2; v = 2.5;
          if (w.wait < 0) { const q = spot(m, w, 60); if (q) { w.st = 'work'; w.busy = w.idle = 0; } else w.wait = 2; }
        } else if (w.st === 'work') {
          const q = spot(m, w, w.busy ? 14 : 60); w.busy += dt;
          w.idle = q ? 0 : (w.idle || 0) + dt; if (!q) w.sweep = false;
          if (w.idle > 5 || w.busy > STINT || m.phase === 'over') w.st = 'home';
          else if (q) { // sinon il attend un moment, appuyé sur son balai
            const d = hyp(q.x - w.x, q.z - w.z); w.sweep = d < 1.3; tx = q.x; tz = q.z; v = w.sweep ? 1.5 : 3.8;
            if (w.sweep) for (const o of m.dirt) if (hyp(o.x - w.x, o.z - w.z) < 1.1) o.c = (o.c || 0) + dt;
            m.dirt = m.dirt.filter(o => !(o.c > 0.5));
          }
        } else if (w.st === 'home') { tx = clamp(w.x, -hx + 4, hx - 4); tz = -hz - 2.2; v = 4; if (out) { w.st = 'wait'; w.wait = rnd(5, 11); } }
        else { // panique : à l'écart du ballon, plutôt vers la clôture du fond
          const u = b.owner || b, s = hyp(u.vx, u.vz), dx = w.x - b.x, dz = w.z - b.z, d = hyp(dx, dz) || 1;
          let ax = dx / d, az = dz / d - 0.35;
          if (s > 5) { const c = Math.sign(-u.vz * dx + u.vx * dz) || 1; ax += -u.vz / s * c * 1.2; az += u.vx / s * c * 1.2; }
          if (Math.abs(w.x) > hx - 5) ax -= Math.sign(w.x) * 1.5; if (w.z > hz - 2) az -= 1.5;
          const l = hyp(ax, az) || 1; tx = w.x + ax / l * 4; tz = w.z + az / l * 4; v = 6.8;
          w.calm = scared ? 0 : w.calm + dt;
          if (out) { w.st = 'wait'; w.wait = rnd(4, 9); } else if (w.calm > 1.2) { w.st = w.busy < STINT - 4 ? 'work' : 'home'; }
        }
        const dx = tx - w.x, dz = tz - w.z, d = hyp(dx, dz), k = d > 0.15 ? Math.min(v, d * 4) / d : 0, a = Math.min(1, dt * (w.st === 'flee' ? 12 : 7));
        w.vx += (dx * k - w.vx) * a; w.vz += (dz * k - w.vz) * a;
        const s = hyp(w.vx, w.vz), want = s > 0.4 ? Math.atan2(w.vz, w.vx) : w.st === 'wait' ? Math.PI / 2 : w.h; w.h = wrap(w.h + clamp(wrap(want - w.h), -9 * dt, 9 * dt));
        if (live && !out) {
          // Trop lent : un tir violent ou un tacle glissé le fait éclater, et il resalit tout. Bousculé en pleine course, il tombe
          const hard = !b.owner && b.y < 1.8 && hyp(b.vx, b.vz) > 17 && hyp(b.x - w.x, b.z - w.z) < 0.7, t = m.players.find(p => !gone(p) && hyp(p.x - w.x, p.z - w.z) < 0.75 && (p.act && p.act.k === 'slide' || hyp(p.vx, p.vz) > 7));
          if (hard || (t && t.act && t.act.k === 'slide')) { const o = hard ? b : t; boom(m, w, Math.atan2(o.vz, o.vx), 5); }
          else if (t) { act(w, 'fall', 0.9, { vx: t.vx * 0.6, vz: t.vz * 0.6 }); m.ev.push({ k: 'panic' }); }
        }
      }
      w.x = clamp(w.x + w.vx * dt, -hx + 1, hx - 1); w.z = clamp(w.z + w.vz * dt, -hz - OUT + 0.6, hz - 0.8); w.ph += hyp(w.vx, w.vz) * dt * 2.1;
      const f = Math.abs(w.z + hz + TH / 2); w.y = w.act && w.act.k === 'boom' ? 0 : f < 1.1 ? 1.25 * (1 - (f / 1.1) ** 2) : 0; // il saute la clôture
    }
  }
  // La trace la plus proche qui mérite un coup de balai : assez ancienne, et loin du jeu
  function spot(m, w, max) {
    let best = null, bd = max; const o = m.crew[1 - w.i];
    for (const q of m.dirt) {
      if (m.clock - q.t < AGE) continue;
      const d = hyp(q.x - w.x, q.z - w.z); if (d >= bd) continue;
      if (danger(m, q.x, q.z) < (m.L / 2 - Math.abs(q.x) < 9 ? 18 : w.busy ? 7 : 12) || (o.st === 'work' && hyp(q.x - o.x, q.z - o.z) < 3)) continue;
      bd = d; best = q;
    }
    return best;
  }

  /* ---------- arbitre ---------- */
  // Il suit le jeu à distance, côté tribune du fond pour ne jamais passer devant la caméra. Il s'écarte des joueurs, moins bien du ballon : celui-ci rebondit sur lui
  function referee(m, dt) {
    const r = m.ref, b = m.ball, hx = m.L / 2, hz = m.W / 2, live = m.phase === 'play'; if (!r) return; if (r.show && ((r.show.t += dt) > 1.8 || r.act)) r.show = null;
    if (r.act) { // éclaté : il glisse un peu, puis se reconstruit
      r.act.t += dt; const s = Math.max(0, 1 - r.act.t / r.act.dur * 4); r.vx = r.act.vx * s; r.vz = r.act.vz * s; if (r.act.t >= r.act.dur) { r.act = null; r.go = false; }
      r.x = clamp(r.x + r.vx * dt, -hx + 0.8, hx - 0.8); r.z = clamp(r.z + r.vz * dt, -hz + 0.8, hz - 0.8); return;
    }
    let tx = r.x, tz = r.z, v = 0;
    if (live) {
      const u = b.owner || b.last, D = 6; let s = u ? -dirOf(u.team) : -1; // devant le jeu, là où partent les passes
      tz = clamp(b.z - 3, -hz + 1.5, hz - 1.5); const back = Math.sqrt(Math.max(4, D * D - (b.z - tz) ** 2));
      if (Math.abs(b.x - s * back) > hx - 7) s = -s; // jamais planté devant une cage : il passe derrière le jeu
      tx = b.x - s * back; v = 7.4;
    } else if (m.phase === 'goal' && m.pt > 2.2) { tx = 2.2; tz = -4.6; v = 3.4; }
    const dx = tx - r.x, dz = tz - r.z, d = hyp(dx, dz); r.go = d > (r.go ? 0.7 : 2.2);
    const k = r.go ? Math.min(v, d * 1.6) / (d || 1) : 0; let wx = dx * k, wz = dz * k;
    if (live) {
      // Hors de la trajectoire du ballon, et de celle des joueurs
      const dodge = (o, reach, f) => {
        const s2 = o.vx * o.vx + o.vz * o.vz, t = clamp(((r.x - o.x) * o.vx + (r.z - o.z) * o.vz) / (s2 + 0.01), 0, 0.6);
        let ex = r.x - o.x - o.vx * t, ez = r.z - o.z - o.vz * t, e = hyp(ex, ez); if (e >= reach) return;
        if (e < 0.05) { ex = -o.vz; ez = o.vx; e = hyp(ex, ez) || 1; }
        const q = f * (1 - Math.min(e, reach) / reach); wx += ex / e * q; wz += ez / e * q;
      };
      if (b.y < 2.5) dodge(b.owner || b, b.owner ? 2.6 : DUCK, 14); for (const p of m.players) if (!p.out && !gone(p)) dodge(p, 1.7, 13);
      const l = hyp(wx, wz); if (l > 8.4) { wx *= 8.4 / l; wz *= 8.4 / l; }
    }
    const a = Math.min(1, dt * 7); r.vx += (wx - r.vx) * a; r.vz += (wz - r.vz) * a;
    r.x = clamp(r.x + r.vx * dt, -hx + 0.8, hx - 0.8); r.z = clamp(r.z + r.vz * dt, -hz + 0.8, hz - 0.8);
    // Il regarde devant lui en courant, sinon le ballon ; après un but, le rond central
    const s = hyp(r.vx, r.vz), want = s > 2.5 ? Math.atan2(r.vz, r.vx) : m.phase === 'goal' ? Math.atan2(-r.z, -r.x) : m.phase === 'over' ? Math.PI / 2 : Math.atan2(b.z - r.z, b.x - r.x);
    r.h = wrap(r.h + clamp(wrap(want - r.h), -9 * dt, 9 * dt)); r.ph += s * dt * 2.1;
  }
  const DUCK = 0.6; // à quelle distance de lui il voit venir un ballon libre : plus petit, il est touché plus souvent
  // Le ballon, parti de ox, oz, rebondit sur lui ; un tir violent, une super frappe ou un tacle glissé le fait éclater
  function bump(m, ox, oz) {
    const r = m.ref, b = m.ball; if (!r || r.act) return;
    const t = m.players.find(p => p.act && p.act.k === 'slide' && !p.out && hyp(p.x - r.x, p.z - r.z) < 0.75 && hyp(p.vx, p.vz) > 3);
    if (t) { boom(m, r, Math.atan2(t.vz, t.vx), 5); return; }
    if (b.owner || b.y > 1.9 || b.net || segDist(r.x, r.z, ox, oz, b.x, b.z) > 0.5) return;
    let nx = ox - r.x, nz = oz - r.z; const l = hyp(nx, nz) || 1, v = hyp(b.vx, b.vz); nx /= l; nz /= l;
    const k = b.vx * nx + b.vz * nz; if (k >= 0) return; // il s'éloigne déjà
    const hard = v > 17; if (hard) boom(m, r, Math.atan2(b.vz, b.vx), 5);
    if (b.shot && b.shot.sup) return; // rien n'arrête une super frappe
    const e = hard ? 1.35 : 1.6; b.vx -= e * k * nx; b.vz -= e * k * nz; if (hard) b.vy = Math.max(b.vy, 2);
    b.x = r.x + nx * 0.52; b.z = r.z + nz * 0.52; b.shot = b.curve = b.target = b.deep = null; b.dip = 0;
    m.ev.push({ k: 'ref', v: -k });
  }

  /* ---------- fautes, cartons et prison (arbitre sévère) ---------- */
  // Faute : un tacle glissé sur un joueur sans ballon, ou par derrière quand il prend l'homme avant le ballon. Le jeu ne s'arrête jamais.
  // L'arbitre ne siffle que ce qu'il voit : devant lui, à moins de SIGHT mètres, et s'il n'a pas éclaté. Premier carton jaune ; au deuxième, prison pendant JAIL secondes de jeu
  const JAIL = 30, SIGHT = 30, CONE = 1.45, LINE = 1.5, CELL = 4.7; // LINE : place de l'assistant derrière la clôture du fond ; CELL : distance de chaque prison au tunnel
  const cell = (m, p) => ({ x: -dirOf(p.team) * CELL + [0, -0.75, 0.75, -0.4][p.jail.n % 4], z: -m.W / 2 - OUT - (p.jail.n > 2 ? 1.5 : 0.75) });
  function foul(m, p, q) {
    if (!m.law || p.gk || p.jail) return; const r = m.ref;
    if (r.act || hyp(p.x - r.x, p.z - r.z) > SIGHT || Math.abs(wrap(Math.atan2(p.z - r.z, p.x - r.x) - r.h)) > CONE) { m.ev.push({ k: 'sly', id: p.id }); return; }
    p.card++; const red = p.card > 1, jail = red && field(m, p.team).length > 1; // une équipe garde toujours au moins un joueur de champ
    r.show = { t: 0, red }; gain(m, q.team, red && !jail ? 1 : 0.25); if (red && !jail) p.card = 1;
    m.ev.push({ k: 'card', id: p.id, c: red ? 1 : 0, j: jail ? 1 : 0 }); if (jail) arrest(m, p);
  }
  function arrest(m, p) {
    const b = m.ball, used = m.players.filter(q => q.team === p.team && q.jail).map(q => q.jail.n); let n = 0; while (used.includes(n)) n++;
    if (b.owner === p) { b.owner = null; b.last = p; b.hold = 0; } if (b.target === p) b.target = null;
    p.jail = { st: 'wait', left: JAIL, n }; act(p, 'nab', 1e9); Object.assign(p, { vx: 0, vz: 0, wx: 0, wz: 0, y: 0, run: 0, post: null });
  }
  const hop = (m, o) => { const f = Math.abs(o.z + m.W / 2 + TH / 2); o.y = f < 1.1 ? 1.25 * (1 - (f / 1.1) ** 2) : 0; }; // il saute la clôture du fond
  // L'assistant suit le jeu sur sa ligne. Sur un carton rouge, il court chercher le joueur et le pousse jusqu'à sa prison, à côté du tunnel
  function police(m, dt) {
    const c = m.cop; if (!c) return; const hz = m.W / 2, hx = m.L / 2, down = Math.PI / 2, door = -hz - OUT + 0.7;
    const p = m.players.find(q => q.jail && q.jail.st === 'walk') || m.players.find(q => q.jail && q.jail.st === 'wait');
    if (!p) { const x = clamp(m.ball.x, -hx + 2, hx - 2), z = -hz - LINE; c.go = hyp(x - c.x, z - c.z) > (c.go ? 0.5 : 2); walk(c, c.go ? x : c.x, c.go ? z : c.z, 7, dt, down); }
    else if (p.jail.st === 'wait') {
      p.h = wrap(p.h + clamp(wrap(Math.atan2(c.z - p.z, c.x - p.x) - p.h), -6 * dt, 6 * dt));
      if (walk(c, p.x, p.z, 11, dt, c.h) < 1) { p.jail.st = 'walk'; act(p, 'cuff', 1e9); }
    } else {
      const q = cell(m, p); if (p.z < door + 0.35) p.jail.in = true;
      const d = p.jail.in ? walk(p, q.x, q.z, 5, dt, down) : walk(p, q.x, door, 7.5, dt, p.h);
      if (p.jail.in) walk(c, q.x, door + 0.5, 6, dt, -down); else walk(c, p.x - Math.cos(p.h) * 0.75, p.z - Math.sin(p.h) * 0.75, 10, dt, p.h);
      if (p.jail.in && d < 0.15) { p.jail.st = 'cell'; p.jail.left = JAIL; act(p, 'cell', 1e9); m.ev.push({ k: 'jail', id: p.id }); }
    }
    hop(m, c);
    for (const q of m.players) {
      const j = q.jail; if (!j) continue;
      if (j.st === 'cell') { q.vx = q.vz = 0; q.h = down; if (m.phase === 'play' && (j.left -= dt) <= 0) { j.left = 0; j.st = 'back'; q.card = 0; act(q, 'free', 1e9); m.ev.push({ k: 'free', id: q.id }); } } // sorti, il repart sans carton
      else if (j.st === 'back') { walk(q, q.x, -hz + 2, 8.5, dt, down); if (q.z > -hz + 1) { q.jail = q.act = null; q.y = 0; q.wx = q.wz = 0; q.noBall = 0; continue; } }
      hop(m, q);
    }
  }
  // Son geste : bras levé et sifflet au coup d'envoi, bras vers le centre après un but, deux bras en l'air à la fin
  const signal = m => m.ref.show && m.phase !== 'over' ? (m.ref.show.red ? 'red' : 'yellow') : m.phase === 'kickoff' || (m.phase === 'play' && m.pt < 0.45 && m.clock > 0.5) ? 'blow' : m.phase === 'goal' && m.pt < 2.2 ? 'point' : m.phase === 'over' && m.pt < 4 ? 'end' : null;

  function release(m, p) {
    const b = m.ball;
    b.owner = null; b.last = p; b.from = b.x; b.fate = Math.random(); b.slam = 0; b.pk = null; b.shot = null; b.curve = null; b.target = null; b.deep = null; b.dip = 0; b.bank = 0; b.gap = -1; b.hop = b.wild = b.toss = 0; b.hold = 0;
    p.noBall = 0.32;
  }
  function launch(m, p, tx, ty, tz, speed) {
    const b = m.ball, d = Math.max(0.5, hyp(tx - b.x, tz - b.z)), T = d / speed;
    b.vx = (tx - b.x) / T; b.vz = (tz - b.z) / T;
    b.vy = (ty - b.y + 0.5 * m.world.g * (b.dip || 1) * T * T) / T;
    return T;
  }

  function shoot(m, p, pow, aim, mod, first, ov = 0) {
    const b = m.ball, s = dirOf(p.team), gx = s * m.L / 2, lv = m.lv[p.team];
    const human = !!ctlOf(m, p), by = b.y, g = p.act && p.act.acro ? p.act.k : null, nod = by > 1.35 && (!g || g === 'head'), pure = human && !!p.pure; p.pure = false;
    release(m, p);
    const n = g && g !== 'head' ? style(m, p, { bike: 'Retourné', diver: 'Tête plongeante', volley: 'Volée' }[g], 0.1) : 0;
    if (g && g !== 'head') m.ev.push({ k: 'acro', g, id: p.id, team: p.team, n, pure: pure ? 1 : 0 }); else if (pure) m.ev.push({ k: 'pure', id: p.id }); if (pure) gain(m, p.team, 0.06);
    if (g) { /* le geste est déjà lancé */ } else if (by > 1.35) act(p, 'head', 0.45); else act(p, 'kick', 0.42);
    const face = a => { p.h = g === 'bike' ? wrap(a + Math.PI) : a; }; // un retourné se frappe dos à la cible
    // Manche tiré vers son camp : on dégage dans cette direction
    if (aim && aim.x * s < -0.55) {
      const v = 13 + pow * 13; b.vx = aim.x * v; b.vz = aim.z * v; b.vy = 3 + pow * 5; face(Math.atan2(aim.z, aim.x));
      m.ev.push({ k: 'kick', p: pow }); return;
    }
    // Joueur humain : le ballon part où pointe le stick (sans stick, droit devant le joueur). Seule tolérance : TOL degrés rattrapés vers le poteau le plus proche
    if (human) {
      let ang = Math.atan2(aim ? aim.z : Math.sin(p.h), aim ? aim.x : Math.cos(p.h));
      if (Math.cos(ang) * s > 0.35) {
        const e = m.gw / 2 - 0.3, q = [-e, e].map(z => wrap(Math.atan2(z - b.z, gx - b.x) - ang)), lo = Math.min(...q), hi = Math.max(...q);
        ang += lo > 0 ? Math.min(lo, TOL) : hi < 0 ? Math.max(hi, -TOL) : 0;
      }
      const cs = Math.cos(ang) * s;
      const press = near(field(m, 1 - p.team), p.x, p.z).d < 1.4 ? 1.35 : 1, sup = m.sup[p.team] >= 1 && !mod && pow >= 0.92;
      const D = cs > 0.35 ? (gx - b.x) * s / cs : 18, low = m.gh / GH, wob = sup ? 0.008 : (mod === 'fin' ? 0.01 : 0.018) * press * (first ? 1.4 : 1) * (p.spr ? 1.2 : 1) * (pure ? 0.35 : 1);
      let speed = 21 + pow * 13, ty = 0.25 + clamp(pow / 0.85, 0, 1) * 1.55 * (m.mini ? 0.4 : 1), a = ang + gauss() * wob;
      if (nod) speed = 13 + pow * 7; else if (g && g !== 'volley') speed = 18 + pow * 9;
      if (mod === 'fin') { speed = 19 + pow * 7; ty = (0.6 + pow * 1.1) * low; }
      if (mod === 'chip') { speed = Math.max(7.5, D / 1.05); ty = (1.1 + pow * 0.6) * low; }
      if (pure && mod !== 'chip') speed *= 1.1; // bon moment ou bon dosage : plus vif et plus précis, la visée reste au joueur
      if (sup) { speed = 38; ty = rnd(0.7, 1.7) * low; m.sup[p.team] = 0; }
      ty = Math.max(0.2, ty + gauss() * D * (pure ? 0.005 : 0.012));
      if (ov > 0 && !sup) ty += ov * 2 * m.gh * clamp(D / 12, 0.8, 1.5); // surdosé : le ballon s'envole au-dessus de la barre
      const tx = b.x + Math.cos(a) * D, tz = b.z + Math.sin(a) * D, T = launch(m, p, tx, ty, tz, speed);
      if (mod === 'fin') { const c = clamp(4.2 / (T * T), 3, 16) * (Math.sign(tz) || 1); b.vz -= 0.5 * c * T; b.curve = { ax: 0, az: c, t: T }; }
      if (ov > 0 && !sup) b.wild = 1;
      face(a); b.shot = { t: 0, by: p, roll: Math.random(), miss: false, sup, mod, g };
      m.stats[p.team].shots++;
      m.ev.push({ k: 'shot', p: pow, d: D, o: b.wild ? 1 : 0 }); if (sup) m.ev.push({ k: 'super', team: p.team });
      return;
    }
    const d = hyp(gx - b.x, b.z), g2 = m.gw / 2 - 0.35, gk = keeper(m, 1 - p.team), low = m.gh / GH;
    let tz;
    if (!gk) tz = 0;
    else tz = (p.eye || (gk.z - b.z * 0.1 > 0 ? -1 : 1)) * g2 * rnd(0.55, 1); p.eye = 0; // eye : le côté que le tireur a vu libre
    const press = near(field(m, 1 - p.team), p.x, p.z).d < 1.4 ? 1.35 : 1;
    let err = (0.16 + d * 0.021) * lv.err * (gk || lv.mate ? 1 : 1.8) * press * (first ? 1.3 : 1) * (p.spr ? 1.15 : 1);
    let speed = 21 + pow * 13, ty = 0.25 + clamp(pow / 0.85, 0, 1) * 1.55 * (gk ? 1 : 0.4);
    if (pow > 0.88) ty += (pow - 0.88) * 9 * (d / 14);
    if (nod) { speed = 13 + pow * 7; err *= 1.15; } else if (g && g !== 'volley') speed = 18 + pow * 9;
    if (mod === 'fin') { speed = 19 + pow * 7; err *= 0.55; tz = Math.sign(tz || 1) * g2 * 0.97; ty = (0.6 + pow * 1.1) * low; }
    tz += gauss() * err; ty = Math.max(0.2, ty + gauss() * err * 0.6);
    if (mod === 'chip') { speed = Math.max(7.5, d / 1.05); ty = (1.1 + pow * 0.6) * low; }
    const sup = m.sup[p.team] >= 1 && !mod && Math.random() < lv.sup;
    if (sup) { speed = 38; tz = clamp(tz - gauss() * err, -g2, g2) + gauss() * Math.max(0, d - 20) * 0.03; ty = rnd(0.7, 1.7) * low; m.sup[p.team] = 0; }
    const T = launch(m, p, gx, ty, tz, speed);
    if (mod === 'fin') {
      const side = Math.sign(tz) || 1, a = clamp(4.2 / (T * T), 3, 16) * side;
      b.vz -= 0.5 * a * T; b.curve = { ax: 0, az: a, t: T };
    }
    face(Math.atan2(tz - p.z, gx - p.x));
    b.shot = { t: 0, by: p, roll: Math.random(), miss: false, sup, mod, g };
    m.stats[p.team].shots++;
    m.ev.push({ k: 'shot', p: pow, d }); if (sup) m.ev.push({ k: 'super', team: p.team });
  }

  // Le stick vise-t-il la clôture ? Oui si elle est à portée dans cette direction et qu'aucun partenaire n'est dans l'axe
  function atWall(m, p, aim) {
    if (reg(m, p.x, p.z) >= 0) return false;
    const hx = m.L / 2 - R, hz = m.W / 2 - R, s = dirOf(p.team), dx = aim.x ? (Math.sign(aim.x) * hx - p.x) / aim.x : 1e9, dz = aim.z ? (Math.sign(aim.z) * hz - p.z) / aim.z : 1e9, d = Math.min(dx, dz);
    if (d > 22 || (dx < dz && Math.abs(p.z + aim.z * dx) < m.gw / 2 + 0.5)) return false;
    const off = (x, z) => Math.abs(wrap(Math.atan2(z - p.z, x - p.x) - Math.atan2(aim.z, aim.x)));
    return !mates(m, p).some(q => !gone(q) && hyp(q.x - p.x, q.z - p.z) < d + 3 && Math.min(off(q.x, q.z), off(q.x + s * 5, q.z)) < 0.3);
  }

  function choose(m, p, aim, want, fwd, air) {
    let best = null, bs = 1e9; const cone = ctlOf(m, p) ? 2 : 1.25; // un humain trouve toujours quelqu'un, au plus près de son stick
    for (const q of mates(m, p)) {
      if (gone(q)) continue;
      const dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz);
      const a = Math.abs(wrap(Math.atan2(dz, dx) - Math.atan2(aim.z, aim.x)));
      if (a > cone) continue;
      let sc = a * 6 + d * 0.1 + (q.gk ? 2.5 : 0);
      if (want > 0) sc += Math.abs(d - want) * 0.14;
      let lane = 3; if (!air) for (const o of m.players) if (o.team !== p.team && !gone(o)) lane = Math.min(lane, segDist(o.x, o.z, p.x, p.z, q.x, q.z));
      if (lane < 1) sc += (1 - lane) * 1.4; // à angle proche, le partenaire démarqué
      if (fwd) sc -= dx * dirOf(p.team) * 0.12;
      if (sc < bs) { bs = sc; best = q; }
    }
    return best;
  }
  const groundSpeed = d => Math.sqrt(60 + 2 * 6.5 * d);

  function passTo(m, p, q, kind, pow, hard, spot, ov = 0) {
    const b = m.ball, s = dirOf(p.team), lv = m.lv[p.team], e = (ctlOf(m, p) ? 0.3 : lv.err * 0.5);
    const held = b.hold > 0;
    let tx = q.x, tz = q.z;
    const d0 = hyp(tx - b.x, tz - b.z);
    release(m, p); b.pk = kind; if (kind === 'lob' || kind === 'over') b.dip = DIP;
    let T;
    if (kind === 'lob') {
      T = (0.62 + d0 * 0.023) * Math.pow(15 / m.world.g, 0.25); // un centre de 36 m arrive en 1,45 s et monte à plus de 7 m
      if (spot) { tx = spot.x; tz = spot.z; T = (0.62 + hyp(tx - b.x, tz - b.z) * 0.023) * Math.pow(15 / m.world.g, 0.25); }
      else if (q.post && m.clock - q.post.t < 0.1) { // il file vers son poteau : le centre l'y attend, ou au plus loin de ce qu'il peut courir
        const k = Math.min(1, 8 * T / (hyp(q.post.x - q.x, q.post.z - q.z) || 1)); tx += (q.post.x - q.x) * k; tz += (q.post.z - q.z) * k; T = (0.62 + hyp(tx - b.x, tz - b.z) * 0.023) * Math.pow(15 / m.world.g, 0.25);
      } else { tx += q.vx * T * 0.8; tz += q.vz * T * 0.8; }
      if (tx * s > m.L / 2 - 2) tx = s * (m.L / 2 - 2);
    } else if (kind === 'over') {
      // Profondeur lobée : le ballon retombe dans la course du partenaire, par-dessus la défense
      const lead = 3.5 + pow * 5, dx = Math.max(q.x * s, Math.min(q.x * s + lead, m.L / 2 - 4)) - q.x * s;
      tx += s * dx; tz += clamp(-tz * 0.12, -1.5, 1.5); q.run = 2; q.to = null;
      T = Math.max(0.55 + hyp(tx - b.x, tz - b.z) * 0.019, dx / 11) * Math.pow(15 / m.world.g, 0.25);
    } else {
      if (kind === 'thru') { const lead = 3.5 + pow * 4.7; tx += s * lead; if (tx * s > m.L / 2 - 4) tx = s * Math.max(m.L / 2 - 4, q.x * s); tz += clamp(-tz * 0.12, -1.5, 1.5); q.run = 1.6; q.to = null; }
      T = d0 / (groundSpeed(d0) * 0.8 * (hard ? hard / 1.05 : 1));
      if (kind !== 'thru') { tx += q.vx * T * 0.75; tz += q.vz * T * 0.75; }
    }
    if (kind === 'pass') { b.slam = ov; ov = 0; } // surdosée, la passe au sol reste sur le partenaire, mais elle lui rebondit dessus
    // Surdosé : la balle passe au-dessus du partenaire, ou file devant lui, et retombe bien plus loin
    if (ov > 0) { const l = hyp(tx - b.x, tz - b.z) || 1, k = 1 + (2.8 + ov * 10) / l; if (kind !== 'thru') { T *= 1 + (k - 1) * 0.45; } tx = b.x + (tx - b.x) * k; tz = b.z + (tz - b.z) * k; }
    const far = ov > 0 ? 9 : 0; if (far && kind !== 'thru') b.wild = 1;
    tx = clamp(tx + gauss() * e, -m.L / 2 + 1.2 - far, m.L / 2 - 1.2 + far);
    tz = clamp(tz + gauss() * e, -m.W / 2 + 0.8 - far, m.W / 2 - 0.8 + far);
    const d = hyp(tx - b.x, tz - b.z);
    if (kind === 'lob' || kind === 'over') launch(m, p, tx, kind === 'lob' ? 1.3 : 0.5, tz, Math.max(4, d / T));
    else {
      const v = groundSpeed(d) * (hard ? hard + b.slam * 0.4 : kind === 'thru' ? 1.04 + pow * 0.38 + ov * 0.3 : 1.05);
      b.vx = (tx - b.x) / (d || 1) * v; b.vz = (tz - b.z) / (d || 1) * v; b.vy = held ? 1 : 0.4;
    }
    p.h = Math.atan2(tz - p.z, tx - p.x);
    act(p, held ? 'throw' : b.y > 1.35 ? 'head' : 'kick', 0.32);
    if ((kind === 'lob' || kind === 'over') && reg(m, p.x, p.z) >= 0) b.hop = 1;
    b.target = q; b.tt = 0; if (kind === 'thru' || kind === 'over') b.deep = { x: Math.min(q.x * s + 3, tx * s) };
    if (ov > 0 && (kind === 'lob' || kind === 'over')) { b.target = null; const c = ctlOf(m, p); if (c && !c.fixed && !ctlOf(m, q)) c.pid = q.id; } // personne ne l'attend là-bas : au partenaire de courir après
    m.stats[p.team].pass++;
    m.ev.push({ k: 'kick', p: kind === 'lob' || kind === 'over' ? 0.45 : 0.25 });
    if (kind === 'pass' && b.target) combine(m, p, q);
  }

  // Après une passe au sol, l'équipe combine : le passeur propose le une-deux, ou un troisième joueur part dans l'espace. Il reste toujours quelqu'un derrière
  function combine(m, p, q) {
    if (!m.fair || p.gk || q.gk) return;
    const s = dirOf(p.team), duo = m.lv[p.team].duo, wide = m.W / 2 - 2.5, them = field(m, 1 - p.team).filter(o => !gone(o)), fixed = o => { const c = ctlOf(m, o); return c && c.fixed; };
    const free = o => o !== q && !o.gk && !gone(o) && !fixed(o), others = field(m, p.team).filter(o => o !== q);
    const dash = (o, x, zs, say) => { // vers le couloir le plus libre
      x = Math.min(x * s, m.L / 2 - Math.max(4.5, m.zone + 1)); if (x < o.x * s + 3) return false;
      let z = o.z, bs = -1; for (const c of zs) { const v = clamp(c, -wide, wide), d = Math.min(near(them, x * s, v).d, 6) + rnd(1.5); if (d > bs) { bs = d; z = v; } }
      o.to = { x: x * s, z }; o.run = clamp(hyp(o.to.x - o.x, z - o.z) / 8.5 + 0.4, 1, 2.2); o.duo = q.id;
      m.said = m.said || [0, 0]; if (m.clock > m.said[p.team]) { m.said[p.team] = m.clock + 5; m.ev.push({ k: 'duo', id: o.id, s: say }); } // le bras levé suffit, sauf de temps en temps
      return true;
    };
    const room = () => others.filter(o => !(o.run > 0)).length > (m.f > 5 ? 4 : m.f > 2 ? 1 : 0), lead = Math.max(p.x * s, q.x * s);
    if (free(p) && p.x * s > -m.L / 4 && room() && Math.random() < duo * 0.65) dash(p, lead + 7, [p.z, p.z - 5, p.z + 5], 'Une-deux !');
    const l = others.filter(o => o !== p && free(o) && !(o.run > 0) && !o.act && (o.x - q.x) * s > -9).sort((u, v) => (v.x - u.x) * s);
    if (l.length && room() && Math.random() < duo * 0.55) dash(l[0], Math.max(l[0].x * s, q.x * s) + 10, [l[0].z, l[0].z - Math.sign(l[0].z || 1) * 7, q.z > 0 ? -m.W * 0.25 : m.W * 0.25], 'Je pars !');
  }

  /* ---------- gestes acrobatiques ---------- */
  // Tir demandé sur un ballon en l'air : le geste dépend de la hauteur du ballon, de la course et de l'orientation du joueur.
  // Il part WIND secondes avant la frappe, pour que le pied ou la tête soit au rendez-vous. off = distance entre le corps et le ballon frappé
  const WIND = 0.2, ACRO = { bike: { off: 0.1, dur: 1 }, diver: { off: 0.95, dur: 1 }, volley: { off: 0.55, dur: 0.55 }, head: { off: 0.2, dur: 0.45 } };
  function gesture(m, p, q, u, human) {
    const rel = (q.x - p.x) * u.x + (q.z - p.z) * u.z, back = Math.cos(p.h) * u.x + Math.sin(p.h) * u.z, v = hyp(p.vx, p.vz);
    if (q.y < 0.45 || q.y > 2.6) return null;
    if (q.y > 1 && (back < -0.3 || rel < -0.7)) return 'bike';
    if ((rel > 1.1 || (v > 4 && rel > 0.5 && p.vx * u.x + p.vz * u.z > v * 0.5)) && q.y > 0.5 && q.y < 1.6 && hyp(dirOf(p.team) * m.L / 2 - p.x, p.z) < (human ? 16 : 11)) return 'diver';
    if (q.y > 1.4) return q.y < 2.45 ? 'head' : null;
    return 'volley';
  }
  const wants = c => (c.buf || c.charge || {}).k === 'shoot';
  function acro(m) {
    const b = m.ball; if (b.owner || b.shot || b.net || reg(m, b.x, b.z) >= 0) return;
    for (const p of m.players) {
      if (p.gk || p.act || p.out || p.still || p.noBall > 0 || hyp(b.x - p.x, b.z - p.z) > 14) continue;
      const c = ctlOf(m, p), gx = dirOf(p.team) * m.L / 2, gd = hyp(gx - p.x, p.z);
      if (c ? !wants(c) : !(b.last && b.last.team === p.team && gd < 11 && b.fate < 0.75)) continue;
      const mag = c ? hyp(c.inp.mx, c.inp.mz) : 0, u = c ? mag > 0.25 ? { x: c.inp.mx / mag, z: c.inp.mz / mag } : { x: Math.cos(p.h), z: Math.sin(p.h) } : { x: (gx - p.x) / gd, z: -p.z / gd };
      let best = null, bs = 1e9;
      for (let i = 1; i <= 21; i++) { // le meilleur moment du prochain tiers de seconde
        const t = i * DT, j = Math.min(m.path.length - 1, Math.floor(t / 0.05 - 1e-6)), A = j ? m.path[j - 1] : b, B = m.path[j], f = (t - j * 0.05) / 0.05;
        const q = { x: A.x + (B.x - A.x) * f, y: A.y + (B.y - A.y) * f, z: A.z + (B.z - A.z) * f }, k = gesture(m, p, q, u, !!c); if (!k) continue;
        const x = q.x - u.x * ACRO[k].off, z = q.z - u.z * ACRO[k].off; if (hyp(x - p.x, z - p.z) > 0.35 + 8 * t) continue;
        const sc = hyp(x - p.x - p.vx * t, z - p.z - p.vz * t); if (sc < bs) { bs = sc; best = { k, t, x, z, y: q.y }; }
      }
      if (!best) continue;
      p.hang = m.clock; // il laisse venir le ballon au lieu de le toucher trop tôt
      if (best.t > WIND) continue;
      act(p, best.k, ACRO[best.k].dur, { acro: true, pend: true, u, vx: (best.x - p.x) / best.t, vz: (best.z - p.z) / best.t, d: Math.round(best.y * 100) / 100 }); p.act.t = WIND - best.t;
      if (best.k !== 'head') p.h = Math.atan2(u.z, u.x) + (best.k === 'bike' ? Math.PI : 0);
    }
  }
  // Le moment de la frappe. Si quelqu'un a touché le ballon entre-temps, le geste part dans le vide
  function strike(m) {
    const b = m.ball;
    for (const p of m.players) {
      const a = p.act; if (!a || !a.pend || a.t < WIND - 0.009) continue;
      const c = ctlOf(m, p), o = ACRO[a.k].off, miss = b.owner || b.shot || a.t > WIND + 0.07 || (c && !wants(c));
      if (miss) { a.pend = false; if (c && wants(c)) { c.buf = c.charge = null; c.dead.shoot = true; } continue; }
      if (hyp(b.x - p.x - a.u.x * o, b.z - p.z - a.u.z * o) > 0.9 || Math.abs(b.y - a.d) > 0.6) continue;
      a.pend = false; if (b.target === p) { m.stats[p.team].ok++; gain(m, p.team, 0.06); }
      if (!c) { shoot(m, p, rnd(0.3, 0.7), null, null, true); return true; }
      const mag = hyp(c.inp.mx, c.inp.mz), f = c.buf || loaded(c); c.buf = c.charge = null; if (c.inp.shoot) c.dead.shoot = true;
      p.pure = neat(m, f, true); shoot(m, p, f.pow, mag > 0.25 ? { x: c.inp.mx / mag, z: c.inp.mz / mag } : f.aim, f.mod || (c.inp.fin ? 'fin' : c.inp.sw ? 'chip' : null), true, f.ov); return true;
    }
    return false;
  }

  // Geste parfait : en une touche, le bouton pressé juste avant le contact (un tiers de seconde) ; ballon au pied, relâché tout près du trait blanc
  const neat = (m, f, first) => f.at !== undefined && (first ? m.clock - f.at <= 0.34 : f.x >= 0.8 && f.x <= 1.05);
  function play(m, p, cmd, first) {
    const s = dirOf(p.team), aim = cmd.aim || { x: Math.cos(p.h), z: Math.sin(p.h) };
    if (cmd.k === 'shoot') {
      if (m.ball.hold > 0) return play(m, p, { ...cmd, k: 'lob' }, first);
      p.pure = neat(m, cmd, first); return shoot(m, p, cmd.pow, cmd.aim, cmd.mod, first, cmd.ov);
    }
    // Centre maintenu : on vise plus loin, jusqu'à l'autre côté du terrain
    let spot = null;
    const over = cmd.k === 'thru' && cmd.mod === 'chip', lob = cmd.k === 'lob', want = cmd.k === 'thru' ? 14 : lob && cmd.pow > 0.3 ? 8 + (cmd.pow - 0.3) * 50 : cmd.pow > 0.3 ? 5 + cmd.pow * 22 : 0;
    if (cmd.k === 'thru' && cmd.aim && cmd.pow >= 0.8 && ctlOf(m, p) && m.ball.hold <= 0 && atWall(m, p, aim)) {
      // Passe vers la clôture : aucune aide, le ballon suit le stick et rebondit
      const b = m.ball, v = 15 + cmd.pow * 11, up = b.y > 1.35; release(m, p); act(p, up ? 'head' : 'kick', 0.32);
      if (over) { b.dip = DIP; launch(m, p, b.x + aim.x * (9 + cmd.pow * 12), 0.5, b.z + aim.z * (9 + cmd.pow * 12), 14 + cmd.pow * 6); } else { b.vx = aim.x * v; b.vz = aim.z * v; b.vy = 0.4; }
      b.bank = 0.001; p.h = Math.atan2(aim.z, aim.x); m.stats[p.team].pass++; m.ev.push({ k: 'kick', p: 0.35 }); return;
    }
    let q = choose(m, p, aim, want, cmd.k === 'thru', lob || over);
    if (q && q.gk && cmd.k === 'thru') return passTo(m, p, q, 'pass', 0.3); // vers le gardien, une profondeur filerait devant lui
    const box = lob && !p.gk && p.x * s > m.L / 2 - 11 && Math.abs(p.z) > m.W * 0.2, back = box && ctlOf(m, p) && aim.x * s < -0.15;
    if (box && !back) {
      // Près du but : le partenaire dans l'axe, ou au second poteau si le centre est maintenu
      const side = Math.sign(p.z), far = cmd.pow > 0.7;
      const c = mates(m, p).filter(o => !o.gk && o.x * s > m.L / 2 - 12).sort((a, b) => far ? (a.z - b.z) * side : Math.abs(a.z) - Math.abs(b.z))[0];
      if (c) q = c;
    } else if (back || (lob && cmd.pow > 0.5 && ctlOf(m, p))) {
      // Transversale, ou centre en retrait quand le stick pointe vers l'arrière : le ballon part à la distance demandée, le partenaire le plus proche de la chute y court
      const want = back ? 11 + (cmd.pow - 0.3) * 17 : 8 + (cmd.pow - 0.3) * 50, x = clamp(p.x + aim.x * want, -m.L / 2 + 4, m.L / 2 - 4), z = clamp(p.z + aim.z * want, -m.W / 2 + 3, m.W / 2 - 3);
      const at = (o, r) => { const d = hyp(x - o.x, z - o.z), k = Math.min(1, r / (d || 1)); return { x: o.x + (x - o.x) * k, z: o.z + (z - o.z) * k, d }; }, them = field(m, 1 - p.team).filter(o => !gone(o));
      let bs = 1e9;
      for (const o of mates(m, p)) {
        if (o.gk || gone(o) || (back && o.x * s > p.x * s - 1)) continue;
        // En retrait, la chute la plus proche du point visé où le partenaire devance son marqueur
        for (const r of back ? [2, 5, 9] : [9]) {
          const a = at(o, r), sc = back ? hyp(a.x - x, a.z - z) - 1.5 * clamp(near(them, a.x, a.z).d - hyp(a.x - o.x, a.z - o.z), -6, 3) : a.d;
          if (sc < bs) { bs = sc; q = o; spot = a; }
        }
      }
    }
    if (q) {
      passTo(m, p, q, over ? 'over' : cmd.k, cmd.pow, cmd.k === 'pass' ? Math.max(cmd.mod === 'fin' ? 1.35 : 0, cmd.firm ? 1.05 + cmd.firm * 0.45 : 0) : 0, spot, cmd.ov);
      if (cmd.mod === 'chip' && !over) { p.run = 2.2; p.to = null; } // une-deux : le passeur part vers l'avant
    } else {
      const b = m.ball; release(m, p); act(p, 'kick', 0.32);
      const v = 9 + cmd.pow * 12; b.vx = aim.x * v; b.vz = aim.z * v; b.vy = lob || over ? 8 + cmd.pow * 7 : 0.4;
      p.h = Math.atan2(aim.z, aim.x); m.ev.push({ k: 'kick', p: 0.3 });
    }
  }

  // Défenseur battu : déséquilibré sur place, ou à terre. Le joueur passe à travers lui un court instant
  function fool(m, p, o, k, dur, vx = 0, vz = 0) {
    if (ctlOf(m, o)) dur *= 0.65; act(o, k, dur, { vx, vz }); o.noBall = Math.max(o.noBall, dur + 0.1); m.slip = { a: p.id, b: o.id, t: m.clock + 0.6 };
  }
  // Stick droit : roulette, crochet, râteau. Deux crochets opposés : elastico. Avec R1 : petit pont, passement de jambes. Avec L1 : sombrero, ballon levé pour soi.
  // Le bon moment compte : devant un défenseur qui vient, le geste le bat ; répété dans le vide, il protège de moins en moins
  function skill(m, p, sx, sz, c) {
    const b = m.ball, dir = Math.atan2(sz, sx), chain = p.act && p.act.k === 'cut' && p.act.from !== undefined && p.act.t < 0.3 && c ? p.act : null;
    if ((p.act && !chain) || p.stam < 0.08) return false;
    const base = chain ? chain.from : p.h, rel = wrap(dir - base), a = Math.abs(rel); if (chain && (a < 0.7 || a > 2.4 || Math.sign(rel) === chain.d)) return false;
    // Le défenseur visé : devant, le plus proche
    let o = null, d = 9, off = 9;
    for (const q of m.players) {
      if (q.team === p.team || q.out || q.jail || gone(q)) continue;
      const e = hyp(q.x - p.x, q.z - p.z), f = Math.abs(wrap(Math.atan2(q.z - p.z, q.x - p.x) - base)); if (e < d && f < 1.1) { o = q; d = e; off = f; }
    }
    const lunge = o && o.act && (o.act.k === 'tackle' || o.act.k === 'slide'), shut = o ? ((p.vx - o.vx) * (o.x - p.x) + (p.vz - o.vz) * (o.z - p.z)) / (d || 1) : 0;
    const due = !!c && !!o && !o.gk && (lunge ? d < 2.8 : !o.act && d > 0.85 && d < 2.1 && shut > 1.5); // juste devant un défenseur dont on s'approche, ou qui se jette
    const mod = c && !chain ? c.inp.fin ? 'fin' : c.inp.sw ? 'chip' : null : null;
    p.stam = Math.max(0, p.stam - 0.08);
    let name, h = p.h, v, won = false, by = 0;
    const tell = () => { const near3 = o && d < 3, n = style(m, p, name, won ? 0.2 : near3 ? 0.14 : 0.04); m.ev.push({ k: 'skill', name, team: p.team, id: p.id, n, won: won ? 1 : 0 }); p.last = m.clock; return true; };
    if (mod === 'fin' && a < 0.9) { // petit pont : bien en face et tout près, le ballon file entre les jambes ; de travers, le défenseur le prend
      name = 'Petit pont'; const u = o && d < 3 && off < 0.6 ? Math.atan2(o.z - p.z, o.x - p.x) : base, sp = 8.5 + hyp(p.vx, p.vz) * 0.25;
      won = !!o && !o.gk && !(o.act && o.act.k === 'slide') && d > 0.7 && d < 2.3 && off < 0.42;
      release(m, p); act(p, 'kick', 0.28); p.h = u; b.pk = 'self'; b.vx = Math.cos(u) * sp; b.vz = Math.sin(u) * sp; b.vy = 0; b.target = p; b.tt = 0; if (won) fool(m, p, o, 'duped', 0.75); return tell();
    }
    if (mod === 'chip') { // sombrero vers l'avant ; vers l'arrière ou le côté, le ballon monte pour soi : à reprendre de volée ou en retourné
      const up = a >= 0.9, g = m.world.g, T = (up ? 1 : 1.12) * Math.sqrt(15 / g), sp = up ? 0.9 : clamp(hyp(p.vx, p.vz) * 0.95, 4.5, 8.3) / Math.sqrt(15 / g); name = up ? 'Ballon levé' : 'Sombrero';
      won = !up && !!o && d > 0.8 && d < 2.6 && off < 0.6; if (!up && o && d < 3 && off < 0.6) p.h = Math.atan2(o.z - p.z, o.x - p.x);
      release(m, p); act(p, 'scoop', 0.32); p.noBall = T * 0.55; b.pk = 'self'; b.vx = Math.cos(p.h) * sp; b.vz = Math.sin(p.h) * sp; b.vy = g * T / 2; b.target = p; b.tt = 0; if (won) fool(m, p, o, 'duped', 0.8); return tell();
    }
    if (mod === 'fin') { // passement de jambes : le défenseur mord du côté du stick, il faut partir de l'autre
      name = 'Passement de jambes'; const e = Math.sign(rel) || 1; act(p, 'step', 0.36, { d: e }); p.safe = 0.25;
      won = !!o && !o.gk && !o.act && d < 3.2; if (won) { const q = base + e * PI2; fool(m, p, o, 'duped', 0.42, Math.cos(q) * 4.5, Math.sin(q) * 4.5); } return tell();
    }
    if (chain) { name = 'Elastico'; h = base + Math.sign(rel) * 0.9; p.safe = 0.5; v = 9.2; act(p, 'cut', 0.32, { d: Math.sign(rel) }); }
    else if (a < 0.7) { name = 'Roulette'; p.safe = 0.42; v = 5.4; act(p, 'spin', 0.42); }
    else if (a < 2.2) { name = 'Crochet'; h = p.h + Math.sign(rel) * 1.25; p.safe = 0.34; v = 8.2; act(p, 'cut', 0.3, { d: Math.sign(rel), from: p.h }); }
    else { name = 'Râteau'; h = p.h + Math.PI; p.safe = 0.36; v = 5.6; act(p, 'drag', 0.32); }
    p.act.vx = Math.cos(h) * v; p.act.vz = Math.sin(h) * v; p.h = wrap(h);
    won = due || (chain && !!o && !o.gk && d < 2.4 && !gone(o));
    if (won) { p.safe = 0.7; p.zip = 0.9; fool(m, p, o, chain ? 'fall' : 'duped', chain ? 0.8 : 0.6); }
    else if (c && m.clock - (p.last || -9) < 1.2 && !chain) p.safe *= 0.4;
    return tell();
  }

  // La clôture sépare ce joueur du ballon
  const apart = (m, p) => reg(m, p.x, p.z) < 0 !== reg(m, m.ball.x, m.ball.z) < 0;
  // Ballon libre que ce joueur va toucher avant tout adversaire : le bouton le joue en une touche au lieu de tacler
  function first(m, p) {
    const b = m.ball; if (b.owner || p.gk || p.act || p.noBall > 0.15 || apart(m, p)) return false;
    const eta = q => { const i = intercept(m, q); return Math.max(i.t, hyp(i.x - q.x, i.z - q.z) / (SPRINT * 0.92)); };
    const t = eta(p); return t < 0.6 && m.players.every(q => q.team === p.team || q.act || eta(q) > t + (q === b.target ? 0.15 : -0.05));
  }
  // Adversaire sans ballon visé par un tacle : le plus proche du stick. Les gardiens sont protégés
  function foe(m, p, slide, aim) {
    const b = m.ball, dir = aim ? Math.atan2(aim.z, aim.x) : p.h, far = slide ? 4.2 : 2.4, off = o => Math.abs(wrap(Math.atan2(o.z - p.z, o.x - p.x) - dir));
    let best = null, bs = 1e9;
    for (const q of m.players) {
      if (q.team === p.team || q.gk || q.out || q === b.owner || gone(q)) continue;
      const d = hyp(q.x - p.x, q.z - p.z), a = off(q); if (d > far || a > 1) continue;
      const sc = d + a * 2; if (sc < bs) { bs = sc; best = q; }
    }
    return best && (hyp(b.x - p.x, b.z - p.z) > far || off(b) > off(best) + 0.5) ? best : null; // un ballon à portée passe d'abord
  }
  function tackle(m, p, slide, aim, rough) { // rough : l'ordinateur vise un joueur sans ballon
    if (p.act) return;
    if (p.gk && inBox(m, p) && hyp(m.ball.x - p.x, m.ball.z - p.z) < 3.5) { smother(m, p); return; } // près de sa cage, le gardien y va avec les mains
    const b = m.ball, a = Math.atan2(b.z - p.z, b.x - p.x), d = hyp(b.x - p.x, b.z - p.z);
    // Ballon de l'autre côté : le tacle suit le stick, pour casser le panneau voulu
    let h = apart(m, p) ? (aim ? Math.atan2(aim.z, aim.x) : a) : d < 4.5 ? a : p.h, v = slide ? 12.5 : clamp(d * 5, 3, 9);
    const q = (rough || ctlOf(m, p)) && foe(m, p, slide, aim), lead = q && hyp(q.x - p.x, q.z - p.z) / 11 + 0.05, qx = q && q.x + q.vx * lead - p.x, qz = q && q.z + q.vz * lead - p.z;
    if (q) { h = Math.atan2(qz, qx); if (!slide) v = clamp(hyp(qx, qz) * 5, 4, 9); }
    p.h = h;
    act(p, slide ? 'slide' : 'tackle', slide ? 0.74 : 0.34, { vx: Math.cos(h) * v, vz: Math.sin(h) * v, hit: false, rough: !!q });
    m.ev.push({ k: slide ? 'slide' : 'step' });
  }

  function win(m, p, loser, hard) {
    const b = m.ball;
    m.stats[p.team].tackles++;
    b.owner = null; b.target = null; b.shot = null; b.last = p; b.hold = 0;
    if (loser) { loser.noBall = hard ? 1.1 : 0.7; if (hard) boom(m, loser, p.h, 3); }
    gain(m, p.team, hard ? 0.18 : 0.08);
    if (!hard && Math.random() < 0.7) take(m, p);
    else { b.vx = Math.cos(p.h) * rnd(4, 7) + rnd(-2, 2); b.vz = Math.sin(p.h) * rnd(4, 7) + rnd(-2, 2); b.vy = rnd(0.5, 2); }
    m.ev.push({ k: 'tackle' });
  }

  function take(m, p) {
    const b = m.ball;
    if (b.target && b.last && b.target.team === b.last.team && p.team === b.last.team && p !== b.last) { m.stats[p.team].ok++; gain(m, p.team, 0.06); }
    m.chain[1 - p.team] = [];
    if (b.pk === 'pass' && b.last && b.last !== p && b.last.team === p.team && p.run > 0 && p.duo === b.last.id) { style(m, p, 'Une-deux', 0.08); p.duo = -1; }
    b.owner = p; b.target = null; b.bank = 0; b.slam = 0; p.post = null; b.shot = null; b.curve = null; b.net = false; b.vx = b.vy = b.vz = 0; b.hold = 0;
    p.giver = b.last && b.last !== p && b.last.team === p.team ? b.last : null;
    p.think = m.lv[p.team].think * rnd(0.5, 1.1) * (p.giver && p.giver.run > 0 && p.giver.duo === p.id ? 0.4 : 1); // une-deux : il rend vite
    p.aim = null;
    if (ctlOf(m, p)) p.safe = Math.max(p.safe, 0.55); // le temps de contrôler avant d'être attaqué
  }

  /* ---------- joueur humain ---------- */
  // Puissance et surdosage d'une jauge en cours
  const loaded = c => {
    const { k, at } = c.charge, thru = k === 'thru', x = c.charge.t / CHARGE[k];
    // Passe au sol : un appui bref la laisse douce, puis elle se tend jusqu'au trait blanc (firm). at, x : pour juger le bon moment et le bon dosage
    return { at, x, firm: k === 'pass' ? clamp((x - 0.5) / 0.5, 0, 1) : 0, pow: k === 'pass' ? 0.2 : clamp((thru ? 0 : 0.3) + (thru ? 1 : 0.7) * x, 0, 1), ov: x > 1 ? clamp(0.12 + 0.88 * (x - 1) / RED, 0, 1) : 0 };
  };
  function human(m, c, inp, dt) {
    const b = m.ball, team = c.t, mag = hyp(inp.mx, inp.mz);
    const aim = mag > 0.25 ? { x: inp.mx / mag, z: inp.mz / mag } : null;
    c.skillCd -= dt;
    // Son joueur est en prison : il dirige un partenaire libre en attendant. S'il n'y en a pas, il attend derrière les barreaux
    const held = m.players[c.pid], home = c.fixed && c.pid !== c.star && !m.players[c.star].jail;
    if (home || (held && held.jail)) {
      const l = home ? null : near(field(m, team).filter(q => !ctlOf(m, q)), b.x, b.z).p; Object.assign(c, { charge: null, buf: null, keep: null, hot: false, press: false, rush: false, second: false, attack: false, tgt: -1 });
      if (home) c.pid = c.star; else if (l) c.pid = l.id; else { c.prev = { ...inp }; return; }
      c.dead = Object.fromEntries(BTN.map(k => [k, !!inp[k]]));
    }
    // Qui contrôle-t-on ?
    if (c.fixed) { /* toujours le même joueur */ }
    else if (b.owner && b.owner.team === team) c.pid = b.owner.id;
    else if (b.target && b.target.team === team) c.pid = b.target.id;
    else if (!b.owner && reg(m, b.x, b.z) >= 0 && (!m.players[c.pid] || reg(m, m.players[c.pid].x, m.players[c.pid].z) < 0)) {
      // Ballon libre dans le couloir : on garde la main sur le joueur qui y est déjà
      const o = near(field(m, team).filter(q => !gone(q) && !ctlOf(m, q) && reg(m, q.x, q.z) >= 0), b.x, b.z); if (o.p) c.pid = o.p.id;
    }
    let p = m.players[c.pid];
    const mine = b.owner ? b.owner.team === team : b.target ? b.target.team === team
      : !apart(m, p) && hyp(p.x - b.x, p.z - b.z) < near(field(m, 1 - team), b.x, b.z).d + 0.3;
    // Appui en avance sur un ballon libre : il reste en attente jusqu'au contact
    if (c.hot && (b.owner || !(c.buf || c.charge))) c.hot = false;
    c.attack = mine || c.hot; if (mine) c.was = -1;

    if (!c.fixed && !mine && !c.hot && (!b.owner || b.owner.team !== team)) {
      const tm = q => { const i = intercept(m, q); return trip(m, q, i.x, i.z) + (gone(q) ? 8 : 0); };
      const pick = list => list.reduce((a, q) => !a || tm(q) < tm(a) ? q : a, null);
      if (p.gk) c.pid = pick(field(m, team)).id;
      if (inp.sw && !c.prev.sw) { const q = pick(field(m, team).filter(o => o.id !== c.pid)); if (q) { c.pid = q.id; c.far = -1; } }
      else if (inp.skill && c.skillCd <= 0) {
        const l = field(m, team).filter(q => q.id !== c.pid);
        const q = l.sort((u, v) => ((v.x - p.x) * inp.skill.x + (v.z - p.z) * inp.skill.z) / (hyp(v.x - p.x, v.z - p.z) + 3)
          - ((u.x - p.x) * inp.skill.x + (u.z - p.z) * inp.skill.z) / (hyp(u.x - p.x, u.z - p.z) + 3))[0];
        if (q) { c.pid = q.id; c.skillCd = 0.35; c.far = -1; }
      } else {
        const q = pick(field(m, team)), gap = tm(p) - tm(q), now = b.owner ? b.owner.id : -1, moved = now >= 0 && now !== c.was; if (now >= 0) c.was = now;
        c.far = c.far < 0 ? Math.min(0, c.far + dt) : q.id !== c.pid && gap > 8 ? c.far + dt : 0;
        if (q.id !== c.pid && (gone(p) || (moved && c.far >= 0 && gap > 1.5) || c.far > 0.5)) { c.pid = q.id; c.far = -1.5; }
      }
      p = m.players[c.pid];
    }

    // Boutons
    c.press = false; c.rush = false; c.second = false;
    c.lift = inp.sw ? 0.4 : Math.max(0, (c.lift || 0) - dt); // L1 compte encore un instant après avoir été lâché
    for (const k of BTN) {
      const down = inp[k];
      let edge = down && !c.prev[k];
      if (k !== 'sw') { // appui pendant un geste : rejoué dès que le joueur est libre
        if (edge && p.act && !mine) c.keep = { k, ttl: 0.4 };
        else if (c.keep && c.keep.k === k) { if ((c.keep.ttl -= dt) <= 0) c.keep = null; else if (!p.act) { c.keep = null; c.dead[k] = false; edge = true; } }
      }
      if (k === 'sw') {
        if (edge && mine && b.owner && !c.fixed) {
          const f = field(m, team).filter(q => q !== b.owner && !ctlOf(m, q)).sort((u, v) => (v.x - u.x) * dirOf(team))[0];
          if (f) { f.run = 2.4; f.to = null; m.ev.push({ k: 'call' }); }
        }
        continue;
      }
      if (!down && !edge) c.dead[k] = false;
      if (c.fixed && b.owner && b.owner !== p && b.owner.team === team) {
        // Sans ballon à côté d'un partenaire : passe, centre et profondeur le réclament
        if (edge && k === 'shoot' && foe(m, p, false, aim)) { tackle(m, p, false, aim); c.dead[k] = true; }
        if (edge && k !== 'shoot') {
          c.dead[k] = true; m.ev.push({ k: 'ask', id: p.id, s: k === 'thru' ? 'En profondeur !' : 'Passe !' });
          if (k === 'thru') { p.run = 1.6; p.to = null; }
          if (!ctlOf(m, b.owner) && !b.owner.act) { passTo(m, b.owner, p, k, k === 'thru' ? 0.7 : 0.3); break; }
        }
        continue;
      }
      if (edge && first(m, p)) c.hot = true;
      if (mine || c.hot) {
        if (edge && !c.dead[k]) {
          if (c.charge && c.charge.k === 'shoot' && k === 'pass' && b.owner === p) {
            c.charge = null; c.dead.shoot = c.dead.pass = true; // feinte de frappe
            act(p, 'feint', 0.28, { vx: (aim ? aim.x : Math.cos(p.h)) * 6.5, vz: (aim ? aim.z : Math.sin(p.h)) * 6.5 });
            if (aim) p.h = Math.atan2(aim.z, aim.x);
            p.safe = 0.3; m.ev.push({ k: 'skill', name: 'Feinte de frappe', team, id: p.id, n: style(m, p, 'Feinte de frappe', 0.06) });
          } else c.charge = { k, t: 0, at: m.clock, mod: k !== 'pass' ? null : inp.fin ? 'fin' : inp.sw ? 'chip' : null };
        }
      } else if (!c.dead[k]) {
        if (k === 'pass' && down) c.press = true;
        if (k === 'thru' && down) { if (m.solo) c.press = true; else if (m.mini) c.second = true; else c.rush = true; }
        if (k === 'shoot' && edge) { tackle(m, p, false, aim); c.dead[k] = true; }
        if (k === 'lob' && edge) { tackle(m, p, true, aim); c.dead[k] = true; }
      }
    }
    if (!mine && !c.hot) { c.charge = null; if (inp.fin) { if (m.solo) c.press = true; else c.second = true; } }
    if (c.charge) {
      // Au doigt, la jauge va moins vite : il faut le temps de glisser hors du bouton
      c.charge.t += dt; if (c.lift) c.charge.chip = true;
      // Super frappe prête : pas de zone rouge, elle part à jauge pleine
      const x = c.charge.t / CHARGE[c.charge.k], max = c.charge.k === 'shoot' && m.sup[team] >= 1 ? 1 : 1 + RED;
      if (!inp[c.charge.k] || x >= max) {
        c.buf = { k: c.charge.k, ...loaded(c), aim, mod: c.charge.mod || (inp.fin ? 'fin' : inp.sw || (c.charge.k === 'thru' && c.charge.chip) ? 'chip' : null), ttl: 0.7 };
        if (inp[c.charge.k]) c.dead[c.charge.k] = true;
        c.charge = null;
      }
    }
    if (c.buf) {
      if (aim) c.buf.aim = aim;
      if (p.act && p.act.pend) { /* geste lancé : il frappe à son heure */ }
      else if ((!mine && !c.hot) || (c.buf.ttl -= dt) < 0) c.buf = null;
      else if (b.owner === p && (!p.act || ['spin', 'cut', 'drag', 'feint', 'kick', 'head', 'tackle', 'step'].includes(p.act.k))) { play(m, p, c.buf); c.buf = null; }
    }
    if (inp.skill && b.owner === p && !p.gk && (c.skillCd <= 0 || (p.act && p.act.k === 'cut')) && skill(m, p, inp.skill.x, inp.skill.z, c)) c.skillCd = 0.5;
    c.prev = { ...inp };
    const to = b.owner === p && !c.buf && !(c.charge && c.charge.k === 'thru' && aim && atWall(m, p, aim)) && choose(m, p, aim || { x: Math.cos(p.h), z: Math.sin(p.h) }, 0, false); c.tgt = to ? to.id : -1;

    // Déplacement
    p = m.players[c.pid];
    p.spr = inp.sprint && mag > 0.3; p.jock = inp.jockey;
    const v = inp.jockey ? 3.9 : p.spr ? sprintOf(p) * (p.zip > 0 ? 1.15 : 1) : JOG; // un défenseur battu : un bref coup de rein
    let wx = inp.mx * v, wz = inp.mz * v;
    if (b.target === p || (c.hot && !b.owner)) {
      const n = intercept(m, p), i = route(m, p, n.x, n.z), dx = i.x - p.x, dz = i.z - p.z, d = hyp(dx, dz) || 1, k = Math.min(1, d / 0.6) * SPRINT;
      wx = dx / d * k * (aim ? 0.8 : 1) + wx * 0.25; wz = dz / d * k * (aim ? 0.8 : 1) + wz * 0.25;
    } else if (c.press) {
      const o = b.owner, gx = -dirOf(team) * m.L / 2;
      let tx = b.x, tz = b.z;
      if (o) { const d = hyp(gx - b.x, b.z) || 1; tx += (gx - b.x) / d * 0.8 + o.vx * 0.15; tz += -b.z / d * 0.8 + o.vz * 0.15; }
      else { const i = intercept(m, p); tx = i.x; tz = i.z; }
      ({ x: tx, z: tz } = route(m, p, tx, tz));
      const dx = tx - p.x, dz = tz - p.z, d = hyp(dx, dz) || 1, k = Math.min(1, d / 0.5) * v;
      wx = dx / d * k; wz = dz / d * k;
    }
    if (b.owner === p && b.hold > 0) {
      wx *= 0.5; wz *= 0.5;
      if (b.hold > 6) play(m, p, { k: 'pass', pow: 0.1, aim: { x: dirOf(team), z: 0 } });
    }
    p.wx = wx; p.wz = wz;
  }

  /* ---------- ordinateur ---------- */
  const sprintOf = p => JOG + (SPRINT - JOG) * (p.stam > 0.06 ? 1 : 0.3);
  function go(m, p, tx, tz, fast) {
    if (reg(m, m.ball.x, m.ball.z) < 0 || hyp(tx - m.ball.x, tz - m.ball.z) > 5) { tx = clamp(tx, -m.L / 2 + 0.5, m.L / 2 - 0.5); tz = clamp(tz, -m.W / 2 + 0.5, m.W / 2 - 0.5); }
    const w = route(m, p, tx, tz); tx = w.x; tz = w.z;
    const dx = tx - p.x, dz = tz - p.z, d = hyp(dx, dz) || 1;
    p.spr = fast && d > 1.5;
    const v = (p.spr ? sprintOf(p) : JOG) * m.lv[p.team].speed * (!m.lv[p.team].mate && m.score[p.team] - m.score[1 - p.team] > 1 ? 0.94 : 1) * Math.min(1, d / 0.9);
    p.wx = dx / d * v; p.wz = dz / d * v;
  }

  /* Lecture du jeu, commune aux passes, aux appels et au démarquage */
  // Chance qu'une passe au sol de (x0, z0) arrive en (x, z) : chaque adversaire peut-il couper la trajectoire avant le passage du ballon ?
  function odds(x0, z0, x, z, opp) {
    const dx = x - x0, dz = z - z0, d = hyp(dx, dz) || 1, v = groundSpeed(d) * 0.88; let gap = 9;
    for (const o of opp) {
      if (gone(o)) continue;
      const ox = o.x + o.vx * 0.15 - x0, oz = o.z + o.vz * 0.15 - z0, on = (ox * dx + oz * dz) / d; if (on < 0) continue;
      const off = Math.abs(ox * dz - oz * dx) / d;
      for (const k of [on, on + off * 0.6]) { const a = Math.min(k, d); gap = Math.min(gap, (hyp(ox - dx / d * a, oz - dz / d * a) - 0.75) / 7.5 + 0.1 - a / v); }
    }
    return clamp(0.55 + gap * 2.2, 0.03, 0.97) * (1 - Math.max(0, d - 18) * 0.015);
  }
  // Chance de marquer d'ici, puis valeur d'une position : avancer compte un peu, une vraie occasion beaucoup
  const chance = (m, s, x, z) => { const ax = Math.max(0.5, m.L / 2 - x * s), az = Math.abs(z); return Math.exp(-hyp(ax, az) / (m.mini ? 5 : m.f > 5 ? 13 : 10)) * clamp(1.5 - az / ax * 0.7, 0.15, 1); };
  const worth = (m, s, x, z, opp) => 0.23 * (x * s / m.L + 0.5) + 0.75 * chance(m, s, x, z) * (0.55 + 0.15 * Math.min(3, near(opp, x, z).d));

  // Ce partenaire attend-il le ballon ? Surtout celui qui vient de le donner et part pour le une-deux, humain compris
  const asks = (m, p, q) => !m.fair ? 0 : q === p.giver && (q.run > 0 || q.vx * dirOf(q.team) > 4) ? 1.1 : q.run > 0 ? 0.5 : 0;
  function carrier(m, p, dt) {
    const b = m.ball, s = dirOf(p.team), gx = s * m.L / 2, lv = m.lv[p.team], greed = lv.greed * (m.mini && !lv.mate ? 0.45 : 1), opp = m.players.filter(q => q.team !== p.team && !q.jail);
    const nd = near(opp.filter(q => !q.gk), p.x, p.z), dg = hyp(gx - p.x, p.z);
    if (reg(m, p.x, p.z) >= 0) { go(m, p, clamp(p.x, -m.L / 2 + 6, m.L / 2 - 6), p.z * 0.4, true); return; } // derrière la clôture : on revient par la brèche
    p.think -= dt * (nd.d < 2.2 ? 1 + lv.iq * 0.7 : 1); // pressé, il se décide plus vite
    if (p.think <= 0 && !p.act) {
      p.think = lv.think * rnd(0.7, 1.4);
      // Chaque passe vaut la position qu'elle offre, si elle arrive, moins ce que coûte une perte de balle ici
      const outf = opp.filter(q => !q.gk && !gone(q)), blur = 0.02 + (1 - lv.iq) * 0.1, loss = 0.05 + 0.14 * (0.5 - p.x * s / m.L), limit = m.f > 5 ? 26 : 30;
      let best = null, bs = -9, top = -9, bo = 0, deep = false;
      for (const q of mates(m, p)) {
        const d = hyp(q.x - p.x, q.z - p.z); if (d < 3 || d > limit || gone(q)) continue;
        const T = d / (groundSpeed(d) * 0.85), ax = q.x + q.vx * T * 0.75, az = q.z + q.vz * T * 0.75, ask = asks(m, p, q) * lv.duo * 0.05, err = gauss() * blur;
        const rate = (x, z, dp) => {
          let o = odds(p.x, p.z, x, z, outf); if (dp) o *= clamp(0.75 + (near(outf, x, z).d - hyp(x - q.x, z - q.z)) * 0.12, 0.05, 1); // en profondeur, il faut arriver le premier
          const v = o * worth(m, s, x, z, outf) * (q.gk ? 0.6 : 1) - (1 - o) * loss + ask; if (v + err > top) { top = v + err; bs = v; best = q; bo = o; deep = dp; }
        };
        rate(ax, az, false); if (!q.gk && q.x * s < m.L / 2 - 9 && (q.vx * s > 1 || q.run > 0)) rate(q.x + s * 6.8, q.z * 0.9, true);
      }
      if (p.gk) {
        if (b.hold > 0.7 || !b.hold) { if (best && !deep && bo > (b.hold > 1.8 ? 0.6 : 0.8)) passTo(m, p, best, 'pass', 0.2); else if (b.hold > 2.4) { const far = mates(m, p).filter(q => !gone(q)).sort((u, v) => near(outf, v.x, v.z).d + v.x * s * 0.08 - near(outf, u.x, u.z).d - u.x * s * 0.08)[0]; if (far) passTo(m, p, far, 'lob', 0.4); } }
        return;
      }
      // Le côté du but le plus ouvert, défenseurs compris ; le gardien rend l'autre côté plus tentant
      const K = keeper(m, 1 - p.team), view = z => { let l = 3; for (const o of outf) if ((o.x - p.x) * s > 0) l = Math.min(l, segDist(o.x + o.vx * 0.1, o.z + o.vz * 0.1, p.x, p.z, gx, z)); return l; };
      const post = m.gw / 2 - 0.5, [l1, l2] = [view(-post), view(post)], pull = K ? clamp(K.z - p.z * 0.1, -1, 1) * 0.5 : 0, eye = Math.min(l1, 1.2) + pull > Math.min(l2, 1.2) - pull ? -1 : 1, lane = eye < 0 ? l1 : l2;
      const range = Math.min(m.L, 86) * (m.mini ? 0.22 : 0.285), ang = Math.abs(p.z) / Math.max(1, Math.abs(gx - p.x)), mine = 0.75 * chance(m, s, p.x, p.z) * (lane > 0.75 ? 1 : 0.4);
      let ps = dg < range ? (1 - dg / range) * 1.1 * (lane > 0.75 ? 1 : 0.35 - 0.27 * lv.iq) * (ang > 1.6 ? 0.25 : 1) : 0;
      if (dg < 6 && ang < 1.6) ps = Math.max(ps, lane > 0.75 ? 0.6 + 0.3 * lv.iq : 0.6 - 0.35 * lv.iq);
      ps *= 1 - lv.iq * (1 - clamp(mine / 0.2, 0.35, 1)); // pas de tir au hasard
      if (best && bs > mine + 0.1) ps *= 1 - 0.6 * lv.iq; // un partenaire est mieux placé : il le sert au lieu de tenter sa chance
      if (Math.random() < ps * greed) {
        const fin = dg < 14 && Math.random() < 0.3; if (Math.random() < lv.iq) p.eye = eye;
        return shoot(m, p, clamp(0.35 + dg * 0.025 + rnd(-0.1, 0.2), 0, 0.9), null, fin ? 'fin' : null);
      }
      if (best && !best.gk && Math.abs(p.z) > m.W * 0.27 && (gx - p.x) * s < (m.fair ? 10 : 8) && (gx - best.x) * s < 10 && bo < 0.75 && Math.random() < 0.5) return passTo(m, p, best, 'lob', 0.4);
      // Garder le ballon : la position 3 m plus loin, et le risque de se faire prendre
      const keep = nd.d > 3.5 ? 0.97 : nd.d > 2 ? 0.89 : 0.72, ahead = worth(m, s, Math.min(p.x * s + 3, m.L / 2 - 2) * s, p.z * 0.92, outf);
      if (best && bs > keep * ahead - (1 - keep) * loss + 0.004) return passTo(m, p, best, deep ? 'thru' : 'pass', 0.7);
      // Conduite de balle : meilleure direction parmi 14
      let ba = 0, bv = -9;
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2, x = p.x + Math.cos(a) * 3.2, z = p.z + Math.sin(a) * 3.2;
        if (Math.abs(x) > m.L / 2 - 0.8 || Math.abs(z) > m.W / 2 - 0.8) continue;
        const v = (dg - hyp(gx - x, z)) * 0.42 + Math.min(4, near(opp, x, z).d) * 0.5 + Math.min(2, near(opp, p.x + Math.cos(a) * 1.4, p.z + Math.sin(a) * 1.4).d) * 0.5 + Math.cos(wrap(a - p.h)) * 0.35;
        if (v > bv) { bv = v; ba = a; }
      }
      p.aim = { x: Math.cos(ba), z: Math.sin(ba) };
      if (nd.d < 1.5 && Math.random() < lv.skill) { skill(m, p, p.aim.x, p.aim.z); return; }
    }
    if (p.gk) { p.wx = p.wz = 0; return; }
    const a = p.aim || { x: s, z: 0 };
    p.spr = near(opp, p.x + a.x * 4, p.z + a.z * 4).d > 3 && p.stam > 0.3;
    const v = (p.spr ? sprintOf(p) : JOG) * lv.speed;
    p.wx = a.x * v; p.wz = a.z * v;
  }

  // De temps en temps, l'ordinateur tacle un adversaire sans ballon, jamais deux fois de suite le même
  function rough(m, t, dt) {
    const lv = m.lv[t], b = m.ball; if (!m.fair || !lv.mean || b.shot) return;
    m.mood = m.mood || [6, 6]; if ((m.mood[t] -= dt) > 0) return;
    for (const p of field(m, t)) {
      if (p.act || p === b.owner || p === b.target || reg(m, p.x, p.z) >= 0) continue;
      const q = near(field(m, 1 - t).filter(o => o !== b.owner && !gone(o) && !o.act && !(o.sore > m.clock)), p.x, p.z).p; if (!q) continue;
      const slide = Math.random() < 0.4, d = hyp(q.x - p.x, q.z - p.z), aim = { x: (q.x - p.x) / (d || 1), z: (q.z - p.z) / (d || 1) };
      if (d > (slide ? 3.2 : 1.9) || foe(m, p, slide, aim) !== q) continue;
      tackle(m, p, slide, aim, true); m.mood[t] = 60 / lv.mean * rnd(0.4, 1.3); return;
    }
  }
  // Appel de balle : en profondeur, en diagonale, sur l'aile ou en appui. Le coéquipier choisit surtout le plus libre
  function call(m, p, opp) {
    const b = m.ball, s = dirOf(p.team), wide = m.W / 2 - 2.5, zs = Math.sign(p.z - b.z) || 1, end = x => clamp(x * s, -m.L / 2 + 5, m.L / 2 - 4.5) * s;
    const to = [
      { x: end(p.x + s * 13), z: p.z * 0.75 },
      { x: end(p.x + s * 11), z: clamp(p.z - Math.sign(p.z || zs) * 9, -wide, wide) },
      { x: end(b.x + s * 9), z: (Math.sign(p.z) || zs) * wide },
      { x: end(b.x + s * 5), z: clamp(b.z + zs * 5.5, -wide, wide) }
    ];
    const iq = m.lv[p.team].iq, outf = opp.filter(q => !q.gk);
    let best = null, bs = -1e9; for (const q of to) { const d = hyp(q.x - p.x, q.z - p.z); if (d < 3) continue; const sc = Math.min(6, near(opp, q.x, q.z).d) + (m.fair ? iq * (odds(b.x, b.z, q.x, q.z, outf) * 5 + worth(m, s, q.x, q.z, outf) * 6) : 0) + rnd(0, 5 - 3 * iq); if (sc > bs) { bs = sc; best = q; } }
    if (!best) return;
    p.to = best; p.run = clamp(hyp(best.x - p.x, best.z - p.z) / 8.5 + 0.3, 1, 2.2);
  }
  // Ballon sur l'aile près du but : un partenaire file au second poteau, un autre au point de penalty, un autre au premier. Le plus reculé reste derrière
  function flood(m, t, rest) {
    const b = m.ball, s = dirOf(t), o = b.owner; if (!m.fair || m.lv[t].duo < 0.3) return;
    if (o && o.team === t && !o.gk && Math.abs(b.z) > m.W * 0.2 && b.x * s > m.L / 2 - 17) m.wing = { t, side: Math.sign(b.z), end: m.clock + 1.3 };
    if (!m.wing || m.wing.t !== t || m.clock > m.wing.end || (o && o.team !== t) || (o && Math.abs(b.z) < m.W * 0.15)) return;
    const edge = m.L / 2 - (m.zone ? m.zone + 0.8 : 3.2), side = m.wing.side, l = rest.filter(p => !gone(p)).sort((u, v) => (v.x - u.x) * s); if (l.length > 1) l.pop();
    for (const [x, z] of [[edge, -side * (m.gw / 2 + 0.2)], [edge - 4, side * 0.6], [edge - 0.6, side * m.gw * 0.35]]) {
      const q = near(l, x * s, z).p; if (!q) return; l.splice(l.indexOf(q), 1);
      q.post = { x: x * s, z, t: m.clock }; q.run = Math.max(q.run, 0.1); q.to = null;
    }
  }
  // Se démarquer : autour de sa place, le point où le porteur peut le servir, loin des adversaires et des partenaires. Il y reste un instant au lieu de danser
  const RING = [[0, 0]]; for (const r of [2.8, 5.6]) for (let i = 0; i < 8; i++) RING.push([Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r]);
  function support(m, p, tx, tz, from, opp, pals) {
    if (p.at && m.clock < p.at.end && p.at.end - m.clock < 1) return p.at;
    const s = dirOf(p.team), iq = m.lv[p.team].iq, hx = m.L / 2 - Math.max(3, m.zone + 1), hz = m.W / 2 - 1.8, old = p.at; let best = null, bs = -1e9;
    for (const [a, c] of [...RING, ...(old ? [[old.x - tx, old.z - tz]] : [])]) {
      const x = clamp(tx + a, -hx, hx), z = clamp(tz + c, -hz, hz), db = hyp(x - from.x, z - from.z);
      let sc = odds(from.x, from.z, x, z, opp) * 1.1 + Math.min(4.5, near(opp, x, z).d) * 0.09 + worth(m, s, x, z, opp) * 1.2 - hyp(a, c) * 0.035 - hyp(x - p.x, z - p.z) * 0.02 - Math.max(0, 5.5 - db) * 0.2;
      for (const q of pals) if (q !== p) { const e = q.at || q; sc -= Math.max(0, 7 - hyp(x - e.x, z - e.z)) * 0.09; }
      sc += gauss() * (1 - iq) * 0.35; if (sc > bs) { bs = sc; best = { x, z }; }
    }
    best.end = m.clock + rnd(0.3, 0.5) + (1 - iq) * 0.4; return p.at = best;
  }
  function teamAI(m, t, dt) {
    const b = m.ball, s = dirOf(t), cs = ctlsOf(m, t), mine = new Set(cs.map(c => c.pid)), solo = cs.length === 1 && !cs[0].fixed, lv = m.lv[t];
    const f = field(m, t), opp = field(m, 1 - t), own = b.owner;
    const poss = own ? own.team === t : b.target ? b.target.team === t : b.last ? b.last.team === t : false;
    const gx = -s * m.L / 2;
    // Ballon libre : le mieux placé y va
    let chaser = null;
    if (!own) {
      if (b.target && b.target.team === t) chaser = b.target;
      else if (b.bank && b.last.team !== t && (b.bank < 1 || b.bt < lv.read)) chaser = null; // il ne devine pas le rebond
      else if (!b.target || b.tt > lv.read) { let bd = 1e9; for (const p of f) { if (!solo && mine.has(p.id)) continue; const i = intercept(m, p), d = trip(m, p, i.x, i.z) + (p.act ? 4 : 0); if (d < bd) { bd = d; chaser = p; } } }
      if (chaser && solo && mine.has(chaser.id) && b.target !== chaser) chaser = null;
    }
    const rest = [];
    for (const p of f) {
      if (mine.has(p.id)) continue;
      if (p === own) { carrier(m, p, dt); continue; }
      if (p === chaser) { const i = intercept(m, p); go(m, p, i.x, i.z, true); continue; }
      rest.push(p);
    }
    if (poss) {
      // Le plus reculé couvre : il surveille l'adversaire le plus avancé, prêt pour la contre-attaque
      const guard = m.fair && lv.iq > 0.5 && m.f > 2 && m.f < 6 && rest.length > 1 ? rest.reduce((a, q) => q.x * s < a.x * s ? q : a) : null;
      if (own && !own.gk && rest.length && rest.filter(p => p.run > 0).length < (m.f > 5 ? 3 : m.f > 3 ? 2 : 1) && Math.random() < dt * (cs.length || m.f > 5 ? 1.1 : 0.35 + 0.5 * lv.iq) * (m.fair && near(opp, own.x, own.z).d < 1.6 ? 0.4 : 1)) { // un porteur harcelé ne peut pas lancer : on vient plutôt l'aider
        const r = rest.filter(p => p.run <= 0 && !gone(p) && !p.act && (p.x - b.x) * s > -7 && p !== guard && !(m.f > 5 && SHAPES[m.f][p.slot].d < -20)); // le dernier défenseur reste, à onze les centraux aussi
        if (r.length) call(m, r[Math.floor(Math.random() * r.length)], opp);
      }
      flood(m, t, rest);
      const from = own || b.target, outf = opp.filter(q => !gone(q));
      for (const p of rest) {
        if (p.post && p.post.t === m.clock) { go(m, p, p.post.x, p.post.z, true); continue; }
        if (p === guard) {
          const o = opp.filter(q => !gone(q)).sort((u, v) => (u.x - v.x) * s)[0], x = Math.min(b.x * s - 7, o ? o.x * s - 1.5 : 99);
          p.at = null; p.run = 0; go(m, p, s * clamp(x, -m.L / 2 + 6, m.L * 0.2), o ? o.z * 0.6 + b.z * 0.15 : b.z * 0.3, o && p.x * s > o.x * s); continue;
        }
        const q = SHAPES[m.f][p.slot], bz = b.z;
        let tx = b.x + s * q.d * 1.2, w = wideOf(m, t, q);
        if (m.f === 2 && Math.sign(bz) === Math.sign(w) && Math.abs(bz) > 2) w = -w;
        let tz = w * m.W + Math.sin(m.clock * 0.5 + p.seed) * 2 + (q.w === 0 ? -bz * 0.2 : 0);
        tx = clamp(tx * s, -m.L / 2 + 6, m.L / 2 - 4) * s;
        if (p.run > 0) { if (p.to && hyp(p.to.x - p.x, p.to.z - p.z) < 1) { p.to = null; p.run = 0; } tx = p.to ? p.to.x : s * (m.L / 2 - 4.5); tz = p.to ? p.to.z : p.z * 0.75; }
        else if (m.fair && from && from !== p) { const q = support(m, p, tx, tz, from, outf, f); go(m, p, q.x, q.z, hyp(q.x - p.x, q.z - p.z) > 4); continue; }
        const o = near(opp, tx, tz); if (o.d < 2.2) { tx += (tx - o.p.x) * 0.7; tz += (tz - o.p.z) * 0.9; }
        const db = hyp(tx - b.x, tz - b.z); if (db < 4) { tz += (tz >= b.z ? 1 : -1) * (4.5 - db); }
        go(m, p, tx, tz, p.run > 0 || hyp(tx - p.x, tz - p.z) > 6);
      }
    } else {
      let list = rest.slice();
      // Un humain proche du ballon s'en charge ; s'il est éliminé et que le porteur file au but, un partenaire sort sur lui
      const humanOn = cs.some(c => { const h = m.players[c.pid], d = hyp(h.x - b.x, h.z - b.z); return d < 7 && !(m.fair && d > 1.8 && hyp(b.x - gx, b.z) < m.L * 0.45 && hyp(h.x - gx, h.z) > hyp(b.x - gx, b.z) + 0.8); });
      if (own && list.length && (!humanOn || cs.some(c => c.second))) {
        // Le plus proche y va ; un joueur déjà éliminé laisse la place à celui qui est entre le ballon et le but, et on ne change pas pour un rien
        const late = p => hyp(p.x - b.x, p.z - b.z) + (hyp(p.x - gx, p.z) > hyp(b.x - gx, b.z) + 0.8 ? 6 * lv.iq * lv.iq : 0) - (m.press && m.press[t] === p.id ? 1.2 : 0);
        list.sort((u, v) => late(u) - late(v)); (m.press = m.press || [-1, -1])[t] = list[0].id;
        const p = list.shift(), d = hyp(p.x - b.x, p.z - b.z), l = hyp(gx - b.x, b.z) || 1;
        const off = own.hold || own.gk ? 4 : lv.room;
        go(m, p, b.x + (gx - b.x) / l * off + own.vx * 0.2, b.z - b.z / l * off + own.vz * 0.2, d > 2.5 + lv.room + (m.f > 5 ? 2.5 : 0));
        if (!own.gk && !p.act && d < 1.9 + lv.room * 0.4 && Math.random() < lv.tackle * dt * 1.6) tackle(m, p, Math.random() < 0.2);
      }
      if (m.f > 5) { block(m, t, list, opp, own); list = []; }
      list.sort((u, v) => (u.x - v.x) * s);
      if (list.length && own && (list.length > 1 || m.f > 2)) { // dernier rempart entre ballon et but
        const p = list.shift(), h = m.mini ? Math.max(0.3, 4 / Math.max(4, hyp(b.x - gx, b.z))) : 0.5; go(m, p, gx + (b.x - gx) * h, b.z * h, hyp(p.x - gx, p.z) > hyp(b.x - gx, b.z));
      }
      // Marquage : l'adversaire le plus dangereux d'abord, par le partenaire le mieux placé. Près du but on le colle, loin du ballon on se place sur la ligne de passe
      const foes = opp.filter(q => q !== own && !gone(q)).map(q => ({ q, w: hyp(q.x - gx, q.z) + hyp(q.x - b.x, q.z - b.z) * 0.25 })).sort((u, v) => u.w - v.w);
      const loose = 1 - (lv.mate ? 0.1 : lv.iq * 0.65); // un marquage parfait étoufferait le jeu : il reste de l'espace, davantage aux niveaux faciles
      for (const { q } of foes) {
        if (!list.length) break;
        const g = hyp(gx - q.x, q.z) || 1, e = hyp(b.x - q.x, b.z - q.z), off = clamp(1.2 + g * 0.04 * lv.iq, 1.4, 2.6) + loose * 2.4, cut = clamp(e * 0.09, 0.3, 2) * lv.iq * clamp((g - 6) / 14, 0.1, 1);
        const tx = q.x + q.vx * 0.2 * lv.iq + (gx - q.x) / g * off + (b.x - q.x) / (e || 1) * cut, tz = q.z + q.vz * 0.2 * lv.iq - q.z / g * off + (b.z - q.z) / (e || 1) * cut;
        const p = near(list, tx, tz).p; list.splice(list.indexOf(p), 1); go(m, p, tx, tz, hyp(tx - p.x, tz - p.z) > 2.5 + loose * 4);
      }
      for (const p of list) go(m, p, gx + (b.x - gx) * 0.6, b.z * 0.5, false);
    }
    rough(m, t, dt); goalie(m, t, dt, poss);
  }

  // À onze, on ne suit plus son adversaire partout : chacun tient sa place dans un bloc qui coulisse avec le ballon, et prend l'adversaire qui entre dans sa zone
  function block(m, t, list, opp, own) {
    const b = m.ball, s = dirOf(t), gx = -s * m.L / 2, u = b.x * s, used = new Set(own ? [own] : []);
    const spots = list.map(p => {
      const q = SHAPES[m.f][p.slot], x = clamp(Math.min(u + q.d * 0.85 - 5, m.L * 0.2), -m.L / 2 + 8 + Math.max(0, q.d + 22) * 0.55, m.L / 2 - 8);
      return { p, back: q.d < -15, x: x * s, z: wideOf(m, t, q) * m.W * 0.78 + b.z * 0.32 };
    }).sort((i, j) => (i.x - j.x) * s);
    // Couverture : le défenseur le mieux placé se met entre le ballon et le but quand celui-ci approche
    if (own && hyp(b.x - gx, b.z) < 32) { const x = b.x + (gx - b.x) * 0.3, z = b.z * 0.7, c = spots.reduce((a, q) => !a || hyp(q.p.x - x, q.p.z - z) < hyp(a.p.x - x, a.p.z - z) ? q : a, null); if (c) { spots.splice(spots.indexOf(c), 1); go(m, c.p, x, z, true); } }
    for (const { p, back, x, z } of spots) {
      let o = null, bd = back ? 7 : 5;
      for (const q of opp) { if (used.has(q)) continue; const d = hyp(q.x - x, q.z - z) - ((x - q.x) * s > 0 ? 2 : 0); if (d < bd) { bd = d; o = q; } } // d'abord celui qui passe dans son dos
      if (!o) { go(m, p, x, z, hyp(x - p.x, z - p.z) > 9); continue; }
      used.add(o); const l = hyp(gx - o.x, o.z) || 1, tx = o.x + (gx - o.x) / l * 1.8, tz = o.z - o.z / l * 1.8;
      go(m, p, tx, tz, hyp(tx - p.x, tz - p.z) > 4);
    }
  }

  // Le gardien plonge mains en avant dans les pieds de l'attaquant : ballon capté, ou il reste au sol si l'attaquant l'évite
  const inBox = (m, p) => Math.abs(p.x + dirOf(p.team) * m.L / 2) < (m.box || 6) && Math.abs(p.z) < m.gw / 2 + (m.box ? 8 : 4.5);
  function smother(m, p) {
    const b = m.ball, k = b.owner || b, x = b.x + k.vx * 0.13 - p.x, z = b.z + k.vz * 0.13 - p.z, d = hyp(x, z) || 1, v = clamp(d * 4.6, 5, 9.5);
    p.h = Math.atan2(z, x); act(p, 'smother', 0.85, { vx: x / d * v, vz: z / d * v, hit: false }); m.ev.push({ k: 'slide' });
  }
  function goalie(m, t, dt, poss) {
    const b = m.ball, s = dirOf(t), p = keeper(m, t), c = p && ctlOf(m, p), lv = m.lv[t], gx = -s * m.L / 2;
    if (!p || p.out || p.still) return;
    if (b.owner === p) { if (!c) carrier(m, p, dt); return; }
    if (c && b.target === p) return;
    if (p.act) return;
    const db = hyp(b.x - gx, b.z), area = m.gw / 2 + 3.4, toMe = b.vx * -s;
    const sh = b.shot;
    if (!b.owner && toMe > 6) {
      // Où le ballon va-t-il passer à ma hauteur ?
      const tt = (p.x - b.x) / b.vx;
      if (tt > 0 && tt < 1.1 && (!sh || sh.t > lv.react)) {
        const az = b.curve ? b.curve.az : 0, z = b.z + b.vz * tt + 0.5 * az * tt * tt, y = b.y + b.vy * tt - 0.5 * m.world.g * (b.dip || 1) * tt * tt;
        if (Math.abs(z) < m.gw / 2 + 0.6 && y < m.gh + 0.4) {
          const off = z - p.z;
          if (tt < 0.62 && Math.abs(off) > 0.75) act(p, 'dive', 0.95, { vx: 0, vz: clamp(off / Math.max(0.12, tt), -7.6, 7.6), d: Math.sign(off), top: clamp(y, 0.2, 1.7), stop: Math.max(0.2, tt) });
          else { p.wx = 0; p.wz = clamp(off * 7, -5, 5); }
          return;
        }
      }
    }
    const home = reg(m, b.x, b.z) < 0;
    if (home && !(c && c.fixed) && !b.owner && !sh && db < area + 1.5 && b.y < 2) {
      const i = intercept(m, p), mine = hyp(i.x - p.x, i.z - p.z), o = near(field(m, 1 - t), i.x, i.z).d;
      const d = hyp(b.x - p.x, b.z - p.z);
      if (mine < o + 0.5) { if (o < 2 && d < 2 && b.y < 0.8 && inBox(m, p) && Math.random() < 8 * dt) smother(m, p); else go(m, p, i.x, i.z, true); return; }
    }
    if (c && c.fixed) return; // gardien humain : placement au stick, plongeons assistés
    const o = b.owner, defs = field(m, t).filter(q => (q.x - b.x) * s < 0 && Math.abs(q.z - b.z) < 5).length;
    const rush = (ctlsOf(m, t).some(q => q.rush) && db < Math.min(m.L, 65) * 0.45) || (o && o.team !== t && (db < 6 || (db < 9.5 && defs === 0)));
    if (rush && home && !poss) { const d = hyp(p.x - b.x, p.z - b.z), u = o || b; go(m, p, b.x + u.vx * 0.2, b.z + u.vz * 0.2, true);
      if (o && d < 2.6 && inBox(m, p)) { if (Math.random() < lv.gk * (o.act ? 14 : 6) * dt) smother(m, p); } // un geste le fait plonger trop tôt
      else if (d < 1.5 && !inBox(m, p) && Math.random() < 6 * dt) tackle(m, p, false);
      return;
    }
    const out = clamp(db * 0.16, 0.5, 2.8), l = db || 1;
    go(m, p, gx + (b.x - gx) / l * out, clamp(b.z / l * out, -m.gw / 2 + 0.4, m.gw / 2 - 0.4), false);
  }

  /* ---------- corps ---------- */
  function moveP(m, p, dt) {
    const b = m.ball; if (p.jail) return; // l'assistant s'en occupe
    p.noBall -= dt; p.run -= dt; p.safe -= dt; p.zip -= dt;
    const a = p.act;
    if (a) {
      a.t += dt;
      const k = a.t / a.dur;
      if ((a.k === 'slide' || a.k === 'tackle') && (p.soil = (p.soil || 0) + hyp(p.vx, p.vz) * dt) > 0.8) { p.soil = 0; soil(m, p.x, p.z); }
      if (a.acro) {
        const v = Math.max(0, 1 - (a.t - WIND) * 1.7);
        if (a.t <= WIND + 0.02) { p.vx = a.vx; p.vz = a.vz; } // l'élan mène au point de frappe
        else if (a.k === 'diver' || a.k === 'bike') { const w = (a.k === 'diver' ? 6.5 : 1.4) * v; p.vx = a.u.x * w; p.vz = a.u.z * w; }
        else drive(p, dt, 0.75);
      } else if (a.k === 'smother') { const v = Math.max(0, 1 - k * 1.5); p.vx = a.vx * v; p.vz = a.vz * v; }
      else if (a.k === 'slide') { const v = Math.max(0, 1 - k * 1.05); p.vx = a.vx * v; p.vz = a.vz * v; }
      else if (a.k === 'tackle') { const v = k < 0.55 ? 1 : 0.15; p.vx = a.vx * v; p.vz = a.vz * v; }
      else if (a.k === 'boom') { const v = Math.max(0, 1 - k * 4); p.vx = a.vx * v; p.vz = a.vz * v; }
      else if (a.k === 'fall') { p.vx = a.vx * (1 - k); p.vz = a.vz * (1 - k); }
      else if (a.k === 'dive') { const v = a.t < a.stop ? 1 : Math.max(0, 1 - (a.t - a.stop) * 6); p.vx = 0; p.vz = a.vz * v; p.y = a.top * 0.5 * Math.sin(Math.min(1, a.t / Math.max(0.3, a.stop * 1.6)) * Math.PI); }
      else if (a.k === 'jump' || a.k === 'flip') { drive(p, dt, 1); p.y = a.top * Math.sin(Math.min(1, k) * Math.PI); }
      else if (a.vx !== undefined) { p.vx = a.vx; p.vz = a.vz; }
      else drive(p, dt, k < 0.6 || b.target ? 0.75 : 1); // après un tir, on repart avant la fin du geste
      if (k >= 1) { if (a.k === 'diver' || a.k === 'bike') soil(m, p.x, p.z); p.act = null; p.y = 0; if (a.k === 'dive') p.noBall = Math.max(p.noBall, 0.2); }
    } else drive(p, dt, b.owner === p ? 0.93 : 1);
    if (p.spr && hyp(p.vx, p.vz) > JOG) p.stam = Math.max(0, p.stam - dt * 0.13); else p.stam = Math.min(1, p.stam + dt * 0.09);
    const rx = p.x, rz = p.z; p.x += p.vx * dt; p.z += p.vz * dt;
    // Un tacle glissé, ou un joueur projeté, traverse la clôture
    solid(m, p, 0.3, rx, rz, a && (a.k === 'slide' || a.k === 'boom') && hyp(p.vx, p.vz) > 3 && (m.phase === 'play' || m.party) ? id => { hurt(m, id, 2); return true; } : null);
    if (m.zone && reg(m, p.x, p.z) < 0) for (const sd of [-1, 1]) { // le demi-cercle repousse tout le monde
      const gx = sd * m.L / 2, free = hyp(b.x - gx, b.z) < m.zone && (!b.owner || dirOf(b.owner.team) !== sd), dx = p.x - gx, d = hyp(dx, p.z) || 1;
      if (d < m.zone && !free) { const q = Math.min(m.zone - d, 9 * dt); p.x += (Math.abs(dx) < 0.4 ? Math.sign(-gx) : dx / d) * q; p.z += p.z / d * q; }
    }
    const v = hyp(p.vx, p.vz);
    p.ph += v * dt * 2.1;
    if (!a) {
      let want = null;
      if (p.gk && b.owner !== p) want = Math.atan2(b.z - p.z, b.x - p.x);
      else if (p.jock && b.owner !== p) want = Math.atan2(b.z - p.z, b.x - p.x);
      else if (v > 0.6) want = Math.atan2(p.vz, p.vx);
      if (want !== null) { const e = wrap(want - p.h); p.h = wrap(p.h + clamp(e, -11 * dt, 11 * dt)); }
    }
    p.jock = false;
  }
  function drive(p, dt, k) {
    const dx = p.wx * k - p.vx, dz = p.wz * k - p.vz, d = hyp(dx, dz), a = 60 * dt;
    const f = d > a ? a / d : 1; p.vx += dx * f; p.vz += dz * f;
  }

  function collide(m) {
    const P = m.players;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j]; if (m.slip && m.clock < m.slip.t && (m.slip.a === a.id && m.slip.b === b.id || m.slip.a === b.id && m.slip.b === a.id)) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz);
      if (d < 0.72 && d > 1e-4 && a.y < 0.5 && b.y < 0.5 && !gone(a) && !gone(b)) {
        const o = (0.72 - d) / 2 / d;
        a.x -= dx * o; a.z -= dz * o; b.x += dx * o; b.z += dz * o;
      }
    }
  }

  function contact(m, dt) {
    const b = m.ball, own = b.owner;
    // Gardien couché dans les pieds : le ballon finit dans ses mains
    if (own && !(b.hold > 0)) for (const p of m.players) {
      const a = p.act; if (!a || a.k !== 'smother' || a.hit || own.team === p.team || a.t / a.dur > 0.5) continue;
      if (hyp(p.x + Math.cos(p.h) * 0.6 - b.x, p.z + Math.sin(p.h) * 0.6 - b.z) > 0.85 || b.y > 1) continue;
      a.hit = true; const long = a.dur; a.dur = 1.3; /* battu, il reste au sol */ if (own.safe > 0 || own.act && ['spin', 'cut', 'drag', 'feint', 'step'].includes(own.act.k)) continue; // un geste au bon moment l'élimine
      if (Math.random() > m.lv[p.team].gk * 0.9) continue;
      a.dur = long; const o = own; o.noBall = 0.9; act(o, 'fall', 0.7, { vx: o.vx * 0.6, vz: o.vz * 0.6 });
      m.stats[p.team].tackles++; gain(m, p.team, 0.1); b.last = o; take(m, p); b.hold = 0.01; m.ev.push({ k: 'save' }); return;
    }
    // Tacle sur un adversaire sans ballon : glissé, il éclate en cubes ; debout, il trébuche
    for (const p of m.players) {
      const a = p.act; if (!a || (a.k !== 'tackle' && a.k !== 'slide') || a.foe || a.t / a.dur > 0.75 || !(a.rough || ctlOf(m, p))) continue;
      const slide = a.k === 'slide', fx = p.x + Math.cos(p.h) * 0.45, fz = p.z + Math.sin(p.h) * 0.45;
      const q = m.players.find(o => o.team !== p.team && !o.gk && !o.out && o !== own && !gone(o) && o.y < 0.6 && hyp(o.x - fx, o.z - fz) < (slide ? 1 : 0.75)); if (!q) continue;
      a.foe = true; q.sore = m.clock + 10; if (b.target === q) b.target = null;
      if (slide) boom(m, q, p.h, 3); else { act(q, 'fall', 0.8, { vx: Math.cos(p.h) * 4, vz: Math.sin(p.h) * 4 }); q.noBall = 0.8; }
      m.ev.push({ k: 'trip', id: q.id }); if (slide) foul(m, p, q);
    }
    // Tacles
    for (const p of m.players) {
      const a = p.act;
      if (!a || a.hit || (a.k !== 'tackle' && a.k !== 'slide') || (own && own.team === p.team)) continue;
      const slide = a.k === 'slide', k = a.t / a.dur;
      if (k > (slide ? 0.75 : 0.7) || b.y > 0.9 || b.hold > 0) continue;
      const fx = p.x + Math.cos(p.h) * 0.45, fz = p.z + Math.sin(p.h) * 0.45;
      if (hyp(fx - b.x, fz - b.z) < (slide ? 0.95 : 0.8)) {
        a.hit = true;
        if (own && own.safe > 0) continue;
        if (Math.random() < (ctlOf(m, p) ? 0.97 : slide ? 0.85 : 0.7)) {
          // Par derrière, il prend l'homme avant le ballon
          const dirty = slide && own && Math.cos(own.h - p.h) > 0.6 && (own.x - p.x) * Math.cos(p.h) + (own.z - p.z) * Math.sin(p.h) > 0 && hyp(fx - own.x, fz - own.z) < hyp(fx - b.x, fz - b.z);
          win(m, p, own, slide); if (dirty) foul(m, p, own); return;
        }
      }
    }
    if (own) {
      if (b.hold > 0) return;
      if (own.safe > 0) return;
      const c = ctlOf(m, own), shield = c && c.inp && c.inp.jockey;
      for (const p of m.players) {
        if (p.team === own.team || p.act || p.noBall > 0) continue;
        const d = hyp(p.x - b.x, p.z - b.z);
        if (d < 0.68 && Math.random() < m.lv[p.team].steal * dt * (shield ? 0.3 : 1) * (own.spr ? 1.3 : 1)) { win(m, p, own, false); return; }
      }
      return;
    }
    const v = hyp(b.vx, b.vz, b.vy);
    if (b.shot && b.shot.sup) { // rien n'arrête une super frappe, sauf la cage
      for (const p of m.players) if (p.team !== b.shot.by.team && !gone(p) && b.y < 2.3 && hyp(p.x - b.x, p.z - b.z) < 0.95) boom(m, p, Math.atan2(b.vz, b.vx), 5);
      if (v < 12) b.shot = null;
      return;
    }
    if (strike(m)) return;
    let best = null, bd = 1e9;
    for (const p of m.players) {
      if (p.noBall > 0 || p.jail || p.hang === m.clock) continue;
      const a = p.act;
      if (a && (a.pend || ['fall', 'boom', 'slide', 'tackle', 'bike', 'diver'].includes(a.k))) continue;
      const d = hyp(p.x - b.x, p.z - b.z);
      // Sorti de sa zone, le gardien n'a plus droit aux mains : il contrôle du pied, comme les autres, mais n'arrête pas les tirs
      const home = p.gk && (m.box ? inBox(m, p) : Math.abs(p.x + dirOf(p.team) * m.L / 2) < 6);
      if (p.gk && !home && b.shot && b.shot.by.team !== p.team) continue;
      if (home) {
        const reach = a && a.k === 'dive' ? 1.12 : a && a.k === 'smother' ? 1.05 : 0.82;
        const dy = a && a.k === 'dive' ? Math.abs(b.y - 0.35 - p.y) : 0;
        if (d > reach || b.y > 2.35 || dy > 1.05) continue;
        const sh = b.shot;
        if (sh && sh.by.team !== p.team) {
          if (sh.miss) continue;
          if (sh.roll > m.lv[p.team].gk - Math.max(0, v - 24) * 0.022 - (a ? 0.1 : 0)) { sh.miss = true; continue; }
          m.stats[sh.by.team].on++;
          m.ev.push({ k: 'save' }); gain(m, p.team, 0.08); gain(m, sh.by.team, 0.08);
          if (v > 19 || Math.random() < 0.35) { // repoussé sur le côté
            const s = dirOf(p.team);
            b.shot = null; b.curve = null; b.last = p; p.noBall = 0.45;
            b.vx = s * rnd(3, 7); b.vz = (Math.sign(b.z - p.z) || 1) * rnd(4, 8); b.vy = rnd(1.5, 4);
            return;
          }
        }
        take(m, p); b.hold = 0.01; p.act = a && (a.k === 'dive' || a.k === 'smother') ? a : null; return;
      }
      if (b.y > 2.25 || d > (b.target === p ? 0.95 : 0.74)) continue;
      if (b.shot && b.shot.by.team === p.team && b.shot.t < 0.4) continue;
      if (b.pk === 'self' && b.last === p && b.y > 0.8) continue; // ballon levé pour soi : il le laisse redescendre
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return;
    const p = best, c = ctlOf(m, p), isMe = !!c;
    if (isMe && !c.buf && c.charge && c.charge.k === 'pass') { c.buf = { k: 'pass', ...loaded(c), aim: null, mod: c.charge.mod }; const l = hyp(c.inp.mx, c.inp.mz); if (l > 0.25) c.buf.aim = { x: c.inp.mx / l, z: c.inp.mz / l }; c.charge = null; c.dead.pass = true; } // bouton encore tenu : la remise part en une touche
    if (isMe && c.buf) {
      if (b.target === p) { m.stats[p.team].ok++; gain(m, p.team, 0.06); } const cmd = c.buf; c.buf = null;
      if (cmd.k !== 'shoot' && b.last && b.last !== p && b.last.team === p.team) style(m, p, 'Une touche', 0.04);
      play(m, p, cmd, true); return;
    }
    if (b.slam > 0.1 && b.target === p && Math.random() < 0.15 + b.slam) { // passe trop forte : contrôle raté, le ballon lui échappe
      const a = Math.atan2(b.vz, b.vx) + rnd(-0.8, 0.8), u = 5 + b.slam * 4; b.slam = 0; b.vx = Math.cos(a) * u; b.vz = Math.sin(a) * u; b.vy = rnd(1, 2.5); p.noBall = 0.25; m.ev.push({ k: 'kick', p: 0.2 }); return;
    }
    const gd = hyp(dirOf(p.team) * m.L / 2 - p.x, p.z);
    if (!isMe && b.y > 0.6 && gd < 9 && b.last && b.last.team === p.team && b.fate < 0.75) { shoot(m, p, rnd(0.3, 0.7), null, null, true); return; }
    if (v > 17 && b.target !== p) { // trop fort : contré
      if (!(b.last && b.last.team !== p.team)) return;
      if (b.shot && v > 21 && b.y > 0.5) boom(m, p, Math.atan2(b.vz, b.vx), 3); // frappe prise de plein fouet
      b.vx *= -0.25; b.vz = b.vz * 0.4 + rnd(-4, 4); b.vy = rnd(1, 4); b.shot = null; b.curve = null; b.target = null; b.last = p; p.noBall = Math.max(p.noBall, 0.2);
      m.ev.push({ k: 'kick', p: 0.3 }); return;
    }
    if (b.y > 1.5) act(p, 'head', 0.3);
    take(m, p);
    m.ev.push({ k: 'touch' });
  }

  function carry(m, dt) {
    const b = m.ball, p = b.owner; if (!p) return;
    const v = hyp(p.vx, p.vz);
    if (b.hold > 0) { b.hold += dt; b.x = p.x + Math.cos(p.h) * 0.35; b.z = p.z + Math.sin(p.h) * 0.35; b.y = p.y + 1.05; return; }
    const reach = 0.46 + (p.spr ? 0.42 : 0.16) * (0.5 + 0.5 * Math.sin(p.ph * 1.0)) * clamp(v / 5, 0, 1);
    const k = 1 - Math.exp(-dt * 20), tx = p.x + Math.cos(p.h) * reach, tz = p.z + Math.sin(p.h) * reach;
    const ox = b.x, oz = b.z;
    b.x += (tx - b.x) * k + p.vx * dt * (1 - k); b.z += (tz - b.z) * k + p.vz * dt * (1 - k);
    solid(m, b, R, p.x, p.z);
    b.vx = (b.x - ox) / dt; b.vz = (b.z - oz) / dt;
    b.y += (R - b.y) * k; b.vy = 0;
  }

  // Caisses, bancs et drapeaux renversés par le ballon ou par un joueur lancé
  function decor(m) {
    const b = m.ball;
    m.props.forEach((q, i) => {
      if (broke(m, 400 + i)) return;
      if (b.y < 1.2 && hyp(b.x - q.x, b.z - q.z) < 0.6 && hyp(b.vx, b.vz) > 4) { hurt(m, 400 + i, 2); if (!b.owner) { b.vx *= 0.6; b.vz *= 0.6; } }
      else if (m.players.some(p => !p.jail && hyp(p.x - q.x, p.z - q.z) < 0.6 && hyp(p.vx, p.vz) > 2.5)) hurt(m, 400 + i, 2);
    });
  }

  // Après un but de son équipe, chacun garde son joueur : courir, sauter, glisser, danser, casser le décor
  const PARTY = 7;
  const fetes = m => m.party > 0 ? m.ctrl.filter(c => c && c.t === m.goalTeam && !m.players[c.pid].jail) : [];
  function celebrate(m, c, inp, dt) {
    const p = m.players[c.pid], mag = hyp(inp.mx, inp.mz), edge = k => inp[k] && !c.prev[k];
    p.spr = inp.sprint && mag > 0.3;
    const v = p.spr ? sprintOf(p) : JOG; p.wx = inp.mx * v; p.wz = inp.mz * v;
    if (!p.act && m.pt > 0.3) {
      if (edge('shoot')) { const run = hyp(p.vx, p.vz) > 5; act(p, run ? 'flip' : 'jump', run ? 0.8 : 0.6, { top: run ? 0.7 : 1 }); p.dance = 0; } // lancé, le saut devient un salto
      else if (edge('lob')) { if (mag > 0.25) p.h = Math.atan2(inp.mz, inp.mx); act(p, 'slide', 0.85, { vx: Math.cos(p.h) * 11.5, vz: Math.sin(p.h) * 11.5, hit: true }); m.ev.push({ k: 'slide' }); p.dance = 0; }
      else if (edge('thru')) { p.dance = p.dance ? p.dance % 8 + 1 : m.celes[p.id] || 1; p.since = m.pt; }
    }
    if (edge('pass') && m.pt > 1) m.party = 0;
    c.charge = c.buf = null; c.prev = { ...inp };
  }

  function goal(m) {
    const b = m.ball, t = b.x > 0 ? 0 : 1, by = b.shot ? b.shot.by : b.last;
    m.score[t]++; if (b.shot && b.shot.by.team === t) m.stats[t].on++;
    if (b.shot && b.shot.sup) { smash(m, Math.sign(b.x) * (m.L / 2 + NET), b.y, b.z); smash(m, Math.sign(b.x) * m.L / 2, m.gh, b.z); }
    gain(m, 1 - t, 0.2);
    m.phase = 'goal'; m.pt = 0; m.goalTeam = t;
    const hero = by && by.team === t ? by : near(field(m, t), b.x, b.z).p || m.players.find(p => p.team === t);
    m.lastScorer = { team: t, num: hero.num, own: !!by && by.team !== t, id: hero.id };
    for (const p of m.players) { p.wx = p.wz = 0; if (p.team === t && !p.gk && !p.jail && (p === hero || !gone(p))) p.act = null; }
    const own = m.ctrl.filter(c => c && c.t === t); m.party = own.length ? PARTY : 0;
    if (own.length === 1 && !own[0].fixed && !hero.gk && !hero.jail) own[0].pid = hero.id; // c'est le buteur qu'on fait fêter
    m.ev.push({ k: 'goal', team: t, how: b.shot && b.shot.by === hero && b.shot.g || undefined, list: m.chain[t].length > 1 ? m.chain[t].slice(-4) : undefined }); litter(m, t, 3);
  }

  function step(m, inputs = []) {
    const dt = DT, b = m.ball;
    if (!m.open) { m.open = true; for (const t of [0, 1]) litter(m, t, 2); if (m.entry) m.ev.push({ k: 'entry' }); }
    if (m.phase === 'entry') { m.pt += dt; entering(m, dt); return; }
    m.clock += dt; m.pt += dt; crew(m, dt); referee(m, dt); police(m, dt);
    if (m.phase === 'over') { for (const p of m.players) { p.wx = p.wz = 0; moveP(m, p, dt); } if (!b.owner) stepBall(m, b, dt, true); else carry(m, dt); return; }
    if (m.phase === 'kickoff') {
      for (const p of m.players) { p.wx = p.wz = 0; }
      carry(m, dt);
      if (m.pt > (m.fair && !m.entry && m.clock < 3 ? 2.2 : 0.9)) { m.phase = 'play'; m.pt = 0; m.ev.push({ k: 'whistle' }); }
      return;
    }
    if (m.phase === 'goal') {
      const F = fetes(m), h = m.players[F.length && !F.some(c => c.pid === m.lastScorer.id) ? F[0].pid : m.lastScorer.id], s = dirOf(m.goalTeam);
      if (m.pt > PARTY) m.party = 0;
      m.ctrl.forEach((c, i) => { if (F.includes(c)) celebrate(m, c, inputs[i] || emptyInput(), dt); });
      for (const p of m.players) {
        if (p.jail) continue;
        if (F.some(c => c.pid === p.id)) { p.cele = !!p.dance; moveP(m, p, dt); continue; }
        p.wx = p.wz = 0;
        if (p.team === m.goalTeam && !p.gk) {
          if (p === h) go(m, p, s * (m.L / 2 - 3), (h.z >= 0 ? 1 : -1) * (m.W / 2 - 2), true);
          else { // les autres le rejoignent, puis restent en place face à lui
            const x = h.x - s * (0.9 + p.slot * 0.4), z = h.z + (p.slot % 5 - 1.5) * 0.9;
            if (hyp(x - p.x, z - p.z) > 0.6) go(m, p, x, z, true); else p.h = wrap(p.h + clamp(wrap(Math.atan2(h.z - p.z, h.x - p.x) - p.h), -8 * dt, 8 * dt));
          }
          p.cele = true;
        }
        moveP(m, p, dt);
      }
      collide(m); for (const p of m.players) if (!p.jail) solid(m, p, 0.3, p.x, p.z);
      if (m.party) decor(m);
      stepBall(m, b, dt, false); b.net = true;
      return;
    }
    m.time -= dt;
    if (b.shot) b.shot.t += dt;
    if (b.bank) b.bt = (b.bt || 0) + dt;
    if (b.target) { b.tt += dt; if (b.tt > 3.6) b.target = null; }
    if (b.owner) m.stats[b.owner.team].poss += dt;
    predict(m);
    for (let t = 0; t < 2; t++) {
      m.ctrl.forEach((c, i) => { if (c && c.t === t) human(m, c, c.inp = inputs[i] || emptyInput(), dt); });
      teamAI(m, t, dt);
    }
    acro(m);
    for (const p of m.players) moveP(m, p, dt);
    collide(m); for (const p of m.players) if (!p.jail) solid(m, p, 0.3, p.x, p.z);
    if (b.owner) carry(m, dt); else { const ox = b.x, oz = b.z; stepBall(m, b, dt, true); bump(m, ox, oz); }
    if (b.net) { goal(m); return; }
    decor(m);
    // Ballon oublié derrière la clôture : il revient sur le terrain
    m.lost = !b.owner && reg(m, b.x, b.z) >= 0 ? (m.lost || 0) + dt : 0;
    if (m.lost > 7) { m.lost = 0; release(m, m.players[b.last ? b.last.id : 0]); b.x = clamp(b.x, -m.L / 2 + 3, m.L / 2 - 3); b.z = clamp(b.z, -m.W / 2 + 3, m.W / 2 - 3); b.y = 4; b.vx = b.vz = b.vy = 0; }
    contact(m, dt);
    if (m.time <= 0) {
      m.time = 0;
      if (m.score[0] !== m.score[1]) { if (!b.shot) { m.phase = 'over'; m.pt = 0; m.ev.push({ k: 'end' }); litter(m, m.score[0] > m.score[1] ? 0 : 1, 3); } }
      else if (!m.gold) { m.gold = true; m.ev.push({ k: 'gold' }); }
    }
  }

  // À appeler quand la célébration (et le ralenti) sont terminés
  function resume(m) {
    m.party = 0; for (const p of m.players) { p.cele = false; p.dance = 0; p.since = 0; }
    if (m.time <= 0 && m.score[0] !== m.score[1]) { m.phase = 'over'; m.pt = 0; m.ev.push({ k: 'end' }); litter(m, m.score[0] > m.score[1] ? 0 : 1, 3); }
    else kickoff(m, 1 - m.goalTeam);
  }

  // Un invité reprend le match de l'hôte parti : tout ce que l'image montrait devient l'état du jeu.
  // v et u : les deux dernières photos reçues, w leur heure ; level, stats et clock viennent de l'ancien hôte
  function adopt(m, v, u, { level = 1, stats, clock = 10, humans = [] }) {
    const b = m.ball, own = b.owner; m.open = true; m.clock = clock; if (stats) m.stats = stats; m.lv = [0, 1].map(t => humans.includes(t) ? (m.n > 5 ? SQUAD : MATE) : LEVELS[level] || LEVELS[1]);
    for (const c of m.ctrl) if (c) Object.assign(c, { charge: null, buf: null, prev: {}, dead: {}, press: false });
    if (m.phase === 'entry') { skip(m); return; }
    const dt = u && v.w > u.w ? Math.max(0.02, (v.w - u.w) / 1000) : 0, sp = (a, c) => dt ? clamp((a - c) / dt, -30, 30) : 0;
    v.p.forEach((q, i) => { const p = m.players[i]; Object.assign(p, { x: q.x, y: 0, z: q.z, h: q.h, ph: q.ph, vx: Math.cos(q.h) * q.v, vz: Math.sin(q.h) * q.v, wx: 0, wz: 0, act: null, noBall: 0 }); });
    v.s.forEach((q, i) => { if (m.crew[i]) Object.assign(m.crew[i], { x: q.x, z: q.z, h: q.h }); }); if (m.ref && v.r) Object.assign(m.ref, { x: v.r.x, z: v.r.z, h: v.r.h });
    // Prisonniers : la peine continue là où elle en était. Un joueur qu'on emmenait est déjà dans sa prison
    if (m.cop && v.k) Object.assign(m.cop, { x: v.k.x, z: v.k.z, h: v.k.h });
    for (const p of m.players) if (p.jail) { if (p.jail.st === 'back') { p.jail = null; p.x = clamp(p.x, -m.L / 2 + 1, m.L / 2 - 1); p.z = -m.W / 2 + 1; continue; } p.jail.st = 'cell'; Object.assign(p, cell(m, p), { vx: 0, vz: 0 }); act(p, 'cell', 1e9); }
    if (m.phase === 'goal') { resume(m); return; } if (m.phase === 'kickoff') { kickoff(m, own ? own.team : 0); return; }
    Object.assign(b, { x: v.b.x, y: Math.max(R, v.b.y), z: v.b.z, target: null, shot: null, curve: null, net: false, hold: 0, owner: own, last: own, vx: 0, vy: 0, vz: 0 });
    if (!own && u) Object.assign(b, { vx: sp(v.b.x, u.b.x), vy: sp(v.b.y, u.b.y), vz: sp(v.b.z, u.b.z) });
  }

  // Photo de l'instant, seule chose que lit le rendu (et le ralenti)
  function view(m) {
    const b = m.ball;
    return {
      b: { x: b.x, y: b.y, z: b.z, f: b.shot && b.shot.sup ? 1 : !b.owner && hyp(b.vx, b.vz) > 19 ? 2 : 0 },
      p: m.players.map(p => ({
        x: p.x, y: p.y, z: p.z, h: p.h, v: hyp(p.vx, p.vz), ph: p.ph,
        a: p.out ? null : p.act ? p.act.k : p.run > 0 && m.phase === 'play' && b.owner && b.owner !== p && b.owner.team === p.team && !p.gk || p.wave ? 'call' : p.cele && m.pt > 0.5 ? 'cele' : b.owner === p && b.hold > 0 ? 'hold' : null,
        t: p.act ? p.act.t / p.act.dur : p.cele ? Math.max(0, m.pt - (p.since || 0.5)) : m.pt, c: p.id % 5, d: p.act ? p.act.d || 1 : p.dance || m.celes[p.id] || 1 + (p.id * 7 + 3) % 5
      })),
      s: m.crew.map(w => ({ x: w.x, y: w.y, z: w.z, h: w.h, v: hyp(w.vx, w.vz), ph: w.ph, a: w.act ? w.act.k : w.st === 'flee' ? 'panic' : w.st === 'work' && w.sweep ? 'sweep' : null, t: w.act ? w.act.t / w.act.dur : 0, d: w.act ? w.act.d || 1 : 1 })),
      r: m.ref && { x: m.ref.x, y: 0, z: m.ref.z, h: m.ref.h, v: hyp(m.ref.vx, m.ref.vz), ph: m.ref.ph, a: m.ref.act ? 'boom' : m.ref.hold ? 'hold' : signal(m), t: m.ref.act ? m.ref.act.t / m.ref.act.dur : 0, d: m.ref.act ? m.ref.act.d : 1 },
      k: m.cop && { x: m.cop.x, y: m.cop.y, z: m.cop.z, h: m.cop.h, v: hyp(m.cop.vx, m.cop.vz), ph: m.cop.ph, a: m.players.some(p => p.jail && p.jail.st === 'walk') ? 'push' : null, t: 0, d: 1 }
    };
  }

  // Déplacement seul d'un joueur, pour l'anticiper sur l'écran d'un joueur connecté à distance
  function glide(q, inp, stam, dt = DT) {
    const v = inp.jockey ? 3.9 : inp.sprint && hyp(inp.mx, inp.mz) > 0.3 ? sprintOf({ stam }) : JOG;
    q.wx = inp.mx * v; q.wz = inp.mz * v; drive(q, dt, q.ball ? 0.93 : 1); q.x += q.vx * dt; q.z += q.vz * dt;
  }

  return { NIGHT, CELL, SHAPES, DT, R, CHARGE, RED, NET, SIZES, glide, create, adopt, bench, stage, skip, OUT, TH, panel, panelAt, reg, step, resume, view, emptyInput, clamp, wrap };
})();
if (typeof module !== 'undefined') module.exports = Sim;
