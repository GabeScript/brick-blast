// Dibujo del tablero en canvas, con partículas y animaciones.
import { W, H, CELL, R, LAUNCH_Y, COLS, ROWS, isSolid } from './engine.js';

import { PALETTE, DARK_COLORS } from './pictures.js';

const HEAT = ['#48d1b5', '#93d94e', '#ffd43b', '#ffa133', '#ff6b57', '#ee4f8f'];
const INK = '#13202b', FONT = 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", system-ui, sans-serif';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2;
const RAINBOW = Array.from({ length: 30 }, (_, i) => `hsl(${i * 12} 95% 68%)`);
const mix = (hex, to, k) => {
  const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
  return `rgb(${[16, 8, 0].map((s) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k)).join()})`;
};

export class Renderer {
  constructor(canvas) {
    this.cv = canvas; this.cx = canvas.getContext('2d');
    this.reset();
  }

  reset() { this.bits = []; this.pops = []; this.beams = []; this.shake = 0; this.drop = 0; this.pulse = new Map(); this.t = 0; this.banner = null; this.look = [0, 1]; }

  resize(boxW, boxH) {
    const s = Math.max(0.1, Math.min(boxW / W, boxH / H)), dpr = Math.min(devicePixelRatio || 1, 3);
    this.scale = s;
    this.cv.style.width = `${W * s}px`; this.cv.style.height = `${H * s}px`;
    this.cv.width = Math.round(W * s * dpr); this.cv.height = Math.round(H * s * dpr);
    this.k = this.cv.width / W;
    this.sprites = new Map();
  }

  heat(cell, ref) { return Math.min(1, cell.hp / ref); }
  color(h) { return HEAT[Math.min(HEAT.length - 1, Math.floor(h * HEAT.length))]; }

  // Cada ladrillo se dibuja una vez por color y luego se copia: mucho más rápido.
  sprite(color, kind) {
    const key = color + kind;
    if (this.sprites.has(key)) return this.sprites.get(key);
    const c = document.createElement('canvas'), n = Math.ceil(CELL * this.k);
    c.width = c.height = n;
    const x = c.getContext('2d'); x.scale(n / CELL, n / CELL);
    x.fillStyle = mix(color, '#0b1a26', 0.38); x.beginPath(); x.roundRect(4, 4, 92, 92, 18); x.fill();
    x.fillStyle = color; x.beginPath(); x.roundRect(4, 4, 92, 83, 18); x.fill();
    x.fillStyle = mix(color, '#ffffff', 0.35); x.beginPath(); x.roundRect(14, 10, 72, 7, 4); x.fill();
    if (kind === 'k') {
      x.fillStyle = '#ffd43b'; x.fillRect(4, 19, 92, 7); x.fillRect(4, 74, 92, 7); x.fillRect(20, 4, 9, 83); x.fillRect(71, 4, 9, 83);
      x.fillStyle = INK; x.beginPath(); x.roundRect(12, 27, 76, 46, 12); x.fill();
      x.fillStyle = '#fff4d6'; x.beginPath(); x.arc(50, 79, 8, 0, TAU); x.fill();
    }
    if (kind === 'x') {
      x.fillStyle = INK; x.beginPath(); x.roundRect(13, 22, 74, 56, 14); x.fill();
      x.strokeStyle = INK; x.lineWidth = 6; x.lineCap = 'round';
      x.beginPath(); x.moveTo(70, 24); x.quadraticCurveTo(76, 10, 86, 14); x.stroke();
      x.fillStyle = '#fff4d6'; x.beginPath(); x.arc(86, 14, 6, 0, TAU); x.fill();
    }
    this.sprites.set(key, c);
    return c;
  }

