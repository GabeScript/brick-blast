import { Game, CHEST_COINS, COLS, W, LAUNCH_Y, MIN_ANGLE } from './engine.js';
import { starsFor, levelKind, waveKind, pictureFor } from './levels.js';
import { load, store, exportCode, importCode } from './save.js';
import { SKINS, THEMES, SHELVES, UPGRADE_PRICES, UPGRADE_BALLS, take, upgrade } from './shop.js';
import { roll, missions, track, claim, gift, claimGift, pending } from './daily.js';
import { AimTracker } from './aim.js';
import { PICTURES, PALETTE, pictureLevel, collected, albumPrize, claimAlbum } from './pictures.js';
import { achievements, readyAch, claimAch } from './achievements.js';
import { Renderer } from './render.js';
import { sfx, unlock, setSound, setMusic, setTense, sleep, wake } from './audio.js';

const $ = (id) => document.getElementById(id);
const PRICE = { dbl: 25, hammer: 20, zap: 40, revive: 50 };
let save = load();
let game = null, screen = 'menu', aim = null, paused = false, combo = 0, updateReady = false, saveWarned = false;
const view = new Renderer($('cv'));
setSound(save.sound); setMusic(save.music);

function persist() {
  if (!store(save) && !saveWarned) { saveWarned = true; toast('No se puede guardar. ¿Estás en modo privado?'); }
}

// ---------- Pantallas ----------
let toastT;
function toast(text, top) { $('toast').classList.toggle('top', !!top); $('toast').style.top = top ? `${top}px` : ''; $('toast').textContent = text; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2400); }

function show(name) {
  if (name === 'menu' && updateReady) return location.reload();
  screen = name;
  if (name !== 'game') news = [];
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== name;
  $('modal').hidden = true;
  refresh();
  if (name === 'game') resize();
}

const newLevels = () => save.stars.length - save.backupAt;
const nextLevel = () => save.stars.length + 1;

function refresh() {
  roll(save.daily);
  for (const e of document.querySelectorAll('[data-coins]')) e.textContent = save.coins;
  if (screen === 'menu') {
    const n = pending(save.daily) + readyAch(save).length;
    $('backupDot').hidden = newLevels() < 10;
    $('badge').hidden = !n; $('badge').textContent = n;
    const run = save.runs.level;
    $('levelInfo').textContent = run ? `Continuar nivel ${run.level}` : `Nivel ${nextLevel()}`;
    $('endlessInfo').textContent = save.runs.endless ? `Continuar en la ola ${save.runs.endless.turn}` : save.best ? `Récord: ola ${save.best}` : 'Aguanta todo lo que puedas';
  } else if (screen === 'levels') drawLevels();
  else if (screen === 'daily') drawDaily();
  else if (screen === 'album') drawAlbum();
  else if (screen === 'shop') drawShop();
  else if (screen === 'settings') {
    $('backupInfo').hidden = newLevels() < 1;
    $('backupInfo').textContent = `${newLevels() === 1 ? 'Has superado 1 nivel' : `Has superado ${newLevels()} niveles`} desde tu última copia.`;
    $('music').textContent = `Música: ${save.music ? 'activada' : 'desactivada'}`;
    $('sound').textContent = `Efectos: ${save.sound ? 'activado' : 'desactivado'}`;
    drawSettings();
  } else if (screen === 'game') drawHud();
}

function el(tag, props = {}, ...kids) { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }
function starRow(n, tag = 'small') { return el(tag, {}, el('b', { textContent: '★'.repeat(n) }), '★'.repeat(3 - n)); }

function drawLevels() {
  const next = nextLevel(), total = Math.ceil((next + 20) / 20) * 20;
  $('toAlbum').replaceChildren(`Álbum de dibujos: ${collected(save)} de ${PICTURES.length}`, albumPrize(save)?.ready ? el('b', { textContent: ' · ¡Premio!' }) : '');
  $('starTotal').textContent = `${save.stars.reduce((a, b) => a + b, 0)} ★`;
  $('levelGrid').replaceChildren(...Array.from({ length: total }, (_, i) => {
    const n = i + 1, b = el('button', { disabled: n > next, className: `${n === next ? 'next ' : ''}${levelKind(n)}`, onclick: () => chooseLevel(n) }, String(n), starRow(save.stars[i] || 0));
    b.setAttribute('aria-label', `Nivel ${n}${{ jefe: ', jefe', dibujo: ', dibujo', tiros: ', reto de tiros', normal: '' }[levelKind(n)]}${n > next ? ', bloqueado' : ''}`);
    return b;
  }));
  $('levelGrid').prepend(el('p', { className: 'legend' }, el('span', {}, el('i'), 'Jefe'), el('span', {}, el('i', { className: 't' }), 'Tiros'), el('span', {}, el('i', { className: 'd' }), 'Dibujo')));
  $('levelGrid').querySelector('.next')?.scrollIntoView({ block: 'center' });
}

