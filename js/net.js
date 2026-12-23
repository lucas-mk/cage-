/* Jeu en ligne de navigateur à navigateur (WebRTC, mis en relation par PeerJS).
   L'hôte fait tourner le match et envoie des photos de l'état ; les invités n'envoient que leurs commandes. */
const Net = (() => {
  const PRE = 'cage-voxel-', V = 17, ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ', MAX = 9;
  const BTN = ['pass', 'shoot', 'lob', 'thru', 'sw', 'fin', 'sprint', 'jockey'];
  let peer = null, role = null, code = '', guests = [], link = null, h = {}, timer = 0, ping = 0, rtts = [], seq = 0;
  const opts = () => ({ debug: 0, ...(window.CAGE_PEER || {}) });
  const num = (v, a, b) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : 0; };
  const cleanName = s => String(s || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 14) || 'Joueur';
  const MSG = {
    'peer-unavailable': 'Aucun match avec ce code. Vérifie les lettres, et que l’hôte a toujours le jeu ouvert.',
    'browser-incompatible': 'Ce navigateur ne permet pas le jeu en ligne. Essaie avec Chrome, Edge ou Firefox.',
    full: 'Ce match est complet.', version: 'Vous n’avez pas la même version du jeu. Rechargez-le tous les deux.',
    lost: 'La connexion avec l’hôte est coupée.', slow: 'Connexion impossible. Le réseau de l’un de vous bloque peut-être le jeu en ligne.'
  };
  const fail = t => { if (!role) return; const f = h.fail; leave(); f(MSG[t] || 'Le service de mise en relation ne répond pas. Vérifie ta connexion et réessaie.'); };
  // Ping affiché : médiane des 5 derniers allers-retours, pour qu'un hoquet isolé ne le fasse pas sauter
  const median = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
  const put = (c, d) => { try { if (c && c.open) c.send(d); } catch (e) { /* le canal vient de se fermer */ } };

  function leave() {
    clearTimeout(timer); clearInterval(ping); const p = peer; peer = null; role = null; guests = []; link = null; code = '';
    if (p) p.destroy();
  }
  function host(handlers) {
    leave(); role = 'host'; h = handlers; let tries = 0;
    const open = () => {
      code = [...crypto.getRandomValues(new Uint8Array(5))].map(v => ABC[v % ABC.length]).join('');
      const p = peer = new Peer(PRE + code, opts());
      p.on('open', () => p === peer && h.open(code));
      p.on('error', e => { if (p !== peer) return; if (e.type === 'unavailable-id' && tries++ < 4) { p.destroy(); open(); } else if (!['peer-unavailable', 'webrtc'].includes(e.type) && !guests.length) fail(e.type); });
      p.on('disconnected', () => { if (p === peer && !p.destroyed) setTimeout(() => { if (p === peer && p.disconnected && !p.destroyed) p.reconnect(); }, 2000); });
      p.on('connection', accept);
    };
    open();
  }
  function accept(c) {
    let g = null;
    const drop = () => { const i = guests.indexOf(g); if (i >= 0) { guests.splice(i, 1); h.left(g); } };
    c.on('data', d => {
      if (!d || typeof d !== 'object') return;
      if (d.k === 'hi' && !g) {
        const why = d.v !== V ? 'version' : guests.length >= MAX ? 'full' : null;
        if (why) { put(c, { k: 'no', why }); setTimeout(() => c.close(), 500); return; }
        g = { c, name: cleanName(d.name), look: d.look, team: 0, inp: Sim.emptyInput(), taps: {}, skill: null, seq: 0, ping: 0, slot: -1, seen: performance.now() };
        guests.push(g); h.joined(g);
      }
      if (!g) return;
      g.seen = performance.now();
      if (d.k === 't') h.swap(g);
      if (d.k === 'e') h.emote(g, num(d.e, 0, 9) | 0);
      if (d.k === 'p') { g.ping = Math.round(num(d.r, 0, 9999)); put(c, { k: 'p', t: num(d.t, 0, 1e12), l: guests.map(q => q.ping) }); h.pings(); }
      if (d.k === 'i') {
        const n = num(d.n, 0, 1e9), bits = num(d.b, 0, 255) | 0;
        BTN.forEach((k, i) => { if (bits >> i & 1) g.taps[k] = true; }); // un appui bref n'est jamais perdu
        if (Array.isArray(d.s)) { const x = num(d.s[0], -1, 1), z = num(d.s[1], -1, 1); if (x || z) g.skill = { x, z }; }
        if (n > g.seq) { g.seq = n; g.inp.mx = num(d.x, -1, 1); g.inp.mz = num(d.z, -1, 1); const l = Math.hypot(g.inp.mx, g.inp.mz); if (l > 1) { g.inp.mx /= l; g.inp.mz /= l; } BTN.forEach((k, i) => { g.inp[k] = !!(bits >> i & 1); }); g.inp.touch = !!d.f; }
      }
    });
    c.on('close', drop); c.on('error', drop);
  }
  // Commandes d'un invité pour un pas de simulation
  function take(g) { const o = { ...g.inp, skill: g.skill }; for (const k in g.taps) o[k] = true; g.taps = {}; g.skill = null; return o; }
  function join(to, name, look, handlers) {
    leave(); role = 'guest'; h = handlers; code = to; seq = 0; rtts = [];
    const p = peer = new Peer(opts());
    timer = setTimeout(() => p === peer && fail('slow'), 15000);
    p.on('error', e => { if (p === peer && (!link || !link.open)) fail(e.type); });
    p.on('open', () => {
      if (p !== peer || link) return;
      const c = link = p.connect(PRE + to, { serialization: 'json', reliable: false });
      c.on('open', () => { if (p !== peer) return; clearTimeout(timer); put(c, { k: 'hi', v: V, name, look }); const ask = () => put(c, { k: 'p', t: performance.now(), r: rtts.length ? Math.max(1, Math.round(median(rtts))) : 0 }); ask(); ping = setInterval(ask, 1000); });
      c.on('data', d => { if (p !== peer || !d) return; if (d.k === 'no') fail(d.why); else if (d.k === 'p') { rtts = [...rtts, performance.now() - d.t].slice(-5); h.ping(Math.max(1, Math.round(median(rtts))), Array.isArray(d.l) ? d.l.map(v => Math.round(num(v, 0, 9999))) : []); } else h.data(d); });
      c.on('close', () => p === peer && fail('lost')); c.on('error', () => p === peer && fail('lost'));
    });
  }
  function input(i) {
    let b = 0; BTN.forEach((k, j) => { if (i[k]) b |= 1 << j; });
    put(link, { k: 'i', n: ++seq, x: +i.mx.toFixed(3), z: +i.mz.toFixed(3), b, ...(i.touch ? { f: 1 } : {}), ...(i.skill ? { s: [i.skill.x, i.skill.z] } : {}) }); return seq;
  }
  // Un invité dont l'onglet a disparu sans prévenir finit par libérer sa place
  setInterval(() => { if (role === 'host') for (const g of guests.slice()) if (performance.now() - g.seen > 9000) g.c.close(); }, 3000);
  return {
    host, join, leave, take, input, cleanName, swap: () => put(link, { k: 't' }), emote: e => put(link, { k: 'e', e }), all: d => { for (const g of guests) put(g.c, d); }, to: (g, d) => put(g.c, d),
    get role() { return role; }, get guests() { return guests; }, get code() { return code; }
  };
})();
