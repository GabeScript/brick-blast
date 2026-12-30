// Guardado: todo el progreso vive en el teléfono (localStorage).
import { cleanDaily } from './daily.js';
import { cleanAch } from './achievements.js';
import { ALBUM_PRIZES } from './pictures.js';
import { SHELVES, UPGRADE_PRICES } from './shop.js';

const KEY = 'brickblast.save.v1', BACKUP = 'brickblast.save.bak';
const int = (v, d = 0) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : d);

function validRun(r) {
  return !!r && ['endless', 'level'].includes(r.mode) && Number.isInteger(r.turn) && r.balls > 0 && Number.isFinite(r.launchX) &&
    Array.isArray(r.queue) && Array.isArray(r.cells) &&
    r.cells.every((c) => c && 'bxkB+$hv'.includes(c.t) && (c.t !== 'B' || (c.w === 3 && c.h === 2 && c.r === 1 && c.c === 2)) && c.r >= 0 && c.r < 12 && c.c >= 0 && c.c < 7);
}

export function clean(d) {
  d = d && typeof d === 'object' ? d : {};
  // Lo comprado de cada estante; lo que cuesta 0 ya es tuyo.
  const shop = {};
  for (const [own, use, items] of SHELVES) {
    shop[own] = items.filter((i) => !i.price || (Array.isArray(d[own]) && d[own].includes(i.id))).map((i) => i.id);
    shop[use] = shop[own].includes(d[use]) ? d[use] : items[0].id;
  }
  return {
    coins: int(d.coins), best: int(d.best), broken: int(d.broken),
    stars: Array.isArray(d.stars) ? d.stars.slice(0, 9999).map((s) => Math.max(1, Math.min(3, int(s, 1)))) : [],
    ...shop, up: Math.min(UPGRADE_PRICES.length, int(d.up)),
    sound: d.sound !== false, music: !!d.music, seenHelp: !!d.seenHelp,
    fast: !!d.fast,
    seen: ['x', 'laser', 'k', 'B', 'tiros', 'ataque', 'baja', 'dibujo'].filter((k) => Array.isArray(d.seen) && d.seen.includes(k)),
    album: Math.min(ALBUM_PRIZES.length, int(d.album)),
    combo: int(d.combo), ach: cleanAch(d.ach),
    daily: cleanDaily(d.daily),
    runs: { endless: validRun(d.runs?.endless) ? d.runs.endless : null, level: validRun(d.runs?.level) ? d.runs.level : null },
  };
}

export function load() {
  for (const k of [KEY, BACKUP]) {
    try { const raw = localStorage.getItem(k); if (raw) return clean(JSON.parse(raw)); } catch { /* prueba la copia */ }
  }
  // Quien empieza recibe monedas para probar una ayuda.
  return clean({ coins: 50 });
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
  const body = btoa(JSON.stringify({ coins: d.coins, best: d.best, broken: d.broken, stars: d.stars, skins: d.skins, skin: d.skin, trails: d.trails, trail: d.trail, themes: d.themes, theme: d.theme, up: d.up, album: d.album, combo: d.combo, ach: d.ach, sound: d.sound, music: d.music, seenHelp: true, fast: d.fast, seen: d.seen, daily: d.daily }));
  return `BB1.${hash(body)}.${body}`;
}

export function importCode(text) {
  const [v, h, body] = String(text).replace(/\s+/g, '').split('.');
  if (v !== 'BB1' || !body || hash(body) !== h) return null;
  try { return clean(JSON.parse(atob(body))); } catch { return null; }
}
