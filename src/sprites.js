import * as THREE from 'three';

/*
  Paleta real de la NES (PPU 2C02). Cada letra se asigna a un índice del hardware.
  Reglas NES que respetamos:
   - Sprites: 3 colores + transparente.
   - Tiles de fondo (16x16): 3 colores + el color de fondo común (tierra muerta 'y').
*/
export const NES = {
  0x00: '#7C7C7C', 0x02: '#0000BC', 0x06: '#A81000', 0x07: '#881400', 0x08: '#503000',
  0x0B: '#005800', 0x0F: '#000000', 0x10: '#BCBCBC', 0x11: '#0078F8', 0x16: '#F83800',
  0x17: '#E45C10', 0x1A: '#00A800', 0x21: '#3CBCFC', 0x26: '#F87858', 0x27: '#FCA044',
  0x28: '#F8B800', 0x30: '#FCFCFC', 0x31: '#A4E4FC',
};

export const PAL = {
  k: NES[0x0F], // negro
  W: NES[0x30], // blanco
  E: NES[0x10], // gris claro
  e: NES[0x00], // gris
  y: NES[0x08], // tierra muerta (color de fondo común)
  d: NES[0x07], // manchas secas
  b: NES[0x07], // madera oscura
  m: NES[0x06], // sangre
  r: NES[0x16], // rojo
  p: NES[0x26], // rosa
  o: NES[0x17], // naranja
  f: NES[0x27], // piel
  s: NES[0x28], // amarillo
  u: NES[0x02], // azul oscuro
  U: NES[0x11], // azul
  c: NES[0x21], // celeste
  C: NES[0x31], // celeste pálido
  g: NES[0x1A], // verde
  G: NES[0x0B], // verde oscuro
};

export const hash = (x, y, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Sin gestión de color: los valores de la paleta llegan tal cual a la pantalla
export function toTexture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
}

// Dibuja pixel art (array de strings; cada letra es un color de PAL). `map` permite cambiar paleta.
export function drawArt(ctx, art, x, y, flipX = false, map = null) {
  for (let r = 0; r < art.length; r++) {
    const row = art[r];
    const w = row.length;
    for (let c = 0; c < w; c++) {
      let ch = row[c];
      if (map && map[ch]) ch = map[ch];
      const col = PAL[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x + (flipX ? w - 1 - c : c), y + r, 1, 1);
    }
  }
}

function artCanvas(art, flipX = false, map = null) {
  const c = makeCanvas(16, 16);
  const w = Math.max(...art.map((r) => r.length));
  drawArt(c.getContext('2d'), art, (16 - w) >> 1, (16 - art.length) >> 1, flipX, map);
  return c;
}

const artTex = (art, flipX = false, map = null) => toTexture(artCanvas(art, flipX, map));

// Convierte una función (x,y)->letra en pixel art de 16x16
function pixelArt(fn) {
  const rows = [];
  for (let y = 0; y < 16; y++) {
    let row = '';
    for (let x = 0; x < 16; x++) row += fn(x, y) || '.';
    rows.push(row);
  }
  return rows;
}

function maskArt(inside, color) {
  return pixelArt((x, y) => (inside(x, y) ? color(x, y) : null));
}

/* ----------------------------- El niño (héroe) ----------------------------- */
// 3 colores: negro (pelo/contorno), piel, blanco (pijama)

const KID_HEAD = [
  '................',
  '......kkkk......',
  '....kkkkkkkk....',
  '...kkkkkkkkkk...',
  '..kkkkkkkkkkkk..',
];
const KID_FACE = [
  '..kkkfkkkkfkkk..',
  '..kkffffffffkk..',
  '..kffkffffkffk..',
  '..kffkffffkffk..',
  '...kffffffffk...',
  '....kkffffkk....',
];
const KID_NAPE = [
  '..kkkkkkkkkkkk..',
  '..kkkkkkkkkkkk..',
  '..kkkkkkkkkkkk..',
  '..kfkkkkkkkkfk..',
  '...kfkkkkkkfk...',
  '....kkkkkkkk....',
];
const KID_BODY = [
  '...kWWWWWWWWk...',
  '..kfWWWWWWWWfk..',
  '...kWWWWWWWWk...',
];
const KID_FEET = ['....kWWk.kWWk...', '....kffk..kk....'];

