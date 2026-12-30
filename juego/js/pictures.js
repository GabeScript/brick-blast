// Dibujos para los niveles 8, 13, 18… Cada letra es un color; el punto, un hueco. 7 columnas, hasta 7 filas.
export const PALETTE = { r: '#ff5a5f', o: '#ff9f40', y: '#ffd43b', g: '#5ccb5f', b: '#4aa8ff', p: '#a875ff', k: '#ff8fc4', w: '#f4f1e6', n: '#b07443', d: '#46586a' };
export const DARK_COLORS = 'd';

export const PICTURES = [
  ['Cara feliz', '.yyyyy.', 'yyyyyyy', 'yydydyy', 'yyyyyyy', 'ydyyydy', 'yydddyy', '.yyyyy.'],
  ['Gato', 'o.....o', 'oo...oo', 'ooooooo', 'odooodo', 'oookooo', 'owwwwwo', '.ooooo.'],
  ['Sandía', 'ggggggg', 'gwwwwwg', 'grrdrrg', '.rdrdr.', '..rrr..', '...r...'],
  ['Pez', '..oo...', '.bbbb.o', 'bdbbboo', 'bbbobbo', 'kbbbboo', '.bbbb.o', '..oo...'],
  ['Seta', '..rrr..', '.rwrrr.', 'rrrrwrr', 'rwrrrrr', '.wwwww.', '..dwd..', '..www..'],
  ['Cohete', '...r...', '..rrr..', '..wbw..', '..wbw..', '.rwwwr.', 'rrwwwrr', '...o...'],
  ['Fantasma', '..ppp..', '.ppppp.', 'ppdpdpp', 'ppppppp', 'pppkppp', 'ppppppp', 'p.p.p.p'],
  ['Flor', '..k.k..', '.kkkkk.', '..kyk..', '.kkkkk.', '..kgk..', 'gg.g.gg', '.ggggg.'],
  ['Rana', '.gg.gg.', 'gwdgdwg', 'ggggggg', 'gkgggkg', 'grrrrrg', '.ggggg.'],
  ['Helado', '..kkk..', '.kkwkk.', '.kkkkk.', '.nnnnn.', '..nnn..', '..nnn..', '...n...'],
  ['Pato', '..yy...', '.ydyy..', 'ooyyy..', '..yy..y', '.yyyyyy', '.yyyyy.', '..o.o..'],
  ['Diamante', '.bbbbb.', 'bwbbbwb', 'bbwbwbb', '.bbwbb.', '..bbb..', '...b...'],
  ['Calavera', '.wwwww.', 'wwwwwww', 'wddwddw', 'wddwddw', 'wwwdwww', '.wwwww.', '.wdwdw.'],
  ['Casa', '...r...', '..rrr..', '.rrrrr.', 'rrrrrrr', '.ybbyn.', '.ybbyn.', '.yyyyn.'],
  ['Árbol', '...y...', '..ggg..', '.grggg.', '..ggg..', '.gggrg.', 'gyggggg', '...n...'],
];

// ---------- Álbum: un dibujo se consigue al superar su nivel ----------
export const pictureLevel = (i) => 8 + i * 5;
export const collected = (save) => PICTURES.filter((_, i) => save.stars[pictureLevel(i) - 1]).length;
export const ALBUM_PRIZES = [[5, 50], [10, 100], [15, 250]];
// Próximo premio sin cobrar: { goal, prize, ready }, o null si ya están todos.
export function albumPrize(save) {
  const next = ALBUM_PRIZES[save.album];
  return next ? { goal: next[0], prize: next[1], ready: collected(save) >= next[0] } : null;
}
export function claimAlbum(save) {
  const p = albumPrize(save);
  if (!p?.ready) return 0;
  save.album++;
  return p.prize;
}
