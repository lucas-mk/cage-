/* Filme les plans, ou calcule le son (plan « son ») : node outils/intro/tourner.js DOSSIER [largeur] [hauteur] [plans séparés par des virgules | tous] [une image sur N] [part K/N, pour filmer un plan à plusieurs] */
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const [dir, w = 1920, h = 1080, only = 'tous', every = 1, part = '0/1'] = process.argv.slice(2), [K, N] = part.split('/').map(Number), root = path.join(__dirname, '../..'), MIME = { '.html': 'text/html', '.js': 'text/javascript' };
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const srv = http.createServer((q, r) => { const f = path.join(root, path.normalize(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
  await new Promise(r => srv.on('listening', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.setDefaultTimeout(0); p.on('pageerror', e => { console.error('ERREUR', e.message); }); p.on('console', m => m.type() === 'error' && console.error(m.text()));
  await p.goto(`http://localhost:${srv.address().port}/outils/intro/film.html?w=${w}&h=${h}`);
  if (only === 'son') { const r = await p.evaluate(() => Son.make()); fs.writeFileSync(path.join(dir, 'son.wav'), Buffer.from(r.wav, 'base64')); console.log('son.wav, crête', r.peak.toFixed(2)); await b.close(); srv.close(); return; }
  const ids = await p.evaluate(() => Film.shots.map(s => s.id));
  for (const [n, id] of ids.entries()) {
    if (only !== 'tous' && !only.split(',').includes(id)) continue; const t0 = Date.now(), [a, z] = await p.evaluate(n => Film.open(n), n); let c = 0;
    for (let i = a; i < z; i++) { const draw = i % every === 0 && (i / every) % N === K, f = path.join(dir, String(i).padStart(5, '0') + '.jpg'); const s = await p.evaluate(([i, d]) => { Film.shoot(i, d); return d ? Film.still() : null; }, [i, draw]); if (s) { fs.writeFileSync(f, Buffer.from(s.split(',')[1], 'base64')); c++; } }
    console.log(id, a, z, c, 'images', ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  }
  await b.close(); srv.close();
})();
