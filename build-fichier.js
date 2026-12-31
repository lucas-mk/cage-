// Rassemble le jeu en un seul fichier HTML, à ouvrir directement dans un navigateur : node build-fichier.js
const fs = require('fs'), path = require('path'), rd = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const crypto = require('crypto');
// Chaque fichier porte l'empreinte de son contenu : après une mise à jour, le navigateur ne peut pas réutiliser l'ancien
const when = new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
for (const page of ['index.html', 'manette.html']) {
  const old = rd(page), stamped = old.replace(/(src|href|data-src|data-poster)="((?:js\/|intro\/)?[\w.-]+\.(?:js|css|mp4|webp))(?:\?v=\w+)?"/g, (_, a, f) => `${a}="${f}?v=${crypto.createHash('sha1').update(rd(f)).digest('hex').slice(0, 8)}"`);
  if (stamped !== old) fs.writeFileSync(path.join(__dirname, page), stamped.replace(/<p id="version">.*?<\/p>/, `<p id="version">Version du ${when}</p>`));
}
const html = rd('index.html')
  .replace(/<!--intro-->[\s\S]*?<!--\/intro-->\n?/g, '') // la vidéo reste sur le site : ici, elle alourdirait trop le fichier
  .replace(/<link rel="stylesheet" href="style\.css[^"]*">/, () => `<style>\n${rd('style.css')}</style>`)
  .replace(/<link rel="(?:chant|musique)" href="(js\/[^"?]+)[^"]*">/g, (_, f) => `<script>${rd(f)}</script>`)
  .replace(/<script src="(js\/[^"?]+)[^"]*"><\/script>/g, (_, f) => `<script>\n${rd(f).replace(/<\/script/gi, '<\\/script')}</script>`);
fs.writeFileSync(path.join(__dirname, 'cage.html'), html);