// Miniatura de un dibujo; sin conseguir, solo la silueta.
function paintPicture(cv, [, ...map], got) {
  const x = cv.getContext('2d'), s = cv.width / 7, top = (7 - map.length) / 2 * s;
  x.clearRect(0, 0, cv.width, cv.height);
  map.forEach((line, r) => [...line].forEach((p, c) => {
    if (p === '.') return;
    x.fillStyle = got ? PALETTE[p] : 'rgba(255,255,255,.13)';
    x.beginPath(); x.roundRect(c * s + s * 0.05, top + r * s + s * 0.05, s * 0.9, s * 0.9, s * 0.2); x.fill();
  }));
  return cv;
}

function drawAlbum() {
  const p = albumPrize(save), have = collected(save), next = nextLevel();
  $('albumCount').textContent = `${have} de ${PICTURES.length}`;
  const cards = PICTURES.map((pic, i) => {
    const n = pictureLevel(i), got = !!save.stars[n - 1];
    const b = el('button', { onclick: () => (n > next ? toast(`Se desbloquea en el nivel ${n}`) : chooseLevel(n)) },
      paintPicture(el('canvas', { width: 140, height: 140 }), pic, got), got ? pic[0] : '???', el('small', { textContent: `Nivel ${n}` }));
    b.setAttribute('aria-label', got ? `${pic[0]}, conseguido` : `Dibujo sin conseguir, nivel ${n}`);
    return b;
  });
  if (p) {
    const bar = el('i'); bar.style.width = `${Math.min(1, have / p.goal) * 100}%`;
    cards.unshift(el('div', { className: 'task' }, el('div', {}, el('strong', { textContent: `Reúne ${p.goal} dibujos` }), el('small', { textContent: `${Math.min(have, p.goal)} de ${p.goal}` })),
      el('button', { className: 'btn main', disabled: !p.ready, onclick: () => { const c = claimAlbum(save); if (!c) return; save.coins += c; persist(); sfx.chest(); toast(`+${c} monedas`); refresh(); } }, priceTag(p.prize)), el('div', { className: 'track' }, bar)));
  }
  $('albumGrid').replaceChildren(...cards);
}

let dailyTab = 0;
let setTab = 0;
function drawSettings() {
  $('setTabs').replaceChildren(...['Opciones', 'Ayuda', 'Copia'].map((t, i) => {
    const b = el('button', { className: i === setTab ? 'on' : '', onclick: () => { setTab = i; sfx.tap(); refresh(); } }, t, i === 2 && newLevels() >= 10 ? el('b', { textContent: ' ●' }) : '');
    b.setAttribute('aria-pressed', i === setTab);
    return b;
  }));
  for (const p of document.querySelectorAll('#settings [data-tab]')) p.hidden = +p.dataset.tab !== setTab;
  const stat = (n, label) => el('div', {}, el('b', { textContent: n.toLocaleString('es') }), label);
  $('stats').replaceChildren(stat(save.stars.length, 'niveles'), stat(save.stars.reduce((a, b) => a + b, 0), 'estrellas'), stat(save.broken, 'ladrillos rotos'),
    stat(save.combo, 'en un solo tiro'), stat(save.best, 'olas en Infinito'), stat(collected(save), 'dibujos'));
  if (setTab === 1 && !$('helpList').childElementCount) drawHelp();
}

// Ayuda con los mismos dibujos del juego.
const HELP = [
  [{ t: 'b', hp: 7, max: 7 }, 'Ladrillo', 'Cada golpe le quita 1 a su número. Al llegar a 0, se rompe.'],
  [null, 'Tu turno', 'Arrastra para apuntar y suelta. Después todo baja una fila: si un ladrillo cruza la línea de abajo, pierdes.'],
  [{ t: '+' }, 'Bola extra', 'Te da una bola más para el resto de la partida.'],
  [{ t: '$' }, 'Moneda', 'Sirve para comprar ayudas y cosas de la tienda.'],
  [{ t: 'x', hp: 9, max: 9 }, 'Bomba', 'Al romperse, daña a los ladrillos que la rodean.'],
  [{ t: 'h' }, 'Láser', 'Cada bola que lo toca golpea toda la fila o columna que marcan las flechas.'],
  [{ t: 'k', hp: 30, max: 30 }, 'Cofre', 'Aguanta mucho, pero suelta 5 monedas. Sale cada 10 olas en Infinito.'],
  [{ t: 'B', c: 0, r: 0, w: 3, h: 2, hp: 80, max: 100 }, 'Jefe', 'Niveles 10, 20, 30… No baja, pero invoca filas. Cada 3 tiros prepara un ataque: golpéalo lo suficiente y lo evitas.'],
  ['tiros', 'Reto de tiros', 'Niveles 5, 15, 25… Nada baja, pero los tiros están contados.'],
  ['dibujo', 'Dibujo', 'Niveles 8, 13, 18… El tablero solo baja cada 2 tiros.'],
  ['ayudas', 'Ayudas', 'Con monedas puedes duplicar las bolas, romper un ladrillo con el martillo o quitar la fila de abajo.'],
];
function helpIcon(what) {
  const boss = what?.t === 'B', cv = el('canvas', { width: boss ? 300 : 200, height: 200 });
  if (what === 'dibujo') return paintPicture(cv, PICTURES[1], true);
  const v = new Renderer(cv), x = v.cx;
  v.k = boss ? 1 : 2; v.sprites = new Map();
  x.scale(v.k, v.k); x.textAlign = 'center'; x.textBaseline = 'middle';
  if (boss) v.boss(what, 10, 0);
  else if (what?.hp) v.brick({ c: 0, ...what }, 0, 0, 9, 0);
  else if (what?.t) v.item({ c: 0, ...what }, 50, 50);
  else {
    x.fillStyle = '#fff4d6';
    if (what) { x.font = '900 46px ui-rounded, system-ui, sans-serif'; x.fillText(what === 'tiros' ? '×5' : '×2', 50, 52); }
    else for (let i = 0; i < 5; i++) { x.globalAlpha = 1 - i * 0.18; x.beginPath(); x.arc(24 + i * 13, 82 - i * 16, i ? 6 : 12, 0, 7); x.fill(); }
  }
  return cv;
}
function drawHelp() {
  $('helpList').replaceChildren(...HELP.map(([what, name, text]) => el('div', { className: 'tip' }, helpIcon(what), el('div', {}, el('strong', { textContent: name }), el('small', { textContent: text })))));
}