const KID_SIDE_TOP = [
  '................',
  '.....kkkkk......',
  '...kkkkkkkkk....',
  '..kkkkkkkkkkk...',
  '..kkkkkkkkkkkk..',
  '..kkkkkkkfkfkk..',
  '..kkkkkffffffk..',
  '..kkkkfffkffk...',
  '...kkkffffffffk.',
  '....kkffffffkk..',
  '.....kkffffk....',
  '....kWWWWWWk....',
  '...kWWWWWWfk....',
  '...kWWWWWWWk....',
];
const KID_SIDE_FEET_A = ['...kWWk.kWWk....', '..kffk...kffk...'];
const KID_SIDE_FEET_B = ['.....kWWWk......', '.....kfffk......'];

export const HERO_DOWN = [...KID_HEAD, ...KID_FACE, ...KID_BODY, ...KID_FEET];
const HERO_UP = [...KID_HEAD, ...KID_NAPE, ...KID_BODY, ...KID_FEET];
const HERO_SIDE_A = [...KID_SIDE_TOP, ...KID_SIDE_FEET_A];
const HERO_SIDE_B = [...KID_SIDE_TOP, ...KID_SIDE_FEET_B];

// Paletas de destello al recibir daño (cambio de paleta, como en NES)
const HERO_FLASH = [null, { W: 'r', f: 'p' }, { W: 'c', k: 'u' }, { W: 'k', k: 'r' }];

const SWORD = [
  '.......kk.......',
  '......kWWk......',
  '......kWWk......',
  '......kWWk......',
  '......kWWk......',
  '......kWWk......',
  '......kWWk......',
  '......kWWk......',
  '......kWWk......',
  '....kkkkkkkk....',
  '....kssssssk....',
  '....kkkkkkkk....',
  '......kssk......',
  '......kssk......',
  '......kssk......',
  '.......kk.......',
];

/* -------------------------------- Demonios --------------------------------- */

// Diablillo: rojo con cuernos, ojos amarillos y colmillos
const IMP_A = [
  '................',
  '..kk........kk..',
  '..krk......krk..',
  '...krk....krk...',
  '...krrkkkkrrk...',
  '..krrrrrrrrrrk..',
  '..krsskrrkssrk..',
  '..krrrrrrrrrrk..',
  '...krkkkkkkrk...',
  '...krrsrrsrrk...',
  '....krrrrrrk....',
  '..kkrrrrrrrrkk..',
  '.krrkrrrrrrkrrk.',
  '.kk.krrrrrrk.kk.',
  '....krrkkrrk....',
  '...kkk....kkk...',
];
// Agachado para saltar: el cuerpo baja 1px y las piernas se abren
const IMP_B = ['................', ...IMP_A.slice(0, 13), '...krrk..krrk...', '..kkk......kkk..'];

// Ojo demoníaco con alas de murciélago (dos cuadros de aleteo)
const EYE_A = [
  '................',
  'k..............k',
  'kk............kk',
  'krk...kkkk...krk',
  'krrk.kWWWWk.krrk',
  'krrrkWWWWWWkrrrk',
  '.krrkWWrrWWkrrk.',
  '.krkWWrkkrWWkrk.',
  '..kkWWrkkrWWkk..',
  '....kWWrrWWk....',
  '....kWrWWWWk....',
  '.....kWWWWk.....',
  '......kkkk......',
  '................',
  '................',
  '................',
];
const EYE_B = [
  '................',
  '................',
  '................',
  '......kkkk......',
  '.....kWWWWk.....',
  '....kWWWWWWk....',
  '....kWWrrWWk....',
  'kk.kWWrkkrWWk.kk',
  'krrkWWrkkrWWkrrk',
  'krk.kWWrrWWk.krk',
  'kk..kWrWWWWk..kk',
  'k....kWWWWk....k',
  '......kkkk......',
  '................',
  '................',
  '................',
];

const ENEMY_FLASH = [null, { r: 'W', W: 'r', s: 'k' }, { r: 'c', W: 'u', s: 'W' }];

// Humo infernal (aparición y muerte de demonios)
function poofArt(big) {
  const pts = big ? [[4, 4], [11, 4], [4, 11], [11, 11]] : [[7.5, 7.5]];
  const rad = big ? 2.6 : 4;
  const d = (x, y) => Math.min(...pts.map(([px, py]) => Math.hypot(x - px, y - py)));
  return maskArt((x, y) => d(x, y) <= rad, (x, y) => (d(x, y) <= rad - 1.5 ? 's' : 'r'));
}

