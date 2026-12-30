// Al levantar el dedo, el punto de contacto suele moverse un poco y estropea el tiro.
// Guarda los últimos ángulos y usa el que había justo antes de soltar.
const LIFT_MS = 60, SLIP = 0.07;

export class AimTracker {
  constructor() { this.list = []; }
  reset() { this.list = []; }
  add(angle, t) {
    this.list.push({ angle, t });
    while (this.list.length > 2 && this.list[1].t < t - 250) this.list.shift();
  }

  release(t) {
    const last = this.list.at(-1);
    if (!last || last.angle === null) return null;
    const steady = this.list.findLast((s) => s.t <= t - LIFT_MS);
    // Un movimiento grande es intencional; uno pequeño es el temblor al soltar.
    return steady && steady.angle !== null && Math.abs(steady.angle - last.angle) < SLIP ? steady.angle : last.angle;
  }
}
