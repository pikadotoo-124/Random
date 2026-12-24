/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import Phaser from 'phaser';
import { ALL_PET_BREEDS, getPetBreedDef } from '../data/PetCatalog';
import type { PetBreedDef } from '../types';

/**
 * 6 Distinct Animation Frames per breed (48x40 each -> 288x40 sheet, ultra-lightweight ~46KB total)
 * 0: idle (breathing poise)
 * 1: walk (natural species gait — buoyant dog trot vs sleek cat prowl)
 * 2: run (extended bounding gallop / sprint)
 * 3: sit (species-accurate seated posture)
 * 4: sleep (peaceful curled-up loaf/donut)
 * 5: happy (excited bounce, raised tail, bright eyes!)
 */
export type PetPoseIndex = 0 | 1 | 2 | 3 | 4 | 5;

function shadeHex(hex: string, amount: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (num & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

function drawSparkleStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha = 0.85
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.28, y - r * 0.28);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x + r * 0.28, y + r * 0.28);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.28, y + r * 0.28);
  ctx.lineTo(x - r, y);
  ctx.lineTo(x - r * 0.28, y - r * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSoftOval(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string,
  rot = 0
): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
}

function drawPawLeg(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  botY: number,
  width: number,
  color: string,
  pawColor: string,
  angle = 0,
  feathered = false
): void {
  ctx.save();
  ctx.translate(x, topY);
  ctx.rotate(angle);
  const len = botY - topY;
  // Upper leg
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, len - 1.2);
  ctx.stroke();
  // Optional feathering (Golden Retriever / Maine Coon)
  if (feathered) {
    ctx.fillStyle = shadeHex(color, 18);
    ctx.beginPath();
    ctx.moveTo(width * 0.35, 1.5);
    ctx.lineTo(width * 0.95, len * 0.45);
    ctx.lineTo(width * 0.3, len * 0.72);
    ctx.closePath();
    ctx.fill();
  }
  // Paw pad
  ctx.fillStyle = pawColor;
  ctx.beginPath();
  ctx.ellipse(-0.5, len - 0.8, width * 0.68, Math.max(1.3, width * 0.4), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBengalRosettes(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  dark: string
): void {
  const spots = [
    [-0.52, -0.25, 1.9, 1.3],
    [-0.1, -0.45, 2.2, 1.4],
    [0.35, -0.18, 2.1, 1.3],
    [0.08, 0.25, 1.8, 1.2],
    [0.56, 0.14, 1.7, 1.15],
    [-0.36, 0.22, 1.7, 1.1],
  ];
  for (const [sx, sy, sr, sh] of spots) {
    const px = cx + sx * rx;
    const py = cy + sy * ry;
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.ellipse(px, py, sr, sh, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c47b27';
    ctx.beginPath();
    ctx.ellipse(px + 0.15, py, sr * 0.46, sh * 0.44, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTierEffects(
  ctx: CanvasRenderingContext2D,
  breed: PetBreedDef,
  pose: PetPoseIndex,
  animPhase: number
): void {
  if (breed.qualityTier === 'standard' || breed.qualityTier === 'fine') return;
  const pulse = 0.55 + 0.45 * Math.sin(animPhase * 2.2);
  const floatY = Math.sin(animPhase * 1.8) * 1.5;

  if (breed.id === 'corgi') {
    if (pose === 5) {
      drawSparkleStar(ctx, -11, -21 + floatY, 2.6, '#fde68a', pulse);
    }
    return;
  }
  if (breed.id === 'persian') {
    drawSparkleStar(ctx, 11, -18 + floatY, 2.5, '#e0f2fe', pulse * 0.9);
    drawSparkleStar(ctx, -14, -15 - floatY, 1.9, '#ffffff', pulse * 0.75);
    return;
  }
  if (breed.id === 'golden_retriever') {
    drawSparkleStar(ctx, 12, -19 + floatY, 2.8, '#fde047', pulse * 0.85);
    drawSparkleStar(ctx, -14, -12 - floatY, 2.1, '#fef3c7', pulse * 0.7);
    return;
  }
  if (breed.id === 'maine_coon') {
    drawSparkleStar(ctx, 13, -20 + floatY, 2.9, '#fcd34d', pulse * 0.85);
    drawSparkleStar(ctx, -13, -17 - floatY, 2.2, '#fde68a', pulse * 0.72);
    return;
  }
  if (breed.id === 'husky') {
    // Crisp icy-diamond frost glints
    drawSparkleStar(ctx, 12, -21 + floatY, 3.1, '#7dd3fc', pulse);
    drawSparkleStar(ctx, -15, -16 - floatY, 2.5, '#e0f2fe', 0.5 + 0.4 * Math.cos(animPhase * 2.4));
    drawSparkleStar(ctx, 3, -25 + floatY * 0.7, 2.0, '#bae6fd', pulse * 0.8);
    return;
  }
  if (breed.id === 'bengal') {
    // Warm golden-emerald starlight shimmer
    drawSparkleStar(ctx, 12, -18 + floatY, 3.1, '#fbbf24', pulse);
    drawSparkleStar(ctx, -14, -14 - floatY, 2.4, '#86efac', 0.5 + 0.4 * Math.cos(animPhase * 2.1));
    drawSparkleStar(ctx, 0, -23 + floatY * 0.7, 2.0, '#fef08a', pulse * 0.85);
  }
}

/**
 * Renders a single genuinely distinct anatomical pet frame.
 * Every breed has unique head shape, muzzle, ears, body ratio, leg length, tail, coat markings & tier shimmer.
 */
export function drawPetBreedPose(
  ctx: CanvasRenderingContext2D,
  breed: PetBreedDef,
  pose: PetPoseIndex,
  cx: number,
  baseY: number,
  scaleFactor = 1,
  animPhase = 0
): void {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scaleFactor * breed.scale, scaleFactor * breed.scale);

  const id = breed.id;
  const isDog = breed.species === 'dog';
  const p = breed.coatPrimary;
  const s = breed.coatSecondary;
  const a = breed.accentColor;
  const eye = breed.eyeColor;

  const isIdle = pose === 0;
  const isWalk = pose === 1;
  const isRun = pose === 2;
  const isSit = pose === 3;
  const isSleep = pose === 4;
  const isHappy = pose === 5;

  // Breathing / bounce dynamics
  const breath = isIdle ? Math.sin(animPhase * 2.0) * 0.65 : 0;
  const happyHop = isHappy ? -Math.abs(Math.sin(animPhase * 5.0)) * 2.8 - 1.6 : 0;
  const runStretch = isRun ? 1.12 : 1.0;

  // Soft ground contact shadow
  ctx.fillStyle = 'rgba(22, 16, 10, 0.30)';
  ctx.beginPath();
  ctx.ellipse(
    0,
    1.2,
    isSleep ? 15.5 : isRun ? 15.0 : id === 'corgi' ? 14.5 : id === 'maine_coon' ? 13.5 : 12.0,
    isSleep ? 5.2 : 4.1,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // --- BREED ANATOMY PROFILES ---
  const bodyRx =
    id === 'corgi'
      ? 12.8
      : id === 'maine_coon'
      ? 11.4
      : id === 'golden_retriever'
      ? 12.0
      : id === 'husky'
      ? 11.6
      : id === 'british_shorthair'
      ? 10.2
      : id === 'persian'
      ? 10.4
      : id === 'bengal'
      ? 10.6
      : id === 'beagle'
      ? 10.6
      : id === 'shiba_inu'
      ? 9.8
      : 9.0;

  const bodyRy =
    id === 'british_shorthair'
      ? 6.7
      : id === 'persian'
      ? 7.0
      : id === 'corgi'
      ? 5.3
      : id === 'bengal'
      ? 5.0
      : id === 'golden_retriever'
      ? 6.3
      : id === 'husky'
      ? 6.2
      : id === 'beagle'
      ? 5.9
      : 5.5;

  const legLen =
    id === 'corgi'
      ? 3.1
      : id === 'husky'
      ? 8.2
      : id === 'golden_retriever'
      ? 7.6
      : id === 'beagle'
      ? 6.0
      : id === 'shiba_inu'
      ? 6.4
      : id === 'bengal'
      ? 6.8
      : id === 'maine_coon'
      ? 6.4
      : id === 'british_shorthair'
      ? 4.9
      : id === 'persian'
      ? 4.7
      : 5.6;

  // Sleeping silhouette (unique proportions preserved!)
  if (isSleep) {
    drawSleepSilhouette(ctx, breed, bodyRx, bodyRy, p, s, a);
    drawTierEffects(ctx, breed, pose, animPhase);
    ctx.restore();
    return;
  }

  const bodyY = (isSit ? -(bodyRy + 2.4) : -(legLen + bodyRy - 0.5)) + breath + happyHop;
  const bodyRot = isSit ? -0.46 : isRun ? (isDog ? -0.08 : -0.04) : isHappy ? -0.14 : 0;
  const headX =
    isSit
      ? -bodyRx * 0.42
      : -bodyRx * (isRun ? 0.88 : 0.72) + (id === 'corgi' ? 0.5 : 0);
  const headY =
    isSit
      ? bodyY - 8.6
      : bodyY - (id === 'husky' || id === 'golden_retriever' ? 6.6 : id === 'persian' || id === 'british_shorthair' ? 4.4 : 5.4);

  // Subtle ambient rim glow for Signature / Premium pets
  if (breed.qualityTier === 'signature') {
    ctx.save();
    ctx.globalAlpha = 0.14 + 0.06 * Math.sin(animPhase * 2.0);
    drawSoftOval(
      ctx,
      0,
      bodyY,
      bodyRx + 6,
      bodyRy + 7,
      id === 'husky' ? '#7dd3fc' : '#fbbf24'
    );
    ctx.restore();
  }

  // --- 1. TAIL (drawn behind body, species & breed-specific physics) ---
  drawBreedTail(ctx, id, isDog, bodyRx, bodyY, isSit, isRun, isHappy, animPhase, p, s, a);

  // --- 2. BACK LEGS ---
  const walkSwing = isWalk ? 0.36 : isRun ? 0.62 : 0;
  const legW =
    id === 'corgi'
      ? 4.0
      : id === 'golden_retriever' || id === 'husky'
      ? 3.7
      : id === 'maine_coon' || id === 'british_shorthair'
      ? 3.4
      : 2.8;
  const isFeathered = id === 'golden_retriever' || id === 'maine_coon';
  const backPawColor =
    id === 'shiba_inu' || id === 'beagle' || id === 'corgi' || id === 'husky' ? s : shadeHex(p, 16);

  if (!isSit) {
    drawPawLeg(
      ctx,
      bodyRx * 0.52,
      bodyY + 1.5,
      happyHop + (isRun ? -1.5 : 0),
      legW,
      shadeHex(p, -22),
      backPawColor,
      isRun ? -walkSwing : walkSwing,
      isFeathered
    );
    drawPawLeg(
      ctx,
      -bodyRx * 0.45,
      bodyY + 2.0,
      happyHop + (isRun ? -1.0 : 0),
      legW,
      shadeHex(p, -18),
      backPawColor,
      isRun ? walkSwing : -walkSwing,
      isFeathered
    );
  }

  // --- 3. BODY (with breed-specific shading & coat anatomy) ---
  ctx.save();
  ctx.translate(0, bodyY);
  ctx.rotate(bodyRot);

  // Fur undercoat outline for crisp cozy readability
  drawSoftOval(ctx, 0, 0, bodyRx * runStretch + 0.8, bodyRy + 0.8, shadeHex(p, -46));

  // Main body gradient for velvety 3D depth
  const bodyGrad = ctx.createLinearGradient(0, -bodyRy, 0, bodyRy);
  bodyGrad.addColorStop(0, shadeHex(p, 22));
  bodyGrad.addColorStop(0.6, p);
  bodyGrad.addColorStop(1, shadeHex(p, -24));
  drawSoftOval(ctx, 0, 0, bodyRx * runStretch, bodyRy, '#000');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, bodyRx * runStretch, bodyRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // Breed-specific torso markings & ruffs
  if (id === 'shiba_inu') {
    // Classic cream urajiro chest & belly
    drawSoftOval(ctx, -bodyRx * 0.42, bodyRy * 0.3, bodyRx * 0.52, bodyRy * 0.58, s, -0.2);
  } else if (id === 'beagle') {
    // Iconic dark tricolor hound saddle blanket + white belly/chest
    drawSoftOval(ctx, 1.5, -1.6, bodyRx * 0.62, bodyRy * 0.68, a, 0.08);
    drawSoftOval(ctx, -bodyRx * 0.46, bodyRy * 0.36, bodyRx * 0.46, bodyRy * 0.52, s);
  } else if (id === 'corgi') {
    // Fluffy white loaf chest + heart-shaped white rump puff
    drawSoftOval(ctx, -bodyRx * 0.55, 1.4, 5.2, 4.4, s);
    drawSoftOval(ctx, bodyRx * 0.72, 0.6, 4.2, 3.8, s);
    drawSoftOval(ctx, 0.5, -2.0, bodyRx * 0.6, 2.8, shadeHex(p, 26));
  } else if (id === 'golden_retriever') {
    // Feathered glossy golden chest mane + sunlit dorsal highlight
    drawSoftOval(ctx, -bodyRx * 0.55, 1.5, 6.2, 5.2, s);
    drawSoftOval(ctx, 1.2, -2.4, bodyRx * 0.7, 2.6, '#f6d47d');
    // Subtle layered golden fur tufts along flank
    ctx.fillStyle = s;
    for (let i = -3; i <= 5; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 3.5);
      ctx.lineTo(i + 2.4, 6.8);
      ctx.lineTo(i + 4.2, 3.4);
      ctx.closePath();
      ctx.fill();
    }
  } else if (id === 'husky') {
    // Dramatic dark wolf-cloak back over thick white snow undercoat
    drawSoftOval(ctx, 0.5, -1.8, bodyRx * 0.85, bodyRy * 0.68, p);
    drawSoftOval(ctx, -bodyRx * 0.52, 2.0, 6.2, 4.8, s);
    drawSoftOval(ctx, 1.0, bodyRy * 0.52, bodyRx * 0.72, 2.6, s);
  } else if (id === 'domestic_shorthair') {
    // Classic mackerel tabby stripes across back
    ctx.strokeStyle = a;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (const sx of [-3.5, 0.2, 3.8, 6.8]) {
      ctx.beginPath();
      ctx.moveTo(sx, -bodyRy + 1.0);
      ctx.quadraticCurveTo(sx + 1.0, -0.5, sx - 0.3, 2.0);
      ctx.stroke();
    }
    drawSoftOval(ctx, -bodyRx * 0.42, 2.4, 4.2, 3.2, s);
  } else if (id === 'british_shorthair') {
    // Velvety plush sheen oval (cobb body)
    drawSoftOval(ctx, 0.5, -2.0, bodyRx * 0.72, bodyRy * 0.42, shadeHex(s, 14));
  } else if (id === 'persian') {
    // Cloud-like scalloped fluffy fur coat
    ctx.fillStyle = s;
    for (const [fx, fy, fr] of [
      [-6, 1.5, 4.6],
      [-1, 3.2, 4.4],
      [4.5, 2.4, 4.5],
      [7.8, -0.4, 4.0],
      [-3, -3.5, 4.2],
      [2.5, -3.6, 4.2],
    ]) {
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'maine_coon') {
    // Regal fluffy neck-to-belly ruff & dark dorsal spine stripes
    drawSoftOval(ctx, -bodyRx * 0.56, 1.6, 6.4, 5.4, s);
    drawSoftOval(ctx, 1.0, -2.2, bodyRx * 0.75, 2.8, a);
    ctx.fillStyle = s;
    for (let i = -4; i <= 4; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 3.6);
      ctx.lineTo(i + 2.2, 7.2);
      ctx.lineTo(i + 4.0, 3.6);
      ctx.closePath();
      ctx.fill();
    }
  } else if (id === 'bengal') {
    // Vivid two-tone golden leopard rosettes
    drawSoftOval(ctx, 0, 2.6, bodyRx * 0.65, 2.4, s);
    drawBengalRosettes(ctx, 0.8, -0.6, bodyRx * 0.82, bodyRy * 0.82, a);
  }

  ctx.restore();

  // --- 4. FRONT LEGS ---
  if (!isSit) {
    drawPawLeg(
      ctx,
      bodyRx * 0.66,
      bodyY + 1.8,
      happyHop + (isRun ? -0.5 : 0),
      legW,
      p,
      backPawColor,
      isRun ? walkSwing : -walkSwing,
      isFeathered
    );
    drawPawLeg(
      ctx,
      -bodyRx * 0.62,
      bodyY + 1.6,
      happyHop + (isRun ? -2.2 : 0),
      legW,
      p,
      backPawColor,
      isRun ? -walkSwing : walkSwing,
      isFeathered
    );
  } else {
    // Neat tucked front paws when sitting
    drawPawLeg(ctx, -3.5, bodyY + 5.5, 0, legW, p, backPawColor, 0.04, isFeathered);
    drawPawLeg(ctx, -0.2, bodyY + 6.0, 0, legW, shadeHex(p, -10), backPawColor, 0.06, isFeathered);
  }

  // --- 5. UNIQUE BREED HEAD, EARS, MUZZLE & EXPRESSION ---
  drawBreedHead(ctx, breed, headX, headY + breath * 0.45, pose, p, s, a, eye);

  // --- 6. SUBTLE PREMIUM / SIGNATURE EFFECTS ---
  drawTierEffects(ctx, breed, pose, animPhase);

  ctx.restore();
}

function drawBreedTail(
  ctx: CanvasRenderingContext2D,
  id: string,
  isDog: boolean,
  bodyRx: number,
  bodyY: number,
  isSit: boolean,
  isRun: boolean,
  isHappy: boolean,
  animPhase: number,
  p: string,
  s: string,
  a: string
): void {
  const wag = isHappy ? Math.sin(animPhase * 9) * 3.8 : Math.sin(animPhase * 2.8) * 1.4;
  const tx = bodyRx - 1.5;
  const ty = bodyY + (isSit ? 3.0 : -0.6);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (id === 'shiba_inu') {
    // Tight cinnamon sickle-curled donut tail
    ctx.strokeStyle = p;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.bezierCurveTo(tx + 6, ty - 6, tx + 2.5, ty - 13, tx - 3.0, ty - 9 + wag * 0.4);
    ctx.stroke();
    ctx.strokeStyle = s;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(tx + 0.5, ty - 8.5, 2.0, -0.5, Math.PI * 0.85);
    ctx.stroke();
  } else if (id === 'beagle') {
    // Straight brisk white-tipped rudder tail
    ctx.strokeStyle = p;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + 4, ty - 6, tx + 6 + wag * 0.8, ty - 12);
    ctx.stroke();
    ctx.strokeStyle = s;
    ctx.lineWidth = 2.9;
    ctx.beginPath();
    ctx.moveTo(tx + 4.8 + wag * 0.5, ty - 9.4);
    ctx.lineTo(tx + 6 + wag * 0.8, ty - 12);
    ctx.stroke();
  } else if (id === 'corgi') {
    // Iconic tiny fluffy bob-tail puff
    drawSoftOval(ctx, tx + 2.2, ty - 1.8 + wag * 0.3, 3.0, 2.6, s);
  } else if (id === 'golden_retriever') {
    // Flowing feathered golden banner plume
    ctx.fillStyle = shadeHex(s, -6);
    ctx.beginPath();
    ctx.moveTo(tx - 1, ty);
    ctx.bezierCurveTo(tx + 10, ty - 4, tx + 11 + wag, ty - 14, tx + 4 + wag, ty - 15);
    ctx.bezierCurveTo(tx + 3, ty - 9, tx + 1, ty - 4, tx - 1, ty);
    ctx.fill();
    ctx.strokeStyle = p;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(tx - 0.5, ty);
    ctx.quadraticCurveTo(tx + 6, ty - 7, tx + 4.5 + wag, ty - 14);
    ctx.stroke();
  } else if (id === 'husky') {
    // Lush curved Arctic snow-wolf brush plume
    ctx.strokeStyle = p;
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.bezierCurveTo(tx + 9, ty - 6, tx + 6 + wag * 0.6, ty - 15, tx - 2.5, ty - 11.5);
    ctx.stroke();
    ctx.strokeStyle = s;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(tx + 1, ty - 2);
    ctx.bezierCurveTo(tx + 7.5, ty - 6, tx + 5 + wag * 0.6, ty - 13, tx - 2, ty - 11);
    ctx.stroke();
  } else if (id === 'persian' || id === 'maine_coon') {
    // Enormous royal bottle-brush plume
    ctx.strokeStyle = p;
    ctx.lineWidth = id === 'maine_coon' ? 6.2 : 6.8;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.bezierCurveTo(
      tx + (isRun ? 10 : 7),
      ty - 8,
      tx + 11 + wag * 0.7,
      ty - 14,
      tx + 4 + wag,
      ty - 17
    );
    ctx.stroke();
    ctx.strokeStyle = id === 'persian' ? '#ffffff' : s;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(tx + 1, ty - 2);
    ctx.quadraticCurveTo(tx + 7, ty - 10, tx + 4 + wag, ty - 16.5);
    ctx.stroke();
  } else if (id === 'british_shorthair') {
    // Thick plush rounded velvet tail
    ctx.strokeStyle = p;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + 6, ty - 3, tx + 8 + wag * 0.6, ty - 10);
    ctx.stroke();
  } else if (id === 'bengal') {
    // Sleek athletic ringed leopard tail
    ctx.strokeStyle = p;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.bezierCurveTo(tx + 7, ty - 4, tx + 11, ty - 11, tx + 6 + wag * 0.8, ty - 16);
    ctx.stroke();
    ctx.strokeStyle = a;
    ctx.lineWidth = 3.3;
    ctx.setLineDash([2.0, 2.2]);
    ctx.beginPath();
    ctx.moveTo(tx + 2, ty - 2);
    ctx.bezierCurveTo(tx + 7, ty - 5, tx + 10.5, ty - 11, tx + 6 + wag * 0.8, ty - 16);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // Domestic shorthair graceful S-curve ringed tail
    ctx.strokeStyle = p;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.bezierCurveTo(tx + 6, ty - 3, tx + 9, ty - 10, tx + 5 + wag * 0.7, ty - 15);
    ctx.stroke();
    if (!isDog) {
      ctx.strokeStyle = a;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tx + 6, ty - 12.5);
      ctx.lineTo(tx + 5 + wag * 0.7, ty - 15);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawBreedHead(
  ctx: CanvasRenderingContext2D,
  breed: PetBreedDef,
  hx: number,
  hy: number,
  pose: PetPoseIndex,
  p: string,
  s: string,
  a: string,
  eye: string
): void {
  const id = breed.id;
  const isHappy = pose === 5;
  ctx.save();
  ctx.translate(hx, hy);

  // Distinct head dimensions per breed
  const headRx =
    id === 'british_shorthair'
      ? 7.2
      : id === 'persian'
      ? 7.4
      : id === 'corgi'
      ? 6.6
      : id === 'golden_retriever'
      ? 6.5
      : id === 'husky'
      ? 6.4
      : id === 'maine_coon'
      ? 6.6
      : id === 'bengal'
      ? 5.8
      : id === 'shiba_inu'
      ? 6.3
      : id === 'beagle'
      ? 6.0
      : 5.8;

  const headRy =
    id === 'british_shorthair' || id === 'persian'
      ? 6.2
      : id === 'bengal'
      ? 5.0
      : id === 'beagle'
      ? 5.6
      : 5.4;

  // --- EARS (distinct per breed!) ---
  drawUniqueEars(ctx, id, p, s, a);

  // --- RUFF / CHEEKS (Persian, Maine Coon, Husky, Shiba, British Shorthair) ---
  if (id === 'persian') {
    drawSoftOval(ctx, 0.5, 2.5, 8.6, 5.4, '#ffffff');
  } else if (id === 'maine_coon') {
    drawSoftOval(ctx, 0.8, 3.2, 7.6, 4.6, s);
  } else if (id === 'husky') {
    drawSoftOval(ctx, 0.8, 2.8, 7.4, 4.2, s);
  } else if (id === 'british_shorthair') {
    // Iconic chubby teddy-bear cheeks
    drawSoftOval(ctx, -3.5, 1.8, 4.2, 3.2, shadeHex(p, 14));
    drawSoftOval(ctx, 3.4, 1.8, 4.2, 3.2, shadeHex(p, 14));
  }

  // Head silhouette outline + shaded base
  drawSoftOval(ctx, 0, 0, headRx + 0.7, headRy + 0.7, shadeHex(p, -46));
  const hGrad = ctx.createLinearGradient(0, -headRy, 0, headRy);
  hGrad.addColorStop(0, shadeHex(p, 24));
  hGrad.addColorStop(1, shadeHex(p, -16));
  ctx.fillStyle = hGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, headRx, headRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // --- BREED FACIAL MARKINGS ---
  if (id === 'shiba_inu') {
    // Classic fox urajiro white mask & expressive dot eyebrows
    drawSoftOval(ctx, -2.0, 2.0, 4.8, 3.1, s);
    drawSoftOval(ctx, -2.8, -1.8, 1.0, 0.6, s);
    drawSoftOval(ctx, 1.6, -1.8, 1.0, 0.6, s);
  } else if (id === 'beagle') {
    // White forehead blaze & velvety muzzle
    drawSoftOval(ctx, -1.8, 1.8, 4.0, 2.8, s);
    drawSoftOval(ctx, -0.6, -1.8, 1.4, 3.2, s);
  } else if (id === 'corgi') {
    // Crisp white fox blaze & wide cheek mask
    drawSoftOval(ctx, -1.6, 1.8, 4.8, 3.0, s);
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.moveTo(-2.5, -5.2);
    ctx.lineTo(-1.0, 0.5);
    ctx.lineTo(0.8, 0.5);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'golden_retriever') {
    // Soft sculpted square golden muzzle
    drawSoftOval(ctx, -3.2, 1.8, 4.2, 2.8, s);
  } else if (id === 'husky') {
    // Iconic dramatic black/white Arctic mask with diamond forehead blaze
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.ellipse(-0.4, -2.0, headRx * 0.9, 3.6, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    drawSoftOval(ctx, -1.6, 1.8, 5.2, 3.4, s);
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.moveTo(-1.0, -4.8);
    ctx.lineTo(-2.3, -1.2);
    ctx.lineTo(-1.0, 0.8);
    ctx.lineTo(0.5, -1.2);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'domestic_shorthair') {
    // Forehead 'M' tabby stripes
    ctx.strokeStyle = a;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-2.2, -3.5);
    ctx.lineTo(-1.2, -1.8);
    ctx.lineTo(-0.2, -3.3);
    ctx.lineTo(0.8, -1.8);
    ctx.lineTo(1.8, -3.5);
    ctx.stroke();
    drawSoftOval(ctx, -2.0, 1.8, 3.1, 2.2, s);
  } else if (id === 'persian') {
    // Flat doll-face white pearl cheeks
    drawSoftOval(ctx, -1.4, 1.9, 4.2, 2.4, '#ffffff');
  } else if (id === 'maine_coon') {
    // Broad square lynx muzzle
    drawSoftOval(ctx, -2.5, 2.0, 3.9, 2.6, s);
  } else if (id === 'bengal') {
    // Distinct mascara tear stripes & sculpted cheetah/leopard cheekbones
    ctx.strokeStyle = a;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-3.2, -0.5);
    ctx.lineTo(-4.4, 1.2);
    ctx.moveTo(1.6, -0.5);
    ctx.lineTo(2.8, 1.2);
    ctx.stroke();
    drawSoftOval(ctx, -2.2, 1.8, 2.8, 2.0, s);
  }

  // --- EYES (vivid expressive shapes!) ---
  if (isHappy) {
    ctx.strokeStyle = '#1e140d';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(-2.6, -0.2, 1.5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(1.2, -0.2, 1.5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else {
    const eyeR = id === 'british_shorthair' || id === 'persian' ? 1.75 : id === 'husky' ? 1.5 : 1.35;
    for (const ex of [-2.8, 1.2]) {
      ctx.fillStyle = eye;
      ctx.beginPath();
      ctx.arc(ex, -0.4, eyeR, 0, Math.PI * 2);
      ctx.fill();
      // Pupil
      ctx.fillStyle = '#17110d';
      ctx.beginPath();
      ctx.arc(ex - 0.15, -0.35, eyeR * 0.48, 0, Math.PI * 2);
      ctx.fill();
      // Bright jewel catchlight
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 0.5, -0.85, eyeR * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // --- NOSE & SMILE ---
  ctx.fillStyle = breed.species === 'cat' ? '#d98a82' : '#261810';
  ctx.beginPath();
  ctx.ellipse(-2.0, 1.9, id === 'golden_retriever' || id === 'husky' ? 1.65 : 1.25, 0.95, 0, 0, Math.PI * 2);
  ctx.fill();

  if (id === 'corgi' || id === 'golden_retriever' || isHappy) {
    ctx.strokeStyle = '#3b2416';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(-2.0, 2.7, 1.8, 0.1, Math.PI - 0.1);
    ctx.stroke();
    if (isHappy && breed.species === 'dog') {
      // Cute happy pink tongue!
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.ellipse(-1.8, 4.1, 1.1, 1.3, 0, 0, Math.PI);
      ctx.fill();
    }
  }

  // Delicate whiskers for cats
  if (breed.species === 'cat') {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 0.65;
    for (const wy of [1.8, 2.6]) {
      ctx.beginPath();
      ctx.moveTo(-4.0, wy);
      ctx.lineTo(-7.2, wy + (wy > 2 ? 0.5 : -0.4));
      ctx.moveTo(0.8, wy);
      ctx.lineTo(4.0, wy + (wy > 2 ? 0.5 : -0.4));
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawUniqueEars(
  ctx: CanvasRenderingContext2D,
  id: string,
  p: string,
  s: string,
  a: string
): void {
  if (id === 'beagle') {
    // Long velvety drop-ears framing cheeks
    drawSoftOval(ctx, -6.2, 1.2, 2.8, 5.4, a, 0.24);
    drawSoftOval(ctx, 5.8, 1.2, 2.6, 5.2, a, -0.2);
    return;
  }
  if (id === 'golden_retriever') {
    // Soft feathered triangular floppy ears
    drawSoftOval(ctx, -5.8, 0.8, 2.9, 4.6, shadeHex(p, -20), 0.35);
    drawSoftOval(ctx, 5.2, 0.8, 2.8, 4.5, shadeHex(p, -20), -0.32);
    return;
  }
  if (id === 'corgi') {
    // HUGE iconic rounded radar bat ears!
    for (const [ex, dir] of [
      [-4.8, -1],
      [3.8, 1],
    ] as const) {
      ctx.fillStyle = p;
      ctx.beginPath();
      ctx.ellipse(ex, -6.2, 3.2, 5.2, dir * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2b8a2';
      ctx.beginPath();
      ctx.ellipse(ex, -5.9, 1.7, 3.2, dir * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (id === 'british_shorthair') {
    // Small rounded ears set wide apart
    for (const ex of [-5.2, 4.6]) {
      ctx.fillStyle = p;
      ctx.beginPath();
      ctx.arc(ex, -4.6, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = s;
      ctx.beginPath();
      ctx.arc(ex, -4.4, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (id === 'maine_coon') {
    // Tall pointed ears with distinct lynx ear-tip tufts!
    for (const [ex, dir] of [
      [-4.2, -1],
      [3.6, 1],
    ] as const) {
      ctx.fillStyle = p;
      ctx.beginPath();
      ctx.moveTo(ex - 2.6, -2.5);
      ctx.lineTo(ex + dir * 1.4, -10.8);
      ctx.lineTo(ex + 2.6, -2.5);
      ctx.closePath();
      ctx.fill();
      // Lynx ear tuft
      ctx.strokeStyle = a;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(ex + dir * 1.4, -10.5);
      ctx.lineTo(ex + dir * 2.2, -13.2);
      ctx.stroke();
      ctx.fillStyle = '#f5e1d2';
      ctx.beginPath();
      ctx.moveTo(ex - 1.2, -3.5);
      ctx.lineTo(ex + dir * 0.8, -8.5);
      ctx.lineTo(ex + 1.2, -3.5);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }
  // Pointed alert ears (Shiba Inu, Husky, Domestic Shorthair, Persian, Bengal)
  const earH = id === 'husky' ? 9.8 : id === 'persian' ? 6.8 : 8.5;
  for (const [ex, dir] of [
    [-4.0, -1],
    [3.4, 1],
  ] as const) {
    ctx.fillStyle = id === 'husky' ? a : p;
    ctx.beginPath();
    ctx.moveTo(ex - 2.6, -2.4);
    ctx.lineTo(ex + dir * 1.0, -earH);
    ctx.lineTo(ex + 2.6, -2.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = id === 'shiba_inu' || id === 'husky' ? s : '#e8b3a6';
    ctx.beginPath();
    ctx.moveTo(ex - 1.2, -3.2);
    ctx.lineTo(ex + dir * 0.6, -earH + 2.0);
    ctx.lineTo(ex + 1.2, -3.2);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSleepSilhouette(
  ctx: CanvasRenderingContext2D,
  breed: PetBreedDef,
  bodyRx: number,
  bodyRy: number,
  p: string,
  s: string,
  a: string
): void {
  const id = breed.id;
  // Curled tail wrapping around body
  ctx.strokeStyle = id === 'golden_retriever' || id === 'husky' || id === 'persian' ? s : p;
  ctx.lineWidth = id === 'maine_coon' || id === 'persian' || id === 'husky' ? 5.6 : 3.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bodyRx - 2, -2.8);
  ctx.quadraticCurveTo(bodyRx + 5.5, -8.5, 1, -0.8);
  ctx.stroke();

  // Curled oval body
  drawSoftOval(ctx, 1, -5.0, bodyRx + 1.6, bodyRy + 0.5, shadeHex(p, -36));
  drawSoftOval(ctx, 1, -5.2, bodyRx + 0.9, bodyRy - 0.1, p);
  drawSoftOval(ctx, -2, -4.0, bodyRx * 0.5, 3.2, s, 0.18);

  if (id === 'bengal') {
    drawBengalRosettes(ctx, 2.5, -5.8, 8.2, 3.8, a);
  }

  // Head tucked peacefully
  drawSoftOval(ctx, -6.2, -6.2, 6.2, 5.2, p, -0.1);
  drawSoftOval(ctx, -7.8, -4.6, 3.6, 2.6, s);
  drawUniqueEars(ctx, id, p, s, a);

  // Peaceful closed eyes
  ctx.strokeStyle = '#24170f';
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.arc(-8.4, -6.2, 1.5, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-4.6, -6.2, 1.5, 0.15, Math.PI - 0.15);
  ctx.stroke();
}

/**
 * Registers all Step 95 / 95.1 textures cleanly on boot (zero external assets, zero paid APIs).
 */
export function registerPetTextures(textures: Phaser.Textures.TextureManager): void {
  // 1. Register all 10 distinct Pet Breed 6-frame spritesheets (48x40 each -> 288x40)
  for (const breed of ALL_PET_BREEDS) {
    if (textures.exists(breed.spriteKey)) continue;
    const fw = 48;
    const fh = 40;
    const frames = 6;
    const canvas = document.createElement('canvas');
    canvas.width = fw * frames;
    canvas.height = fh;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    for (let pose = 0; pose < frames; pose++) {
      drawPetBreedPose(
        ctx,
        breed,
        pose as PetPoseIndex,
        pose * fw + fw / 2,
        fh - 6,
        1.0,
        pose === 5 ? 0.8 : 0
      );
    }
    const tex = textures.addCanvas(breed.spriteKey, canvas);
    if (tex) {
      for (let pose = 0; pose < frames; pose++) {
        tex.add(pose, 0, pose * fw, 0, fw, fh);
      }
    }
  }

  // 2. Town Center Pet Shop Boutique (3x2 building: 164x144) — unchanged premium design
  if (!textures.exists('obj_house_pet_shop')) {
    const c = document.createElement('canvas');
    c.width = 164;
    c.height = 144;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = 'rgba(20, 16, 12, 0.28)';
    ctx.beginPath();
    ctx.ellipse(82, 122, 70, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#9aa19d';
    ctx.beginPath();
    ctx.roundRect(18, 102, 128, 22, 5);
    ctx.fill();
    ctx.fillStyle = '#7b827e';
    ctx.fillRect(18, 114, 128, 10);

    const wallGrad = ctx.createLinearGradient(0, 56, 0, 112);
    wallGrad.addColorStop(0, '#fdf6e7');
    wallGrad.addColorStop(1, '#ede0c6');
    ctx.fillStyle = wallGrad;
    ctx.beginPath();
    ctx.roundRect(22, 58, 120, 52, 3);
    ctx.fill();

    ctx.fillStyle = '#6f4a2b';
    for (const bx of [22, 58, 104, 136]) {
      ctx.fillRect(bx, 58, 6, 54);
    }

    for (const wx of [31, 112]) {
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.roundRect(wx, 72, 23, 28, [11, 11, 2, 2]);
      ctx.fill();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.beginPath();
      ctx.roundRect(wx + 2, 74, 8, 24, [8, 0, 0, 1]);
      ctx.fill();
      ctx.strokeStyle = '#5a3a1e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(wx, 72, 23, 28, [11, 11, 2, 2]);
      ctx.stroke();
      ctx.fillStyle = '#7c4e28';
      ctx.fillRect(wx - 2, 99, 27, 7);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#f472b6' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(wx + 3 + i * 6.2, 97, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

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

    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.2;
    for (let ry = 28; ry <= 54; ry += 8) {
      ctx.beginPath();
      ctx.moveTo(14 + (58 - ry) * 0.6, ry);
      ctx.lineTo(150 - (58 - ry) * 0.6, ry);
      ctx.stroke();
    }

    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#d97706' : '#fef3c7';
      ctx.fillRect(60 + i * 7.4, 59, 7.4, 12);
    }
    ctx.fillStyle = '#92400e';
    ctx.fillRect(58, 57, 48, 3);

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

  // 3. Upgraded Natural Cedar Shingled Dog House (`obj_dog_house`: 60x58)
  if (!textures.exists('obj_dog_house')) {
    const c = document.createElement('canvas');
    c.width = 60;
    c.height = 58;
    const ctx = c.getContext('2d')!;

    drawSoftOval(ctx, 30, 50, 24, 6.5, 'rgba(22, 16, 10, 0.32)');

    // Stone stoop foundation
    ctx.fillStyle = '#8b8d8a';
    ctx.beginPath();
    ctx.roundRect(8, 46, 44, 6, 2);
    ctx.fill();

    // Warm cedar plank walls
    const wGrad = ctx.createLinearGradient(0, 26, 0, 48);
    wGrad.addColorStop(0, '#c88b50');
    wGrad.addColorStop(1, '#9c622e');
    ctx.fillStyle = wGrad;
    ctx.beginPath();
    ctx.roundRect(11, 27, 38, 22, 2);
    ctx.fill();
    ctx.strokeStyle = '#5e3414';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Horizontal wood grain lines
    ctx.strokeStyle = 'rgba(72, 38, 14, 0.32)';
    ctx.lineWidth = 1;
    for (let y = 33; y < 48; y += 5) {
      ctx.beginPath();
      ctx.moveTo(12, y);
      ctx.lineTo(48, y);
      ctx.stroke();
    }

    // Cozy arched doorway + striped dog blanket
    ctx.fillStyle = '#26170d';
    ctx.beginPath();
    ctx.roundRect(21, 31, 18, 18, [9, 9, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#e6b873';
    ctx.fillRect(22, 46, 16, 3);

    // Pitched terracotta shingle roof
    const rGrad = ctx.createLinearGradient(0, 9, 0, 29);
    rGrad.addColorStop(0, '#a84432');
    rGrad.addColorStop(1, '#752b1e');
    ctx.fillStyle = rGrad;
    ctx.beginPath();
    ctx.moveTo(4, 29);
    ctx.lineTo(30, 9);
    ctx.lineTo(56, 29);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#471a12';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Brass bone plaque above doorway
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.roundRect(22, 22, 16, 6, 2);
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(26, 24.2, 8, 1.8);
    ctx.beginPath();
    ctx.arc(25.5, 25, 1.5, 0, Math.PI * 2);
    ctx.arc(34.5, 25, 1.5, 0, Math.PI * 2);
    ctx.fill();

    textures.addCanvas('obj_dog_house', c);
  }

  // 4. Brand-New Exterior Cozy Two-Tier Cat House Chalet (`obj_cat_house`: 60x60)
  if (!textures.exists('obj_cat_house')) {
    const c = document.createElement('canvas');
    c.width = 60;
    c.height = 60;
    const ctx = c.getContext('2d')!;

    drawSoftOval(ctx, 30, 52, 23, 6.5, 'rgba(22, 16, 10, 0.30)');

    // Base plinth
    ctx.fillStyle = '#8b8d8a';
    ctx.beginPath();
    ctx.roundRect(9, 48, 42, 6, 2);
    ctx.fill();

    // Lower cream timber condo body
    ctx.fillStyle = '#ead8bc';
    ctx.beginPath();
    ctx.roundRect(12, 30, 32, 20, 3);
    ctx.fill();
    ctx.strokeStyle = '#6f4a2b';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Scratching post column on right side
    ctx.fillStyle = '#b98f5e';
    ctx.fillRect(45, 22, 6, 28);
    ctx.strokeStyle = '#78552d';
    ctx.lineWidth = 1.1;
    for (let y = 25; y < 49; y += 4) {
      ctx.beginPath();
      ctx.moveTo(45, y);
      ctx.lineTo(51, y + 1);
      ctx.stroke();
    }

    // Elevated perch balcony shelf with plush cushion
    ctx.fillStyle = '#8b5e34';
    ctx.beginPath();
    ctx.roundRect(38, 19, 17, 4, 2);
    ctx.fill();
    drawSoftOval(ctx, 46.5, 18.2, 6.5, 2.5, '#f9a8d4');

    // Cat-ear arched doorway
    ctx.fillStyle = '#2d1c10';
    ctx.beginPath();
    ctx.arc(28, 41, 8.2, Math.PI, 0);
    ctx.lineTo(36.2, 50);
    ctx.lineTo(19.8, 50);
    ctx.closePath();
    ctx.fill();
    // Cute cat-ear peak cutouts
    ctx.beginPath();
    ctx.moveTo(21, 37);
    ctx.lineTo(22.5, 31.5);
    ctx.lineTo(26, 35);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(35, 37);
    ctx.lineTo(33.5, 31.5);
    ctx.lineTo(30, 35);
    ctx.fill();

    // Cozy cushion peeking inside doorway
    ctx.fillStyle = '#f3d5b5';
    ctx.fillRect(21, 47, 14, 3);

    // Curved sage-teal chalet roof
    const roofGrad = ctx.createLinearGradient(0, 12, 0, 31);
    roofGrad.addColorStop(0, '#4f8272');
    roofGrad.addColorStop(1, '#2f5448');
    ctx.fillStyle = roofGrad;
    ctx.beginPath();
    ctx.moveTo(6, 32);
    ctx.lineTo(28, 12);
    ctx.lineTo(48, 32);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1e3830';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Golden bell charm under peak
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(28, 25.5, 2.4, 0, Math.PI * 2);
    ctx.fill();

    textures.addCanvas('obj_cat_house', c);
  }

  // 5. Cozy Woven Cat Sleeping Basket (`obj_furn_cat_bed`: 44x44)
  if (!textures.exists('obj_furn_cat_bed')) {
    const c = document.createElement('canvas');
    c.width = 44;
    c.height = 44;
    const ctx = c.getContext('2d')!;

    drawSoftOval(ctx, 22, 32, 17, 6.5, 'rgba(20, 14, 10, 0.25)');
    drawSoftOval(ctx, 22, 27, 17, 10.5, '#a47148');
    ctx.strokeStyle = '#6f4518';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(22, 27, 17, 10.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    drawSoftOval(ctx, 22, 25.5, 12.5, 7.2, '#f3d5b5');
    drawSoftOval(ctx, 22, 26.2, 8.5, 4.6, '#e7bc91');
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

  // 6. Pet Shop Merchant NPC Sprite Sheet (`npc_pet_merchant` — 4x4 frames, 48x64 each)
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
        drawSoftOval(ctx, ox, oy + 1, 9, 3.5, 'rgba(0,0,0,0.22)');
        ctx.fillStyle = '#4a3525';
        ctx.fillRect(ox - 5, oy - 9, 4, 9);
        ctx.fillRect(ox + 1, oy - 9, 4, 9);
        ctx.fillStyle = '#f5b895';
        ctx.beginPath();
        ctx.roundRect(ox - 8, oy - 27 + bob, 16, 19, 4);
        ctx.fill();
        ctx.fillStyle = '#3f6a58';
        ctx.beginPath();
        ctx.roundRect(ox - 6.5, oy - 24 + bob, 13, 16, 2);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(ox, oy - 15 + bob, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f4cca8';
        ctx.beginPath();
        ctx.arc(ox, oy - 34 + bob, 8.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2d1e19';
        ctx.beginPath();
        ctx.arc(ox, oy - 36.5 + bob, 8.6, Math.PI, 0);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ox + 7, oy - 39 + bob, 3.5, 0, Math.PI * 2);
        ctx.fill();
        if (row !== 3) {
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
 * Helper for React modals to paint a crisp, live-animated pet breed preview directly onto `<canvas>`.
 */
export function renderPetPreviewToCanvas(
  canvas: HTMLCanvasElement,
  breedId: string,
  pose: PetPoseIndex = 0,
  animPhase = 0
): void {
  const breed = getPetBreedDef(breedId);
  if (!breed) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawPetBreedPose(ctx, breed, pose, canvas.width / 2, canvas.height - 10, 1.62, animPhase);
}