/* ---------------------------------- Ítems ---------------------------------- */

export const HEART = ['.rr.rr.', 'rWrrrrr', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'];
const heartOutline = (x, y) => {
  const at = (cx, cy) => (HEART[cy] && HEART[cy][cx] && HEART[cy][cx] !== '.');
  return at(x, y) && !(at(x - 1, y) && at(x + 1, y) && at(x, y - 1) && at(x, y + 1));
};
export const HEART_EMPTY = HEART.map((row, y) => [...row].map((_, x) => (heartOutline(x, y) ? 'm' : '.')).join(''));
export const HEART_HALF = HEART.map((row, y) => [...row].map((ch, x) => (x < 4 ? ch : HEART_EMPTY[y][x])).join(''));
// Alma: llamita azul que sueltan los demonios
export const SOUL = ['...c.', '..cc.', '.cWc.', '.cWWc', 'cWWWc', 'cWWWc', '.cWc.', '..c..'];

/* ---------------------------------- Tiles ---------------------------------- */
// Cada tile: 3 colores + la tierra muerta 'y' de fondo

const DEAD_TREE = [
  'yEyyyEyyyyEyyyEy',
  'yyeyyeyyyyeyyeyy',
  'EyyeeyyEEyyeeyyE',
  'yeyyeeyeeyeeyyey',
  'yyeeyeeeeeeyeeyy',
  'yyyyeeeEeeeeyyyy',
  'yyyyyyeEeeyyyyyy',
  'yyyyyykeEeyyyyyy',
  'yyyyyykeEeyyyyyy',
  'yyyyyykeEeyyyyyy',
  'yyyyyykeEeyyyyyy',
  'yyyyykkeEeeyyyyy',
  'yyyykkeeEeeeyyyy',
  'yyykkeyeeyeekyyy',
  'yyykyyyeyyyekyyy',
  'yyyyyyyyyyyyyyyy',
];
const THORNS = [
  'yyyyyyyyyyyyyyyy',
  'yyyryyyyyyyryyyy',
  'yyyymyymyymyyyyy',
  'yryykmykmkyyyryy',
  'yykmmkmmkmmkmyyy',
  'yyymkmmkmkmmkyyy',
  'ymmkmkmmkmkmmmyy',
  'yykmmkmkmmkmkyyr',
  'ymkkmmkmmkmmkmmy',
  'yymkmkmmkmkmmkyy',
  'ykmmkmmkmmkmkmmy',
  'yymkmmkmkmmkmkyy',
  'yyykkmkkmkkmkyyy',
  'yyyyykkkkkkkyyyy',
  'yyyyyyyyyyyyyyyy',
  'yyyyyyyyyyyyyyyy',
];
const SKULL = [
  'yyyyyyyyyyyyyyyy',
  'yyyykkkkkkkkyyyy',
  'yyykWWWWWWWEkyyy',
  'yykWWWWWWWWWEkyy',
  'yykWWWWWWWWWEkyy',
  'yykWkkkWWkkkEkyy',
  'yykWkkkWWkkkEkyy',
  'yykWkkkWWkkkEkyy',
  'yykWWWWkkWWWEkyy',
  'yyykWWWkkWWEkyyy',
  'yyyykWWWWWEkyyyy',
  'yyyykWkWkWkkyyyy',
  'yyyykkWkWkWkyyyy',
  'yyyyykkkkkkyyyyy',
  'yyyyyyyyyyyyyyyy',
  'yyyyyyyyyyyyyyyy',
];
const GRAVE = [
  'yyyyyyyyyyyyyyyy',
  'yyyyykkkkkkyyyyy',
  'yyyykEEEEEEkyyyy',
  'yyykEEEeeEEEkyyy',
  'yyykEEeeeeEEkyyy',
  'yyykEEEeeEEEkyyy',
  'yyykEEEeeEEEkyyy',
  'yyykEEEEEEEekyyy',
  'yyykEEEEEEEekyyy',
  'yyykEEEEEEeekyyy',
  'yyykEEEEEEeekyyy',
  'yykkkkkkkkkkkkyy',
  'yykeeeeeeeeeekyy',
  'yykkkkkkkkkkkkyy',
  'yyyyyyyyyyyyyyyy',
  'yyyyyyyyyyyyyyyy',
];
const BONES = [
  'yyyyyyyyyyyyyyyy',
  'yyWyyyyWyyyyyyyy',
  'yyyWEEEyyyyyyyyy',
  'yyWyyyyWyyyyyyyy',
  'yyyyyyyyyyyyyyyy',
  'yyyyyyyyyyyWyWyy',
  'yyyyyyyyyyyyEyyy',
  'yyyyyyyyyyyyEyyy',
  'yyyyyyyyyyyyEyyy',
  'yyyyyyyyyyyWyWyy',
  'yyyyyyyyyyyyyyyy',
  'yyyyWWyyyyyyyyyy',
  'yyyWkkWyyyyyyyyy',
  'yyyWWWWyyyyyyyyy',
  'yyyyWWyyyyyyyyyy',
  'yyyyyyyyyyyyyyyy',
];

// Roca gris: piedras irregulares (Voronoi que se repite sin costuras)
const STONES = [[3, 3], [10, 1], [14, 7], [6, 9], [11, 12], [1, 13], [7, 15.5]];
const MOUNTAIN = pixelArt((x, y) => {
  let d1 = 1e9;
  let d2 = 1e9;
  let cx = 0;
  let cy = 0;
  for (const [px, py] of STONES) {
    for (const ox of [-16, 0, 16]) {
      for (const oy of [-16, 0, 16]) {
        const d = Math.hypot(x + 0.5 - px - ox, y + 0.5 - py - oy);
        if (d < d1) { d2 = d1; d1 = d; cx = px + ox; cy = py + oy; } else if (d < d2) d2 = d;
      }
    }
  }
  const edge = d2 - d1;
  const lit = (x + 0.5 - cx) + (y + 0.5 - cy); // < 0 arriba-izquierda (iluminado)
  if (edge < 1.1) return 'k';
  if (lit > 1 && edge < 2.6) return 'y';
  if (lit < -2.5 && edge > 2 && d1 < 3.2) return 'E';
  return 'e';
});

// Bosque cerrado del borde: el mismo árbol sobre negro, para marcar el límite de la sala
const DARK_FOREST = DEAD_TREE.map((row) => row.replace(/y/g, 'k'));

// Muro de piedra (cripta y mazmorra; en la mazmorra se tiñe de azul)
const BRICKS = pixelArt((x, y) => {
  const off = Math.floor(y / 4) % 2 ? 4 : 0;
  const bx = (x + off) % 8;
  if (y % 4 === 3 || bx === 7) return 'k';
  if (y % 4 === 0 || bx === 0) return 'E';
  return 'e';
});

// Choza del buhonero: tablones y tejado de tejas rojas
const PLANKS = pixelArt((x, y) => (x % 4 === 3 ? 'k' : x % 4 === 0 && (y * 3 + x) % 7 === 2 ? 'o' : 'b'));
const ROOF = pixelArt((x, y) => {
  const bx = (x + (Math.floor(y / 4) % 2 ? 2 : 0)) % 4;
  if (y % 4 === 3 || bx === 0) return 'k';
  return y % 4 === 0 ? 'r' : 'm';
});

// Entrada oscura con escalones que bajan
const DOORWAY = pixelArt((x, y) => (y >= 9 && y % 3 === 0 && x > 1 && x < 14 ? 'e' : 'k'));

// Puerta cerrada con candado
const LOCKED = pixelArt((x, y) => {
  if (x === 0 || x === 15 || y === 0) return 'k';
  if (x >= 6 && x <= 9 && y >= 6 && y <= 11) return (x === 7 || x === 8) && (y === 8 || y === 9) ? 'k' : 's';
  if (x >= 7 && x <= 8 && y === 5) return 's';
  return x % 5 === 2 ? 'k' : 'b';
});

// Losas de la mazmorra
const FLAGSTONE = pixelArt((x, y) => (x === 0 || y === 0 || (x === 8 && y > 8) ? 'k' : 'y'));

const TILE_ART = {
  X: DARK_FOREST, T: DEAD_TREE, B: THORNS, R: SKULL, G: GRAVE, F: BONES, M: MOUNTAIN,
  Z: BRICKS, Q: PLANKS, H: ROOF, D: DOORWAY, O: DOORWAY, L: LOCKED,
};
export { FLAGSTONE };

// Brasero con fuego (2 cuadros): cuenco gris y llamas rojas/amarillas
function brazierPixel(x, y, frame) {
  if (y === 9 && x >= 2 && x <= 13) return 'e';
  if (y === 10 && x >= 3 && x <= 12) return 'e';
  if (y === 11 && x >= 5 && x <= 10) return 'e';
  if (y >= 12 && y <= 14 && x >= 7 && x <= 8) return 'e';
  if (y === 15 && x >= 5 && x <= 10) return 'e';
  if (y >= 1 && y <= 8) {
    const sway = y < 5 ? (frame ? 1 : -1) * (5 - y) * 0.35 : 0;
    const dx = Math.abs(x + 0.5 - 8 - sway);
    const hw = (y - 1) * 0.65 + 0.6;
    if (dx > hw || hash(x, y, frame + 7) > 0.88) return 'y';
    return dx < hw - 1.6 && y > 3 ? 's' : 'r';
  }
  return 'y';
}

// Río de sangre: olas animadas (2 cuadros) y espuma rosada en las orillas
function bloodPixel(x, y, nb, frame) {
  const dist = { n: y, s: 15 - y, w: x, e: 15 - x };
  for (const side of ['n', 's', 'w', 'e']) {
    if (!nb[side] && dist[side] < 2) return dist[side] === 0 ? 'k' : (x + y) % 2 ? 'r' : 'm';
  }
  const fx = (x + frame * 3) % 16;
  const wave =
    (y === 5 && fx >= 2 && fx <= 6) || (y === 4 && fx >= 3 && fx <= 5) ||
    (y === 12 && fx >= 9 && fx <= 13) || (y === 11 && fx >= 10 && fx <= 12);
  return wave ? 'r' : 'm';
}

// Puente: tablones viejos con barandas donde termina
function bridgePixel(x, y, nb) {
  if (!nb.n && y < 2) return y === 0 ? 'k' : 'e';
  if (!nb.s && y > 13) return y === 15 ? 'k' : 'e';
  if (x % 4 === 3) return 'k';
  if (x % 4 === 0 && y % 8 === 3) return 'e';
  return 'b';
}

// Dibuja un tile en (px, py). nb = vecinos del mismo tipo {n,s,e,w}; map = cambio de paleta de la zona
export function drawTile(ctx, ch, px, py, nb, frame, map = null) {
  const art = TILE_ART[ch];
  if (art) {
    drawArt(ctx, art, px, py, false, map);
    return;
  }
  const fn = ch === 'W' ? (x, y) => bloodPixel(x, y, nb, frame)
    : ch === 'P' ? (x, y) => bridgePixel(x, y, nb)
    : ch === 'Y' ? (x, y) => brazierPixel(x, y, frame) : null;
  if (!fn) return;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const c = fn(x, y);
      ctx.fillStyle = PAL[(map && map[c]) || c];
      ctx.fillRect(px + x, py + y, 1, 1);
    }
  }
}

