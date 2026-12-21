import * as THREE from 'three';
import { SCREEN_W, SCREEN_H, ROOM_W, ROOM_H, HUD_H, TILE } from './constants.js';
import { input } from './input.js';
import { sfx } from './audio.js';
import { World, START } from './world.js';
import { Player } from './player.js';
import { Enemy } from './enemies.js';
import { Pickup, Effect, Prop, ShopItem } from './items.js';
import { Boss } from './boss.js';
import { TEX } from './sprites.js';
import { Hud } from './hud.js';
import { Overlay } from './overlay.js';
import { overlaps } from './util.js';

/* ------------------------------ Renderizado ------------------------------ */

// Colores exactos de la paleta NES: sin gestión de color ni conversiones
THREE.ColorManagement.enabled = false;
const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
document.getElementById('app').appendChild(renderer.domElement);

// 1) La escena se dibuja a 256x240 reales en un render target...
const target = new THREE.WebGLRenderTarget(SCREEN_W, SCREEN_H, {
  minFilter: THREE.NearestFilter,
  magFilter: THREE.NearestFilter,
  generateMipmaps: false,
  depthBuffer: true,
});

// 2) ...y se escala a la pantalla con un shader opcional de televisor CRT
const post = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms: {
      tScreen: { value: target.texture },
      uRes: { value: new THREE.Vector2(SCREEN_W, SCREEN_H) },
      uCrt: { value: 1 },
      uFlash: { value: 0 },
      uFade: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tScreen;
      uniform vec2 uRes;
      uniform float uCrt;
      uniform float uFlash;
      uniform float uFade;
      varying vec2 vUv;
      void main() {
        vec3 col = texture2D(tScreen, vUv).rgb;
        // Relámpago: la paleta se aclara de golpe
        col = min(vec3(1.0), col + uFlash * vec3(0.55, 0.55, 0.7));
        // Fundido a negro en 4 pasos, como al cambiar de paleta en la NES
        col *= 1.0 - floor(uFade * 4.0 + 0.5) / 4.0;
        if (uCrt > 0.5) {
          // Scanlines: cada fila de píxeles NES se oscurece en sus bordes
          float row = fract(vUv.y * uRes.y);
          float scan = 0.72 + 0.28 * sin(row * 3.14159);
          // Máscara de fósforo RGB (por columna de píxel físico)
          float m = mod(gl_FragCoord.x, 3.0);
          vec3 mask = m < 1.0 ? vec3(1.0, 0.86, 0.86) : m < 2.0 ? vec3(0.86, 1.0, 0.86) : vec3(0.86, 0.86, 1.0);
          // Viñeta suave
          vec2 c = vUv - 0.5;
          float vig = 1.0 - dot(c, c) * 1.1;
          col = col * scan * mask * vig * 1.18;
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  }),
);
const postScene = new THREE.Scene();
postScene.add(post);
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

// Escalado entero (píxeles perfectos) cuando cabe
function fit() {
  const s = Math.min(innerWidth / SCREEN_W, innerHeight / SCREEN_H);
  const scale = s >= 1 ? Math.floor(s) : s;
  renderer.setPixelRatio(devicePixelRatio);
  renderer.setSize(Math.round(SCREEN_W * scale), Math.round(SCREEN_H * scale));
}
addEventListener('resize', fit);
fit();

// Tecla C: activa/desactiva el filtro CRT
addEventListener('keydown', (e) => {
  if (e.code === 'KeyC') post.material.uniforms.uCrt.value ^= 1;
});

const scene = new THREE.Scene();
scene.background = new THREE.Color('#000');

// Cámara ortográfica: 1 unidad = 1 píxel. El mundo usa y hacia abajo; en escena se invierte.
const camera = new THREE.OrthographicCamera(-SCREEN_W / 2, SCREEN_W / 2, SCREEN_H / 2, -SCREEN_H / 2, 0.1, 100);
camera.position.z = 50;
scene.add(camera);

