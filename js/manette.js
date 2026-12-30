/* Page ouverte par le QR code : le téléphone n'affiche que des boutons, le match reste sur l'ordinateur.
   Les commandes sont celles de touch.js, envoyées à l'ordinateur par net.js. */
(() => {
  const $ = id => document.getElementById(id), body = document.body;
  const code = location.hash.slice(1).toUpperCase().replace(/[^A-Z]/g, '');
  const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch (e) { return null; } };
  // Identifiant de ce téléphone : il retrouve son joueur après une coupure
  let id = store('cage-manette'); if (!id) store('cage-manette', id = [...crypto.getRandomValues(new Uint8Array(12))].map(v => v.toString(16).padStart(2, '0')).join(''));
  const game = (() => { try { return JSON.parse(store('cage-options')) || {}; } catch (e) { return {}; } })(); // nom et personnage déjà créés sur ce téléphone, s'il y en a
  let s = null, seen = 0, tries = 0, retry = 0, wanted = false, played = false, lock = null, alive = 0;
  const show = v => { if (body.dataset.screen === v) return; body.dataset.screen = v; Touch.reset(); $('emoPanel').hidden = true; };
  const buzz = ms => { if (navigator.vibrate) navigator.vibrate(ms); };
  $('name').value = store('cage-nom') || game.name || '';

  function full() {
    const d = document.documentElement, o = screen.orientation;
    if (d.requestFullscreen && !document.fullscreenElement) d.requestFullscreen({ navigationUI: 'hide' }).then(() => o && o.lock && o.lock('landscape').catch(() => {})).catch(() => {});
  }
  // L'écran ne doit pas s'éteindre pendant un match
  const awake = () => { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').then(l => { lock = l; }).catch(() => {}); };

  function connect() {
    clearTimeout(retry); s = null; seen = 0; alive = performance.now();
    Net.join(code, Net.cleanName($('name').value), game.look, {
      ping() { alive = performance.now(); }, fail,
      data(d) {
        alive = performance.now();
        if (d.k === 'r') { buzz(Math.min(500, +d.ms || 0)); return; }
        if (d.k !== 'b' || !(d.n > seen)) return; // messages dans le désordre : seul le plus récent compte
        seen = d.n; tries = 0; played = true; $('off').hidden = true; $('go').disabled = false; $('msg').textContent = ''; s = d; draw();
      }
    }, { pad: 1, id });
  }
  // Ce qu'on dit quand on abandonne, selon la cause
  const WHY = {
    'peer-unavailable': 'Ce match n’existe plus. Scanne le QR code affiché sur l’ordinateur.',
    closed: 'Le match a été fermé sur l’ordinateur. Pour rejouer, scanne le nouveau QR code.',
    version: 'Le jeu a été mis à jour. Recharge la page sur l’ordinateur, puis scanne le nouveau QR code.',
    // Certains Wi-Fi empêchent leurs propres appareils de se parler, alors que la 4G passe
    slow: 'Ton téléphone n’arrive pas à joindre l’ordinateur. Coupe son Wi-Fi pour passer en 4G ou 5G, puis réessaie.',
    lost: 'La connexion avec l’ordinateur est coupée. Vérifie que le jeu y est toujours ouvert, puis réessaie.'
  };
  function fail(t, why, how) {
    if (!wanted) return;
    // On insiste avant d'abandonner, plus longtemps si on était déjà en jeu ; inutile quand la réponse ne changera pas
    const on = !!s || played, max = ['version', 'full', 'other', 'closed', 'browser-incompatible'].includes(why) ? 0 : why === 'peer-unavailable' ? (on ? 3 : 0) : on ? 8 : why === 'slow' ? 1 : 2;
    s = null; Touch.reset(); if (tries++ < max) { $('off').hidden = !on; retry = setTimeout(connect, Math.min(3000, 400 * tries)); return; }
    wanted = played = false; tries = 0; $('off').hidden = true; $('go').disabled = false; show('enter');
    const net = (navigator.connection || {}).type || '';
    $('msg').textContent = why === 'slow' && net === 'cellular' ? 'Ton téléphone est en données mobiles. Passe sur le Wi-Fi de l’ordinateur, puis réessaie.' : WHY[why] || t;
    $('detail').textContent = ['Détail', why || 'inconnu', how, net].filter(Boolean).join(' · '); // de quoi comprendre un échec sur une capture d'écran
  }
  const HUE = /^#[0-9a-f]{6}$/i;
  function draw() {
    body.style.setProperty('--k', HUE.test(s.kit) ? s.kit : '#fff'); body.style.setProperty('--hue', HUE.test(s.hue) ? s.hue : '#fff');
    $('nick').textContent = s.name; $('side').textContent = s.team; const c = $('chip').children; c[1].textContent = s.name;
    if (s.play) { Touch.ball(s.atk); body.classList.toggle('fete', !!s.fete); body.classList.toggle('ready', !!s.ready); body.classList.toggle('replay', !!s.replay); }
    $('hint').textContent = s.wait ? 'Un match est en cours, tu entres au prochain.' : s.sec ? `Le match commence dans ${s.sec}` : s.ok ? (s.ok > 1 ? 'Tu es prêt. On attend les autres.' : 'Le match part quand tout le monde est prêt.') : s.pick === 2 ? 'Flèches gauche et droite : choisis ton équipe. L’hôte lance le match.' : s.pick ? 'Flèches gauche et droite : choisis ton côté. Haut ou bas : compléter ou non avec l’ordinateur. OK lance le match quand tout le monde a choisi.' : s.lobby ? 'Tu es dans le match. Les flèches et OK commandent le menu de l’ordinateur.' : 'Les flèches et OK commandent le menu de l’ordinateur.';
    $('okBtn').hidden = !s.ok; $('okBtn').textContent = s.ok > 1 ? 'Annuler' : 'Prêt'; $('swapTeam').hidden = !s.lobby || !s.duel; $('cross').hidden = !!s.wait; $('backBtn').hidden = !s.back; show(s.play ? 'play' : 'remote');
  }

  $('go').onclick = () => {
    if (code.length !== 5) { $('msg').textContent = 'Scanne le QR code affiché sur l’ordinateur pour ouvrir cette page.'; return; }
    store('cage-nom', $('name').value.trim()); full(); awake(); $('name').blur(); wanted = true; tries = 0; $('go').disabled = true; $('msg').textContent = 'Connexion à l’ordinateur…'; $('detail').textContent = ''; connect();
  };
  $('name').addEventListener('keydown', e => { if (e.key === 'Enter') $('go').click(); });
  if (code.length !== 5) $('go').click();
  document.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => { buzz(8); Net.nav(b.dataset.n); }; });
  $('okBtn').onclick = () => { buzz(8); Net.ok(s.ok === 1); };
  $('swapTeam').onclick = () => { buzz(8); Net.swap(); };
  $('pauseBtn').onclick = () => Net.nav('start');
  $('emoBtn').append(Emotes.face(1)); $('emoBtn').onclick = () => { $('emoPanel').hidden = !$('emoPanel').hidden; };
  Emotes.NAMES.forEach((t, i) => { const b = document.createElement('button'); b.tabIndex = -1; b.setAttribute('aria-label', t); b.append(Emotes.face(i + 1)); b.onclick = () => { Net.emote(i + 1); $('emoPanel').hidden = true; }; $('emoPanel').append(b); });

  // Envoi : tout de suite quand quelque chose change, sinon vingt fois par seconde pour dire « je suis là »
  let last = '', sentAt = 0, readAt = 0;
  function send(i, now) { const k = JSON.stringify(i); if (k === last && now - sentAt < 50) return; last = k; sentAt = now; Net.input(i); }
  function loop(now) {
    requestAnimationFrame(loop); if (!s || now - readAt < 14) return; readAt = now; // écrans à 120 Hz : 60 lectures suffisent
    send(s.play ? Touch.read() : Sim.emptyInput(), now);
  }
  requestAnimationFrame(loop);
  // Liaison muette (réseau perdu, téléphone réveillé) : on la refait sans attendre
  setInterval(() => { if (wanted && s && !document.hidden && performance.now() - alive > 5000) { Net.leave(); fail('', 'lost'); } }, 500);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { Touch.reset(); if (s) Net.input(Sim.emptyInput()); return; }
    awake(); if (wanted) alive = Math.max(alive, performance.now() - 3500);
  });
  // Pas de zoom ni de retour en arrière en glissant depuis le bord
  $('touch').addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  document.addEventListener('gesturestart', e => e.preventDefault());
})();