export function tileCanvas(ch) {
  const c = makeCanvas(16, 16);
  const ctx = c.getContext('2d');
  ctx.fillStyle = PAL.y;
  ctx.fillRect(0, 0, 16, 16);
  drawTile(ctx, ch, 0, 0, { n: true, s: true, e: true, w: true }, 0);
  return c;
}

/* --------------------------- Tienda y mazmorra ---------------------------- */

// El buhonero: encapuchado, ojos que brillan y manos huesudas
const MERCHANT = [
  '......kkkk......',
  '....kkeeeekk....',
  '...keeeeeeeek...',
  '..keeekkkkeeek..',
  '..keekkkkkkeek..',
  '..keekskkskeek..',
  '..keekkkkkkeek..',
  '..keeekkkkeeek..',
  '.keeeeekkeeeeek.',
  '.keeeeeeeeeeeek.',
  'keeeeekeekeeeeek',
  'kekeeeekkeeeekek',
  'kssk.keeeek.kssk',
  '.kk.keeeeeek.kk.',
  '...keeeeeeeek...',
  '...kkkkkkkkkk...',
];
const POTION = [
  '.kkkk.',
  '.kWWk.',
  '..kk..',
  '.kWrk.',
  'kWrrrk',
  'kWrrrk',
  'krrrrk',
  'krrrrk',
  '.kkkk.',
];
// Contenedor de corazón: corazón grande con contorno blanco
const CONTAINER = [
  '.WWW...WWW.',
  'WrrrW.WrrrW',
  'WrWrrWrrrrW',
  'WrWrrrrrrrW',
  'WrrrrrrrrrW',
  '.WrrrrrrrW.',
  '..WrrrrrW..',
  '...WrrrW...',
  '....WrW....',
  '.....W.....',
];
export const KEY = ['.sss.', 's...s', 's...s', '.sss.', '..s..', '..ss.', '..s..', '..ss.'];
const FIREBALL = [
  '..rrrr..',
  '.rsssr..',
  'rsWWssr.',
  'rsWWWsr.',
  'rssWssr.',
  '.rsssr..',
  '..rrr...',
];

