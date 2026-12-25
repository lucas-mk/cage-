/* Équipes du jeu : six clubs inventés, puis huit sélections de la Coupe du monde 1998. Aucun rendu ici, ce fichier tourne aussi sous Node.
   Les matchs en ligne n'envoient que le rang d'une équipe dans LIST : ajouter les nouvelles à la fin et changer V dans js/net.js.
   c : maillot, s : seconde couleur (col, bas du maillot), r : couleur alternée du motif pat, sh : short, so : chaussettes, nu : numéro, alt : tenue de rechange. */
const Teams = (() => {
  // Un joueur : nom, numéro de 1998, peau, coiffure, cheveux, visage (rangs de Kit.LOOK ; coiffure 12 : dégarni, 13 : rasé court)
  const J = (nick, num, sk, hs, hc, fa = 0) => ({ nick, num, look: { sk, hs, hc, fa, ac: 0, ex: 0, bd: 0, bt: 5, ce: 0, nb: num } });
  /* squad : gardien, défenseur, milieu, milieu, attaquant, puis le défenseur de plus des matchs sans gardien */
  const LIST = [
    { n: 'Belleville', c: '#e5342f', s: '#ffffff' }, { n: 'Les Docks', c: '#1f4fd8', s: '#ffffff' },
    { n: 'La Plaine', c: '#f7f5ee', s: '#1b1b2a' }, { n: 'La Gare', c: '#23212e', s: '#ff5a36' },
    { n: 'Mistral', c: '#7b35d6', s: '#ffe14d' }, { n: 'Vieux-Port', c: '#5fc8f2', s: '#14234f' },
    { n: 'France', c: '#2344b8', s: '#ffffff', sh: '#ffffff', so: '#e1262d', alt: { c: '#f7f7f4', s: '#2344b8', sh: '#2344b8' },
      squad: [J('Barthez', 16, 0, 6, 0), J('Desailly', 8, 3, 13, 0), J('Zidane', 10, 4, 12, 0), J('Djorkaeff', 6, 4, 0, 0), J('Henry', 12, 1, 13, 0), J('Thuram', 15, 3, 13, 0)] },
    { n: 'Brésil', c: '#ffd91a', s: '#149a4a', sh: '#2450c0', so: '#ffffff', alt: { c: '#2450c0', s: '#ffffff', sh: '#ffffff' },
      squad: [J('Taffarel', 1, 0, 0, 1), J('Cafu', 2, 1, 13, 0), J('Rivaldo', 10, 5, 0, 0), J('R. Carlos', 6, 1, 6, 0), J('Ronaldo', 9, 5, 13, 0), J('Dunga', 8, 0, 2, 1)] },
    { n: 'Pays-Bas', c: '#ff7a14', s: '#1b1b2a', sh: '#ffffff', alt: { c: '#f7f7f4', s: '#ff7a14' },
      squad: [J('Van der Sar', 1, 0, 0, 1), J('De Boer', 4, 0, 0, 0), J('Bergkamp', 8, 0, 0, 2), J('Davids', 16, 1, 10, 0), J('Kluivert', 9, 1, 13, 0), J('Stam', 3, 0, 6, 0)] },
    { n: 'Croatie', c: '#e0222c', s: '#1f3f9e', r: '#ffffff', pat: 'check', sh: '#ffffff', so: '#1f3f9e', alt: { c: '#1f3f9e', s: '#ffffff' },
      squad: [J('Ladić', 1, 0, 0, 0), J('Bilić', 6, 0, 0, 1), J('Boban', 10, 0, 0, 0), J('Prosinečki', 8, 0, 0, 3), J('Šuker', 9, 0, 0, 1), J('Jarni', 17, 4, 5, 0)] },
    { n: 'Italie', c: '#2f7be0', s: '#ffffff', sh: '#ffffff', alt: { c: '#f7f7f4', s: '#2f7be0' },
      squad: [J('Pagliuca', 12, 4, 0, 1), J('Maldini', 3, 4, 5, 0), J('R. Baggio', 18, 4, 0, 0, 1), J('Del Piero', 10, 4, 0, 0), J('Vieri', 21, 4, 0, 0), J('Cannavaro', 4, 4, 0, 1)] },
    { n: 'Argentine', c: '#7cc4ee', s: '#17171f', r: '#ffffff', pat: 'stripes', so: '#ffffff', alt: { c: '#1c2a5e', s: '#ffffff', sh: '#17171f' },
      squad: [J('Roa', 1, 4, 0, 0), J('Ayala', 2, 4, 0, 0), J('Ortega', 10, 4, 0, 0), J('Verón', 11, 4, 6, 0, 1), J('Batistuta', 9, 4, 5, 2), J('Zanetti', 22, 4, 0, 0)] },
    { n: 'Angleterre', c: '#f7f7f4', s: '#1b2a5c', alt: { c: '#d8232f', s: '#ffffff' },
      squad: [J('Seaman', 1, 0, 0, 1, 2), J('Adams', 5, 0, 0, 1), J('Beckham', 7, 0, 0, 3), J('Owen', 20, 0, 0, 1), J('Shearer', 9, 0, 12, 2), J('Campbell', 2, 3, 13, 0)] },
    { n: 'Allemagne', c: '#f7f7f4', s: '#17171f', alt: { c: '#1f8a4c', s: '#ffffff' },
      squad: [J('Köpke', 1, 0, 0, 2), J('Matthäus', 8, 0, 0, 1), J('Häßler', 10, 0, 0, 0), J('Bierhoff', 20, 0, 0, 1), J('Klinsmann', 18, 0, 0, 3), J('Kohler', 4, 0, 0, 1)] }
  ];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const gap = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  const FAR = 150, GK = [['#ffd21f', '#1b1b1b'], ['#19c37d', '#0c3b2a'], ['#8b4fe0', '#241040'], ['#ff5fa8', '#4a1030']];
  // La tenue de rechange garde le nom et les joueurs ; un club inverse ses deux couleurs
  const away = t => ({ n: t.n, squad: t.squad, ...(t.alt || { c: t.s, s: t.c }) });
  /* Les deux équipes d'un match, habillées pour ne pas se confondre : la seconde se change d'abord, la première s'il le faut.
     Même résultat chez l'hôte et chez les invités. */
  function dress(ids) {
    const [a, b] = ids.map(i => LIST[i] || LIST[0]);
    let two = [a, b], best = 0;
    for (const q of [[a, b], [a, away(b)], [away(a), b], [away(a), away(b)]]) { const d = gap(q[0].c, q[1].c); if (d > best) { best = d; two = q; } if (d > FAR) break; }
    if (!a.squad && !b.squad) return two;
    const used = two.map(t => t.c);
    return two.map(t => { const g = GK.find(k => used.every(c => gap(c, k[0]) > 110)) || GK[2]; used.push(g[0]); return { ...t, gk: g }; });
  }
  // Les joueurs d'une sélection dans l'ordre du terrain, attaquant en dernier ; n joueurs, gardien compris s'il y en a un
  const RANKS = { 1: [4], 2: [2, 4], 3: [1, 2, 4], 4: [1, 2, 3, 4], 5: [1, 5, 2, 3, 4] };
  const lineup = (t, n, mini) => t.squad ? [...(mini ? [] : [0]), ...RANKS[mini ? n : n - 1]].map(i => t.squad[i]) : null;
  // Un adversaire au hasard, de la même famille : une sélection contre une sélection, un club contre un club
  const family = i => LIST.map((_, k) => k).filter(k => k !== i && !LIST[k].squad === !LIST[i].squad);
  function rival(i) { const l = family(i), ok = l.filter(k => LIST[i].squad || gap(LIST[k].c, LIST[i].c) > 170), q = ok.length ? ok : l; return q[Math.floor(Math.random() * q.length)]; }
  return { LIST, dress, lineup, family, rival, gap };
})();
if (typeof module !== 'undefined') module.exports = Teams;
