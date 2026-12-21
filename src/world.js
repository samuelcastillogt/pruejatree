import * as THREE from 'three';
import { COLS, ROWS, TILE, ROOM_W, ROOM_H } from './constants.js';
import { PAL, drawTile, drawArt, toTexture, hash, FLAGSTONE } from './sprites.js';
import { drawText } from './font.js';

// Tiles que bloquean el paso
export const SOLID = new Set(['X', 'T', 'R', 'B', 'W', 'M', 'G', 'Z', 'Q', 'H', 'L', 'Y', 'N']);

// Paleta de la cripta: losas azul oscuro y muros de piedra azul fría
// (el fondo no es negro para que el pelo del niño se siga viendo)
const CRYPT_PAL = { y: 'u', e: 'U', E: 'c' };

/*
  Leyenda de tiles:
  .  suelo        F  flores (pasable)   P  puente (pasable)
  T  árbol        B  arbusto            R  roca
  W  agua         M  montaña            G  lápida
  Z  muro piedra  Q  pared de choza     H  tejado
  D  entrada (lleva a un interior)      O  salida de un interior
  L  puerta con candado                 Y  brasero
  N  bloque invisible (el mostrador del buhonero)

  Interiores: `door` (en la sala exterior) apunta al interior; `out` apunta
  de vuelta a la sala exterior. `locked` cierra una salida con candado.

  Cada sala define solo su interior (14x9); el borde se genera con
  `border` y se abren huecos automáticamente según `exits` (N S E O=W).
*/
export const ROOM_DEFS = {
  '0,0': {
    border: 'M', exits: 'SE', enemies: ['eye', 'eye', 'eye'],
    map: [
      'MMMMMMMMMMMMMM',
      'MMMM.....MMMMM',
      'MM.........MMM',
      'M.....R.......',
      'M......G......',
      'M..G.......R..',
      'MM....G..G...M',
      'MMM..........M',
      'MMMMMM..MMMMMM',
    ],
  },
  '1,0': {
    border: 'M', exits: 'SWE', enemies: ['imp', 'eye', 'eye', 'imp'],
    map: [
      'MMMMMMMMMMMMMM',
      'MMM..MMMM..MMM',
      'M............M',
      '...R......R...',
      '..............',
      '...R......R...',
      'M............M',
      'MM...R..R...MM',
      'MMMMMM..MMMMMM',
    ],
  },
  '2,0': {
    border: 'M', exits: 'W', enemies: ['eye', 'eye', 'eye', 'eye'], door: '4,1',
    map: [
      'MMMMMZZZMMMMMM',
      'M....ZDZ.....M',
      'M.G........G.M',
      '..............',
      '..G..G..G..G..',
      '..............',
      'M.G..G..G..G.M',
      'M............M',
      'MMMMMMMMMMMMMM',
    ],
  },
  '0,1': {
    border: 'T', exits: 'SEN', enemies: ['eye', 'eye', 'imp'],
    map: [
      'BB....F.F...BB',
      'B..T.......T.B',
      '..TTT.....TTT.',
      '...T.......T..',
      '..............',
      '...T.......T..',
      '..TTT.....TTT.',
      'B..T.......T.B',
      'BB....F.F...BB',
    ],
  },
  '1,1': {
    border: 'T', exits: 'NSEW', enemies: ['imp', 'imp', 'eye', 'eye'],
    map: [
      'TTTT......TTTT',
      'T............T',
      'T...R....R...T',
      '..............',
      '......RR......',
      '..............',
      'T...R....R...T',
      'T............T',
      'TTTT......TTTT',
    ],
  },
  '2,1': {
    border: 'T', exits: 'SW', enemies: ['eye', 'eye', 'imp'],
    map: [
      '........WW....',
      '...B....WW....',
      '........WW....',
      '........PP....',
      '........PP....',
      '........PP....',
      '........WW...B',
      '...B....WW....',
      '........WW....',
    ],
  },
  '0,2': {
    border: 'T', exits: 'EN', enemies: ['imp', 'imp', 'eye'],
    map: [
      'WWWW..........',
      'WWWWW.........',
      'WWWWWW...B....',
      'WWWWW.........',
      'WWWW..........',
      'WWW....B......',
      'WW............',
      'W........B....',
      'TTT..TTTTTTTTT',
    ],
  },
  '1,2': {
    border: 'T', exits: 'NWE', enemies: ['imp', 'imp'], door: '0,4',
    map: [
      'BB..........BB',
      'B.HHH........B',
      '..QDQ....T....',
      '..............',
      '......FF......',
      '..............',
      '....T....T....',
      'B............B',
      'BB..........BB',
    ],
  },
  '2,2': {
    border: 'T', exits: 'WN', enemies: ['eye', 'imp', 'imp'],
    map: [
      'TT..T.....T.TT',
      'T....T...T...T',
      '..T.....T..T.T',
      '......T......T',
      '.....T.....T.T',
      '.......T.....T',
      '..T.......T..T',
      'T.....T......T',
      'TT..T....T..TT',
    ],
  },

  /* ------------------------------ Interiores ------------------------------ */

  // Tienda del buhonero (cueva bajo la choza)
  '0,4': {
    area: 'TIENDA', border: 'M', exits: 'S', out: '1,2', enemies: [], shop: true,
    text: ['TRAE ALMAS, NIÑO,', 'Y TE DARE PODER.'],
    map: [
      '..............',
      '..............',
      '...Y..NN..Y...',
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
    ],
  },

  // Cripta: entrada, cámara de la llave y guarida del jefe
  '4,1': {
    area: 'CRIPTA', border: 'Z', exits: 'NES', out: '2,0', locked: 'N', pal: CRYPT_PAL, floor: true,
    enemies: ['imp', 'imp'],
    map: [
      '..............',
      '.R..........R.',
      '..............',
      '...Y......Y...',
      '..............',
      '...Y......Y...',
      '..............',
      '.R..........R.',
      '..............',
    ],
  },
  '5,1': {
    area: 'CRIPTA', border: 'Z', exits: 'W', pal: CRYPT_PAL, floor: true, reward: 'key',
    enemies: ['eye', 'eye', 'imp', 'imp'],
    map: [
      '..............',
      '..F........F..',
      '....R....R....',
      '..............',
      '..............',
      '..............',
      '....R....R....',
      '..F........F..',
      '..............',
    ],
  },
  '4,0': {
    area: 'CRIPTA', border: 'Z', exits: 'S', pal: CRYPT_PAL, floor: true, boss: true, enemies: [],
    map: [
      'Y............Y',
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      'Y............Y',
    ],
  },
};

