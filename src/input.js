import { unlockAudio } from './audio.js';

const DIR_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};
const ATTACK_KEYS = new Set(['Space', 'KeyJ', 'KeyZ', 'KeyK']);

const held = []; // teclas de dirección en orden de pulsación (la última manda)
let attack = false;
let start = false;

addEventListener('keydown', (e) => {
  unlockAudio();
  if (DIR_KEYS[e.code]) {
    e.preventDefault();
    if (!held.includes(e.code)) held.push(e.code);
  }
  if (ATTACK_KEYS.has(e.code)) {
    e.preventDefault();
    if (!e.repeat) attack = true;
  }
  if (e.code === 'Enter' && !e.repeat) start = true;
});

addEventListener('keyup', (e) => {
  const i = held.indexOf(e.code);
  if (i >= 0) held.splice(i, 1);
});

addEventListener('blur', () => { held.length = 0; });

export const input = {
  // Movimiento en 4 direcciones, como en NES
  dir() {
    const code = held[held.length - 1];
    return code ? DIR_KEYS[code] : null;
  },
  consumeAttack() {
    const a = attack;
    attack = false;
    return a;
  },
  consumeStart() {
    const s = start || attack;
    start = attack = false;
    return s;
  },
  endFrame() {
    attack = false;
    start = false;
  },
};
