// Bot para medir la dificultad: node tests/bot.mjs 1 10 50 infinito
import { Game, isSolid } from '../juego/js/engine.js';
import { starsFor, levelPar } from '../juego/js/levels.js';

export function play(g, angle) {
  g.shoot(angle);
  let n = 0;
  while (g.phase === 'fly') { g.step(); if (++n > 240 * 600) throw new Error('Tiro infinito'); }
  g.events = [];
}
const cost = (g) => g.phase === 'won' ? -1e9 : (g.phase === 'over' ? 1e9 : 0) + g.cells.filter(isSolid).reduce((s, c) => s + c.hp * (1 + c.r * c.r / 10), 0) - g.balls * 3;
export function best(g, tries) {
  let b = null, bc = Infinity;
  for (let i = 0; i < tries; i++) {
    const a = 0.2 + (Math.PI - 0.4) * (i + Math.random()) / tries;
    const s = new Game(g.snapshot()); play(s, a);
    const c = cost(s); if (c < bc) { bc = c; b = a; }
  }
  return b;
}
export function run(make, tries, cap = 400) {
  const g = make();
  while (g.phase === 'aim' && g.turn < cap) play(g, tries ? best(g, tries) : 0.2 + Math.random() * (Math.PI - 0.4));
  return g;
}
if (process.argv[1]?.endsWith('bot.mjs')) {
  const args = process.argv.slice(2);
  for (const n of args.filter(Number).map(Number)) {
    const line = [0, 5].map((t) => {
      const k = t ? 4 : 15, gs = Array.from({ length: k }, () => run(() => Game.level(n), t)), w = gs.filter((g) => g.phase === 'won');
      return `${t ? 'bueno' : 'azar'}: gana ${w.length}/${k} turnos ${w.map((g) => g.turn).sort((a, b) => a - b).join(',')}`;
    });
    console.log(`nivel ${n} par ${levelPar(n)} | ${line.join(' | ')}`);
  }
  if (args.includes("infinito")) for (const [t, k] of [[0, 15], [5, 3]]) console.log(`infinito ${t ? 'bueno' : 'azar'}:`, Array.from({ length: k }, () => run(Game.endless, t, 150).turn).sort((a, b) => a - b).join(','));
}