function drawDaily() {
  const d = save.daily, g = gift(d), counts = [pending(d), readyAch(save).length];
  $('dailyTabs').replaceChildren(...['Hoy', 'Logros'].map((t, i) => {
    const b = el('button', { className: i === dailyTab ? 'on' : '', onclick: () => { dailyTab = i; sfx.tap(); refresh(); $('dailyList').scrollTop = 0; } }, t, counts[i] ? el('b', { textContent: ` · ${counts[i]}` }) : '');
    b.setAttribute('aria-pressed', i === dailyTab);
    return b;
  }));
  const pay = (n) => { if (!n) return; save.coins += n; persist(); sfx.chest(); toast(`+${n} monedas`); refresh(); };
  const row = (title, sub, prize, ready, claimed, take, part) => {
    const b = el('button', { className: 'btn main', disabled: !ready, onclick: take }, claimed ? 'Hecho' : el('span', { className: 'price' }, el('i'), String(prize)));
    b.setAttribute('aria-label', claimed ? 'Ya recogido' : `Recoger ${prize} monedas`);
    const e = el('div', { className: 'task' }, el('div', {}, el('strong', { textContent: title }), el('small', { textContent: sub })), b);
    if (part !== undefined) { const i = el('i'); i.style.width = `${part * 100}%`; e.append(el('div', { className: 'track' }, i)); }
    return e;
  };
  if (dailyTab === 1) {
    return $('dailyList').replaceChildren(...achievements(save).map((a) => {
      const e = row(a.name, a.full ? `¡Todo conseguido! Llevas ${a.now}.` : `${a.text} · llevas ${a.now}`, a.prize, a.ready, a.full, () => pay(claimAch(save, a.id)), a.full ? 1 : Math.min(1, a.now / a.goal));
      e.querySelector('strong').append(el('span', { className: 'pips' }, el('b', { textContent: '●'.repeat(a.tier) }), '●'.repeat(a.tiers - a.tier)));
      return e;
    }));
  }
  $('dailyList').replaceChildren(
    row('Regalo diario', g.ready ? `Día ${g.streak} seguido. Tócalo para recogerlo.` : `Día ${g.streak} seguido. Vuelve mañana por más.`, g.prize, g.ready, !g.ready, () => pay(claimGift(save.daily))),
    ...missions(d).map((m, i) => row(m.text, `${m.now} de ${m.goal}`, m.prize, m.done && !m.claimed, m.claimed, () => pay(claim(save.daily, i)), m.now / m.goal)),
    el('p', { textContent: 'Las misiones cambian cada día. Recoge los premios antes de medianoche.' }));
}

// Lo logrado en un tiro cuenta al terminarlo: si sales a mitad, el tiro se repite y no suma dos veces.
let shotLog = [], broken = 0;
function commitShot() {
  save.broken += broken;
  for (const [k, n] of shotLog) { if (k === 'combo') save.combo = Math.max(save.combo, n); progress(k, n); }
  dropShot();
}
// Avisa cuando se alcanza un logro nuevo durante el juego.
let achKnown = new Set(readyAch(save).map((a) => a.id + a.tier));
// Misiones y logros esperan su turno: nunca salen a la vez que otro aviso ni tapan el lanzador.
let news = [];
const newsText = () => (news.length > 1 ? `¡${news.length} premios nuevos! Te esperan en Misiones` : `${news[0]} Tu premio está en Misiones`);
function flushNews() {
  if (!news.length || paused || screen !== 'game' || game.phase !== 'aim' || view.banner || $('toast').classList.contains('on')) return;
  toast(newsText(), $('cv').getBoundingClientRect().top - $('toast').offsetParent.getBoundingClientRect().top + 4);
  sfx.mission(); news = [];
}
function modalNews() {
  if (!news.length || $('modal').hidden) return;
  $('mNews').textContent = newsText(); $('mNews').hidden = false; news = [];
}
function checkAch() {
  for (const a of readyAch(save)) {
    if (achKnown.has(a.id + a.tier)) continue;
    achKnown.add(a.id + a.tier);
    news.push(`¡Logro: ${a.name}!`);
  }
}
function dropShot() { shotLog = []; broken = 0; }

