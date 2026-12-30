// Regalo diario y tres misiones que cambian cada día. Sin DOM, para poder probarlo.
import { rngFrom } from './levels.js';

// max: cuenta la mejor marca del día en vez de sumar.
const KINDS = {
  broken: { goals: [80, 120, 160], text: (n) => `Rompe ${n} ladrillos` },
  wins: { goals: [1, 2, 3], text: (n) => (n === 1 ? 'Supera 1 nivel' : `Supera ${n} niveles`) },
  items: { goals: [10, 15, 20], text: (n) => `Recoge ${n} bolas extra o monedas` },
  combo: { goals: [6, 8, 10], text: (n) => `Rompe ${n} ladrillos en un solo tiro`, max: true },
  wave: { goals: [12, 16, 20], text: (n) => `Llega a la ola ${n} en Infinito`, max: true },
};
const PRIZES = [15, 20, 25];
const isDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const int = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

export function dayOf(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}
const dayNumber = (day) => Math.round(Date.parse(`${day}T00:00:00Z`) / 864e5);

export function cleanDaily(d) {
  d = d && typeof d === 'object' ? d : {};
  return {
    day: isDay(d.day) ? d.day : '', giftDay: isDay(d.giftDay) ? d.giftDay : '', streak: int(d.streak),
    prog: Object.fromEntries(Object.keys(KINDS).map((k) => [k, int(d.prog?.[k])])),
    claimed: [0, 1, 2].filter((i) => Array.isArray(d.claimed) && d.claimed.includes(i)),
  };
}

// Solo avanza hacia adelante: atrasar el reloj no reinicia los premios.
export function roll(d, today = dayOf()) {
  if (today > d.day) { d.day = today; d.claimed = []; for (const k in d.prog) d.prog[k] = 0; }
}

export function missions(d) {
  const rnd = rngFrom(dayNumber(d.day) * 2654435761), kinds = Object.keys(KINDS);
  return [0, 1, 2].map((i) => {
    const kind = kinds.splice(Math.floor(rnd() * kinds.length), 1)[0], size = Math.floor(rnd() * 3);
    const goal = KINDS[kind].goals[size], now = Math.min(goal, d.prog[kind]);
    return { kind, goal, now, text: KINDS[kind].text(goal), prize: PRIZES[size], done: now >= goal, claimed: d.claimed.includes(i) };
  });
}

// Suma progreso y devuelve las misiones que se acaban de completar.
export function track(d, kind, n = 1) {
  const before = missions(d);
  d.prog[kind] = KINDS[kind].max ? Math.max(d.prog[kind], n) : d.prog[kind] + n;
  return missions(d).filter((m, i) => m.done && !before[i].done);
}

export function claim(d, i) {
  const m = missions(d)[i];
  if (!m?.done || m.claimed) return 0;
  d.claimed.push(i);
  return m.prize;
}

const nextStreak = (d) => (d.giftDay && dayNumber(d.day) - dayNumber(d.giftDay) === 1 ? d.streak + 1 : 1);
export function gift(d) {
  const ready = d.day > d.giftDay, streak = ready ? nextStreak(d) : d.streak;
  return { ready, streak, prize: Math.min(40, 10 + streak * 5) };
}
export function claimGift(d) {
  const g = gift(d);
  if (!g.ready) return 0;
  d.streak = g.streak; d.giftDay = d.day;
  return g.prize;
}
export const pending = (d) => (gift(d).ready ? 1 : 0) + missions(d).filter((m) => m.done && !m.claimed).length;
