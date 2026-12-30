// Motor del juego: física y reglas. No toca el DOM, así se puede probar con Node.
import { endlessRow, buildLevel, buildBoss, buildShots, buildPicture, bossRow, bossAttack, goalsFor, levelKind, levelPar } from './levels.js';

export const COLS = 7, ROWS = 10, CELL = 100;
export const W = COLS * CELL, H = ROWS * CELL;
export const R = 12;
export const LAUNCH_Y = H - R;
export const MIN_ANGLE = 0.16;
const SPEED = 1400, STEP = 1 / 240, FIRE_GAP = 0.045, FIRE_MAX = 2, RETURN_SPEED = 3200;
const DANGER_ROW = ROWS - 1;

export const CHEST_COINS = 5;

// Tipos de celda: b ladrillo, x bomba, k cofre, B jefe, + bola extra, $ moneda, h/v láser
export const isSolid = (c) => c.t === 'b' || c.t === 'x' || c.t === 'k' || c.t === 'B';
const totalOf = (cells) => cells.reduce((s, c) => s + (c.max || 0), 0);
const BOSS_ROW = 3, ATTACK_STOP = 0.13, HEAL = 0.12, SHIELD = 1.2;

export class Game {
  constructor(state) {
    Object.assign(this, state);
    // 'over' guardado: se cerró el juego en la ventana de derrota.
    this.phase = this.over ? 'over' : 'aim';
    delete this.over;
    this.events = [];
    this.flying = [];
    this.toFire = 0;
    this.speed = 1;
    this.acc = 0;
    this.index();
  }

  static endless(extraBalls = 0) {
    const g = new Game({ mode: 'endless', level: 0, turn: 1, balls: 10 + extraBalls, launchX: W / 2, cells: [], queue: [], ref: 4, revived: false, dbl: false });
    for (let i = 0; i < 3; i++) g.shiftRows();
    g.events = [];
    return g;
  }

  static level(n) {
    const base = { mode: 'level', level: n, turn: 1, launchX: W / 2, cells: [], queue: [], goals: goalsFor(n), revived: false, dbl: false };
    const kind = levelKind(n);
    if (kind === 'tiros') {
      const { balls, limit, cells, ref } = buildShots(n);
      return new Game({ ...base, balls, limit, cells, ref, totalHp: totalOf(cells) });
    }
    if (kind === 'dibujo') {
      const { balls, cells, ref, slow } = buildPicture(n);
      return new Game({ ...base, balls, cells, ref, slow, totalHp: totalOf(cells) });
    }
    if (kind === 'jefe') {
      const { balls, boss, ref } = buildBoss(n);
      const g = new Game({ ...base, balls, ref, cells: [boss], totalHp: boss.max, made: 0 });
      for (let i = 0; i < 2; i++) g.shiftRows();
      g.events = [];
      return g;
    }
    const def = buildLevel(n);
    const g = new Game({ ...base, balls: def.balls, queue: def.rows, ref: def.ref, totalHp: totalOf(def.rows.flat()) });
    for (let i = 0; i < 5; i++) g.shiftRows();
    g.events = [];
    return g;
  }

  // Una partida guardada antes de existir los niveles especiales sigue con sus reglas.
  get starGoals() { const par = levelPar(this.level); return this.goals ?? [Math.ceil(par * 0.85), par]; }
  // Ataque anunciado y la vida que hay que quitarle en este tiro para evitarlo.
  get attack() { return this.boss ? bossAttack(this.level, this.turn) : null; }
  get attackNeed() { return Math.ceil(this.boss.max * ATTACK_STOP); }
  // En los dibujos solo baja en los tiros pares.
  get drops() { return !this.limit && (!this.slow || this.turn % this.slow === 0); }
  get boss() { return this.cells.find((c) => c.t === 'B'); }

  // Solo se guarda entre tiros, cuando el tablero está quieto.
  snapshot() {
    const { mode, level, turn, balls, launchX, ref, revived, dbl, totalHp, goals, limit, slow, made, target } = this;
    return JSON.parse(JSON.stringify({ mode, level, turn, balls, launchX, ref, revived, dbl, totalHp, goals, limit, slow, made, target, over: this.phase === 'over' || undefined, cells: this.cells, queue: this.queue }));
  }