// El Devorador (jefe, 32x32): se dibuja la mitad izquierda y se refleja
const BOSS_HALF = [
  'kk..............',
  'kWk.............',
  'kWWk............',
  '.kWWk...........',
  '.kWWWk..........',
  '..kWWWk...kkkkkk',
  '..kWWWWkkkrrrrrr',
  '...kWWWkrrrrrrrr',
  '....kWkrrrrrrrrr',
  '.....krrrrrrrrrr',
  '....krrkkkkrrrrr',
  '....krkWWWWkkrrr',
  '...krrkWWWkkkkrr',
  '...krrkWWWkkkkrr',
  '...krrrkWWWWkrrr',
  '...krrrrkkkkrrrr',
  '..krrrrrrrrrrrrk',
  '..krrrrrrrrrrrkr',
  '.krrrkkkkkkkkkkk',
  '.krrkWkWkWkWkWkW',
  '.krrkkWkWkWkWkWk',
  '.krrkkkkkkkkkkkk',
  '.krrkWkkWkkWkkWk',
  '.krrrkkkkkkkkkkk',
  'kkrrrrrrrrrrrrrr',
  'kWkrrrrrrrrrrrrr',
  'kWkkrrrrrrrrrrrr',
  '.kWkkrrrrrrrrrrr',
  'kWkWkkrrrrrrrrrr',
  '.k.k.kkrrrrrrrrr',
  '......kkkrrrrrrr',
  '.........kkkkkkk',
];
const BOSS = BOSS_HALF.map((row) => row + [...row].reverse().join(''));