function progress(kind, n) {
  roll(save.daily);
  for (const _ of track(save.daily, kind, n)) news.push('¡Misión cumplida!');
}

let tab = 0;
const TABS = ['Bolas', 'Estelas', 'Fondos', 'Mejoras'];
const RAINBOW = 'conic-gradient(#ff6b57,#ffd43b,#48d1b5,#6cc8ff,#ff8ad8,#ff6b57)';
const skinColor = () => SKINS.find((s) => s.id === save.skin).color;
const priceTag = (n) => el('span', { className: 'price' }, el('i'), String(n));

function sample(item) {
  if (tab === 0) { const e = el('span', { className: 'dot' }); e.style.background = item.color === 'rainbow' ? RAINBOW : item.color; return e; }
  if (tab === 2) {
    const e = el('span', { className: 'swatch' }, ...['#48d1b5', '#ffd43b', '#ff6b57'].map((c) => { const i = el('i'); i.style.background = c; return i; }));
    e.style.backgroundColor = item.board; if (item.art) e.style.backgroundImage = item.art; e.style.borderColor = item.line; return e;
  }
  const c = el('canvas', { width: 260, height: 112 }), x = c.getContext('2d'), color = skinColor() === 'rainbow' ? '#ff8ad8' : skinColor();
  const pts = Array.from({ length: 9 }, (_, i) => [40 + i * 21, 90 - i * 8]);
  Renderer.trail(x, item.id, pts, color);
  x.fillStyle = color; x.beginPath(); x.arc(...pts[8], 13, 0, 7); x.fill();
  return c;
}

function buy(name, price, pay) {
  if (save.coins < price) return toast(`Te faltan ${price - save.coins} monedas`);
  modal(`¿Comprar ${name}?`, `Cuesta ${price} monedas. Te quedarán ${save.coins - price}.`, [
    ['Comprar', 'main', () => { if (pay()) { sfx.buy(); persist(); applyTheme(); refresh(); } }], ['Cancelar', 'flat', () => {}]]);
}

function drawShop() {
  $('tabs').replaceChildren(...TABS.map((t, i) => {
    const b = el('button', { textContent: t, className: i === tab ? 'on' : '', onclick: () => { tab = i; sfx.tap(); refresh(); $('skinGrid').scrollTop = 0; } });
    b.setAttribute('aria-pressed', i === tab);
    return b;
  }));
  if (tab === 3) {
    const price = UPGRADE_PRICES[save.up], full = price === undefined;
    const b = el('button', { className: 'btn main', disabled: full, onclick: () => buy('la mejora', price, () => upgrade(save)) }, full ? 'Al máximo' : priceTag(price));
    const bar = el('i'); bar.style.width = `${save.up / UPGRADE_PRICES.length * 100}%`;
    const start = 10 + save.up * UPGRADE_BALLS;
    return $('skinGrid').replaceChildren(el('div', { className: 'task' },
      el('div', {}, el('strong', { textContent: 'Bolas de salida' }), el('small', { textContent: full ? `Empiezas Infinito con ${start} bolas.` : `Empiezas Infinito con ${start} bolas. Con la mejora, ${start + UPGRADE_BALLS}.` })), b,
      el('div', { className: 'track' }, bar)));
  }
  const [own, use, items] = SHELVES[tab];
  $('skinGrid').replaceChildren(...items.map((s) => {
    const has = save[own].includes(s.id), on = save[use] === s.id;
    const info = el('small', {}, has ? (on ? 'En uso' : 'Usar') : priceTag(s.price));
    return el('button', { className: on ? 'on' : '', onclick: () => {
      if (!has) return buy(s.name, s.price, () => take(save, tab, s.id));
      take(save, tab, s.id); sfx.tap(); persist(); applyTheme(); refresh();
    } }, sample(s), s.name, info);
  }));
}

function applyTheme() {
  const t = THEMES.find((x) => x.id === save.theme);
  for (const k of ['bg', 'bg2', 'line', 'board']) document.documentElement.style.setProperty(`--${k}`, t[k]);
  document.documentElement.style.setProperty('--soft', t.soft || '#a9bfcc');
  document.documentElement.style.setProperty('--art', t.art || 'none');
  document.body.classList.toggle('art', !!t.art);
  document.querySelector('meta[name=theme-color]').content = t.bg;
}

