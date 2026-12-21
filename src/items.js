import { TEX, toTexture } from './sprites.js';
import { makeSprite, removeSprite, place } from './util.js';
import { drawText } from './font.js';

// Los objetos importantes (llave, contenedor) no desaparecen
const PERMANENT = new Set(['key', 'container']);

export class Pickup {
  constructor(type, x, y, scene) {
    this.type = type; // 'heart' | 'gem' | 'key' | 'container'
    this.x = x;
    this.y = y;
    this.life = PERMANENT.has(type) ? Infinity : 9;
    this.dead = false;
    this.mesh = makeSprite(TEX[type], 1);
    scene.add(this.mesh);
  }

  box() {
    return { x: this.x + 3, y: this.y + 3, w: 10, h: 10 };
  }

  update(dt) {
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
  }

  sync() {
    place(this.mesh, this.x, this.y);
    // Parpadea antes de desaparecer
    this.mesh.visible = this.life > 2.5 || Math.floor(this.life * 12) % 2 === 0;
  }

  dispose() {
    removeSprite(this.mesh);
  }
}

// Nubecita de humo al morir un enemigo
export class Effect {
  constructor(x, y, scene) {
    this.x = x;
    this.y = y;
    this.t = 0;
    this.dead = false;
    this.mesh = makeSprite(TEX.poof[1], 4);
    scene.add(this.mesh);
  }

  update(dt) {
    this.t += dt;
    if (this.t > 0.3) this.dead = true;
  }

  sync() {
    place(this.mesh, this.x, this.y);
    this.mesh.material.map = TEX.poof[this.t < 0.15 ? 1 : 0];
  }

  dispose() {
    removeSprite(this.mesh);
  }
}

// Figura quieta (el buhonero)
export class Prop {
  constructor(tex, x, y, scene) {
    this.x = x;
    this.y = y;
    this.dead = false;
    this.mesh = makeSprite(tex, 1);
    scene.add(this.mesh);
  }

  update() {}

  sync() {
    place(this.mesh, this.x, this.y);
  }

  dispose() {
    removeSprite(this.mesh);
  }
}

// Artículo a la venta con su precio en almas debajo
export class ShopItem extends Prop {
  constructor(type, price, x, y, scene) {
    super(TEX[type], x, y, scene);
    this.type = type;
    this.price = price;
    const canvas = document.createElement('canvas');
    canvas.width = 24;
    canvas.height = 8;
    drawText(canvas.getContext('2d'), String(price), 12, 0, 'W', 1, 'center');
    this.label = makeSprite(toTexture(canvas), 1, 24, 8);
    this.label.position.set(Math.round(x) + 8, -(Math.round(y) + 22), 1);
    scene.add(this.label);
  }

  box() {
    return { x: this.x + 3, y: this.y + 3, w: 10, h: 10 };
  }

  dispose() {
    super.dispose();
    this.label.material.map.dispose();
    removeSprite(this.label);
  }
}
