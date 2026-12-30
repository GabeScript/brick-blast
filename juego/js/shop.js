// Catálogo y compras de la tienda. Sin DOM, para poder probarlo.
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
// bg fondo, bg2 botones, line bordes, board tablero
export const THEMES = [
  { id: 'noche', name: 'Noche', price: 0, bg: '#13202b', bg2: '#1c2f3d', line: '#2b4557', board: '#182a37' },
  { id: 'bosque', name: 'Bosque', price: 150, bg: '#10231c', bg2: '#1a372c', line: '#2a5142', board: '#152d24' },
  { id: 'vino', name: 'Vino', price: 200, bg: '#28121d', bg2: '#401d2e', line: '#5e2e45', board: '#331725' },
  { id: 'carbon', name: 'Carbón', price: 250, bg: '#161616', bg2: '#272727', line: '#3f3f3f', board: '#1e1e1e' },
  { id: 'cosmos', name: 'Cosmos', price: 300, bg: '#0a0f2c', bg2: '#182050', line: '#2c3778', board: '#10173d' },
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