  index() {
    this.grid = new Array(COLS * ROWS).fill(null);
    for (const c of this.cells) this.place(c, c);
  }

  place(cell, value) {
    for (let r = 0; r < (cell.h || 1); r++) for (let c = 0; c < (cell.w || 1); c++) this.grid[(cell.r + r) * COLS + cell.c + c] = value;
  }

  bricksLeft() { return this.cells.some(isSolid); }
  queuedBricks() { return this.queue.some((row) => row.some(isSolid)); }

  // Parte del nivel ya destruida, de 0 a 1.
  progress() {
    if (this.boss) return 1 - this.boss.hp / this.boss.max;
    this.totalHp ??= buildLevel(this.level).rows.flat().reduce((s, c) => s + (c.max || 0), 0);
    const left = [...this.cells, ...this.queue.flat()].reduce((s, c) => s + (c.hp || 0), 0);
    return Math.max(0, Math.min(1, 1 - left / this.totalHp));
  }

  // ---------- Física ----------
  solidAt(x, y) {
    const c0 = Math.max(0, Math.floor((x - R) / CELL)), c1 = Math.min(COLS - 1, Math.floor((x + R) / CELL));
    const r0 = Math.max(0, Math.floor((y - R) / CELL)), r1 = Math.min(ROWS - 1, Math.floor((y + R) / CELL));
    let best = null, bestD = R * R;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const cell = this.grid[r * COLS + c];
      if (!cell || !isSolid(cell)) continue;
      const dx = x - Math.max(c * CELL, Math.min(x, (c + 1) * CELL));
      const dy = y - Math.max(r * CELL, Math.min(y, (r + 1) * CELL));
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = cell; }
    }
    return best;
  }

  // Mueve primero en X y luego en Y: evita rebotes raros en la unión de dos ladrillos.
  // Devuelve true si la bola llegó al suelo.
  advance(b, onHit) {
    let nx = b.x + b.vx * STEP;
    if (nx < R) { nx = R; b.vx = Math.abs(b.vx); onHit(null); }
    else if (nx > W - R) { nx = W - R; b.vx = -Math.abs(b.vx); onHit(null); }
    let hit = this.solidAt(nx, b.y);
    if (hit) { b.vx = -b.vx; onHit(hit); } else b.x = nx;

    let ny = b.y + b.vy * STEP;
    if (ny < R) { ny = R; b.vy = Math.abs(b.vy); onHit(null); }
    else if (ny >= LAUNCH_Y && b.vy > 0) { b.y = LAUNCH_Y; return true; }
    hit = this.solidAt(b.x, ny);
    if (hit) { b.vy = -b.vy; onHit(hit); } else b.y = ny;
    return false;
  }

  // Trayectoria que se dibuja al apuntar: usa la misma física que el tiro real.
  preview(angle) {
    const b = { x: this.launchX, y: LAUNCH_Y, vx: Math.cos(angle) * SPEED, vy: -Math.sin(angle) * SPEED };
    const pts = [];
    let left = 1400, bounced = false;
    const onHit = (cell) => { if (cell && !bounced) { bounced = true; left = Math.min(left, 170); } };
    for (let i = 1; left > 0; i++) {
      if (this.advance(b, onHit)) break;
      left -= SPEED * STEP;
      if (i % 6 === 0) pts.push([b.x, b.y]);
    }
    return pts;
  }

  // ---------- Turno ----------
  shoot(angle) {
    if (this.phase !== 'aim') return false;
    angle = Math.max(MIN_ANGLE, Math.min(Math.PI - MIN_ANGLE, angle));
    this.vx = Math.cos(angle) * SPEED;
    this.vy = -Math.sin(angle) * SPEED;
    this.toFire = this.balls * (this.dbl ? 2 : 1);
    this.dbl = false;
    // Con muchas bolas salen más seguidas: lanzarlas nunca tarda más de 2 segundos.
    this.gap = Math.min(FIRE_GAP, FIRE_MAX / this.toFire);
    this.fireT = 0; this.time = 0; this.speed = 1; this.acc = 0;
    this.flying = []; this.nextX = null;
    this.gained = 0; this.coins = 0; this.bossHit = 0;
    this.phase = 'fly';
    return true;
  }

  update(dt) {
    if (this.phase !== 'fly') return;
    const auto = this.time > 14 ? 3 : this.time > 6 ? 2 : 1;
    this.acc += dt * Math.max(this.speed, auto);
    while (this.acc >= STEP && this.phase === 'fly') { this.acc -= STEP; this.step(); }
  }

  step() {
    this.time += STEP;
    this.fireT -= STEP;
    if (this.toFire > 0 && this.fireT <= 0) {
      this.flying.push({ x: this.launchX, y: LAUNCH_Y, vx: this.vx, vy: this.vy, back: false, item: null });
      this.toFire--;
      this.fireT += this.gap;
    }
    let done = 0;
    for (const b of this.flying) {
      if (b.back) {
        const dx = this.nextX - b.x, dy = LAUNCH_Y - b.y, d = Math.hypot(dx, dy), m = RETURN_SPEED * STEP;
        if (d <= m) { b.x = this.nextX; b.y = LAUNCH_Y; done++; }
        else { b.x += dx / d * m; b.y += dy / d * m; }
        continue;
      }
      if (this.advance(b, (cell) => { if (cell) this.damage(cell, 1); })) {
        if (this.nextX === null) this.nextX = b.x;
        b.back = true;
        continue;
      }
      this.touchItem(b);
    }
    if (this.toFire === 0 && done === this.flying.length) this.endTurn();
    else if (!this.bricksLeft()) this.recall();
  }

  touchItem(b) {
    const cell = this.grid[Math.floor(b.y / CELL) * COLS + Math.floor(b.x / CELL)];
    if (!cell || isSolid(cell) || Math.hypot(b.x - (cell.c + 0.5) * CELL, b.y - (cell.r + 0.5) * CELL) > 34 + R) { b.item = null; return; }
    if (b.item === cell) return;
    b.item = cell;
    if (cell.t === '+' || cell.t === '$') { this.collect(cell); this.remove(cell); return; }
    cell.used = true;
    this.events.push({ type: 'laser', cell });
    for (const o of [...this.cells]) {
      if (isSolid(o) && o.hp > 0 && (cell.t === 'h' ? cell.r >= o.r && cell.r < o.r + (o.h || 1) : cell.c >= o.c && cell.c < o.c + (o.w || 1))) this.damage(o, 1);
    }
  }

  collect(cell) {
    if (cell.t === '+') this.gained++; else this.coins++;
    this.events.push({ type: cell.t === '+' ? 'ball' : 'coin', cell });
  }

  remove(cell) {
    this.place(cell, null);
    this.cells.splice(this.cells.indexOf(cell), 1);
  }

  damage(cell, n) {
    if (cell.hp <= 0) return;
    if (cell.t === 'B') {
      const before = this.bossHit || 0;
      this.bossHit = before + n;
      if (this.attack && before < this.attackNeed && this.bossHit >= this.attackNeed) this.events.push({ type: 'stopped', cell });
      if (cell.shield > 0) { cell.shield = Math.max(0, cell.shield - n); this.events.push({ type: 'shield', cell }); return; }
    }
    cell.hp -= n;
    if (cell.hp > 0) { this.events.push({ type: 'hit', cell }); return; }
    this.remove(cell);
    this.events.push({ type: 'break', cell });
    if (cell.t === 'k') { this.coins += CHEST_COINS; this.events.push({ type: 'chest', cell }); }
    if (cell.t === 'B') {
      // Sin jefe, sus ladrillos se deshacen.
      this.events.push({ type: 'bossdown', cell });
      for (const o of this.cells.filter(isSolid)) { this.remove(o); this.events.push({ type: 'break', cell: o }); }
    }
    if (cell.t !== 'x') return;
    this.events.push({ type: 'boom', cell });
    for (const o of [...this.cells]) {
      if (isSolid(o) && o.r <= cell.r + 1 && o.r + (o.h || 1) >= cell.r && o.c <= cell.c + 1 && o.c + (o.w || 1) >= cell.c) this.damage(o, cell.max);
    }
  }

  // Trae todas las bolas de vuelta ya.
  recall() {
    if (this.phase !== 'fly') return;
    this.toFire = 0;
    if (this.nextX === null) this.nextX = this.launchX;
    for (const b of this.flying) b.back = true;
  }

  endTurn() {
    this.flying = [];
    this.launchX = this.nextX ?? this.launchX;
    for (const c of this.cells.filter((c) => c.used)) this.remove(c);
    this.settle();
  }

  // Cierra el turno: victoria, bajar filas o derrota.
  settle() {
    if (this.mode === 'level' && !this.bricksLeft() && !this.queuedBricks()) this.phase = 'won';
    else if (this.limit) {
      this.turn++;
      this.phase = this.turn > this.limit ? 'over' : 'aim';
    } else if (!this.drops) {
      this.turn++;
      this.phase = 'aim';
    } else {
      const attack = this.attack && (this.bossHit || 0) < this.attackNeed ? this.attack : null;
      this.phase = 'aim';
      this.turn++;
      let n = 0;
      do { this.shiftRows(); n++; } while (!this.bricksLeft() && n < 4 && (this.mode === 'endless' || this.queuedBricks()));
      if (attack) {
        const boss = this.boss;
        if (attack === 'avalancha') { this.shiftRows(); n++; }
        else if (attack === 'cura') boss.hp = Math.min(boss.max, boss.hp + Math.round(boss.max * HEAL));
        else boss.shield = Math.round(this.balls * SHIELD);
        this.events.push({ type: 'attack', kind: attack, cell: boss });
      }
      this.events.push({ type: 'shift', rows: n });
      if (this.cells.some((c) => isSolid(c) && c.r >= DANGER_ROW)) this.phase = 'over';
    }
    this.balls += this.gained || 0;
    this.events.push({ type: 'turn', coins: this.coins || 0, gained: this.gained || 0 });
    this.gained = this.coins = 0;
  }

  shiftRows() {
    const boss = this.boss;
    for (const c of this.cells) if (c !== boss) c.r++;
    // Lo que no recogiste a tiempo se recoge solo al tocar el suelo.
    for (const c of this.cells.filter((c) => !isSolid(c) && c.r >= DANGER_ROW)) {
      if (c.t === '+' || c.t === '$') { this.gained ??= 0; this.coins ??= 0; this.collect(c); }
      this.cells.splice(this.cells.indexOf(c), 1);
    }
    let row;
    if (this.mode === 'endless') {
      row = endlessRow(this.turn);
      this.ref = Math.max(4, this.turn * 2);
    } else row = boss ? bossRow(this.level, this.made++) : this.queue.shift() || [];
    for (const c of row) this.cells.push({ ...c, r: boss ? BOSS_ROW : 1 });
    this.index();
  }

  // ---------- Ayudas ----------
  canZap() { return this.phase === 'aim' && this.cells.some((c) => isSolid(c) && c.t !== 'B'); }

  zap() {
    if (!this.canZap()) return 0;
    let coins = 0;
    const low = Math.max(...this.cells.filter((c) => isSolid(c) && c.t !== 'B').map((c) => c.r));
    for (const c of this.cells.filter((c) => isSolid(c) && c.t !== 'B' && c.r === low)) {
      this.remove(c);
      this.events.push({ type: 'break', cell: c });
      if (c.t === 'k') { coins += CHEST_COINS; this.events.push({ type: 'chest', cell: c }); }
    }
    this.events.push({ type: 'zap', row: low });
    if (!this.bricksLeft()) this.settle();
    return coins;
  }

  // Martillo: rompe un ladrillo elegido. Devuelve las monedas ganadas, o -1 si ahí no se puede.
  smash(c, r) {
    const cell = c >= 0 && c < COLS && r >= 0 && r < ROWS ? this.grid[r * COLS + c] : null;
    if (this.phase !== 'aim' || !cell || !isSolid(cell) || cell.t === 'B') return -1;
    this.coins = 0;
    this.damage(cell, cell.hp);
    const coins = this.coins;
    this.coins = this.bossHit = 0;
    if (!this.bricksLeft()) this.settle();
    return coins;
  }

  revive() {
    if (this.phase !== 'over' || this.revived) return false;
    if (this.limit) { this.limit += 3; this.revived = true; this.phase = 'aim'; return true; }
    for (const c of this.cells.filter((c) => c.r >= 5)) {
      this.remove(c);
      if (isSolid(c)) this.events.push({ type: 'break', cell: c });
    }
    this.revived = true;
    this.phase = 'aim';
    if (!this.bricksLeft()) this.settle();
    return true;
  }
}
