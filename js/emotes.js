/* Émotes en petits carrés, communes au jeu et à la manette sur téléphone */
const Emotes = (() => {
  const FACES = ['_yyyyyy_/yykyykyy/ykykkyky/yyyyyyyy/ykkkkkky/ykrrrrky/yykkkkyy/_yyyyyy_', '_yyyyyy_/ykkyykky/yyyyyyyy/ykkyykky/yyyyyyyy/yykkkkyy/yyykkryy/_yyyrry_', '_yyyyyy_/yyyyyyyy/kkkkkkkk/ykwkykwk/ykkyyykk/yyyyyyky/yykkkkyy/_yyyyyy_',
    '_yyyyyy_/yyyyyyyy/ykkyykky/ykkyykky/yyyyyyyy/yyykkyyy/yyykkyyy/_yyyyyy_', '_yyyyyy_/ykyyyyky/yykyykyy/ybyyyyby/ybyyyyby/ybkkkkby/ybyyyyby/_byyyyb_', '_rr__rr_/rwrrrrrr/rwrrrrrr/rrrrrrrr/_rrrrrr_/__rrrr__/___rr___/________'];
  const INK = { y: '#ffd046', k: '#16264a', w: '#ffffff', r: '#ff4d43', b: '#3fb0ff' }, NAMES = ['Mort de rire', 'Langue tirée', 'Trop fort', 'Choqué', 'En larmes', 'Cœur'];
  const pixels = art => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 8; art.split('/').forEach((l, b) => [...l].forEach((k, a) => { if (INK[k]) { x.fillStyle = INK[k]; x.fillRect(a, b, 1, 1); } })); return c; };
  const face = i => pixels(FACES[i - 1]);
  return { FACES, NAMES, pixels, face };
})();
