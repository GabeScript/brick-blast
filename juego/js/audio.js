// Sonidos y música generados al vuelo: no hay archivos de audio que descargar.
let ctx = null, out = null, musicOut = null, noiseBuf = null, offline = false;
let soundOn = true, musicOn = false, tense = false, lastHit = 0, voices = 0;
const MAX_VOICES = 28;

function build(c) {
  ctx = c;
  // El compresor evita que sature cuando se rompen muchos ladrillos a la vez.
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 8; comp.attack.value = 0.002; comp.release.value = 0.15;
  const end = c.createGain(); end.gain.value = 0.7;
  comp.connect(end).connect(c.destination);
  out = c.createGain(); out.gain.value = 1.5; out.connect(comp);
  musicOut = c.createGain(); musicOut.gain.value = 0.16; musicOut.connect(comp);
  noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

// iOS solo permite sonido después de un toque, y lo corta al salir de la app.
export function unlock() {
  if (!soundOn && !musicOn) return;
  try {
    if (!ctx) build(new (window.AudioContext || window.webkitAudioContext)());
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    startMusic();
  } catch { ctx = null; }
}
export function setSound(on) { soundOn = on; }
export function setMusic(on) { musicOn = on; if (on) startMusic(); else stopMusic(); }
export function setTense(on) { tense = on; }
export function sleep() { stopMusic(); if (ctx?.state === 'running') ctx.suspend().catch(() => {}); }
export function wake() { if (ctx && (soundOn || musicOn)) { ctx.resume().catch(() => {}); startMusic(); } }
// Para las pruebas: dibuja el sonido en memoria en vez de reproducirlo.
export function useOffline(c) { offline = true; voices = 0; lastHit = 0; build(c); }

const ready = () => ctx && (offline || ctx.state === 'running');

function shape(node, vol, t, dur, attack, dest) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol * 0.05, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(vol * 0.03, t + dur);
  g.gain.linearRampToValueAtTime(0, t + dur + 0.015);
  node.connect(g).connect(dest);
  node.start(t); node.stop(t + dur + 0.02);
  voices++; node.onended = () => { voices--; g.disconnect(); };
}

function tone(freq, dur, { type = 'sine', vol = 0.3, to = freq, delay = 0, attack = 0.004, dest = out } = {}) {
  if (!ready() || (dest === out && (!soundOn || voices > MAX_VOICES))) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  shape(o, vol, t, dur, attack, dest);
}

function noise(dur, { vol = 0.3, from = 2000, to = from, type = 'lowpass', q = 0.8, delay = 0, attack = 0.003 } = {}) {
  if (!ready() || !soundOn || voices > MAX_VOICES) return;
  const t = ctx.currentTime + delay, n = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  n.buffer = noiseBuf; n.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  n.connect(f);
  const src = { connect: (x) => f.connect(x), start: (a) => n.start(a, Math.random() * 0.5), stop: (a) => n.stop(a), set onended(fn) { n.onended = fn; } };
  shape(src, vol, t, dur, attack, out);
}
const seq = (notes, gap, opt) => notes.forEach((f, i) => tone(f, opt.dur || 0.22, { ...opt, delay: (opt.delay || 0) + i * gap }));

// Escala pentatónica: suene lo que suene junto, nunca desafina.
const PENTA = [0, 2, 4, 7, 9];
const note = (i, root = 261.6) => root * 2 ** (Math.floor(i / 5) + PENTA[((i % 5) + 5) % 5] / 12);