// Centro de cámara para una sala (deja 64px arriba para el HUD)
const camFor = (rx, ry) => ({
  x: rx * ROOM_W + ROOM_W / 2,
  y: ry * ROOM_H + ROOM_H / 2 - HUD_H / 2,
});
function setCamera({ x, y }) {
  camera.position.x = Math.round(x);
  camera.position.y = -Math.round(y);
}

/* --------------------------------- Juego --------------------------------- */

const world = new World(scene);
const player = new Player(scene);
const hud = new Hud(camera);
const overlay = new Overlay(camera);

// Artículos del buhonero: [tipo, precio, se vende una sola vez]
const SHOP_STOCK = [['potion', 3, false], ['container', 8, true], ['key', 5, true]];

const game = {
  state: 'title', // title | play | scroll | warp | dying | gameover
  world,
  player,
  scene,
  projectiles: [],
  props: [],
  shop: [],
  flags: new Set(), // compras, recompensas y jefe derrotado
  warp: null,
  rewardShown: false,
  banner: '',
  bannerT: 0,
  cooldown: 0, // evita repetir avisos (sin almas, sin llave)
  room: { rx: START.rx, ry: START.ry },
  roomBounds: null,
  enemies: [],
  pickups: [],
  effects: [],
  visited: new Set(),
  scroll: null,
  dyingT: 0,
  time: 0,
  boltT: -1, // tiempo desde el último relámpago (-1 = ninguno)
  nextBolt: 4,
};

function clearEntities() {
  for (const list of [game.enemies, game.pickups, game.effects, game.projectiles, game.props, game.shop]) {
    list.forEach((e) => e.dispose());
    list.length = 0;
  }
}

function enterRoom(rx, ry) {
  game.room = { rx, ry };
  game.visited.add(`${rx},${ry}`);
  // Los enemigos no pueden salir de su sala ni pisar el borde
  game.roomBounds = { x: rx * ROOM_W + TILE, y: ry * ROOM_H + TILE, w: ROOM_W - 2 * TILE, h: ROOM_H - 2 * TILE };
  game.rewardShown = false;
  const def = world.room(rx, ry).def;
  const ox = rx * ROOM_W;
  const oy = ry * ROOM_H;
  for (const type of def.enemies) {
    const pos = world.randomFloor(rx, ry, player);
    if (pos) game.enemies.push(new Enemy(type, pos.x, pos.y, scene));
  }
  if (def.shop) {
    game.props.push(new Prop(TEX.merchant, ox + 120, oy + 48, scene));
    SHOP_STOCK.forEach(([type, price, once], i) => {
      if (once && game.flags.has(`buy:${type}`)) return;
      game.shop.push(new ShopItem(type, price, ox + 72 + i * 48, oy + 80, scene));
    });
  }
  if (def.boss && !game.flags.has('boss')) game.enemies.push(new Boss(ox + 112, oy + 40, scene));
}

const showBanner = (text, t = 2) => {
  game.banner = text;
  game.bannerT = t;
};

// Entrar a un interior (tile D) o salir de él (tile O), con fundido a negro
function startWarp(to) {
  game.warp = { t: 0, to, moved: false };
  player.attackT = 0;
  player.kbT = 0;
  game.state = 'warp';
  sfx('stairs');
}

function warpTarget(tile) {
  const def = world.room(game.room.rx, game.room.ry).def;
  if (tile === 'D' && def.door) {
    const [rx, ry] = def.door.split(',').map(Number);
    return { rx, ry, x: rx * ROOM_W + 7 * TILE + 8, y: ry * ROOM_H + 8 * TILE, dir: 'up' };
  }
  if (tile === 'O' && def.out) {
    const [rx, ry] = def.out.split(',').map(Number);
    const d = world.find(rx, ry, 'D');
    return { rx, ry, x: rx * ROOM_W + d.c * TILE, y: ry * ROOM_H + (d.r + 1) * TILE, dir: 'down' };
  }
  return null;
}

function updateWarp(dt) {
  const w = game.warp;
  w.t += dt;
  if (!w.moved && w.t >= 0.35) {
    w.moved = true;
    clearEntities();
    Object.assign(player, { x: w.to.x, y: w.to.y, dir: w.to.dir });
    setCamera(camFor(w.to.rx, w.to.ry));
    enterRoom(w.to.rx, w.to.ry);
  }
  if (w.t >= 0.7) {
    game.warp = null;
    game.state = 'play';
  }
}