function bigTex(art, map = null) {
  const c = makeCanvas(32, 32);
  drawArt(c.getContext('2d'), art, 0, 0, false, map);
  return toTexture(c);
}

/* -------------------------------- Texturas --------------------------------- */

const heroSet = (map) => ({
  down: [artTex(HERO_DOWN, false, map), artTex(HERO_DOWN, true, map)],
  up: [artTex(HERO_UP, false, map), artTex(HERO_UP, true, map)],
  right: [artTex(HERO_SIDE_A, false, map), artTex(HERO_SIDE_B, false, map)],
  left: [artTex(HERO_SIDE_A, true, map), artTex(HERO_SIDE_B, true, map)],
});

// TEX.hero[paleta][dir][cuadro], TEX.imp[paleta][cuadro], ...
export const TEX = {
  hero: HERO_FLASH.map(heroSet),
  sword: artTex(SWORD),
  imp: ENEMY_FLASH.map((m) => [artTex(IMP_A, false, m), artTex(IMP_B, false, m)]),
  eye: ENEMY_FLASH.map((m) => [artTex(EYE_A, false, m), artTex(EYE_B, false, m)]),
  poof: [artTex(poofArt(false)), artTex(poofArt(true))],
  heart: artTex(HEART),
  gem: artTex(SOUL),
  key: artTex(KEY),
  potion: artTex(POTION),
  container: artTex(CONTAINER),
  merchant: artTex(MERCHANT),
  fireball: [artTex(FIREBALL), artTex(FIREBALL, true)],
  boss: ENEMY_FLASH.map((m) => bigTex(BOSS, m)),
};

// Para comprobar las reglas de color en desarrollo
export const ART_FOR_CHECK = {
  sprites: {
    HERO_DOWN, HERO_UP, HERO_SIDE_A, HERO_SIDE_B, SWORD, IMP_A, IMP_B, EYE_A, EYE_B, HEART, SOUL,
    MERCHANT, POTION, CONTAINER, KEY, FIREBALL, BOSS,
  },
  tiles: { ...TILE_ART, Y0: pixelArt((x, y) => brazierPixel(x, y, 0)), Y1: pixelArt((x, y) => brazierPixel(x, y, 1)) },
};
