// Guardado: todo el progreso vive en el teléfono (localStorage).
import { cleanDaily } from './daily.js';

const KEY = 'brickblast.save.v1', BACKUP = 'brickblast.save.bak';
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
const int = (v, d = 0) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : d);

function validRun(r) {
  return !!r && ['endless', 'level'].includes(r.mode) && Number.isInteger(r.turn) && r.balls > 0 && Number.isFinite(r.launchX) &&
    Array.isArray(r.queue) && Array.isArray(r.cells) &&
    r.cells.every((c) => c && 'bxk+$hv'.includes(c.t) && c.r >= 0 && c.r < 10 && c.c >= 0 && c.c < 7);
}

export function clean(d) {
  d = d && typeof d === 'object' ? d : {};
  const skins = SKINS.map((s) => s.id).filter((id) => id === 'crema' || (Array.isArray(d.skins) && d.skins.includes(id)));
  return {
    coins: int(d.coins), best: int(d.best), broken: int(d.broken),
    stars: Array.isArray(d.stars) ? d.stars.slice(0, 9999).map((s) => Math.max(1, Math.min(3, int(s, 1)))) : [],
    skins, skin: skins.includes(d.skin) ? d.skin : 'crema',
    sound: d.sound !== false, seenHelp: !!d.seenHelp,
    fast: !!d.fast,
    seen: ['x', 'laser', 'k'].filter((k) => Array.isArray(d.seen) && d.seen.includes(k)),
    daily: cleanDaily(d.daily),
    runs: { endless: validRun(d.runs?.endless) ? d.runs.endless : null, level: validRun(d.runs?.level) ? d.runs.level : null },
  };
}

export function load() {
  for (const k of [KEY, BACKUP]) {
    try { const raw = localStorage.getItem(k); if (raw) return clean(JSON.parse(raw)); } catch { /* prueba la copia */ }
  }
  return clean({});
}

export function store(data) {
  try {
    const raw = JSON.stringify(data);
    localStorage.setItem(KEY, raw);
    localStorage.setItem(BACKUP, raw);
    return true;
  } catch { return false; }
}

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };

// El código lleva monedas, estrellas, récord y colores; no la partida a medias.
export function exportCode(d) {
  const body = btoa(JSON.stringify({ coins: d.coins, best: d.best, broken: d.broken, stars: d.stars, skins: d.skins, skin: d.skin, sound: d.sound, seenHelp: true, fast: d.fast, seen: d.seen, daily: d.daily }));
  return `BB1.${hash(body)}.${body}`;
}

export function importCode(text) {
  const [v, h, body] = String(text).replace(/\s+/g, '').split('.');
  if (v !== 'BB1' || !body || hash(body) !== h) return null;
  try { return clean(JSON.parse(atob(body))); } catch { return null; }
}