const warpFade = () => {
  if (!game.warp) return 0;
  const t = game.warp.t;
  return t < 0.35 ? t / 0.35 : Math.max(0, 1 - (t - 0.35) / 0.35);
};

// ¿Algún tile del rectángulo es `ch`?
function touchesTile(rect, ch) {
  for (let y = Math.floor(rect.y / TILE); y <= Math.floor((rect.y + rect.h - 0.01) / TILE); y++) {
    for (let x = Math.floor(rect.x / TILE); x <= Math.floor((rect.x + rect.w - 0.01) / TILE); x++) {
      if (world.tileAt(x, y) === ch) return true;
    }
  }
  return false;
}

function buy(item) {
  if (game.cooldown > 0) return;
  if (player.gems < item.price) {
    sfx('error');
    showBanner('TE FALTAN ALMAS', 1.2);
    game.cooldown = 1;
    return;
  }
  player.gems -= item.price;
  item.dead = true;
  sfx('buy');
  if (item.type === 'potion') player.hp = player.maxHp;
  if (item.type === 'container') {
    player.maxHp += 2;
    player.hp = player.maxHp;
  }
  if (item.type === 'key') player.keys++;
  if (item.type !== 'potion') game.flags.add(`buy:${item.type}`);
}

function startGame() {
  clearEntities();
  game.visited.clear();
  game.flags.clear();
  game.bannerT = 0;
  world.reset();
  player.reset(START.x, START.y);
  setCamera(camFor(START.rx, START.ry));
  enterRoom(START.rx, START.ry);
  game.state = 'play';
  sfx('start');
}

function startScroll(dx, dy) {
  clearEntities();
  const { rx, ry } = game.room;
  const nrx = rx + dx;
  const nry = ry + dy;
  let px = player.x;
  let py = player.y;
  if (dx > 0) px = nrx * ROOM_W + 4;
  if (dx < 0) px = nrx * ROOM_W + ROOM_W - 20;
  if (dy > 0) py = nry * ROOM_H;
  if (dy < 0) py = nry * ROOM_H + ROOM_H - 24;
  game.scroll = {
    t: 0,
    dur: dx ? 0.7 : 0.55,
    camFrom: camFor(rx, ry),
    camTo: camFor(nrx, nry),
    pFrom: { x: player.x, y: player.y },
    pTo: { x: px, y: py },
    to: { rx: nrx, ry: nry },
  };
  player.attackT = 0;
  player.kbT = 0;
  game.state = 'scroll';
}

function killEnemy(e) {
  e.dead = true;
  if (e.type === 'boss') {
    // Gran explosión, el contenedor de corazón y adiós a sus bolas de fuego
    for (const [dx, dy] of [[0, 0], [16, 0], [0, 16], [16, 16], [8, 8]]) {
      game.effects.push(new Effect(e.x + dx, e.y + dy, scene));
    }
    game.projectiles.forEach((p) => { p.dead = true; });
    game.pickups.push(new Pickup('container', e.x + 8, e.y + 8, scene));
    game.flags.add('boss');
    sfx('bossdie');
    showBanner('EL DEVORADOR HA CAIDO\nLA CRIPTA DESCANSA', 4);
    return;
  }
  game.effects.push(new Effect(e.x, e.y, scene));
  const r = Math.random();
  if (r < 0.35) game.pickups.push(new Pickup('gem', e.x, e.y, scene));
  else if (r < 0.55) game.pickups.push(new Pickup('heart', e.x, e.y, scene));
}

