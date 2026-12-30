// Sonidos generados al vuelo: no hay archivos de audio que descargar.
let ctx = null, master = null, enabled = true, lastHit = 0;
export const setSound = (on) => { enabled = on; };

// iOS solo permite sonido después de un toque, y lo corta al salir de la app.
export function unlock() {
  if (!enabled) return;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}

function tone(freq, dur, { type = 'sine', vol = 0.3, to = freq, delay = 0 } = {}) {
  if (!enabled || !ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
const seq = (notes, gap, opt) => notes.forEach((f, i) => tone(f, 0.22, { ...opt, delay: i * gap }));

export const sfx = {
  hit(heat) { const n = performance.now(); if (n - lastHit < 35) return; lastHit = n; tone(520 + 380 * (1 - heat), 0.06, { type: 'triangle', vol: 0.16 }); },
  break(combo) { tone(330 * 2 ** (Math.min(combo, 18) / 12), 0.16, { type: 'square', vol: 0.1, to: 660 * 2 ** (Math.min(combo, 18) / 12) }); },
  boom() { tone(160, 0.4, { type: 'sawtooth', vol: 0.35, to: 40 }); },
  coin() { seq([988, 1319], 0.06, { vol: 0.2 }); },
  ball() { tone(600, 0.14, { vol: 0.25, to: 1000 }); },
  laser() { tone(1400, 0.1, { type: 'sawtooth', vol: 0.06, to: 500 }); },
  shoot() { tone(260, 0.12, { type: 'triangle', vol: 0.3, to: 520 }); },
  tap() { tone(440, 0.05, { vol: 0.15 }); },
  win() { seq([523, 659, 784, 1047], 0.1, { type: 'triangle', vol: 0.3 }); },
  lose() { seq([392, 330, 262], 0.15, { type: 'triangle', vol: 0.3 }); },
};
