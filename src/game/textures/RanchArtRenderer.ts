/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type * as Phaser from 'phaser';
import type { LivestockKind, RanchAnimalActivity } from '../types';

/**
 * Step 88: Stylized Semi-Realistic Countryside Ranch Buildings & Living Animal Art Renderer
 *
 * Art direction matches Step 84 cozy countryside identity:
 * - Natural weathered cedar timber, stone footings, shingled pitched/gambrel roofs,
 *   soft directional sunlight & warm ambient shadows (zero blocky/Minecraft/toy look).
 * - Multi-frame articulated animal spritesheets scaled naturally relative to the player.
 */

export const RANCH_ANIMAL_FRAME_SIZE: Readonly<Record<LivestockKind, { w: number; h: number; frames: number }>> = {
  chicken: { w: 48, h: 48, frames: 7 },
  pig: { w: 68, h: 56, frames: 6 },
  cow: { w: 96, h: 78, frames: 8 },
};

export function resolveAnimalFrameIndex(
  kind: LivestockKind,
  activity: RanchAnimalActivity,
  animClockSec: number,
  phaseSeed: number
): number {
  const t = animClockSec + (phaseSeed % 17) * 0.37;
  if (kind === 'chicken') {
    switch (activity) {
      case 'walk':
        return Math.floor(t * 7.5) % 2 === 0 ? 1 : 2;
      case 'peck':
        return Math.sin(t * 8.2) > 0.15 ? 3 : 0;
      case 'look_around':
        return Math.sin(t * 2.8) > 0 ? 4 : 0;
      case 'flap':
        return Math.sin(t * 14) > 0 ? 5 : 0;
      case 'rest':
        return 6;
      default:
        return Math.sin(t * 2.1) > 0.72 ? 4 : 0;
    }
  }
  if (kind === 'pig') {
    switch (activity) {
      case 'walk':
        return Math.floor(t * 4.5) % 2 === 0 ? 1 : 2;
      case 'root':
        return Math.sin(t * 5.2) > 0 ? 3 : 1;
      case 'head_bob':
        return Math.sin(t * 4.1) > 0.1 ? 4 : 0;
      case 'rest':
        return 5;
      default:
        return Math.sin(t * 1.9) > 0.78 ? 4 : 0;
    }
  }
  // cow
  switch (activity) {
    case 'walk':
      return Math.floor(t * 3.8) % 2 === 0 ? 1 : 2;
    case 'graze':
      return Math.sin(t * 2.6) > -0.25 ? 3 : 0;
    case 'head_nod':
      return Math.sin(t * 3.4) > 0.15 ? 4 : 0;
    case 'tail_swish':
      return Math.sin(t * 6.5) > 0 ? 5 : 0;
    case 'rest_stand':
      return Math.sin(t * 3.1) > 0.45 ? 6 : 5;
    case 'rest_lie':
      return 7;
    default:
      return Math.sin(t * 2.2) > 0.68 ? 5 : 0;
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function registerCanvasTexture(
  textures: Phaser.Textures.TextureManager,
  key: string,
  canvas: HTMLCanvasElement,
  linearFilter = true
): void {
  if (textures.exists(key)) return;
  const tex = textures.addCanvas(key, canvas);
  if (tex && linearFilter) {
    tex.setFilter(0 as Phaser.Textures.FilterMode); // Phaser.Textures.FilterMode.LINEAR
  }
}

function createChickenCoopCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 240;
  c.height = 180;
  const ctx = c.getContext('2d')!;

  // Soft ground shadow
  const shGrad = ctx.createRadialGradient(120, 140, 18, 120, 140, 102);
  shGrad.addColorStop(0, 'rgba(20, 16, 10, 0.38)');
  shGrad.addColorStop(0.7, 'rgba(20, 16, 10, 0.14)');
  shGrad.addColorStop(1, 'rgba(20, 16, 10, 0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(120, 140, 104, 34, 0, 0, Math.PI * 2);
  ctx.fill();

  // Front wire-mesh chicken run enclosure (subtle gravel/straw base)
  ctx.fillStyle = '#9c8763';
  ctx.beginPath();
  ctx.moveTo(116, 112);
  ctx.lineTo(206, 130);
  ctx.lineTo(148, 158);
  ctx.lineTo(66, 138);
  ctx.closePath();
  ctx.fill();
  // Straw speckles inside run
  ctx.fillStyle = '#d4b36a';
  for (let i = 0; i < 22; i++) {
    const sx = 95 + ((i * 37) % 86);
    const sy = 122 + ((i * 19) % 26);
    ctx.fillRect(sx, sy, 4 + (i % 3), 1.4);
  }

  // Natural wood posts & wire mesh panels around run
  const drawPost = (px: number, py: number, h: number) => {
    ctx.fillStyle = '#6c492d';
    ctx.fillRect(px - 2.5, py - h, 5, h);
    ctx.fillStyle = '#8b623f';
    ctx.fillRect(px - 2.5, py - h, 2, h);
  };
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
  ctx.lineWidth = 1;
  // Back run mesh
  for (let x = 116; x <= 202; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 86 + (x - 116) * 0.22);
    ctx.lineTo(x, 112 + (x - 116) * 0.21);
    ctx.stroke();
  }
  ctx.strokeStyle = '#5c3c24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(116, 86);
  ctx.lineTo(204, 105);
  ctx.stroke();
  drawPost(204, 132, 30);

  // Coop stone foundation footings
  ctx.fillStyle = '#6f6c66';
  for (const [fx, fy] of [
    [48, 126],
    [116, 144],
    [136, 114],
    [70, 104],
  ]) {
    ctx.beginPath();
    ctx.ellipse(fx, fy, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main wooden coop house (left side, isometric angled walls)
  // Left sunlit wall
  const leftWall = ctx.createLinearGradient(44, 70, 114, 142);
  leftWall.addColorStop(0, '#a8764a');
  leftWall.addColorStop(1, '#7c5331');
  ctx.fillStyle = leftWall;
  ctx.beginPath();
  ctx.moveTo(46, 76);
  ctx.lineTo(116, 98);
  ctx.lineTo(116, 142);
  ctx.lineTo(46, 120);
  ctx.closePath();
  ctx.fill();
  // Horizontal timber clapboards
  ctx.strokeStyle = 'rgba(54, 34, 18, 0.35)';
  ctx.lineWidth = 1.2;
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    ctx.beginPath();
    ctx.moveTo(46, 76 + t * 44);
    ctx.lineTo(116, 98 + t * 44);
    ctx.stroke();
  }

  // Side nesting box overhang on left
  ctx.fillStyle = '#8e613b';
  ctx.beginPath();
  ctx.moveTo(30, 96);
  ctx.lineTo(46, 92);
  ctx.lineTo(46, 116);
  ctx.lineTo(30, 110);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6b4229';
  ctx.beginPath();
  ctx.moveTo(27, 94);
  ctx.lineTo(48, 86);
  ctx.lineTo(48, 93);
  ctx.lineTo(27, 100);
  ctx.closePath();
  ctx.fill();

  // Right shaded gable wall with doorway facing the run
  ctx.fillStyle = '#6d472a';
  ctx.beginPath();
  ctx.moveTo(116, 98);
  ctx.lineTo(156, 84);
  ctx.lineTo(156, 126);
  ctx.lineTo(116, 142);
  ctx.closePath();
  ctx.fill();
  // Open dark cozy arched doorway for chickens
  ctx.fillStyle = '#24180f';
  ctx.beginPath();
  ctx.moveTo(126, 137);
  ctx.lineTo(126, 116);
  ctx.quadraticCurveTo(135, 107, 144, 116);
  ctx.lineTo(144, 130);
  ctx.closePath();
  ctx.fill();
  // Wooden ladder ramp out of doorway
  ctx.fillStyle = '#a37246';
  ctx.beginPath();
  ctx.moveTo(127, 132);
  ctx.lineTo(142, 126);
  ctx.lineTo(160, 142);
  ctx.lineTo(144, 147);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#654223';
  ctx.lineWidth = 1.6;
  for (let i = 1; i <= 4; i++) {
    const f = i / 5;
    ctx.beginPath();
    ctx.moveTo(127 + f * 17, 132 + f * 15);
    ctx.lineTo(142 + f * 18, 126 + f * 16);
    ctx.stroke();
  }

  // Front pitched gable window with warm interior glow
  ctx.fillStyle = '#3b2819';
  ctx.fillRect(68, 97, 22, 16);
  ctx.fillStyle = '#f5cb78';
  ctx.globalAlpha = 0.55;
  ctx.fillRect(70, 99, 18, 12);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#d9be97';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(68, 97, 22, 16);
  ctx.beginPath();
  ctx.moveTo(79, 97);
  ctx.lineTo(79, 113);
  ctx.stroke();

  // Layered weathered terracotta/cedar shingle pitched roof
  const roofLeft = ctx.createLinearGradient(50, 32, 118, 98);
  roofLeft.addColorStop(0, '#9c4b34');
  roofLeft.addColorStop(0.55, '#823b28');
  roofLeft.addColorStop(1, '#5e291c');
  ctx.fillStyle = roofLeft;
  ctx.beginPath();
  ctx.moveTo(32, 74);
  ctx.lineTo(86, 30);
  ctx.lineTo(122, 98);
  ctx.lineTo(32, 74);
  ctx.closePath();
  ctx.fill();

  const roofRight = ctx.createLinearGradient(86, 30, 168, 86);
  roofRight.addColorStop(0, '#b95c41');
  roofRight.addColorStop(1, '#7a3724');
  ctx.fillStyle = roofRight;
  ctx.beginPath();
  ctx.moveTo(86, 30);
  ctx.lineTo(148, 46);
  ctx.lineTo(166, 86);
  ctx.lineTo(116, 102);
  ctx.closePath();
  ctx.fill();

  // Subtle shingle rows
  ctx.strokeStyle = 'rgba(42, 18, 11, 0.32)';
  ctx.lineWidth = 1.2;
  for (let row = 1; row <= 4; row++) {
    const f = row / 5;
    ctx.beginPath();
    ctx.moveTo(86 + f * 62, 30 + f * 16);
    ctx.lineTo(116 + (1 - f) * 0 + f * 50, 102 - (1 - f) * 18);
    ctx.stroke();
  }
  // Timber ridge beam highlight
  ctx.strokeStyle = '#d69f73';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(85, 30);
  ctx.lineTo(149, 46);
  ctx.stroke();

  // Front run wire fence & corner post (depth over run)
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.36)';
  ctx.lineWidth = 0.9;
  for (let x = 148; x <= 204; x += 8) {
    const topY = 128 - (x - 148) * 0.42;
    const botY = 158 - (x - 148) * 0.48;
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x, botY);
    ctx.stroke();
  }
  ctx.strokeStyle = '#5c3c24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(148, 128);
  ctx.lineTo(204, 104);
  ctx.stroke();
  drawPost(148, 158, 32);

  return c;
}

function createCowBarnCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 230;
  const ctx = c.getContext('2d')!;

  // Soft grounded shadow
  const sh = ctx.createRadialGradient(160, 186, 26, 160, 186, 140);
  sh.addColorStop(0, 'rgba(18, 14, 10, 0.44)');
  sh.addColorStop(0.7, 'rgba(18, 14, 10, 0.16)');
  sh.addColorStop(1, 'rgba(18, 14, 10, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(160, 186, 142, 42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Natural fieldstone plinth foundation
  ctx.fillStyle = '#6f6c64';
  ctx.beginPath();
  ctx.moveTo(38, 158);
  ctx.lineTo(170, 206);
  ctx.lineTo(282, 164);
  ctx.lineTo(154, 124);
  ctx.closePath();
  ctx.fill();

  // Front-left weathered warm oak timber facade
  const leftGrad = ctx.createLinearGradient(42, 88, 170, 198);
  leftGrad.addColorStop(0, '#8d3f31');
  leftGrad.addColorStop(0.55, '#733126');
  leftGrad.addColorStop(1, '#58241b');
  ctx.fillStyle = leftGrad;
  ctx.beginPath();
  ctx.moveTo(42, 106);
  ctx.lineTo(106, 62);
  ctx.lineTo(170, 118);
  ctx.lineTo(170, 202);
  ctx.lineTo(42, 154);
  ctx.closePath();
  ctx.fill();

  // Vertical board-and-batten timber planks
  ctx.strokeStyle = 'rgba(38, 14, 10, 0.34)';
  ctx.lineWidth = 1.4;
  for (let x = 52; x < 168; x += 11) {
    const bot = 154 + ((x - 42) / 128) * 48;
    const top = x < 106 ? 106 - ((x - 42) / 64) * 44 : 62 + ((x - 106) / 64) * 56;
    ctx.beginPath();
    ctx.moveTo(x, top + 4);
    ctx.lineTo(x, bot);
    ctx.stroke();
  }

  // Right side barn wall (shaded warm timber)
  const rightGrad = ctx.createLinearGradient(170, 118, 278, 166);
  rightGrad.addColorStop(0, '#62281f');
  rightGrad.addColorStop(1, '#461b14');
  ctx.fillStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(170, 118);
  ctx.lineTo(278, 86);
  ctx.lineTo(278, 162);
  ctx.lineTo(170, 202);
  ctx.closePath();
  ctx.fill();

  // Wide open double barn doorway (dark warm interior + cross-braced cream doors swung open)
  ctx.fillStyle = '#1f140d';
  ctx.beginPath();
  ctx.moveTo(76, 167);
  ctx.lineTo(76, 128);
  ctx.lineTo(132, 148);
  ctx.lineTo(132, 188);
  ctx.closePath();
  ctx.fill();
  // Warm interior hay patch hint
  ctx.fillStyle = '#b98b44';
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(82, 166);
  ctx.lineTo(126, 182);
  ctx.lineTo(122, 168);
  ctx.lineTo(90, 158);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Timber door trim frame
  ctx.strokeStyle = '#efe2c7';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(76, 167);
  ctx.lineTo(76, 128);
  ctx.lineTo(132, 148);
  ctx.lineTo(132, 188);
  ctx.stroke();

  // Left swung-open cross-braced door
  ctx.fillStyle = '#7f3528';
  ctx.strokeStyle = '#efe2c7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(54, 158);
  ctx.lineTo(54, 120);
  ctx.lineTo(76, 128);
  ctx.lineTo(76, 167);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(54, 120);
  ctx.lineTo(76, 167);
  ctx.moveTo(76, 128);
  ctx.lineTo(54, 158);
  ctx.stroke();

  // Hayloft upper shutter window
  ctx.fillStyle = '#291a10';
  ctx.strokeStyle = '#efe2c7';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(92, 90);
  ctx.lineTo(120, 100);
  ctx.lineTo(120, 124);
  ctx.lineTo(92, 114);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Classic side windows with cream mullions
  for (const wx of [198, 238]) {
    const wy = 140 - (wx - 198) * 0.34;
    ctx.fillStyle = '#2c2017';
    ctx.fillRect(wx, wy, 20, 22);
    ctx.strokeStyle = '#e7d6b5';
    ctx.lineWidth = 2;
    ctx.strokeRect(wx, wy, 20, 22);
    ctx.beginPath();
    ctx.moveTo(wx + 10, wy);
    ctx.lineTo(wx + 10, wy + 22);
    ctx.moveTo(wx, wy + 11);
    ctx.lineTo(wx + 20, wy + 11);
    ctx.stroke();
  }

  // Gambrel slate-brown shingled roof (curved dual-slope countryside silhouette)
  const rGrad = ctx.createLinearGradient(106, 22, 286, 98);
  rGrad.addColorStop(0, '#5a4d42');
  rGrad.addColorStop(0.5, '#463a31');
  rGrad.addColorStop(1, '#312821');
  ctx.fillStyle = rGrad;
  ctx.beginPath();
  ctx.moveTo(106, 52);
  ctx.lineTo(222, 22);
  ctx.lineTo(266, 46);
  ctx.lineTo(288, 88);
  ctx.lineTo(170, 124);
  ctx.lineTo(148, 76);
  ctx.closePath();
  ctx.fill();

  // Subtle shingle course highlights
  ctx.strokeStyle = 'rgba(229, 213, 190, 0.14)';
  ctx.lineWidth = 1.4;
  for (let i = 1; i <= 5; i++) {
    const f = i / 6;
    ctx.beginPath();
    ctx.moveTo(148 + f * 22, 76 + f * 48);
    ctx.lineTo(266 + f * 22, 46 + f * 42);
    ctx.stroke();
  }

  // Cream front gable bargeboard overhang
  ctx.strokeStyle = '#f1e4ca';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(36, 108);
  ctx.lineTo(68, 70);
  ctx.lineTo(106, 52);
  ctx.lineTo(148, 76);
  ctx.lineTo(174, 124);
  ctx.stroke();

  // Cupola roof vent perched on ridge
  ctx.fillStyle = '#efe2c7';
  ctx.fillRect(184, 16, 26, 18);
  ctx.fillStyle = '#4e3f35';
  ctx.beginPath();
  ctx.moveTo(178, 17);
  ctx.lineTo(197, 4);
  ctx.lineTo(216, 17);
  ctx.closePath();
  ctx.fill();

  return c;
}

function createPigPenCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 260;
  c.height = 180;
  const ctx = c.getContext('2d')!;

  // Soft shadow
  const sh = ctx.createRadialGradient(130, 134, 24, 130, 134, 118);
  sh.addColorStop(0, 'rgba(22, 16, 10, 0.36)');
  sh.addColorStop(0.75, 'rgba(22, 16, 10, 0.12)');
  sh.addColorStop(1, 'rgba(22, 16, 10, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(130, 134, 118, 42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Natural earth & golden straw pen ground
  ctx.fillStyle = '#7e6244';
  ctx.beginPath();
  ctx.moveTo(36, 118);
  ctx.lineTo(132, 82);
  ctx.lineTo(226, 116);
  ctx.lineTo(130, 158);
  ctx.closePath();
  ctx.fill();

  // Soft mud wallow hollow on right with warm wet specular sheen
  ctx.fillStyle = '#563c27';
  ctx.beginPath();
  ctx.ellipse(166, 124, 30, 13, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(196, 166, 134, 0.28)';
  ctx.beginPath();
  ctx.ellipse(160, 120, 13, 4.5, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Golden straw bedding patch under shelter on left
  ctx.fillStyle = '#d3b05d';
  ctx.beginPath();
  ctx.ellipse(98, 116, 32, 14, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Helper for rustic timber posts & rails
  const drawPost = (x: number, y: number, h: number) => {
    ctx.fillStyle = '#5c3c22';
    ctx.fillRect(x - 3, y - h, 6, h);
    ctx.fillStyle = '#8a5d36';
    ctx.fillRect(x - 3, y - h, 2.2, h);
  };
  const drawRail = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.strokeStyle = '#774f2c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = '#a67649';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1 - 1.2);
    ctx.lineTo(x2, y2 - 1.2);
    ctx.stroke();
  };

  // Back fence rails
  drawRail(36, 98, 132, 62);
  drawRail(36, 108, 132, 72);
  drawRail(132, 62, 226, 96);
  drawRail(132, 72, 226, 106);
  drawPost(132, 84, 30);
  drawPost(178, 100, 30);
  drawPost(226, 118, 30);

  // Sloped cedar lean-to shelter over left corner
  ctx.fillStyle = '#6f482a';
  ctx.beginPath();
  ctx.moveTo(46, 114);
  ctx.lineTo(106, 92);
  ctx.lineTo(106, 62);
  ctx.lineTo(46, 84);
  ctx.closePath();
  ctx.fill();
  const roof = ctx.createLinearGradient(42, 48, 132, 82);
  roof.addColorStop(0, '#96653c');
  roof.addColorStop(1, '#5d3a1f');
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(32, 82);
  ctx.lineTo(102, 48);
  ctx.lineTo(140, 68);
  ctx.lineTo(74, 100);
  ctx.closePath();
  ctx.fill();
  // Support front post
  drawPost(74, 118, 28);

  // Small wooden feed trough
  ctx.fillStyle = '#5e3d21';
  drawRoundedRect(ctx, 116, 128, 28, 11, 2);
  ctx.fill();
  ctx.fillStyle = '#a07245';
  drawRoundedRect(ctx, 118, 125, 24, 5, 1.5);
  ctx.fill();

  // Front split-rail fence with wide open hinged entrance gap around x=130..165
  drawRail(36, 100, 92, 124);
  drawRail(36, 110, 92, 134);
  drawRail(172, 124, 226, 100);
  drawRail(172, 134, 226, 110);
  drawPost(36, 120, 30);
  drawPost(92, 144, 30);
  drawPost(172, 144, 30);

  return c;
}

function createChickenSpriteSheet(): HTMLCanvasElement {
  const { w, h, frames } = RANCH_ANIMAL_FRAME_SIZE.chicken;
  const c = document.createElement('canvas');
  c.width = w * frames;
  c.height = h;
  const ctx = c.getContext('2d')!;

  for (let i = 0; i < frames; i++) {
    const ox = i * w;
    ctx.save();
    ctx.translate(ox + w * 0.5, h * 0.72);

    const isWalkA = i === 1;
    const isWalkB = i === 2;
    const isPeck = i === 3;
    const isLook = i === 4;
    const isFlap = i === 5;
    const isRest = i === 6;

    // Ground shadow
    ctx.fillStyle = 'rgba(18, 14, 10, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 7, isRest ? 12 : 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Articulated legs
    if (!isRest) {
      ctx.strokeStyle = '#d98a2b';
      ctx.lineWidth = 2;
      const legShift = isWalkA ? 3.5 : isWalkB ? -3.5 : 0;
      ctx.beginPath();
      ctx.moveTo(-2, 0);
      ctx.lineTo(-2 + legShift, 7);
      ctx.moveTo(3, 0);
      ctx.lineTo(3 - legShift, 7);
      ctx.stroke();
    }

    const bodyY = isRest ? 3 : isFlap ? -4 : isWalkA || isWalkB ? -1.5 : 0;
    const bodyTilt = isPeck ? 0.42 : isLook ? -0.1 : 0;

    ctx.save();
    ctx.translate(0, bodyY);
    ctx.rotate(bodyTilt);

    // Tail feathers
    ctx.fillStyle = '#e7e0d0';
    ctx.beginPath();
    ctx.moveTo(-8, -3);
    ctx.quadraticCurveTo(-16, -13, -12, -16);
    ctx.quadraticCurveTo(-7, -10, -5, -4);
    ctx.fill();

    // Plump shaded body
    const bg = ctx.createRadialGradient(2, -5, 2, 0, -2, 12);
    bg.addColorStop(0, '#fffaf0');
    bg.addColorStop(0.65, '#f2e6cf');
    bg.addColorStop(1, '#d3be9d');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(0, -3, 11, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wing (lifted when flapping)
    ctx.save();
    ctx.translate(-1, -4);
    ctx.rotate(isFlap ? -0.95 : 0.12);
    ctx.fillStyle = '#e2cfa9';
    ctx.beginPath();
    ctx.ellipse(-1, 1, 6.8, isFlap ? 5.5 : 4.2, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Head & neck
    const hx = isPeck ? 11 : 7;
    const hy = isPeck ? 3 : isLook ? -13 : -11;
    ctx.fillStyle = '#fbf4e6';
    ctx.beginPath();
    ctx.arc(hx, hy, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Red comb & wattle
    ctx.fillStyle = '#c83e37';
    ctx.beginPath();
    ctx.arc(hx - 1.5, hy - 5.2, 2.2, 0, Math.PI * 2);
    ctx.arc(hx + 1.2, hy - 4.8, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx + 3.4, hy + 2.4, 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Beak & eye
    ctx.fillStyle = '#e89d2b';
    ctx.beginPath();
    ctx.moveTo(hx + 4.4, hy - 1.2);
    ctx.lineTo(hx + 9.2, hy + 0.5);
    ctx.lineTo(hx + 4.2, hy + 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(hx + 2.2, hy - 1.0, 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }
  return c;
}

function createPigSpriteSheet(): HTMLCanvasElement {
  const { w, h, frames } = RANCH_ANIMAL_FRAME_SIZE.pig;
  const c = document.createElement('canvas');
  c.width = w * frames;
  c.height = h;
  const ctx = c.getContext('2d')!;

  for (let i = 0; i < frames; i++) {
    const ox = i * w;
    ctx.save();
    ctx.translate(ox + w * 0.5, h * 0.72);

    const isWalkA = i === 1;
    const isWalkB = i === 2;
    const isRoot = i === 3;
    const isBob = i === 4;
    const isRest = i === 5;

    // Ground shadow
    ctx.fillStyle = 'rgba(18, 14, 10, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 9, isRest ? 22 : 19, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trotter legs
    if (!isRest) {
      const s = isWalkA ? 3.5 : isWalkB ? -3.5 : 0;
      ctx.fillStyle = '#cc8b82';
      for (const [lx, shift] of [
        [-11, s],
        [-5, -s],
        [6, -s],
        [11, s],
      ]) {
        ctx.fillRect(lx + shift - 2.2, 0, 4.4, 9);
        ctx.fillStyle = '#5a3a35';
        ctx.fillRect(lx + shift - 2.2, 7.5, 4.4, 2.5);
        ctx.fillStyle = '#cc8b82';
      }
    }

    const by = isRest ? 4 : isWalkA || isWalkB ? -1.5 : 0;
    ctx.save();
    ctx.translate(0, by);

    // Curled tail
    ctx.strokeStyle = '#df9a94';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-19, -8, 3.2, 0, Math.PI * 1.65);
    ctx.stroke();

    // Rounded contoured body
    const pg = ctx.createRadialGradient(2, -10, 4, 0, -6, 22);
    pg.addColorStop(0, '#f5c2ba');
    pg.addColorStop(0.6, '#e19f98');
    pg.addColorStop(1, '#b9746f');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(0, -6, 19, isRest ? 10 : 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head & snout (lowers when rooting soil)
    const hx = 17;
    const hy = isRoot ? 2 : isBob ? -13 : -9;
    ctx.fillStyle = '#edb2aa';
    ctx.beginPath();
    ctx.ellipse(hx, hy, 9.5, 8.2, isRoot ? 0.35 : 0, 0, Math.PI * 2);
    ctx.fill();

    // Floppy ear
    ctx.fillStyle = '#cf837c';
    ctx.beginPath();
    ctx.ellipse(hx - 4, hy - 7, 4.5, 3, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // Snout
    ctx.fillStyle = '#df8d89';
    ctx.beginPath();
    ctx.ellipse(hx + 8.5, hy + 1.5, 4.4, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6f3a38';
    ctx.beginPath();
    ctx.arc(hx + 7.5, hy + 1.5, 0.9, 0, Math.PI * 2);
    ctx.arc(hx + 9.8, hy + 1.5, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Eye
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(hx + 3.2, hy - 2.2, 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }
  return c;
}

function createCowSpriteSheet(): HTMLCanvasElement {
  const { w, h, frames } = RANCH_ANIMAL_FRAME_SIZE.cow;
  const c = document.createElement('canvas');
  c.width = w * frames;
  c.height = h;
  const ctx = c.getContext('2d')!;

  for (let i = 0; i < frames; i++) {
    const ox = i * w;
    ctx.save();
    ctx.translate(ox + w * 0.5, h * 0.72);

    const isWalkA = i === 1;
    const isWalkB = i === 2;
    const isGraze = i === 3;
    const isNod = i === 4;
    const isTail = i === 5;
    const isLie = i === 7;

    // Ground shadow
    ctx.fillStyle = 'rgba(18, 14, 10, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 12, isLie ? 31 : 27, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs
    if (!isLie) {
      const s = isWalkA ? 4 : isWalkB ? -4 : 0;
      for (const [lx, shift, dark] of [
        [-16, s, true],
        [-9, -s, false],
        [9, -s, true],
        [16, s, false],
      ] as Array<[number, number, boolean]>) {
        ctx.fillStyle = dark ? '#d2cbc0' : '#f4eee4';
        ctx.fillRect(lx + shift - 2.8, -2, 5.6, 14);
        ctx.fillStyle = '#3b332d';
        ctx.fillRect(lx + shift - 2.8, 10.5, 5.6, 3);
      }
    }

    const by = isLie ? 5 : isWalkA || isWalkB ? -1.5 : 0;
    ctx.save();
    ctx.translate(0, by);

    // Articulated tail with brown tuft
    ctx.save();
    ctx.translate(-25, -14);
    ctx.rotate(isTail ? 0.55 : -0.15);
    ctx.strokeStyle = '#d7cfc3';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-5, 8, -3, 18);
    ctx.stroke();
    ctx.fillStyle = '#6c4932';
    ctx.beginPath();
    ctx.ellipse(-3, 19, 3, 4.5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Soft contoured dairy cow torso
    const cg = ctx.createRadialGradient(4, -18, 6, 0, -12, 32);
    cg.addColorStop(0, '#fffbf4');
    cg.addColorStop(0.65, '#ede4d5');
    cg.addColorStop(1, '#c9beac');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(0, -12, 26, isLie ? 13 : 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm chestnut/terracotta patches
    ctx.fillStyle = '#734b32';
    ctx.beginPath();
    ctx.ellipse(-9, -15, 9, 7, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(11, -18, 7.5, 6, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Subtle udder hint when standing
    if (!isLie) {
      ctx.fillStyle = '#eab7b2';
      ctx.beginPath();
      ctx.ellipse(-8, 1.5, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Neck & head (grazing lowers gently to meadow grass)
    const hx = isGraze ? 29 : 25;
    const hy = isGraze ? 3 : isNod ? -20 : -24;
    ctx.fillStyle = '#f4eee4';
    ctx.beginPath();
    ctx.moveTo(15, -18);
    ctx.lineTo(hx - 4, hy);
    ctx.lineTo(hx - 2, hy + 11);
    ctx.lineTo(18, -6);
    ctx.closePath();
    ctx.fill();

    // Head
    ctx.fillStyle = '#fffbf4';
    ctx.beginPath();
    ctx.ellipse(hx, hy, 10.5, 8.2, isGraze ? 0.55 : 0.1, 0, Math.PI * 2);
    ctx.fill();
    // Ears & curved cream horns
    ctx.fillStyle = '#734b32';
    ctx.beginPath();
    ctx.ellipse(hx - 5, hy - 5.5, 4.5, 2.5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d4c39c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(hx - 2, hy - 7);
    ctx.quadraticCurveTo(hx - 1, hy - 14, hx + 4, hy - 13);
    ctx.stroke();

    // Soft pink muzzle & nostrils
    ctx.fillStyle = '#dca49e';
    ctx.beginPath();
    ctx.ellipse(hx + 8.5, hy + 2.5, 5.2, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5c3430';
    ctx.beginPath();
    ctx.arc(hx + 7.5, hy + 2.8, 1.0, 0, Math.PI * 2);
    ctx.arc(hx + 10.0, hy + 2.8, 1.0, 0, Math.PI * 2);
    ctx.fill();

    // Gentle dark eye
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(hx + 3.2, hy - 2.2, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(hx + 3.6, hy - 2.6, 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }
  return c;
}

export function registerRanchStep88Textures(textures: Phaser.Textures.TextureManager): void {
  // 1. Ranch Building Textures
  registerCanvasTexture(textures, 'ranch_building_chicken_coop', createChickenCoopCanvas(), true);
  registerCanvasTexture(textures, 'ranch_building_cow_barn', createCowBarnCanvas(), true);
  registerCanvasTexture(textures, 'ranch_building_pig_pen', createPigPenCanvas(), true);

  // 2. Living Animal Multi-Frame Spritesheets
  const registerSheet = (key: string, kind: LivestockKind, canvas: HTMLCanvasElement) => {
    if (textures.exists(key)) return;
    const { w, h } = RANCH_ANIMAL_FRAME_SIZE[kind];
    const tex = textures.addSpriteSheet(key, canvas as any, {
      frameWidth: w,
      frameHeight: h,
    });
    if (tex) {
      tex.setFilter(0 as Phaser.Textures.FilterMode); // Phaser.Textures.FilterMode.LINEAR
    }
  };
  registerSheet('ranch_animal_chicken', 'chicken', createChickenSpriteSheet());
  registerSheet('ranch_animal_pig', 'pig', createPigSpriteSheet());
  registerSheet('ranch_animal_cow', 'cow', createCowSpriteSheet());
}