export const WORLD_W = 3;
export const WORLD_H = 3;
export const START = { rx: 1, ry: 2, x: 1 * ROOM_W + 7 * TILE + 8, y: 2 * ROOM_H + 6 * TILE };

function buildTiles(def) {
  const t = [];
  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) {
      const edge = r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1;
      // Los árboles del borde usan la variante oscura (muro de bosque)
      const border = def.border === 'T' ? 'X' : def.border;
      row.push(edge ? border : (def.map[r - 1] || '')[c - 1] || '.');
    }
    t.push(row);
  }
  // Huecos de salida (y el tile interior contiguo, para que nunca queden tapados)
  const ex = def.exits.replace('O', 'W');
  for (const c of [7, 8]) {
    if (ex.includes('N')) t[0][c] = t[1][c] = '.';
    if (ex.includes('S')) t[ROWS - 1][c] = t[ROWS - 2][c] = '.';
  }
  for (const r of [4, 5, 6]) {
    if (ex.includes('W')) t[r][0] = t[r][1] = '.';
    if (ex.includes('E')) t[r][COLS - 1] = t[r][COLS - 2] = '.';
  }
  // Salida de un interior (al pisarla vuelves al exterior)
  if (def.out) t[ROWS - 1][7] = t[ROWS - 1][8] = 'O';
  // Salida cerrada con candado
  const lock = { N: [[0, 7], [0, 8]], S: [[ROWS - 1, 7], [ROWS - 1, 8]] }[def.locked];
  if (lock) for (const [r, c] of lock) t[r][c] = 'L';
  return t;
}

function buildTexture(tiles, rx, ry, frame, def) {
  const canvas = document.createElement('canvas');
  canvas.width = ROOM_W;
  canvas.height = ROOM_H;
  const ctx = canvas.getContext('2d');
  const map = def.pal || null;
  // Color de fondo común (como el "universal background color" de la NES)
  ctx.fillStyle = PAL[(map && map.y) || 'y'];
  ctx.fillRect(0, 0, ROOM_W, ROOM_H);
  const same = (r, c, ch) => {
    // Fuera de la sala se asume continuidad (el agua sigue en la sala vecina)
    if (r < 0 || c < 0 || r >= ROWS || c >= COLS) return true;
    return tiles[r][c] === ch;
  };
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const ch = tiles[r][c];
      if (ch === '.' || ch === 'N') {
        if (def.floor) {
          drawArt(ctx, FLAGSTONE, c * TILE, r * TILE, false, map);
          continue;
        }
        if (def.out) continue; // interior: suelo liso
        // Suelo: alguna mota suelta
        if (hash(c + rx * 31, r + ry * 17, 1) > 0.6) {
          const px = 2 + Math.floor(hash(c, r, 5) * 11);
          const py = 2 + Math.floor(hash(r, c, 9) * 11);
          ctx.fillStyle = PAL.d;
          ctx.fillRect(c * TILE + px, r * TILE + py, 2, 1);
          ctx.fillRect(c * TILE + px + 3, r * TILE + py + 2, 1, 1);
        }
        continue;
      }
      const nb = { n: same(r - 1, c, ch), s: same(r + 1, c, ch), w: same(r, c - 1, ch), e: same(r, c + 1, ch) };
      drawTile(ctx, ch, c * TILE, r * TILE, nb, frame, map);
    }
  }
  (def.text || []).forEach((line, i) => drawText(ctx, line, ROOM_W / 2, 20 + i * 12, 'W', 1, 'center'));
  return toTexture(canvas);
}

