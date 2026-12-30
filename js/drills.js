/* Entraînement : une suite d'exercices courts sur un terrain de 3 contre 3. Aucun rendu ici, ce fichier tourne aussi sous Node.
   Joueurs : 0 gardien, 1 partenaire, 2 le joueur ; 3 gardien, 4 et 5 adversaires. Ceux qu'un exercice ne place pas sont hors du terrain. */
const Drills = (() => {
  const S = typeof Sim !== 'undefined' ? Sim : require('./sim.js');
  const ME = 2, PAL = 1, GK = 3, OP = 4, OP2 = 5, STILL = true;
  const k = t => `<kbd>${t}</kbd>`;
  const WILD = 'Trop fort : relâche avant le trait blanc de la jauge';
  const side = n => n % 2 ? -1 : 1;
  // Issue d'un tir. want : ce que le tir doit respecter pour compter, sinon le message à afficher
  const shots = (want = () => null) => (m, s, e) => {
    const b = m.ball;
    if (e.k === 'shot') { s.shot = { ...b.shot, wild: !!b.wild }; s.bad = s.line && b.x > s.line + 0.6 ? 'Trop près : tire avant la ligne jaune' : want(s.shot, s); }
    if (e.k === 'goal') return e.team ? 'Mauvais côté : attaque vers la droite' : s.shot ? s.bad || true : 'Il faut tirer pour marquer';
    if (!s.shot) return;
    if (e.k === 'save') s.late = s.late || 'Arrêté par le gardien';
    if (e.k === 'post') s.late = s.late || 'Poteau, presque !';
    if (e.k === 'wall' || e.k === 'break' || e.k === 'fans') s.late = s.late || (s.shot.wild ? WILD : 'À côté : garde le stick pointé vers le but');
  };
  // Une passe arrivée à un partenaire. want : la sorte de passe demandée
  const passes = (want, other) => (m, s) => { if (s.line !== undefined && m.ball.owner === m.players[ME] && m.ball.x > s.line + 0.6) return 'Trop près : passe avant la ligne jaune'; const ok = m.stats[0].ok; if (s.ok === undefined) s.ok = ok; if (ok > s.ok) { s.ok = ok; return !want || m.ball.pk === want || other; } };
  /* place(n) : positions [x, z, immobile] pour la n-ième réussite. see(m, s, e) à chaque évènement, tick(m, s) à chaque pas :
     vrai = réussi, texte = raté. how(l) : la consigne, avec les touches de l'appareil utilisé. */
  const LIST = [
    { id: 'pass', name: 'Passes', sub: 'Trouver le partenaire', need: 4, flow: true,
      place: () => ({ [ME]: [-7, 0], [PAL]: [2, -5], [OP]: [-1, 0, STILL], [OP2]: [4, 1, STILL] }), tick: passes(),
      how: l => `Oriente ${l.dir} vers ton partenaire : un cercle blanc l’entoure. Appuie sur ${k(l.pass)} : un appui bref pour une passe douce, un peu plus long pour l’appuyer. Tu diriges ensuite celui qui reçoit.` },
    { id: 'shoot', name: 'Tirs', sub: 'Viser et doser', need: 3, line: 13,
      place: n => ({ [ME]: [7, [0, -5, 5][n % 3]] }), see: shots(),
      how: l => `Garde ${l.dir} vers le but, maintiens ${k(l.shoot)} un court instant et relâche avant le trait blanc. Tire avant la ligne jaune.` },
    { id: 'curl', name: 'Frappe enroulée', sub: 'Contourner le gardien', need: 2, line: 14,
      place: n => ({ [ME]: [8, side(n) * 5], [GK]: [20.6, side(n) * 0.6] }), see: shots(s => s.mod === 'fin' ? null : 'But, mais sans enrouler'),
      how: l => `Maintiens ${k(l.r1)}, puis tire avec ${k(l.shoot)}. Vise un poteau, le ballon s’incurve loin du gardien.` },
    { id: 'chip', name: 'Balle piquée', sub: 'Par-dessus le gardien', need: 2, line: 12,
      place: n => ({ [ME]: [6, side(n) * 2], [GK]: [16.6, side(n) * 0.6, STILL] }), see: shots(s => s.mod === 'chip' ? null : 'But, mais sans piquer le ballon'),
      how: l => `Le gardien est sorti. Maintiens ${k(l.l1)}, puis appuie sur ${k(l.shoot)}. Le ballon passe au-dessus de lui.` },
    { id: 'cross', name: 'Centre et reprise', sub: 'Marquer de volée', need: 2,
      place: n => ({ [ME]: [14, side(n) * -10], [PAL]: [15, side(n) * -1, STILL] }),
      see(m, s, e) { if (e.k === 'kick') { m.players[PAL].still = false; if (m.ball.pk === 'lob') s.lob = true; } return shots((_, q) => q.lob ? null : 'But, mais commence par un centre')(m, s, e); },
      how: l => `Centre avec ${k(l.lob)}. Pendant que le ballon vole, garde ${l.dir} vers le but et appuie sur ${k(l.shoot)} : ton partenaire reprend sans contrôle.` },
    { id: 'thru', name: 'Passe en profondeur', sub: 'Lancer la course', need: 3, line: -3,
      place: n => ({ [ME]: [-9, 0], [PAL]: [0, side(n) * 5], [OP]: [4, side(n) * 1.5, STILL], [OP2]: [0, side(n) * -3, STILL] }), tick: passes('thru', 'Passe simple : essaie la passe en profondeur'),
      how: l => `Oriente ${l.dir} vers ton partenaire et appuie sur ${k(l.thru)} avant la ligne jaune. Le ballon part devant lui, il court le chercher.` },
    { id: 'over', name: 'Profondeur lobée', sub: 'Par-dessus la défense', need: 2, line: -7,
      place: n => ({ [ME]: [-12, side(n) * 2], [PAL]: [5, side(n) * 2], [OP]: [-1.5, side(n) * 2 - 0.5, STILL], [OP2]: [-1.5, side(n) * 2 + 0.5, STILL] }), tick: passes('over', 'Passée, mais il faut lober la défense'),
      how: l => `Avant la ligne jaune : maintiens ${k(l.l1)} et appuie sur ${k(l.thru)}. Le ballon passe au-dessus des deux défenseurs.` },
    { id: 'skill', name: 'Gestes', sub: 'Éliminer un défenseur', need: 2, zone: { x: 13, z: 0, r: 2.6 },
      place: () => ({ [ME]: [-6, 0], [OP]: [5, 0] }),
      see(m, s, e) { if (e.k === 'skill' && e.team === 0) s.skill = true; },
      tick(m, s) { const p = m.players[ME], z = this.zone; if (m.ball.owner === p && Math.hypot(p.x - z.x, p.z - z.z) < z.r) return s.skill || 'Bien passé, mais sans geste'; },
      how: l => `Quand le défenseur approche, ${l.pad ? `pousse le ${k('stick droit')} sur le côté` : `appuie sur ${k('H')} avec une direction`}. Rejoins ensuite le cercle jaune avec le ballon.` },
    { id: 'pont', name: 'Petit pont', sub: 'Entre les jambes', need: 2, place: () => ({ [ME]: [-5, 0], [OP]: [4, 0, STILL] }),
      see(m, s, e) { if (e.k === 'skill' && e.name === 'Petit pont') { if (!e.won) return 'Raté : approche-toi encore, bien en face de lui'; s.won = true; } },
      tick(m, s) { const p = m.players[ME]; if (m.ball.owner === p && p.x > 5) return s.won || 'Bien passé, mais sans petit pont'; },
      how: l => `Avance droit sur le défenseur. Tout près de lui, maintiens ${k(l.r1)} et ${l.pad ? `pousse le ${k('stick droit')} vers l’avant` : `appuie sur ${k('H')} en avançant`}. Le ballon passe entre ses jambes.` },
    { id: 'sombrero', name: 'Sombrero', sub: 'Par-dessus la tête', need: 2, place: () => ({ [ME]: [-5, 0], [OP]: [4, 0, STILL] }),
      see(m, s, e) { if (e.k === 'skill' && e.name === 'Sombrero') { if (!e.won) return 'Raté : lève le ballon juste devant lui'; s.won = true; } },
      tick(m, s) { const p = m.players[ME]; if (m.ball.owner === p && p.x > 5) return s.won || 'Bien passé, mais sans sombrero'; },
      how: l => `Avance vers le défenseur. Tout près de lui, maintiens ${k(l.l1)} et ${l.pad ? `pousse le ${k('stick droit')} vers l’avant` : `appuie sur ${k('H')} en avançant`}. Le ballon passe au-dessus de lui, et tu le récupères derrière.` },
    { id: 'lift', name: 'Reprise parfaite', sub: 'Lever, puis frapper', need: 2, place: n => ({ [ME]: [10, side(n) * 2] }),
      see(m, s, e) { if (e.k === 'acro' && e.team === 0) s.acro = true; return shots((_, q) => q.acro ? null : 'But, mais le ballon doit être en l’air')(m, s, e); },
      how: l => `Maintiens ${k(l.l1)} et ${l.pad ? `pousse le ${k('stick droit')} vers l’arrière` : `appuie sur ${k('H')} avec la direction opposée`} : le ballon monte. Garde ${l.dir} vers le but et appuie sur ${k(l.shoot)} quand il redescend.` },
    { id: 'tackle', name: 'Défense', sub: 'Reprendre le ballon', need: 3,
      place: n => ({ [ME]: [-3, 0], 0: [-20.6, 0], [OP2]: [11, side(n) * 4] }), owner: OP2,
      see(m, s, e) { if (e.k === 'tackle' && m.ball.last && m.ball.last.team === 0) return true; if (e.k === 'shot' || e.k === 'goal') return 'Il a pu tirer : va à sa rencontre plus tôt'; },
      tick(m) { const o = m.ball.owner; if (o && o.team === 0) return true; },
      how: l => `Maintiens ${k(l.pass)} pour presser le porteur. Tout près, tacle debout avec ${k(l.shoot)}. De plus loin, tacle glissé avec ${k(l.lob)}.` },
    { id: 'super', name: 'Super frappe', sub: 'Tout casser', need: 2, sup: 1, line: 13,
      place: () => ({ [ME]: [4, 0], [OP]: [13, 0, STILL], [GK]: [20.6, 0] }), see: shots(s => s.sup ? null : 'Relâché trop tôt : garde le bouton jusqu’au bout'),
      how: l => `La jauge en haut est pleine. Garde ${l.dir} vers le but et maintiens ${k(l.shoot)} jusqu’au bout : la frappe part toute seule.` },
    { id: 'free', name: 'Terrain libre', sub: 'Sans consigne ni chrono', need: 0, free: true,
      place: () => ({ [ME]: [0, 0], [PAL]: [4, -6], [GK]: [20.6, 0] }), see(m, s, e) { if (e.k === 'goal') return true; }, tick() {},
      how: l => `Essaie tout ce que tu veux avec un partenaire et un gardien. Après un but ou un arrêt, le ballon te revient.` }
  ];

  function create(m, first = 0) {
    const D = { i: 0, done: 0, ex: null, over: 0 }; let s = {}, wait = 0, lost = 0;
    const set = () => {
      const x = D.ex; s = { line: x.line }; wait = lost = 0;
      S.stage(m, x.place(D.done), x.owner === undefined ? ME : x.owner); if (!x.free) m.sup = [x.sup || 0, 0];
    };
    D.start = i => { D.i = i; D.ex = LIST[i]; D.done = 0; D.over = 0; set(); };
    // Un résultat : vrai ou un message d'échec. Renvoie ce que l'écran doit annoncer
    const settle = r => {
      const x = D.ex; if (x.free) { wait = 1.1; return r === true ? { k: 'free' } : null; }
      if (r !== true) { wait = 1.2; return { k: 'miss', t: r }; }
      D.done++; const left = x.need - D.done;
      if (left > 0) { if (!x.flow) wait = 1.1; return { k: 'ok', left }; }
      D.over = wait = 2; return { k: 'clear', id: x.id };
    };
    // À appeler après chaque pas de simulation, avant de vider les évènements
    D.update = () => {
      const x = D.ex, b = m.ball, dt = S.DT; m.time = 600; m.party = 0; if (!x.free && !x.sup) m.sup = [0, 0];
      if (wait > 0) {
        if ((wait -= dt) > 0) return null;
        if (!D.over) { set(); return null; }
        if (LIST[D.i + 1].free) { wait = 0; return { k: 'end' }; }
        D.start(D.i + 1); return { k: 'next' };
      }
      if (D.over) return null; // tout est réussi : l'écran propose la suite
      let r; for (const e of m.ev) if (r === undefined && x.see) r = x.see(m, s, e);
      if (r === undefined && x.tick && m.phase === 'play') r = x.tick(m, s);
      if (s.shot && s.shot.wild && !b.net && b.x > m.L / 2 + 1) s.late = s.late || WILD;
      if (r === undefined && s.late && (s.t = (s.t || 0) + dt) > 0.5) r = s.late;
      const o = b.owner; lost = o ? 0 : lost + dt;
      if (r === undefined && x.owner === undefined && o && o.team === 1) r = o.gk ? 'Arrêté par le gardien' : 'Ballon perdu, on recommence';
      if (r === undefined && lost > (x.free ? 7 : 4)) r = 'On recommence';
      return r === undefined ? null : settle(r);
    };
    D.start(first); return D;
  }
  return { LIST, create };
})();
if (typeof module !== 'undefined') module.exports = Drills;
