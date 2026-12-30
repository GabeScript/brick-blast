import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { Game, isSolid } from '../juego/js/engine.js';
import { bossAttack, buildLevel, endlessRow, waveKind, levelKind, starsFor } from '../juego/js/levels.js';
import { clean, exportCode, importCode } from '../juego/js/save.js';
import { cleanDaily, roll, missions, track, claim, claimGift, dayOf } from '../juego/js/daily.js';
import { AimTracker } from '../juego/js/aim.js';
import { take, upgrade, SHELVES } from '../juego/js/shop.js';
import { PICTURES, PALETTE, collected, claimAlbum, pictureLevel } from '../juego/js/pictures.js';
import { achievements, readyAch, claimAch } from '../juego/js/achievements.js';
import { play, run } from './bot.mjs';

const solo = (cells, extra = {}) => new Game({ mode: 'level', level: 1, turn: 1, balls: 1, launchX: 350, cells, queue: [], ref: 5, revived: false, dbl: false, ...extra });
const b = (c, r, hp, t = 'b') => ({ c, r, t, hp, max: hp });

// Código real de una versión anterior.
const OLD_CODE = 'BB1.nu1cwp.eyJjb2lucyI6NjQwLCJiZXN0Ijo0MCwiYnJva2VuIjowLCJzdGFycyI6WzMsMywzLDMsMywzLDMsMywzLDMsMywzLDMsMywzLDMsMywzLDMsMywzLDMsMywzLDMsMywzLDMsMywzXSwic2tpbnMiOlsiY3JlbWEiXSwic2tpbiI6ImNyZW1hIiwidHJhaWxzIjpbIm5hZGEiXSwidHJhaWwiOiJuYWRhIiwidGhlbWVzIjpbIm5vY2hlIiwiZmllc3RhIiwic2VsdmEiXSwidGhlbWUiOiJzZWx2YSIsInVwIjowLCJhbGJ1bSI6MCwiY29tYm8iOjAsImFjaCI6eyJsZXZlbHMiOjAsInN0YXJzIjowLCJicm9rZW4iOjAsImJlc3QiOjAsImJvc3MiOjAsImNvbWJvIjowLCJzdHJlYWsiOjAsInNob3AiOjB9LCJzb3VuZCI6dHJ1ZSwibXVzaWMiOmZhbHNlLCJzZWVuSGVscCI6dHJ1ZSwiZmFzdCI6ZmFsc2UsInNlZW4iOltdLCJkYWlseSI6eyJkYXkiOiIiLCJnaWZ0RGF5IjoiIiwic3RyZWFrIjowLCJwcm9nIjp7ImJyb2tlbiI6MCwid2lucyI6MCwiaXRlbXMiOjAsImNvbWJvIjowLCJ3YXZlIjowfSwiY2xhaW1lZCI6W119fQ==';

