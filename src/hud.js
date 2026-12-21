import * as THREE from 'three';
import { SCREEN_W, SCREEN_H, HUD_H } from './constants.js';
import { PAL, toTexture, drawArt, HEART, HEART_HALF, HEART_EMPTY, SOUL, KEY } from './sprites.js';
import { drawText } from './font.js';

// Barra superior negra (alineada a la rejilla de 8px): minimapa, gemas y vida
export class Hud {
  constructor(camera) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = SCREEN_W;
    this.canvas.height = HUD_H;
    this.ctx = this.canvas.getContext('2d');
    this.tex = toTexture(this.canvas);
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(SCREEN_W, HUD_H),
      new THREE.MeshBasicMaterial({ map: this.tex }),
    );
    this.mesh.position.set(0, SCREEN_H / 2 - HUD_H / 2, -1);
    camera.add(this.mesh);
    this.key = '';
  }

  draw(player, room, visited, world) {
    const key = `${player.hp}|${player.maxHp}|${player.gems}|${player.keys}|${room.rx},${room.ry}|${visited.size}`;
    if (key === this.key) return;
    this.key = key;
    const ctx = this.ctx;
    ctx.fillStyle = PAL.k;
    ctx.fillRect(0, 0, SCREEN_W, HUD_H);

    // Minimapa de la zona actual (mundo, tienda o cripta): salas de 16x8
    const here = world.room(room.rx, room.ry);
    const rooms = [...world.rooms.values()].filter((r) => r.area === here.area);
    const x0 = Math.min(...rooms.map((r) => r.rx));
    const y0 = Math.min(...rooms.map((r) => r.ry));
    const mx = 16, my = 16, cw = 16, ch = 8;
    for (const r of rooms) {
      // Las salas aún no visitadas se ven grises
      ctx.fillStyle = visited.has(`${r.rx},${r.ry}`) ? PAL.E : PAL.e;
      ctx.fillRect(mx + (r.rx - x0) * cw, my + (r.ry - y0) * ch, cw - 1, ch - 1);
    }
    ctx.fillStyle = PAL.r;
    ctx.fillRect(mx + (room.rx - x0) * cw + 5, my + (room.ry - y0) * ch + 2, 4, 3);
    if (here.area !== 'MUNDO') drawText(ctx, here.area, 16, 48, 'e');

    // Almas
    drawArt(ctx, SOUL, 90, 24);
    drawText(ctx, `*${player.gems}`, 98, 24, 'W');
    // Llaves
    drawArt(ctx, KEY, 90, 36);
    drawText(ctx, `*${player.keys}`, 98, 36, 'W');

    // Vida
    drawText(ctx, '-VIDA-', 176, 16, 'r');
    for (let i = 0; i < player.maxHp / 2; i++) {
      const v = player.hp - i * 2;
      drawArt(ctx, v >= 2 ? HEART : v === 1 ? HEART_HALF : HEART_EMPTY, 176 + i * 8, 32);
    }
    this.tex.needsUpdate = true;
  }
}