export const sfx = {
  hit(heat) {
    const n = performance.now(); if (n - lastHit < 40) return; lastHit = n;
    tone(note(9 - Math.round(heat * 5) + Math.floor(Math.random() * 2)), 0.09, { type: 'triangle', vol: 0.3 });
  },
  break(combo) {
    const f = note(4 + Math.min(combo, 14));
    tone(f, 0.2, { type: 'triangle', vol: 0.4 }); tone(f * 2, 0.12, { vol: 0.12 });
    noise(0.09, { vol: 0.22, from: 3800, to: 900, type: 'bandpass' });
  },
  boom() { noise(0.55, { vol: 0.8, from: 1400, to: 60 }); tone(130, 0.45, { vol: 0.8, to: 36 }); },
  coin() { seq([1318.5, 1760], 0.07, { vol: 0.24, dur: 0.2 }); },
  chest() { noise(0.12, { vol: 0.35, from: 700, to: 250 }); seq([784, 988, 1175, 1568, 1976], 0.06, { vol: 0.25, dur: 0.26, delay: 0.05 }); },
  ball() { tone(440, 0.16, { vol: 0.35, to: 880 }); },
  laser() { tone(1500, 0.13, { type: 'sawtooth', vol: 0.16, to: 420 }); tone(2100, 0.09, { vol: 0.2, to: 900 }); },
  shoot() { tone(220, 0.14, { type: 'triangle', vol: 0.5, to: 520 }); noise(0.12, { vol: 0.14, from: 900, to: 3200, type: 'bandpass' }); },
  tap() { tone(660, 0.06, { type: 'triangle', vol: 0.32, to: 520 }); },
  buy() { seq([523, 784, 1047], 0.07, { type: 'triangle', vol: 0.35, dur: 0.24 }); seq([1568, 2093], 0.07, { vol: 0.16, dur: 0.3, delay: 0.2 }); },
  mission() { seq([659, 880, 1109], 0.09, { vol: 0.3, dur: 0.3 }); },
  shield() { tone(1250, 0.12, { type: 'square', vol: 0.12, to: 1180 }); tone(1870, 0.1, { vol: 0.25 }); },
  warn() { seq([196, 185, 196, 185], 0.13, { type: 'sawtooth', vol: 0.16, dur: 0.12 }); },
  attack() { tone(110, 0.6, { type: 'sawtooth', vol: 0.35, to: 55 }); noise(0.5, { vol: 0.45, from: 200, to: 900 }); },
  stopped() { seq([523, 698, 1047], 0.06, { type: 'square', vol: 0.11, dur: 0.18 }); },
  bossdown() { noise(0.9, { vol: 0.8, from: 2200, to: 50 }); seq([392, 311, 233, 147], 0.11, { type: 'sawtooth', vol: 0.24, dur: 0.24 }); },
  wave() { seq([392, 523, 659], 0.08, { type: 'triangle', vol: 0.35, dur: 0.24 }); },
  win(stars = 3) {
    seq([523, 659, 784, 1047], 0.1, { type: 'triangle', vol: 0.4, dur: 0.3 });
    // Una campana por estrella, al ritmo en que aparecen.
    for (let i = 0; i < stars; i++) { const d = 0.75 + i * 0.18; tone(note(12 + i * 2), 0.5, { vol: 0.32, delay: d }); tone(note(12 + i * 2) * 2.76, 0.2, { vol: 0.06, delay: d }); }
  },
  record() { seq([523, 523, 784, 1047, 1319], 0.12, { type: 'triangle', vol: 0.4, dur: 0.34 }); },
  lose() { seq([392, 330, 262, 196], 0.16, { type: 'triangle', vol: 0.4, dur: 0.32 }); },
};

// ---------- Música: cuatro acordes suaves con melodía improvisada ----------
const CHORDS = [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]];
const DARK = [[220, 261.6, 329.6], [174.6, 220, 261.6], [146.8, 174.6, 220], [164.8, 207.7, 246.9]];
let timer = 0, nextBeat = 0, beat = 0;

export function scheduleBeat(t) {
  const len = tense ? 0.3 : 0.38, bar = Math.floor(beat / 8) % 4, chord = (tense ? DARK : CHORDS)[bar], at = t - ctx.currentTime;
  if (beat % 8 === 0) for (const f of chord) tone(f, len * 8, { vol: 0.13, delay: at, attack: 0.5, dest: musicOut });
  if (beat % 4 === 0 || (tense && beat % 2 === 0)) tone(chord[0] / 2, len * 1.8, { type: 'triangle', vol: 0.42, delay: at, attack: 0.02, dest: musicOut });
  if (Math.random() < (beat % 2 ? 0.35 : 0.7)) tone(chord[Math.floor(Math.random() * 3)] * (Math.random() < 0.6 ? 2 : 4), len * 1.6, { type: 'triangle', vol: 0.2, delay: at, attack: 0.01, dest: musicOut });
  beat++;
  return len;
}
function startMusic() {
  if (!musicOn || !ctx || timer || offline) return;
  nextBeat = 0;
  timer = setInterval(() => {
    if (!ready()) return;
    if (nextBeat < ctx.currentTime) nextBeat = ctx.currentTime + 0.1;
    while (nextBeat < ctx.currentTime + 0.5) nextBeat += scheduleBeat(nextBeat);
  }, 200);
}
function stopMusic() { clearInterval(timer); timer = 0; }
