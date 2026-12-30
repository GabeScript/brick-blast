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
    backupAt: int(d.backupAt), combo: int(d.combo), ach: cleanAch(d.ach),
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

// ---------- Código de respaldo ----------
// Lleva todo el progreso menos la partida a medias. Formato: BB2.control.campos;
// Campos separados por "_", cada uno con una letra delante. No cambies letras ya usadas.
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789~-';
const DAILY_KEYS = ['broken', 'wins', 'items', 'combo', 'wave'];
const ACH_KEYS = ['levels', 'stars', 'broken', 'best', 'boss', 'combo', 'streak', 'shop'];
const num = (s) => parseInt(s || '0', 36);
const day = (s) => (s ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : '');

// Tres estrellas (de 0 a 3 cada una) caben en un carácter.
function packStars(stars) {
  let out = '';
  for (let i = 0; i < stars.length; i += 3) out += ABC[stars[i] * 16 + (stars[i + 1] || 0) * 4 + (stars[i + 2] || 0)];
  return out;
}
function unpackStars(text) {
  const all = [...text].flatMap((ch) => { const v = ABC.indexOf(ch); return [v >> 4, (v >> 2) & 3, v & 3]; });
  while (all.length && !all.at(-1)) all.pop();
  return all;
}

export function exportCode(d) {
  const f = [];
  const put = (key, value) => { if (value) f.push(key + value); };
  [['c', d.coins], ['b', d.best], ['r', d.broken], ['m', d.combo], ['u', d.up], ['a', d.album]].forEach(([k, v]) => put(k, v && v.toString(36)));
  put('s', packStars(d.stars));
  SHELVES.forEach(([own, use, items], i) => {
    put('xyz'[i], d[own].filter((id) => items.find((it) => it.id === id).price).join('.'));
    if (d[use] !== items[0].id) put('XYZ'[i], d[use]);
  });
  put('f', `${+d.sound}${+d.music}${+d.fast}`);
  put('v', d.seen.join('.'));
  if (Object.values(d.ach).some(Boolean)) put('l', ACH_KEYS.map((k) => d.ach[k]).join(''));
  const q = d.daily;
  if (q.day) put('d', [q.day.replaceAll('-', ''), q.giftDay.replaceAll('-', ''), q.streak.toString(36), ...DAILY_KEYS.map((k) => q.prog[k].toString(36)), q.claimed.join('')].join('.'));
  const body = f.join('_');
  return `BB2.${hash(body)}.${body};`;
}

function readFields(body) {
  const d = { seenHelp: true };
  const list = (v) => v.split('.');
  for (const part of body.split('_')) {
    const k = part[0], v = part.slice(1), shelf = 'xyz'.indexOf(k), used = 'XYZ'.indexOf(k);
    const plain = { c: 'coins', b: 'best', r: 'broken', m: 'combo', u: 'up', a: 'album' }[k];
    if (plain) d[plain] = num(v);
    else if (k === 's') d.stars = unpackStars(v);
    else if (shelf >= 0) d[SHELVES[shelf][0]] = list(v);
    else if (used >= 0) d[SHELVES[used][1]] = v;
    else if (k === 'f') { d.sound = v[0] === '1'; d.music = v[1] === '1'; d.fast = v[2] === '1'; }
    else if (k === 'v') d.seen = list(v);
    else if (k === 'l') d.ach = Object.fromEntries(ACH_KEYS.map((a, i) => [a, +v[i] || 0]));
    else if (k === 'd') {
      const [now, gift, streak, a, b, c, e, g, claimed = ''] = list(v);
      d.daily = { day: day(now), giftDay: day(gift), streak: num(streak), prog: Object.fromEntries([a, b, c, e, g].map((x, i) => [DAILY_KEYS[i], num(x)])), claimed: [...claimed].map(Number) };
    }
  }
  return d;
}

// Acepta el código suelto, partido en líneas o dentro de un mensaje.
export function importCode(text) {
  const t = String(text).replace(/\s+/g, '');
  try {
    const m = t.match(/BB2\.([0-9a-z]+)\.([^;]*);/);
    if (m) return hash(m[2]) === m[1] ? clean(readFields(m[2])) : null;
    const old = t.match(/BB1\.([0-9a-z]+)\.([A-Za-z0-9+/=]+)/);
    return old && hash(old[2]) === old[1] ? clean(JSON.parse(atob(old[2]))) : null;
  } catch { return null; }
}
