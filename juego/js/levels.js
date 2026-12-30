// Generación de filas y niveles. Cada nivel sale siempre igual (semilla fija).
import { PICTURES } from './pictures.js';

const COLS = 7;

export function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const brick = (c, hp, t = 'b') => ({ c, t, hp, max: hp });

// Olas especiales del modo infinito: una cada 5.
export function waveKind(wave) {
  if (wave < 5 || wave % 5) return null;
  return wave % 10 === 0 ? 'cofre' : ['monedas', 'bombas', 'laser'][Math.floor(wave / 10) % 3];
}

export function endlessRow(wave, rnd = Math.random) {
  const cols = [0, 1, 2, 3, 4, 5, 6];
  for (let i = cols.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cols[i], cols[j]] = [cols[j], cols[i]]; }
  const row = [{ c: cols.pop(), t: '+' }];
  const kind = waveKind(wave);
  if (kind) {
    const hp = Math.round(wave * (1 + wave / 150)), put = (n, make) => { while (n--) row.push(make(cols.pop())); };
    if (kind === 'cofre') { put(1, (c) => brick(c, hp * 3, 'k')); put(2, (c) => brick(c, hp)); }
    else if (kind === 'monedas') { put(4, (c) => ({ c, t: '$' })); put(1, (c) => brick(c, hp)); }
    else if (kind === 'bombas') { put(2, (c) => brick(c, hp, 'x')); put(3, (c) => brick(c, hp)); }
    else { put(1, (c) => ({ c, t: 'h' })); put(1, (c) => ({ c, t: 'v' })); put(3, (c) => brick(c, hp)); }
    return row;
  }
  if (rnd() < 0.3) row.push({ c: cols.pop(), t: '$' });
  if (wave > 4 && rnd() < 0.16) row.push({ c: cols.pop(), t: rnd() < 0.5 ? 'h' : 'v' });
  const hp = Math.round(wave * (1 + wave / 150));
  const n = Math.min(cols.length, 2 + Math.floor(rnd() * (wave < 10 ? 3 : 4)));
  for (let i = 0; i < n; i++) {
    const big = rnd() < 0.2;
    const bomb = wave > 6 && rnd() < 0.06;
    row.push(brick(cols.pop(), big && !bomb ? hp * 2 : hp, bomb ? 'x' : 'b'));
  }
  return row;
}

// Dibujos: reciben fila y distancia al centro (0-3); dicen si hay ladrillo.
const PATTERNS = [
  (r, d) => (r + d) % 2 === 0,
  (r, d) => d !== 1,
  (r, d) => (r % 6 < 3 ? r % 6 : 5 - r % 6) >= d - 1,
  (r, d) => (r + d) % 4 !== 0,
  (r, d) => r % 3 !== 2 || d === 0,
  (r, d) => d === 3 || r % 4 === 0 || (d === 0 && r % 4 === 2),
  (r, d) => (r + 3 - d) % 4 < 2,
  (r, d) => d % 2 === r % 2 || r % 5 === 0,
];

// Primeros niveles hechos a mano: cada uno enseña una sola cosa.
// Número = vida del ladrillo, x = bomba, y + $ h v como en el resto del juego.
const FIRST = [
  // 1: apuntar y romper
  ['..2.2..', '.3.3.3.', '..2.2..', '.......', '.......'],
  // 2: un corazón; todo baja y las bolas extra ayudan
  ['.55.55.', '545+545', '.54445.', '..5+5..', '...5...'],
  // 3: láseres
  ['55.$.55', '5.4.4.5', '..5h5..', '5.4.4.5', '55.v.55'],
  // 4: bombas
  ['.8.$.8.', '8x8.8x8', '.8.+.8.', '..8x8..', '8.8.8.8', '.8.+.8.'],
];

