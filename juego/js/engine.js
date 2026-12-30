// Motor del juego: física y reglas. No toca el DOM, así se puede probar con Node.
import { endlessRow, buildLevel } from './levels.js';

export const COLS = 7, ROWS = 10, CELL = 100;
export const W = COLS * CELL, H = ROWS * CELL;
export const R = 12;
export const LAUNCH_Y = H - R;
export const MIN_ANGLE = 0.16;
const SPEED = 1400, STEP = 1 / 240, FIRE_GAP = 0.045, FIRE_MAX = 2, RETURN_SPEED = 3200;
const DANGER_ROW = ROWS - 1;

export const CHEST_COINS = 5;

// Tipos de celda: b ladrillo, x bomba, k cofre, + bola extra, $ moneda, h/v láser
export const isSolid = (c) => c.t === 'b' || c.t === 'x' || c.t === 'k';

export class Game {
  constructor(state) {
    Object.assign(this, state);
    this.phase = 'aim';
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
    const def = buildLevel(n);
    const g = new Game({ mode: 'level', level: n, turn: 1, balls: def.balls, launchX: W / 2, cells: [], queue: def.rows, totalHp: def.rows.flat().reduce((s, c) => s + (c.max || 0), 0), ref: def.ref, revived: false, dbl: false });
    for (let i = 0; i < 5; i++) g.shiftRows();
    g.events = [];
    return g;
  }

  // Solo se guarda entre tiros, cuando el tablero está quieto.
  snapshot() {
    const { mode, level, turn, balls, launchX, ref, revived, dbl, totalHp } = this;
    return JSON.parse(JSON.stringify({ mode, level, turn, balls, launchX, ref, revived, dbl, totalHp, cells: this.cells, queue: this.queue }));
  }

  index() {
    this.grid = new Array(COLS * ROWS).fill(null);
    for (const c of this.cells) this.grid[c.r * COLS + c.c] = c;
  }

  bricksLeft() { return this.cells.some(isSolid); }
  queuedBricks() { return this.queue.some((row) => row.some(isSolid)); }

  // Parte del nivel ya destruida, de 0 a 1.
  progress() {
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
    this.gained = 0; this.coins = 0;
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
      if (isSolid(o) && o.hp > 0 && (cell.t === 'h' ? o.r === cell.r : o.c === cell.c)) this.damage(o, 1);
    }
  }

  collect(cell) {
    if (cell.t === '+') this.gained++; else this.coins++;
    this.events.push({ type: cell.t === '+' ? 'ball' : 'coin', cell });
  }

  remove(cell) {
    this.grid[cell.r * COLS + cell.c] = null;
    this.cells.splice(this.cells.indexOf(cell), 1);
  }

  damage(cell, n) {
    if (cell.hp <= 0) return;
    cell.hp -= n;
    if (cell.hp > 0) { this.events.push({ type: 'hit', cell }); return; }
    this.remove(cell);
    this.events.push({ type: 'break', cell });
    if (cell.t === 'k') { this.coins += CHEST_COINS; this.events.push({ type: 'chest', cell }); }
    if (cell.t !== 'x') return;
    this.events.push({ type: 'boom', cell });
    for (const o of [...this.cells]) {
      if (isSolid(o) && Math.abs(o.r - cell.r) <= 1 && Math.abs(o.c - cell.c) <= 1) this.damage(o, cell.max);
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
    else {
      this.phase = 'aim';
      this.turn++;
      let n = 0;
      do { this.shiftRows(); n++; } while (!this.bricksLeft() && n < 4 && (this.mode === 'endless' || this.queuedBricks()));
      this.events.push({ type: 'shift', rows: n });
      if (this.cells.some((c) => isSolid(c) && c.r >= DANGER_ROW)) this.phase = 'over';
    }
    this.balls += this.gained || 0;
    this.events.push({ type: 'turn', coins: this.coins || 0, gained: this.gained || 0 });
    this.gained = this.coins = 0;
  }

  shiftRows() {
    for (const c of this.cells) c.r++;
    // Lo que no recogiste a tiempo se recoge solo al tocar el suelo.
    for (const c of this.cells.filter((c) => !isSolid(c) && c.r >= DANGER_ROW)) {
      if (c.t === '+' || c.t === '$') { this.gained ??= 0; this.coins ??= 0; this.collect(c); }
      this.cells.splice(this.cells.indexOf(c), 1);
    }
    let row;
    if (this.mode === 'endless') {
      row = endlessRow(this.turn);
      this.ref = Math.max(4, this.turn * 2);
    } else row = this.queue.shift() || [];
    for (const c of row) this.cells.push({ ...c, r: 1 });
    this.index();
  }

  // ---------- Ayudas ----------
  zap() {
    if (this.phase !== 'aim' || !this.bricksLeft()) return 0;
    let coins = 0;
    const low = Math.max(...this.cells.filter(isSolid).map((c) => c.r));
    for (const c of this.cells.filter((c) => isSolid(c) && c.r === low)) {
      this.remove(c);
      this.events.push({ type: 'break', cell: c });
      if (c.t === 'k') { coins += CHEST_COINS; this.events.push({ type: 'chest', cell: c }); }
    }
    this.events.push({ type: 'zap', row: low });
    if (!this.bricksLeft()) this.settle();
    return coins;
  }

  revive() {
    if (this.phase !== 'over' || this.revived) return false;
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