function drawHud() {
  if (!game) return;
  const end = game.mode === 'endless';
  $('hudTitle').textContent = end ? `Ola ${game.turn}` : game.boss ? `Nivel ${game.level} · Jefe` : game.slow ? `Nivel ${game.level} · ${pictureFor(game.level)[0]}` : `Nivel ${game.level}`;
  const left = game.limit - game.turn + 1;
  $('hudSub').textContent = end ? recordText() : game.limit ? (left > 1 ? `Quedan ${left} tiros` : left === 1 ? '¡Último tiro!' : 'Sin tiros') + (game.turn <= game.starGoals[0] ? ` · 3★ hasta el ${game.starGoals[0]}` : '') : `Tiro ${game.turn} · 3★ hasta el ${game.starGoals[0]}`;
  const fly = game.phase === 'fly';
  $('aimTools').hidden = fly; $('flyTools').hidden = !fly;
  $('dbl').disabled = game.dbl || save.coins < PRICE.dbl; $('dbl').classList.toggle('on', game.dbl);
  $('hammer').disabled = save.coins < PRICE.hammer || !game.canZap();
  $('zap').disabled = save.coins < PRICE.zap || !game.canZap();
  $('fast').classList.toggle('on', game.speed > 1);
  $('bar').hidden = end && !game.target; $('bar').classList.toggle('gold', end && game.turn > game.target);
  $('bar').setAttribute('aria-label', end ? 'Camino a tu récord' : 'Nivel completado'); drawBar();
  $('help').hidden = save.seenHelp || fly;
}

// En Infinito, "target" es el récord que había al empezar la partida.
function recordText() {
  const left = game.target + 1 - game.turn;
  if (!game.target) return 'Tu primera partida';
  if (left <= 0) return `¡Nuevo récord! Antes: ${game.target}`;
  return left === 1 ? '¡Una ola más y es récord!' : left <= 5 ? `¡A ${left} olas del récord!` : `Récord ${game.target}`;
}
function recordNews() {
  const { target: t, turn } = game;
  if (t >= 5 && turn === t + 1) { view.announce('¡Nuevo récord!', `Antes era la ola ${t}. ¡Sigue!`); view.party(); sfx.record(); return true; }
  if (t >= 15 && turn === t - 4) { view.announce('¡Ya casi!', 'Estás a 5 olas de tu récord'); sfx.wave(); return true; }
  return false;
}

function drawBar() {
  const p = game.mode === 'level' ? game.progress() : Math.min(1, game.turn / (game.target || 1));
  $('bar').firstChild.style.transform = `scaleX(${p})`;
  $('bar').setAttribute('aria-valuenow', Math.round(p * 100));
}

// Explica cada objeto especial la primera vez que aparece.
const TIPS = [
  ['B', (c) => c.t === 'B', '¡Un jefe!', 'No baja, pero invoca una fila nueva después de cada tiro. Rómpelo antes de que sus ladrillos lleguen abajo y ganas el nivel.'],
  ['dibujo', (c, g) => g.slow > 0, '¡Un dibujo!', 'Rómpelo entero. Aquí el tablero solo baja cada 2 tiros, así que tienes más tiempo para pensar.'],
  ['ataque', (c, g) => !!g.attack, '¡Va a atacar!', 'El aviso sobre el jefe dice qué prepara y cuántos golpes darle en este tiro para evitarlo. Si no llegas, atacará.'],
  ['tiros', (c, g) => g.limit > 0, 'Reto de tiros', 'Aquí los ladrillos no bajan, pero tienes los tiros contados. Rómpelos todos antes de quedarte sin tiros.'],
  ['x', (c) => c.t === 'x', 'Ladrillo bomba', 'Rómpelo y dañará a todos los ladrillos que lo rodean.'],
  ['k', (c) => c.t === 'k', 'Cofre', 'Aguanta mucho más que los otros ladrillos, pero al romperlo ganas 5 monedas.'],
  ['laser', (c) => c.t === 'h' || c.t === 'v', 'Láser', 'Pasa las bolas por el círculo azul: cada una golpea toda la fila o columna que marcan las flechas.'],
];
function tip() {
  if (game?.phase !== 'aim' || paused) return;
  const t = TIPS.find(([k, is]) => !save.seen.includes(k) && game.cells.some((c) => is(c, game)));
  if (!t) return;
  save.seen.push(t[0]); persist();
  modal(t[2], t[3], [['Entendido', 'main', tip]]);
}

function modal(title, text, buttons, stars) {
  $('mPic').hidden = $('mNews').hidden = true;
  $('mTitle').textContent = title; $('mText').textContent = text;
  $('mStars').hidden = !stars; if (stars) $('mStars').replaceChildren(...[1, 2, 3].map((i) => el(i <= stars ? 'b' : 'span', { textContent: '★' })));
  $('mBtns').replaceChildren(...buttons.map(([label, cls, fn]) => el('button', { className: `btn ${cls}`, textContent: label, onclick: () => { $('modal').hidden = true; paused = false; sfx.tap(); fn(); } })));
  $('modal').hidden = false; paused = true;
}

