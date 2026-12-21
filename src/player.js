import { TEX } from './sprites.js';
import { makeSprite, place } from './util.js';
import { sfx } from './audio.js';

const SPEED = 80; // px/s
const ATTACK_TIME = 0.26;
const INVULN_TIME = 1.0;

// Ayuda de alineación a la rejilla de 8px (como en los juegos de NES):
// al moverse en un eje, el otro se va acomodando para pasar por huecos.
function assist(p, v) {
  const d = Math.round(p / 8) * 8 - p;
  return Math.abs(d) <= v ? d : Math.sign(d) * v;
}

// Posición (centro) y rotación de la espada según la dirección
const SWORD_POSE = {
  up: { x: 7, y: -4, rot: 0 },
  down: { x: 9, y: 20, rot: Math.PI },
  left: { x: -4, y: 10, rot: Math.PI / 2 },
  right: { x: 20, y: 10, rot: -Math.PI / 2 },
};

export class Player {
  constructor(scene) {
    this.mesh = makeSprite(TEX.hero[0].down[0], 3);
    this.sword = makeSprite(TEX.sword, 2.9); // detrás del héroe: la empuñadura queda oculta
    scene.add(this.mesh, this.sword);
    this.reset(0, 0);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.dir = 'down';
    this.maxHp = 6; // medios corazones
    this.hp = this.maxHp;
    this.gems = 0;
    this.keys = 0;
    this.walkT = 0;
    this.attackT = 0;
    this.invT = 0;
    this.kbT = 0;
    this.kbx = this.kby = 0;
  }

  // Caja de colisión con el escenario: solo los pies
  feet(x = this.x, y = this.y) {
    return { x: x + 3, y: y + 9, w: 10, h: 7 };
  }

  hurtbox() {
    return { x: this.x + 3, y: this.y + 3, w: 10, h: 12 };
  }

  swordBox() {
    if (this.attackT <= 0) return null;
    const { x, y } = this;
    switch (this.dir) {
      case 'up': return { x: x + 4, y: y - 12, w: 6, h: 13 };
      case 'down': return { x: x + 6, y: y + 15, w: 6, h: 13 };
      case 'left': return { x: x - 12, y: y + 7, w: 13, h: 6 };
      default: return { x: x + 15, y: y + 7, w: 13, h: 6 };
    }
  }

  tryMove(dx, dy, world) {
    if (dx && !world.rectSolid(this.feet(this.x + dx, this.y))) this.x += dx;
    if (dy && !world.rectSolid(this.feet(this.x, this.y + dy))) this.y += dy;
  }

  hurt(fromX, fromY) {
    this.hp = Math.max(0, this.hp - 1);
    this.invT = INVULN_TIME;
    this.attackT = 0;
    const dx = this.x - fromX;
    const dy = this.y - fromY;
    if (Math.abs(dx) > Math.abs(dy)) { this.kbx = Math.sign(dx) * 170; this.kby = 0; }
    else { this.kbx = 0; this.kby = Math.sign(dy || 1) * 170; }
    this.kbT = 0.15;
    sfx('hurt');
  }

  update(dt, input, world) {
    if (this.invT > 0) this.invT -= dt;
    if (this.kbT > 0) {
      this.kbT -= dt;
      this.tryMove(this.kbx * dt, this.kby * dt, world);
      return;
    }
    if (this.attackT > 0) {
      this.attackT -= dt;
      return;
    }
    if (input.consumeAttack()) {
      this.attackT = ATTACK_TIME;
      sfx('sword');
      return;
    }
    const d = input.dir();
    if (!d) return;
    this.dir = d;
    const v = SPEED * dt;
    let dx = 0;
    let dy = 0;
    if (d === 'left') dx = -v;
    else if (d === 'right') dx = v;
    else if (d === 'up') dy = -v;
    else dy = v;
    if (dx) dy = assist(this.y, v);
    else dx = assist(this.x, v);
    this.tryMove(dx, dy, world);
    this.walkT += dt;
  }

  sync() {
    // Invulnerable: cicla paletas (destello NES) en lugar de desaparecer
    const pal = this.invT > 0 ? 1 + (Math.floor(this.invT * 24) % 3) : 0;
    const frames = TEX.hero[pal][this.dir];
    this.mesh.material.map = frames[this.attackT > 0 ? 0 : Math.floor(this.walkT * 8) % 2];
    place(this.mesh, this.x, this.y);

    this.sword.visible = this.attackT > 0;
    if (this.sword.visible) {
      const p = SWORD_POSE[this.dir];
      this.sword.position.x = Math.round(this.x) + p.x;
      this.sword.position.y = -(Math.round(this.y) + p.y);
      this.sword.rotation.z = p.rot;
    }
  }
}