function handmade(map, balls) {
  const cell = (ch, c) => (ch === 'x' ? brick(c, 6, 'x') : ch > '0' && ch <= '9' ? brick(c, +ch) : { c, t: ch });
  // La fila de abajo del dibujo entra primero.
  const rows = map.map((line) => [...line].map((ch, c) => (ch === '.' ? null : cell(ch, c))).filter(Boolean)).reverse();
  return { rows, balls, ref: Math.max(...rows.flat().map((c) => c.max || 0)) };
}

export function buildLevel(n) {
  if (n <= FIRST.length) return handmade(FIRST[n - 1], ballsFor(n));
  const rnd = rngFrom(n * 7919 + 13);
  const total = Math.min(6 + Math.floor(n / 3), 18);
  const balls = ballsFor(n);
  const hard = n % 10 === 0 ? 1.1 : 1;
  const pattern = n === 1 ? PATTERNS[0] : PATTERNS[Math.floor(rnd() * PATTERNS.length)];
  // Los dibujos con más ladrillos les dan menos vida, para que la dificultad sea pareja.
  let count = 0;
  for (let r = 0; r < total; r++) for (let c = 0; c < COLS; c++) if (pattern(r, Math.abs(c - 3))) count++;
  const density = Math.max(0.65, Math.min(1.15, 4 * total / count));
  const base = balls * Math.min(0.27 + n * 0.011, 0.7) * hard * density;
  const wobble = rnd() * 6;
  const rows = [];
  for (let r = 0; r < total; r++) {
    const row = [];
    // Nunca una fila cerrada: siempre queda un hueco para colar las bolas.
    const gap = [0, 1, 2, 3].every((d) => pattern(r, d)) ? Math.floor(rnd() * COLS) : -1;
    for (let c = 0; c < COLS; c++) {
      const d = Math.abs(c - 3);
      if (pattern(r, d) && c !== gap) {
        const hp = Math.max(1, Math.round(base * (0.75 + 0.5 * Math.abs(Math.sin(r * 0.9 + d * 0.8 + wobble)))));
        row.push(brick(c, hp, n >= 5 && rnd() < 0.05 ? 'x' : 'b'));
      } else {
        const p = rnd();
        if (p < 0.16) row.push({ c, t: '+' });
        else if (p < 0.24) row.push({ c, t: '$' });
        else if (n >= 3 && p < 0.33) row.push({ c, t: rnd() < 0.5 ? 'h' : 'v' });
      }
    }
    rows.push(row);
  }
  return { rows, balls, ref: Math.ceil(base * 1.25), par: levelPar(n) };
}

export function levelPar(n) { return Math.min(6 + Math.floor(n / 3), 18); }

// ---------- Niveles especiales ----------
export const levelKind = (n) => (n % 10 === 0 ? 'jefe' : n % 5 === 0 ? 'tiros' : n > 3 && n % 5 === 3 ? 'dibujo' : 'normal');
const ballsFor = (n) => Math.min(18 + n, 90);

// Jefe: ocupa 3x2, no baja, e invoca una fila nueva después de cada tiro.
export function buildBoss(n) {
  const balls = ballsFor(n), hp = Math.round(balls * Math.min(15 + n * 0.12, 24));
  return { balls, boss: { c: 2, r: 1, w: 3, h: 2, t: 'B', hp, max: hp }, ref: Math.ceil(balls * 0.7) };
}

// Ataque que el jefe prepara en este tiro (uno cada 3), o null.
// Los tres primeros jefes presentan un ataque cada uno; después los combinan.
const ATTACKS = ['avalancha', 'escudo', 'cura'];
export function bossAttack(n, turn) {
  if (turn % 3) return null;
  const tier = n / 10;
  return tier <= 3 ? ATTACKS[tier - 1] : ATTACKS[(turn / 3 + tier) % 3];
}

