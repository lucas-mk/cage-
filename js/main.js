(() => {
  const $ = id => document.getElementById(id), clamp = Sim.clamp, body = document.body;
  const TEAMS = Teams.LIST;
  // Couleur au sol de chaque joueur de cet écran, reprise sur son téléphone
  const HUES = ['#ffd046', '#39e0ff', '#ff7ad9', '#8df0a0', '#ffa24d', '#b79bff', '#ffffff', '#ff6257', '#5b8cff'];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const opt = Object.assign({ n: 5, vs: 0, min: 3, team: 0, rival: -1, aid: true, mute: false, chants: true, music: true, name: '', place: 0, mini: 0, law: 1, cup: 0, best: 0, solo: 0, fill: 0, look: null, drills: {} }, (() => { try { return JSON.parse(localStorage.getItem('cage-options')) || {}; } catch (e) { return {}; } })());
  // Réglages d'avant le retrait des clubs : ils occupaient les rangs 0 à 5, avant les sélections
  if (!opt.nat) { opt.team = opt.team > 5 ? opt.team - 6 : 0; opt.rival = opt.rival > 5 ? opt.rival - 6 : -1; opt.nat = 1; }
  if (!TEAMS[opt.team]) opt.team = 0; if (!TEAMS[opt.rival]) opt.rival = -1;
  if (opt.vs === 3) opt.vs = 1; // ancien réglage « 2 joueurs »
  let ownOpt = null; // mes réglages, mis de côté quand je reprends le match d'un autre
  const save = () => { try { localStorage.setItem('cage-options', JSON.stringify(ownOpt ? { ...opt, ...ownOpt } : opt)); } catch (e) { /* stockage indisponible */ } };

  opt.look = Kit.cleanLook(opt.look || { sk: 0, hs: 4, hc: 4, ac: 0, bt: 3, ce: 0, nb: 10 });

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { $('device').textContent = 'Ce navigateur bloque la 3D (WebGL). Active l’accélération matérielle dans ses réglages, puis recharge la page.'; $('play').disabled = true; return; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const lite = matchMedia('(pointer:coarse) and (hover:none)').matches, half = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  let ratio = Math.min(devicePixelRatio || 1, lite ? 1.6 : 2);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.5, 220);
  // mode : demo (derrière les menus), local, host (en ligne, le match tourne ici), guest (en ligne, le match tourne chez l'hôte)
  let cup = null; // tournoi en cours, chez l'hôte ou en local
  const me0 = { team: 0, on: true }, sides = () => opt.cup && !opt.solo ? 4 : 2;
  let mode = 'demo', scene, st, actors = [], sweepers = [], ref = null, cop = null, marks = [], tags = [], callers = [], m, kit, names = [], mine = [], hands = [], devs = [], wait = [], prev, cur, ring = [], replay = null;
  let hype = 0, shake = 0, acc = 0, time = 0, screen = 'menu', back = 'menu', says = {}, emos = {}, looks = {}, place = 0, bannerT = 0, padKey = '', gaugeKey = '', stop = 0, punch = 0, aimRing = null, drill = null, spots = null, coachKey = '', jailKey = '';
  const look = new THREE.Vector3(), eye = new THREE.Vector3(0, 9, 30), v3 = new THREE.Vector3();
  const online = () => mode === 'host' || mode === 'guest';

  // L'adversaire choisi au réglage, sinon un tirage au sort
  const pickRival = () => opt.rival >= 0 && opt.rival !== opt.team ? opt.rival : Teams.rival(opt.team);
  // o : humains (équipe de chacun), noms, couleurs, « mine », les joueurs de cet écran, et « hands », ceux tenus par cet ordinateur (les autres jouent au téléphone)
  // set : décor et joueurs déjà préparés, sinon ils le sont ici d'un seul coup
  function newMatch(o, set) {
    drop(); if (!set) { set = {}; const g = prepare(o, set); while (!g.next().done); }
    mode = o.mode; place = set.place; emos = {}; kit = set.kit; names = o.names || []; mine = o.mine || []; hands = o.hands || mine; devs = o.devs || []; wait = hands.map(() => null); body.classList.toggle('watch', !hands.length);
    m = set.m; for (const g of Net.guests) g.hit = 0;
    drill = set.drill; body.classList.toggle('train', !!drill); coachKey = ''; $('quit').textContent = drill ? 'Quitter l’entraînement' : 'Quitter le match'; looks = set.looks;
    $('emos').textContent = ''; padKey = gaugeKey = ''; body.classList.remove('ready'); ring = []; replay = null; body.classList.remove('replay'); acc = 0; walkIn = false; body.classList.remove('entry'); says = {}; $('skip').style.display = 'none'; $('banner').classList.remove('on'); prev = cur = Sim.view(m); hud(); dress(set); if (mode !== 'demo' && !drill) Chants.load(kit.map(k => k.n));
  }
  // Prépare un match sans toucher à celui qui est à l'écran : règles, décor, joueurs. Chaque « yield » permet de laisser passer une image
  function* prepare(o, set, wait) {
    const place = set.place = clamp(o.place | 0, 0, Sim.NIGHT), kit = set.kit = Teams.dress(o.kits), looks = set.looks = {};
    const m = set.m = Sim.create({ n: o.n, minutes: o.minutes, level: o.level, humans: o.humans, place, mini: !!o.mini, law: !!o.law, solo: !!o.solo, own: !!o.own, drill: o.drill !== undefined, entry: o.mode !== 'demo' && o.drill === undefined }); m.all = m.ctrl.slice();
    set.drill = o.drill === undefined ? null : Drills.create(m, o.drill);
    // Le personnage de chaque humain prend la place d'un joueur ; seul dans son équipe, tous fêtent les buts à sa façon
    (o.looks || []).forEach((l, i) => { const c = m.ctrl[i]; if (!l || !c) return; l = Kit.cleanLook(l); if (c.fixed || o.drill !== undefined) { looks[c.star] = l; m.players[c.star].num = l.nb; m.players[c.star].own = true; } for (const p of m.players) if (p.id === c.star || (!c.fixed && p.team === c.t && !p.gk)) m.celes[p.id] = l.ce + 1; });
    // Sélections : les joueurs de 1998, sauf à la place d'un personnage. Celui qui dirige toute l'équipe les garde tous, sauf à l'entraînement
    kit.forEach((k, t) => { const l = Teams.lineup(k, m.n, m.mini); m.players.filter(p => p.team === t).forEach((p, i) => { if (p.own) return; p.nick = l[i].nick; p.num = l[i].num; looks[p.id] = l[i].look; }); });
    yield; const scene = set.scene = new THREE.Scene(), st = set.st = yield* Voxel.build(scene, m, { lite, half, place, calm, kit });
    set.actors = []; for (const p of m.players) { yield; set.actors.push(st.player(p.team, kit[p.team], p.gk ? 0 : p.slot + 1, p.gk, p.num, looks[p.id])); }
    set.sweepers = []; for (let i = 0; i < m.crew.length; i++) { yield; set.sweepers.push(st.crew(i)); }
    yield; set.ref = m.ref && st.referee(); yield; set.cop = m.cop && st.helper(); yield;
    set.logo = null; if (o.mode === 'demo') { const l = set.logo = st.title(); scene.add(l.g); l.g.position.set(0, 0, m.W / 2 + 2.2); yield; hero(l, st); yield; }
    yield* st.warm(renderer, cam, wait);
  }
  const fmtOf = v => Sim.SIZES[v] && v > 2 ? +v : 5; // format reçu d'ailleurs : 3, 4, 5 ou 11 joueurs
  const demoOf = () => ({ mode: 'demo', n: opt.n, minutes: 60, level: 1, humans: [], kits: [opt.team, pickRival()], place: opt.place, mini: opt.mini, looks: [] });
  const demo = () => { dirty = true; newMatch(demoOf()); };
  // Au réglage du match, le nouveau décor se prépare par petits bouts entre deux images, derrière l'ancien qui continue de vivre, puis le remplace d'un coup. Un autre réglage entre-temps recommence tout
  let redress = 0, prep = null; const soon = () => { drop(); redress = setTimeout(() => { if (mode !== 'demo') return; const o = demoOf(), set = {}; prep = { o, set, run: prepare(o, set, true) }; }, 120); };
  function drop() { clearTimeout(redress); if (prep) scrap(prep.set); prep = null; }
  function advance(dt) { // environ un tiers du temps d'une image
    if (!prep) return; const end = performance.now() + clamp(dt * 300, 4, 40); let q; do q = prep.run.next(); while (!q.done && q.value !== 'wait' && performance.now() < end);
    if (q.done) { const { o, set } = prep; prep = null; dirty = true; newMatch(o, set); }
  }
  const paint = () => st.post(renderer, scene, cam);
  function scrap({ scene, st }) {
    if (st) st.dispose();
    if (scene) scene.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const k of [].concat(o.material || [])) { if (k.map) k.map.dispose(); k.dispose(); } if (o.shadow && o.shadow.map) o.shadow.map.dispose(); if (o.isInstancedMesh) o.dispose(); });
  }
  function dress(set) {
    scrap({ scene, st }); // après la préparation du nouveau : la carte graphique garde ainsi les programmes communs aux deux
    ({ scene, st, actors, sweepers, ref, cop, logo } = set); jailKey = '-'; if (logo && logo.look !== JSON.stringify(opt.look)) hero();
    const T = THREE, flat = (g, c, y) => { const r = new T.Mesh(g, new T.MeshBasicMaterial({ color: c })); r.rotation.x = -Math.PI / 2; r.position.y = y; return r; };
    marks = m.ctrl.map((c, i) => {
      const me = mine.indexOf(i), g = new T.Group(), w = me >= 0;
      g.add(flat(new T.RingGeometry(w ? 0.5 : 0.56, w ? 0.76 : 0.7, 4, 1, Math.PI / 4), '#16264a', 0.055), flat(new T.RingGeometry(w ? 0.55 : 0.6, w ? 0.71 : 0.66, 4, 1, Math.PI / 4), w ? HUES[me % HUES.length] : kit[c.t].c, 0.065));
      g.visible = false; scene.add(g); return g;
    });
    // Sous le partenaire qui recevra la passe
    aimRing = new T.Group(); aimRing.add(flat(new T.RingGeometry(0.42, 0.62, 4, 1), '#16264a', 0.05), flat(new T.RingGeometry(0.46, 0.58, 4, 1), '#ffffff', 0.06)); aimRing.visible = false; scene.add(aimRing);
    // Entraînement : la ligne à ne pas dépasser et le cercle à rejoindre
    spots = null; if (drill) {
      const bar = (w, c, y) => flat(new T.PlaneGeometry(w, m.W - 1), c, y), ring = (a, b, c, y) => flat(new T.RingGeometry(a, b, 40), c, y);
      spots = { line: new T.Group(), zone: new T.Group() }; spots.line.add(bar(0.34, '#16264a', 0.05), bar(0.2, '#ffd046', 0.06)); spots.zone.add(ring(0.84, 1, '#16264a', 0.05), ring(0.87, 0.97, '#ffd046', 0.06)); scene.add(spots.line, spots.zone);
    }
    $('tags').textContent = '';
    callers = [0, 1].map(() => { const e = document.createElement('div'); e.className = 'tag other'; e.innerHTML = '<span></span>'; e.style.display = 'none'; $('tags').append(e); return e; });
    tags = m.ctrl.map((c, i) => { const e = document.createElement('div'); e.className = 'tag' + (mine.includes(i) ? '' : ' other'); e.innerHTML = '<span></span><div class="pow"><i></i></div><div class="sta"><i></i></div>'; e.style.display = 'none'; $('tags').append(e); return e; });
  }

  /* ---------- accueil : le titre en cubes, avec le personnage du joueur dessus ---------- */
  let logo = null, up = 0, cheer = 0, homeSel = 'play', column = 0;
  const home = () => screen === 'menu' || (screen === 'help' && back === 'menu');
  function hero(l = logo, s = st) {
    if (!l) return; if (l.top) { free(l.top); l.g.remove(l.top); }
    l.top = new THREE.Group(); l.g.add(l.top); l.look = JSON.stringify(opt.look); l.hero = s.player(0, TEAMS[opt.team], 0, false, opt.look.nb, opt.look, l.top);
  }
  // Les lettres sortent du sol une à une à l'accueil, et y retournent quand on le quitte
  function drawLogo(dt) {
    up = calm ? +home() : clamp(up + (home() ? dt : -dt * 2.5), 0, 1.3); logo.g.visible = up > 0; if (!up) return;
    const rise = k => { const t = clamp(k, 0, 1) - 1; return calm ? 0 : (2.4 * t * t * t + 1.4 * t * t) * 4.6; };
    logo.letters.forEach((l, i) => { l.position.y = rise((up - i * 0.06) / 0.5); }); logo.top.position.y = rise((up - 0.8) / 0.5);
    if ((cheer -= dt) < -5 && !calm) cheer = 2.4;
    st.pose(logo.hero, { x: logo.stand.x, y: logo.stand.y, z: 0, h: Math.PI / 2 + 0.15 + Math.sin(time * 0.6) * 0.35, v: 0, ph: 0, a: cheer > 0 ? 'cele' : null, t: 2.4 - cheer, d: opt.look.ce + 1 }, time);
  }

  /* ---------- interface ---------- */
  // Rubriques d'un écran ; L1 et R1 passent de l'une à l'autre
  const tabs = { perso: { at: 0, id: 't-' }, help: { at: 0, id: 'h-' } };
  function openTab(s, i, focus = true) {
    const q = tabs[s]; q.at = (i + 3) % 3; $(s).scrollTop = 0;
    for (let t = 0; t < 3; t++) { const b = $(q.id + t), on = t === q.at; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (s === 'perso') $('tab-' + t).hidden = !on; }
    if (s === 'help') { drawCmds(); $('help').querySelector('.scroll').scrollTop = 0; $('cmdBox').setAttribute('aria-labelledby', q.id + q.at); }
    if (focus) $(q.id + q.at).focus({ preventScroll: true });
  }
  for (const s in tabs) for (let t = 0; t < 3; t++) $(tabs[s].id + t).onclick = () => openTab(s, t);
  // Aide en bas des menus : ce que font les boutons de l'appareil utilisé, sur cet écran
  let hintKey = '';
  function hints() {
    const l = Input.labels(), a = document.activeElement, on = screen !== 'play' && !Touch.on, out = [];
    if (on) {
      const back = sure ? 'Rester' : { menu: '', pause: 'Reprendre', lobby: 'Quitter', cup: 'Quitter', sides: Net.role === 'guest' ? '' : 'Retour' }[screen];
      if (!sure && (steps[a.id] || screen === 'sides')) out.push([['◀', '▶'], screen === 'sides' ? 'Changer de côté' : 'Changer']);
      if (!sure && tabs[screen]) out.push([l.pad ? [l.l1, l.r1] : ['◀', '▶'], 'Rubrique']);
      if (screen === 'help' && !sure) out.push([['▲', '▼'], 'Défiler']); else if (screen !== 'sides' || Net.role !== 'guest') out.push([[l.pad ? l.pass : 'Entrée'], 'Valider']);
      if (back !== '') out.push([[l.pad ? l.shoot : 'Échap'], back || 'Retour']);
    }
    const key = JSON.stringify(out); if (key === hintKey) return; hintKey = key; const box = $('hints'); box.textContent = '';
    for (const [keys, t] of out) { const e = document.createElement('span'); for (const k of keys) { const b = document.createElement('kbd'); b.textContent = k; e.append(b); } e.append(t); box.append(e); }
  }
  // Question avant de quitter ce qui serait perdu. Elle se pose par-dessus l'écran, qui reste en place dessous
  let sure = null, shownAt = 0;
  function ask(title, text, yes) {
    if (sure) return; sure = { yes, from: document.activeElement }; $('sureTitle').textContent = title; $('sureText').textContent = text;
    $('sure').hidden = false; $(screen).inert = true; $('sureNo').focus({ preventScroll: true });
  }
  function unask() { if (!sure) return; const f = sure.from; sure = null; $('sure').hidden = true; $(screen).inert = false; if (f && f.focus) f.focus({ preventScroll: true }); }
  $('sureNo').onclick = () => unask(); $('sureYes').onclick = () => { const f = sure.yes; unask(); f(); };
  function show(s) {
    if (screen === 'menu' && $('menu').contains(document.activeElement)) homeSel = document.activeElement.id;
    unask(); shownAt = performance.now(); screen = s; body.dataset.screen = s; size(); Touch.reset(); if (tabs[s]) openTab(s, tabs[s].at, false);
    const f = { menu: homeSel, setup: 'go', mode: opt.solo ? 'modeSolo' : 'modeDuel', sides: Net.role === 'guest' ? '' : 'sidesGo', perso: 't-' + tabs.perso.at, train: 'dr' + (drill ? drill.i : Math.max(0, Drills.LIST.findIndex(x => !opt.drills[x.id]))), pause: 'resume', help: 'h-' + tabs.help.at, end: $('again').hidden ? 'toMenu' : 'again', online: 'create', cup: $('cupGo').hidden ? 'cupQuit' : 'cupGo', lobby: Net.role === 'guest' ? (['l-side', 'l-team'].find(id => !$(id).hidden && steps[id].open()) || 'leave') : 'launch' }[s];
    if (f) $(f).focus({ preventScroll: true }); else if (document.activeElement) document.activeElement.blur();
  }
  const steps = {}, syncs = [], sync = () => syncs.forEach(f => f());
  // Au salon, l'invité voit les réglages de l'hôte sans pouvoir y toucher
  const guest = () => Net.role === 'guest', cfg = k => guest() && room && room.set ? room.set[k] : opt[k];
  const shown = () => guest() && room && room.set ? { ...room.set, team: room.solo ? room.set.team : myPick() } : opt;
  function choices(id, list, key, after, get = () => opt[key]) {
    const el = $(id);
    el.innerHTML = list.map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('');
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; opt[key] = +b.dataset.v; sync(); save(); Audio2.play({ k: 'ui' }); after(); });
    syncs.push(() => el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === get())));
  }
  // Réglage sur une ligne : gauche et droite changent la valeur
  function stepper(id, label, list, key, after, allowed = () => true, src = () => opt, put = v => { src()[key] = v; }) {
    const el = $(id); el.classList.add('brick', 'step'); el.tabIndex = 0; el.setAttribute('role', 'spinbutton'); el.setAttribute('aria-label', label);
    el.innerHTML = `<span>${label}</span><button tabindex="-1" data-d="-1" aria-label="${label}, choix précédent"></button><output></output><button tabindex="-1" data-d="1" aria-label="${label}, choix suivant"></button>`;
    const open = () => el.getAttribute('aria-disabled') !== 'true';
    const turn = d => {
      if (!open()) return; const l = list.filter(q => allowed(q[0])), i = l.findIndex(q => q[0] === src()[key]); put(l[(Math.max(i, 0) + d + l.length) % l.length][0]);
      sync(); save(); Audio2.play({ k: 'ui' }); after();
      if (!calm) el.querySelector(`[data-d="${d}"]`).animate([{ transform: `translateX(${d * 6}px)` }, { transform: 'none' }], 140);
    };
    el.addEventListener('click', e => { const b = e.target.closest('button'); el.focus({ preventScroll: true }); turn(b ? +b.dataset.d : 1); }); steps[id] = turn; turn.open = open;
    syncs.push(() => { const i = Math.max(0, list.findIndex(q => q[0] === src()[key])); el.querySelector('output').textContent = list[i][1]; el.setAttribute('aria-valuenow', i + 1); el.setAttribute('aria-valuemin', 1); el.setAttribute('aria-valuemax', list.length); el.setAttribute('aria-valuetext', list[i][1]); });
  }
  const NS = [[3, '3 contre 3'], [4, '4 contre 4'], [5, '5 contre 5'], [11, '11 contre 11']], MINS = [[2, '2 min'], [3, '3 min'], [5, '5 min']], LV = [[0, 'Facile'], [1, 'Normal'], [2, 'Difficile']];
  stepper('o-n', 'Joueurs', NS, 'n', soon); stepper('l-n', 'Joueurs', NS, 'n', () => lobby(), () => true, shown);
  stepper('o-vs', 'Ordinateur', LV, 'vs', () => {}); stepper('l-lv', 'Ordinateur', LV, 'vs', () => lobby(), () => true, shown);
  stepper('o-min', 'Durée', MINS, 'min', () => {}); stepper('l-min', 'Durée', MINS, 'min', () => lobby(), () => true, shown);
  const PL = [[0, 'Parc'], [Sim.NIGHT, 'Parc de nuit'], [1, 'Toit'], [2, 'Plage'], [3, 'Lune']];
  const GO = [[0, 'Avec gardien'], [1, 'Petites, sans gardien']];
  stepper('o-mini', 'Cages', GO, 'mini', soon); stepper('l-mini', 'Cages', GO, 'mini', () => lobby(), () => true, shown);
  const LAW = [[0, 'Comique'], [1, 'Sévère']];
  stepper('o-law', 'Arbitre', LAW, 'law', () => {}); stepper('l-law', 'Arbitre', LAW, 'law', () => lobby(), () => true, shown);
  stepper('o-place', 'Terrain', PL, 'place', soon); stepper('l-place', 'Terrain', PL, 'place', () => lobby(), () => true, shown);
  stepper('l-cup', 'Formule', [[0, 'Match simple'], [1, 'Tournoi à 4']], 'cup', () => lobby(), () => true, shown); stepper('l-best', 'Série', [[0, 'Sans fin'], [3, '3 victoires'], [5, '5 victoires']], 'best', () => lobby(), () => true, shown);
  syncs.push(() => { $('l-best').hidden = !!cfg('cup') && !cfg('solo'); }); // le tournoi a déjà son vainqueur
  stepper('l-solo', 'Mode', [[0, '1 contre 1'], [1, 'Un joueur chacun']], 'solo', () => { for (const p of [me0, ...locals, ...Net.guests]) { p.team = -1; p.placed = false; } lobby(); }, () => true, shown);
  stepper('l-fill', 'Places vides', [[0, 'Personne'], [1, 'L’ordinateur']], 'fill', () => lobby(), () => true, shown);
  const TL = TEAMS.map((t, i) => [i, t.n + ' 98']), RL = [[-1, 'Au hasard'], ...TL], notMine = v => v !== opt.team;
  const mates98 = after => () => { if (opt.rival === opt.team) { opt.rival = -1; sync(); save(); } after(); }; // on ne joue pas contre sa propre équipe
  const relobby = () => { if (guest()) return; rivalKit = pickRival(); cupKits = draw4(); lobby(); };
  stepper('o-team', 'Ton équipe', TL, 'team', mates98(soon)); 
  // En 1 contre 1, chacun règle la sienne : l'hôte dans ses réglages, l'invité en la demandant à l'hôte. Une équipe déjà prise est sautée
  const taken = v => !!room && !room.solo && room.list.some((p, i) => i !== you0 && !p.off && p.team >= 0 && p.pick === v), myPick = () => { const p = room && room.list[you0]; return p && TEAMS[p.pick] ? p.pick : 0; };
  stepper('l-team', 'Ton équipe', TL, 'team', () => { if (!guest()) mates98(relobby)(); }, v => !taken(v), shown, v => { if (!guest()) opt.team = v; else if (room.list[you0]) { room.list[you0].pick = v; Net.pick(v); } });
  stepper('o-rival', 'Adversaire', RL, 'rival', soon, notMine); stepper('l-rival', 'Adversaire', RL, 'rival', relobby, v => notMine(v) && !taken(v), shown, v => { opt.rival = v; });
  // « Un joueur chacun » : chacun choisit son côté sur sa ligne. Les noms des deux équipes viennent du salon
  const mySide = () => Net.role && room && room.list[you0] ? room.list[you0].team : -1, full = t => room.list.filter((p, i) => i !== you0 && p.team === t).length >= 5;
  stepper('l-side', 'Ton équipe', [[0, ''], [-1, ''], [1, '']], 'side', () => { if (!guest()) lobby(); }, v => v < 0 || !full(v), () => ({ side: mySide() }), v => {
    if (!guest()) { const d = locals.find(q => q.main); d.team = v; d.at = ++order; return; }
    const col = t => t < 0 ? 1 : t * 2, was = mySide(); room.list[you0].team = v; Net.side(col(v) - col(was));
  });
  syncs.push(() => {
    if (!Net.role || !room || !room.solo) return; const T = dressed()[mySide()], e = $('l-side'), o = e.querySelector('output'), t = T ? T.n : 'Je regarde';
    o.textContent = t; e.setAttribute('aria-valuetext', t); o.classList.toggle('none', !T); if (T) o.style.setProperty('--kit', `linear-gradient(115deg,${T.c} 62%,${T.r || T.s} 62%)`);
  });
  const nameOf = (list, v) => (list.find(q => q[0] === v) || list[0])[1];
  syncs.push(() => {
    const flag = (id, t) => $(id).querySelector('output').style.setProperty('--kit', t ? `linear-gradient(115deg,${t.c} 62%,${t.r || t.s} 62%)` : 'repeating-linear-gradient(115deg,#fff 0 6px,#9db4dc 6px 12px)');
    for (const q of ['o-', 'l-']) { const o = q === 'l-' ? shown() : opt; flag(q + 'team', TEAMS[o.team]); flag(q + 'rival', TEAMS[o.rival]); }
    $('recap').textContent = [nameOf(TL, opt.team), nameOf(NS, opt.n), nameOf(LV, opt.vs).toLowerCase(), nameOf(MINS, opt.min), ...(opt.mini ? ['sans gardien'] : []), nameOf(PL, opt.place).toLowerCase(), 'arbitre ' + nameOf(LAW, opt.law).toLowerCase()].join(', ');
  }); sync();

  // [action, manette (PlayStation / Xbox), clavier, tactile], par rubrique
  const CMD = [
    [['Avec le ballon'], ['Passe au sol, vers le joueur entouré de blanc (appui bref : douce ; maintenir : appuyée ; dans le rouge, le partenaire la contrôle mal)', '✕ / A', 'J', '✕'], ['Tir, dans la direction du stick (maintenir pour la puissance ; dans le rouge, il passe au-dessus)', '○ / B', 'K', '○'], ['Super frappe, jauge pleine (part toute seule à fond)', '○ / B maintenu', 'K maintenu', '○ maintenu'], ['Centre, transversale (maintenir pour aller plus loin ; dans le rouge, il dépasse le partenaire)', '□ / X', 'L', '□'], ['Passe en profondeur (maintenir un court instant pour la tendre)', '△ / Y', 'I', '△'], ['Passe en profondeur lobée', 'L1 / LB + △ / Y', 'Espace + I', 'L1 + △'],
      ['Une-deux', 'L1 / LB + ✕ / A', 'Espace + J', 'L1 + ✕'], ['Appel de balle d’un partenaire', 'L1 / LB', 'Espace', 'L1'], ['Protéger le ballon', 'L2 / LT', 'O', 'R1 seul'],
      ['Partout'], ['Se déplacer', 'Stick gauche', 'ZQSD ou flèches', 'Stick gauche'], ['Sprinter (jauge d’endurance)', 'R2 / RT', 'Maj', 'Stick gauche à fond'], ['Pause', 'Options / Menu', 'Échap', 'Bouton pause'],
      ['En ligne, à plusieurs dans une équipe'], ['Demander le ballon au sol, en l’air', '✕ / A, □ / X', 'J, L', '✕, □'], ['Demander le ballon en profondeur', '△ / Y', 'I', '△']],
    [['Sans le ballon'], ['Changer de joueur', 'L1 / LB ou stick droit', 'Espace', 'L1 ou stick droit'], ['Presser le porteur (maintenir)', '✕ / A', 'J', '✕'], ['Tacle debout', '○ / B', 'K', '○'], ['Tacle glissé', '□ / X', 'L', '□'], ['Faire sortir le gardien, ou appeler un renfort sans gardien (maintenir)', '△ / Y', 'I', '△'], ['Pressing d’un partenaire (maintenir)', 'R1 / RB', 'U', 'R1'], ['Se placer face au porteur', 'L2 / LT', 'O', 'Sur une vraie manette'],
      ['Arbitre sévère'], ['Faute s’il la voit : tacle glissé sur un joueur sans ballon, ou par derrière. Deux cartons jaunes : 30 secondes de prison', '□ / X', 'L', '□']],
    [['Avec le ballon'], ['Frappe enroulée', 'R1 / RB + ○ / B', 'U + K', 'R1 + ○'], ['Passe appuyée', 'R1 / RB + ✕ / A', 'U + J', 'R1 + ✕'], ['Balle piquée', 'L1 / LB + ○ / B', 'Espace + K', 'L1 + ○'], ['Roulette, crochet, râteau (vers l’avant, le côté, l’arrière)', 'Stick droit', 'H + direction', 'Stick droit'], ['Elastico', 'Stick droit d’un côté, puis aussitôt de l’autre', 'H d’un côté, puis de l’autre', 'Stick droit d’un côté, puis de l’autre'], ['Petit pont, face à un défenseur tout proche', 'R1 / RB + stick droit vers l’avant', 'U + H vers l’avant', 'R1 + stick droit vers l’avant'], ['Passement de jambes : il mord d’un côté, pars de l’autre', 'R1 / RB + stick droit sur le côté', 'U + H sur le côté', 'R1 + stick droit sur le côté'], ['Sombrero, par-dessus le défenseur', 'L1 / LB + stick droit vers l’avant', 'Espace + H vers l’avant', 'L1 + stick droit vers l’avant'], ['Lever le ballon pour le reprendre en l’air', 'L1 / LB + stick droit vers l’arrière', 'Espace + H vers l’arrière', 'L1 + stick droit vers l’arrière'], ['Feinte de frappe', '○ / B puis ✕ / A', 'K puis J', '○ puis ✕'], ['Frappe parfaite', 'Relâcher juste au trait blanc, ou tirer juste avant le contact', 'Relâcher juste au trait blanc, ou tirer juste avant le contact', 'Relâcher juste au trait blanc, ou tirer juste avant le contact'], ['Volée, tête, tête plongeante ou retourné, selon la hauteur du ballon et ta course', '○ / B avant de recevoir en l’air', 'K avant de recevoir en l’air', '○ avant de recevoir en l’air'],
      ['Après un but de ton équipe'], ['Sauter, ou salto en courant', '○ / B', 'K', '○'], ['Glisser (casse la clôture)', '□ / X', 'L', '□'], ['Danser, puis changer de danse', '△ / Y', 'I', '△'], ['Passer au ralenti', '✕ / A', 'J', '✕'],
      ['Partout'], ['Émotes', 'Croix directionnelle', '1 à 6', 'Bouton visage']]
  ];
  // Seulement les boutons de l'appareil utilisé : sa manette, le clavier ou l'écran tactile
  let cmdKey = '';
  function drawCmds() {
    const l = Input.labels(), by = Touch.on ? 3 : l.pad ? 1 : 2, key = [by, l.pass, tabs.help.at].join(); if (key === cmdKey) return; cmdKey = key;
    const own = t => by === 1 ? t.replace(/(\S+) \/ ([^\s,]+)/g, l.pass === 'A' ? '$2' : '$1') : t;
    $('cmds').innerHTML = CMD[tabs.help.at].map(r => r.length === 1 ? `<tr class="sec"><td colspan="2">${r[0]}</td></tr>` : `<tr><td>${r[0]}</td><td>${own(r[by])}</td></tr>`).join('');
    $('cmdHint').textContent = by === 2 ? 'Appuie sur un bouton de ta manette pour voir ses boutons ici.' : '';
  }


  // Sur téléphone : plein écran à l'horizontale quand le navigateur le permet
  const wide = () => {
    if (!Touch.on || document.fullscreenElement || !document.documentElement.requestFullscreen) return;
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screenLock()).catch(() => {});
  };
  const screenLock = () => { const o = window.screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); };
  const toMenu = () => { if (mode !== 'demo') homeSel = 'play'; Net.leave(); cup = null; stage2 = 'lobby'; locals = []; lastInn = null; will = regroup = null; if (ownOpt) { Object.assign(opt, ownOpt); ownOpt = null; sync(); } veil(); hashTo(''); held = null; body.classList.remove('guest', 'couch', 'scan'); demo(); show('menu'); };
  // Quitter un match joué à plusieurs ici ramène au réglage : personne n'a à se reconnecter
  const leaveCup = f => cup && cup.step < 3 ? ask('Quitter le tournoi ?', 'Les résultats seront perdus.', f) : f();
  const leaveLobby = () => Net.role === 'guest' ? ask('Quitter le salon ?', 'Il te faudra le code pour revenir.', toMenu) : ask('Fermer le salon ?', Net.guests.some(g => !g.pad) ? 'Tes amis continuent sans toi : l’un d’eux prend le relais.' : Net.guests.length ? 'Tes invités seront déconnectés.' : 'Son code ne marchera plus.', toMenu);
  // Après un match : retour au salon ou au réglage s'il y en a un, sinon au menu
  const leaveEnd = () => { if (cup) leaveCup(quit); else if (!$('toLobby').hidden) $('toLobby').click(); else if (Net.role === 'guest') leaveLobby(); else toMenu(); };
  const quit = () => party() && persons().length > 1 ? backToSetup() : toMenu();
  const aids = () => { body.classList.toggle('noaid', !opt.aid); $('aid').textContent = opt.aid ? 'Masquer l’aide des boutons' : 'Afficher l’aide des boutons'; Audio2.mute(opt.mute); $('mute').textContent = opt.mute ? 'Remettre le son' : 'Couper le son'; Chants.set(opt.chants); $('chants').textContent = opt.chants ? 'Couper les chants' : 'Remettre les chants'; Musique.set(opt.music && !opt.mute); $('music').setAttribute('aria-pressed', opt.music); $('music').title = opt.music ? 'Couper la musique' : 'Remettre la musique'; };
  aids();
  $('pauseBtn').onclick = () => pause();
  $('hud').parentNode.addEventListener('pointerup', e => { if ((replay || m.phase === 'entry') && mode !== 'guest' && screen === 'play' && e.pointerType === 'touch' && !e.target.closest('#pauseBtn,#emoBtn,#emoPanel')) { if (replay) endReplay(); else endIntro(); } });
  const pause = () => { if (screen === 'play') { $('pauseMsg').textContent = ''; show('pause'); } };
  $('play').onclick = () => openSetup(false); $('toCup').onclick = () => openSetup(true); $('go').onclick = () => playParty();
  $('closeSetup').onclick = toMenu;
  // Une seule brique allumée à la fois : la souris déplace la sélection, comme la manette
  document.querySelectorAll('.stack').forEach(el => el.addEventListener('pointermove', e => { const b = e.pointerType === 'mouse' && e.target.closest('.brick'); if (b && b !== document.activeElement) b.focus({ preventScroll: true }); }));
  $('again').onclick = () => gate ? press() : cup ? cupNext() : party() ? rematch() : launch();
  $('resides').onclick = () => openSides();
  $('resume').onclick = () => show('play');
  $('quit').onclick = () => leaveCup(quit); $('toMenu').onclick = () => leaveCup(toMenu);
  $('aid').onclick = () => { opt.aid = !opt.aid; save(); aids(); };
  $('mute').onclick = () => { opt.mute = !opt.mute; save(); aids(); };
  $('music').onclick = () => { opt.music = !opt.music; save(); aids(); };
  $('chants').onclick = () => { opt.chants = !opt.chants; save(); aids(); };
  document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { back = screen; show(b.dataset.open); });
  // L'introduction (js/intro.js), absente de cage.html
  let warm = 0; const film = window.Intro; if (film) { film.done = () => show(screen); $('introAgain').onclick = () => film.replay(opt.mute); $('introAgain').hidden = window !== window.top; }
  $('closeHelp').onclick = () => show(back); $('closePerso').onclick = () => leavePerso();
  const leavePerso = () => { hero(); cheer = 2.4; show(back); };

  /* ---------- entraînement ---------- */
  $('drills').innerHTML = Drills.LIST.map((x, i) => `<button id="dr${i}"><b>${x.name}</b><small>${x.sub}</small><i></i></button>`).join('');
  function openTrain(t = '') {
    const n = Drills.LIST.filter(x => !x.free && opt.drills[x.id]).length, all = Drills.LIST.length - 1;
    Drills.LIST.forEach((x, i) => { const b = $('dr' + i), ok = !!opt.drills[x.id]; b.classList.toggle('ok', ok); b.lastElementChild.textContent = ok ? 'Réussi' : ''; });
    $('trainMsg').textContent = t || (n === all ? 'Tous les exercices sont réussis.' : n ? `${n} exercices réussis sur ${all}.`.replace(/^1 exercices réussis/, '1 exercice réussi') : 'Des exercices courts pour apprendre les gestes, un par un. Le premier suffit pour commencer.'); show('train');
  }
  function train(i) {
    Audio2.start(); wide();
    if (drill) { drill.start(i); prev = cur = Sim.view(m); $('banner').classList.remove('on'); }
    else newMatch({ mode: 'local', n: 3, minutes: 9, level: 0, humans: [0], names: [opt.name], looks: [opt.look], kits: [opt.team, pickRival()], place: 0, mine: [0], drill: i });
    show('play');
  }
  const leaveTrain = () => { if (drill) show('pause'); else show('menu'); };
  $('drills').addEventListener('click', e => { const b = e.target.closest('button'); if (b) train(+b.id.slice(2)); });
  $('toTrain').onclick = () => openTrain(); $('toDrills').onclick = () => openTrain(); $('closeTrain').onclick = leaveTrain; $('redo').onclick = () => train(drill.i);
  // Ce que l'exercice annonce : réussite, raté, passage au suivant
  function coach(o) {
    if (!o) return; const goal = m.phase === 'goal';
    if (o.k === 'ok') { Audio2.play({ k: 'ok' }); banner(goal ? 'But !' : '', o.left > 1 ? `Bien joué, encore ${o.left}` : 'Bien joué, encore une fois', 1.2); }
    if (o.k === 'miss') banner('', o.t, 1.9);
    if (o.k === 'free' && goal) banner('But !', '', 1);
    if (o.k === 'clear') { hype = 1; opt.drills[o.id] = 1; save(); Audio2.play({ k: 'ok' }); const x = Drills.LIST[drill.i + 1]; banner('Réussi !', x.free ? '' : 'Ensuite : ' + x.name.toLowerCase(), 1.9); }
    if (o.k === 'next') $('banner').classList.remove('on');
    if (o.k === 'end') openTrain('Bravo, tu es au bout des exercices. Essaie le terrain libre, ou reviens à ceux qui manquent.');
  }
  function drawCoach() {
    const x = drill.ex, l = keysOf(), key = [drill.i, drill.done, l.pass, l.l1, Touch.on].join(); if (key === coachKey) return; coachKey = key;
    $('coachN').textContent = x.free ? 'Entraînement' : `Exercice ${drill.i + 1} sur ${Drills.LIST.length - 1}`; $('coachT').textContent = x.name;
    const how = x.how(l); if ($('coachP').innerHTML !== how) $('coachP').innerHTML = how;
    $('coachD').innerHTML = Array.from({ length: x.need }, (_, i) => `<i${i < drill.done ? ' class="on"' : ''}></i>`).join(''); body.classList.toggle('supon', !!(x.sup || x.free));
    spots.line.visible = x.line !== undefined; if (x.line !== undefined) spots.line.position.x = x.line;
    spots.zone.visible = !!x.zone; if (x.zone) { spots.zone.position.set(x.zone.x, 0, x.zone.z); spots.zone.scale.set(x.zone.r, 1, x.zone.r); }
  }

  /* ---------- mon personnage ---------- */
  const setName = v => { opt.name = Net.cleanName(v); if (!v.trim()) opt.name = ''; save(); };
  const redo = () => { dirty = true; save(); };
  let dirty = true, stage = null, posing = 0, turning = 0;
  const ROWS = { hs: 'Coiffure', ac: 'Accessoire', fa: 'Visage', ex: 'Équipement', bd: 'Silhouette', ce: 'Célébration' };
  for (const k in ROWS) stepper('c-' + k, ROWS[k], Kit.LOOK[k].map((t, i) => [i, t]), k, () => { posing = k === 'ce' ? 3.2 : 0; if (k === 'ex' || k === 'hs') turning = 2.4; redo(); }, undefined, () => opt.look);
  for (const k in Kit.LOOK) if (!ROWS[k]) {
    const el = $('c-' + k), color = /^#/.test(Kit.LOOK[k][0]);
    el.innerHTML = Kit.LOOK[k].map((t, i) => `<button data-v="${i}"${color ? ` aria-label="Couleur ${i + 1}"><i style="background:${t}"></i>` : '>' + t}</button>`).join('');
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; opt.look[k] = +b.dataset.v; Audio2.play({ k: 'ui' }); sync(); redo(); });
    syncs.push(() => el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === opt.look[k])));
  }
  syncs.push(() => { if (Net.role !== 'guest') body.classList.toggle('solo', !!opt.solo); body.classList.toggle('fill', !!opt.fill); $('nbVal').textContent = opt.look.nb; }); sync();
  const nb = d => () => { opt.look.nb = (opt.look.nb + d + 98) % 99 + 1; sync(); redo(); }; $('nbLess').onclick = nb(-1); $('nbMore').onclick = nb(1);
  const randomLook = () => { const l = { nb: 1 + Math.floor(Math.random() * 99) }; for (const k in Kit.LOOK) l[k] = Math.floor(Math.random() * Kit.LOOK[k].length); return l; };
  $('dice').onclick = () => { opt.look = randomLook(); posing = 3.2; Audio2.play({ k: 'ok' }); sync(); redo(); };
  $('cname').oninput = e => { setName(e.target.value); $('pname').value = opt.name; };
  const free = o => o.traverse(q => { if (q.geometry) q.geometry.dispose(); });
  // Petite scène à part : un podium et des joueurs dessus
  function makeStage(list, cup) {
    if (stage) free(stage.s); const T = THREE, s = new T.Scene(), blk = (w, h, d, c, x, y, z) => { const b = Kit.mesh(Kit.box(w, h, d), new T.MeshLambertMaterial({ color: c }), x, y, z, true, true); s.add(b); return b; };
    s.background = new T.Color('#3fb0ff'); s.add(new T.HemisphereLight('#ffffff', '#6a8fd0', 1.9)); const l = new T.DirectionalLight('#fff0cf', 2.6); l.position.set(-4, 9, 8); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); s.add(l);
    blk(60, 1, 40, '#58bdff', 0, -0.9, -6); const w = Math.max(1, list.length * 0.62); blk(w * 2 + 0.6, 0.2, 2.4, '#ffd046', 0, -0.3, 0); blk(w * 2, 0.2, 1.9, '#ffffff', 0, -0.1, 0);
    stage = { s, a: list.map((q, i) => ({ r: st.player(q.team, q.kit, q.i, q.gk, q.num, q.look, s), x: (i - (list.length - 1) / 2) * 1.1, ce: q.ce || 1 })), cam: new T.PerspectiveCamera(28, 1, 0.1, 100), w, cup: cup ? { o: st.trophy(s), rain: st.confetti(s) } : null };
  }
  function drawStage(dt, wins) {
    const c = stage.cam, asp = vw / vh, tall = asp < 1, sideways = screen === 'perso'; posing -= dt; turning = Math.max(0, turning - dt);
    const n = stage.a.length, who = Math.floor(time / 2.6), hold = (who + (n >> 1)) % n; // la coupe passe de main en main
    if (wins) { const q = stage.cup, a = stage.a[(hold + n - 1) % n].x, b = stage.a[hold].x, k = Math.min(1, (time / 2.6 - who) * 5); q.o.position.set(mix(a, b, k), 2.02 + Math.sin(k * Math.PI) * 0.5 + (k < 1 ? 0 : Math.abs(Math.sin(time * 7 + hold)) * 0.28), 0.05); q.o.rotation.y = Math.sin(time * 2) * 0.5; q.rain(time); }
    stage.a.forEach((q, i) => st.pose(q.r, { x: q.x, y: 0, z: 0, h: Math.PI / 2 + (wins ? 0 : Math.sin(time * 0.7) * 0.7 + (calm ? turning > 0 ? Math.PI : 0 : Kit.ease(1 - turning / 2.4) * Math.PI * 2)), v: 0, ph: i, a: wins || posing > 0 ? 'cele' : null, t: wins ? time + i * 0.4 : 3.2 - posing, d: wins && i === hold ? 1 : q.ce }, time));
    const D = wins ? Math.max(11, (stage.w * 2 + 1.2) / (0.498 * asp)) : tall && sideways ? 15.5 : Math.max(7.6, 3.4 / asp); c.aspect = asp; c.fov = 28; c.position.set(0, wins ? 2.4 : 1.9, D); c.lookAt(0, wins ? 1.5 : 1.2, 0);
    if (sideways) { if (tall) c.setViewOffset(vw, vh, 0, vh * 0.32, vw, vh); else c.setViewOffset(vw, vh, -$('perso').offsetWidth / 2, 0, vw, vh); } else if (wins) c.setViewOffset(vw, vh, 0, vh * 0.12, vw, vh); else c.clearViewOffset();
    c.updateProjectionMatrix(); st.post(renderer, stage.s, c);
  }
  // Tout bouton sans son à lui répond quand même
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.closest('#emoPanel')) Audio2.play({ k: /^(close|resume|quit|toMenu)/.test(b.id) ? 'back' : 'ui' }); });
  addEventListener('pointerdown', () => { Audio2.start(); body.classList.remove('pad'); });
  addEventListener('pointerup', () => Audio2.start()); // au doigt, c'est le relâchement qui autorise le son

  /* ---------- salon en ligne ---------- */
  const embedded = window !== window.top;
  let playing = false, rivalKit = 1, cupKits = [0, 1, 2, 3], room = null, you0 = 0, pings = [];
  const say = t => { $(screen === 'lobby' ? 'lobbyMsg' : 'netMsg').textContent = t; };
  const myName = () => { setName($('pname').value); return Net.cleanName(opt.name); };
  $('pname').value = $('cname').value = opt.name; $('pname').oninput = e => { setName(e.target.value); $('cname').value = opt.name; };
  $('toOnline').onclick = () => {
    show('online'); say('');
    if (embedded) { say('Le jeu en ligne est bloqué dans cette page. Ouvre le fichier cage.html dans ton navigateur.'); $('create').disabled = $('join').disabled = true; $('netBack').focus(); }
  };
  $('netBack').onclick = toMenu; $('leave').onclick = leaveLobby;
  const busy = v => { $('create').disabled = $('join').disabled = v; };
  const failed = t => { busy(false); veil(); hashTo(''); body.classList.remove('guest'); if (mode !== 'demo') demo(); show('online'); say(t); };
  // Identifiant de cet onglet : l'hôte lui rend sa place après une coupure ou un rechargement
  const seatId = (() => { const make = () => [...crypto.getRandomValues(new Uint8Array(12))].map(v => v.toString(16).padStart(2, '0')).join(''); try { let id = sessionStorage.getItem('cage-place'); if (!id) sessionStorage.setItem('cage-place', id = make()); return id; } catch (e) { return make(); } })();
  // Le code du match reste dans l'adresse tant qu'on y est : recharger la page y ramène
  const hashTo = c => { try { if (location.hash.slice(1) !== c) history.replaceState(null, '', location.pathname + location.search + (c ? '#' + c : '')); sessionStorage.setItem('cage-salle', c); } catch (e) { /* fichier local */ } };
  // Message par-dessus tous les écrans : liaison coupée, ou match arrêté pour attendre quelqu'un
  const veil = (t = '', s = '') => { const v = $('veil'); v.hidden = !t; if (v.children[0].textContent !== t) v.children[0].textContent = t; if (v.children[1].textContent !== s) v.children[1].textContent = s; };
  $('create').onclick = () => {
    myName(); askMode(() => { show('online'); busy(true); say('Création du match…'); openRoom(true, failed); }, () => show('online'));
  };
  function openRoom(plays, fail) {
    me0.team = 0; me0.won = 0; goals = {}; champ = null; me0.on = plays; stage2 = 'lobby'; apart = false; if (plays) locals = []; playing = false; rivalKit = pickRival(); cupKits = draw4();
    Net.host(hostSide(fail));
  }
  const hostSide = fail => ({
      open() { if (!couchRoom()) hashTo(Net.code); busy(false); body.classList.remove('guest'); drawQR(); $('launch').disabled = false; sync(); if (screen === 'online') { show('lobby'); say(''); } partySay(''); lobby(); },
      joined(g) { g.team = -1; g.placed = false; if (g.pad) { if (!g.look) g.look = randomLook(); if (g.name === 'Joueur') g.name = 'Joueur ' + (Net.guests.indexOf(g) + 1 + (couchRoom() ? locals.length : 0)); } Audio2.play({ k: 'ok' }); lobby(); tellPads(); live(g); },
      left(g) {
        const couch = g.pad && Net.guests.every(q => q.pad), on = g.slot >= 0 && m.ctrl[g.slot] && mode === 'host'; g.hold = { m, c: on ? m.ctrl[g.slot] : null, p: cup && cup.people.find(p => p.g === g), team: g.team, at: performance.now() };
        if (on) { if (m.solo) Sim.bench(m, g.hold.c.pid, true); m.ctrl[g.slot] = null; banner('', g.name + (g.pad ? ' : téléphone déconnecté' : g.gone ? ' a quitté le match' : ' a perdu la connexion'), 2); }
        if (cup) cup.people = cup.people.filter(p => p.g !== g); oks.clear(); lobby(); // quelqu'un part : chacun redit s'il est prêt
        if (on && couch && screen === 'play' && m.phase !== 'over') { pause(); $('pauseMsg').textContent = `Le téléphone de ${g.name} est déconnecté. Il reprend sa place en rouvrant la page ou en scannant ce code.`; }
        // Un joueur chacun : une équipe vide ne sera pas reprise par l'ordinateur. Le match s'arrête là, ou attend celui qui a perdu la connexion
        else if (on && empty()) { if (g.gone) forfeit(); else held = { g, until: performance.now() + WAIT }; }
      },
      back(g, here) {
        const o = g.hold; if (g.name === 'Joueur') g.name = 'Joueur ' + (Net.guests.indexOf(g) + 1 + (couchRoom() ? locals.length : 0)); g.sent = ''; g.hold = null; if (here) { gateKey = '-'; lobby(); tellPads(); live(g); return; }
        if (o && o.m === m && o.c && mode === 'host') { m.ctrl[g.slot] = o.c; if (m.solo) Sim.bench(m, o.c.pid, false); } else g.slot = -1;
        if (cup && o && o.p) cup.people.push(o.p); $('pauseMsg').textContent = ''; 
        // 1 contre 1, entre deux matchs : le spectateur assis à sa place pendant la coupure la lui rend
        if (!opt.solo && !playing && o && o.team >= 0 && performance.now() - o.at < 30000) { for (const p of [me0, ...Net.guests]) if (p !== g && p.team === o.team) p.team = -1; g.team = o.team; }
        Audio2.play({ k: 'ok' }); if (!empty()) held = null; gateKey = '-'; lobby(); tellPads(); live(g);
      },
      nav(g, k) { body.classList.add('pad'); if (screen === 'sides') sideKey(k, g); else if (screen === 'lobby' && sharing()) { if (k === 'left' || k === 'right') shift(g, k === 'left' ? -1 : 1); } else navigate(k, g); }, side(g, d) { if (sharing() && !playing) shift(g, d); },
      ok(g, v) { setOk(g, v); }, swap(g) { if (playing || opt.solo) return; if (g.pad) nextTeam(g); else if (opt.cup) trade(g); lobby(); }, pick(g, v) { if (!playing && !opt.solo && g.team >= 0 && TEAMS[v] && !players().some(p => p !== g && p.team >= 0 && p.pick === v)) g.pick = v; lobby(); }, emote(g, e) { emote(g.slot, e); }, pings() { pings = [0, ...Net.guests.map(g => g.ping)]; drawPings(); }, fail,
      will: makeWill, deposed(code, at) { cup = null; held = regroup = null; stage2 = 'lobby'; enter(code, { back: true, at }); banner('', 'Le match a continué sans toi, tu y retournes', 3); }
  });
  /* ---------- relève de l'hôte ---------- */
  // will : ce qu'il faut pour reprendre le match, envoyé chaque seconde par l'hôte s'il a changé. rank : l'ordre de relève, ordinateurs d'abord
  const LEGACY = ['n', 'min', 'vs', 'place', 'mini', 'cup', 'solo', 'fill', 'team', 'rival', 'best', 'law'];
  // champ : vainqueur de la série, jusqu'au match suivant. goals : buts de la soirée, par nom de joueur
  let champ = null, goals = {}; const topGoals = n => Object.entries(goals).sort((a, b) => b[1] - a[1]).slice(0, n);
  let will = null, willKey = '', willT = 0, regroup = null;
  function makeWill(quit) {
    const on = mode === 'host' && playing, seats = Net.seats, d = owner(), first = on && lastInn ? lastInn.findIndex(p => !p.g) : -1;
    const row = (id, name, look, team, won, slot, pick) => ({ id, name, look, team, won: won | 0, slot, pick });
    return {
      k: 'h', gen: Net.gen, goId, champ, goals: topGoals(30), over: mode === 'host' && m.counted ? goId : 0, opt: Object.fromEntries(LEGACY.map(k => [k, opt[k]])), rk: rivalKit, ck: cupKits, playing, clock: on ? Math.round(m.clock) : 0, stats: on ? m.stats : null,
      rank: Net.guests.filter(g => !g.pad && g.id).sort((a, b) => a.lite - b.lite).map(g => g.id),
      ppl: [...(quit ? [] : [row(seatId, Net.cleanName(opt.name), opt.look, opt.solo ? (d ? d.team : -1) : me0.on ? me0.team : -1, me0.won, first, opt.team)]), ...seats.map(g => row(g.id, g.name, g.look, g.team, g.won, on ? g.slot : -1, g.pick))],
      cup: cup && { kits: cup.kits, res: cup.res, step: cup.step, n: cup.n, ppl: [...cup.people, ...seats.filter(g => g.hold && g.hold.p && !Net.guests.includes(g)).map(g => g.hold.p)].filter(p => p.g ? p.g.id : !quit).map(p => ({ id: p.g ? p.g.id : seatId, team: p.team })) }
    };
  }
  function sendWill() {
    const now = performance.now(); if (now - willT < 1000) return; willT = now; if (!Net.guests.some(g => !g.pad)) { willKey = ''; return; }
    const w = makeWill(), key = JSON.stringify(w); if (key !== willKey) { willKey = key; Net.all(w); }
  }
  // Cet écran devient l'hôte : il remet en place le salon, les places et le match qu'il avait sous les yeux
  function crown(seat) {
    const w = will, at = performance.now(), int = (v, a, b) => clamp(v | 0, a, b), num = v => +v || 0; will = null; willKey = ''; cutOff = back2 = still = false; veil(); body.classList.remove('guest'); if (replay) stopReplay();
    if (!ownOpt) ownOpt = Object.fromEntries(LEGACY.map(k => [k, opt[k]]));
    const o = w.opt; Object.assign(opt, { n: fmtOf(o.n), min: num(o.min) || 3, vs: int(o.vs, 0, 2), place: int(o.place, 0, Sim.NIGHT), mini: int(o.mini, 0, 1), law: int(o.law ?? 0, 0, 1), cup: int(o.cup, 0, 1), best: [3, 5].includes(o.best) ? o.best : 0, solo: int(o.solo, 0, 1), fill: int(o.fill, 0, 1), team: TEAMS[o.team] ? o.team : 0, rival: TEAMS[o.rival] ? o.rival : -1 });
    { const p = w.ppl.find(q => q.id === seatId); if (!opt.solo && p && TEAMS[p.pick]) { opt.team = p.pick; if (opt.rival === opt.team) opt.rival = -1; } } sync(); // je garde l'équipe que j'avais choisie
    rivalKit = TEAMS[w.rk] ? w.rk : pickRival(); cupKits = Array.isArray(w.ck) && w.ck.length === 4 ? w.ck.map(i => TEAMS[i] ? i : 0) : draw4(); stage2 = 'lobby'; goId = w.goId | 0; oks.clear(); startAt = 0; gate = null; gateKey = '-'; gateN += 1000; heldN += 1000; held = null; heldKey = ''; evq = []; party0();
    const live = mode === 'guest' && !!lastS && !!lastGo && lastGo.id === goId, me = w.ppl.find(p => p.id === seatId) || {}, by = {};
    champ = cleanChamp(w.champ); goals = Object.fromEntries((Array.isArray(w.goals) ? w.goals : []).slice(0, 30).map(q => [Net.cleanName(q[0]), int(q[1], 0, 999)]));
    me0.on = true; me0.team = int(me.team ?? -1, -1, 3); me0.won = int(me.won, 0, 999);
    locals = []; padsOn = ''; apart = false; devices(); const dev = locals[0]; if (opt.solo) { for (const p of w.ppl) if (p.id === seatId) dev.placed = true; dev.team = me0.team; dev.at = ++order; }
    for (const p of w.ppl.slice(0, 12)) if (p.id !== seatId) by[p.id] = seat({ id: String(p.id).slice(0, 40), name: Net.cleanName(p.name), look: Kit.cleanLook(p.look), team: int(p.team, -1, 3), won: int(p.won, 0, 999), slot: live ? int(p.slot, -1, 9) : -1, placed: true, pick: TEAMS[p.pick] ? p.pick : undefined });
    const who = (id, team, i) => id === seatId ? { team, name: Net.cleanName(opt.name), look: opt.look, g: null, ...(opt.solo ? { dev: dev.dev } : {}) } : by[id] ? { team, name: by[id].name, look: by[id].look, g: by[id] } : null;
    cup = w.cup ? { kits: w.cup.kits.map(i => TEAMS[i] ? i : 0), res: w.cup.res.map(q => q && [int(q[0], 0, 99), int(q[1], 0, 99)]), step: int(w.cup.step, 0, 3), n: fmtOf(w.cup.n), people: [] } : null;
    const inCup = {}; if (cup) for (const p of w.cup.ppl) { const q = who(p.id, int(p.team, 0, 3)); if (!q) continue; if (q.g) inCup[p.id] = q; else cup.people.push(q); }
    for (const id in by) { const g = by[id]; g.hold = { m, c: live && g.slot >= 0 ? m.all[g.slot] || null : null, p: inCup[id], team: g.team, at }; }
    if (live) {
      const slot = i => w.ppl.find(p => p.slot === i), mine0 = m.all.findIndex((c, i) => slot(i) && slot(i).id === seatId);
      lastInn = lastGo.humans.map((t, i) => { const p = slot(i); return p ? who(p.id, t ? 1 : 0) : null; }).filter(Boolean); lastSolo = !!lastGo.own;
      mode = 'host'; m.counted = w.over === goId; const on = m.phase !== 'over', S = Array.isArray(w.stats) && w.stats.map(q => ({ shots: num(q.shots), on: num(q.on), pass: num(q.pass), ok: num(q.ok), poss: num(q.poss), tackles: num(q.tackles) }));
      if (on) {
        m.ctrl = m.all.map((c, i) => i === mine0 ? c : null); mine = hands = mine0 >= 0 ? [mine0] : []; devs = []; wait = hands.map(() => null); const v = buf[buf.length - 1], u = buf[buf.length - 2];
        if (v) { Sim.adopt(m, v, u, { level: opt.vs, stats: S || undefined, clock: num(w.clock), humans: lastGo.humans }); }
        ring = []; acc = 0; stop = 0; regroup = { at, until: at + 9000, ids: w.rank.filter(id => by[id]).map(id => by[id]) };
      } else m.phase = 'over';
      prev = cur = on ? Sim.view(m) : cur; snapN = (lastS.n | 0) + 1000; snapN += snapN % 2;
    } else if (mode === 'guest') demo();
    if (live && screen === 'end') settle();
    playing = cup ? cup.step < 3 : live && m.phase !== 'over'; you0 = 0; hashTo(Net.code); drawQR(); $('launch').disabled = false; busy(false);
    if (cup) lastCup = cupView();
    if (screen === 'cup' && cup) showCup(lastCup); else if (screen === 'end' && live) { endButtons(); show('end'); } else if (['online', 'lobby', 'sides', 'end', 'cup'].includes(screen) || !live) { if (!live && ['play', 'pause'].includes(screen) || ['online', 'end', 'cup'].includes(screen)) show('lobby'); else show(stage2 === 'sides' ? 'sides' : screen === 'sides' ? 'lobby' : screen); }
    lobby(); regate(); if (screen === 'lobby') say('L’hôte est parti, tu prends le relais. Le code reste le même.');
    return hostSide(failed);
  }
  const party0 = () => body.classList.remove('couch', 'scan');
  // Fin du regroupement : ceux qui manquent sont remplacés, ou attendus si leur équipe est vide
  function regrouped() {
    const gone = regroup.ids; regroup = null; if (m.solo) m.all.forEach((c, i) => { if (!m.ctrl[i]) Sim.bench(m, c.star, true); });
    if (empty()) { const g = Net.seats.find(q => q.hold && q.hold.c && !Net.guests.includes(q) && !m.ctrl.some(c => c && c.t === q.hold.c.t)); if (g) held = { g, until: performance.now() + WAIT }; else forfeit(); }
  }

  /* ---------- coupures et arrivées en cours de match ---------- */
  // lastGo : le match en cours, à renvoyer à qui arrive ou revient. held : match arrêté en attendant le retour d'un joueur
  const WAIT = 20000; let lastGo = null, held = null, goId = 0, back2 = false, cutOff = false, heldKey = '';
  const empty = () => m.solo && m.phase !== 'over' && [0, 1].some(t => !m.ctrl.some(c => c && c.t === t));
  function forfeit() { held = null; if (replay) stopReplay(); m.phase = 'over'; m.pt = 0; m.ev.push({ k: 'end' }); }
  // Celui qui revient retrouve son joueur ; celui qui arrive regarde en attendant le prochain
  function live(g) {
    if (g.pad || !playing) return;
    if (heldKey) heldKey = '?'; // le message d'attente repart, pour lui aussi
    if (mode === 'host' && lastGo && ['play', 'pause', 'help'].includes(screen)) Net.to(g, { ...lastGo, you: g.slot }); else if (screen === 'cup' && lastCup) Net.to(g, lastCup);
  }
  // Vrai tant que le match attend quelqu'un
  function holding() {
    if (regroup) { const now = performance.now(); if (now > regroup.until || (now - regroup.at > 2500 && regroup.ids.every(g => Net.guests.includes(g)))) regrouped(); }
    if (held && (!empty() || mode !== 'host')) held = null; if (held && performance.now() > held.until) forfeit();
    const sec = held ? Math.ceil((held.until - performance.now()) / 1000) : 0, key = regroup ? 're' : held ? held.g.name + sec : ''; if (key !== heldKey) { heldKey = key; const w = { k: 'w', n: ++heldN, name: regroup ? Net.cleanName(opt.name) : held ? held.g.name : '', sec, re: regroup ? 1 : 0 }; Net.all(w); waitFor(w); }
    return !!held || !!regroup;
  }
  let heldN = 0;
  const waitFor = d => { if (d.re) veil('On reprend', mode === 'host' ? 'L’hôte est parti, tu prends le relais.' : `L’hôte est parti, ${d.name} prend le relais.`); else if (d.name) veil(`On attend ${d.name}`, `Sa connexion a coupé. Sans son retour, le match s’arrête dans ${d.sec} s.`); else veil(); };
  $('join').onclick = () => {
    const code = $('code').value.toUpperCase().replace(/[^A-Z]/g, ''); if (code.length !== 5) { say('Le code fait 5 lettres.'); $('code').focus(); return; }
    let was = ''; try { was = sessionStorage.getItem('cage-salle'); } catch (e) { /* stockage indisponible */ }
    wide(); say('Connexion au match…'); enter(code, { back: was === code });
  };
  function enter(code, more) {
    const name = myName(); busy(true); you0 = lag = gateN = 0; gate = null; pings = []; goId = heldN = 0; back2 = !!more.at; still = false; will = null;
    Net.join(code, name, opt.look, {
      data: receive, heir: () => will && { gen: will.gen | 0, rank: will.rank.includes(seatId) ? will.rank.indexOf(seatId) : will.rank.length + 1 }, crown,
      away(v, gone) {
        cutOff = v; sent = []; if (!v) { still = false; veil(); hashTo(code); return; }
        if (will) { back2 = true; if (gone) veil('L’hôte est parti', 'Un autre joueur prend le relais…'); else veil('Connexion perdue', 'On te remet dans le match…'); }
        else if (mode === 'guest' || screen !== 'online') { back2 = true; veil('Connexion perdue', 'On te remet dans le match…'); }
      },
      ping(p, all) { lag = p; pings = [0, ...all]; if (you0 > 0) pings[you0] = p; drawPings(); }, fail: failed
    }, { id: seatId, lite, retry: true, ...more });
  }
  // Coller toute l'invitation marche aussi bien que taper les 5 lettres
  const codeIn = t => { const q = /#([a-z]{5})\b/i.exec(t) || /\bcode\s+([a-z]{5})\b/i.exec(t) || /^\s*([a-z]{5})\s*$/i.exec(t); return q ? q[1].toUpperCase() : ''; };
  $('code').addEventListener('paste', e => { const c = codeIn((e.clipboardData && e.clipboardData.getData('text')) || ''); if (c) { e.preventDefault(); $('code').value = c; $('join').focus(); } });
  // Arrivée par un lien : on entre tout de suite si on a déjà un nom, sinon on le demande d'abord
  function invited(c) {
    $('toOnline').click(); $('code').value = c; if (embedded) return;
    if (opt.name) $('join').click(); else { say('Écris ton nom, puis rejoins le match.'); $('pname').focus(); }
  }
  addEventListener('hashchange', () => { const c = location.hash.slice(1).toUpperCase(); if (/^[A-Z]{5}$/.test(c) && !Net.role && ['menu', 'online'].includes(screen)) invited(c); });
  $('pname').addEventListener('keydown', e => { if (e.key === 'Enter' && $('code').value.length === 5) $('join').click(); });
  addEventListener('pointerup', () => { if (Net.role === 'guest' && screen === 'play') wide(); }); // entré par un lien, sans appui : le plein écran vient au premier
  $('code').addEventListener('keydown', e => { if (e.key === 'Enter') $('join').click(); });
  $('swap').onclick = () => { if (Net.role === 'host') { trade(me0); lobby(); } else Net.swap(); };
  $('launch').onclick = () => launch();
  $('copy').onclick = () => {
    const web = /^https?:$/.test(location.protocol), t = web ? `${location.origin}${location.pathname}#${Net.code}` : `Rejoins mon match sur Voxel Football : ouvre le jeu, « Jouer en ligne », code ${Net.code}`;
    if (web && lite && navigator.share) { navigator.share({ title: 'Voxel Football', text: 'Rejoins mon match :', url: t }).catch(() => {}); return; }
    navigator.clipboard.writeText(t).then(() => say('Invitation copiée, colle-la à tes amis.'), () => say('La copie est bloquée ici, donne-leur le code ' + Net.code + '.'));
  };
  /* ---------- téléphones comme manettes ---------- */
  const SITE = 'https://lucas-mk.github.io/cage-/', couchRoom = () => body.classList.contains('couch');
  // Aucun ami à distance : le match peut s'arrêter vraiment en pause
  const couch = () => mode === 'host' && Net.guests.every(g => g.pad);
  function drawQR() {
    const q = qrcode(0, 'M'); q.addData(new URL('manette.html#' + Net.code, /^https?:$/.test(location.protocol) ? location.href : SITE).href); q.make();
    const n = q.getModuleCount(), k = 8, z = 4; // z : marge blanche que les appareils photo attendent
    for (const id of ['qr', 'qrPause', 'qrParty']) { const c = $(id), x = c.getContext('2d'); c.width = c.height = (n + z * 2) * k; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.width); x.fillStyle = '#16264a'; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect((j + z) * k, (i + z) * k, k, k); }
  }
  // Dit à chaque téléphone s'il joue, et ce que font ses boutons ; rien n'est renvoyé tant que rien ne change
  function tellPads() {
    for (const g of Net.guests) {
      if (!g.pad) continue; const c = mode === 'host' && g.slot >= 0 && m.ctrl[g.slot], on = !!c && screen === 'play', T = dressed()[g.team], pick = screen === 'sides' ? 1 : screen === 'lobby' && sharing() ? 2 : 0;
      const s = { play: on, name: g.name, team: on ? kit[c.t].n : T ? T.n : pick ? 'Au milieu, tu regardes' : opt.solo || couchRoom() ? '' : 'Spectateur', kit: on ? kit[c.t].c : T ? T.c : '#bcd3f5', lobby: ['lobby', 'setup'].includes(screen), duel: !opt.solo && !!T && !couchRoom(), pick, back: ['help', 'pause', 'mode', 'sides'].includes(screen) };
      if (on) { const w = words(c); Object.assign(s, { hue: HUES[mine.indexOf(g.slot) % HUES.length], atk: w.atk, fete: w.fete, ready: m.sup[c.t] >= 1, replay: !!replay || m.phase === 'entry' }); }
      else { s.wait = playing && screen === 'play'; const r = gate && gate.list.find(p => p.key === g); if (r) s.ok = r.ok ? 2 : 1; if (gate && gate.sec) s.sec = gate.sec; }
      const j = JSON.stringify(s); if (j === g.sent) continue; g.sent = j;
      if (on && !g.on) { g.taps = {}; g.skill = null; g.hit = 0; } g.on = on; g.n = (g.n || 0) + 1; Net.to(g, { k: 'b', n: g.n, ...s });
    }
  }
  $('addPhone').hidden = lite; // sur le téléphone lui-même, il n'y a rien à scanner
  $('splitKb').onclick = () => { apart = !apart; lobby(); };
  $('addPhone').onclick = () => body.classList.toggle('scan');
  $('join2').onclick = () => { me0.on = !me0.on; me0.team = -1; say(''); lobby(); };
  /* ---------- à plusieurs : le mode, puis le côté de chacun ---------- */
  // stage2 : sur place, lobby ou sides quand chacun choisit son côté. En ligne, le côté se choisit dans le tableau du salon (sharing)
  // locals : les joueurs de cet ordinateur. dev : leurs appareils ('kb' ou numéro de manette) ; team -1 = au milieu, ne joue pas.
  // En ligne, le premier a le clavier et une manette (apart : seulement la manette) et chaque autre appareil en est un de plus ; sur place, ce sont ceux qui ont rejoint au réglage du match (main : le premier, avec le profil)
  let stage2 = 'lobby', locals = [], padsOn = '', modePick = null, modeBack = null, was = {}, order = 0, warned = '', apart = false;
  const sharing = () => Net.role === 'host' && !couchRoom() && !!opt.solo;
  function askMode(then, cancel) { modePick = then; modeBack = cancel; show('mode'); }
  $('modeDuel').onclick = $('modeSolo').onclick = e => { opt.solo = +(e.currentTarget.id === 'modeSolo'); sync(); save(); modePick(); };
  $('modeOff').onclick = () => modeBack();
  // 1 contre 1 : une place par équipe (quatre en tournoi) ; ceux qui n'en ont pas regardent
  function seat() {
    const l = [...(me0.on ? [me0] : []), ...Net.guests], taken = Array(sides()).fill(null);
    for (const p of l) if (p.team >= 0 && p.team < taken.length && !taken[p.team]) taken[p.team] = p; else p.team = -1;
    for (const p of l) if (p.team < 0 && taken.includes(null)) taken[p.team = taken.indexOf(null)] = p;
  }
  // En 1 contre 1, l'équipe suit la personne : pick. Celle de l'hôte est dans ses réglages
  Object.defineProperty(me0, 'pick', { get: () => opt.team, set: v => { opt.team = v; } });
  const players = () => [...(me0.on ? [me0] : []), ...Net.guests];
  // L'équipe de chaque place. Deux personnes n'ont jamais la même : c'est le dernier assis qui en change ; l'ordinateur prend parmi celles qui restent
  function dealt() {
    const used = [], out = Array(sides()).fill(-1), free = (...l) => { let v = l.find(q => TEAMS[q] && !used.includes(q)); if (v === undefined) { const r = TEAMS.map((_, i) => i).filter(i => !used.includes(i)); v = r[Math.floor(Math.random() * r.length)]; } used.push(v); return v; };
    const all = players(), l = all.filter(p => p.team >= 0 && p.team < out.length).sort((a, b) => !!b.sat - !!a.sat);
    for (const p of l) { const v = free(p.pick, opt.cup ? cupKits[p.team] : rivalKit); if (v !== p.pick) p.pick = v; out[p.team] = v; } for (const p of all) p.sat = l.includes(p);
    out.forEach((v, t) => { if (v < 0) out[t] = opt.cup ? free(cupKits[t]) : l.length ? rivalKit = free(opt.rival, rivalKit) : free(t ? rivalKit : opt.team); });
    if (opt.cup) cupKits = out; return out;
  }
  // Le bouton du téléphone-manette : l'équipe libre suivante
  function nextTeam(g) { if (g.team < 0) return; const no = players().filter(p => p !== g && p.team >= 0).map(p => p.pick); let v = g.pick | 0; do v = (v + 1) % TEAMS.length; while (no.includes(v)); g.pick = v; }
  // Tournoi : prend la place suivante, donc un autre adversaire ; si elle est occupée, les deux échangent
  function trade(p) { if (p.team < 0) return; const t = (p.team + 1) % sides(), q = [...(me0.on ? [me0] : []), ...Net.guests].find(o => o.team === t); if (q) q.team = p.team; p.team = t; }
  // Partie sur place : pas d'ami à distance, seulement cet écran et des téléphones
  const party = () => Net.role !== 'guest' && (couchRoom() || !Net.role), persons = () => [...locals.filter(d => !d.off), ...Net.guests];
  // Manettes branchées que personne n'a prises : elles restent au premier joueur s'il n'en a pas
  const spare = () => Input.pads().map(g => g.index).filter(i => !locals.some(d => d.dev.includes(i)));
  const inTeam = t => [...locals, ...Net.guests].filter(p => p.team === t).length;
  // Le profil de cet ordinateur (nom et personnage) va au premier de ses appareils qui a choisi un camp
  const owner = () => locals.find(d => d.main) || locals.filter(d => d.team >= 0).sort((a, b) => a.at - b.at)[0];
  const oneName = v => v === 'kb' ? (Touch.on ? 'Cet écran' : 'Clavier') : 'Manette ' + (Input.pads().findIndex(g => g.index === v) + 1 || v + 1), devName = d => d.dev.map((v, i) => i ? oneName(v).toLowerCase() : oneName(v)).join(' et ');
  const locName = d => d === owner() && opt.name ? opt.name : d.main ? 'Joueur 1' : devName(d);
  function devices() {
    if (party()) return false;
    const l = Input.pads().map(g => g.index), key = [apart, ...l].join(); if (key === padsOn && locals.length) return false; padsOn = key;
    const main = locals.find(d => d.main) || { main: true, team: -1, at: 0, look: opt.look }, pad = [...(main.dev || []), lastPad, ...l].find(i => l.includes(i)), kb = !apart || pad === undefined;
    main.dev = [...(kb ? ['kb'] : []), ...(pad === undefined ? [] : [pad])];
    locals = [main, ...[...(kb ? [] : ['kb']), ...l.filter(i => i !== pad)].map(dev => locals.find(d => !d.main && d.dev[0] === dev) || { dev: [dev], team: -1, at: 0, look: randomLook() })]; return true;
  }
  // Qui arrive va du côté le moins fourni ; chacun peut ensuite changer, ou regarder
  function spread() {
    for (const p of [locals[0], ...Net.guests]) if (!p.placed) { p.placed = true; const t = inTeam(1) < inTeam(0) ? 1 : 0; p.team = inTeam(t) < 5 ? t : -1; p.at = ++order; }
  }
  function openSides() {
    cup = null; playing = false; stage2 = 'sides'; if (mode !== 'demo') demo(); was = {}; warned = ''; sideSay('');
    const max = opt.solo ? 5 : 1, over = [0, 1].some(t => inTeam(t) > max); for (const p of [...locals, ...Net.guests]) if (over || !(p.team < 2)) p.team = -1;
    show('sides'); lobby();
  }
  // p : un appareil d'ici ou un invité. Il glisse d'une colonne : à gauche, au milieu, à droite
  function shift(p, d) {
    const col = clamp([-1, 0, 1][p.team === 0 ? 0 : p.team === 1 ? 2 : 1] + d, -1, 1), t = col < 0 ? 0 : col > 0 ? 1 : -1; if (t === p.team) return;
    if (t >= 0 && inTeam(t) >= (opt.solo ? 5 : 1)) { sideSay(opt.solo ? 'Cette équipe est complète : 5 joueurs au maximum.' : 'En 1 contre 1, une seule personne par côté.'); return; }
    warned = '';
    p.team = t; p.at = ++order; Audio2.play({ k: 'move' }); sideSay(''); lobby();
  }
  const sideSay = t => { $('sidesMsg').textContent = t; };
  // who : 'kb', le numéro d'une manette, ou l'invité au téléphone
  function sideKey(k, who) {
    const d = k === 'left' ? -1 : k === 'right' ? 1 : 0, phone = typeof who === 'object';
    if (d) { if (spare().includes(who) && locals[0].dev.join() === 'kb') locals[0].dev.push(who); const p = phone ? who : locals.find(q => q.dev.includes(who)); if (p) shift(p, d); return; }
    if (k === 'up' || k === 'down') { setFill(); return; }
    if (k === 'back') { Audio2.play({ k: 'back' }); leaveSides(); }
    if (k === 'ok' || k === 'start') {
      // Un premier appui signale ceux qui hésitent encore, un second lance sans eux
      const slow = [...locals.filter(d => !d.off), ...Net.guests].filter(p => p.team < 0).map(p => p.dev ? locName(p) : p.name).join(', ');
      if (slow && slow !== warned) { warned = slow; sideSay(`Au milieu, sans jouer : ${slow}. Appuie encore pour lancer quand même.`); return; }
      goSides();
    }
  }
  // Places vides laissées libres, ou tenues par l'ordinateur ; au moins le format réglé, plus grand si une équipe déborde
  function setFill() { if (!opt.solo) return; opt.fill = +!opt.fill; warned = ''; sideSay(''); sync(); save(); Audio2.play({ k: 'ui' }); lobby(); }
  $('sidesFill').onclick = () => { setFill(); $('sidesGo').focus({ preventScroll: true }); };
  const filled = () => !!(opt.solo && opt.fill), format = () => filled() ? Math.max(opt.n, inTeam(0), inTeam(1)) : opt.n;
  const ready = () => filled() ? inTeam(0) + inTeam(1) > 0 : inTeam(0) > 0 && inTeam(1) > 0;
  function goSides() { if (!ready()) { sideSay(filled() ? 'Il faut au moins un joueur.' : 'Il faut au moins un joueur de chaque côté.'); return; } kick(people(), [opt.team, rivalKit], !!opt.solo); }
  function leaveSides() { backToSetup(); }
  $('sidesGo').onclick = goSides; $('sidesBack').onclick = leaveSides;
  // À la souris ou au doigt : toucher une colonne y place ce joueur
  document.querySelectorAll('#sides [data-col]').forEach(b => { b.onclick = () => {
    const col = +b.dataset.col, me = locals.find(q => q.dev.includes('kb')) || locals[0]; if (!me) return;
    const d = col - (me.team === 0 ? 0 : me.team === 1 ? 2 : 1), one = Math.sign(d); if (!d) return;
    if (Net.role === 'guest') Net.side(d); else shift(me, d);
  }; });
  const dressed = () => room.kits.length === 2 ? Teams.dress(room.kits) : room.kits.map(i => TEAMS[i] || TEAMS[0]); // en tournoi, chaque équipe garde sa tenue principale
  function drawSides() {
    const n = [0, 1].map(t => room.list.filter((p, i) => i && p.team === t).length), kits = dressed();
    [0, 1].forEach(t => { $('camp' + t).textContent = kits[t].n; $('sides').style.setProperty('--k' + t, kits[t].c); });
    const fill = !!(room.solo && room.fill), N = fill ? [room.n, room.n] : n, go = fill ? n[0] + n[1] > 0 : n[0] && n[1];
    $('sidesN').textContent = `${N[0]} contre ${N[1]}`; $('sidesGo').textContent = go ? `Lancer le ${N[0]} contre ${N[1]}` : 'Lancer le match'; $('sidesGo').classList.toggle('off', !go);
    $('sidesFill').hidden = !room.solo; $('sidesFill').querySelector('b').textContent = fill ? 'L’ordinateur' : 'Personne';
    const box = $('lanes'), next = {}; box.textContent = '';
    room.list.forEach((p, i) => {
      if (!i) return; const l = document.createElement('div'), e = document.createElement('div'), col = p.team === 0 ? 0 : p.team === 1 ? 2 : 1, key = p.key;
      l.className = 'lane'; e.className = 'chip'; e.style.gridColumn = col + 1; e.style.setProperty('--k', p.team >= 0 ? kits[p.team].c : 'transparent');
      const b = document.createElement('b'), s = document.createElement('small'); b.textContent = p.name; s.textContent = p.sub === p.name ? '' : p.sub; e.append(b, s); l.append(e); box.append(l); next[key] = col;
      if (!calm && was[key] !== undefined && was[key] !== col) e.animate([{ transform: `translateX(${(was[key] - col) * 100}%)` }, { transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.2,1.3,.5,1)' });
    });
    if (fill && n.some(v => v < room.n)) { // ce que l'ordinateur ajoute de chaque côté
      const l = document.createElement('div'); l.className = 'lane';
      n.forEach((v, t) => { if (v >= room.n) return; const e = document.createElement('div'); e.className = 'chip ai'; e.style.gridColumn = t * 2 + 1; e.textContent = `+ ${room.n - v} ordinateur${room.n - v > 1 ? 's' : ''}`; l.append(e); }); box.append(l);
    }
    was = next;
  }
  // L'hôte décrit le salon, l'envoie à chaque invité et l'affiche. Première ligne : l'hôte, puis les invités, puis les appareils de l'hôte
  // Victoires de chacun depuis l'ouverture du salon ; rien tant que personne n'a gagné
  const tally = () => { const l = here0() ? [] : [[Net.cleanName(opt.name), me0.won | 0, me0.on || opt.solo, me0.last], ...locals.filter(d => d.won && d !== owner()).map(d => [locName(d), d.won, 1, d.last]), ...Net.guests.map(g => [g.name, g.won | 0, 1, g.last])].filter(q => q[2] || q[1]).map(q => [q[0], q[1], q[3] ? 1 : 0]); return l.some(q => q[1]) || (series() && l.length > 1 && l.length < 5) ? l.length > 2 ? l.sort((a, b) => b[1] - a[1]) : l : []; };
  const series = () => opt.cup && !opt.solo ? 0 : opt.best; // victoires à atteindre, 0 : sans fin
  const cleanChamp = c => c && Array.isArray(c.who) && c.who.length ? { kit: TEAMS[c.kit] ? c.kit : 0, who: c.who.slice(0, 5).map(p => ({ name: Net.cleanName(p.name), look: Kit.cleanLook(p.look) })) } : null;
  const here0 = () => party() || Net.role !== 'host';
  function drawSeries() {
    if (!room) return; const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, best = room.best, wins = room.wins || [], top = room.top || [], me = Net.cleanName(opt.name);
    // Série : une carte par joueur, avec un cube par victoire à atteindre ; à deux, ils se font face
    const close = best && !room.champ ? wins.filter(q => q[1] === best - 1).map(q => q[0]) : [];
    document.querySelectorAll('.series').forEach(e => {
      e.textContent = ''; if (!wins.length) return; const h = el('h2', '', best ? 'Série' : 'Victoires'), b = el('div', 'board' + (wins.length === 2 ? ' duel' : wins.length > 4 ? ' many' : '') + (best > 3 ? ' five' : ''));
      if (best) h.append(el('small', '', close.length ? `${listed(close)} à une victoire de la coupe` : `Premier à ${best} victoires`));
      for (const [n, w, last] of wins) { const p = el('div', 'p' + (n === me ? ' me' : '') + (last ? ' last' : '')); p.setAttribute('role', 'group'); p.setAttribute('aria-label', `${n}, ${w} victoire${w > 1 ? 's' : ''}${best ? ' sur ' + best : ''}`); p.append(el('b', '', n), best ? pips(w, best) : el('strong', '', w)); b.append(p); }
      e.append(h, b);
    });
    document.querySelectorAll('.scorers').forEach(e => { e.textContent = ''; if (!top.length) return; e.append(el('h2', '', 'Buteurs')); for (const [n, w] of top) { const p = el('span', '', n); p.append(el('b', '', w)); e.append(p); } });
    hudSeries(); drawChamp();
  }
  const listed = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1] : l[0];
  const pips = (w, best) => { const e = document.createElement('span'); e.className = 'pips'; for (let i = 0; i < best; i++) { const q = document.createElement('i'); if (i < w) q.className = 'on'; e.append(q); } return e; };
  // Pendant le match, à un contre un : les cubes de chacun sous le nom de son équipe
  function hudSeries() {
    const on = online() && room && room.best && m.all, side = on ? [0, 1].map(t => names.filter((n, i) => m.all[i] && m.all[i].t === t)) : [], ok = on && side[0].length === 1 && side[1].length === 1 && side[0][0] !== side[1][0];
    [0, 1].forEach(t => { const b = $('n' + t), old = b.querySelector('.pips'); if (old) old.remove(); if (!ok) return; const q = (room.wins || []).find(r => r[0] === side[t][0]); b.append(pips(q ? q[1] : 0, room.best)); });
  }
  // Série gagnée : l'écran de fin devient la remise de la coupe, avec les personnages des vainqueurs
  let champKey = '';
  function drawChamp() {
    const c = room && screen === 'end' ? room.champ : null, e = $('end'), key = c ? JSON.stringify(c) : ''; if (key === champKey) return; champKey = key; e.classList.toggle('champ', !!c); if (!c) return;
    const l = c.who.map(p => p.name); $('endTitle').textContent = `${listed(l)} ${l.length > 1 ? 'gagnent' : 'gagne'} la série !`;
    makeStage(c.who.map((p, i) => ({ team: 0, kit: TEAMS[c.kit], i: i + 1, gk: false, num: p.look.nb, look: p.look, ce: p.look.ce + 1 })), true); Audio2.start(); Audio2.play({ k: 'cup' });
  }
  function lobby() {
    const host = Net.role === 'host', here = party(); if (Net.role === 'guest') return;
    if (!here && !opt.solo && !playing) seat(); if (opt.solo && rivalKit === opt.team) rivalKit = pickRival();
    if (sharing()) { devices(); if (!playing) spread(); }
    const set = Object.fromEntries(LEGACY.map(k => [k, opt[k]]));
    room = { k: 'l', set, solo: opt.solo, fill: opt.fill, n: format(), min: opt.min, lv: opt.vs, place: opt.place, mini: opt.mini, law: opt.law, kits: here ? setupCup ? cupKits : [opt.team, rivalKit] : opt.solo ? [opt.team, rivalKit] : dealt(), playing, wins: tally(), best: series(), top: here ? [] : topGoals(3), champ: here ? null : champ, list: [{ name: Net.cleanName(opt.name), team: sharing() ? locals[0].team : opt.solo ? -1 : me0.team, off: opt.solo ? couchRoom() : !me0.on, pick: opt.team }, ...Net.guests.map((g, i) => ({ name: g.name, team: g.team, pick: g.pick, pad: g.pad, key: 'g' + i, sub: g.pad ? 'téléphone' : 'en ligne' })), ...(sharing() ? locals.slice(1).map(d => ({ name: devName(d), team: d.team, near: 1 })) : [])] };
    drawSeries();
    if (stage2 === 'sides') {
      room.list.push(...locals.filter(d => !d.off).map(d => ({ name: locName(d), team: d.team, key: 'd' + d.dev[0], sub: d.team < 0 ? 'ne joue pas' : devName(d) }))); drawSides(); return;
    }
    if (here) drawParty(); else { Net.guests.forEach((g, i) => { if (!g.pad) Net.to(g, { ...room, you: i + 1 }); }); drawLobby(0); }
  }

  /* ---------- « Jouer » : le réglage du match et les joueurs sur place ---------- */
  let setupCup = false, adding = false, lastPad = null, lastInn = null, lastN = 0, lastSolo = false;
  const partySay = t => { $('partyMsg').textContent = t; };
  function openSetup(cups) {
    Audio2.start(); setupCup = cups; adding = false; partySay('');
    // La manette qui vient de choisir « Jouer » est celle du premier joueur ; les autres rejoignent par un appui
    const pad = Input.used === 'pad' && body.classList.contains('pad') ? lastPad : null;
    locals = [{ main: true, dev: pad === null ? ['kb'] : ['kb', pad], team: -1, at: 0, look: opt.look }]; backToSetup();
  }
  function backToSetup() {
    cup = null; playing = false; stage2 = 'lobby'; if (mode !== 'demo') demo();
    $('o-rival').hidden = setupCup; $('setupTitle').textContent = setupCup ? 'Tournoi' : 'Régler le match'; show('setup'); lobby();
  }
  // Une manette appuie pendant le réglage. Vrai : c'est celle du premier joueur, elle commande le menu
  function padKey2(k, i) {
    const own = locals[0], d = locals.find(q => q.dev.includes(i)); if (d === own) return true;
    if (!d) {
      if (own.dev.join() === 'kb') { own.dev.push(i); lobby(); return true; }
      if (k === 'ok') { locals.push({ dev: [i], team: -1, at: 0, look: randomLook() }); Audio2.play({ k: 'ok' }); lobby(); }
    } else if (k === 'back') { locals = locals.filter(q => q !== d); Audio2.play({ k: 'back' }); lobby(); }
    return false;
  }
  $('addOne').onclick = () => {
    adding = !adding; partySay('');
    if (adding && !lite && Net.role !== 'host') {
      if (embedded) partySay('Les téléphones ne peuvent pas se connecter depuis cette page. Ouvre le jeu dans un onglet normal.');
      else { body.classList.add('couch'); $('qrParty').width = 0; partySay('Préparation du QR code…'); openRoom(false, t => { body.classList.remove('couch'); partySay(t); lobby(); }); }
    }
    lobby();
  };
  function drawParty() {
    if (screen !== 'setup' || !locals.length) return;
    const l = persons(), many = l.length > 1, own = locals[0], had = $('partyList').contains(document.activeElement), split = own.dev.length > 1 && !locals.some(d => d !== own && d.dev[0] === 'kb');
    $('party').hidden = !adding && !many && !own.off; $('addOne').setAttribute('aria-expanded', adding); $('qrBox').hidden = !adding || lite || !$('qrParty').width;
    $('addOne').querySelector('small').textContent = many ? `Vous êtes ${l.length}` : 'Une manette ou un téléphone';
        const box = $('partyList'); box.textContent = '';
    const row = (name, sub, acts) => { const e = document.createElement('li'), b = document.createElement('b'), s = document.createElement('small'); b.textContent = name; s.textContent = sub === name ? '' : sub; b.append(s); e.append(b); for (const [t, f] of acts) { const q = document.createElement('button'); q.textContent = t; q.onclick = () => { f(); lobby(); }; e.append(q); } box.append(e); return e; };
    for (const d of locals) row(locName(d), d.off ? 'ne joue pas' : devName(d), d.main ? [...(split ? [['Clavier à part', () => { own.dev.shift(); locals.push({ dev: ['kb'], team: -1, at: 0, look: randomLook() }); }]] : []), ...(many || d.off ? [[d.off ? 'Remettre' : 'Retirer', () => { d.off = !d.off; d.team = -1; }]] : [])]
      : [['Retirer', () => { locals = locals.filter(q => q !== d); if (d.dev[0] === 'kb') own.dev.unshift('kb'); }]]).className = d.off ? 'off' : '';
    for (const g of Net.guests) row(g.name, 'téléphone', []);
    if (had) (box.querySelector('button') || $('addOne')).focus({ preventScroll: true });
  }
  syncs.push(() => drawParty()); addEventListener('gamepaddisconnected', e => { if (screen === 'setup' && locals.length && !locals[0].dev.includes(e.gamepad.index)) { locals = locals.filter(d => !d.dev.includes(e.gamepad.index)); lobby(); } });
  // Seul : le match part tout de suite. À plusieurs : le mode, puis les côtés si besoin
  function playParty() {
    const l = persons(); if (!l.length) { partySay('Il faut au moins un joueur.'); return; }
    Audio2.start(); Audio2.play({ k: 'ok' }); rivalKit = pickRival();
    if (setupCup) { cupKits = draw4(); for (const p of l) p.team = -1; l.slice(0, 4).forEach((p, i) => { p.team = [0, 2, 1, 3][i]; }); startCup(people(), cupKits); return; }
    if (l.length === 1) { l[0].team = 0; kick(people(), [opt.team, rivalKit]); return; }
    askMode(() => { if (opt.solo || l.length !== 2 || persons().length !== 2) { openSides(); return; } l[0].team = 0; l[1].team = 1; kick(people(), [opt.team, rivalKit]); }, backToSetup);
  }
  // Mêmes joueurs, mêmes côtés ; si quelqu'un est arrivé ou parti, on repasse par les choix
  function rematch() { if (lastInn && persons().length === lastN && lastInn.every(p => !p.g || Net.guests.includes(p.g))) kick(lastInn, [opt.team, rivalKit], lastSolo); else playParty(); }

  /* ---------- « Prêt » entre deux matchs à plusieurs ---------- */
  // gate : ceux qu'on attend pour le match suivant (vide : pas d'attente). oks : ceux qui ont dit oui, chez l'hôte.
  // key : l'invité, ou le premier appareil d'un joueur d'ici
  // Tout le monde est prêt : 5 secondes de compte à rebours (startAt : heure du départ), annulé si l'un d'eux change d'avis ou s'en va
  let gate = null, gateKey = '', gateN = 0, startAt = 0, beep = 0; const oks = new Set();
  function waited() {
    const next = cup ? screen === 'cup' && cup.step < 3 : screen === 'end'; if (!next) return null;
    const all = cup ? cup.people : people(); if (all.length < 2 && (party() || !Net.guests.length)) return null; // seul : rien à attendre
    const pr = cup && pair(cup.step), l = cup ? all.filter(p => pr.includes(p.team)) : all, kits = cup ? cup.kits.map(i => TEAMS[i]) : dressed();
    return l.length ? l.map(p => { const key = p.g || (p.dev ? p.dev[0] : 'h'); return { key, g: p.g, dev: p.dev, name: p.g ? p.g.name : p.name, c: kits[p.team].c, ok: oks.has(key) }; }) : null;
  }
  // L'hôte surveille la liste à chaque image, et ne la renvoie que si elle change
  function tellGate() {
    const list = waited(), now = performance.now(), all = !!list && list.every(p => p.ok); if (!all) startAt = 0; else if (!startAt) startAt = now + 5000;
    if (all && now >= startAt) { startAt = 0; oks.clear(); if (cup) cupPlay(); else if (party()) rematch(); else launch(); return; }
    const sec = all ? Math.ceil((startAt - now) / 1000) : 0, key = list ? JSON.stringify([sec, Net.guests.length, list.map(p => [Net.guests.indexOf(p.g), p.name, p.c, p.ok])]) : ''; if (key === gateKey) return;
    gateKey = key; gate = list && { list, sec }; gateN++;
    for (const g of Net.guests) if (!g.pad) Net.to(g, { k: 'g', n: gateN, sec, list: list && list.map(p => ({ name: p.name, c: p.c, ok: p.ok })), you: list ? list.findIndex(p => p.g === g) : -1 });
    drawGate();
  }
  function regate() { if (Net.role === 'guest') drawGate(); else { gateKey = '-'; tellGate(); } }
  // who : 'kb', le numéro d'une manette, ou l'invité ; sans v, l'appui change d'avis
  function setOk(who, v) {
    const list = waited(); if (!list || performance.now() - shownAt < 1000) return; // un bouton pressé au coup de sifflet ne compte pas
    const here = list.filter(p => !p.g), p = typeof who === 'object' ? list.find(q => q.g === who) : here.find(q => !q.dev || q.dev.includes(who)) || (who === 'kb' && (here.find(q => !q.ok) || here[0]));
    if (!p || v === p.ok) return; if (p.ok) oks.delete(p.key); else oks.add(p.key); Audio2.play({ k: p.ok ? 'back' : 'ok' }); tellGate();
  }
  // Clic, Entrée ou doigt sur le bouton « Prêt » de cet écran
  function press() {
    if (Net.role !== 'guest') return setOk('kb'); const me = gate.list[gate.you];
    if (me && performance.now() - shownAt > 1000) { Audio2.play({ k: me.ok ? 'back' : 'ok' }); Net.ok(!me.ok); }
  }
  $('lobbyOk').onclick = () => { if (gate) press(); };
  function drawGate() {
    const guest = Net.role === 'guest', l = gate ? gate.list : [], mine = guest ? l.filter((p, i) => i === gate.you) : l.filter(p => !p.g), left = l.filter(p => !p.ok).length;
    document.querySelectorAll('.gate').forEach(u => { u.textContent = ''; for (const p of l) { const e = document.createElement('li'), s = document.createElement('small'), b = document.createElement('b'); b.textContent = p.name; e.className = p.ok ? 'ok' : ''; e.style.setProperty('--k', p.c); e.append(b); s.textContent = p.ok ? 'Prêt' : 'En attente'; e.append(s); u.append(e); } });
    const sec = gate ? gate.sec : 0; if (sec && sec !== beep) Audio2.play({ k: 'move' }); beep = sec;
    const text = !gate ? '' : sec ? 'Le match commence dans ' : guest && !mine.length ? 'Tu regardes le prochain match. Il part quand les joueurs sont prêts.' : mine.length && mine.every(p => p.ok) ? `On attend encore ${left} joueur${left > 1 ? 's' : ''}.` : 'Le match part quand tout le monde est prêt.';
    document.querySelectorAll('.gateMsg').forEach(e => { e.textContent = text; e.classList.toggle('count', !!sec); if (sec) { const n = document.createElement('b'); n.textContent = sec; e.append(n); } });
    if (gate) for (const id of ['again', 'cupGo', 'lobbyOk']) {
      const b = $(id), was = b.hidden; b.hidden = guest ? !mine.length : id === 'lobbyOk'; b.textContent = mine.length && mine.every(p => p.ok) ? 'Annuler' : 'Prêt';
      if (guest && was && !b.hidden && b.offsetParent && !sure) b.focus({ preventScroll: true });
    } else { $('lobbyOk').hidden = true; if (guest) $('again').hidden = $('cupGo').hidden = true; else { $('again').textContent = cup ? 'Suite du tournoi' : champ ? 'Nouvelle série' : 'Revanche'; if (cup) $('cupGo').textContent = cupWord(cup.step); } }
    if (guest) { $('endWait').textContent = gate ? '' : 'L’hôte lance la suite.'; if (gate && screen === 'cup') $('cupMsg').textContent = ''; }
  }

  // Ping de chaque invité avec l'hôte, à côté de son nom ; l'hôte n'en a pas, le match tourne chez lui
  function drawPings() {
    document.querySelectorAll('#lobby .ping').forEach(e => { const p = pings[e.dataset.i]; e.textContent = p ? `${p} ms` : '…'; e.dataset.q = !p ? '' : p < 60 ? 'ok' : p < 120 ? 'mid' : 'bad'; });
  }
  function drawLobby(you) {
    you0 = you; if (Net.role === 'host') pings = [0, ...Net.guests.map(g => g.ping)];
    $('lobbyCode').textContent = Net.code; const pads = Net.guests.filter(g => g.pad).length;
    const solo = !!room.solo; body.classList.toggle('solo', solo); body.classList.toggle('fill', !!room.fill); const nb = [0, 1].map(t => room.fill ? room.n : room.list.filter(p => !p.off && p.team === t).length), kept = document.activeElement;
    if (Net.role === 'host') { $('launch').textContent = solo && nb[0] && nb[1] ? `Lancer le ${nb[0]} contre ${nb[1]}` : 'Lancer le match'; $('addPhone').textContent = solo ? 'Ajouter un joueur' : 'Ajouter un téléphone'; const own = locals[0]; $('splitBox').hidden = !solo || !own || !(apart || own.dev.length > 1); $('splitKb').textContent = apart ? 'Réunir clavier et manette' : 'Séparer clavier et manette'; }
    const cups = room.kits.length > 2, me = room.list[you], seated = !solo && !!me && !me.off && me.team >= 0, vacant = [...room.kits.keys()].filter(t => !room.list.some(p => !p.off && p.team === t));
    // « Un joueur chacun » : l'hôte règle les deux équipes. Sinon chacun la sienne, et l'hôte celle de l'ordinateur s'il joue
    const step = (id, label, on, lock) => { const e = $(id); e.hidden = !on; e.tabIndex = lock ? -1 : 0; e.setAttribute('aria-disabled', !!lock); e.setAttribute('aria-label', label); e.firstElementChild.textContent = label; };
    step('l-team', solo ? 'À gauche' : 'Ton équipe', solo || seated, guest() && (solo || room.playing)); step('l-side', 'Ton équipe', solo, guest() && room.playing); step('l-rival', solo ? 'À droite' : 'Adversaire', solo || (!cups && vacant.length), guest());
    for (const id of ['l-solo', 'l-fill', 'l-n', 'l-mini', 'l-cup', 'l-best', 'l-min', 'l-place', 'l-law', 'l-lv']) { const e = $(id); e.tabIndex = guest() ? -1 : 0; e.setAttribute('aria-disabled', guest()); } sync();
    $('swap').hidden = !cups || !seated; $('join2').hidden = solo || Net.role !== 'host' || !(pads || !me0.on);
    $('join2').textContent = me0.on ? 'Ne pas jouer sur l’ordinateur' : 'Jouer aussi sur l’ordinateur';
    const rule = solo ? `Chacun garde son joueur et choisit son équipe, 5 au maximum. ${room.fill ? `L’ordinateur complète à ${room.n} contre ${room.n}.` : 'Les équipes peuvent être inégales.'}` : cups ? 'Chacun choisit et dirige son équipe. L’ordinateur prend les autres.' : 'Chacun choisit et dirige son équipe. Au-delà de deux, on regarde.';
    $('lobbyHint').textContent = rule; $('lobbyWait').textContent = room.playing ? 'Un match est en cours, tu entres au prochain.' : 'L’hôte lance le match quand tout le monde est là.';
    // Les joueurs, une ligne chacun : ceux qui jouent dans l'ordre des places, puis ceux qui regardent
    const L = $('l-team'), R = $('l-rival'), S = $('l-side'); $('l-solo').before(L, R, S); // ces choix vivent dans le tableau ; en « Un joueur chacun », les deux équipes du match restent dans les réglages
    const T = dressed(), el = (t, x, c) => { const e = document.createElement(t); if (x !== undefined) e.textContent = x; if (c) e.className = c; return e; }, box = $('roster'), head = el('tr'), body2 = el('tbody');
    for (const h of ['Joueur', 'Équipe', cups ? 'Match' : 'Rôle', 'Ping']) { const e = el('th', h); e.scope = 'col'; head.append(e); }
    const line = (name, t, role, i) => {
      const r = el('tr', undefined, i < 0 ? 'ai' : i === you ? 'me' : ''), n = el('td', name); if (i === you) n.append(el('small', 'toi')); r.append(n);
      const pick = solo ? i === you ? S : null : t < 0 ? null : i === you ? L : i < 0 && !R.hidden && !R.closest('tr') ? R : null; if (pick) { const c = el('td', undefined, 'pick'); c.append(pick); r.append(c); }
      else { const c = el('td', T[t] ? T[t].n : solo ? 'Regarde' : 'Regarde ce match'); if (T[t]) { const f = el('i'); f.style.background = `linear-gradient(115deg,${T[t].c} 62%,${T[t].r || T[t].s} 62%)`; c.prepend(f); } r.append(c); }
            const far = i > 0 && !room.list[i].near, g = el('td', far ? '' : '–'); if (far) { g.className = 'ping'; g.dataset.i = i; } r.append(el('td', cups ? t < 0 ? '–' : ROUND[t >> 1] : role), g); // en tournoi, savoir qui on rencontre compte plus que le rôle
       body2.append(r);
    };
    const who = room.list.map((p, i) => ({ ...p, i })).filter(p => !p.off), role = p => p.near ? 'Sur place' : p.i ? p.pad ? 'Téléphone' : 'Invité' : 'Hôte';
    if (solo) { who.forEach(p => line(p.name, p.team, role(p), p.i)); if (room.fill) [0, 1].forEach(t => { const n = room.n - who.filter(p => p.team === t).length; if (n > 0) line(n > 1 ? `${n} ordinateurs` : 'Ordinateur', t, '–', -1); }); }
    else { room.kits.forEach((_, t) => { const p = who.find(q => q.team === t); if (p) line(p.name, t, role(p), p.i); else line('Ordinateur', t, '–', -1); }); who.filter(p => p.team < 0).forEach(p => line(p.name, -1, role(p), p.i)); }
    const top = el('thead'); top.append(head); box.replaceChildren(top, body2); 
    const can = e => !e.hidden && e.tabIndex >= 0; if ([L, R, S].includes(kept) && (kept !== document.activeElement || !can(kept))) (can(kept) ? kept : [S, L].find(can) || $('leave')).focus({ preventScroll: true });
    drawPings();
  }
  // Ceux qui jouent, avec leur équipe ; les autres regardent
  function people() {
    const own = owner(), alone = party() && persons().length === 1, here = party() || opt.solo ? locals.filter(d => d.team >= 0).sort((a, b) => party() ? 0 : a.at - b.at).map(d => ({ team: d.team, name: alone ? opt.name : locName(d), look: d === own ? opt.look : d.look, g: null, dev: d.main && d.dev.join() === 'kb' ? ['kb', ...spare()] : d.dev })) : me0.on ? [{ team: me0.team, name: Net.cleanName(opt.name), look: opt.look, g: null }] : [];
    return [...here, ...Net.guests.map(g => ({ team: g.team, name: g.name, look: Kit.cleanLook(g.look), g }))].filter(p => p.team >= 0 && p.team < (party() ? setupCup ? 4 : 2 : sides()));
  }
  // Envoie un match à tous : inn = ceux qui jouent (équipe 0 ou 1), les autres regardent
  function kick(inn, kits, each = false) { // each : un joueur chacun
    const solo = each && !opt.fill;
    const slots = f => inn.map((p, i) => f(p) ? i : -1).filter(i => i >= 0);
    Audio2.start(); wide(); const o = { n: each ? format() : opt.n, minutes: opt.min, humans: inn.map(p => p.team), names: inn.map(p => p.name), looks: inn.map(p => p.look), place: opt.place, law: opt.law, mini: solo ? 1 : opt.mini, solo: +solo, own: +each, kits };
    if (champ) { champ = null; for (const p of [me0, ...locals, ...Net.guests, ...Net.seats]) { p.won = 0; p.last = false; } } // une nouvelle série commence, les buteurs de la soirée restent
    stage2 = 'lobby'; lastInn = inn; lastN = persons().length; lastSolo = each;
    if (Net.role === 'host') {
      playing = true; for (const g of Net.guests) g.slot = -1; inn.forEach((p, i) => { if (p.g) { p.g.slot = i; p.g.taps = {}; p.g.skill = null; } });
      lobby(); lastGo = { k: 'go', ...o, id: ++goId }; held = null; willT = 0; for (const g of Net.guests) if (!g.pad) Net.to(g, { ...lastGo, you: g.slot });
    }
    newMatch({ ...o, mode: Net.role === 'host' ? 'host' : 'local', level: opt.vs, mine: slots(p => !p.g || p.g.pad), hands: slots(p => !p.g), devs: inn.filter(p => !p.g && p.dev).map(p => p.dev) }); snapN = 0; show('play');
  }
  // Salon en ligne : le match, ou la revanche, avec les équipes du salon
  function launch() {
    if (Net.role !== 'host') return;
    if (opt.solo) {
      if (ready()) { say(''); kick(people(), [opt.team, rivalKit], true); return; }
      if (screen !== 'lobby') $('toLobby').click(); say(filled() ? 'Il faut au moins un joueur.' : 'Il faut au moins un joueur dans chaque équipe.');
      return;
    }
    seat();
    if (!people().length) { if (screen !== 'lobby') $('toLobby').click(); say('Scanne d’abord le QR code avec un téléphone, ou choisis de jouer aussi sur l’ordinateur.'); return; }
    say(''); const kits = dealt(); if (opt.cup) startCup(people(), kits); else kick(people(), kits);
  }

  /* ---------- tournoi : deux demi-finales, une finale, une coupe ---------- */
  const draw4 = () => { const l = Teams.others(opt.team).sort(() => Math.random() - 0.5); return [opt.team, ...l.slice(0, 3)]; };
  const ROUND = ['Demi-finale 1', 'Demi-finale 2', 'Finale'];
  const pair = i => i < 2 ? [i * 2, i * 2 + 1] : [0, 1].map(k => { const q = cup.res[k]; return q ? k * 2 + (q[0] > q[1] ? 0 : 1) : -1; });
  function startCup(list, kits) { cup = { kits, people: list, res: [null, null, null], step: 0, n: opt.n }; playing = Net.role === 'host'; cupNext(); }
  // Un match sans humain est joué en accéléré par l'ordinateur
  function simulate() {
    const q = Sim.create({ n: Math.min(cup.n, 5), minutes: 2, level: 1, humans: [], place: opt.place, mini: opt.mini });
    while (q.phase !== 'over' && q.clock < 600) { Sim.step(q); q.ev.length = 0; if (q.phase === 'goal' && q.pt > 0.2) Sim.resume(q); }
    if (q.score[0] === q.score[1]) q.score[Math.random() < 0.5 ? 0 : 1]++; return q.score.slice();
  }
  const cupView = () => { const v = { k: 'cup', kits: cup.kits, step: cup.step, res: cup.res, pairs: [0, 1, 2].map(pair), who: [0, 1, 2, 3].map(t => cup.people.filter(p => p.team === t).map(p => p.name)), n: cup.n }; if (cup.step === 3) { const [a, b] = cup.res[2]; v.win = v.pairs[2][a > b ? 0 : 1]; } return v; };
  function cupNext() {
    while (cup.step < 3 && !cup.people.some(p => pair(cup.step).includes(p.team))) cup.res[cup.step++] = simulate();
    const v = cupView();
    lastCup = v; if (Net.role === 'host') { Net.all(v); if (cup.step === 3) { playing = false; lobby(); } } showCup(v);
  }
  let lastCup = null;
  $('cupQuit').onclick = () => leaveCup(quit);
  const cupPlay = () => {
    if (cup.step === 3) { cupKits = draw4(); startCup(party() ? people() : cup.people, party() ? cupKits : dealt()); return; }
    const p = pair(cup.step); kick(cup.people.filter(q => p.includes(q.team)).map(q => ({ ...q, team: p.indexOf(q.team) })), p.map(t => cup.kits[t]));
  };
  $('cupGo').onclick = () => gate ? press() : cupPlay();
  const cupWord = step => step === 3 ? 'Nouveau tournoi' : step === 2 ? 'Jouer la finale' : 'Jouer la demi-finale';
  function showCup(v) {
    const T = t => TEAMS[v.kits[t]] || TEAMS[0], won = v.win >= 0, el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
    $('cup').classList.toggle('final', won); $('cupTitle').textContent = won ? `${T(v.win).n} gagne la coupe !` : 'Tournoi'; $('bracket').textContent = '';
    ROUND.forEach((name, i) => {
      const box = el('div', 'tie' + (i === v.step ? ' now' : '')); box.append(el('h2', '', name));
      v.pairs[i].forEach((t, k) => { const q = v.res[i], l = el('div', 'side' + (q && q[k] > q[1 - k] ? ' won' : '')), c = el('i'); if (t >= 0) c.style.background = T(t).c; const nm = el('b', '', t >= 0 ? T(t).n : 'À venir'); if (t >= 0 && v.who[t].length) nm.append(el('small', '', v.who[t].join(', '))); l.append(c, nm, el('strong', '', q ? q[k] : '')); box.append(l); });
      $('bracket').append(box);
    });
    const host = Net.role !== 'guest'; $('cupGo').hidden = !host; $('cupGo').textContent = cupWord(v.step);
    $('cupMsg').textContent = won ? (v.who[v.win].length ? 'Bravo ' + v.who[v.win].join(', ') + ' !' : 'L’ordinateur soulève la coupe, cette fois.') : host ? '' : 'L’hôte lance le prochain match.';
    if (won) {
      const list = Teams.lineup(T(v.win), Math.min(v.n, 5), false).map((p, i) => ({ team: 0, kit: T(v.win), i, gk: !i, num: p.num, look: p.look, ce: 1 + i % 4 }));
      makeStage(list, true); Audio2.start(); Audio2.play({ k: 'cup' });
    }
    oks.clear(); show('cup'); regate();
  }

  /* ---------- synchronisation ---------- */
  const q2 = v => Math.round(v * 100) / 100, q3 = v => Math.round(v * 1000) / 1000;
  let snapN = 0, evq = [], buf = [], skew = null, lag = 0, needs = [], delay = 70, still = false, sent = [], off = { x: 0, z: 0 }, lastS = null, gacc = 0;
  const STAGE = ['wait', 'walk', 'cell', 'back'];
  function broadcast() {
    if (!Net.guests.some(g => !g.pad)) { evq = []; return; } // que des téléphones : personne n'attend d'image
    if (snapN++ % 2) return; // 30 photos par seconde
    const v = cur, b = m.ball;
    const s = { k: 's', n: snapN, w: Math.round(performance.now()), ph: m.phase, pt: q2(m.pt), sc: m.score, tm: q2(m.time), g: m.gold ? 1 : 0, b: [q2(b.x), q2(b.y), q2(b.z), v.b.f], su: m.sup.map(q2), br: m.broken, pa: m.party ? 1 : 0, dm: Object.keys(m.dmg).map(k => k * 10 + m.dmg[k]), ow: b.owner ? b.owner.id : -1, tg: b.target ? b.target.id : -1,
      p: v.p.map((p, i) => [q2(p.x), q2(p.y), q2(p.z), q2(p.h), q2(p.v), q2(p.ph), p.a || 0, q2(p.t), p.d, q2(m.players[i].stam)]),
      c: m.ctrl.map((c, i) => { if (!c) return 0; const p = m.players[c.pid], g = Net.guests.find(q => q.slot === i); return [c.pid, c.attack ? 1 : 0, c.charge ? c.charge.k : 0, c.charge ? q2(c.charge.t) : 0, g ? g.seq : 0, q3(p.vx), q3(p.vz), c.press ? 1 : 0, c.tgt === undefined ? -1 : c.tgt]; }),
      sw: v.s.map(p => [q2(p.x), q2(p.y), q2(p.z), q2(p.h), q2(p.v), q2(p.ph), p.a || 0, q2(p.t), q2(p.d)]),
      rf: v.r && [q2(v.r.x), q2(v.r.z), q2(v.r.h), q2(v.r.v), q2(v.r.ph), v.r.a || 0, q2(v.r.t), q2(v.r.d)],
      cp: v.k && [q2(v.k.x), q2(v.k.y), q2(v.k.z), q2(v.k.h), q2(v.k.v), q2(v.k.ph), v.k.a || 0], jl: m.law ? m.players.map(p => p.jail ? [STAGE.indexOf(p.jail.st), q2(p.jail.left), p.jail.n] : p.card) : 0, // cartons et prison
      e: evq };
    if (m.phase === 'goal') s.ls = m.lastScorer; if (m.phase === 'over') s.st = m.stats;
    evq = []; Net.all(s);
  }
  function receive(d) {
    if (d.k === 'l' && Array.isArray(d.list)) {
      room = { ...d, ...Object.fromEntries(['wins', 'top'].map(k => [k, (Array.isArray(d[k]) ? d[k] : []).slice(0, 12).map(q => [Net.cleanName(q[0]), clamp(q[1] | 0, 0, 999), q[2] ? 1 : 0])])), best: d.best | 0, champ: cleanChamp(d.champ), set: Object.fromEntries(LEGACY.map(k => [k, (d.set || {})[k] | 0])), list: d.list.slice(0, 20).map(p => ({ name: Net.cleanName(p.name), team: clamp(p.team | 0, -1, 3), off: !!p.off, pick: TEAMS[p.pick] ? p.pick : -1, pad: !!p.pad, near: !!p.near })) }; busy(false); hashTo(Net.code); body.classList.add('guest'); you0 = d.you | 0; drawSeries();
      if (back2 && !d.playing && (mode === 'guest' || mode === 'host') && screen !== 'end') { demo(); show('lobby'); } if (!cutOff) back2 = false; // le match a fini sans nous
      drawLobby(you0); if (screen === 'online') { show('lobby'); say(''); }
    } else if (d.k === 'go') {
      const hum = d.humans.slice(0, 10).map(t => t ? 1 : 0); if (d.solo && [0, 1].some(t => { const n = hum.filter(h => h === t).length; return n < 1 || n > 5; })) return;
      { const { you, ...rest } = d; lastGo = { ...rest, humans: hum }; }
      const same = mode === 'guest' && d.id === goId && (mine.length ? mine[0] : -1) === d.you && m.phase !== 'over'; goId = d.id | 0; // retour dans le match qu'on avait à l'écran : rien à refaire
      buf = []; sent = []; skew = null; needs = []; off = { x: 0, z: 0 }; gacc = 0; if (same) return; lastS = null;
      gate = null; drawGate();
      newMatch({ mode: 'guest', n: fmtOf(d.n), minutes: +d.minutes || 3, level: 1, humans: hum, names: d.names.map(Net.cleanName), looks: Array.isArray(d.looks) ? d.looks.slice(0, 10) : [], place: d.place, mini: d.mini, law: d.law, solo: !!d.solo, own: !!d.own, kits: d.kits.map(i => TEAMS[i] ? i : 0), mine: d.you >= 0 ? [d.you] : [] });
      if (['lobby', 'end', 'online', 'cup', 'sides'].includes(screen)) show('play'); if (d.you < 0) banner('', 'Tu regardes ce match', 3);
    } else if (d.k === 'h') { if (d.opt && Array.isArray(d.rank) && Array.isArray(d.ppl)) will = d;
    } else if (d.k === 'w') {
      if (d.n > heldN) { heldN = d.n; still = !!d.name; waitFor({ re: !!d.re, name: d.name && Net.cleanName(d.name), sec: clamp(d.sec | 0, 0, 60) }); }
    } else if (d.k === 'g') {
      if (!(d.n > gateN)) return; gateN = d.n; // messages dans le désordre : seul le plus récent compte
      gate = Array.isArray(d.list) ? { you: d.you | 0, sec: clamp(d.sec | 0, 0, 5), list: d.list.slice(0, 10).map(p => ({ name: Net.cleanName(p.name), c: /^#[0-9a-f]{3,6}$/i.test(p.c) ? p.c : '#fff', ok: !!p.ok })) } : null; drawGate();
    } else if (d.k === 'cup') {
      const side = t => clamp(t | 0, -1, 3), num = v => clamp(v | 0, 0, 99);
      showCup({ kits: d.kits.map(i => TEAMS[i] ? i : 0), step: num(d.step), res: d.res.map(q => q && [num(q[0]), num(q[1])]), pairs: d.pairs.map(q => [side(q[0]), side(q[1])]), who: d.who.map(l => l.slice(0, 5).map(Net.cleanName)), n: fmtOf(d.n), win: d.win === undefined ? -1 : side(d.win) });
    } else if (d.k === 'e') { if (mode === 'guest') react(d.id | 0, d.e | 0);
    } else if (d.k === 's' && mode === 'guest' && d.p.length === m.players.length) {
      if (Array.isArray(d.e)) for (const e of d.e) m.ev.push(e);
      if (lastS && d.n < lastS.n) { events(d); return; }
      const now = performance.now(), sk = now - d.w; skew = skew === null ? sk : Math.min(skew + 0.05, sk);
      // Recul qu'il aurait fallu pour ne pas manquer d'image avant cette photo ; needs garde les 3 dernières secondes
      if (lastS && !still) { needs.push(sk - skew + d.w - lastS.w); if (needs.length > 90) needs.shift(); } lastS = d;
      m.phase = d.ph; m.pt = d.pt; m.party = d.pa ? 1 : 0; m.score = [d.sc[0] | 0, d.sc[1] | 0]; m.time = +d.tm; m.gold = !!d.g; if (d.ls) { m.lastScorer = { team: d.ls.team ? 1 : 0, num: d.ls.num | 0, own: !!d.ls.own, id: clamp(d.ls.id | 0, 0, m.players.length - 1) }; m.goalTeam = m.lastScorer.team; } if (d.st) m.stats = d.st.map(o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +v || 0])));
      m.sup = [+d.su[0] || 0, +d.su[1] || 0]; m.broken = Array.isArray(d.br) ? d.br.slice(0, 12).map(h => ({ x: +h.x || 0, y: +h.y || 0, z: +h.z || 0 })) : [];
      if (Array.isArray(d.dm)) { m.dmg = {}; for (const k of d.dm.slice(0, 200)) if (k >= 0 && k < 5000) m.dmg[Math.floor(k / 10)] = k % 10 > 1 ? 2 : 1; }
      m.ball.owner = m.players[d.ow] || null; m.ball.target = m.players[d.tg] || null;
      d.c.forEach((c, i) => { if (!c) { m.ctrl[i] = null; return; } const q = m.ctrl[i]; if (!q || !m.players[c[0]]) return; q.pid = c[0]; q.attack = !!c[1]; q.charge = c[2] ? { k: c[2], t: c[3] } : null; q.press = !!c[7]; q.tgt = c[8] | 0; });
      d.p.forEach((p, i) => { m.players[i].stam = +p[9]; });
      if (Array.isArray(d.jl) && m.law) d.jl.slice(0, m.players.length).forEach((q, i) => { const p = m.players[i]; p.jail = Array.isArray(q) ? { st: STAGE[q[0]] || 'cell', left: clamp(+q[1] || 0, 0, 60), n: clamp(q[2] | 0, 0, 4) } : null; p.card = p.jail ? 2 : clamp(q | 0, 0, 1); });
      const v = { w: d.w, b: { x: d.b[0], y: d.b[1], z: d.b[2], f: d.b[3] }, p: d.p.map((p, i) => ({ x: p[0], y: p[1], z: p[2], h: p[3], v: p[4], ph: p[5], a: p[6] || null, t: p[7], d: p[8], c: i % 5 })), s: (Array.isArray(d.sw) ? d.sw : []).slice(0, 2).map(p => ({ x: +p[0], y: +p[1], z: +p[2], h: +p[3], v: +p[4], ph: +p[5], a: p[6] || null, t: +p[7], d: +p[8] })), r: Array.isArray(d.rf) ? { x: +d.rf[0], y: 0, z: +d.rf[1], h: +d.rf[2], v: +d.rf[3], ph: +d.rf[4], a: d.rf[5] || null, t: +d.rf[6] || 0, d: +d.rf[7] || 1 } : null, k: Array.isArray(d.cp) ? { x: +d.cp[0], y: +d.cp[1], z: +d.cp[2], h: +d.cp[3], v: +d.cp[4], ph: +d.cp[5], a: d.cp[6] || null, t: 0, d: 1 } : null };
      buf.push(v); if (buf.length > 40) buf.shift();
      if (d.ph === 'play' || (d.ph === 'goal' && d.pt < 0.7)) { ring.push(v); if (ring.length > 65) ring.shift(); } else if (d.ph === 'kickoff') { ring = []; if (replay) stopReplay(); }
      events();
    }
  }
  // Photo en retard : chacun continue un court instant sur sa lancée au lieu de se figer
  function ahead(i, t) {
    const a = buf[i], p = buf[i - 1], over = Math.min(t - a.w, 60); if (!p || over <= 0 || m.phase !== 'play' || a.w - p.w > 200) return a;
    const v = blend(p, a, 1 + over / (a.w - p.w)); v.b.y = Math.max(v.b.y, Math.min(a.b.y, 0.2)); return v;
  }
  // Vue de l'invité : photos interpolées, avec son propre joueur anticipé pour effacer le délai
  const feting = c => !!c && m.phase === 'goal' && !!m.party && c.t === m.goalTeam; // ce joueur fête un but, stick en main
  // Il suit la qualité de la liaison : proche du direct quand elle est régulière, plus en retrait quand les photos arrivent par à-coups
  function guestView(dt) {
    if (!buf.length) return cur;
    if (needs.length > 15) { const l = needs.slice().sort((a, b) => a - b), aim = clamp(l[Math.floor(l.length * 0.95)] + 10, 50, 200); delay += clamp(aim - delay, -40 * dt, 120 * dt); }
    const t = performance.now() - skew - delay; let i = buf.length - 1; while (i > 0 && buf[i].w > t) i--;
    const a = buf[i], b = buf[i + 1], v = b ? blend(a, b, clamp((t - a.w) / (b.w - a.w || 1), 0, 1)) : ahead(i, t);
    const c = m.ctrl[mine[0]]; if (!c) return v;
    const me = v.p[c.pid], raw = lastS.p[c.pid], sc = lastS.c[mine[0]]; let tx = 0, tz = 0;
    const out = Sim.reg(m, me.x, me.z) >= 0 ? Sim.OUT : 0;
    if (sc && (!raw[6] || raw[6] === 'cele') && (m.phase === 'play' || feting(c)) && m.ball.target !== m.players[c.pid] && !c.press && screen === 'play') {
      const q = { x: raw[0], z: raw[2], vx: sc[5], vz: sc[6], ball: lastS.ow === c.pid }; for (const s of sent) if (s.n > sc[4]) Sim.glide(q, s.i, raw[9]);
      tx = clamp(q.x, -m.L / 2 - out + 0.3, m.L / 2 + out - 0.3) - me.x; tz = clamp(q.z, -m.W / 2 - out + 0.3, m.W / 2 + out - 0.3) - me.z;
      const l = Math.hypot(tx, tz); if (l > 2.5) { tx *= 2.5 / l; tz *= 2.5 / l; }
    }
    const k = 1 - Math.exp(-dt * 14); off.x += (tx - off.x) * k; off.z += (tz - off.z) * k;
    const o = { b: { ...v.b }, p: v.p.slice(), s: v.s, r: v.r, k: v.k }; o.p[c.pid] = { ...me, x: me.x + off.x, z: me.z + off.z };
    if (m.ball.owner === m.players[c.pid]) { o.b.x += off.x; o.b.z += off.z; } return o;
  }

  function navigate(k, who = 'kb') {
    if (sure) { // une question est posée : elle seule répond, et pas depuis un téléphone
      if (typeof who === 'object') return;
      if (k === 'back') { Audio2.play({ k: 'back' }); return unask(); } if (k === 'start') return;
    }
    if (!sure && screen === 'sides') return sideKey(k, who);
    // Au salon, une deuxième manette ne commande pas le menu : elle choisit son côté
    if (!sure && screen === 'lobby' && sharing() && typeof who !== 'object' && k !== 'back') { const p = locals.find(d => !d.main && d.dev.includes(who)); if (p) { if (k === 'left' || k === 'right') shift(p, k === 'left' ? -1 : 1); return; } }
    if (typeof who === 'number') { if (screen === 'menu') lastPad = who; if (screen === 'setup' && !padKey2(k, who)) return; }
    if (screen === 'setup' && k === 'back' && typeof who === 'object') return; // un téléphone ne ferme pas la partie des autres
    if (k === 'start') { if (screen === 'play') return pause(); if (screen === 'pause') return show('play'); if (screen === 'menu') return openSetup(false); if (screen === 'setup') return playParty(); }
    if (screen === 'play') return;
    if (!sure && tabs[screen] && (k === 'lb' || k === 'rb')) { Audio2.play({ k: 'move' }); return openTab(screen, tabs[screen].at + (k === 'lb' ? -1 : 1)); }
    if (k === 'back' && ['lobby', 'cup', 'end'].includes(screen)) {
      // Le téléphone d'un invité ne ferme rien ; et un tir pressé au coup de sifflet ne doit pas quitter l'écran de fin
      if (typeof who === 'object' || (screen === 'end' && performance.now() - shownAt < 1000)) return;
      Audio2.play({ k: 'back' }); if (screen === 'lobby') leaveLobby(); else if (screen === 'cup') leaveCup(quit); else leaveEnd(); return;
    }
    if (k === 'back') { Audio2.play({ k: 'back' }); if (screen === 'perso') leavePerso(); else if (screen === 'help') show(back); else if (screen === 'setup') toMenu(); else if (screen === 'pause') show('play'); else if (screen === 'online') toMenu(); else if (screen === 'mode') modeBack(); else if (screen === 'train') leaveTrain(); return; }
    const root = $(sure ? 'sure' : screen), list = [...root.querySelectorAll('button,input,[role=spinbutton]')].filter(b => b.offsetParent && !b.disabled && b.tabIndex >= 0), a = document.activeElement;
    if (k === 'ok' && gate && Net.role !== 'guest' && a.classList.contains('okgo') && list.includes(a)) { Audio2.start(); return setOk(who); } // chacun répond pour soi
    if (k === 'ok') { Audio2.start(); if (list.includes(a)) a.click(); return; }
    if (screen === 'help' && !sure) { // haut et bas font défiler ; tout en bas, on arrive sur « Fermer »
      const box = root.querySelector('.scroll'), end = box.scrollTop + box.clientHeight >= box.scrollHeight - 2, on = a.id === 'closeHelp' || a.id === 'introAgain';
      if (on && (k === 'left' || k === 'right')) { const b = $(a.id === 'closeHelp' ? 'introAgain' : 'closeHelp'); if (b && b.offsetParent) { b.focus(); Audio2.play({ k: 'move' }); } }
      else if (k === 'left' || k === 'right') { Audio2.play({ k: 'move' }); openTab('help', tabs.help.at + (k === 'left' ? -1 : 1)); }
      else if (k === 'down' && end) $('closeHelp').focus(); else if (k === 'up' && on) $('h-' + tabs.help.at).focus(); else box.scrollBy(0, k === 'down' ? 90 : -90); return;
    }
    if (!list.includes(a)) { if (list[0]) list[0].focus(); return; }
    // Le panneau des joueurs, à droite des réglages
    if (a.id === 'addOne' && k === 'right' && $('party').offsetParent && $('party').querySelector('button')) return $('party').querySelector('button').focus();
    if ($('party').contains(a) && k === 'left' && !a.previousElementSibling.matches('button')) return $('addOne').focus();
    if (a.role === 'tab' && (k === 'left' || k === 'right')) { Audio2.play({ k: 'move' }); return openTab(screen, tabs[screen].at + (k === 'left' ? -1 : 1)); }
    if (steps[a.id] && (k === 'left' || k === 'right')) return steps[a.id](k === 'left' ? -1 : 1);
    // Salon : gauche et droite changent une valeur ; haut et bas parcourent le tableau, puis les réglages, puis les boutons, en boucle
    if (screen === 'lobby' && !sure && (k === 'up' || k === 'down')) {
      const s = list.filter(b => steps[b.id]).sort((p, q) => !!q.closest('tr') - !!p.closest('tr')), low = $('launch').offsetParent ? $('launch') : $('lobbyOk').offsetParent ? $('lobbyOk') : $('leave'), ring = [$('copy'), ...s, low], inGo = a.closest('.go'), i = inGo ? ring.length - 1 : a.closest('.codeline') ? 0 : ring.indexOf(a), b = ring[(i + (k === 'up' ? -1 : 1) + ring.length) % ring.length];
      b.focus(); b.scrollIntoView({ block: 'nearest' }); Audio2.play({ k: 'move' }); return;
    }
    const r = a.getBoundingClientRect(), dx = k === 'left' ? -1 : k === 'right' ? 1 : 0, dy = k === 'up' ? -1 : k === 'down' ? 1 : 0;
    if (!dx && !dy) return;
    let best = null, bs = 1e9;
    for (const b of list) {
      if (b === a) continue;
      const q = b.getBoundingClientRect(), x = q.left + q.width / 2 - r.left - r.width / 2, y = q.top + q.height / 2 - r.top - r.height / 2;
      const along = x * dx + y * dy, side = Math.abs(dx ? y : x); if (along < 8 || (dx && side > 20)) continue;
      const s = along * (dy ? 3 : 1) + side; if (s < bs) { bs = s; best = b; }
    }
    if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); Audio2.play({ k: 'move' }); }
  }
  addEventListener('keydown', e => {
    Audio2.start();
    if (e.code === 'Escape') { if (screen === 'play') { Audio2.play({ k: 'back' }); pause(); } else navigate('back'); return; }
    if (screen === 'play') { if (!e.repeat && mode !== 'guest' && ['Enter', 'KeyJ'].includes(e.code)) { if (replay) endReplay(); else if (m.phase === 'entry') endIntro(); } if (e.code === 'Tab') e.preventDefault(); return; }
    if (e.repeat && e.code === 'Enter' && gate) { e.preventDefault(); return; } // Entrée restée enfoncée : un seul « Prêt »
    const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.code];
    if (e.target.getAttribute && e.target.getAttribute('role') === 'spinbutton' && ['Enter', 'Space'].includes(e.code)) { e.preventDefault(); navigate('ok'); return; }
    if (k && !(e.target.tagName === 'INPUT' && (k === 'left' || k === 'right'))) navigate(k);
  });
  addEventListener('blur', () => { if (mode === 'local') pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && (mode === 'local' || couch())) pause(); });
  addEventListener('gamepaddisconnected', () => { if (mode === 'local') pause(); });
  addEventListener('gamepadconnected', () => { body.classList.add('pad'); });

  // Bandeau façon jeu de combat : un portrait, un nom et une jauge de chaque côté du chrono. La jauge suit la largeur du nom
  function placeSup() {
    const box = $('score'); if (!box.offsetWidth) return;
    [0, 1].forEach(t => { const b = $('n' + t), e = $('sup').children[t]; e.style.setProperty('--x', b.offsetLeft + 'px'); e.style.setProperty('--w', b.offsetWidth + 'px'); });
  }
  // Portrait en pixels : la personne qui dirige l'équipe, sinon son premier joueur de champ
  function bust(t) {
    const c = m.ctrl.find(q => q && q.t === t), p = (c && m.players[c.star]) || m.players.find(q => q.team === t && !q.gk); if (!p) return;
    const l = looks[p.id], key = [kit[t].c, kit[t].s, p.id, JSON.stringify(l || 0)].join(), e = $('f' + t); if (e.dataset.key === key) return; e.dataset.key = key;
    const g = e.getContext('2d'), i = p.id % (m.players.length / 2), sk = l ? Kit.SKIN[l.sk] : Kit.SKIN[(i * 2 + t) % 6], hr = l ? Kit.LOOK.hc[l.hc] : Kit.HAIR[(i + t * 3) % 6], r = (q, ...a) => { g.fillStyle = q; g.fillRect(...a); };
    r('#0f1d3d', 0, 0, 16, 16); r(kit[t].c, 1, 13, 14, 3); r(kit[t].s || '#fff', 6, 13, 4, 1); r(sk, 6, 12, 4, 1); r(sk, 3, 3, 10, 9); r(hr, 3, 1, 10, 3); r(hr, 2, 2, 1, 5); r(hr, 13, 2, 1, 5);
    r('#16264a', 5, 6, 2, 2); r('#16264a', 9, 6, 2, 2); if (l && l.fa === 1) r(hr, 3, 10, 10, 2); r('#8d3a34', 6, 9, 4, 1);
  }
  if (window.ResizeObserver) { const o = new ResizeObserver(placeSup); ['score', 'n0', 'n1'].forEach(id => o.observe($(id))); }
  function hud() {
    [0, 1].forEach(i => { $('n' + i).firstChild.textContent = kit[i].n; bust(i); $('s' + i).textContent = m.score[i]; });
    hudSeries();
  }
  function banner(t, s = '', d = 1.6) { const b = $('banner'); b.children[0].textContent = t; b.children[1].textContent = s; b.classList.add('on'); bannerT = d; }
  const air = c => c.attack && !mate(c) && c.lift > 0;
  const mate = c => { const o = m.ball.owner; return !!(c.fixed && o && o.team === c.t && o.id !== c.pid); }; // le ballon est à un partenaire
  // Ce que fait chaque bouton pour ce joueur, en ce moment
  function words(c) {
    const fete = feting(c) && !replay, t = fete ? { pass: 'Ralenti', shoot: 'Sauter', lob: 'Glisser', thru: 'Danser' } : mate(c) ? { pass: 'Demander', shoot: 'Reprise', lob: 'En l’air', thru: 'Profondeur' } : c.attack ? { pass: 'Passe', shoot: 'Tir', lob: 'Centre', thru: air(c) ? 'Lobée' : 'Profondeur' } : { pass: 'Presser', shoot: 'Tacle', lob: 'Glisser', thru: m.solo ? 'Presser' : m.mini ? 'Renfort' : 'Gardien' };
    return { t, atk: !!c.attack && !fete, fete };
  }
  // Un seul joueur, au téléphone : l'aide montre les boutons de son écran
  const phone = () => !hands.length && mine.length > 0, keysOf = () => phone() ? { pass: '✕', shoot: '○', lob: '□', thru: '△', pad: true } : Input.labels();
  function padHelp() {
    const c = m.ctrl[phone() && mine.length === 1 ? mine[0] : hands[0]]; $('pad').style.visibility = c ? 'visible' : 'hidden'; if (!c) return;
    const l = keysOf(), { t, atk, fete } = words(c), key = l.pass + Object.values(t) + atk + fete; if (key === padKey) return; padKey = key;
    body.classList.toggle('fete', fete);
    Touch.ball(atk);
    const pos = { thru: [107, 24], pass: [107, 106], lob: [42, 65], shoot: [172, 65] };
    $('pad').innerHTML = Object.keys(pos).map(k => `<div style="left:${pos[k][0]}px;top:${pos[k][1]}px"><kbd>${l[k]}</kbd>${t[k]}</div>`).join('');
  }
  // Jauges de super frappe sous le score
  function gauge() {
    const c = m.ctrl[mine[0]], key = m.sup.map(v => Math.round(v * 100)).join() + (c ? c.t : ''); if (key === gaugeKey) return; gaugeKey = key;
    [...$('sup').children].forEach((e, i) => { e.style.setProperty('--v', m.sup[i]); e.style.setProperty('--k', kit[i].c); e.classList.toggle('full', m.sup[i] >= 1); });
    body.classList.toggle('ready', !!c && m.sup[c.t] >= 1);
  }
  // Nom affiché d'un joueur : le sien, celui de la personne qui le garde, sinon son numéro
  const called = p => p.nick || names[m.ctrl.findIndex(c => c && c.fixed && c.star === p.id)] || (looks[p.id] && !online() && opt.name) || `Numéro ${p.num}`;
  // Joueurs exclus, sous le score : nom et secondes restantes
  function cells() {
    const l = m.players.filter(p => p.jail), key = l.map(p => [p.id, p.jail.st, Math.ceil(p.jail.left)]).join(); if (key === jailKey) return; jailKey = key;
    const box = $('jail'); box.textContent = '';
    for (const p of l) { const e = document.createElement('div'), n = document.createElement('b'), s = document.createElement('span'), t = Math.ceil(p.jail.left); e.style.setProperty('--k', kit[p.team].c); n.textContent = called(p); s.textContent = p.jail.st === 'back' ? 'Libre' : p.jail.st === 'cell' ? '0:' + String(t).padStart(2, '0') : 'Exclu'; e.append(n, s); box.append(e); }
  }
  /* ---------- émotes ---------- */
  const { FACES, NAMES, pixels, face } = Emotes;
  // Petits dessins du menu, dans le même style que les émotes
  const ICONS = {
    play: '__wwww__/_wwkkww_/wkwwwwkw/wwwkkwww/wwwkkwww/wkwwwwkw/_wwkkww_/__wwww__',
    toTrain: '___rr___/___rr___/__wwww__/__rrrr__/_wwwwww_/_rrrrrr_/_rrrrrr_/kkkkkkkk', toCup: '_yyyyyy_/yyywyyyy/y_ywyy_y/yyywyyyy/__yyyy__/___yy___/___yy___/__rrrr__', toOnline: '__bbbb__/_bbwwbb_/bbwwwbbb/bbbwwwwb/bwbbwwwb/bwwbbwbb/_bwwbbb_/__bbbb__',
    modeDuel: '_rr__bb_/_rr__bb_/__w__w__/rr_ww_bb/rr_ww_bb/__w__w__/_rr__bb_/_rr__bb_', modeSolo: '__yyyy__/__yyyy__/__wwww__/yywwwwyy/__yyyy__/__yyyy__/__w__w__/__w__w__',
    addOne: '_bbbbbb_/_bwwwwb_/_bwrrwb_/_bwrrwb_/_bwwwwb_/_bwwwwb_/_bbkkbb_/_bbbbbb_',
    music: '__wwwwww/__wwwwww/__w____w/__w____w/__w____w/_ww__www/www__www/_w____w_',
    toPerso: '_rrrrrr_/rrrrrrrr/rkkkkkkr/_wkwwkw_/_wkwwkw_/_wwwwww_/_wwrrww_/__wwww__', toHelp: '________/_wwwwww_/wwkwwwrw/wkkkwwww/wwkwwrww/wwwwwwww/ww____ww/w______w'
  };
  for (const id in ICONS) $(id).prepend(pixels(ICONS[id]));
  const last = {};
  // Montre l'émote au-dessus du joueur
  function react(pid, e) { if (!m.players[pid] || !FACES[e - 1]) return; if (emos[pid]) emos[pid].el.remove(); const el = document.createElement('div'); el.className = 'emo'; el.append(face(e)); $('emos').append(el); emos[pid] = { t: 2, el }; Audio2.play({ k: 'emo', e }); }
  function say2(pid, e) { react(pid, e); if (mode === 'host') Net.all({ k: 'e', id: pid, e }); }
  // Aide-mémoire : l'émote de chaque direction de la croix, ou de chaque chiffre au clavier
  let emoFor = null;
  function emoKeys() {
    const pad = Input.labels().pad; if (pad === emoFor) return; emoFor = pad;
    const box = $('emoKeys'); box.textContent = ''; box.className = pad ? 'cross' : '';
    for (let e = 1; e <= (pad ? 4 : 6); e++) { const d = document.createElement('div'); d.append(face(e)); if (!pad) { const k = document.createElement('kbd'); k.textContent = e; d.append(k); } box.append(d); }
    if (pad) box.append(document.createElement('i'));
  }
  function emote(slot, e) {
    const hint = slot === hands[0] && $('emoKeys').children[e - 1]; if (hint && hint.animate) hint.animate([{ transform: 'scale(1.35)' }, { transform: 'none' }], 260);
    const now = performance.now(), c = m.ctrl[slot]; if (!c || !FACES[e - 1] || now - (last[slot] || -1e4) < 700) return; last[slot] = now;
    if (mode === 'guest') { Net.emote(e); react(c.pid, e); } else say2(c.pid, e);
  }
  const toggleEmo = v => { $('emoPanel').hidden = v; };
  $('emoBtn').append(face(1)); $('emoBtn').onclick = () => toggleEmo(!$('emoPanel').hidden);
  NAMES.forEach((t, i) => { const b = document.createElement('button'); b.tabIndex = -1; b.setAttribute('aria-label', t); b.append(face(i + 1)); b.onclick = () => { emote(hands[0], i + 1); toggleEmo(true); }; $('emoPanel').append(b); });
  const rc = $('radar').getContext('2d');
  function radar(v) {
    const W = 340, H = 220, s = Math.min((W - 6) / (m.L + 2 * Sim.OUT), (H - 6) / (m.W + 2 * Sim.OUT)); rc.clearRect(0, 0, W, H); rc.save(); rc.translate(W / 2, H / 2);
    rc.fillStyle = 'rgba(18,30,62,.35)'; rc.fillRect(-(m.L / 2 + Sim.OUT) * s, -(m.W / 2 + Sim.OUT) * s, (m.L + 2 * Sim.OUT) * s, (m.W + 2 * Sim.OUT) * s);
    rc.fillStyle = 'rgba(18,30,62,.62)'; rc.fillRect(-m.L * s / 2, -m.W * s / 2, m.L * s, m.W * s); rc.strokeStyle = 'rgba(255,255,255,.75)'; rc.lineWidth = 3; rc.strokeRect(-m.L * s / 2, -m.W * s / 2, m.L * s, m.W * s);
    rc.fillStyle = '#ffd046'; for (const k in m.dmg) if (k < 400 && m.dmg[k] > 1) { const q = Sim.panelAt(m, +k), v = k < 200; rc.fillRect(q.x * s - (v ? s : 3), q.z * s - (v ? 3 : s), v ? 2 * s : 6, v ? 6 : 2 * s); }
    rc.beginPath(); rc.moveTo(0, -m.W * s / 2); rc.lineTo(0, m.W * s / 2); rc.stroke();
    v.p.forEach((p, i) => { if (p.y < -9) return; const q = m.players[i], me = mine.some(k => m.ctrl[k] && m.ctrl[k].pid === i), r = (me ? 11 : 8) - (m.f > 5 ? 1 : 0); rc.fillStyle = me ? '#ffd046' : kit[q.team].s; rc.fillRect(p.x * s - r, p.z * s - r, r * 2, r * 2); rc.fillStyle = kit[q.team].c; rc.fillRect(p.x * s - r + 3, p.z * s - r + 3, r * 2 - 6, r * 2 - 6); });
    rc.fillStyle = '#16264a'; rc.fillRect(v.b.x * s - 7, v.b.z * s - 7, 14, 14); rc.fillStyle = '#fff'; rc.fillRect(v.b.x * s - 5, v.b.z * s - 5, 10, 10); rc.restore();
  }

  /* ---------- évènements du match ---------- */
  const shook = (...a) => { hands.forEach((_, i) => Input.rumble(devs.length > 1 ? devs[i] : i, devs.length > 1, ...a)); for (const g of Net.guests) if (g.pad && g.slot >= 0) Net.to(g, { k: 'r', ms: a[2] }); };
  const ACRO = { bike: ['Retourné !', 'Quel retourné !'], diver: ['Tête plongeante !', 'Tête plongeante !'], volley: ['Volée !', 'Quelle volée !'] }; // geste : au-dessus du joueur, puis au but
  function events() {
    if (mode === 'host') evq.push(...m.ev);
    for (const e of m.ev) {
      if (st.crowd.on(e, m, !!drill) && mode !== 'demo') Audio2.play({ k: 'flare' });
      if (mode === 'demo') { if (e.k === 'goal') hype = 1; continue; }
      const at = e.x !== undefined ? +e.x : m.players[e.id] ? m.players[e.id].x : cur.b.x, sad = e.k === 'goal' && mine.length > 0 && mine.every(i => m.ctrl[i] && m.ctrl[i].t !== e.team);
      if (!drill) Chants.event(e, m);
      Audio2.play(e.k === 'ask' ? { k: 'call' } : sad ? { ...e, sad } : e, (at - look.x) / 16);
      // Bref arrêt sur image, réservé aux grands moments pour ne pas hacher le jeu
      if (!calm) stop = Math.max(stop, { boom: 0.07, super: 0.16 }[e.k] || 0);
      if (e.k === 'shot') punch = 0.8 + clamp(+e.p, 0, 1) * 1.6; if (e.k === 'super') punch = 4;
      if (e.k === 'shot') { hype = Math.max(hype, 0.45); shake = Math.max(shake, clamp(+e.p, 0, 1) * 0.12); shook(0.3, 0.5, 90); }
      if (e.k === 'tackle' || e.k === 'trip') { shake = 0.12; shook(0.7, 0.3, 130); }
      if (e.k === 'post') { hype = 0.8; shake = 0.2; banner('Poteau !', '', 0.8); shook(1, 0.4, 200); }
      if (e.k === 'fans') hype = 1; // la tribune renvoie le ballon
      if (e.k === 'save') { hype = Math.max(hype, 0.7); shake = 0.15; }
      if (e.k === 'boom') { hype = Math.max(hype, 0.6); shake = 0.22; shook(1, 0.6, 180); }
      if (e.k === 'super') { hype = 1; shake = 0.35; shook(1, 1, 350); banner('Super !', '', 0.8); }
      if (e.k === 'break') { shake = e.s ? 0.12 : 0.45; if (!e.s) shook(0.8, 0.8, 250); }
      if (e.k === 'ready' && mine.some(i => m.ctrl[i] && m.ctrl[i].t === e.team)) banner('', 'Super frappe prête : maintiens Tir à fond', 2.2);
      if (e.k === 'entry') { hype = 0.8; if (!m.entry) banner(kit[0].n, `contre ${kit[1].n}`, 2); }
      const run = e.n > 1 ? ` x${e.n | 0}` : ''; // longueur de la série en cours
      if (e.k === 'skill') { says[e.id] = { t: e.won ? 1.2 : 0.9, s: e.name + (e.won ? ' !' : '') + run }; if (e.won) { hype = Math.max(hype, 0.8); shook(0.2, 0.6, 90); if (!calm) stop = Math.max(stop, 0.05); } }
      if (e.k === 'pure') { says[e.id] = { t: 0.9, s: 'Parfait !' }; shook(0.2, 0.6, 90); }
      if (e.k === 'ask') says[e.id] = { t: 1, s: e.s };
      if (e.k === 'duo' && m.players[e.id] && mine.some(i => m.ctrl[i] && m.ctrl[i].t === m.players[e.id].team)) says[e.id] = { t: 1.1, s: e.s };
      if (e.k === 'acro' && ACRO[e.g]) { hype = 1; says[e.id] = { t: 1.1, s: ACRO[e.g][0] + run + (e.pure ? ' Parfait !' : '') }; if (!calm && e.g !== 'volley') stop = Math.max(stop, 0.06); }
      if (e.k === 'whistle' && !m.score[0] && !m.score[1] && m.clock < 4 && mode !== 'guest') banner('Jouez !', '', 0.7);
      if (e.k === 'far') banner('', 'Trop loin : tire depuis le camp adverse', 1.6);
      if (e.k === 'sly') says[e.id] = { t: 1.1, s: 'Pas vu !' };
      if (e.k === 'card') { const p = m.players[e.id]; hype = Math.max(hype, e.c ? 1 : 0.5); if (p) banner(e.c ? 'Carton rouge !' : '', !e.c ? `Carton jaune pour ${called(p)}` : e.j ? `${called(p)} part en prison` : `Super frappe pour ${kit[1 - p.team].n}`, e.c ? 1.8 : 1.4); }
      if (e.k === 'jail') { shake = Math.max(shake, 0.1); says[e.id] = { t: 1.4, s: 'En prison !' }; }
      if (e.k === 'free') says[e.id] = { t: 1.6, s: 'Libre !' };
      if (e.k === 'gold') banner('But en or', 'Le prochain but gagne', 2);
      if (e.k === 'goal' && drill) { hype = 1; shake = 0.5; shook(1, 1, 500); continue; } // l'exercice annonce lui-même le résultat
      if (e.k === 'goal') {
        hype = 1; shake = 0.5; hud(); shook(1, 1, 500); const L = m.lastScorer || { num: 0 }, c = m.ctrl.findIndex(q => q && q.pid === L.id), who = m.players[L.id] && m.players[L.id].nick ? m.players[L.id].nick : names[c] ? names[c] : looks[L.id] && opt.name && !online() ? opt.name : `Numéro ${L.num}`;
        banner(e.how && Object.hasOwn(ACRO, e.how) ? ACRO[e.how][1] : 'But !', L.own ? `Contre son camp, pour ${kit[e.team ? 1 : 0].n}` : Array.isArray(e.list) && e.list.length > 1 ? `${who} : ${e.list.slice(0, 4).map(x => String(x).slice(0, 24).toLowerCase()).join(', ')}` : `${who}, ${kit[e.team ? 1 : 0].n}`, Array.isArray(e.list) ? 2.6 : 1.9);
        if (mode === 'host' && !party() && !L.own && m.ctrl.some(q => q && q.t === L.team) && !who.startsWith('Numéro ')) goals[Net.cleanName(who)] = (goals[Net.cleanName(who)] || 0) + 1;
      }
      if (e.k === 'goal' && mode !== 'guest') { // l'ordinateur chambre ou se lamente
        const ai = m.players.filter(p => !m.ctrl.some(c => c && c.pid === p.id)), pickOne = l => l[Math.floor(Math.random() * l.length)], a = pickOne(ai.filter(p => p.team === e.team)), z = pickOne(ai.filter(p => p.team !== e.team));
        if (a && Math.random() < 0.6) say2(a.id, pickOne([1, 2, 3])); if (z && Math.random() < 0.5) say2(z.id, pickOne([4, 5]));
      }
      if (e.k === 'end') setTimeout(ending, 1500, m);
    }
    m.ev.length = 0;
  }
  // Sons tirés de l'image, donc identiques chez l'hôte et l'invité : foulées, sauts et danse de célébration
  let feet = [], acts = [], beat = 0;
  function moves(v) {
    if (mode === 'demo' || screen !== 'play') return;
    mine.forEach((i, n) => {
      const c = m.ctrl[i], p = c && v.p[c.pid]; if (!p) return;
      const f = Math.floor(p.ph / Math.PI); if (f !== feet[n] && p.v > 2 && !p.a && p.y < 0.05) Audio2.play({ k: 'run', v: p.v }, (p.x - look.x) / 16); feet[n] = f;
    });
    v.p.forEach((p, i) => {
      if (p.a === acts[i]) return; const pan = (p.x - look.x) / 16;
      if (m.phase === 'goal') { if (p.a === 'jump' || p.a === 'flip') Audio2.play({ k: p.a }, pan); else if (acts[i] === 'jump' || acts[i] === 'flip') Audio2.play({ k: 'land' }, pan); }
      acts[i] = p.a;
    });
    // Le public tape des mains en rythme pendant la danse
    const h = m.phase === 'entry' || (m.phase === 'goal' && m.party && m.pt > 1.6 && m.ctrl.some(c => c && c.t === m.goalTeam && v.p[c.pid] && v.p[c.pid].a === 'cele')), b = Math.floor(time / 0.42);
    if (h && b !== beat) Audio2.play({ k: 'beat', up: b % 2 }); beat = b;
  }
  // Résultat du match, compté une seule fois même si l'hôte change entre-temps
  // Qui garde les victoires de ce joueur : l'invité, un autre appareil de cet ordinateur, ou moi
  const keeper = p => { const d = !p.g && opt.solo && p.dev && locals.find(q => q.dev[0] === p.dev[0]); return p.g || (d && d !== owner() ? d : me0); };
  function settle() {
    if (m.counted) return; m.counted = true; const [a, b] = m.score, w = a > b ? 0 : 1; if (cup) cup.res[cup.step++] = m.score.slice();
    for (const p of [me0, ...locals, ...Net.seats, ...Net.guests]) p.last = false; // last : a gagné ce match
    if (Net.role === 'host' && !party() && a !== b) for (const p of lastInn || []) if (p.team === w) { const q = keeper(p); q.won = (q.won || 0) + 1; q.last = true; }
    if (Net.role === 'host' && !party() && a !== b && series()) { // la série est gagnée quand un joueur atteint le compte ; à plusieurs dans l'équipe, ils peuvent y arriver ensemble
      const l = (lastInn || []).filter(p => p.team === w && keeper(p).won >= series()); if (l.length) champ = { kit: Math.max(0, TEAMS.findIndex(t => t.n === kit[w].n)), who: l.map(p => ({ name: p.name, look: Kit.cleanLook(p.look) })) };
    }
  }
  function endButtons() {
    const guest = Net.role === 'guest';
    $('again').hidden = guest; $('resides').hidden = guest || !!cup || !party() || !(m.own || persons().length > 2); $('toLobby').hidden = guest || !!cup; $('toLobby').textContent = party() ? 'Régler le match' : 'Retour au salon'; $('endWait').textContent = guest ? 'L’hôte lance la suite.' : ''; $('toMenu').textContent = Net.role && !party() ? 'Quitter' : 'Retour au menu';
  }
  function ending(of) {
    if (of !== m || mode === 'demo' || screen === 'cup') return;
    settle();
    const [a, b] = m.score, S = m.stats, tot = S[0].poss + S[1].poss || 1, pc = i => Math.round(S[i].poss / tot * 100) + ' %', ps = i => S[i].pass ? Math.round(S[i].ok / S[i].pass * 100) + ' %' : '0 %';
    // Égalité : l'autre équipe est partie, celle qui reste gagne
    const w = a === b ? (m.ctrl.some(c => c && c.t === 0) ? 0 : 1) : a > b ? 0 : 1, me = m.ctrl[mine[0]], guest = Net.role === 'guest';
    $('endTitle').textContent = mine.length !== 1 || !me ? `Victoire ${kit[w].n}` : me.t === w ? 'Gagné !' : 'Perdu';
    $('endScore').textContent = `${kit[0].n} ${a}, ${kit[1].n} ${b}`;
    $('stats').innerHTML = [['Tirs', S[0].shots, S[1].shots], ['Tirs cadrés', S[0].on, S[1].on], ['Possession', pc(0), pc(1)], ['Passes réussies', ps(0), ps(1)], ['Ballons récupérés', S[0].tackles, S[1].tackles]].map(r => `<b>${r[1]}</b><span>${r[0]}</span><b>${r[2]}</b>`).join('');
    endButtons();
    playing = !!cup && Net.role === 'host'; if (Net.role === 'host') lobby(); oks.clear(); show('end'); champKey = ''; $('end').classList.remove('champ'); drawChamp(); regate();
  }
  $('toLobby').onclick = () => { if (party()) return backToSetup(); cup = null; playing = false; demo(); show('lobby'); lobby(); };
  function startReplay(rate) { for (const g of Net.guests) g.hit = 0; replay = { v: ring, t: 0, rate }; body.classList.add('replay'); Touch.reset(); $('skip').firstChild.data = 'Ralenti'; $('skip').children[0].textContent = mode === 'guest' ? '' : Touch.on ? 'Touche pour passer' : `${keysOf().pass} pour passer`; $('skip').style.display = 'block'; $('banner').classList.remove('on'); }
  function stopReplay() { replay = null; ring = []; body.classList.remove('replay'); $('skip').style.display = 'none'; }
  function endReplay() { stopReplay(); acc = 0; Sim.resume(m); prev = cur = Sim.view(m); events(); if (mode === 'host') { snapN += snapN % 2; broadcast(); } }

  // Entrée des équipes : l'affichage du match attend le coup d'envoi
  let walkIn = false;
  // Compositions pendant l'entrée : une liste par équipe, et tout le monde à sa place sur un petit terrain
  function drawTeams() {
    const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
    const box = $('teams'), pitch = el('div', 'pitch'), sides = [0, 1].map(t => {
      const k = kit[t], all = m.players.filter(p => p.team === t), who = m.ctrl.map((c, i) => c && c.t === t ? { c, i } : null).filter(Boolean), side = el('div', 'squad'), list = el('ol');
      const lead = who.filter(w => !w.c.fixed).map(w => names[w.i]).filter(Boolean).join(', '), h = el('h2', '', k.n); if (lead || !who.length) h.append(el('small', '', lead || 'Ordinateur')); // qui dirige toute l'équipe
      side.style.setProperty('--k', k.c); side.append(h, list);
      for (const p of all) {
        const w = who.find(q => q.c.fixed && q.c.star === p.id), me = !!w && mine.includes(w.i), c = p.gk ? k.gk[0] : k.c, dark = Teams.gap(c, '#ffffff') < 230, li = el('li', me ? 'me' : ''), n = el('i', '', p.num);
        const f = p.gk ? null : Sim.SHAPES[m.solo ? m.size[t] : m.f][p.slot], many = m.f > 5, x = !f ? 9 : many ? 24 + (f.d + 26) / 42 * 66 : 27 + (f.d + 13) / 21 * 60, dot = el('i', me ? 'me' : '', p.num); // x : profondeur dans son camp, de sa cage au rond central
        for (const e of [n, dot]) { e.style.background = c; e.style.color = dark ? '#16264a' : '#fff'; }
        dot.style.left = (t ? 100 - x / 2 : x / 2) + '%'; dot.style.top = 50 + (f ? f.w * (many && t ? -100 : 100) : 0) + '%'; pitch.append(dot);
        li.append(n, el('b', '', p.nick || (w && names[w.i]) || (w && me && opt.name) || 'Joueur')); list.append(li);
      }
      return side;
    });
    box.textContent = ''; box.classList.toggle('many', m.f > 5); box.append(sides[0], pitch, sides[1]);
  }
  function intro() {
    const v = m.phase === 'entry'; $('teams').classList.toggle('on', v && walkIn && m.pt > 0.4 && m.pt < m.entry.go + 0.3); if (v === walkIn) return; if (v) drawTeams(); walkIn = v; body.classList.toggle('entry', v); $('skip').style.display = v && mode !== 'guest' ? 'block' : 'none';
    if (v) $('skip').firstChild.data = 'Entrée des équipes';
    if (v) $('skip').children[0].textContent = Touch.on ? 'Touche pour passer' : `${keysOf().pass} pour passer`; else $('banner').classList.remove('on');
  }
  function endIntro() { Sim.skip(m); acc = 0; prev = cur = Sim.view(m); intro(); if (mode === 'host') { snapN += snapN % 2; broadcast(); } }

  /* ---------- rendu ---------- */
  const mix = (a, b, k) => a + (b - a) * k;
  function blend(a, b, k) {
    const f = (p, q) => Math.hypot(p.x - q.x, p.z - q.z) > 2 ? q : { ...q, x: mix(p.x, q.x, k), y: mix(p.y, q.y, k), z: mix(p.z, q.z, k), h: q.h !== undefined ? p.h + Sim.wrap(q.h - p.h) * k : 0, ph: mix(p.ph, q.ph, k), t: p.a === q.a ? mix(p.t, q.t, k) : q.t };
    return { b: f(a.b, b.b), p: b.p.map((q, i) => f(a.p[i], q)), s: b.s.map((q, i) => f(a.s[i], q)), r: a.r && b.r ? f(a.r, b.r) : b.r, k: a.k && b.k ? f(a.k, b.k) : b.k };
  }
  let vw = 1, vh = 1, tallView = false;
  function size() {
    vw = innerWidth; vh = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(vw, vh, false); cam.aspect = vw / vh;
    // Dans le menu, l'action est décalée dans la partie libre de l'écran
    const el = ['menu', 'setup'].includes(screen) && $(screen).getBoundingClientRect(); tallView = vh > vw;
    if (el) column = tallView ? vh - el.top : el.right;
    if (el || home()) { if (tallView) cam.setViewOffset(vw, vh, 0, column / 2, vw, vh); else cam.setViewOffset(vw, vh, -column / 2, 0, vw, vh); } else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }
  addEventListener('resize', size);
  let base = 30;
  const lastB = { x: 0, z: 0 }; let glide = false;
  function draw(v, dt) {
    const keep = !replay && mode !== 'demo'; // au ralenti, les traces sont déjà au sol
    v.p.forEach((p, i) => st.pose(actors[i], p, time, keep));
    v.s.forEach((w, i) => st.sweeper(sweepers[i], w, time, keep)); if (ref) st.judge(ref, v.r, time, keep); if (cop) st.assist(cop, v.k, time, keep); st.jail(v, dt);
    const b = v.b; st.ball.position.set(b.x, b.y, b.z);
    const dx = b.x - lastB.x, dz = b.z - lastB.z, d = Math.hypot(dx, dz); lastB.x = b.x; lastB.z = b.z;
    if (d > 1e-4 && d < 3) st.ball.rotateOnWorldAxis(v3.set(dz / d, 0, -dx / d), d / 0.2);
    st.tick(time); st.crowd.tick(time, dt, m, b, keep, !!drill); st.flame(b); st.dust(v, dt, keep); st.smash(m.broken); st.fence(m.dmg); st.gate(m.phase === 'entry' ? clamp(m.pt * 3, 0, 1) * clamp((m.entry.go + 0.6 - m.pt) * 3, 0, 1) : 0); st.lamp(m.phase === 'goal' && (!replay || Math.abs(b.x) > m.L / 2) ? (m.goalTeam ? -1 : 1) : 0, calm ? 0 : time);
    marks.forEach((g, i) => { const c = m.ctrl[i]; g.visible = !!c && !replay && m.phase !== 'over' && !(m.phase === 'entry' && m.pt < m.entry.line); if (c) { const p = v.p[c.pid]; g.position.set(p.x, 0, p.z); } });
    { const c = m.ctrl[mine[0]], q = c && !replay && m.phase === 'play' && c.tgt >= 0 && v.p[c.tgt]; aimRing.visible = !!q; if (q) { aimRing.position.set(q.x, 0, q.z); aimRing.scale.setScalar(1 + Math.sin(time * 9) * 0.12); } }
    // Caméra
    let tx, ty, tz, lx, ly, lz, fov = 30, k = 1 - Math.exp(-dt * 5);
    if (logo) drawLogo(dt);
    if (mode === 'demo' && home()) { // face au titre, assez loin pour qu'il tienne dans la partie libre de l'écran
      const free = tallView ? 1 : 1 - column / vw, high = tallView ? 1 - column / vh : 1, D = Math.max(9.1 / (0.536 * (vw / vh) * free * 0.88), 4.6 / (0.536 * high * 0.84)), a = calm ? 0 : Math.sin(time * 0.25) * 0.09;
      lx = 0; ly = 1.75; lz = m.W / 2 + 2.2; tx = Math.sin(a) * D; ty = 1.75 + D * 0.1; tz = lz + Math.cos(a) * D; k = calm ? 1 : 1 - Math.exp(-dt * 3);
    } else if (mode === 'demo') {
      const a = calm ? 0.4 : time * 0.12; tx = Math.sin(a) * 9 + b.x * 0.3; ty = 8; tz = m.W / 2 + 14; lx = b.x * 0.55; ly = 0.6; lz = b.z * 0.4 - 2; k = 1 - Math.exp(-dt * 1.5);
    } else if (replay) {
      const s = m.goalTeam ? -1 : 1; tx = mix(b.x, s * m.L / 2, 0.4); ty = 5.5; tz = m.W / 2 + 7; lx = mix(b.x, s * m.L / 2, 0.1); ly = 1; lz = b.z * 0.6; fov = 24; k = replay.t < 3 ? 1 : 1 - Math.exp(-dt * 6);
    } else if (m.phase === 'entry' && m.pt < m.entry.go) { // face au tunnel, puis recul devant les équipes qui s'alignent
      const E = m.entry, a = Kit.ease(clamp((m.pt - 0.5) / (E.line - 0.5), 0, 1)), wide = 2.6 + Math.max(...m.size) * (m.f > 5 ? 0.85 : 1.15), D = Math.max(9.5, wide / (0.268 * (vw / vh))), slide = clamp((m.pt - E.line) / 1.3, 0, 1);
      lx = calm ? 0 : mix(0, mix(-0.5, 0.5, slide), a); lz = mix(-m.W / 2 - Sim.OUT, E.z, a); ly = mix(1.7, 1.75, a); tx = calm ? 0 : mix(2.6, mix(-1.8, 1.8, slide), a); ty = mix(1.7, 2.5, a); tz = calm ? E.z + D : mix(-m.W / 2 + 6.5, E.z + D, a);
      k = calm || m.pt < 0.1 ? 1 : 1 - Math.exp(-dt * 9);
    } else {
      const c = mine.length === 1 && m.ctrl[mine[0]], asp = vw / vh; let D = Math.max({ 1: 23, 2: 24.5, 3: 26, 4: 28.5, 5: 30.5, 11: 39 }[m.n] * (c && c.fixed ? 1.14 : m.own && mine.length > 1 ? 1.2 : 1), 14 / (0.536 * asp));
      const us = m.own && mine.length > 1 ? mine.filter(i => m.ctrl[i]).map(i => v.p[m.ctrl[i].pid]) : [];
      const hw = D * 0.268 * asp, lim = Math.max(0, m.L / 2 + 3 - hw);
      let fx = b.x, hug = null; if (c) { const p = v.p[c.pid]; fx = mix(b.x, p.x, c.fixed ? 0.4 : 0.2) + Math.cos(p.h) * p.v * 0.28; }
      if (m.phase === 'goal' && m.pt < 0.8) fx = b.x; else if (m.phase === 'goal' && m.lastScorer) { hug = v.p[feting(c) ? c.pid : m.lastScorer.id]; fx = hug.x; fov = feting(c) ? 25 : 22; }
      if (m.phase === 'entry') { fx = 0; k = calm ? 1 : 1 - Math.exp(-dt * 3.4); }
      const o = hug || (m.phase === 'entry' ? { x: 0, z: 0 } : b), far = Sim.reg(m, o.x, o.z), seen = lim + ((m.phase === 'goal' && m.pt < 0.8) || far > 1 ? 4 : 0); lx = clamp(fx, -seen, seen) + (Touch.on && c ? 1.5 + 4 * clamp(fx / (m.L / 2), -1, 1) : 0); lz = clamp(o.z * 0.78, -m.W * (far === 0 ? 0.46 : 0.35), m.W * (far === 1 ? 0.5 : 0.35)) + 0.6; ly = 0;
      if (drill && !hug) { if (!drill.ex.free) lx = clamp(lx + 5, -lim, lim); if (b.z > -6) lz -= Touch.on && !tallView ? 3.8 : 1; } // la cible à l'écran, et le joueur sous la consigne
      if (us.length && !hug) { // plusieurs personnes sur cet écran, chacune avec son joueur : tout le monde et le ballon restent dans l'image
        const all = [b, ...us], X = all.map(p => p.x), z0 = Math.min(...all.map(p => p.z)), z1 = Math.max(...all.map(p => p.z)), most = D * 1.9;
        D = clamp(z1 - z0 + 4, D, most); lx = clamp((Math.min(...X) + Math.max(...X)) / 2, -seen, seen); lz = Math.max(Math.min(lz, z0 - 2 + D * 0.66), z1 + 2 - D * 0.31); // vu de biais, le sol dépasse plus vite en bas qu'en haut
        D = clamp(Math.max(...all.map(p => (Math.abs(p.x - lx) + 2) / (0.268 * asp) + (p.z - lz) * 0.8)), D, most);
      }
      const up = Math.max(0, Math.min(hug ? 0 : b.y, 10) - 1.5), Z = D + up * 1.5; lz -= up * 0.55; // ballon haut : la caméra recule pour le garder à l'écran
      tx = lx * 0.94; ty = Z * 0.6; tz = lz + Z * 0.8;
      // Entrée des équipes, célébration, fin du match : la caméra descend pour montrer la tribune
      const open = !drill && !m.entry && m.phase === 'kickoff' && !m.score[0] && !m.score[1] && m.clock < 1.7, over = m.phase === 'over' && m.pt > 0.6;
      if (open || over || hug) {
        if (!hug) { lx = over ? (m.score[0] > m.score[1] ? 1 : -1) * m.L * 0.22 : 0; lz = -m.W * 0.3; fov = 27; }
        tx = lx * 0.94; ly = hug ? 2 : 2.6; ty = Z * 0.24; tz = lz + Z * 0.96; if (!hug) k = 1 - Math.exp(-dt * 2.5);
      }
      // La caméra finit son mouvement après l'entrée, sauf si on l'a passée
      if (m.phase === 'entry') glide = m.pt > m.entry.end - 0.3; else if (m.phase === 'kickoff') { if (m.pt < 0.05 && !glide) k = 1; } else glide = false;
    }
    eye.lerp(v3.set(tx, ty, tz), k); look.lerp(v3.set(lx, ly, lz), k);
    cam.position.copy(eye);
    if (shake > 0.01 && !calm) { cam.position.x += (Math.random() - 0.5) * shake; cam.position.y += (Math.random() - 0.5) * shake; }
    punch *= Math.exp(-dt * 9);
    shake *= Math.exp(-dt * 7); cam.lookAt(look);
    base = mix(base, fov, k); const f = base - (calm ? 0 : punch); if (Math.abs(cam.fov - f) > 0.02) { cam.fov = f; cam.updateProjectionMatrix(); }
    st.follow(look.x); paint();
    for (const id in emos) { const e = emos[id], p = v.p[id]; if ((e.t -= dt) <= 0) { e.el.remove(); delete emos[id]; continue; } v3.set(p.x, p.y + 2.7, p.z).project(cam); e.el.style.transform = `translate(${clamp((v3.x + 1) / 2 * vw, 40, vw - 40)}px,${clamp((1 - v3.y) / 2 * vh, 100, vh - 10)}px) translate(-50%,-100%) translateY(-34px) scale(${Math.min(1, e.t * 6, (2 - e.t) * 8 + 0.3)})`; }
    // Étiquettes au-dessus des joueurs contrôlés
    for (const id in says) if ((says[id].t -= dt) <= 0) delete says[id];
    // Partenaire sans étiquette qui annonce sa course ou son geste
    callers.forEach((el, i) => {
      const id = Object.keys(says).filter(k => m.players[k] && !m.ctrl.some(c => c && c.pid === +k))[i], p = id !== undefined && !replay && screen === 'play' && v.p[id], s = p ? says[id].s : ''; el.style.display = p ? 'block' : 'none'; if (!p) return;
      if (el.firstChild.textContent !== s) el.firstChild.textContent = s; v3.set(p.x, p.y + 2.6, p.z).project(cam);
      el.style.transform = `translate(${clamp((v3.x + 1) / 2 * vw, 60, vw - 60)}px,${clamp((1 - v3.y) / 2 * vh, 90, vh - 10)}px) translateY(-100%)`;
    });
    tags.forEach((el, i) => {
      const c = m.ctrl[i], on = c && marks[i].visible; el.style.display = on ? 'block' : 'none'; if (!on) return;
      const p = v.p[c.pid], q = m.players[c.pid], s = says[c.pid]; v3.set(p.x, p.y + 2.6, p.z).project(cam);
      el.style.transform = `translate(${clamp((v3.x + 1) / 2 * vw, 46, vw - 46)}px,${clamp((1 - v3.y) / 2 * vh, 60, vh - 10)}px) translateY(-100%)`;
      const t = s ? String(s.s).slice(0, 24) : q.nick || names[i] || (looks[c.pid] && opt.name) || 'Numéro ' + q.num; if (el.children[0].textContent !== t) el.children[0].textContent = t;
      el.classList.toggle('card', q.card === 1 && !q.jail); if (!mine.includes(i)) return;
      const pw = el.children[1]; pw.style.visibility = c.charge ? 'visible' : 'hidden'; if (c.charge) {
        const x = c.charge.t / (Sim.CHARGE[c.charge.k] || 1), full = c.charge.k === 'shoot' && m.sup[c.t] >= 1; // super frappe prête : pas de zone rouge
        pw.classList.toggle('safe', full); pw.classList.toggle('over', !full && x > 1); pw.children[0].style.width = Math.min(1, x / (full ? 1 : 1 + Sim.RED)) * 100 + '%';
      }
      el.children[2].children[0].style.width = q.stam * 100 + '%';
    });
  }

  // Sous le score : le ping, et d'où vient la gêne quand le jeu accroche
  let rough = 0;
  function netLine() {
    const now = performance.now();
    if (mode === 'host') { const l = Net.guests.filter(g => !g.pad && now - g.seen > 1800).map(g => g.name); return l.length ? `Connexion instable : ${l.join(', ')}` : ''; }
    if (mode !== 'guest') return ''; if (!still && lastS && buf.length && (now - skew - lastS.w > 450 || lag > 200 || delay > 150)) rough = now + 2500;
    return `Ping ${lag} ms` + (now < rough ? ', connexion instable' : '');
  }
  let lt = 0, slow = 0, dev = '';
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - lt) / 1000; lt = now; if (raw <= 0) return; tick(Math.min(0.05, raw));
    // Machine modeste : on baisse la finesse plutôt que la fluidité
    if (raw < 0.2) { slow = mix(slow, raw, 0.03); if (slow > 0.0195 && ratio > 0.7 && time > 3) { ratio = Math.max(0.7, ratio * 0.8); slow = 0.016; size(); } }
  }
  // Si l'hôte change d'onglet, le navigateur coupe l'affichage : un minuteur à part garde le match en vie pour les autres
  try {
    const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)'], { type: 'text/javascript' })));
    w.onmessage = () => { if (!document.hidden || mode !== 'host' || window.CAGE_MANUAL) return; const now = performance.now(), dt = (now - lt) / 1000; if (dt <= 0) return; lt = now; tick(Math.min(0.1, dt), true); };
  } catch (e) { /* sans minuteur, le match se fige simplement quand l'onglet est caché */ }

  function local() {
    if (screen !== 'play') return hands.map(() => Sim.emptyInput());
    const c = m.ctrl[hands[0]], f = c && m.players[c.pid], h = f && cur.p[f.id].h;
    const inp = devs.length > 1 ? devs.map((d, i) => { const q = m.ctrl[hands[i]], a = q ? cur.p[q.pid].h : 0; return Input.device(d, { x: Math.cos(a), z: Math.sin(a) }); })
      : Input.match(hands.length === 2, f ? { x: Math.cos(h), z: Math.sin(h) } : null).slice(0, hands.length);
    // Un geste capté sur une image sans pas de simulation est gardé pour la suivante
    inp.forEach((i, t) => { if (i.emo) emote(hands[t], i.emo); if (i.skill) wait[t] = i.skill; else i.skill = wait[t]; });
    return inp;
  }
  // Musique : dans les menus seulement. Ni en match, ni en pause (même pour lire les commandes), ni pendant l'entraînement, ni sur la fin de match et la coupe, qui ont leur fanfare
  const browsing = () => !['play', 'pause', 'end'].includes(screen) && !(screen === 'help' && back === 'pause') && !(screen === 'train' && drill) && !(screen === 'cup' && $('cup').classList.contains('final'));
  function tick(dt, blind) {
    advance(dt);
    if (heldKey && mode !== 'host') { heldKey = ''; veil(); }
    if (screen === 'lobby' && sharing() && devices()) lobby();
    for (const [k, who] of Input.nav()) { Audio2.start(); if (film && film.open) { film.key(k); continue; } body.classList.add('pad'); if (screen === 'play' && m.phase === 'entry' && k === 'ok' && mode !== 'guest') endIntro(); else if (screen === 'play' && replay && k === 'ok') { if (mode !== 'guest') endReplay(); } else navigate(k, who); }
    if (Net.role !== 'guest') tellGate(); if (Net.role === 'host') { tellPads(); sendWill(); }
    Musique.tick(browsing() && !(film && film.open)); if (film && film.open && warm++ > 2) return; // trois images pour préparer le menu, puis rien à dessiner derrière la vidéo
    if (screen === 'menu') { const n = Input.pads().length, d = !n && Touch.on ? 'Au doigt : stick à gauche, boutons à droite.' : n ? (n > 1 ? `${n} manettes branchées.` : 'Manette branchée. Le clavier marche aussi.') : Input.blocked ? 'Cette page n’a pas accès aux manettes ici. Joue au clavier, ou ouvre la version fichier dans ton navigateur.' : 'Branche ta manette et appuie sur un bouton. Le clavier marche aussi.'; if (d !== dev) $('device').textContent = dev = d; }
    hints(); if (screen === 'help') drawCmds();
    if (screen === 'perso') { time += dt; if (dirty || !stage || stage.cup) { dirty = false; makeStage([{ team: 0, kit: TEAMS[opt.team], i: 0, gk: false, num: opt.look.nb, look: opt.look }]); } stage.a[0].ce = opt.look.ce + 1; drawStage(dt); return; }
    const choir = Chants.tick(dt, m, cur.b, mode !== 'demo' && !drill && (screen === 'play' || screen === 'end')); st.crowd.sing(choir, Chants.bpm);
    if (((screen === 'cup' && $('cup').classList.contains('final')) || (screen === 'end' && champKey)) && stage && stage.cup) { time += dt; Audio2.crowd(0.2); drawStage(dt, true); return; }
    if ((mode === 'local' || couch()) && (screen === 'pause' || screen === 'help' || (drill && screen === 'train'))) { if (!blind) paint(); return; }
    time += dt; hype *= Math.exp(-dt * 0.7); Audio2.crowd(mode !== 'demo' && screen === 'play' ? 0.035 + hype * 0.3 : 0);
    if (bannerT > 0 && (bannerT -= dt) <= 0) $('banner').classList.remove('on');
    if (replay) {
      if (local().length) { wait.fill(null); }
      for (const g of Net.guests) if (g.pad) { Net.take(g); if (g.hit & 1 && screen === 'play') { endReplay(); return; } }
      replay.t += dt * 0.6 * replay.rate; const i = Math.floor(replay.t);
      if (i < replay.v.length - 1) { if (!blind) draw(blend(replay.v[i], replay.v[i + 1], replay.t - i), dt); return; }
      if (mode !== 'guest') { endReplay(); return; }
      if (!blind) draw(replay.v[replay.v.length - 1], dt); return;
    }
    intro();
    const inp = mode === 'demo' ? [] : local();
    if (m.phase === 'entry' && mode !== 'guest' && screen === 'play') for (const g of Net.guests) if (g.pad && g.hit & 1) { endIntro(); break; }
    if (mode === 'guest') {
      gacc = Math.min(gacc + dt, 0.1);
      while (gacc >= Sim.DT) { gacc -= Sim.DT; if (inp[0]) { const i = { ...inp[0] }; sent.push({ n: Net.input(i), i }); if (sent.length > 40) sent.shift(); inp[0].skill = null; } wait[0] = null; }
      if (m.phase === 'goal' && m.pt > 1.5 && !m.party && ring.length > 30) startReplay(30);
      cur = guestView(dt);
    } else {
      let slowed = 1; if (stop > 0) { stop -= dt; if (mode === 'local' || couch()) slowed = 0.06; }
      if (mode === 'host' && holding()) { if (!blind) draw(cur, dt); return; }
      acc += dt * slowed * (m.phase === 'goal' && m.pt < 0.5 ? 0.45 : 1);
      while (acc >= Sim.DT) {
        acc -= Sim.DT; prev = cur;
        const all = m.ctrl.map((_, i) => { const k = hands.indexOf(i); return k >= 0 ? inp[k] : null; });
        if (mode === 'host') for (const g of Net.guests) if (g.slot >= 0) { const q = all[g.slot] = Net.take(g), c = m.ctrl[g.slot]; if (q.skill === 'face') { const a = c ? m.players[c.pid].h : 0; q.skill = { x: Math.cos(a), z: Math.sin(a) }; } }
        Sim.step(m, all); if (drill) coach(drill.update()); for (const i of inp) i.skill = null; wait.fill(null);
        cur = Sim.view(m); events(); if (mode === 'host') broadcast();
        if (m.phase === 'play' || (m.phase === 'goal' && m.pt < 0.7)) { ring.push(cur); if (ring.length > 130) ring.shift(); } else if (m.phase === 'kickoff') ring = [];
        if (!drill && m.phase === 'goal' && m.pt > 1.6 && !m.party) {
          if (mode === 'host') { snapN += snapN % 2; broadcast(); } // les invités lancent leur ralenti au même moment
          if (mode === 'demo' || ring.length < 60) { Sim.resume(m); prev = cur = Sim.view(m); } else startReplay(60);
          break;
        }
      }
    }
    if (blind) return;
    draw(mode === 'guest' ? cur : blend(prev, cur, acc / Sim.DT), dt); moves(cur);
    if (mode !== 'demo') { const s = Math.ceil(m.time), t = m.gold ? 'But en or' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); if ($('clock').textContent !== t) $('clock').textContent = t; radar(cur); if (drill) drawCoach(); padHelp(); emoKeys(); gauge(); cells(); const l = netLine(); if ($('net').textContent !== l) $('net').textContent = l; }
  }

  const hash = location.hash.slice(1).toUpperCase();
  Promise.race([Promise.all(['40px "Lilita One"', '800 14px Figtree'].map(f => document.fonts.load(f, '10').catch(() => {}))), new Promise(r => setTimeout(r, 2500))]).then(() => {
    demo(); show('menu'); if (film) film.mute(opt.mute); if (/^[A-Z]{5}$/.test(hash)) invited(hash);
    if (!window.CAGE_MANUAL) requestAnimationFrame(t => { lt = t; frame(t); });
  });
  window.Cage = { tick, get m() { return m; }, get cur() { return cur; }, get replay() { return replay; }, get drill() { return drill; }, get screen() { return screen; }, get mode() { return mode; }, get lag() { return lag; }, get delay() { return delay; }, opt, renderer };
})();