function updatePlay(dt) {
  player.update(dt, input, world);

  // ¿Salió de la sala? -> scroll a la vecina
  const cx = player.x + 8;
  const cy = player.y + 12;
  const { rx, ry } = game.room;
  let d = null;
  if (cx < rx * ROOM_W) d = [-1, 0];
  else if (cx >= (rx + 1) * ROOM_W) d = [1, 0];
  else if (cy < ry * ROOM_H) d = [0, -1];
  else if (cy >= (ry + 1) * ROOM_H) d = [0, 1];
  if (d && world.room(rx + d[0], ry + d[1])) {
    startScroll(d[0], d[1]);
    return;
  }

  // Puertas a interiores y salidas al exterior
  const under = world.tileAt(Math.floor(cx / TILE), Math.floor((player.y + 13) / TILE));
  const to = warpTarget(under);
  if (to) {
    startWarp(to);
    return;
  }

  // Empujar una puerta con candado
  if (game.cooldown > 0) game.cooldown -= dt;
  const [px, py] = { up: [0, -2], down: [0, 2], left: [-2, 0], right: [2, 0] }[player.dir];
  if (input.dir() && touchesTile(player.feet(player.x + px, player.y + py), 'L')) {
    if (player.keys > 0) {
      player.keys--;
      world.unlock(rx, ry);
      sfx('door');
    } else if (game.cooldown <= 0) {
      sfx('error');
      showBanner('NECESITAS UNA LLAVE', 1.5);
      game.cooldown = 1.5;
    }
  }

  // Tienda: tocar un artículo lo compra
  for (const item of game.shop) {
    if (!item.dead && overlaps(player.hurtbox(), item.box())) buy(item);
  }

  const sword = player.swordBox();
  for (const e of game.enemies) {
    e.update(dt, game);
    if (!e.active) continue;
    if (sword && e.hitT <= 0 && overlaps(sword, e.box())) {
      e.hurt(player.dir);
      if (e.hp <= 0) {
        killEnemy(e);
        sfx('kill');
      } else {
        sfx('hit');
      }
    } else if (player.invT <= 0 && overlaps(player.hurtbox(), e.box())) {
      player.hurt(e.x + (e.type === 'boss' ? 8 : 0), e.y + (e.type === 'boss' ? 8 : 0));
      if (checkDeath()) return;
    }
  }

  for (const f of game.projectiles) {
    f.update(dt, game);
    if (!f.dead && player.invT <= 0 && overlaps(player.hurtbox(), f.box())) {
      f.dead = true;
      player.hurt(f.x, f.y);
      if (checkDeath()) return;
    }
  }

  // Sala limpia con recompensa: aparece la llave
  const def = world.room(rx, ry).def;
  const rewardKey = `reward:${rx},${ry}`;
  if (def.reward && !game.rewardShown && !game.flags.has(rewardKey) &&
      game.enemies.every((e) => e.dead)) {
    game.rewardShown = true;
    const p = new Pickup(def.reward, rx * ROOM_W + 120, ry * ROOM_H + 80, scene);
    p.flag = rewardKey;
    game.pickups.push(p);
    game.effects.push(new Effect(p.x, p.y, scene));
    sfx('reveal');
  }

  for (const p of game.pickups) {
    p.update(dt);
    if (!p.dead && overlaps(player.hurtbox(), p.box())) {
      p.dead = true;
      if (p.flag) game.flags.add(p.flag);
      if (p.type === 'gem') {
        player.gems++;
        sfx('gem');
      } else if (p.type === 'key') {
        player.keys++;
        sfx('key');
      } else if (p.type === 'container') {
        player.maxHp += 2;
        player.hp = player.maxHp;
        sfx('reveal');
      } else {
        player.hp = Math.min(player.maxHp, player.hp + 2);
        sfx('heart');
      }
    }
  }

  for (const fx of game.effects) fx.update(dt);

  for (const key of ['enemies', 'pickups', 'effects', 'projectiles', 'shop']) {
    game[key] = game[key].filter((o) => {
      if (o.dead) o.dispose();
      return !o.dead;
    });
  }
}

function checkDeath() {
  if (player.hp > 0) return false;
  game.state = 'dying';
  game.dyingT = 1.4;
  sfx('die');
  return true;
}

