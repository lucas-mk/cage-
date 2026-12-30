/* Jeu en ligne de navigateur à navigateur (WebRTC, mis en relation par PeerJS).
   L'hôte fait tourner le match et envoie des photos de l'état ; les invités n'envoient que leurs commandes.
   Un invité dont la liaison tombe la refait tout seul (retry) et retrouve sa place grâce à son identifiant.
   Si l'hôte s'en va, un invité prend le relais à l'adresse suivante (gen + 1) et les autres l'y rejoignent.
   Un téléphone-manette (g.pad) est un invité sans image : il ne reçoit que l'état de ses boutons. */
const Net = (() => {
  const PRE = 'cage-voxel-', V = 42, ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ', MAX = 9;
  const BTN = ['pass', 'shoot', 'lob', 'thru', 'sw', 'fin', 'sprint', 'jockey'];
  const NAV = ['up', 'down', 'left', 'right', 'ok', 'back', 'start'], pads = new Map();
  let gen = 0, door = null, orphan = 0; // gen : combien de fois le match a changé d'hôte ; door : l'adresse d'origine, reprise pour que le code marche toujours
  const addr = k => PRE + code + (k ? '-' + k : '');
  const HOLD = 25000, MUTE = 5000; // ce qu'un invité coupé essaie de revenir, et le silence de l'hôte qui vaut coupure (ms)
  let peer = null, role = null, code = '', guests = [], link = null, h = {}, timer = 0, ping = 0, rtts = [], seq = 0;
  // Les relais fournis avec PeerJS n'existent plus : la liaison est toujours directe
  const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
  let step = '', since = 0; // où en était la liaison, pour expliquer un échec
  const mark = t => { step = t; since = performance.now(); };
  const opts = () => ({ debug: 0, config: ICE, ...(window.CAGE_PEER || {}) });
  const num = (v, a, b) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : 0; };
  const cleanName = s => String(s || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 14) || 'Joueur';
  const MSG = {
    'peer-unavailable': 'Aucun match avec ce code. Vérifie les lettres, et que l’hôte a toujours le jeu ouvert.',
    'browser-incompatible': 'Ce navigateur ne permet pas le jeu en ligne. Essaie avec Chrome, Edge ou Firefox.',
    full: 'Ce match est complet.', version: 'Vous n’avez pas la même version du jeu. Rechargez-le tous les deux.',
    other: 'La manette est ouverte dans une autre page de ce téléphone.', twin: 'Tu as rejoint ce match dans un autre onglet.', closed: 'L’hôte a fermé le match.',
    lost: 'La connexion avec l’hôte est coupée.', slow: 'Connexion impossible. Le réseau de l’un de vous bloque peut-être le jeu en ligne.'
  };
  const fail = t => { if (!role) return; const f = h.fail, how = `${step} ${((performance.now() - since) / 1000).toFixed(1)} s`; leave(); f(MSG[t] || 'Le service de mise en relation ne répond pas. Vérifie ta connexion et réessaie.', t, how); };
  // Ping affiché : médiane des 5 derniers allers-retours, pour qu'un hoquet isolé ne le fasse pas sauter
  const median = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
  const put = (c, d) => { try { if (c && c.open) c.send(d); } catch (e) { /* le canal vient de se fermer */ } };

  function leave() {
    clearTimeout(timer); clearInterval(ping); const p = peer, q = door; bye(true); door = null; gen = orphan = 0;
    peer = null; role = null; guests = []; pads.clear(); link = null; code = ''; away = 0; cut = null;
    for (const o of [p, q]) if (o) setTimeout(() => o.destroy(), 300); // le temps que l'au revoir parte
  }
  // Un départ voulu se dit : l'autre côté n'attend pas un retour
  function bye(quit) { if (role === 'host') { const w = h.will && guests.some(g => !g.pad) ? h.will(quit) : null; for (const g of guests) put(g.c, { k: 'no', why: 'closed', ...(g.pad ? {} : { h: w }) }); } else if (role === 'guest' && cut) put(link, { k: 'bye' }); }
  addEventListener('pagehide', () => { if (role === 'host') bye(); }); // un invité qui recharge la page, lui, va revenir
  function host(handlers) {
    leave(); role = 'host'; h = handlers; let tries = 0, opened = false;
    const open = () => {
      code = [...crypto.getRandomValues(new Uint8Array(5))].map(v => ABC[v % ABC.length]).join('');
      const p = peer = new Peer(PRE + code, opts());
      p.on('open', () => { if (p !== peer || opened) return; opened = true; h.open(code); });
      p.on('error', e => { if (p !== peer || opened) return; /* salon ouvert : une panne du service n'y change rien, il se raccroche ci-dessous */ if (e.type === 'unavailable-id' && tries++ < 4) { p.destroy(); open(); } else if (!['peer-unavailable', 'webrtc'].includes(e.type)) fail(e.type); });
      wire(p);
    };
    open();
  }
  function wire(p) {
    const on = () => (p === peer || p === door) && !p.destroyed;
    p.on('disconnected', () => { if (on()) setTimeout(() => { if (on() && p.disconnected) p.reconnect(); }, 2000); });
    p.on('connection', accept);
  }
  // Le nouvel hôte reprend aussi l'adresse d'origine dès qu'elle se libère : le lien d'invitation reste bon
  function porter() {
    const p = door = new Peer(PRE + code, opts()); wire(p);
    p.on('error', e => { if (p !== door || e.type !== 'unavailable-id') return; p.destroy(); setTimeout(() => { if (p === door && role === 'host') porter(); }, 3000); });
  }
  // Hôte qui a perdu tout le monde sans au revoir : c'est peut-être lui qui a été coupé, et le match continue ailleurs
  setInterval(() => {
    if (role !== 'host' || !orphan || performance.now() - orphan > 180000 || guests.some(g => !g.pad) || !peer || !peer.open) return;
    const p = peer, k = gen + 1, c = p.connect(addr(k), { serialization: 'json', reliable: false }); if (!c) return;
    c.on('open', () => { if (p === peer) h.deposed(code, k); else c.close(); }); setTimeout(() => { if (!c.open) c.close(); }, 6000);
  }, 3500);
  function accept(c) {
    let g = null;
    const drop = () => {
      if (g && g.c !== c) return; const i = guests.indexOf(g); // ce téléphone est déjà revenu par une autre liaison
      if (i >= 0) { guests.splice(i, 1); if (!g.pad && !g.gone) orphan = performance.now(); h.left(g); }
    };
    c.on('data', d => {
      if (!d || typeof d !== 'object' || (g && g.c !== c)) return; // ce téléphone est passé sur une autre liaison
      if (d.k === 'hi' && !g) {
        // Un joueur qui revient (liaison coupée, écran verrouillé, page rechargée) retrouve sa place grâce à son identifiant
        const id = String(d.id || '').slice(0, 40), same = id && d.v === V && pads.get(id), here = same && guests.includes(same);
        const why = d.v !== V ? 'version' : !here && guests.length >= MAX ? 'full' : null;
        if (why) { put(c, { k: 'no', why }); setTimeout(() => c.close(), 500); return; }
        if (same) {
          const old = same.c; g = same; Object.assign(g, { c, late: [], name: cleanName(d.name), inp: Sim.emptyInput(), taps: {}, skill: null, seq: 0, bits: 0, hit: 0, ping: 0, seen: performance.now() });
          if (here) { put(old, { k: 'no', why: g.pad ? 'other' : 'twin' }); setTimeout(() => old.close(), 500); } else guests.push(g); h.back(g, here); return;
        }
        g = { c, id, lite: !!d.lite, pad: !!d.pad, bits: 0, hit: 0, name: cleanName(d.name), look: d.look, team: 0, inp: Sim.emptyInput(), taps: {}, skill: null, seq: 0, ping: 0, slot: -1, seen: performance.now() };
        if (id) pads.set(id, g); guests.push(g); h.joined(g);
      }
      if (!g) return;
      g.seen = performance.now();
      if (d.k === 'bye') { g.gone = true; pads.forEach((q, id) => q === g && pads.delete(id)); drop(); return; }
      if (d.k === 't') h.swap(g);
      if (d.k === 'f') h.pick(g, Math.round(num(d.v, 0, 99)));
      if (d.k === 'o') h.ok(g, !!d.v);
      if (d.k === 'c') h.side(g, Math.round(num(d.d, -2, 2)));
      if (d.k === 'n' && g.pad && NAV.includes(d.d)) h.nav(g, d.d);
      if (d.k === 'e') h.emote(g, num(d.e, 0, 9) | 0);
      if (d.k === 'p') { g.ping = Math.round(num(d.r, 0, 9999)); put(c, { k: 'p', t: num(d.t, 0, 1e12), l: guests.map(q => q.ping) }); h.pings(); }
      if (d.k === 'i') {
        const n = num(d.n, 0, 1e9), bits = num(d.b, 0, 255) | 0;
        BTN.forEach((k, i) => { if (bits >> i & 1) g.taps[k] = true; }); // un appui bref n'est jamais perdu
        if (Array.isArray(d.s)) { const x = num(d.s[0], -1, 1), z = num(d.s[1], -1, 1); if (x || z) g.skill = { x, z }; else if (g.pad) g.skill = 'face'; }
        if (n > g.seq) { g.seq = n; g.hit |= bits & ~g.bits; g.bits = bits; g.inp.mx = num(d.x, -1, 1); g.inp.mz = num(d.z, -1, 1); const l = Math.hypot(g.inp.mx, g.inp.mz); if (l > 1) { g.inp.mx /= l; g.inp.mz /= l; } BTN.forEach((k, i) => { g.inp[k] = !!(bits >> i & 1); }); }
      }
    });
    c.on('close', drop); c.on('error', drop);
  }
  // Commandes d'un invité pour un pas de simulation
  function take(g) {
    if (g.pad && performance.now() - g.seen > 400) g.inp = Sim.emptyInput(); // téléphone muet : on lâche tout
    const o = { ...g.inp, skill: g.skill }; for (const k in g.taps) o[k] = true; g.taps = {}; g.skill = null; return o;
  }
  // extra.retry : après une coupure, on insiste HOLD ms avant d'abandonner (la page du téléphone gère les siennes).
  // extra.back : on était déjà dans ce match (page rechargée, hôte remplacé), on insiste dès le départ
  let away = 0, heard = 0, cut = null;
  const FINAL = ['version', 'full', 'other', 'twin', 'closed', 'browser-incompatible'];
  function join(to, name, look, handlers, extra) {
    leave(); role = 'guest'; h = handlers; code = to; seq = 0; rtts = [];
    const { retry, back, at, ...more } = extra || {}; gen = at || 0;
    let to2 = gen, gone = 0, missing = 0, slows = 0; // to2 : l'adresse appelée ; gone : depuis quand l'hôte est tenu pour parti
    const quiet = () => { clearTimeout(timer); clearInterval(ping); const p = peer; peer = null; link = null; if (p) p.destroy(); };
    // Cette tentative est finie : on abandonne, on recommence un instant plus tard, ou on prend la place de l'hôte
    const lost = why => {
      const now = performance.now(), hot = !!(link && link.hot), heir = retry && h.heir ? h.heir() : null, handover = why === 'closed' && heir;
      if (!retry || (FINAL.includes(why) && !handover) || (!away && !hot && !back) || (away && now > away)) return fail(away && !FINAL.includes(why) && !(back && !heir) ? 'lost' : why);
      if (hot) { gone = missing = slows = 0; if (heir) gen = heir.gen; to2 = gen; }
      if (handover) gone = gone || now;
      else if (heir && to2 === gen && !gone) { // le service répond, mais plus l'hôte
        if (why === 'peer-unavailable') { missing = missing || now; if (now - missing > 3500) gone = now; } else if (why === 'slow' && step.startsWith('appel') && ++slows > 1) gone = now;
      }
      if (!away) away = now + (heir ? 50000 : HOLD); h.away(true, !!gone);
      quiet(); const mine = gone && now - gone >= heir.rank * 5000;
      to2 = gone || (heir && !hot && to2 === gen) ? gen + 1 : gen; timer = setTimeout(mine ? claim : dial, mine ? 50 : 700);
    };
    const claim = () => {
      mark('relais'); const p = peer = new Peer(addr(gen + 1), opts()); timer = setTimeout(() => p === peer && lost('claim'), 6000);
      p.on('error', e => { if (p !== peer || role !== 'guest') return; if (e.type === 'unavailable-id') { gone = performance.now(); quiet(); timer = setTimeout(dial, 100); } else lost(e.type); });
      p.on('open', () => {
        if (p !== peer || role !== 'guest') return; clearTimeout(timer); role = 'host'; gen++; guests = []; pads.clear(); link = null; away = 0; cut = null; orphan = 0; wire(p);
        h = h.crown(s => { const g = { pad: false, bits: 0, hit: 0, inp: Sim.emptyInput(), taps: {}, skill: null, seq: 0, ping: 0, seen: 0, c: null, ...s }; pads.set(g.id, g); return g; }); porter();
      });
    };
    const dial = () => {
      mark('service'); const p = peer = new Peer(opts());
      timer = setTimeout(() => p === peer && lost('slow'), away ? (h.heir && h.heir() ? 4000 : 5500) : 15000);
      p.on('error', e => { if (p === peer && (!link || !link.open)) lost(e.type); });
      p.on('open', () => {
        if (p !== peer || link) return;
        mark('appel'); const c = link = p.connect(addr(to2), { serialization: 'json', reliable: false });
        c.on('iceStateChanged', v => { if (p === peer && !c.open) mark('appel ' + v); });
        c.on('open', () => {
          if (p !== peer) return; clearTimeout(timer); mark('ouverte'); heard = performance.now(); put(c, { k: 'hi', v: V, name, look, ...more });
          const ask = () => put(c, { k: 'p', t: performance.now(), r: rtts.length ? Math.max(1, Math.round(median(rtts))) : 0 }); ask(); ping = setInterval(ask, 1000);
        });
        c.on('data', d => {
          if (p !== peer || !d) return; heard = performance.now(); if (d.k === 'no') { if (d.h) h.data(d.h); return lost(d.why); }
          c.hot = true; if (away) { away = 0; rtts = []; h.away(false); }
          if (d.k === 'p') { rtts = [...rtts, performance.now() - d.t].slice(-5); h.ping(Math.max(1, Math.round(median(rtts))), Array.isArray(d.l) ? d.l.map(v => Math.round(num(v, 0, 9999))) : []); } else h.data(d);
        });
        c.on('close', () => p === peer && lost('lost')); c.on('error', () => p === peer && lost(c.open ? 'lost' : 'slow')); // jamais ouverte : les deux appareils n'arrivent pas à se joindre
      });
    };
    cut = retry ? () => lost('lost') : null; dial();
  }
  function input(i) {
    let b = 0; BTN.forEach((k, j) => { if (i[k]) b |= 1 << j; });
    put(link, { k: 'i', n: ++seq, x: +i.mx.toFixed(3), z: +i.mz.toFixed(3), b, ...(i.skill ? { s: [i.skill.x, i.skill.z] } : {}) }); return seq;
  }
  // Un invité dont l'onglet a disparu sans prévenir finit par libérer sa place.
  // Si c'est ce navigateur qui s'est figé (chargement d'un match), les messages attendent encore d'être lus : personne n'est en retard
  let watch = performance.now();
  setInterval(() => { const now = performance.now(), froze = now - watch > 2000; watch = now; if (froze) { heard = now; for (const g of guests) g.seen = now; } if (role === 'guest' && cut && link && link.open && now - heard > MUTE) cut(); if (role === 'host') for (const g of guests.slice()) if (performance.now() - g.seen > (g.pad ? 4000 : 9000)) g.c.close(); }, 1000);
  // Une liaison engorgée saute des photos au lieu de les empiler : le retard ne s'accumule pas. Les évènements, eux, attendent la suivante
  function all(d) {
    for (const g of guests) {
      if (g.pad) continue; if (d.k !== 's') { put(g.c, d); continue; }
      const ch = g.c.dataChannel, late = g.late || []; if (ch && ch.bufferedAmount > 24000) { g.late = [...late, ...d.e].slice(-60); continue; }
      put(g.c, late.length ? { ...d, e: [...late, ...d.e] } : d); g.late = [];
    }
  }
  return {
    host, join, leave, take, input, cleanName, swap: () => put(link, { k: 't' }), pick: v => put(link, { k: 'f', v }), ok: v => put(link, { k: 'o', v }), side: d => put(link, { k: 'c', d }), emote: e => put(link, { k: 'e', e }), nav: d => put(link, { k: 'n', d }), all,  to: (g, d) => put(g.c, d),
    get role() { return role; }, get guests() { return guests; }, get code() { return code; }, get gen() { return gen; }, get seats() { return [...pads.values()].filter(g => !g.pad); }
  };
})();