  burst(cell, ref, n = 10) {
    const x = (cell.c + (cell.w || 1) / 2) * CELL, y = (cell.r + (cell.h || 1) / 2) * CELL, color = PALETTE[cell.p] || this.color(Math.min(1, cell.max / ref));
    if (calm.matches) n = 3;
    for (let i = 0; i < n && this.bits.length < 260; i++) {
      const a = Math.random() * TAU, v = 120 + Math.random() * 420;
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, s: 8 + Math.random() * 16, a, w: (Math.random() - 0.5) * 14, life: 0.7, color });
    }
  }

  // Demostración para quien juega por primera vez: un dedo que apunta de lado a lado.
  demo(game) {
    const x = this.cx, a = Math.PI / 2 + 0.55 * Math.sin(this.t * 1.5), d = 330;
    const px = game.launchX + Math.cos(a) * d, py = LAUNCH_Y - Math.sin(a) * d;
    x.fillStyle = '#fff4d6';
    game.preview(a).forEach(([u, v], i, all) => { x.globalAlpha = 0.6 - 0.45 * i / all.length; x.beginPath(); x.arc(u, v, 5.5, 0, TAU); x.fill(); });
    x.globalAlpha = 0.25; x.beginPath(); x.arc(px, py, 44 + 5 * Math.sin(this.t * 5), 0, TAU); x.fill();
    x.globalAlpha = 0.9; x.beginPath(); x.arc(px, py, 25, 0, TAU); x.fill(); x.globalAlpha = 1;
  }

  // Nada se mueve salvo el brillo de los objetos: se puede dibujar más despacio.
  get still() { return !this.drop && this.shake < 0.05 && !this.bits.length && !this.pops.length && !this.beams.length && !this.pulse.size && !this.banner; }

  announce(title, sub) { this.banner = { title, sub, life: 1.7, full: 1.7 }; }

  party() {
    const n = calm.matches ? 12 : 90;
    for (let i = 0; i < n; i++) {
      const side = i % 2;
      this.bits.push({ x: side ? W : 0, y: H * 0.6, vx: (side ? -1 : 1) * (150 + Math.random() * 650), vy: -500 - Math.random() * 900, s: 10 + Math.random() * 14, a: Math.random() * TAU, w: (Math.random() - 0.5) * 16, life: 1.6 + Math.random() * 0.6, color: HEAT[i % HEAT.length] });
    }
  }

  pop(cell, text, color = '#fff4d6') { this.pops.push({ x: (cell.c + (cell.w || 1) / 2) * CELL, y: (cell.r + (cell.h || 1) / 2) * CELL, text, color, life: 0.8 }); }
  beam(cell) { if (this.beams.length < 24) this.beams.push({ t: cell.t, r: cell.r, c: cell.c, life: 0.18 }); }
  hit(cell) { this.pulse.set(cell, 1); }
  bump(n) { if (!calm.matches) this.shake = Math.min(14, this.shake + n); }

  // Estela de una bola: pts va de la posición más vieja a la más nueva.
  static trail(x, kind, pts, color) {
    const n = pts.length;
    if (n < 2 || kind === 'nada') return;
    if (kind === 'linea') {
      x.strokeStyle = color; x.lineCap = 'round';
      for (let i = 1; i < n; i++) { x.globalAlpha = 0.45 * i / n; x.lineWidth = R * 1.5 * i / n; x.beginPath(); x.moveTo(...pts[i - 1]); x.lineTo(...pts[i]); x.stroke(); }
    } else {
      x.fillStyle = color;
      pts.forEach(([a, b], i) => {
        const k = (i + 1) / n;
        if (kind === 'cometa') { x.globalAlpha = 0.4 * k; x.beginPath(); x.arc(a, b, R * k, 0, TAU); x.fill(); }
        else { x.globalAlpha = k; const s = 3 + 5 * k, w = 9 * (1 - k); x.fillRect(a + w * Math.sin(i * 7.3 + a) - s / 2, b + w * Math.cos(i * 5.1 + b) - s / 2, s, s); }
      });
    }
    x.globalAlpha = 1;
  }

  draw(game, dt, aim, skin, trail = 'nada') {
    const x = this.cx;
    this.t += dt;
    this.drop = Math.abs(this.drop) < 0.005 ? 0 : this.drop * Math.exp(-dt * 13);
    this.shake *= Math.exp(-dt * 12);
    const sx = (Math.random() - 0.5) * this.shake, sy = (Math.random() - 0.5) * this.shake;
    x.setTransform(this.k, 0, 0, this.k, 0, 0);
    x.clearRect(0, 0, W + 5, H + 5);
    x.fillStyle = 'rgba(255,255,255,.035)';
    for (let r = 0; r < ROWS; r++) for (let c = r % 2; c < COLS; c += 2) x.fillRect(c * CELL, r * CELL, CELL, CELL);
    x.translate(sx, sy);

    const low = game.cells.reduce((m, c) => (isSolid(c) ? Math.max(m, c.r) : m), 0);
    if (low >= ROWS - 3) {
      const a = (low >= ROWS - 2 ? 0.2 : 0.09) * (0.7 + 0.3 * Math.sin(this.t * 5));
      const g = x.createLinearGradient(0, H - 260, 0, H);
      g.addColorStop(0, 'rgba(255,84,87,0)'); g.addColorStop(1, `rgba(255,84,87,${a})`);
      x.fillStyle = g; x.fillRect(0, H - 260, W, 260);
    }
    x.fillStyle = low >= ROWS - 2 ? '#ff6b57' : 'rgba(255,244,214,.25)';
    for (let i = 0; i < W; i += 28) x.fillRect(i + 6, (ROWS - 1) * CELL, 14, 3);

    if (game.boss) {
      const f = game.flying[0], dx = (f ? f.x : game.launchX) - 350, dy = (f ? f.y : LAUNCH_Y) - 174, d = Math.hypot(dx, dy) || 1;
      this.look = [this.look[0] + (dx / d - this.look[0]) * 0.15, this.look[1] + (dy / d - this.look[1]) * 0.15];
    }
    if (game.slow && game.phase === 'aim') {
      x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = `700 25px ${FONT}`; x.fillStyle = game.drops ? '#ffb3a6' : '#8fe6d3';
      x.fillText(game.drops ? '↓ Baja tras este tiro' : 'Este tiro no baja', 12, (ROWS - 1) * CELL + 28);
    }
    x.save(); x.beginPath(); x.rect(-20, 0, W + 40, H); x.clip();
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const c of game.cells) {
      if (c.t === 'B') continue;
      const px = c.c * CELL, py = (c.r - this.drop) * CELL;
      if (isSolid(c)) this.brick(c, px, py, game.ref, dt); else this.item(c, px + 50, py + 50);
    }
    x.restore();
    if (game.boss) { this.boss(game.boss, game.level, dt); if (game.attack) this.warning(game); }

    for (const b of this.beams) {
      x.globalAlpha = Math.max(0, b.life / 0.18); x.fillStyle = '#fff4d6';
      if (b.t === 'h') x.fillRect(0, (b.r + 0.5) * CELL - 5, W, 10); else x.fillRect((b.c + 0.5) * CELL - 5, 0, 10, H);
      b.life -= dt;
    }
    x.globalAlpha = 1;
    this.beams = this.beams.filter((b) => b.life > 0);

    const col = skin === 'rainbow' ? `hsl(${this.t * 90 % 360} 95% 68%)` : skin;
    if (aim && game.phase === 'aim') {
      x.fillStyle = col;
      game.preview(aim).forEach(([a, b], i, all) => { x.globalAlpha = 0.9 - 0.7 * i / all.length; x.beginPath(); x.arc(a, b, 5.5, 0, TAU); x.fill(); });
      x.globalAlpha = 1;
    }
    const hue = (i) => (skin === 'rainbow' ? RAINBOW[(i * 2 + Math.floor(this.t * 7.5)) % 30] : skin);
    // Solo las primeras 60 bolas llevan estela, para que siga fluido.
    if (trail !== 'nada') game.flying.slice(0, 60).forEach((b, i) => {
      const p = b.trail ||= [];
      p.push([b.x, b.y]); if (p.length > 9) p.shift();
      if (!b.back) Renderer.trail(x, trail, p, hue(i));
    });
    game.flying.forEach((b, i) => {
      x.fillStyle = hue(i);
      x.beginPath(); x.arc(b.x, b.y, R, 0, TAU); x.fill();
    });
    const wait = game.phase === 'fly' ? game.toFire : game.balls * (game.dbl ? 2 : 1);
    if (wait > 0) {
      x.fillStyle = col; x.beginPath(); x.arc(game.launchX, LAUNCH_Y, R + 2, 0, TAU); x.fill();
      x.font = `800 30px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(`×${wait}`, game.launchX + (game.launchX > W / 2 ? -60 : 60), LAUNCH_Y - 6);
    }

    for (const p of this.bits) {
      p.vy += 1500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.w * dt; p.life -= dt;
      x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      x.fillStyle = p.color; x.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); x.restore();
    }
    this.bits = this.bits.filter((p) => p.life > 0);
    x.font = `900 38px ${FONT}`; x.textAlign = 'center';
    for (const p of this.pops) { x.globalAlpha = Math.max(0, Math.min(1, p.life * 2)); x.fillStyle = p.color; x.fillText(p.text, p.x, p.y - (0.8 - p.life) * 90); p.life -= dt; }
    if (this.banner) {
      const b = this.banner;
      x.globalAlpha = Math.max(0, Math.min(1, b.life * 3, (b.full - b.life) * 8));
      x.fillStyle = 'rgba(11,26,38,.82)'; x.fillRect(0, H * 0.62, W, 118);
      x.fillStyle = '#ffd43b'; x.font = `900 46px ${FONT}`; x.fillText(b.title, W / 2, H * 0.62 + 42);
      x.fillStyle = '#fff4d6'; x.font = `700 27px ${FONT}`; x.fillText(b.sub, W / 2, H * 0.62 + 88);
      b.life -= dt; if (b.life <= 0) this.banner = null;
    }
    x.globalAlpha = 1;
    this.pops = this.pops.filter((p) => p.life > 0);
  }

  brick(c, px, py, ref, dt) {
    const x = this.cx, p = this.pulse.get(c) || 0;
    const s = 1 - 0.07 * p;
    x.save(); x.translate(px + 50, py + 50); x.scale(s, s);
    x.drawImage(this.sprite(c.t === 'k' ? '#9a5a2c' : PALETTE[c.p] || this.color(this.heat(c, ref)), c.t), -50, -50, CELL, CELL);
    if (p) {
      x.globalAlpha = p * 0.4; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-46, -46, 92, 92, 18); x.fill(); x.globalAlpha = 1;
      const n = p - dt * 9; if (n > 0) this.pulse.set(c, n); else this.pulse.delete(c);
    }
    const len = String(c.hp).length;
    x.font = `800 ${len > 3 ? 28 : len > 2 ? 36 : 42}px ${FONT}`;
    x.fillStyle = c.t === 'b' && c.p !== DARK_COLORS ? INK : '#fff4d6';
    x.fillText(c.hp, 0, 1);
    x.restore();
  }

  // Aviso del ataque, en la fila libre que hay sobre el jefe.
  warning(game) {
    const x = this.cx, need = game.attackNeed, hit = game.phase === 'fly' ? game.bossHit : 0, ok = hit >= need;
    const name = { avalancha: 'Prepara: avalancha', escudo: 'Prepara: escudo', cura: 'Prepara: curación' }[game.attack];
    x.fillStyle = 'rgba(11,26,38,.85)'; x.beginPath(); x.roundRect(120, 8, 460, 82, 20); x.fill();
    x.save(); x.beginPath(); x.roundRect(120, 8, 460, 82, 20); x.clip();
    x.fillStyle = ok ? 'rgba(72,209,181,.45)' : 'rgba(255,107,87,.4)'; x.fillRect(120, 8, 460 * Math.min(1, hit / need), 82); x.restore();
    x.lineWidth = 4; x.strokeStyle = ok ? '#48d1b5' : '#ff6b57'; x.beginPath(); x.roundRect(120, 8, 460, 82, 20); x.stroke();
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = ok ? '#48d1b5' : '#ffd43b'; x.font = `900 32px ${FONT}`; x.fillText(ok ? '¡Ataque evitado!' : name, 350, 34);
    x.fillStyle = '#fff4d6'; x.font = `700 25px ${FONT}`; x.fillText(ok ? 'Sigue golpeando' : hit ? `Faltan ${need - hit} golpes` : `Dale ${need} golpes para evitarlo`, 350, 68);
  }

  boss(b, level, dt) {
    const x = this.cx, p = this.pulse.get(b) || 0, k = b.hp / b.max;
    const color = HEAT[(4 + level / 10) % HEAT.length], dark = mix(color, '#0b1a26', 0.45);
    x.save(); x.translate((b.c + 1.5) * CELL, (b.r + 1) * CELL + 3 * Math.sin(this.t * 2.5) * (calm.matches ? 0 : 1)); x.scale(1 - 0.03 * p, 1 - 0.03 * p);
    x.fillStyle = dark; x.beginPath(); x.roundRect(-146, -94, 292, 188, 34); x.fill();
    x.fillStyle = color; x.beginPath(); x.roundRect(-146, -94, 292, 172, 34); x.fill();
    x.fillStyle = mix(color, '#ffffff', 0.35); x.beginPath(); x.roundRect(-116, -84, 232, 8, 4); x.fill();
    // Ojos: siguen a la primera bola y se enfadan al perder vida.
    for (const s of [-1, 1]) {
      x.fillStyle = '#fff4d6'; x.beginPath(); x.arc(s * 66, -26, 30, 0, TAU); x.fill();
      x.fillStyle = INK; x.beginPath(); x.arc(s * 66 + this.look[0] * 11, -26 + this.look[1] * 11, 13, 0, TAU); x.fill();
      x.strokeStyle = INK; x.lineWidth = 11; x.lineCap = 'round'; const a = 8 + 14 * (1 - k);
      x.beginPath(); x.moveTo(s * 100, -62 - a / 2); x.lineTo(s * 34, -56 + a / 2); x.stroke();
    }
    x.fillStyle = INK; x.beginPath(); x.roundRect(-112, 20, 224, 46, 16); x.fill();
    x.fillStyle = dark; x.beginPath(); x.roundRect(-106, 26, 212, 34, 11); x.fill();
    x.fillStyle = color; x.beginPath(); x.roundRect(-106, 26, Math.max(12, 212 * k), 34, 11); x.fill();
    x.fillStyle = '#fff4d6'; x.strokeStyle = INK; x.lineWidth = 7; x.lineJoin = 'round'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 34px ${FONT}`;
    x.strokeText(b.hp, 0, 44); x.fillText(b.hp, 0, 44);
    if (b.shield > 0) {
      x.strokeStyle = '#6cc8ff'; x.lineWidth = 8 + 2 * Math.sin(this.t * 6); x.beginPath(); x.roundRect(-150, -98, 300, 194, 38); x.stroke();
      x.fillStyle = 'rgba(108,200,255,.16)'; x.fill();
      x.fillStyle = '#6cc8ff'; x.beginPath(); x.roundRect(-52, -104, 104, 40, 20); x.fill();
      x.fillStyle = INK; x.font = `900 28px ${FONT}`; x.fillText(b.shield, 0, -83);
    }
    if (p) { x.globalAlpha = p * 0.2; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-146, -94, 292, 188, 34); x.fill(); const n = p - dt * 9; if (n > 0) this.pulse.set(b, n); else this.pulse.delete(b); }
    x.restore();
  }

  item(c, px, py) {
    const x = this.cx, r = 26 + 2 * Math.sin(this.t * 4 + c.c);
    x.lineWidth = 5; x.lineCap = x.lineJoin = 'round';
    x.beginPath(); x.arc(px, py, r, 0, TAU);
    if (c.t === '$') {
      x.fillStyle = '#ffc53d'; x.fill(); x.strokeStyle = '#d98e04'; x.stroke();
      x.fillStyle = '#d98e04'; x.beginPath(); x.roundRect(px - 5, py - 12, 10, 24, 4); x.fill();
    } else if (c.t === '+') {
      x.strokeStyle = '#fff4d6'; x.stroke();
      x.fillStyle = '#fff4d6'; x.font = `900 28px ${FONT}`; x.fillText('+1', px, py + 1);
    } else {
      x.fillStyle = c.used ? '#6cc8ff' : '#2b6d99'; x.fill();
      x.strokeStyle = '#eaf7ff';
      x.save(); x.translate(px, py); if (c.t === 'v') x.rotate(Math.PI / 2);
      x.beginPath(); x.moveTo(-15, 0); x.lineTo(15, 0); x.moveTo(-8, -7); x.lineTo(-15, 0); x.lineTo(-8, 7); x.moveTo(8, -7); x.lineTo(15, 0); x.lineTo(8, 7); x.stroke();
      x.restore();
    }
  }
}