export class World {
  constructor(scene) {
    this.rooms = new Map();
    for (const [key, def] of Object.entries(ROOM_DEFS)) {
      const [rx, ry] = key.split(',').map(Number);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_H), new THREE.MeshBasicMaterial());
      mesh.position.set(rx * ROOM_W + ROOM_W / 2, -(ry * ROOM_H + ROOM_H / 2), 0);
      scene.add(mesh);
      this.rooms.set(key, { rx, ry, def, area: def.area || 'MUNDO', mesh, tiles: null, frames: [] });
    }
    this.reset();
    this.checkExits();
  }

  // Reconstruye todas las salas (vuelve a cerrar los candados)
  reset() {
    for (const room of this.rooms.values()) {
      room.tiles = buildTiles(room.def);
      this.redraw(room);
    }
  }

  // Dos cuadros por sala para animar el agua y el fuego
  redraw(room) {
    room.frames.forEach((t) => t.dispose());
    room.frames = [0, 1].map((f) => buildTexture(room.tiles, room.rx, room.ry, f, room.def));
    room.mesh.material.map = room.frames[0];
    room.mesh.material.needsUpdate = true;
  }

  // Abre los candados de una sala
  unlock(rx, ry) {
    const room = this.room(rx, ry);
    room.tiles = room.tiles.map((row) => row.map((ch) => (ch === 'L' ? '.' : ch)));
    this.redraw(room);
  }

  // Primera posición (columna, fila) de un tile en una sala
  find(rx, ry, ch) {
    const { tiles } = this.room(rx, ry);
    for (let r = 0; r < ROWS; r++) {
      const c = tiles[r].indexOf(ch);
      if (c >= 0) return { c, r };
    }
    return null;
  }

  // Anima el agua alternando los cuadros
  update(time) {
    const f = Math.abs(Math.floor(time * 2.5)) % 2;
    for (const room of this.rooms.values()) {
      const map = room.frames[f];
      if (map && room.mesh.material.map !== map) room.mesh.material.map = map;
    }
  }

  room(rx, ry) {
    return this.rooms.get(`${rx},${ry}`);
  }

  checkExits() {
    const opp = { N: ['S', 0, -1], S: ['N', 0, 1], E: ['W', 1, 0], W: ['E', -1, 0] };
    for (const { rx, ry, def } of this.rooms.values()) {
      for (const d of def.exits) {
        if (d === 'S' && def.out) continue;
        const [o, dx, dy] = opp[d];
        const n = this.room(rx + dx, ry + dy);
        if (!n || !n.def.exits.includes(o)) console.warn(`Salida ${d} de ${rx},${ry} no tiene pareja`);
      }
    }
  }

  tileAt(gx, gy) {
    const rx = Math.floor(gx / COLS);
    const ry = Math.floor(gy / ROWS);
    const room = this.room(rx, ry);
    if (!room) return 'M';
    return room.tiles[gy - ry * ROWS][gx - rx * COLS];
  }

  // ¿El rectángulo (en píxeles de mundo) toca algo sólido o sale de `bounds`?
  rectSolid(rect, bounds) {
    if (bounds && (rect.x < bounds.x || rect.y < bounds.y ||
        rect.x + rect.w > bounds.x + bounds.w || rect.y + rect.h > bounds.y + bounds.h)) return true;
    const x0 = Math.floor(rect.x / TILE);
    const x1 = Math.floor((rect.x + rect.w - 0.01) / TILE);
    const y0 = Math.floor(rect.y / TILE);
    const y1 = Math.floor((rect.y + rect.h - 0.01) / TILE);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (SOLID.has(this.tileAt(x, y))) return true;
      }
    }
    return false;
  }

  // Posición libre aleatoria dentro de una sala, lejos de `avoid`
  randomFloor(rx, ry, avoid) {
    const room = this.room(rx, ry);
    for (let i = 0; i < 80; i++) {
      const c = 2 + Math.floor(Math.random() * 12);
      const r = 2 + Math.floor(Math.random() * 7);
      if (SOLID.has(room.tiles[r][c])) continue;
      const x = rx * ROOM_W + c * TILE;
      const y = ry * ROOM_H + r * TILE;
      if (Math.hypot(x - avoid.x, y - avoid.y) < 64) continue;
      return { x, y };
    }
    return null;
  }
}
