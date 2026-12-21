import { TEX } from './sprites.js';
import { makeSprite, removeSprite, place, DIRS, randomDir } from './util.js';

const SPAWN_TIME = 0.45;

function towards(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'up' : 'down';
}

export class Enemy {
  constructor(type, x, y, scene) {
    this.type = type;
    this.x = x;
    this.y = y;
    this.hp = type === 'eye' ? 2 : 1;
    this.spawnT = SPAWN_TIME; // aparece con una nubecita
    this.state = 'idle';
    this.dir = randomDir();
    this.timer = 0.3 + Math.random() * 0.8;
    this.anim = Math.random();
    this.hitT = 0;
    this.kbT = 0;
    this.kbx = this.kby = 0;
    this.dead = false;
    this.mesh = makeSprite(TEX.poof[0], 2);
    scene.add(this.mesh);
  }

  get active() {
    return this.spawnT <= 0 && !this.dead;
  }

  box(x = this.x, y = this.y) {
    return { x: x + 2, y: y + 3, w: 12, h: 11 };
  }

  // Devuelve true si chocó con algo
  tryMove(dx, dy, game) {
    let blocked = false;
    if (dx) {
      if (game.world.rectSolid(this.box(this.x + dx, this.y), game.roomBounds)) blocked = true;
      else this.x += dx;
    }
    if (dy) {
      if (game.world.rectSolid(this.box(this.x, this.y + dy), game.roomBounds)) blocked = true;
      else this.y += dy;
    }
    return blocked;
  }

  hurt(dir) {
    this.hp--;
    this.hitT = 0.3;
    const [dx, dy] = DIRS[dir];
    this.kbx = dx * 220;
    this.kby = dy * 220;
    this.kbT = 0.12;
  }

  update(dt, game) {
    if (this.spawnT > 0) {
      this.spawnT -= dt;
      return;
    }
    if (this.hitT > 0) this.hitT -= dt;
    if (this.kbT > 0) {
      this.kbT -= dt;
      this.tryMove(this.kbx * dt, this.kby * dt, game);
      return;
    }
    this.anim += dt;
    if (this.type === 'imp') this.updateImp(dt, game);
    else this.updateEye(dt, game);
  }

  // Diablillo: espera agachado y luego salta (a menudo hacia el niño)
  updateImp(dt, game) {
    this.timer -= dt;
    if (this.state === 'idle') {
      if (this.timer <= 0) {
        this.state = 'hop';
        this.timer = 0.25 + Math.random() * 0.4;
        this.dir = Math.random() < 0.55 ? towards(this, game.player) : randomDir();
      }
      return;
    }
    const [dx, dy] = DIRS[this.dir];
    const s = 60 * dt;
    if (this.tryMove(dx * s, dy * s, game) || this.timer <= 0) {
      this.state = 'idle';
      this.timer = 0.4 + Math.random() * 0.9;
    }
  }

  // Ojo alado: vuela recto y cambia de rumbo al chocar o al azar
  updateEye(dt, game) {
    this.timer -= dt;
    const [dx, dy] = DIRS[this.dir];
    const s = 42 * dt;
    if (this.tryMove(dx * s, dy * s, game) || this.timer <= 0) {
      this.dir = randomDir();
      this.timer = 0.8 + Math.random() * 1.5;
    }
  }

  sync() {
    const m = this.mesh;
    place(m, this.x, this.y);
    if (this.spawnT > 0) {
      m.material.map = TEX.poof[this.spawnT > SPAWN_TIME / 2 ? 0 : 1];
      return;
    }
    const pal = this.hitT > 0 ? 1 + (Math.floor(this.hitT * 24) % 2) : 0;
    if (this.type === 'imp') {
      // En el aire se ve estirado; esperando, respira agachándose
      m.material.map = TEX.imp[pal][this.state === 'hop' ? 0 : Math.floor(this.anim * 2) % 2];
    } else {
      m.material.map = TEX.eye[pal][Math.floor(this.anim * 8) % 2];
      // Flota subiendo y bajando
      m.position.y -= Math.round(Math.sin(this.anim * 5) * 2);
    }
  }

  dispose() {
    removeSprite(this.mesh);
  }
}