function updateScroll(dt) {
  const s = game.scroll;
  s.t = Math.min(1, s.t + dt / s.dur);
  setCamera({
    x: s.camFrom.x + (s.camTo.x - s.camFrom.x) * s.t,
    y: s.camFrom.y + (s.camTo.y - s.camFrom.y) * s.t,
  });
  player.x = s.pFrom.x + (s.pTo.x - s.pFrom.x) * s.t;
  player.y = s.pFrom.y + (s.pTo.y - s.pFrom.y) * s.t;
  player.walkT += dt;
  if (s.t >= 1) {
    game.scroll = null;
    enterRoom(s.to.rx, s.to.ry);
    game.state = 'play';
  }
}

function updateDying(dt) {
  // El héroe gira sobre sí mismo antes del "fin del juego"
  game.dyingT -= dt;
  player.invT = 0;
  player.attackT = 0;
  player.dir = ['down', 'left', 'up', 'right'][Math.floor(game.dyingT * 12) % 4];
  if (game.dyingT <= 0) game.state = 'gameover';
}

// Relámpagos: dos destellos rápidos y un trueno cada cierto tiempo
function updateLightning(dt) {
  if (game.state === 'gameover') return 0;
  // Bajo tierra no se ven los relámpagos
  if (game.state !== 'title' && world.room(game.room.rx, game.room.ry).area !== 'MUNDO') return 0;
  game.nextBolt -= dt;
  if (game.nextBolt <= 0) {
    game.nextBolt = 7 + Math.random() * 10;
    game.boltT = 0;
    sfx('thunder');
  }
  if (game.boltT < 0) return 0;
  game.boltT += dt;
  const t = game.boltT;
  if (t > 0.3) { game.boltT = -1; return 0; }
  return t < 0.06 || (t > 0.12 && t < 0.24) ? 1 : 0;
}

function update(dt) {
  game.time += dt;
  post.material.uniforms.uFlash.value = updateLightning(dt);
  if (game.bannerT > 0 && game.state === 'play') game.bannerT -= dt;
  switch (game.state) {
    case 'title':
    case 'gameover':
      if (input.consumeStart()) startGame();
      break;
    case 'play': updatePlay(dt); break;
    case 'scroll': updateScroll(dt); break;
    case 'warp': updateWarp(dt); break;
    case 'dying': updateDying(dt); break;
  }
  input.endFrame();

  post.material.uniforms.uFade.value = warpFade();
  player.sync();
  for (const list of [game.projectiles, game.props, game.shop]) list.forEach((o) => o.sync());
  game.enemies.forEach((e) => e.sync());
  game.pickups.forEach((p) => p.sync());
  game.effects.forEach((fx) => fx.sync());
  hud.draw(player, game.room, game.visited, world);
  const screen = game.state === 'title' || game.state === 'gameover' ? game.state : null;
  overlay.update(
    screen || (game.bannerT > 0 ? 'banner' : null),
    game.time,
    { gems: player.gems, text: game.banner },
  );
}

/* ------------------------------ Bucle principal ------------------------------ */

setCamera(camFor(START.rx, START.ry));
player.reset(START.x, START.y);
// Atajo de desarrollo: abrir con ?play salta la pantalla de título
// y ?sala=x,y empieza en otra sala
const params = new URLSearchParams(location.search);
if (params.has('play') || params.has('sala')) {
  startGame();
  const [rx, ry] = (params.get('sala') || '').split(',').map(Number);
  if (world.room(rx, ry)) {
    clearEntities();
    player.x = rx * ROOM_W + 7 * TILE + 8;
    player.y = ry * ROOM_H + 6 * TILE;
    setCamera(camFor(rx, ry));
    enterRoom(rx, ry);
  }
  // ?almas=20&llaves=1 para probar la tienda y la cripta
  player.gems = Number(params.get('almas')) || 0;
  player.keys = Number(params.get('llaves')) || 0;
}

let last = performance.now();
function frame(now) {
  // El primer timestamp de rAF puede ser anterior a `last`: nunca dejar dt negativo
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  update(dt);
  world.update(game.time);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCam);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Depuración (solo en desarrollo)
if (import.meta.env.DEV) window.__dbg = { world, renderer, scene, camera, game };
