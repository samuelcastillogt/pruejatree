import * as THREE from 'three';
import { SCREEN_W, SCREEN_H } from './constants.js';
import { PAL, toTexture, drawArt, tileCanvas, SOUL, hash } from './sprites.js';
import { drawText } from './font.js';

const TREE = tileCanvas('T');
const MOUNTAIN = tileCanvas('M');
const GRAVE = tileCanvas('G');

// Pantallas de título y fin de juego
export class Overlay {
  constructor(camera) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = SCREEN_W;
    this.canvas.height = SCREEN_H;
    this.ctx = this.canvas.getContext('2d');
    this.tex = toTexture(this.canvas);
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(SCREEN_W, SCREEN_H),
      new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5 }),
    );
    this.mesh.position.set(0, 0, -0.5);
    camera.add(this.mesh);
    this.mode = null;
    this.blink = null;
  }

  update(mode, time, data = {}) {
    if (!mode) {
      this.mesh.visible = false;
      this.mode = null;
      return;
    }
    const blink = Math.floor(time * 2) % 2 === 0;
    this.mesh.visible = true;
    const text = data.text || '';
    if (mode === this.mode && blink === this.blink && text === this.text) return;
    this.mode = mode;
    this.blink = blink;
    this.text = text;

    const ctx = this.ctx;
    const cx = SCREEN_W / 2;
    ctx.clearRect(0, 0, SCREEN_W, SCREEN_H);
    if (mode === 'banner') {
      // Cartel sobre el juego: franja negra con texto
      const lines = text.split('\n');
      const h = lines.length * 12 + 12;
      const y = 64 + Math.round((SCREEN_H - 64 - h) / 2);
      ctx.fillStyle = PAL.k;
      ctx.fillRect(0, y, SCREEN_W, h);
      lines.forEach((l, i) => drawText(ctx, l, cx, y + 8 + i * 12, i === 0 ? 'r' : 'W', 1, 'center'));
      this.tex.needsUpdate = true;
      return;
    }
    ctx.fillStyle = PAL.k;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    if (mode === 'title') {
      // Luna llena con cráteres
      for (let y = -14; y <= 14; y++) {
        for (let x = -14; x <= 14; x++) {
          const d = Math.hypot(x, y);
          if (d > 14) continue;
          const crater = Math.hypot(x + 5, y + 3) < 3.5 || Math.hypot(x - 4, y - 6) < 2.5 || Math.hypot(x - 6, y + 5) < 2;
          ctx.fillStyle = crater ? PAL.E : d > 12.5 && x + y > 4 ? PAL.E : PAL.W;
          ctx.fillRect(204 + x, 36 + y, 1, 1);
        }
      }
      // Estrellas
      ctx.fillStyle = PAL.e;
      for (let i = 0; i < 24; i++) {
        ctx.fillRect(Math.floor(hash(i, 1) * SCREEN_W), Math.floor(hash(i, 2) * 96), 1, 1);
      }
      // Cementerio en el horizonte
      ctx.fillStyle = PAL.y;
      ctx.fillRect(0, SCREEN_H - 48, SCREEN_W, 48);
      for (let x = 0; x < SCREEN_W; x += 16) {
        ctx.drawImage(x % 48 === 16 ? GRAVE : TREE, x, SCREEN_H - 64);
        ctx.drawImage(MOUNTAIN, x, SCREEN_H - 16);
      }
      // Logo con sombra de sangre
      drawText(ctx, 'NOCHE', cx + 2, 66, 'm', 3, 'center');
      drawText(ctx, 'NOCHE', cx, 64, 'r', 3, 'center');
      drawText(ctx, 'ETERNA', cx + 2, 94, 'k', 2, 'center');
      drawText(ctx, 'ETERNA', cx, 92, 'E', 2, 'center');
      drawText(ctx, 'UN NIÑO CONTRA LOS DEMONIOS', cx, 114, 'e', 1, 'center');
      if (blink) drawText(ctx, 'PULSA ENTER', cx, 132, 'W', 1, 'center');
      drawText(ctx, 'MOVER   FLECHAS/WASD', cx, 148, 'E', 1, 'center');
      drawText(ctx, 'ESPADA  ESPACIO/J   ', cx, 158, 'E', 1, 'center');
      drawText(ctx, 'FILTRO  C           ', cx, 168, 'E', 1, 'center');
    } else if (mode === 'gameover') {
      drawText(ctx, 'LOS DEMONIOS', cx + 2, 82, 'm', 2, 'center');
      drawText(ctx, 'LOS DEMONIOS', cx, 80, 'r', 2, 'center');
      drawText(ctx, 'TE ATRAPARON', cx + 2, 100, 'm', 2, 'center');
      drawText(ctx, 'TE ATRAPARON', cx, 98, 'r', 2, 'center');
      drawArt(ctx, SOUL, cx - 20, 130);
      drawText(ctx, `*${data.gems ?? 0}`, cx - 12, 130, 'W');
      if (blink) drawText(ctx, 'ENTER PARA REINTENTAR', cx, 160, 'E', 1, 'center');
    }
    this.tex.needsUpdate = true;
  }
}