// ---------- Partida ----------
const WAVES = {
  cofre: ['¡Cofre!', 'Rómpelo y gana 5 monedas'],
  monedas: ['¡Lluvia de monedas!', 'Recoge todas las que puedas'],
  bombas: ['¡Bombas!', 'Explótalas para limpiar el tablero'],
  laser: ['¡Láseres!', 'Pasa las bolas por los círculos azules'],
};
const ATTACK_TEXT = {
  avalancha: ['¡Avalancha!', 'Todo bajó una fila más'],
  escudo: ['¡Escudo!', 'Rómpelo para volver a dañar al jefe'],
  cura: ['¡Curación!', 'El jefe recuperó vida'],
};
function start(g) { game = g; setTense(!!g.boss); dropShot(); dropAim(); setHammer(false); if (g.mode === 'endless' && !Number.isInteger(g.target)) g.target = save.best; aim = null; paused = false; view.reset(); saveRun(); show('game'); view.drop = 1; tip(); if (game.phase === 'over') lose(); }
const canRevive = () => game.phase === 'over' && !game.revived && save.coins >= PRICE.revive;
function saveRun() { save.runs[game.mode] = game.phase === 'aim' || canRevive() ? game.snapshot() : null; persist(); }
const newEndless = () => Game.endless(save.up * UPGRADE_BALLS);
const resume = (mode) => start(new Game(structuredClone(save.runs[mode])));

function chooseLevel(n) {
  const run = save.runs.level;
  if (run && run.level === n) return resume('level');
  if (run) return modal('Tienes una partida', `Dejaste el nivel ${run.level} a medias. Si empiezas el ${n}, se perderá.`, [
    [`Seguir en el ${run.level}`, 'main', () => resume('level')], [`Empezar el ${n}`, 'flat', () => start(Game.level(n))], ['Cancelar', 'flat', () => {}]]);
  start(Game.level(n));
}

function finishTurn(e) {
  save.coins += e.coins;
  commitShot();
  if (game.phase === 'aim' && !game.limit && !save.stars.length && !save.seen.includes('baja')) {
    save.seen.push('baja');
    view.announce('Todo baja una fila', 'Que no crucen la línea de abajo');
  }
  if (game.phase === 'aim' && game.attack) sfx.warn();
  if (game.mode === 'endless') { save.best = Math.max(save.best, game.turn); progress('wave', game.turn);
    const w = game.phase === 'aim' && !recordNews() && WAVES[waveKind(game.turn)];
    if (w) { view.announce(...w); sfx.wave(); }
  }
  saveRun();
  checkAch();
  if (game.phase === 'won') win(); else if (game.phase === 'over') lose();
  modalNews();
  refresh();
  tip();
}

function win() {
  const g = game, n = game.level, stars = starsFor(game.starGoals, game.turn), old = save.stars[n - 1] || 0;
  const prize = 5 + Math.max(0, stars - old) * 5 + (!old && levelKind(n) === 'jefe' ? 20 : 0);
  save.stars[n - 1] = Math.max(old, stars); save.coins += prize; progress('wins'); checkAch(); persist();
  sfx.win(stars); view.party();
  // Deja ver el confeti un momento antes del resultado.
  setTimeout(() => { if (screen === 'game' && game === g) modal(g.slow ? '¡Dibujo completado!' : '¡Nivel superado!', `Lo lograste en ${game.turn} ${game.turn === 1 ? 'tiro' : 'tiros'}.\nGanas ${prize} monedas.`, [
    ['Siguiente nivel', 'main', () => start(Game.level(n + 1))], ['Repetir', 'flat', () => start(Game.level(n))], ['Menú', 'flat', () => show('menu')]], stars);
    if (screen === 'game' && game === g && g.slow) {
      paintPicture($('mPic'), pictureFor(n), true); $('mPic').hidden = false;
      if (!old && n <= pictureLevel(PICTURES.length - 1)) $('mText').textContent += `\n${pictureFor(n)[0]} ya está en tu álbum: ${collected(save)} de ${PICTURES.length}.`;
    }
    if (screen === 'game' && game === g) modalNews(); }, 700);
}

function lose() {
  const record = game.mode === 'endless' && game.turn > game.target, short = game.target + 1 - game.turn;
  if (record) { sfx.record(); view.party(); } else sfx.lose();
  const again = () => start(game.mode === 'endless' ? newEndless() : Game.level(game.level));
  const b = [['Intentar de nuevo', 'alt', again], ['Menú', 'flat', () => { save.runs[game.mode] = null; persist(); show('menu'); }]];
  if (canRevive()) b.unshift([`${game.limit ? '3 tiros más' : 'Seguir'} por ${PRICE.revive} monedas`, 'main', () => {
    save.coins -= PRICE.revive; game.revive(); view.drop = 0; events(); commitShot(); saveRun(); refresh();
  }]);
  modal(record ? '¡Nuevo récord!' : game.limit ? 'Sin tiros' : 'Llegaron abajo', game.mode === 'endless' ? (record ? `Aguantaste hasta la ola ${game.turn}.${game.target ? `\nAntes tu récord era la ola ${game.target}.` : ''}` : `Aguantaste hasta la ola ${game.turn}.\n${short <= 10 ? `¡Te ${short === 1 ? 'faltó 1 ola' : `faltaron ${short} olas`} para el récord!` : `Tu récord es la ola ${save.best}.`}`) : game.limit ? `Destruiste el ${Math.round(game.progress() * 100)} % del nivel. Busca tiros que pasen por los láseres o rompan bombas.` : game.boss ? `Al jefe le quedaban ${game.boss.hp} puntos. Cuela las bolas por los lados para que reboten encima de él.` : `El nivel ${game.level} se resiste. Prueba a meter las bolas por un hueco para que reboten arriba.`, b);
}

