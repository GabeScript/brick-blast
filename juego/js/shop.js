// Catálogo y compras de la tienda. Sin DOM, para poder probarlo.
import { rngFrom } from './levels.js';

export const SKINS = [
  { id: 'crema', name: 'Crema', color: '#fff4d6', price: 0 },
  { id: 'menta', name: 'Menta', color: '#5ff0c4', price: 60 },
  { id: 'cielo', name: 'Cielo', color: '#6cc8ff', price: 60 },
  { id: 'mango', name: 'Mango', color: '#ffb02e', price: 120 },
  { id: 'cereza', name: 'Cereza', color: '#ff5470', price: 120 },
  { id: 'lima', name: 'Lima', color: '#c6f432', price: 200 },
  { id: 'chicle', name: 'Chicle', color: '#ff8ad8', price: 200 },
  { id: 'arcoiris', name: 'Arcoíris', color: 'rainbow', price: 500 },
];
export const TRAILS = [
  { id: 'nada', name: 'Sin estela', price: 0 },
  { id: 'linea', name: 'Destello', price: 150 },
  { id: 'cometa', name: 'Cometa', price: 250 },
  { id: 'chispas', name: 'Chispas', price: 350 },
];
// Dibujos de fondo: SVG pequeños hechos con código, sin imágenes que descargar.
const svg = (body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 390 844' preserveAspectRatio='xMidYMid slice'>${body}</svg>`)}")`;
const rnd = rngFrom(2027);
const many = (n, make) => Array.from({ length: n }, () => make(Math.round(rnd() * 390), Math.round(rnd() * 844), rnd())).join('');
const PARTY = ['#ffd43b', '#48d1b5', '#ff8ad8', '#6cc8ff', '#ffa133', '#fff4d6'];
const ART = {
  fiesta: svg(`<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#7a1fa2'/><stop offset='.35' stop-color='#c2185b'/><stop offset='.65' stop-color='#b8430f'/><stop offset='1' stop-color='#00707a'/></linearGradient></defs><rect width='390' height='844' fill='url(#g)'/>` +
    many(70, (x, y, k) => { const c = PARTY[Math.floor(k * 6)], a = Math.round(k * 997 % 180), s = 6 + k * 29 % 9; return k * 10 % 1 < 0.4 ? `<circle cx='${x}' cy='${y}' r='${s / 2}' fill='${c}' opacity='.75'/>` : `<rect x='${x}' y='${y}' width='${s}' height='${s * 1.7}' rx='2' fill='${c}' opacity='.75' transform='rotate(${a} ${x} ${y})'/>`; })),
  arcoiris: svg(['#8e2445', '#a3421c', '#8a6410', '#2c7040', '#17697a', '#2f4a9c', '#6a348f'].map((c, i) => `<path d='M-220 ${i * 175 - 60}L610 ${i * 175 - 420}v180L-220 ${i * 175 + 120}z' fill='${c}'/>`).join('')),
  atardecer: svg(`<defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#2b1650'/><stop offset='.45' stop-color='#8c2f63'/><stop offset='.75' stop-color='#d9603b'/></linearGradient></defs><rect width='390' height='844' fill='url(#g)'/><circle cx='195' cy='610' r='120' fill='#ffc04d'/><path d='M0 660L70 590L140 660L220 570L300 655L390 600V844H0z' fill='#5a1f4d'/><path d='M0 740L90 670L190 745L280 680L390 750V844H0z' fill='#341238'/>`),
  oceano: svg(`<defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#0e7f92'/><stop offset='1' stop-color='#07284f'/></linearGradient></defs><rect width='390' height='844' fill='url(#g)'/><path d='M60 0L-60 844H60L130 0zM230 0L200 844H330L290 0z' fill='#fff' opacity='.05'/>` +
    many(34, (x, y, k) => `<circle cx='${x}' cy='${y}' r='${3 + k * 14}' fill='#bff3ff' fill-opacity='.1' stroke='#bff3ff' stroke-opacity='.45' stroke-width='1.5'/>`) + `<path d='M30 844q-25-60 0-110t0-90q35 50 12 100t8 100zM340 844q30-70 0-120t8-110q-40 60-18 120t-10 110z' fill='#0d5c58'/>`),
  galaxia: svg(`<defs><radialGradient id='a'><stop offset='0' stop-color='#a03bd1' stop-opacity='.75'/><stop offset='1' stop-color='#a03bd1' stop-opacity='0'/></radialGradient><radialGradient id='b'><stop offset='0' stop-color='#1683c4' stop-opacity='.7'/><stop offset='1' stop-color='#1683c4' stop-opacity='0'/></radialGradient></defs><rect width='390' height='844' fill='#0c0a24'/><circle cx='70' cy='180' r='260' fill='url(#a)'/><circle cx='340' cy='620' r='290' fill='url(#b)'/>` +
    many(110, (x, y, k) => `<circle cx='${x}' cy='${y}' r='${0.6 + k * 1.6}' fill='#fff' opacity='${(0.4 + k * 0.6).toFixed(2)}'/>`)),
};
// bg fondo, bg2 botones, line bordes, board tablero, art dibujo, soft texto secundario
export const THEMES = [
  { id: 'noche', name: 'Noche', price: 0, bg: '#13202b', bg2: '#1c2f3d', line: '#2b4557', board: '#182a37' },
  { id: 'bosque', name: 'Bosque', price: 150, bg: '#10231c', bg2: '#1a372c', line: '#2a5142', board: '#152d24' },
  { id: 'vino', name: 'Vino', price: 200, bg: '#28121d', bg2: '#401d2e', line: '#5e2e45', board: '#331725' },
  { id: 'carbon', name: 'Carbón', price: 250, bg: '#161616', bg2: '#272727', line: '#3f3f3f', board: '#1e1e1e' },
  { id: 'cosmos', name: 'Cosmos', price: 300, bg: '#0a0f2c', bg2: '#182050', line: '#2c3778', board: '#10173d' },
  { id: 'fiesta', name: 'Fiesta', price: 0, bg: '#7a1fa2', bg2: '#3a1450', line: '#6b3a86', board: 'rgba(28,12,42,.8)', soft: '#f6e3f5', art: ART.fiesta },
  { id: 'arcoiris', name: 'Arcoíris', price: 200, bg: '#6a348f', bg2: '#2a2140', line: '#54477a', board: 'rgba(22,18,38,.8)', soft: '#f1eaf8', art: ART.arcoiris },
  { id: 'atardecer', name: 'Atardecer', price: 250, bg: '#2b1650', bg2: '#3b1746', line: '#6a3a72', board: 'rgba(32,12,42,.76)', soft: '#f5dfe8', art: ART.atardecer },
  { id: 'oceano', name: 'Océano', price: 300, bg: '#0e7f92', bg2: '#0a3a5c', line: '#1d6286', board: 'rgba(5,28,54,.74)', soft: '#d5eef5', art: ART.oceano },
  { id: 'galaxia', name: 'Galaxia', price: 350, bg: '#0c0a24', bg2: '#251d4d', line: '#4a3d85', board: 'rgba(12,10,34,.74)', soft: '#d9d3f2', art: ART.galaxia },
];
// [guardado de comprados, guardado del elegido, artículos]
export const SHELVES = [['skins', 'skin', SKINS], ['trails', 'trail', TRAILS], ['themes', 'theme', THEMES]];

export const UPGRADE_PRICES = [100, 200, 300, 400, 500];
export const UPGRADE_BALLS = 2;

// Elige un artículo, pagándolo si hace falta. Devuelve false si no alcanza.
export function take(save, shelf, id) {
  const [own, use, items] = SHELVES[shelf], item = items.find((i) => i.id === id);
  if (!item) return false;
  if (!save[own].includes(id)) {
    if (save.coins < item.price) return false;
    save.coins -= item.price;
    save[own].push(id);
  }
  save[use] = id;
  return true;
}

export function upgrade(save) {
  const price = UPGRADE_PRICES[save.up];
  if (price === undefined || save.coins < price) return false;
  save.coins -= price;
  save.up++;
  return true;
}
