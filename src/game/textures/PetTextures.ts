/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import Phaser from 'phaser';
import { ALL_PET_BREEDS, getPetBreedDef } from '../data/PetCatalog';
import type { PetBreedDef, PetBreedId } from '../types';

export type PetPoseIndex = 0 | 1 | 2 | 3; // 0: idle, 1: walk, 2: sit, 3: sleep

/**
 * Renders a single high-craft, semi-realistic cozy isometric pet frame (NOT blocky/Minecraft).
 * Used both for Phaser spritesheets and crisp live previews in PetShopModal.
 */
export function drawPetBreedPose(
  ctx: CanvasRenderingContext2D,
  breed: PetBreedDef,
  pose: PetPoseIndex,
  cx: number,
  baseY: number,
  scaleFactor = 1
): void {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scaleFactor * breed.scale, scaleFactor * breed.scale);

  const isDog = breed.species === 'dog';
  const id = breed.id;
  const p = breed.coatPrimary;
  const s = breed.coatSecondary;
  const a = breed.accentColor;
  const eye = breed.eyeColor;

  const isSleep = pose === 3;
  const isSit = pose === 2;
  const isWalk = pose === 1;

  // Soft ground contact shadow
  ctx.fillStyle = 'rgba(24, 18, 12, 0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 1, isSleep ? 15 : 12.5, isSleep ? 5.2 : 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  const bodyLen = id === 'corgi' ? 12.5 : id === 'maine_coon' ? 11.5 : isDog ? 10.5 : 9.2;
  const legH = id === 'corgi' ? 3.2 : isDog ? 6.2 : 5.5;
  const bodyY = isSleep ? -4.8 : isSit ? -7.5 : -(legH + 5.0);

  if (isSleep) {
    // Curled-up peaceful sleeping silhouette
    // Tail curled around front
    ctx.strokeStyle = p;
    ctx.lineWidth = id === 'maine_coon' || id === 'persian' || id === 'husky' ? 5.2 : 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bodyLen - 2, -3);
    ctx.quadraticCurveTo(bodyLen + 4, -8, 2, -1);
    ctx.stroke();

    // Rounded curled body
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.ellipse(1, -5.2, bodyLen + 1.5, 5.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.ellipse(-2, -4.0, bodyLen * 0.52, 3.6, 0.2, 0, Math.PI * 2);
    ctx.fill();

    if (id === 'bengal') {
      drawBengalRosettes(ctx, 2, -6.0, 9, 4, a);
    }

    // Head tucked on paws
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.ellipse(-6.5, -6.2, 6.2, 5.2, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.ellipse(-8.0, -4.8, 3.6, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    drawPetEars(ctx, id, isDog, -6.5, -9.8, p, s, a);

    // Closed peaceful eyes
    ctx.strokeStyle = '#2a1d14';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(-8.5, -6.3, 1.5, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-4.7, -6.2, 1.5, 0.15, Math.PI - 0.15);
    ctx.stroke();

    ctx.restore();
    return;
  }

  // --- TAIL (behind body) ---
  ctx.save();
  ctx.strokeStyle = id === 'golden_retriever' || id === 'husky' ? s : p;
  ctx.lineWidth =
    id === 'golden_retriever' || id === 'maine_coon' || id === 'persian' || id === 'husky'
      ? 4.6
      : 3.1;
  ctx.lineCap = 'round';
  const tailX = bodyLen - 1.5;
  const tailBaseY = bodyY + (isSit ? 3 : 0.5);
  if (id === 'shiba_inu' || id === 'husky') {
    // Classic curled tail over back
    ctx.strokeStyle = p;
    ctx.beginPath();
    ctx.moveTo(tailX, tailBaseY);
    ctx.bezierCurveTo(tailX + 5.5, tailBaseY - 7, tailX + 1.5, tailBaseY - 12.5, tailX - 2.5, tailBaseY - 8);
    ctx.stroke();
    ctx.strokeStyle = s;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(tailX + 0.5, tailBaseY - 8.5, 2.3, -0.4, Math.PI * 0.9);
    ctx.stroke();
  } else if (id === 'corgi') {
    // Cute fluffy stub tail
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.ellipse(tailX + 1.5, tailBaseY - 1.5, 3.0, 2.4, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (isDog) {
    const wag = isWalk ? -2.5 : 0;
    ctx.beginPath();
    ctx.moveTo(tailX, tailBaseY);
    ctx.quadraticCurveTo(tailX + 5.5, tailBaseY - 4 + wag, tailX + 4.5, tailBaseY - 10 + wag);
    ctx.stroke();
    if (id === 'beagle') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(tailX + 4.5, tailBaseY - 10 + wag, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Graceful upright curved cat tail
    const sway = isWalk ? 2.5 : 0;
    ctx.strokeStyle = id === 'bengal' || id === 'domestic_shorthair' ? p : p;
    ctx.beginPath();
    ctx.moveTo(tailX - 0.5, tailBaseY + 1);
    ctx.bezierCurveTo(tailX + 7, tailBaseY - 3, tailX + 6 + sway, tailBaseY - 13, tailX + 2 + sway, tailBaseY - 15.5);
    ctx.stroke();
    if (id === 'maine_coon' || id === 'persian') {
      ctx.strokeStyle = s;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.quadraticCurveTo(tailX + 5 + sway, tailBaseY - 11, tailX + 2 + sway, tailBaseY - 15);
      ctx.stroke();
    }
  }
  ctx.restore();

  // --- LEGS ---
  const stride = isWalk ? 2.4 : 0;
  ctx.strokeStyle = a;
  ctx.fillStyle = p;
  const drawLeg = (lx: number, lyTop: number, lh: number, tint: string, pawColor: string) => {
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.roundRect(lx - 1.9, lyTop, 3.8, lh, 1.8);
    ctx.fill();
    ctx.fillStyle = pawColor;
    ctx.beginPath();
    ctx.ellipse(lx - 0.4, lyTop + lh - 0.4, 2.3, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  if (isSit) {
    // Tucked rear haunch
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.ellipse(5.5, -3.5, 5.2, 4.4, 0.15, 0, Math.PI * 2);
    ctx.fill();
    drawLeg(-4.2, bodyY + 4, 6.8, p, s);
    drawLeg(-0.5, bodyY + 4.4, 6.4, p, s);
  } else {
    // Back legs
    drawLeg(5.2 - stride * 0.7, bodyY + 2.2, legH + 1.8, p, s);
    drawLeg(7.6 + stride * 0.7, bodyY + 2.0, legH + 1.4, a === p ? p : shadeHex(p, -12), s);
    // Front legs
    drawLeg(-5.2 + stride * 0.8, bodyY + 2.5, legH + 1.5, p, s);
    drawLeg(-2.0 - stride * 0.8, bodyY + 2.6, legH + 1.2, p, s);
  }

  // --- BODY ---
  ctx.save();
  if (isSit) ctx.rotate(-0.18);
  const grad = ctx.createLinearGradient(0, bodyY - 6, 0, bodyY + 6);
  grad.addColorStop(0, shadeHex(p, 14));
  grad.addColorStop(0.65, p);
  grad.addColorStop(1, shadeHex(p, -16));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(1, bodyY, bodyLen, isDog ? 6.0 : 5.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cream/white belly & chest ruff
  ctx.fillStyle = s;
  ctx.beginPath();
  ctx.ellipse(-2.8, bodyY + 2.5, bodyLen * 0.56, 3.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Breed-specific coat markings
  if (id === 'beagle') {
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.ellipse(2.5, bodyY - 1.5, 6.2, 3.8, 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'husky') {
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.ellipse(2.0, bodyY - 2.6, bodyLen * 0.75, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'bengal') {
    drawBengalRosettes(ctx, 1.5, bodyY - 0.5, 8.2, 3.8, a);
  } else if (id === 'domestic_shorthair' || id === 'maine_coon') {
    ctx.strokeStyle = a;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.55;
    for (const sx of [-1.5, 2.0, 5.2]) {
      ctx.beginPath();
      ctx.moveTo(sx, bodyY - 4.8);
      ctx.quadraticCurveTo(sx + 1.2, bodyY - 1.5, sx - 0.3, bodyY + 1.2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Fluffy chest mane for Golden Retriever / Maine Coon / Persian / Husky
  if (
    id === 'golden_retriever' ||
    id === 'maine_coon' ||
    id === 'persian' ||
    id === 'husky' ||
    id === 'corgi'
  ) {
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.ellipse(-5.8, bodyY + 1.4, 4.6, 4.4, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // --- HEAD ---
  const hx = isSit ? -4.8 : -7.0;
  const hy = isSit ? bodyY - 5.2 : bodyY - 3.6 + (isWalk ? -0.5 : 0);
  const headR = id === 'british_shorthair' || id === 'persian' ? 6.6 : id === 'maine_coon' ? 6.4 : 6.0;

  // Back ear
  drawPetEars(ctx, id, isDog, hx, hy - headR * 0.55, p, s, a);

  // Soft head sphere with highlight shading
  const hGrad = ctx.createRadialGradient(hx - 2, hy - 2.5, 1, hx, hy, headR + 1.5);
  hGrad.addColorStop(0, shadeHex(p, 18));
  hGrad.addColorStop(0.75, p);
  hGrad.addColorStop(1, shadeHex(p, -14));
  ctx.fillStyle = hGrad;
  ctx.beginPath();
  ctx.ellipse(hx, hy, headR + (id === 'british_shorthair' ? 0.9 : 0.3), headR * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();

  // Facial masks & cheeks
  if (id === 'shiba_inu' || id === 'corgi') {
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.ellipse(hx - 0.6, hy + 2.0, 5.1, 3.0, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cute tiny eyebrow pips
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.ellipse(hx - 2.7, hy - 2.1, 1.0, 0.7, -0.2, 0, Math.PI * 2);
    ctx.ellipse(hx + 1.4, hy - 2.1, 1.0, 0.7, 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'husky') {
    // Classic wolf mask
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.ellipse(hx, hy - 1.5, 5.6, 4.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.ellipse(hx - 0.5, hy + 1.6, 4.7, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(hx - 2.2, hy - 1.2, 1.9, 1.7, 0, 0, Math.PI * 2);
    ctx.ellipse(hx + 1.8, hy - 1.2, 1.9, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'beagle') {
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.ellipse(hx - 1.2, hy + 1.8, 3.8, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(hx - 1.1, hy - 3.6, 2.0, 4.8);
  } else if (id === 'golden_retriever') {
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.ellipse(hx - 1.6, hy + 1.9, 3.5, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'bengal') {
    ctx.strokeStyle = a;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(hx - 2.2, hy - 4.0);
    ctx.lineTo(hx - 0.8, hy - 2.4);
    ctx.moveTo(hx + 1.8, hy - 4.0);
    ctx.lineTo(hx + 0.6, hy - 2.4);
    ctx.stroke();
  }

  // Long soft cheek fluff for Persian / Maine Coon / British Shorthair
  if (id === 'persian' || id === 'british_shorthair') {
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.ellipse(hx - 4.4, hy + 1.2, 2.4, 2.6, 0, 0, Math.PI * 2);
    ctx.ellipse(hx + 4.4, hy + 1.2, 2.4, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyes with lifelike glossy catchlight
  for (const ex of [hx - 2.3, hx + 1.9]) {
    ctx.fillStyle = eye;
    ctx.beginPath();
    ctx.ellipse(ex, hy - 0.5, isDog ? 1.25 : 1.4, isDog ? 1.3 : 1.25, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!isDog) {
      ctx.fillStyle = '#151515';
      ctx.beginPath();
      ctx.ellipse(ex, hy - 0.5, 0.5, 1.0, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 0.35, hy - 0.95, 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nose & friendly muzzle line
  ctx.fillStyle = id === 'persian' || id === 'domestic_shorthair' ? '#d98c8c' : '#261b16';
  ctx.beginPath();
  ctx.ellipse(hx - 0.3, hy + 1.6, isDog ? 1.55 : 1.0, isDog ? 1.05 : 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3b2820';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(hx - 0.3, hy + 2.3);
  ctx.quadraticCurveTo(hx - 1.8, hy + 3.4, hx - 2.5, hy + 2.7);
  ctx.moveTo(hx - 0.3, hy + 2.3);
  ctx.quadraticCurveTo(hx + 1.2, hy + 3.4, hx + 1.9, hy + 2.7);
  ctx.stroke();

  // Delicate whiskers for cats
  if (!isDog) {
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 0.65;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(hx + side * 3.0, hy + 1.5);
      ctx.lineTo(hx + side * 6.8, hy + 1.0);
      ctx.moveTo(hx + side * 3.0, hy + 2.2);
      ctx.lineTo(hx + side * 6.5, hy + 2.7);
      ctx.stroke();
    }
  }

  // Subtle cozy leather collar with brass tag on dogs
  if (isDog) {
    ctx.strokeStyle = id === 'husky' ? '#2563eb' : id === 'shiba_inu' ? '#dc2626' : '#059669';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(hx + 0.5, hy + 2.5, 4.4, 0.35, Math.PI - 0.35);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(hx - 0.5, hy + 6.9, 1.25, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawPetEars(
  ctx: CanvasRenderingContext2D,
  id: PetBreedId,
  isDog: boolean,
  hx: number,
  topY: number,
  p: string,
  s: string,
  a: string
): void {
  if (id === 'beagle') {
    // Long velvety drooping ears
    ctx.fillStyle = '#5c3118';
    ctx.beginPath();
    ctx.ellipse(hx - 5.3, topY + 5.2, 2.3, 4.8, 0.25, 0, Math.PI * 2);
    ctx.ellipse(hx + 4.9, topY + 5.2, 2.3, 4.8, -0.25, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (id === 'golden_retriever') {
    ctx.fillStyle = shadeHex(p, -10);
    ctx.beginPath();
    ctx.ellipse(hx - 5.0, topY + 4.2, 2.1, 3.8, 0.28, 0, Math.PI * 2);
    ctx.ellipse(hx + 4.6, topY + 4.2, 2.1, 3.8, -0.28, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Upright ears (Shiba, Corgi, Husky, all Cats)
  const earH = id === 'corgi' ? 5.8 : id === 'maine_coon' ? 5.4 : isDog ? 4.4 : 4.2;
  const earW = id === 'corgi' ? 2.8 : 2.3;
  for (const side of [-1, 1]) {
    const ex = hx + side * 3.8;
    ctx.fillStyle = id === 'husky' ? a : p;
    ctx.beginPath();
    ctx.moveTo(ex - side * earW * 0.6, topY + 1.4);
    ctx.quadraticCurveTo(ex + side * 1.0, topY - earH, ex + side * earW, topY + 1.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = isDog ? s : '#e8b3b3';
    ctx.beginPath();
    ctx.moveTo(ex - side * (earW * 0.25), topY + 0.8);
    ctx.lineTo(ex + side * 0.6, topY - earH + 1.8);
    ctx.lineTo(ex + side * (earW * 0.55), topY + 0.8);
    ctx.closePath();
    ctx.fill();
    // Signature lynx ear tufts on Maine Coon
    if (id === 'maine_coon') {
      ctx.strokeStyle = a;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ex + side * 0.6, topY - earH + 0.5);
      ctx.lineTo(ex + side * 1.1, topY - earH - 1.9);
      ctx.stroke();
    }
  }
}

function drawBengalRosettes(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string
): void {
  ctx.fillStyle = color;
  const spots: Array<[number, number, number]> = [
    [-4.5, -1.5, 1.5],
    [-1.2, 0.8, 1.4],
    [2.0, -1.4, 1.7],
    [5.0, 0.4, 1.3],
    [0.5, -2.6, 1.2],
  ];
  for (const [dx, dy, r] of spots) {
    if (Math.abs(dx) > rx || Math.abs(dy) > ry) continue;
    ctx.beginPath();
    ctx.ellipse(cx + dx, cy + dy, r, r * 0.72, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#995c1e';
    ctx.beginPath();
    ctx.arc(cx + dx, cy + dy, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
  }
}

function shadeHex(hex: string, amount: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (num & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

/**
 * Generates all Step 95 Phaser textures cleanly on boot (zero external assets, zero paid APIs).
 */
export function registerPetTextures(textures: Phaser.Textures.TextureManager): void {
  // 1. Register all 10 distinct Pet Breed 4-frame spritesheets (48x40 per frame)
  for (const breed of ALL_PET_BREEDS) {
    if (textures.exists(breed.spriteKey)) continue;
    const fw = 48;
    const fh = 40;
    const canvas = document.createElement('canvas');
    canvas.width = fw * 4;
    canvas.height = fh;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    for (let pose = 0; pose < 4; pose++) {
      drawPetBreedPose(ctx, breed, pose as PetPoseIndex, pose * fw + fw / 2, fh - 6, 1.0);
    }
    const tex = textures.addCanvas(breed.spriteKey, canvas);
    if (tex) {
      for (let pose = 0; pose < 4; pose++) {
        tex.add(pose, 0, pose * fw, 0, fw, fh);
      }
    }
  }

  // 2. Premium Town Center Pet Shop Boutique (3x2 building: 164x144)
  if (!textures.exists('obj_house_pet_shop')) {
    const c = document.createElement('canvas');
    c.width = 164;
    c.height = 144;
    const ctx = c.getContext('2d')!;

    // Soft foundation shadow
    ctx.fillStyle = 'rgba(20, 16, 12, 0.28)';
    ctx.beginPath();
    ctx.ellipse(82, 122, 70, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm stone plinth base
    ctx.fillStyle = '#9aa19d';
    ctx.beginPath();
    ctx.roundRect(18, 102, 128, 22, 5);
    ctx.fill();
    ctx.fillStyle = '#7b827e';
    ctx.fillRect(18, 114, 128, 10);

    // Cream stucco & cedar timber walls
    const wallGrad = ctx.createLinearGradient(0, 56, 0, 112);
    wallGrad.addColorStop(0, '#fdf6e7');
    wallGrad.addColorStop(1, '#ede0c6');
    ctx.fillStyle = wallGrad;
    ctx.beginPath();
    ctx.roundRect(22, 58, 120, 52, 3);
    ctx.fill();

    // Vertical cedar beams
    ctx.fillStyle = '#6f4a2b';
    for (const bx of [22, 58, 104, 136]) {
      ctx.fillRect(bx, 58, 6, 54);
    }

    // Large arched glowing glass boutique windows
    for (const wx of [31, 112]) {
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.roundRect(wx, 72, 23, 28, [11, 11, 2, 2]);
      ctx.fill();
      // Glass reflection sheen
      ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.beginPath();
      ctx.roundRect(wx + 2, 74, 8, 24, [8, 0, 0, 1]);
      ctx.fill();
      ctx.strokeStyle = '#5a3a1e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(wx, 72, 23, 28, [11, 11, 2, 2]);
      ctx.stroke();
      // Window box with blooming flowers
      ctx.fillStyle = '#7c4e28';
      ctx.fillRect(wx - 2, 99, 27, 7);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#f472b6' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(wx + 3 + i * 6.2, 97, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Cozy timber French entrance door with glass pane
    ctx.fillStyle = '#4f331c';
    ctx.beginPath();
    ctx.roundRect(68, 68, 28, 44, [13, 13, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#8b5e34';
    ctx.beginPath();
    ctx.roundRect(71, 71, 22, 41, [11, 11, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.roundRect(75, 76, 14, 15, [7, 7, 2, 2]);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(89, 95, 2.0, 0, Math.PI * 2);
    ctx.fill();

    // Pitched sage-green & cedar premium roof
    const roofGrad = ctx.createLinearGradient(0, 14, 0, 62);
    roofGrad.addColorStop(0, '#3e6e5c');
    roofGrad.addColorStop(1, '#26473b');
    ctx.fillStyle = roofGrad;
    ctx.beginPath();
    ctx.moveTo(8, 62);
    ctx.lineTo(36, 18);
    ctx.lineTo(128, 18);
    ctx.lineTo(156, 62);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1b332a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Shingle scalloped rows
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.2;
    for (let ry = 28; ry <= 54; ry += 8) {
      ctx.beginPath();
      ctx.moveTo(14 + (58 - ry) * 0.6, ry);
      ctx.lineTo(150 - (58 - ry) * 0.6, ry);
      ctx.stroke();
    }

    // Striped boutique awning above front door
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#d97706' : '#fef3c7';
      ctx.fillRect(60 + i * 7.4, 59, 7.4, 12);
    }
    ctx.fillStyle = '#92400e';
    ctx.fillRect(58, 57, 48, 3);

    // Golden paw-print emblem sign mounted at peak
    ctx.fillStyle = '#5c3a20';
    ctx.beginPath();
    ctx.roundRect(56, 29, 52, 24, 6);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(82, 43, 6.2, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const [px, py] of [
      [74, 37],
      [79, 34],
      [85, 34],
      [90, 37],
    ]) {
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    textures.addCanvas('obj_house_pet_shop', c);
  }

  // 3. Natural Cozy Timber Dog House (56x56)
  if (!textures.exists('obj_dog_house')) {
    const c = document.createElement('canvas');
    c.width = 56;
    c.height = 56;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = 'rgba(22, 16, 10, 0.30)';
    ctx.beginPath();
    ctx.ellipse(28, 48, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cedar walls
    ctx.fillStyle = '#b97a45';
    ctx.beginPath();
    ctx.roundRect(10, 26, 36, 22, 2);
    ctx.fill();
    ctx.strokeStyle = '#6f421e';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Cozy recessed doorway + warm straw cushion
    ctx.fillStyle = '#2d1c10';
    ctx.beginPath();
    ctx.roundRect(20, 30, 16, 18, [8, 8, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#d9b26f';
    ctx.fillRect(21, 45, 14, 3);

    // Pitched shingle roof
    ctx.fillStyle = '#8b3e2f';
    ctx.beginPath();
    ctx.moveTo(4, 28);
    ctx.lineTo(28, 10);
    ctx.lineTo(52, 28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#532219';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Brass nameplate above doorway
    ctx.fillStyle = '#eab308';
    ctx.fillRect(21, 22, 14, 5);

    textures.addCanvas('obj_dog_house', c);
  }

  // 4. Cozy Woven Cat Sleeping Basket (`obj_furn_cat_bed`: 44x44)
  if (!textures.exists('obj_furn_cat_bed')) {
    const c = document.createElement('canvas');
    c.width = 44;
    c.height = 44;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = 'rgba(20, 14, 10, 0.25)';
    ctx.beginPath();
    ctx.ellipse(22, 32, 17, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Woven rattan rim
    ctx.fillStyle = '#a47148';
    ctx.beginPath();
    ctx.ellipse(22, 27, 17, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6f4518';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Plush cream/terracotta inner cushion
    ctx.fillStyle = '#f3d5b5';
    ctx.beginPath();
    ctx.ellipse(22, 25.5, 12.5, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e7bc91';
    ctx.beginPath();
    ctx.ellipse(22, 26.2, 8.5, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle woven weave marks
    ctx.strokeStyle = '#7f5539';
    ctx.lineWidth = 1.0;
    for (let x = 9; x <= 35; x += 5) {
      ctx.beginPath();
      ctx.moveTo(x, 30);
      ctx.lineTo(x + 2, 35);
      ctx.stroke();
    }

    textures.addCanvas('obj_furn_cat_bed', c);
  }

  // 5. Pet Shop Merchant NPC Sprite Sheet (`npc_pet_merchant` — 4x4 frames, 48x64 each)
  if (!textures.exists('npc_pet_merchant')) {
    const fw = 48;
    const fh = 64;
    const c = document.createElement('canvas');
    c.width = fw * 4;
    c.height = fh * 4;
    const ctx = c.getContext('2d')!;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const ox = col * fw + fw / 2;
        const oy = row * fh + fh - 6;
        const bob = col === 3 ? -1.2 : col === 1 || col === 2 ? -0.8 : 0;
        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(ox, oy + 1, 9, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        // Boots & legs
        ctx.fillStyle = '#4a3525';
        ctx.fillRect(ox - 5, oy - 9, 4, 9);
        ctx.fillRect(ox + 1, oy - 9, 4, 9);
        // Warm sage apron over peach sweater
        ctx.fillStyle = '#f5b895';
        ctx.beginPath();
        ctx.roundRect(ox - 8, oy - 27 + bob, 16, 19, 4);
        ctx.fill();
        ctx.fillStyle = '#3f6a58';
        ctx.beginPath();
        ctx.roundRect(ox - 6.5, oy - 24 + bob, 13, 16, 2);
        ctx.fill();
        // Tiny golden paw emblem on apron
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(ox, oy - 15 + bob, 2.2, 0, Math.PI * 2);
        ctx.fill();
        // Head
        ctx.fillStyle = '#f4cca8';
        ctx.beginPath();
        ctx.arc(ox, oy - 34 + bob, 8.2, 0, Math.PI * 2);
        ctx.fill();
        // Dark silky hair with cozy side bun
        ctx.fillStyle = '#2d1e19';
        ctx.beginPath();
        ctx.arc(ox, oy - 36.5 + bob, 8.6, Math.PI, 0);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ox + 7, oy - 39 + bob, 3.5, 0, Math.PI * 2);
        ctx.fill();
        if (row !== 3) {
          // Friendly eyes
          const lookX = row === 1 ? -2 : row === 2 ? 2 : 0;
          ctx.fillStyle = '#231712';
          ctx.beginPath();
          ctx.arc(ox - 2.6 + lookX, oy - 33.5 + bob, 1.1, 0, Math.PI * 2);
          ctx.arc(ox + 2.6 + lookX, oy - 33.5 + bob, 1.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#9c5a46';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(ox + lookX, oy - 30.8 + bob, 2.0, 0.2, Math.PI - 0.2);
          ctx.stroke();
        }
      }
    }
    const tex = textures.addCanvas('npc_pet_merchant', c);
    if (tex) {
      let frameIdx = 0;
      for (let r = 0; r < 4; r++) {
        for (let col = 0; col < 4; col++) {
          tex.add(frameIdx++, 0, col * fw, r * fh, fw, fh);
        }
      }
    }
  }
}

/**
 * Helper for React modals to paint a crisp pet breed preview directly onto a `<canvas>`.
 */
export function renderPetPreviewToCanvas(
  canvas: HTMLCanvasElement,
  breedId: string,
  pose: PetPoseIndex = 0
): void {
  const breed = getPetBreedDef(breedId);
  if (!breed) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawPetBreedPose(ctx, breed, pose, canvas.width / 2, canvas.height - 10, 1.55);
}
