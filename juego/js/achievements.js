// Logros por etapas. Casi todo se calcula del progreso ya guardado. Sin DOM, para poder probarlo.
import { SHELVES } from './shop.js';

const PRIZES = [20, 50, 100, 200];
const FAMILIES = [
  ['levels', 'Explorador', [5, 20, 50, 100], (n) => `Supera ${n} niveles`, (s) => s.stars.length],
  ['stars', 'Coleccionista', [15, 60, 150, 300], (n) => `Consigue ${n} estrellas`, (s) => s.stars.reduce((a, b) => a + b, 0)],
  ['broken', 'Demoledor', [100, 1000, 5000, 20000], (n) => `Rompe ${n} ladrillos`, (s) => s.broken],
  ['best', 'Resistente', [20, 40, 70, 100], (n) => `Llega a la ola ${n} en Infinito`, (s) => s.best],
  ['boss', 'Cazajefes', [1, 3, 6, 10], (n) => (n === 1 ? 'Vence a 1 jefe' : `Vence a ${n} jefes`), (s) => Math.floor(s.stars.length / 10)],
  ['combo', 'En racha', [10, 15, 25, 40], (n) => `Rompe ${n} ladrillos en un tiro`, (s) => s.combo],
  ['streak', 'Constante', [3, 7, 14, 30], (n) => `Recoge el regalo ${n} días seguidos`, (s) => s.daily.streak],
  ['shop', 'Con estilo', [3, 8, 15, 25], (n) => `Compra ${n} cosas en la tienda`, (s) => s.up + SHELVES.reduce((t, [own, , items]) => t + items.filter((i) => i.price && s[own].includes(i.id)).length, 0)],
];

export function cleanAch(a) {
  return Object.fromEntries(FAMILIES.map(([id]) => [id, Number.isInteger(a?.[id]) ? Math.max(0, Math.min(PRIZES.length, a[id])) : 0]));
}

export function achievements(save) {
  return FAMILIES.map(([id, name, goals, text, value]) => {
    const tier = save.ach[id], full = tier >= goals.length, goal = goals[Math.min(tier, goals.length - 1)], now = value(save);
    return { id, name, tier, tiers: goals.length, full, goal, now, text: text(goal), prize: PRIZES[tier] || 0, ready: !full && now >= goal };
  });
}
export const readyAch = (save) => achievements(save).filter((a) => a.ready);

export function claimAch(save, id) {
  const a = achievements(save).find((x) => x.id === id);
  if (!a?.ready) return 0;
  save.ach[id]++;
  return a.prize;
}
