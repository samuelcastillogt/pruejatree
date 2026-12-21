import { TEX } from './sprites.js';
import { makeSprite, removeSprite } from './util.js';
import { sfx } from './audio.js';

const SPAWN_TIME = 0.8;

// El Devorador: demonio gigante (32x32) que flota de lado a lado y escupe fuego
export class Boss {
  constructor(x, y, scene) {
    this.type = 'boss';
    this.x = x; // esquina superior izquierda del sprite de 32x32
    this.y = y;
    this.baseY = y;
    this.hp = 10;
    this.vx = 38;
    this.shootT = 1.8;
    this.spawnT = SPAWN_TIME;
    this.hitT = 0;
    this.anim = 0;
    this.dead = false;
    this.scene = scene;
    this.mesh = makeSprite(TEX.boss[0], 2, 32);
    this.mesh.visible = false;
    scene.add(this.mesh);
    sfx('roar');
  }

  get active() {
    return this.spawnT <= 0 && !this.dead;
  }

  box() {
    return { x: this.x + 3, y: this.y + 4, w: 26, h: 26 };
  }

  // Sin retroceso: es demasiado grande
  hurt() {
    this.hp--;
    this.hitT = 0.45;
  }

  update(dt, game) {
    if (this.spawnT > 0) {
      this.spawnT -= dt;
      return;
    }
    if (this.hitT > 0) this.hitT -= dt;
    this.anim += dt;
    const b = game.roomBounds;
    // Más rápido cuanto más herido
    const speed = this.hp <= 4 ? 1.7 : 1;
    this.x += this.vx * speed * dt;
    if (this.x < b.x) { this.x = b.x; this.vx = Math.abs(this.vx); }
    if (this.x > b.x + b.w - 32) { this.x = b.x + b.w - 32; this.vx = -Math.abs(this.vx); }
    this.y = this.baseY + Math.sin(this.anim * 1.4) * 10;

    this.shootT -= dt;
    if (this.shootT <= 0) {
      this.shootT = (this.hp <= 4 ? 1.1 : 1.8) + Math.random() * 0.6;
      const cx = this.x + 8;
      const cy = this.y + 18;
      const a = Math.atan2(game.player.y - cy, game.player.x - cx);
      for (const off of [-0.35, 0, 0.35]) {
        game.projectiles.push(new Fireball(cx, cy, Math.cos(a + off) * 85, Math.sin(a + off) * 85, this.scene));
      }
      sfx('fire');
    }
  }

  sync() {
    const m = this.mesh;
    m.visible = this.spawnT <= 0 || Math.floor(this.spawnT * 16) % 2 === 0;
    m.position.x = Math.round(this.x) + 16;
    m.position.y = -(Math.round(this.y) + 16);
    const pal = this.hitT > 0 ? 1 + (Math.floor(this.hitT * 24) % 2) : 0;
    m.material.map = TEX.boss[pal];
  }

  dispose() {
    removeSprite(this.mesh);
  }
}

// Bola de fuego infernal
export class Fireball {
  constructor(x, y, vx, vy, scene) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.t = 0;
    this.dead = false;
    this.mesh = makeSprite(TEX.fireball[0], 2.5);
    scene.add(this.mesh);
  }

  box() {
    return { x: this.x + 5, y: this.y + 5, w: 6, h: 6 };
  }

  update(dt, game) {
    this.t += dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const b = game.roomBounds;
    if (this.x < b.x - 16 || this.y < b.y - 16 || this.x > b.x + b.w || this.y > b.y + b.h) this.dead = true;
  }

  sync() {
    this.mesh.position.x = Math.round(this.x) + 8;
    this.mesh.position.y = -(Math.round(this.y) + 8);
    this.mesh.material.map = TEX.fireball[Math.floor(this.t * 12) % 2];
  }

  dispose() {
    removeSprite(this.mesh);
  }
}