function events() {
  if (game.events.length) drawBar();
  while (game.events.length) {
    const list = game.events; game.events = [];
    for (const e of list) {
      if (e.type === 'hit') { view.hit(e.cell); sfx.hit(view.heat(e.cell, game.ref)); }
      else if (e.type === 'break') { view.burst(e.cell, game.ref); view.bump(2); sfx.break(combo++); broken++; shotLog.push(['broken', 1], ['combo', combo]); if (combo % 10 === 0) view.pop(e.cell, `¡${combo} seguidos!`); }
      else if (e.type === 'boom') { view.burst(e.cell, game.ref, 24); view.bump(12); sfx.boom(); }
      else if (e.type === 'laser') { view.beam(e.cell); sfx.laser(); }
      else if (e.type === 'zap') { view.beam({ t: 'h', r: e.row, c: 0 }); view.bump(8); sfx.boom(); }
      else if (e.type === 'shield') { view.hit(e.cell); sfx.shield(); }
      else if (e.type === 'stopped') { view.pop(e.cell, '¡Evitado!', '#48d1b5'); view.bump(6); sfx.stopped(); }
      else if (e.type === 'attack') { view.announce(...ATTACK_TEXT[e.kind]); view.bump(10); sfx.attack(); }
      else if (e.type === 'bossdown') { view.burst(e.cell, game.ref, 70); view.bump(14); sfx.bossdown(); }
      else if (e.type === 'chest') { view.pop(e.cell, `+${CHEST_COINS} monedas`, '#ffc53d'); view.burst(e.cell, game.ref, 24); view.bump(8); sfx.chest(); }
      else if (e.type === 'coin') { shotLog.push(['items', 1]); view.pop(e.cell, '+1', '#ffc53d'); sfx.coin(); }
      else if (e.type === 'ball') { shotLog.push(['items', 1]); view.pop(e.cell, '+1 bola'); sfx.ball(); }
      else if (e.type === 'shift') view.drop = e.rows;
      else if (e.type === 'turn') finishTurn(e);
    }
  }
}

// ---------- Apuntar ----------
const stage = $('stage');
let finger = null, hammer = false;
function setHammer(on) { hammer = on; $('hammerHint').hidden = !on; $('hammer').classList.toggle('on', on); if (on) $('help').hidden = true; }
const tracker = new AimTracker();
function dropAim() { finger = null; aim = null; tracker.reset(); $('cancel').hidden = true; if (game) $('help').hidden = save.seenHelp || game.phase === 'fly'; }
function point(ev) {
  const b = $('cv').getBoundingClientRect(), x = (ev.clientX - b.left) / b.width * W, y = (ev.clientY - b.top) / b.width * W;
  const dy = LAUNCH_Y - y;
  aim = dy < 25 ? null : Math.max(MIN_ANGLE, Math.min(Math.PI - MIN_ANGLE, Math.atan2(dy, x - game.launchX)));
  tracker.add(aim, ev.timeStamp);
  // El aviso solo sale si ya estaba apuntando y bajó el dedo hasta el suelo.
  $('cancel').hidden = aim !== null || !tracker.list.some((s) => s.angle !== null);
  if (!$('cancel').hidden) $('help').hidden = true;
}
function strike(ev) {
  const b = $('cv').getBoundingClientRect(), k = COLS / b.width;
  const coins = game.smash(Math.floor((ev.clientX - b.left) * k), Math.floor((ev.clientY - b.top) * k));
  if (coins < 0) return toast('Toca un ladrillo');
  setHammer(false);
  save.coins += coins - PRICE.hammer; combo = 0;
  sfx.boom(); view.bump(6); events(); commitShot();
  if (game.phase === 'aim') saveRun();
  refresh();
}
function grab(ev) {
  if (finger !== null || paused || game?.phase !== 'aim') return;
  if (hammer) { if (ev.type === 'pointerdown') strike(ev); return; }
  tracker.reset(); finger = ev.pointerId; stage.setPointerCapture(finger); point(ev);
}
stage.addEventListener('pointerdown', grab);
// Si el dedo ya estaba apoyado cuando terminó el tiro anterior, empieza a apuntar al moverlo.
stage.addEventListener('pointermove', (ev) => { if (ev.pointerId === finger) point(ev); else if (ev.buttons) grab(ev); });
stage.addEventListener('pointerup', (ev) => {
  if (ev.pointerId !== finger) return;
  const a = tracker.release(ev.timeStamp); dropAim();
  if (a === null || paused) return;
  combo = 0;
  if (game.shoot(a)) { save.seenHelp = true; game.speed = save.fast ? 4 : 1; view.banner = null; sfx.shoot(); refresh(); }
});
stage.addEventListener('pointercancel', dropAim);
stage.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());

