// Efectos de sonido chiptune generados con WebAudio (sin archivos)
let ctx = null;

export function unlockAudio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
}

function tone(f0, f1, dur, type = 'square', vol = 0.1, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, vol = 0.15, delay = 0, lowpass = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buf.getChannelData(0);
  // Ruido "de 8 bits": valores que se repiten en bloques
  let v = 0;
  for (let i = 0; i < data.length; i++) {
    if (i % 8 === 0) v = Math.random() * 2 - 1;
    data[i] = v;
  }
  const src = ctx.createBufferSource();
  const g = ctx.createGain();
  src.buffer = buf;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  if (lowpass) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lowpass;
    src.connect(f).connect(g);
  } else {
    src.connect(g);
  }
  g.connect(ctx.destination);
  src.start(t);
}

export function sfx(name) {
  switch (name) {
    case 'sword': tone(900, 250, 0.09, 'square', 0.06); noise(0.06, 0.04); break;
    case 'hit': tone(300, 110, 0.08, 'square', 0.1); break;
    case 'kill': noise(0.25, 0.15); tone(220, 60, 0.2, 'triangle', 0.2); break;
    case 'hurt': tone(520, 140, 0.18, 'sawtooth', 0.09); break;
    case 'gem': tone(1320, 1320, 0.06, 'square', 0.06); tone(1760, 1760, 0.1, 'square', 0.06, 0.06); break;
    case 'heart':
      [660, 880, 1100].forEach((f, i) => tone(f, f, 0.08, 'square', 0.06, i * 0.07));
      break;
    case 'die':
      [440, 370, 311, 262, 196].forEach((f, i) => tone(f, f * 0.97, 0.16, 'triangle', 0.18, i * 0.16));
      break;
    case 'start':
      // Arpegio menor, siniestro
      [147, 175, 220, 208].forEach((f, i) => tone(f, f, 0.22, 'square', 0.07, i * 0.18));
      break;
    case 'stairs':
      // Pasos que bajan (o suben) una escalera
      [330, 294, 262, 233, 208].forEach((f, i) => tone(f, f * 0.9, 0.05, 'square', 0.06, i * 0.07));
      break;
    case 'buy':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.07, 'square', 0.06, i * 0.06));
      break;
    case 'error': tone(110, 100, 0.2, 'square', 0.08); break;
    case 'key':
      [988, 1319, 988, 1319].forEach((f, i) => tone(f, f, 0.05, 'square', 0.05, i * 0.05));
      break;
    case 'door': noise(0.12, 0.15); tone(140, 70, 0.25, 'square', 0.1, 0.05); break;
    case 'reveal':
      [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.1, 'triangle', 0.14, i * 0.08));
      break;
    case 'fire': tone(180, 520, 0.12, 'sawtooth', 0.06); noise(0.1, 0.05); break;
    case 'roar':
      tone(90, 45, 0.6, 'sawtooth', 0.12);
      noise(0.5, 0.12, 0, 600);
      break;
    case 'bossdie':
      for (let i = 0; i < 6; i++) noise(0.25, 0.2, i * 0.15);
      tone(200, 30, 1.2, 'sawtooth', 0.12);
      break;
    case 'thunder':
      noise(0.15, 0.25);
      noise(1.6, 0.35, 0.08, 300);
      break;
  }
}