test('un tiro recto rompe el ladrillo y gana', () => { const g = solo([b(3, 3, 1)]); play(g, Math.PI / 2); assert.equal(g.phase, 'won'); });
test('un ladrillo en la última fila es derrota y se puede continuar una vez', () => {
  const g = solo([b(0, 8, 50)]); play(g, 1.2); assert.equal(g.phase, 'over');
  assert.ok(g.revive()); assert.equal(g.revive(), false);
});
test('la bomba rompe a los vecinos', () => { const g = solo([b(3, 3, 1, 'x'), b(2, 3, 1), b(4, 2, 1), b(6, 1, 9)]); play(g, Math.PI / 2); assert.deepEqual(g.cells.map((c) => c.c), [6]); });
test('el láser golpea toda la fila', () => { const g = solo([{ c: 3, r: 4, t: 'h' }, b(0, 4, 9), b(6, 4, 9)]); play(g, Math.PI / 2); assert.ok(g.cells.filter(isSolid).every((c) => c.hp <= 8)); });
test('los objetos dan bola y moneda', () => {
  const g = solo([{ c: 3, r: 4, t: '+' }, { c: 3, r: 5, t: '$' }, b(0, 1, 9)]); g.shoot(Math.PI / 2);
  while (g.phase === 'fly') g.step();
  assert.equal(g.balls, 2); assert.equal(g.events.find((e) => e.type === 'turn').coins, 1);
});
test('las bolas nunca entran en un ladrillo ni salen del tablero', () => {
  for (let i = 0; i < 25; i++) {
    const g = Game.level(1 + i * 2); g.shoot(0.2 + Math.random() * 2.7);
    while (g.phase === 'fly') { g.step(); for (const o of g.flying) { assert.ok(o.x > 0 && o.x < 700 && o.y > 0 && o.y < 1000); const c = g.grid[Math.floor(o.y / 100) * 7 + Math.floor(o.x / 100)]; assert.ok(o.back || !c || !isSolid(c)); } }
  }
});
test('partidas al azar siempre terminan', () => { for (let i = 0; i < 5; i++) { run(() => Game.level(10 + i), 0); run(Game.endless, 0); } });
test('guardar y reanudar da el mismo resultado', () => {
  const g = Game.level(12), h = new Game(g.snapshot()); play(g, 1.1); play(h, 1.1); assert.deepEqual(g.snapshot(), h.snapshot());
});
test('el progreso del nivel va de 0 a 1', () => {
  const g = Game.level(9); assert.equal(g.progress(), 0); play(g, 1.2); const p = g.progress(); assert.ok(p > 0 && p < 1);
  g.cells = []; g.queue = []; assert.equal(g.progress(), 1);
});
test('misiones: distintas, se cobran una vez y cambian cada día', () => {
  const d = cleanDaily(); const seen = new Set();
  for (let i = 0; i < 60; i++) {
    roll(d, dayOf(new Date(2027, 0, 1 + i))); const ms = missions(d);
    assert.equal(new Set(ms.map((m) => m.kind)).size, 3); assert.ok(ms.every((m) => m.now === 0 && !m.claimed)); seen.add(ms.map((m) => m.text).join());
    assert.equal(claim(d, 0), 0); assert.ok(track(d, ms[0].kind, ms[0].goal).length === 1); assert.equal(track(d, ms[0].kind, ms[0].goal).length, 0);
    assert.equal(claim(d, 0), ms[0].prize); assert.equal(claim(d, 0), 0);
  }
  assert.ok(seen.size > 30);
});
test('regalo diario: racha, tope, y atrasar el reloj no da otro', () => {
  const d = cleanDaily(); roll(d, '2026-12-31'); assert.equal(claimGift(d), 15); assert.equal(claimGift(d), 0);
  roll(d, '2027-01-01'); assert.equal(claimGift(d), 20); roll(d, '2026-12-30'); assert.equal(claimGift(d), 0);
  roll(d, '2027-01-05'); assert.equal(claimGift(d), 15); d.streak = 50; roll(d, '2027-01-06'); assert.equal(claimGift(d), 40);
});
test('un guardado de la versión anterior conserva todo', () => {
  const d = clean({ coins: 90, best: 31, broken: 400, stars: [3, 1], skins: ['crema', 'menta'], skin: 'menta', runs: { endless: Game.endless().snapshot(), level: null } });
  assert.equal(d.coins, 90); assert.deepEqual(d.stars, [3, 1]); assert.ok(d.runs.endless); assert.equal(d.daily.day, '');
});
test('al soltar se ignora el temblor del dedo, pero no un giro rápido', () => {
  const t = new AimTracker(); t.add(1, 0); t.add(1.2, 100); t.add(1.23, 190); assert.equal(t.release(200), 1.2);
  t.reset(); t.add(1, 0); t.add(1.6, 190); assert.equal(t.release(200), 1.6);
  t.reset(); t.add(1.1, 0); assert.equal(t.release(10), 1.1);
  t.add(null, 50); assert.equal(t.release(60), null); t.reset(); assert.equal(t.release(1), null);
});
test('ningún nivel tiene filas cerradas', () => { for (let n = 1; n <= 200; n++) for (const r of buildLevel(n).rows) assert.ok(r.filter(isSolid).length < 7, `nivel ${n}`); });
test('olas especiales: caben, llevan ladrillo y cofre cada 10', () => {
  for (let w = 1; w <= 200; w++) for (let i = 0; i < 5; i++) {
    const r = endlessRow(w); assert.equal(new Set(r.map((c) => c.c)).size, r.length); assert.ok(r.every((c) => c.c >= 0 && c.c < 7));
    assert.ok(r.some(isSolid) && r.filter(isSolid).length < 7); assert.equal(r.some((c) => c.t === 'k'), w % 10 === 0);
  }
  assert.deepEqual([1, 5, 10, 15, 25].map(waveKind), [null, 'monedas', 'cofre', 'bombas', 'laser']);
});
test('el cofre da 5 monedas, por tiro o quitando la fila', () => {
  const g = solo([b(3, 3, 1, 'k'), b(0, 1, 9)]); g.shoot(Math.PI / 2); while (g.phase === 'fly') g.step();
  assert.equal(g.events.find((e) => e.type === 'turn').coins, 5);
  assert.equal(solo([b(3, 3, 9, 'k'), b(0, 1, 9)]).zap(), 5); assert.equal(solo([b(3, 3, 9)]).zap(), 0);
});
test('lanzar muchas bolas no tarda más de 2 segundos y salen todas', () => {
  const g = solo([b(0, 1, 9999)], { balls: 300 }); g.shoot(1.2); let n = 0; while (g.toFire) { g.step(); n++; } assert.ok(n <= 2.1 * 240, String(n)); assert.equal(g.flying.length, 300);
});
test('una partida con cofre se guarda y se recupera', () => { const s = solo([b(3, 3, 9, 'k')], { mode: 'endless' }).snapshot(); assert.ok(clean({ runs: { endless: s } }).runs.endless); });
test('tienda: cobra una vez, no fía y se conserva al guardar', () => {
  const s = clean({ coins: 160 });
  assert.equal(take(s, 1, 'cometa'), false); assert.equal(s.trail, 'nada');
  assert.ok(take(s, 1, 'linea')); assert.equal(s.coins, 10); assert.ok(take(s, 1, 'nada')); assert.ok(take(s, 1, 'linea')); assert.equal(s.coins, 10);
  assert.equal(take(s, 2, 'inventado'), false);
  const r = importCode(exportCode(s)); assert.equal(r.trail, 'linea'); assert.deepEqual(r.trails, ['nada', 'linea']); assert.equal(r.theme, 'noche');
  for (const [, , items] of SHELVES) assert.equal(items[0].price, 0);
});
test('mejora: cinco niveles, luego se detiene, y da bolas en Infinito', () => {
  const s = clean({ coins: 1600 }); let n = 0; while (upgrade(s)) n++;
  assert.equal(n, 5); assert.equal(s.coins, 100); assert.equal(importCode(exportCode(s)).up, 5); assert.equal(clean({ up: 99 }).up, 5);
  assert.equal(Game.endless(10).balls, 20); assert.equal(Game.endless().balls, 10);
});
test('jefe: no baja, invoca filas y al romperlo se gana', () => {
  const g = Game.level(10), made = g.made; assert.equal(g.boss.r, 1); play(g, 1.2); assert.equal(g.boss.r, 1); assert.equal(g.made, made + 1);
  for (let r = 1; r < 3; r++) for (let c = 2; c < 5; c++) assert.equal(g.grid[r * 7 + c], g.boss);
  assert.ok(g.zap() === 0 && g.boss); g.boss.hp = 1; g.cells = [g.boss]; g.index(); assert.equal(g.canZap(), false); play(g, Math.PI / 2); assert.equal(g.phase, 'won');
});
test('la bomba y el láser vertical dañan al jefe una vez', () => {
  const boss = { c: 2, r: 1, w: 3, h: 2, t: 'B', hp: 50, max: 50 };
  const g = solo([{ ...boss }, b(3, 3, 1, 'x')]); play(g, Math.PI / 2); assert.equal(g.boss.hp, 49);
  const h = solo([{ ...boss }, { c: 0, r: 5, t: 'v' }, { c: 3, r: 5, t: 'v' }]); h.touchItem({ x: 350, y: 550 }); assert.equal(h.boss.hp, 49); h.touchItem({ x: 50, y: 550 }); assert.equal(h.boss.hp, 49);
});
test('reto de tiros: no baja, se acaba y se puede ampliar una vez', () => {
  const g = Game.level(5); const rows = () => g.cells.map((c) => c.r).join(); g.cells = [b(6, 1, 9999)]; g.index(); const before = rows();
  while (g.phase === 'aim') play(g, 1.5); assert.equal(g.phase, 'over'); assert.equal(g.turn, g.limit + 1); assert.equal(rows(), before);
  assert.ok(g.revive()); assert.equal(g.phase, 'aim'); while (g.phase === 'aim') play(g, 1.5); assert.equal(g.revive(), false); assert.equal(starsFor(g.starGoals, 7), 1);
});
test('los niveles especiales se guardan y una partida antigua conserva sus reglas', () => {
  for (const n of [5, 10]) { const s = Game.level(n).snapshot(), r = clean({ runs: { level: JSON.parse(JSON.stringify(s)) } }).runs.level; assert.ok(r); const x = new Game(r), y = Game.level(n); play(x, 1); play(y, 1); assert.deepEqual(x.snapshot(), y.snapshot()); }
  const old = Game.level(9).snapshot(); old.level = 10; delete old.goals; const g = new Game(old); assert.deepEqual(g.starGoals, [8, 9]); assert.equal(g.limit, undefined); play(g, 1);
  assert.deepEqual([4, 5, 10, 15].map(levelKind), ['normal', 'tiros', 'jefe', 'tiros']);
  assert.deepEqual([3, 8, 13, 9].map(levelKind), ['normal', 'dibujo', 'dibujo', 'normal']);
});
test('ataques del jefe: anunciados cada 3 tiros y evitables', () => {
  assert.deepEqual([1, 2, 3, 6].map((t) => bossAttack(10, t)), [null, null, 'avalancha', 'avalancha']);
  assert.equal(new Set([3, 6, 9].map((t) => bossAttack(40, t))).size, 3);
  const at = (n, hit) => { const g = Game.level(n); g.turn = 3; g.boss.hp = 300; g.cells = [g.boss]; g.index(); g.shoot(0.2); g.toFire = 0; if (hit) for (let i = 0; i < g.attackNeed; i++) g.damage(g.boss, 1); g.endTurn(); return g; };
  const kinds = (g) => g.events.filter((e) => ['attack', 'stopped'].includes(e.type)).map((e) => e.type).join();
  let g = at(10); assert.equal(kinds(g), 'attack'); assert.equal(Math.max(...g.cells.filter((c) => c.t !== 'B').map((c) => c.r)), 4);
  g = at(10, true); assert.equal(kinds(g), 'stopped'); assert.equal(Math.max(...g.cells.filter((c) => c.t !== 'B').map((c) => c.r)), 3);
  g = at(30); assert.ok(g.boss.hp > 300 && g.boss.hp <= g.boss.max); assert.equal(at(30, true).boss.hp, 300 - g.attackNeed);
  g = at(20); const s = g.boss.shield; assert.ok(s > 0); g = new Game(clean({ runs: { level: g.snapshot() } }).runs.level); assert.equal(g.boss.shield, s); g.damage(g.boss, 1); assert.equal(g.boss.shield, s - 1); assert.equal(g.boss.hp, 300);
});
test('fondos: completos, los gratis ya son tuyos y no se pierden los comprados', () => {
  const themes = SHELVES[2][2]; assert.equal(new Set(themes.map((t) => t.id)).size, themes.length);
  for (const t of themes) for (const k of ['name', 'bg', 'bg2', 'line', 'board']) assert.ok(t[k], `${t.id} ${k}`);
  const s = clean({ themes: ['noche', 'vino'], theme: 'vino' }); assert.equal(s.theme, 'vino'); assert.deepEqual(s.themes, ['noche', 'vino', 'fiesta']); assert.ok(take(s, 2, 'fiesta')); assert.equal(s.coins, 0);
});
test('cerrar el juego en la derrota conserva la opción de seguir', () => {
  const g = solo([b(0, 8, 50), b(5, 2, 50)]); play(g, 1.2); assert.equal(g.phase, 'over');
  const h = new Game(clean({ runs: { level: JSON.parse(JSON.stringify(g.snapshot())) } }).runs.level); assert.equal(h.phase, 'over'); assert.ok(h.revive()); assert.equal(h.phase, 'aim');
  assert.equal(new Game(JSON.parse(JSON.stringify(h.snapshot()))).phase, 'aim');
});
test('los primeros niveles presentan una cosa cada uno', () => {
  const kinds = (n) => new Set(buildLevel(n).rows.flat().map((c) => c.t));
  assert.deepEqual([...kinds(1)], ['b']); assert.ok(kinds(2).has('+') && !kinds(2).has('h') && !kinds(2).has('x'));
  assert.ok(kinds(3).has('h') && !kinds(3).has('x')); assert.ok(kinds(4).has('x') && !kinds(4).has('h'));
  for (const n of [1, 2, 3, 4]) for (const r of buildLevel(n).rows) for (const c of r) assert.ok('bx+$hv'.includes(c.t) && c.c < 7 && (c.t.match(/[bx]/) ? c.hp > 0 : true));
  let won = 0; for (let i = 0; i < 60; i++) if (run(() => Game.level(1), 0).phase === 'won') won++; assert.ok(won >= 54, `nivel 1 al azar: ${won}/60`);
});
test('dibujos: 7 columnas, colores válidos y caben en el tablero', () => {
  assert.equal(new Set(PICTURES.map((p) => p[0])).size, PICTURES.length);
  for (const [name, ...map] of PICTURES) { assert.ok(map.length <= 7, name); for (const l of map) { assert.equal(l.length, 7, `${name}: ${l}`); assert.ok([...l].every((p) => p === '.' || PALETTE[p]), `${name}: ${l}`); } }
  for (let n = 8; n < 300; n += 5) if (n % 10 === 3 || n % 10 === 8) { const g = Game.level(n); assert.equal(g.slow, 2); assert.equal(new Set(g.cells.map((c) => c.r * 7 + c.c)).size, g.cells.length); }
});
test('dibujos: bajan solo cada 2 tiros y se guardan', () => {
  let g = Game.level(8); g.cells = [{ ...b(0, 3, 9999), p: 'y' }]; g.index(); play(g, 1.5); assert.equal(g.cells[0].r, 3); assert.equal(g.turn, 2);
  g = new Game(clean({ runs: { level: JSON.parse(JSON.stringify(g.snapshot())) } }).runs.level); assert.equal(g.cells[0].p, 'y'); play(g, 1.5); assert.equal(g.cells[0].r, 4); play(g, 1.5); assert.equal(g.cells[0].r, 4);
});
test('álbum: cuenta los niveles de dibujo y cada premio se cobra una vez', () => {
  let s = clean({ stars: Array(27).fill(1) }); assert.equal(collected(s), 4); assert.equal(claimAlbum(s), 0);
  s = clean({ stars: Array(28).fill(2) }); assert.equal(collected(s), 5); assert.equal(claimAlbum(s), 50); assert.equal(claimAlbum(s), 0); assert.equal(importCode(exportCode(s)).album, 1);
  s = clean({ stars: Array(200).fill(3) }); assert.equal(collected(s), 15); assert.equal(claimAlbum(s) + claimAlbum(s) + claimAlbum(s) + claimAlbum(s), 400);
  PICTURES.forEach((_, i) => assert.equal(levelKind(pictureLevel(i)), 'dibujo'));
});
test('logros: por etapas, se cobran una vez y cuentan lo ya hecho', () => {
  const s = clean({ stars: Array(21).fill(3), broken: 1200, best: 19 });
  assert.deepEqual(readyAch(s).map((a) => a.id).sort(), ['boss', 'broken', 'levels', 'stars']);
  assert.equal(claimAch(s, 'broken'), 20); assert.equal(claimAch(s, 'broken'), 50); assert.equal(claimAch(s, 'broken'), 0); assert.equal(claimAch(s, 'best'), 0); assert.equal(claimAch(s, 'nada'), 0);
  assert.equal(importCode(exportCode(s)).ach.broken, 2);
  s.broken = 1e6; claimAch(s, 'broken'); claimAch(s, 'broken'); assert.equal(claimAch(s, 'broken'), 0); assert.ok(achievements(s).find((a) => a.id === 'broken').full);
  assert.equal(readyAch(clean({})).length, 0); assert.equal(clean({ ach: { broken: 99, levels: 'x' } }).ach.broken, 4);
});
test('martillo: rompe uno, explota bombas, abre cofres y no toca al jefe', () => {
  let g = solo([b(1, 2, 50), b(4, 4, 50)]); assert.equal(g.smash(0, 0), -1); assert.equal(g.smash(-1, 99), -1); assert.equal(g.smash(1, 2), 0); assert.equal(g.cells.length, 1); assert.equal(g.phase, 'aim');
  assert.equal(g.smash(4, 4), 0); assert.equal(g.phase, 'won');
  g = solo([b(3, 3, 9, 'x'), b(2, 3, 5), b(6, 6, 9, 'k')]); g.smash(3, 3); assert.deepEqual(g.cells.map((c) => c.t), ['k']); assert.equal(g.smash(6, 6), 5);
  g = Game.level(10); const hp = g.boss.hp; assert.equal(g.smash(3, 1), -1); assert.equal(g.boss.hp, hp);
});
test('código corto: conserva todo, cabe en poco y se lee dentro de un mensaje', () => {
  const own = Object.fromEntries(SHELVES.map(([o, , i]) => [o, i.map((x) => x.id)]));
  const d = clean({ ...own, skin: 'lima', trail: 'cometa', theme: 'selva', coins: 9999, best: 120, broken: 50000, combo: 31, up: 5, album: 2, stars: Array.from({ length: 200 }, (_, i) => 1 + i % 3), sound: false, music: true, fast: true, seenHelp: true, seen: ['x', 'laser', 'B'], ach: { broken: 3, shop: 1 }, daily: { day: '2027-01-05', giftDay: '2027-01-04', streak: 12, prog: { broken: 80, wins: 2, items: 9, combo: 14, wave: 33 }, claimed: [0, 2] } });
  const c = exportCode(d); assert.deepEqual(importCode(c), d); assert.ok(c.length < 420, String(c.length));
  assert.deepEqual(importCode(`Mi progreso de Brick Blast: ${c.slice(0, 60)}\n ${c.slice(60)} ¡saludos!`), d);
  for (const n of [0, 1, 2, 3, 4]) { const e = clean({ stars: Array(n).fill(2), seenHelp: true }); assert.deepEqual(importCode(exportCode(e)), e); }
  assert.equal(importCode(c.slice(0, -5)), null); assert.equal(importCode(c.replace('_b', '_c')), null);
});
test('los códigos antiguos siguen sirviendo', () => {
  const r = importCode(OLD_CODE); assert.equal(r.coins, 640); assert.equal(r.stars.length, 30); assert.deepEqual(r.themes, ['noche', 'fiesta', 'selva']); assert.equal(r.theme, 'selva');
});
test('infinito recuerda el récord que había al empezar', () => {
  const g = Game.endless(0); g.target = 12;
  assert.equal(new Game(g.snapshot()).target, 12);
  assert.equal(clean({ best: 14, runs: { endless: g.snapshot() } }).runs.endless.target, 12);
});
test('los retos siempre tienen láseres y huecos', () => { for (let n = 5; n <= 500; n += 10) { const g = Game.level(n); assert.ok(g.cells.filter((c) => 'hv'.includes(c.t)).length >= 3); assert.ok(g.cells.filter(isSolid).length <= 23); assert.equal(new Set(g.cells.map((c) => c.r * 7 + c.c)).size, g.cells.length); } });
test('200 niveles válidos y siempre iguales', () => { for (let n = 1; n <= 200; n++) { const l = buildLevel(n); assert.deepEqual(l, buildLevel(n)); assert.ok(l.rows.some((r) => r.some(isSolid))); } });
test('código de respaldo: ida y vuelta, y rechaza códigos rotos', () => {
  const d = clean({ coins: 77, best: 12, stars: [3, 2], skins: ['menta'], skin: 'menta' }), c = exportCode(d);
  const r = importCode(c.slice(0, 20) + '\n' + c.slice(20)); assert.equal(r.coins, 77); assert.deepEqual(r.stars, [3, 2]); assert.equal(r.skin, 'menta');
  assert.equal(importCode(c.slice(0, -3)), null); assert.equal(importCode('hola'), null);
});
test('un guardado dañado no rompe el juego', () => { const d = clean({ coins: 'x', stars: 5, runs: { level: { mode: 'level' } } }); assert.equal(d.coins, 0); assert.equal(d.runs.level, null); });
test('el modo sin conexión incluye todos los archivos', () => {
  const sw = readFileSync('juego/sw.js', 'utf8');
  for (const [, f] of sw.match(/FILES = \[(.*)\]/)[1].matchAll(/'([^']+)'/g)) assert.ok(existsSync(`juego/${f}`), f);
  for (const f of readdirSync('juego/js')) assert.ok(sw.includes(`'js/${f}'`), `falta ${f} en sw.js`);
});
