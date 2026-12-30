/* Équipes du jeu : huit sélections de la Coupe du monde 1998. Aucun rendu ici, ce fichier tourne aussi sous Node.
   Les matchs en ligne n'envoient que le rang d'une équipe dans LIST : ajouter les nouvelles à la fin et changer V dans js/net.js.
   c : maillot, s : seconde couleur (col, bas du maillot), r : couleur alternée du motif pat, sh : short, so : chaussettes, nu : numéro, alt : tenue de rechange. */
const Teams = (() => {
  // Un joueur : nom, numéro de 1998, peau, coiffure, cheveux, visage (rangs de Kit.LOOK ; coiffure 12 : dégarni, 13 : rasé court)
  const J = (nick, num, sk, hs, hc, fa = 0) => ({ nick, num, look: { sk, hs, hc, fa, ac: 0, ex: 0, bd: 0, bt: 5, ce: 0, nb: num } });
  /* squad : gardien, défenseur, milieu, milieu, attaquant, puis le défenseur de plus des matchs sans gardien, puis ceux qui complètent le onze.
     xi : les rangs dans squad du 4-3-3 (deux centraux, latéral gauche, latéral droit, trois milieux, ailier gauche, ailier droit, avant-centre), puis le central de plus des matchs sans gardien */
  const LIST = [
    { n: 'France', c: '#2344b8', s: '#ffffff', sh: '#ffffff', so: '#e1262d', alt: { c: '#f7f7f4', s: '#2344b8', sh: '#2344b8' },
      squad: [J('Barthez', 16, 0, 6, 0), J('Desailly', 8, 3, 13, 0), J('Zidane', 10, 4, 12, 0), J('Djorkaeff', 6, 4, 0, 0), J('Henry', 12, 1, 13, 0), J('Thuram', 15, 3, 13, 0),
        J('Blanc', 5, 0, 0, 0), J('Lizarazu', 3, 4, 0, 0), J('Deschamps', 7, 0, 0, 1), J('Petit', 17, 0, 8, 3), J('Trezeguet', 20, 4, 0, 0), J('Leboeuf', 18, 0, 6, 0)], xi: [6, 1, 7, 5, 8, 9, 2, 4, 3, 10, 11] },
    { n: 'Brésil', c: '#ffd91a', s: '#149a4a', sh: '#2450c0', so: '#ffffff', alt: { c: '#2450c0', s: '#ffffff', sh: '#ffffff' },
      squad: [J('Taffarel', 1, 0, 0, 1), J('Cafu', 2, 1, 13, 0), J('Rivaldo', 10, 5, 0, 0), J('R. Carlos', 6, 1, 6, 0), J('Ronaldo', 9, 5, 13, 0), J('Dunga', 8, 0, 2, 1),
        J('Aldair', 3, 1, 13, 0), J('J. Baiano', 4, 1, 13, 0), J('C. Sampaio', 5, 5, 13, 0), J('Leonardo', 18, 4, 0, 0), J('Bebeto', 20, 4, 0, 0), J('Gonçalves', 14, 5, 0, 0)], xi: [6, 7, 3, 1, 5, 8, 9, 2, 10, 4, 11] },
    { n: 'Pays-Bas', c: '#ff7a14', s: '#1b1b2a', sh: '#ffffff', alt: { c: '#f7f7f4', s: '#ff7a14' },
      squad: [J('Van der Sar', 1, 0, 0, 1), J('De Boer', 4, 0, 0, 0), J('Bergkamp', 8, 0, 0, 2), J('Davids', 16, 1, 10, 0), J('Kluivert', 9, 1, 13, 0), J('Stam', 3, 0, 6, 0),
        J('Numan', 5, 0, 0, 2), J('Reiziger', 2, 1, 13, 0), J('Jonk', 6, 0, 0, 1), J('Cocu', 11, 0, 0, 1), J('Overmars', 14, 0, 0, 1), J('Bogarde', 15, 3, 10, 0)], xi: [1, 5, 6, 7, 8, 3, 9, 10, 2, 4, 11] },
    { n: 'Croatie', c: '#e0222c', s: '#1f3f9e', r: '#ffffff', pat: 'check', sh: '#ffffff', so: '#1f3f9e', alt: { c: '#1f3f9e', s: '#ffffff' },
      squad: [J('Ladić', 1, 0, 0, 0), J('Bilić', 6, 0, 0, 1), J('Boban', 10, 0, 0, 0), J('Prosinečki', 8, 0, 0, 3), J('Šuker', 9, 0, 0, 1), J('Jarni', 17, 4, 5, 0),
        J('Štimac', 4, 0, 0, 0), J('Šimić', 20, 0, 0, 0), J('Soldo', 14, 0, 0, 0), J('Asanović', 7, 0, 5, 1), J('Vlaović', 19, 0, 0, 1), J('Tudor', 15, 0, 0, 0)], xi: [1, 6, 5, 7, 8, 9, 2, 10, 3, 4, 11] },
    { n: 'Italie', c: '#2f7be0', s: '#ffffff', sh: '#ffffff', alt: { c: '#f7f7f4', s: '#2f7be0' },
      squad: [J('Pagliuca', 12, 4, 0, 1), J('Maldini', 3, 4, 5, 0), J('R. Baggio', 18, 4, 0, 0, 1), J('Del Piero', 10, 4, 0, 0), J('Vieri', 21, 4, 0, 0), J('Cannavaro', 4, 4, 0, 1),
        J('Nesta', 6, 4, 5, 0), J('Bergomi', 2, 4, 0, 0), J('Albertini', 9, 4, 0, 0), J('D. Baggio', 11, 4, 0, 1), J('Di Biagio', 14, 4, 0, 0), J('Costacurta', 5, 4, 0, 1)], xi: [5, 6, 1, 7, 8, 9, 10, 3, 2, 4, 11] },
    { n: 'Argentine', c: '#7cc4ee', s: '#17171f', r: '#ffffff', pat: 'stripes', so: '#ffffff', alt: { c: '#1c2a5e', s: '#ffffff', sh: '#17171f' },
      squad: [J('Roa', 1, 4, 0, 0), J('Ayala', 2, 4, 0, 0), J('Ortega', 10, 4, 0, 0), J('Verón', 11, 4, 6, 0, 1), J('Batistuta', 9, 4, 5, 2), J('Zanetti', 22, 4, 0, 0),
        J('Sensini', 6, 4, 0, 1), J('Chamot', 3, 4, 5, 0), J('Almeyda', 5, 4, 5, 1), J('Simeone', 8, 4, 0, 0), J('C. López', 7, 4, 0, 0), J('Vivas', 14, 4, 0, 0)], xi: [1, 6, 7, 5, 8, 9, 3, 10, 2, 4, 11] },
    { n: 'Angleterre', c: '#f7f7f4', s: '#1b2a5c', alt: { c: '#d8232f', s: '#ffffff' },
      squad: [J('Seaman', 1, 0, 0, 1, 2), J('Adams', 5, 0, 0, 1), J('Beckham', 7, 0, 0, 3), J('Owen', 20, 0, 0, 1), J('Shearer', 9, 0, 12, 2), J('Campbell', 2, 3, 13, 0),
        J('Le Saux', 3, 0, 0, 1), J('G. Neville', 12, 0, 0, 1), J('Ince', 4, 1, 13, 0), J('Batty', 8, 0, 0, 3), J('Scholes', 16, 0, 0, 4), J('Southgate', 6, 0, 0, 1)], xi: [1, 5, 6, 7, 8, 9, 10, 3, 2, 4, 11] },
    { n: 'Allemagne', c: '#f7f7f4', s: '#17171f', alt: { c: '#1f8a4c', s: '#ffffff' },
      squad: [J('Köpke', 1, 0, 0, 2), J('Matthäus', 8, 0, 0, 1), J('Häßler', 10, 0, 0, 0), J('Bierhoff', 20, 0, 0, 1), J('Klinsmann', 18, 0, 0, 3), J('Kohler', 4, 0, 0, 1),
        J('Ziege', 17, 0, 0, 1), J('Heinrich', 3, 0, 0, 1), J('Hamann', 16, 0, 0, 1), J('Jeremies', 13, 0, 0, 3), J('Möller', 7, 0, 0, 1), J('Wörns', 2, 0, 0, 1)], xi: [1, 5, 6, 7, 8, 9, 2, 4, 10, 3, 11] }
  ];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const gap = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  const FAR = 150, GK = [['#ffd21f', '#1b1b1b'], ['#19c37d', '#0c3b2a'], ['#8b4fe0', '#241040'], ['#ff5fa8', '#4a1030']];
  // La tenue de rechange garde le nom et les joueurs
  const away = t => ({ n: t.n, squad: t.squad, xi: t.xi, ...t.alt });
  /* Les deux équipes d'un match, habillées pour ne pas se confondre : la seconde se change d'abord, la première s'il le faut.
     Même résultat chez l'hôte et chez les invités. */
  function dress(ids) {
    const [a, b] = ids.map(i => LIST[i] || LIST[0]);
    let two = [a, b], best = 0;
    for (const q of [[a, b], [a, away(b)], [away(a), b], [away(a), away(b)]]) { const d = gap(q[0].c, q[1].c); if (d > best) { best = d; two = q; } if (d > FAR) break; }
    const used = two.map(t => t.c);
    return two.map(t => { const g = GK.find(k => used.every(c => gap(c, k[0]) > 110)) || GK[2]; used.push(g[0]); return { ...t, gk: g }; });
  }
  // Les joueurs d'une sélection dans l'ordre du terrain, attaquant en dernier ; n joueurs, gardien compris s'il y en a un
  const RANKS = { 1: [4], 2: [2, 4], 3: [1, 2, 4], 4: [1, 2, 3, 4], 5: [1, 5, 2, 3, 4] };
  const lineup = (t, n, mini) => n > 5 ? (mini ? [t.xi[10], ...t.xi.slice(0, 10)] : [0, ...t.xi.slice(0, 10)]).map(i => t.squad[i]) : [...(mini ? [] : [0]), ...RANKS[mini ? n : n - 1]].map(i => t.squad[i]);
  const others = i => LIST.map((_, k) => k).filter(k => k !== i);
  const rival = i => { const l = others(i); return l[Math.floor(Math.random() * l.length)]; }; // un adversaire au hasard
  return { LIST, dress, lineup, others, rival, gap };
})();
if (typeof module !== 'undefined') module.exports = Teams;
