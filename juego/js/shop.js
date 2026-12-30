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
  dulces: svg(`<rect width='390' height='844' fill='#f28bb8'/>` + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d='M${i * 110 - 330} 844L${i * 110 + 60} 0h50L${i * 110 - 280} 844z' fill='#fff' opacity='.16'/>`).join('') +
    many(20, (x, y, k) => { const c = ['#48d1b5', '#ffd43b', '#e0356f', '#8d5bd6', '#ff8a3d'][Math.floor(k * 5)], r = 15 + Math.round(k * 97 % 13); return k * 10 % 1 < 0.55 ? `<path d='M${x} ${y}v${r * 3}' stroke='#fff7ea' stroke-width='5'/><circle cx='${x}' cy='${y}' r='${r}' fill='${c}'/><path d='M${x} ${y}m-${r * 0.6} 0a${r * 0.6} ${r * 0.6} 0 1 1 ${r * 0.6} ${r * 0.6}a${r * 0.3} ${r * 0.3} 0 1 1 0-${r * 0.6}' fill='none' stroke='#fff' stroke-width='4' stroke-linecap='round'/>` : `<g transform='rotate(${Math.round(k * 360)} ${x} ${y})'><path d='M${x - r * 1.9} ${y - r * 0.7}L${x} ${y}L${x - r * 1.9} ${y + r * 0.7}zM${x + r * 1.9} ${y - r * 0.7}L${x} ${y}L${x + r * 1.9} ${y + r * 0.7}z' fill='#fff7ea'/><circle cx='${x}' cy='${y}' r='${r * 0.9}' fill='${c}'/></g>`; })),
  selva: svg(`<defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#2f9e6b'/><stop offset='1' stop-color='#0c3b2e'/></linearGradient></defs><rect width='390' height='844' fill='url(#g)'/>` +
    many(46, (x, y, k) => `<g transform='translate(${x < 195 ? Math.round(x * 0.55) - 15 : 405 - Math.round((390 - x) * 0.55)} ${y}) rotate(${(x < 195 ? 60 : -60) + Math.round(k * 80) - 40}) scale(${(0.7 + k * 0.7).toFixed(2)})'><path d='M0 45C-34 12-26-42 0-72C26-42 34 12 0 45z' fill='${['#14694a', '#1f8a55', '#4caf50', '#0f5140', '#8bc34a'][Math.floor(k * 997 % 5)]}'/><path d='M0 40V-60' stroke='#0c3b2e' stroke-width='2.5' opacity='.5'/></g>`) +
    many(9, (x, y, k) => `<g transform='translate(${x < 195 ? 24 + Math.round(k * 40) : 366 - Math.round(k * 40)} ${y})'>${[0, 72, 144, 216, 288].map((a) => `<circle cx='0' cy='-9' r='7.5' fill='${k < 0.5 ? '#ff6b8f' : '#ffb02e'}' transform='rotate(${a})'/>`).join('')}<circle r='5' fill='#fff4d6'/></g>`)),
  ciudad: svg(`<defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#141a4a'/><stop offset='.7' stop-color='#6b2f86'/><stop offset='1' stop-color='#d4558a'/></linearGradient></defs><rect width='390' height='844' fill='url(#g)'/><circle cx='300' cy='150' r='44' fill='#ffe9b0'/>` +
    many(40, (x, y, k) => `<circle cx='${x}' cy='${Math.round(y * 0.5)}' r='${(0.6 + k).toFixed(1)}' fill='#fff' opacity='.8'/>`) +
    [[0, 70, 430, '#2a2060'], [64, 60, 520, '#231a52'], [118, 80, 370, '#2a2060'], [192, 56, 480, '#231a52'], [242, 84, 410, '#2a2060'], [320, 74, 500, '#231a52']].map(([x, w, y, c]) => `<path d='M${x} ${y}h${w}V844h-${w}z' fill='${c}'/>` + Array.from({ length: 60 }, (_, i) => { const wx = x + 9 + (i % 4) * ((w - 14) / 4), wy = y + 16 + Math.floor(i / 4) * 27; return rnd() < 0.55 ? `<path d='M${wx.toFixed(0)} ${wy}h8v12h-8z' fill='${rnd() < 0.75 ? '#ffd36b' : '#7fe3ff'}'/>` : ''; }).join('')).join('')),
  futbol: svg(Array.from({ length: 11 }, (_, i) => `<path d='M0 ${i * 77}h390v77H0z' fill='${i % 2 ? '#2f9a46' : '#268239'}'/>`).join('') + `<g fill='none' stroke='#fff' stroke-width='5' opacity='.8'><path d='M16 16H374V828H16zM16 422H374M95 16V120H295V16M95 828V724H295V828M145 16V56H245V16M145 828V788H245V828'/><circle cx='195' cy='422' r='70'/></g>` +
    [[60, 210, 24], [330, 300, 18], [52, 600, 18], [326, 668, 26]].map(([x, y, r]) => `<g transform='translate(${x} ${y}) scale(${r / 20})'><circle r='20' fill='#fff' stroke='#1b1b1b' stroke-width='1.5'/><path d='M0-8L7.6-2.5L4.7 6.5H-4.7L-7.6-2.5z' fill='#1b1b1b'/>${[0, 72, 144, 216, 288].map((a) => `<path d='M0-8V-14M-5-19L0-14L5-19' fill='#1b1b1b' stroke='#1b1b1b' stroke-width='1.5' transform='rotate(${a})'/>`).join('')}</g>`).join('')),
  nieve: svg(`<defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#1d4e89'/><stop offset='1' stop-color='#8ec5e8'/></linearGradient></defs><rect width='390' height='844' fill='url(#g)'/><path d='M-40 700L90 430L210 700zM150 720L300 390L450 720z' fill='#5c8fc0'/><path d='M90 430L52 509L78 498L95 520L112 496L128 512zM300 390L255 489L282 474L302 502L322 472L345 489z' fill='#fff'/><path d='M0 700Q110 640 210 700T390 680V844H0z' fill='#f2f9ff'/>` +
    [[45, 700, 1], [120, 735, 1.3], [345, 700, 1.2], [270, 750, 0.9]].map(([x, y, k]) => `<g transform='translate(${x} ${y}) scale(${k})'><path d='M-5 0h10v14h-10z' fill='#6b4226'/><path d='M0-70L22-34H-22zM0-50L28-12H-28zM0-28L33 6H-33z' fill='#1f6f54'/><path d='M0-70L9-55L0-59L-9-55z' fill='#fff'/></g>`).join('') +
    many(80, (x, y, k) => `<circle cx='${x}' cy='${y}' r='${(1.5 + k * 3.5).toFixed(1)}' fill='#fff' opacity='.85'/>`)),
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
  { id: 'dulces', name: 'Dulces', price: 200, bg: '#c94f86', bg2: '#5a1a3f', line: '#8a3565', board: 'rgba(58,14,42,.82)', soft: '#fbe3ee', art: ART.dulces },
  { id: 'futbol', name: 'Fútbol', price: 200, bg: '#268239', bg2: '#103d1c', line: '#2c6b3b', board: 'rgba(8,38,18,.8)', soft: '#dcf2e0', art: ART.futbol },
  { id: 'selva', name: 'Selva', price: 250, bg: '#0c3b2e', bg2: '#0d3a2c', line: '#25654e', board: 'rgba(5,36,27,.8)', soft: '#d5efe1', art: ART.selva },
  { id: 'nieve', name: 'Nieve', price: 250, bg: '#1d4e89', bg2: '#17395f', line: '#3a679a', board: 'rgba(14,38,68,.8)', soft: '#dcebf8', art: ART.nieve },
  { id: 'atardecer', name: 'Atardecer', price: 250, bg: '#2b1650', bg2: '#3b1746', line: '#6a3a72', board: 'rgba(32,12,42,.76)', soft: '#f5dfe8', art: ART.atardecer },
  { id: 'oceano', name: 'Océano', price: 300, bg: '#0e7f92', bg2: '#0a3a5c', line: '#1d6286', board: 'rgba(5,28,54,.74)', soft: '#d5eef5', art: ART.oceano },
  { id: 'ciudad', name: 'Ciudad', price: 300, bg: '#141a4a', bg2: '#43349a', line: '#6656bd', board: 'rgba(16,12,46,.78)', soft: '#e2dbf5', art: ART.ciudad },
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