export function bossRow(n, i) {
  const rnd = rngFrom(n * 104729 + i * 7919), cols = [0, 1, 2, 3, 4, 5, 6];
  for (let k = 6; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [cols[k], cols[j]] = [cols[j], cols[k]]; }
  const hp = () => Math.max(1, Math.round(ballsFor(n) * Math.min(0.35 + n * 0.005, 0.85) * (0.7 + rnd() * 0.6)));
  const row = [brick(cols.pop(), hp(), rnd() < 0.2 ? 'x' : 'b'), brick(cols.pop(), hp()), brick(cols.pop(), hp())];
  const p = rnd();
  row.push({ c: cols.pop(), t: p < 0.5 ? '+' : p < 0.7 ? '$' : 'v' });
  return row;
}

// Reto: el tablero no baja, pero los tiros están contados.
export function buildShots(n) {
  const rnd = rngFrom(n * 15485863 + 7), balls = ballsFor(n), limit = n < 30 ? 5 : 6;
  const pattern = PATTERNS[Math.floor(rnd() * PATTERNS.length)], cells = [];
  for (let r = 1; r <= 6; r++) for (let c = 0; c < COLS; c++) {
    const d = Math.abs(c - 3), p = rnd();
    if (pattern(r, d) && !(c === 3 && [0, 1, 2, 3].every((k) => pattern(r, k)))) cells.push({ ...brick(c, 1, p < 0.08 ? 'x' : 'b'), r });
    else if (p < 0.3) cells.push({ c, r, t: p < 0.12 ? '$' : p < 0.21 ? 'h' : 'v' });
  }
  // Tableros abiertos y con láseres: cambia ladrillos por láseres o huecos hasta que lo estén.
  const solid = () => cells.filter((c) => c.max), lasers = () => cells.filter((c) => c.t === 'h' || c.t === 'v').length;
  while (solid().length > 23 || lasers() < 3) {
    const pick = solid(), i = cells.indexOf(pick[Math.floor(rnd() * pick.length)]), { c, r } = cells[i];
    if (lasers() < 4) cells[i] = { c, r, t: rnd() < 0.5 ? 'h' : 'v' }; else cells.splice(i, 1);
  }
  // Reparte una vida total fija, sea cual sea el dibujo.
  const bricks = solid(), each = balls * (n < 10 ? 10 : Math.min(14 + n * 0.08, 20)) / bricks.length;
  for (const c of bricks) c.hp = c.max = Math.max(1, Math.round(each * (0.7 + rnd() * 0.6)));
  return { balls, limit, cells, ref: Math.ceil(each * 1.3) };
}

// Dibujo: la figura entera está a la vista y el tablero solo baja cada 2 tiros.
export const pictureFor = (n) => PICTURES[((n - 8) / 5) % PICTURES.length];
export function buildPicture(n) {
  const rnd = rngFrom(n * 32452843 + 5), balls = ballsFor(n), [, ...map] = pictureFor(n), cells = [], holes = [];
  map.forEach((line, i) => [...line].forEach((p, c) => (p === '.' ? holes : cells).push({ c, r: i + 1, p })));
  const each = balls * Math.min(9 + n * 0.09, 17) / cells.length;
  for (const c of cells) { c.t = 'b'; c.hp = c.max = Math.max(1, Math.round(each * (0.8 + rnd() * 0.4))); }
  // En los huecos de alrededor van los objetos.
  for (const t of ['+', 'h', '$', '+', 'v', '$']) {
    if (!holes.length) break;
    const { c, r } = holes.splice(Math.floor(rnd() * holes.length), 1)[0];
    cells.push({ c, r, t });
  }
  return { balls, cells, ref: Math.ceil(each * 1.2), slow: 2 };
}

// Tiros máximos para 3 y 2 estrellas.
export function goalsFor(n) {
  const kind = levelKind(n), par = levelPar(n);
  return kind === 'tiros' ? [3, 4] : kind === 'dibujo' ? [5, 8] : kind === 'jefe' ? (n < 40 ? [8, 12] : [10, 15]) : [Math.ceil(par * 0.85), par];
}
export const starsFor = (goals, turns) => (turns <= goals[0] ? 3 : turns <= goals[1] ? 2 : 1);