function resize() { if (stage.clientWidth) view.resize(stage.clientWidth, stage.clientHeight); }
new ResizeObserver(resize).observe(stage);

let last = 0, rest = 0;
function frame(now) {
  flushNews();
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  if (screen !== 'game' || !game || !view.k) return;
  if (!paused) { game.update(dt); events(); }
  // En reposo dibuja a unos 30 cuadros por segundo para gastar menos batería.
  rest += dt;
  const demo = !save.seenHelp && !hammer && !aim && !paused && game.phase === 'aim' && !view.drop;
  if (!aim && !demo && game.phase !== 'fly' && view.still && rest < 0.03) return;
  const step = Math.min(0.05, rest); rest = 0;
  view.draw(game, step, aim, skinColor(), save.trail);
  if (demo) view.demo(game);
}
requestAnimationFrame(frame);

// ---------- Botones ----------
document.addEventListener('pointerup', unlock);
document.addEventListener('click', unlock);
$('playLevel').onclick = () => { sfx.tap(); save.runs.level ? resume('level') : start(Game.level(nextLevel())); };
$('playEndless').onclick = () => { sfx.tap(); save.runs.endless ? resume('endless') : start(newEndless()); };
$('toLevels').onclick = () => show('levels');
$('toDaily').onclick = () => show('daily');
$('toShop').onclick = () => show('shop');
$('toSettings').onclick = () => { setTab = newLevels() >= 10 ? 2 : 0; show('settings'); };
for (const b of document.querySelectorAll('.back')) b.onclick = () => show(b.dataset.to || 'menu');
$('toAlbum').onclick = () => show('album');
$('pause').onclick = () => modal('Pausa', 'Tu partida se guarda sola después de cada tiro.', [
  ['Seguir', 'main', () => {}],
  ['Empezar de nuevo', 'flat', () => start(game.mode === 'endless' ? newEndless() : Game.level(game.level))],
  ['Menú', 'flat', () => show('menu')]]);
$('dbl').onclick = () => { if (game.phase !== 'aim' || game.dbl || save.coins < PRICE.dbl) return; setHammer(false); save.coins -= PRICE.dbl; game.dbl = true; sfx.ball(); saveRun(); refresh(); };
$('hammer').onclick = () => { if (game.phase !== 'aim' || save.coins < PRICE.hammer || !game.canZap()) return; sfx.tap(); setHammer(!hammer); if (!hammer) refresh(); };
$('zap').onclick = () => { if (game.phase !== 'aim' || save.coins < PRICE.zap || !game.canZap()) return; setHammer(false); save.coins -= PRICE.zap; combo = 0; save.coins += game.zap(); events(); commitShot(); if (game.phase === 'aim') saveRun(); refresh(); };
$('fast').onclick = () => { save.fast = !save.fast; game.speed = save.fast ? 4 : 1; persist(); drawHud(); };
$('recall').onclick = () => game.recall();
$('sound').onclick = () => { save.sound = !save.sound; setSound(save.sound); unlock(); sfx.tap(); persist(); refresh(); };
$('music').onclick = () => { save.music = !save.music; setMusic(save.music); unlock(); sfx.tap(); persist(); refresh(); };
const backedUp = () => { save.backupAt = save.stars.length; persist(); refresh(); };
$('copyCode').onclick = async () => {
  const code = exportCode(save);
  try { await navigator.clipboard.writeText(code); toast('Código copiado. Guárdalo en Notas'); backedUp(); }
  catch { $('code').value = code; $('code').select(); toast('Cópialo del recuadro de abajo'); }
};
$('shareCode').hidden = !navigator.share;
$('shareCode').onclick = async () => {
  try { await navigator.share({ text: `Mi progreso de Brick Blast: ${exportCode(save)}` }); backedUp(); } catch { /* cancelado */ }
};
$('pasteCode').hidden = !navigator.clipboard?.readText;
$('pasteCode').onclick = async () => {
  try { $('code').value = await navigator.clipboard.readText(); } catch { toast('Mantén pulsado el recuadro y elige Pegar'); }
};
$('loadCode').onclick = () => {
  const d = importCode($('code').value);
  if (!d) return toast('Ese código no es válido. Pégalo completo.');
  modal('¿Recuperar este progreso?', `${d.stars.length} niveles, ${d.coins} monedas y récord en la ola ${d.best}.\nReemplazará lo que hay en este teléfono.`, [
    ['Recuperar', 'main', () => { save = d; save.backupAt = save.stars.length; setSound(save.sound); setMusic(save.music); applyTheme(); persist(); $('code').value = ''; show('menu'); toast('Progreso recuperado'); }], ['Cancelar', 'flat', () => {}]]);
};
document.addEventListener('visibilitychange', () => { if (document.hidden) sleep(); else { wake(); refresh(); } if (document.hidden) { dropAim(); if (screen === 'game' && game?.phase === 'fly' && !paused) $('pause').onclick(); } });

// ---------- Instalación y modo sin conexión ----------
const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
$('install').hidden = standalone || !ios;
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const first = !navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (first) return; updateReady = true; if (screen === 'menu') location.reload(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
}
applyTheme();
show('menu');
