// Rassemble le jeu en un seul fichier HTML, à ouvrir directement dans un navigateur : node build-fichier.js
const fs = require('fs'), path = require('path'), rd = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const html = rd('index.html')
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${rd('style.css')}</style>`)
  .replace(/<script src="(js\/[^"]+)"><\/script>/g, (_, f) => `<script>\n${rd(f).replace(/<\/script/gi, '<\\/script')}</script>`);
fs.writeFileSync(path.join(__dirname, 'cage.html'), html);
