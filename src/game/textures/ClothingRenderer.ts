/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AUNTY_GYI_CATALOG, CLOTHING_RENDER_LAYER_ORDER, getClothingItemById } from '../constants';
import {
  FaceShapeId,
  getDefaultAppearanceForGender,
  HairStyleId,
} from '../data/AppearanceCatalog';
import { ClothingEquipmentSlot, EquippedClothingState } from '../types';
import { CharacterPoseMetrics, getCharacterPoseMetrics, shadeHexColor } from './CharacterAnatomy';
import { drawCharacterFrame } from './CharacterArtRenderer';

export interface CharacterPreviewAppearance {
  faceShape?: FaceShapeId | string;
  hairStyle?: HairStyleId | string;
  hairColor?: string;
  skinTone?: string;
  isBlinking?: boolean;
}

/**
 * Helper to draw contoured tailored trousers (pelvis + hip-to-ankle taper)
 * with consistent 20-frame alignment across standing, walking, and seated poses.
 */
function drawContouredTrousers(
  ctx: CanvasRenderingContext2D,
  m: CharacterPoseMetrics,
  baseCol: string,
  outline: string,
  opts?: { kneeLength?: boolean; beltColor?: string; buckleColor?: string; sideStripeColor?: string }
): void {
  const isSide = m.dirIndex === 1 || m.dirIndex === 2;
  const isBack = m.dirIndex === 3;
  const dirSign: -1 | 1 = m.dirIndex === 1 ? -1 : 1;
  const pLight = shadeHexColor(baseCol, 0.18);
  const pDark = shadeHexColor(baseCol, -0.28);
  const beltY = m.waistY + 0.55;
  const wW = isSide ? m.waistHalfW * 0.68 : m.waistHalfW + 0.25;
  const hW = isSide ? m.hipHalfW * 0.72 : m.hipHalfW + 0.35;

  const drawLeg = (
    hipX: number,
    hipRadius: number,
    fx: number,
    fy: number,
    shaded: boolean
  ) => {
    const topY = m.hipY - 0.8;
    const rawBot = fy - 3.35;
    const botY = opts?.kneeLength ? Math.min(rawBot, m.kneeY + 0.9) : rawBot;
    const ankleHalf = isSide ? 1.55 : 1.38;

    const traceLeg = (pad: number) => {
      ctx.beginPath();
      ctx.moveTo(hipX - hipRadius - pad, topY);
      ctx.quadraticCurveTo((hipX + fx) * 0.5 - hipRadius * 0.75 - pad, m.kneeY, fx - ankleHalf - pad, botY);
      ctx.lineTo(fx + ankleHalf + pad, botY);
      ctx.quadraticCurveTo((hipX + fx) * 0.5 + hipRadius * 0.75 + pad, m.kneeY, hipX + hipRadius + pad, topY);
      ctx.closePath();
    };

    ctx.fillStyle = outline;
    traceLeg(0.38);
    ctx.fill();

    ctx.fillStyle = shaded ? pDark : baseCol;
    traceLeg(0);
    ctx.fill();

    if (!shaded) {
      ctx.strokeStyle = pLight;
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(hipX - hipRadius * 0.32, topY + 1.1);
      ctx.lineTo(fx - ankleHalf * 0.32, botY - 0.9);
      ctx.stroke();
    }

    if (opts?.sideStripeColor && isSide && !shaded) {
      ctx.strokeStyle = opts.sideStripeColor;
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(hipX - dirSign * 0.2, topY + 0.8);
      ctx.lineTo(fx - dirSign * 0.2, botY - 0.5);
      ctx.stroke();
    }

    // Tailored cuff edge
    ctx.fillStyle = shadeHexColor(baseCol, shaded ? -0.35 : -0.14);
    ctx.fillRect(fx - ankleHalf - 0.1, botY - 0.65, (ankleHalf + 0.1) * 2, 0.85);
  };

  if (!isSide) {
    drawLeg(m.centerX - m.hipHalfW * 0.44, m.hipHalfW * 0.54, m.leftFootX, m.leftFootY, m.leftFootLift > 0.1);
    drawLeg(m.centerX + m.hipHalfW * 0.44, m.hipHalfW * 0.54, m.rightFootX, m.rightFootY, m.rightFootLift > 0.1);
  } else {
    const bx = m.dirIndex === 1 ? m.rightFootX : m.leftFootX;
    const by = m.dirIndex === 1 ? m.rightFootY : m.leftFootY;
    const fx = m.dirIndex === 1 ? m.leftFootX : m.rightFootX;
    const fy = m.dirIndex === 1 ? m.leftFootY : m.rightFootY;
    if (m.isStride || m.isSeated) {
      drawLeg(m.centerX - dirSign * 0.35, hW * 0.56, bx, by, true);
    }
    drawLeg(m.centerX - dirSign * 0.35, hW * 0.6, fx, fy, false);
  }

  // Cohesive pelvis/waist bridge so hips are always seamlessly enclosed
  ctx.fillStyle = outline;
  ctx.beginPath();
  ctx.moveTo(m.centerX - wW - 0.35, beltY - 0.25);
  ctx.lineTo(m.centerX - hW - 0.25, m.crotchY + 0.45);
  ctx.quadraticCurveTo(m.centerX, m.crotchY + 0.95, m.centerX + hW + 0.25, m.crotchY + 0.45);
  ctx.lineTo(m.centerX + wW + 0.35, beltY - 0.25);
  ctx.closePath();
  ctx.fill();

  const pg = ctx.createLinearGradient(m.centerX - hW, beltY, m.centerX + hW, m.crotchY);
  pg.addColorStop(0, pLight);
  pg.addColorStop(0.6, baseCol);
  pg.addColorStop(1, pDark);
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.moveTo(m.centerX - wW, beltY);
  ctx.lineTo(m.centerX - hW, m.crotchY + 0.2);
  ctx.quadraticCurveTo(m.centerX, m.crotchY + 0.7, m.centerX + hW, m.crotchY + 0.2);
  ctx.lineTo(m.centerX + wW, beltY);
  ctx.closePath();
  ctx.fill();

  if (opts?.beltColor !== 'none') {
    ctx.fillStyle = opts?.beltColor || '#4e2712';
    ctx.fillRect(m.centerX - wW, beltY, wW * 2, 1.15);
    if (!isBack) {
      ctx.fillStyle = opts?.buckleColor || '#fbbf24';
      ctx.fillRect(m.centerX - 0.75, beltY - 0.05, 1.5, 1.25);
    }
  }
}

/**
 * Pure Canvas 2D Semi-Realistic Clothing Layer & Boutique Preview Renderer.
 * Uses the exact same CharacterPoseMetrics & 20-frame contract as CharacterArtRenderer
 * so garments, hats, shoes, and accessories sit flush with natural body anatomy.
 */
export class ClothingRenderer {
  public static getSupportedGendersForItem(itemId: string): ('male' | 'female')[] {
    const def = getClothingItemById(itemId);
    if (!def) return [];
    if (def.applicableGender === 'male') return ['male'];
    if (def.applicableGender === 'female') return ['female'];
    return ['male', 'female'];
  }

  /**
   * Draws a single frame (0..19) of a clothing item in the 32x44 logical coordinate space.
   */
  public static drawClothingFrame(
    ctx: CanvasRenderingContext2D,
    itemId: string,
    gender: 'male' | 'female',
    frameIndex: number
  ): void {
    const m = getCharacterPoseMetrics(gender, frameIndex, 'standard');
    const outline = 'rgba(24, 17, 13, 0.86)';
    const isSide = m.dirIndex === 1 || m.dirIndex === 2;
    const isBack = m.dirIndex === 3;
    const isFront = m.dirIndex === 0;
    const dirSign: -1 | 1 = m.dirIndex === 1 ? -1 : 1;

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    switch (itemId) {
      // ==================== 1. SUITS (FULL OUTFITS) ====================
      case 'suit_noble_coat':
      case 'suit_emerald_blazer':
      case 'suit_autumn_trench': {
        const isEmerald = itemId === 'suit_emerald_blazer';
        const isTrench = itemId === 'suit_autumn_trench';
        const coatBase = isEmerald ? '#15624a' : isTrench ? '#b48a5a' : '#1e3a66';
        const coatLight = shadeHexColor(coatBase, 0.22);
        const coatDark = shadeHexColor(coatBase, -0.3);
        const trouserCol = isEmerald ? '#1e293b' : isTrench ? '#4a3525' : '#17294a';

        drawContouredTrousers(ctx, m, trouserCol, outline, { beltColor: 'none' });

        const sW = isSide ? m.shoulderHalfW * 0.66 : m.shoulderHalfW + 0.35;
        const wW = isSide ? m.waistHalfW * 0.68 : m.waistHalfW + 0.28;
        const hW = isSide ? m.hipHalfW * 0.72 : m.hipHalfW + (isTrench ? 0.95 : 0.65);
        const coatBottom = m.isSeated
          ? m.hipY + 2.5
          : isTrench
          ? m.kneeY + 1.2
          : m.hipY + 4.8;

        const traceCoat = (pad = 0) => {
          ctx.beginPath();
          ctx.moveTo(m.centerX - m.neckW * 0.62, m.shoulderY - 0.7 - pad * 0.4);
          ctx.quadraticCurveTo(m.centerX - sW * 0.8, m.shoulderY - 0.2, m.centerX - sW - pad, m.shoulderY + 1.2);
          ctx.quadraticCurveTo(m.centerX - wW - pad, m.waistY, m.centerX - hW - pad, coatBottom + pad * 0.4);
          ctx.lineTo(m.centerX + hW + pad, coatBottom + pad * 0.4);
          ctx.quadraticCurveTo(m.centerX + wW + pad, m.waistY, m.centerX + sW + pad, m.shoulderY + 1.2);
          ctx.quadraticCurveTo(m.centerX + sW * 0.8, m.shoulderY - 0.2, m.centerX + m.neckW * 0.62, m.shoulderY - 0.7 - pad * 0.4);
          ctx.closePath();
        };

        ctx.fillStyle = outline;
        traceCoat(0.45);
        ctx.fill();

        const cg = ctx.createLinearGradient(m.centerX - sW, m.shoulderY, m.centerX + sW, coatBottom);
        cg.addColorStop(0, coatLight);
        cg.addColorStop(0.55, coatBase);
        cg.addColorStop(1, coatDark);
        ctx.fillStyle = cg;
        traceCoat(0);
        ctx.fill();

        if (isFront) {
          ctx.fillStyle = isTrench ? '#fef3c7' : '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(m.centerX - 1.7, m.shoulderY);
          ctx.lineTo(m.centerX, m.shoulderY + 3.9);
          ctx.lineTo(m.centerX + 1.7, m.shoulderY);
          ctx.closePath();
          ctx.fill();

          // Tailored lapels
          ctx.fillStyle = coatDark;
          ctx.beginPath();
          ctx.moveTo(m.centerX - 2.6, m.shoulderY + 0.1);
          ctx.lineTo(m.centerX - 0.3, m.shoulderY + 4.4);
          ctx.lineTo(m.centerX - 1.6, m.shoulderY + 4.8);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(m.centerX + 2.6, m.shoulderY + 0.1);
          ctx.lineTo(m.centerX + 0.3, m.shoulderY + 4.4);
          ctx.lineTo(m.centerX + 1.6, m.shoulderY + 4.8);
          ctx.closePath();
          ctx.fill();

          if (!isTrench) {
            ctx.fillStyle = isEmerald ? '#0f766e' : '#991b1b';
            ctx.fillRect(m.centerX - 0.45, m.shoulderY + 0.9, 0.9, 2.2);
          }

          ctx.fillStyle = isTrench ? '#78350f' : '#fbbf24';
          for (const bx of [-1.35, 1.35]) {
            for (const by of [m.waistY - 1.2, m.waistY + 1.1]) {
              ctx.beginPath();
              ctx.arc(m.centerX + bx, by, 0.42, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // Waist sash/belt
        ctx.fillStyle = isTrench ? '#78350f' : isEmerald ? '#064e3b' : '#4e2712';
        ctx.fillRect(m.centerX - wW, m.waistY + 0.3, wW * 2, 1.35);
        if (!isBack) {
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(m.centerX - 0.85, m.waistY + 0.15, 1.7, 1.6);
        }

        const drawCoatSleeve = (sx: number, sy: number, hx: number, hy: number) => {
          const ex = (sx + hx) * 0.5 + (hx >= m.centerX ? 0.35 : -0.35);
          const ey = (sy + hy) * 0.5 - 0.2;
          const cutX = sx + (hx - sx) * 0.82;
          const cutY = sy + (hy - sy) * 0.82;
          ctx.strokeStyle = outline;
          ctx.lineWidth = m.armThickness + 0.9;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(ex, ey);
          ctx.lineTo(cutX, cutY);
          ctx.stroke();
          ctx.strokeStyle = coatBase;
          ctx.lineWidth = m.armThickness + 0.3;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(ex, ey);
          ctx.lineTo(cutX, cutY);
          ctx.stroke();
          ctx.fillStyle = isTrench ? '#92400e' : '#eab308';
          ctx.beginPath();
          ctx.arc(cutX, cutY, m.armThickness * 0.46, 0, Math.PI * 2);
          ctx.fill();
        };

        if (!isSide) {
          drawCoatSleeve(m.centerX - m.shoulderHalfW + 0.45, m.shoulderY + 1.0, m.centerX - m.shoulderHalfW - 0.4, m.shoulderY + m.armLength + m.leftArmSwing * 0.65);
          drawCoatSleeve(m.centerX + m.shoulderHalfW - 0.45, m.shoulderY + 1.0, m.centerX + m.shoulderHalfW + 0.4, m.shoulderY + m.armLength + m.rightArmSwing * 0.65);
        } else {
          drawCoatSleeve(
            m.centerX - dirSign * 0.8,
            m.shoulderY + 1.0,
            m.centerX - dirSign * 0.3 + m.sideArmSwing,
            m.shoulderY + m.armLength + 0.1
          );
        }
        break;
      }

      case 'suit_rose_dress':
      case 'suit_sunflower_sundress': {
        const isSun = itemId === 'suit_sunflower_sundress';
        const roseBase = isSun ? '#eab308' : '#be4f77';
        const roseLight = isSun ? '#fef08a' : '#df749b';
        const roseDark = isSun ? '#ca8a04' : '#8b2f52';
        const sW = isSide ? m.shoulderHalfW * 0.64 : m.shoulderHalfW + 0.15;
        const wW = isSide ? m.waistHalfW * 0.66 : m.waistHalfW + 0.1;
        const skirtFlare = isSide ? m.hipHalfW * 1.08 : m.hipHalfW + 2.6;
        const skirtBot = m.isSeated ? m.groundY - 3.6 : isSun ? m.groundY - 5.2 : m.groundY - 4.0;

        // Fitted boutique bodice
        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.moveTo(m.centerX - m.neckW * 0.62, m.shoulderY - 0.5);
        ctx.quadraticCurveTo(m.centerX - sW, m.shoulderY + 0.5, m.centerX - wW - 0.3, m.waistY + 0.5);
        ctx.lineTo(m.centerX + wW + 0.3, m.waistY + 0.5);
        ctx.quadraticCurveTo(m.centerX + sW, m.shoulderY + 0.5, m.centerX + m.neckW * 0.62, m.shoulderY - 0.5);
        ctx.closePath();
        ctx.fill();

        const bg = ctx.createLinearGradient(m.centerX - sW, m.shoulderY, m.centerX + sW, m.waistY);
        bg.addColorStop(0, roseLight);
        bg.addColorStop(1, roseBase);
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(m.centerX - m.neckW * 0.55, m.shoulderY - 0.1);
        ctx.quadraticCurveTo(m.centerX - sW + 0.3, m.shoulderY + 0.7, m.centerX - wW, m.waistY + 0.4);
        ctx.lineTo(m.centerX + wW, m.waistY + 0.4);
        ctx.quadraticCurveTo(m.centerX + sW - 0.3, m.shoulderY + 0.7, m.centerX + m.neckW * 0.55, m.shoulderY - 0.1);
        ctx.closePath();
        ctx.fill();

        // Draped flowing A-line gown skirt
        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.moveTo(m.centerX - wW - 0.4, m.waistY + 0.1);
        ctx.bezierCurveTo(m.centerX - skirtFlare * 0.7, m.hipY, m.centerX - skirtFlare - 0.4, skirtBot - 1.2, m.centerX - skirtFlare - 0.4, skirtBot + 0.4);
        ctx.quadraticCurveTo(m.centerX, skirtBot + 1.4, m.centerX + skirtFlare + 0.4, skirtBot + 0.4);
        ctx.bezierCurveTo(m.centerX + skirtFlare + 0.4, skirtBot - 1.2, m.centerX + skirtFlare * 0.7, m.hipY, m.centerX + wW + 0.4, m.waistY + 0.1);
        ctx.closePath();
        ctx.fill();

        const skg = ctx.createLinearGradient(m.centerX - skirtFlare, m.waistY, m.centerX + skirtFlare, skirtBot);
        skg.addColorStop(0, roseLight);
        skg.addColorStop(0.55, roseBase);
        skg.addColorStop(1, roseDark);
        ctx.fillStyle = skg;
        ctx.beginPath();
        ctx.moveTo(m.centerX - wW, m.waistY + 0.3);
        ctx.bezierCurveTo(m.centerX - skirtFlare * 0.68, m.hipY, m.centerX - skirtFlare, skirtBot - 1.0, m.centerX - skirtFlare, skirtBot);
        ctx.quadraticCurveTo(m.centerX, skirtBot + 1.0, m.centerX + skirtFlare, skirtBot);
        ctx.bezierCurveTo(m.centerX + skirtFlare, skirtBot - 1.0, m.centerX + skirtFlare * 0.68, m.hipY, m.centerX + wW, m.waistY + 0.3);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = isSun ? '#ffffff' : '#fff1f2';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(m.centerX - skirtFlare + 0.3, skirtBot - 0.35);
        ctx.quadraticCurveTo(m.centerX, skirtBot + 0.65, m.centerX + skirtFlare - 0.3, skirtBot - 0.35);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 241, 242, 0.28)';
        ctx.lineWidth = 0.55;
        for (const px of [-3.2, -1.1, 1.1, 3.2]) {
          ctx.beginPath();
          ctx.moveTo(m.centerX + px * 0.45, m.waistY + 1.4);
          ctx.quadraticCurveTo(m.centerX + px * 0.85, m.hipY + 2.5, m.centerX + px * 1.15, skirtBot - 1.0);
          ctx.stroke();
        }

        // Cream/Sage waist sash & bow
        ctx.fillStyle = isSun ? '#15803d' : '#fde68a';
        ctx.fillRect(m.centerX - wW, m.waistY - 0.1, wW * 2, 1.45);
        if (isFront) {
          ctx.fillStyle = isSun ? '#4ade80' : '#fffbeb';
          ctx.beginPath();
          ctx.ellipse(m.centerX - 0.9, m.waistY + 0.6, 0.95, 0.55, -0.2, 0, Math.PI * 2);
          ctx.ellipse(m.centerX + 0.9, m.waistY + 0.6, 0.95, 0.55, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Puff boutique sleeves
        if (!isSide) {
          for (const side of [-1, 1]) {
            ctx.fillStyle = roseLight;
            ctx.strokeStyle = outline;
            ctx.lineWidth = 0.55;
            ctx.beginPath();
            ctx.ellipse(m.centerX + side * (m.shoulderHalfW - 0.1), m.shoulderY + 1.6, 1.4, 1.85, side * 0.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = roseLight;
          ctx.strokeStyle = outline;
          ctx.lineWidth = 0.55;
          ctx.beginPath();
          ctx.ellipse(m.centerX - dirSign * 0.7, m.shoulderY + 1.6, 1.45, 1.85, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      // ==================== 2. HATS ====================
      case 'hat_straw_sun': {
        const brimRx = isSide ? m.headW * 0.88 : m.headW * 1.04;
        const hatY = m.headTopY + 1.25;
        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.ellipse(m.headCx, hatY + 0.1, brimRx + 0.45, 2.55, 0, 0, Math.PI * 2);
        ctx.fill();

        const sg = ctx.createRadialGradient(m.headCx - 1.5, hatY - 0.5, 1, m.headCx, hatY, brimRx);
        sg.addColorStop(0, '#fde047');
        sg.addColorStop(0.65, '#eab308');
        sg.addColorStop(1, '#a16207');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.ellipse(m.headCx, hatY, brimRx, 2.1, 0, 0, Math.PI * 2);
        ctx.fill();

        // Woven crown covering upper scalp volume cleanly
        ctx.fillStyle = '#ca8a04';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.roundRect(m.headCx - m.headW * 0.52, m.headTopY - 2.35, m.headW * 1.04, 3.5, [1.8, 1.8, 0.5, 0.5]);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#be123c';
        ctx.fillRect(m.headCx - m.headW * 0.52, m.headTopY + 0.15, m.headW * 1.04, 0.9);
        if (isBack || isSide) {
          const bx = isBack ? m.headCx + 2.2 : m.headCx - dirSign * 2.4;
          ctx.fillStyle = '#e11d48';
          ctx.beginPath();
          ctx.ellipse(bx, m.headTopY + 0.85, 1.0, 0.65, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'hat_plum_beret': {
        const tilt = m.dirIndex === 1 ? -0.18 : 0.14;
        const hx = m.headCx + (isSide ? -dirSign * 0.3 : 0.3);
        const hy = m.headTopY + 0.25;

        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.ellipse(hx, hy, m.headW * 0.68 + 0.4, 2.75, tilt, 0, Math.PI * 2);
        ctx.fill();

        const bg = ctx.createRadialGradient(hx - 1.2, hy - 0.8, 0.6, hx, hy, m.headW * 0.68);
        bg.addColorStop(0, '#a855f7');
        bg.addColorStop(0.55, '#7e22ce');
        bg.addColorStop(1, '#4c1d95');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.ellipse(hx, hy, m.headW * 0.68, 2.35, tilt, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.arc(hx - 0.4, hy - 0.2, m.headW * 0.38, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();

        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(hx - m.headW * 0.38, hy + 0.4, 0.62, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'hat_moss_flatcap': {
        const hy = m.headTopY + 0.35;
        const rx = isSide ? m.headW * 0.6 : m.headW * 0.64;

        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.ellipse(m.headCx, hy, rx + 0.45, 2.35, 0, 0, Math.PI * 2);
        ctx.fill();

        const fg = ctx.createLinearGradient(m.headCx - rx, hy - 2, m.headCx + rx, hy + 2);
        fg.addColorStop(0, '#657c4b');
        fg.addColorStop(0.55, '#465832');
        fg.addColorStop(1, '#2b381e');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(m.headCx, hy, rx, 2.0, 0, 0, Math.PI * 2);
        ctx.fill();

        // Front visor peak
        if (isFront || isSide) {
          const px = isSide ? m.headCx + dirSign * (rx * 0.72) : m.headCx;
          const pw = isSide ? 2.8 : m.headW * 0.56;
          ctx.fillStyle = '#253118';
          ctx.strokeStyle = outline;
          ctx.lineWidth = 0.45;
          ctx.beginPath();
          ctx.ellipse(px, hy + 1.35, pw, 0.95, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      case 'hat_cream_beanie': {
        const rx = isSide ? m.headW * 0.56 : m.headW * 0.62;
        const hy = m.headTopY + 0.5;

        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.ellipse(m.headCx, hy - 0.8, rx + 0.45, 3.25, 0, Math.PI, Math.PI * 2);
        ctx.roundRect(m.headCx - rx - 0.45, hy - 0.9, (rx + 0.45) * 2, 2.6, 1.0);
        ctx.fill();

        const cg = ctx.createLinearGradient(m.headCx - rx, hy - 3, m.headCx + rx, hy + 1.5);
        cg.addColorStop(0, '#fffbeb');
        cg.addColorStop(0.6, '#f3e7c9');
        cg.addColorStop(1, '#d6c39b');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(m.headCx, hy - 0.8, rx, 2.85, 0, Math.PI, Math.PI * 2);
        ctx.fill();

        // Ribbed fold cuff
        ctx.fillStyle = '#e7d8b5';
        ctx.strokeStyle = 'rgba(110, 88, 56, 0.35)';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.roundRect(m.headCx - rx, hy - 0.85, rx * 2, 2.1, 0.8);
        ctx.fill();
        ctx.stroke();

        // Knit pom-pom
        ctx.fillStyle = '#fef3c7';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.arc(m.headCx, hy - 3.65, 1.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'hat_daisy_headband': {
        const rx = isSide ? m.headW * 0.5 : m.headW * 0.56;
        const hy = m.headTopY + 1.5;

        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.ellipse(m.headCx, hy + 0.4, rx, 2.15, 0, Math.PI + 0.25, Math.PI * 2 - 0.25);
        ctx.stroke();

        const daisyAngles = isSide
          ? [Math.PI * 1.35, Math.PI * 1.65]
          : [Math.PI * 1.2, Math.PI * 1.5, Math.PI * 1.8];
        for (const a of daisyAngles) {
          const dx = m.headCx + Math.cos(a) * rx;
          const dy = hy + 0.3 + Math.sin(a) * 2.1;
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = outline;
          ctx.lineWidth = 0.35;
          ctx.beginPath();
          ctx.arc(dx, dy, 1.05, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(dx, dy, 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      // ==================== 3. SHOES ====================
      case 'shoes_leather_boots':
      case 'shoes_sky_sneakers':
      case 'shoes_espresso_loafers':
      case 'shoes_ivory_maryjanes': {
        const isBoots = itemId === 'shoes_leather_boots';
        const isSneakers = itemId === 'shoes_sky_sneakers';
        const isMaryJanes = itemId === 'shoes_ivory_maryjanes';

        const mainCol = isBoots
          ? '#78350f'
          : isSneakers
          ? '#0ea5e9'
          : isMaryJanes
          ? '#f5efe6'
          : '#4a2511';
        const lightCol = isBoots
          ? '#b45309'
          : isSneakers
          ? '#7dd3fc'
          : isMaryJanes
          ? '#ffffff'
          : '#784122';
        const darkCol = isBoots
          ? '#451a03'
          : isSneakers
          ? '#0369a1'
          : isMaryJanes
          ? '#d6cbb8'
          : '#291206';
        const soleCol = isSneakers ? '#f8fafc' : isMaryJanes ? '#a88f70' : '#1c100a';
        const shoeH = isBoots ? 4.45 : isSneakers ? 3.25 : 2.95;
        const shoeW = isSide ? 4.05 : 3.6;

        const drawShoe = (fx: number, fy: number, shaded: boolean) => {
          const sx = fx - shoeW / 2 + (isSide ? dirSign * 0.42 : 0);
          const sy = fy - shoeH;

          // Subtle sock cuff inside shoe so ankle/calf meets footwear cleanly
          if (!isBoots) {
            ctx.fillStyle = isMaryJanes ? '#fffbeb' : '#e2e8f0';
            ctx.fillRect(fx - 1.15, sy - 0.65, 2.3, 1.0);
          }

          ctx.fillStyle = outline;
          ctx.beginPath();
          ctx.roundRect(sx - 0.4, sy - 0.3, shoeW + 0.8, shoeH + 0.6, [0.8, 0.8, 1.2, 1.2]);
          ctx.fill();

          const g = ctx.createLinearGradient(sx, sy, sx + shoeW, fy);
          g.addColorStop(0, shaded ? darkCol : lightCol);
          g.addColorStop(1, darkCol);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.roundRect(sx, sy, shoeW, shoeH - 0.8, [0.7, 0.7, 0.9, 0.9]);
          ctx.fill();

          if (isBoots) {
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(sx + shoeW * 0.3, sy + 1.0, 1.1, 0.6);
          } else if (isSneakers) {
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(sx + shoeW * 0.25, sy + 0.45, shoeW * 0.5, 0.4);
            ctx.fillRect(sx + shoeW * 0.25, sy + 1.1, shoeW * 0.5, 0.4);
          } else if (isMaryJanes) {
            // Pearl strap across instep
            ctx.fillStyle = '#d6c3a5';
            ctx.fillRect(sx + 0.3, sy + 0.55, shoeW - 0.6, 0.5);
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(sx + shoeW * 0.5, sy + 0.8, 0.35, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // Loafer penny strap
            ctx.fillStyle = '#f5e6d3';
            ctx.fillRect(sx + shoeW * 0.22, sy + 0.55, shoeW * 0.56, 0.45);
          }

          ctx.fillStyle = soleCol;
          ctx.beginPath();
          ctx.roundRect(sx - 0.15, fy - 1.05, shoeW + 0.3, 1.05, [0.3, 0.3, 0.9, 0.9]);
          ctx.fill();
        };

        if (!isSide) {
          drawShoe(m.leftFootX, m.leftFootY, m.leftFootLift > 0.1);
          drawShoe(m.rightFootX, m.rightFootY, m.rightFootLift > 0.1);
        } else {
          const bx = m.dirIndex === 1 ? m.rightFootX : m.leftFootX;
          const by = m.dirIndex === 1 ? m.rightFootY : m.leftFootY;
          const fx = m.dirIndex === 1 ? m.leftFootX : m.rightFootX;
          const fy = m.dirIndex === 1 ? m.leftFootY : m.rightFootY;
          if (m.isStride || m.isSeated) drawShoe(bx, by, true);
          drawShoe(fx, fy, false);
        }
        break;
      }

      // ==================== 4. T-SHIRTS & TOPS ====================
      case 'tshirt_coral_sunset':
      case 'tshirt_mint_breeze':
      case 'tshirt_cream_cardigan':
      case 'tshirt_indigo_workshirt':
      case 'tshirt_blossom_blouse': {
        const isCoral = itemId === 'tshirt_coral_sunset';
        const isCardigan = itemId === 'tshirt_cream_cardigan';
        const isIndigo = itemId === 'tshirt_indigo_workshirt';
        const isBlouse = itemId === 'tshirt_blossom_blouse';

        const teeBase = isCoral
          ? '#ea6a47'
          : isCardigan
          ? '#f1e7d2'
          : isIndigo
          ? '#36558f'
          : isBlouse
          ? '#f4a5b8'
          : '#2fb693';
        const teeLight = shadeHexColor(teeBase, 0.2);
        const teeDark = shadeHexColor(teeBase, -0.25);
        const sW = isSide ? m.shoulderHalfW * 0.65 : m.shoulderHalfW + 0.18;
        const wW = isSide ? m.waistHalfW * 0.67 : m.waistHalfW + 0.18;
        const teeBot = m.waistY + 1.45;

        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.moveTo(m.centerX - m.neckW * 0.62, m.shoulderY - 0.55);
        ctx.quadraticCurveTo(m.centerX - sW, m.shoulderY + 0.3, m.centerX - wW - 0.35, teeBot + 0.35);
        ctx.lineTo(m.centerX + wW + 0.35, teeBot + 0.35);
        ctx.quadraticCurveTo(m.centerX + sW, m.shoulderY + 0.3, m.centerX + m.neckW * 0.62, m.shoulderY - 0.55);
        ctx.closePath();
        ctx.fill();

        const tg = ctx.createLinearGradient(m.centerX - sW, m.shoulderY, m.centerX + sW, teeBot);
        tg.addColorStop(0, teeLight);
        tg.addColorStop(0.55, teeBase);
        tg.addColorStop(1, teeDark);
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.moveTo(m.centerX - m.neckW * 0.55, m.shoulderY - 0.2);
        ctx.quadraticCurveTo(m.centerX - sW + 0.2, m.shoulderY + 0.5, m.centerX - wW, teeBot);
        ctx.lineTo(m.centerX + wW, teeBot);
        ctx.quadraticCurveTo(m.centerX + sW - 0.2, m.shoulderY + 0.5, m.centerX + m.neckW * 0.55, m.shoulderY - 0.2);
        ctx.closePath();
        ctx.fill();

        if (isFront) {
          if (isCardigan) {
            // Inner crisp tee + cardigan center placket & wood buttons
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(m.centerX - 1.35, m.shoulderY);
            ctx.lineTo(m.centerX + 1.35, m.shoulderY);
            ctx.lineTo(m.centerX, m.shoulderY + 3.8);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#92400e';
            for (const by of [m.shoulderY + 4.3, m.shoulderY + 5.9]) {
              ctx.beginPath();
              ctx.arc(m.centerX, by, 0.38, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (isIndigo) {
            // Classic collar + twin chest pockets
            ctx.fillStyle = '#1e3a5f';
            ctx.fillRect(m.centerX - 0.35, m.shoulderY + 0.6, 0.7, teeBot - m.shoulderY - 0.8);
            ctx.fillStyle = shadeHexColor(teeBase, 0.14);
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
            ctx.lineWidth = 0.45;
            for (const px of [-2.85, 1.05]) {
              ctx.beginPath();
              ctx.roundRect(m.centerX + px, m.shoulderY + 2.1, 1.8, 1.8, 0.35);
              ctx.fill();
              ctx.stroke();
            }
          } else if (isBlouse) {
            // White scalloped collar + rose bow ribbon
            ctx.fillStyle = '#fff1f2';
            ctx.beginPath();
            ctx.ellipse(m.centerX - 1.2, m.shoulderY + 0.55, 1.25, 0.6, 0.2, 0, Math.PI * 2);
            ctx.ellipse(m.centerX + 1.2, m.shoulderY + 0.55, 1.25, 0.6, -0.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#be185d';
            ctx.beginPath();
            ctx.arc(m.centerX, m.shoulderY + 1.35, 0.62, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.strokeStyle = shadeHexColor(teeBase, -0.35);
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.arc(m.centerX, m.shoulderY + 0.2, 1.85, 0.15, Math.PI - 0.15);
            ctx.stroke();

            if (isCoral) {
              ctx.fillStyle = '#fef3c7';
              ctx.beginPath();
              ctx.arc(m.centerX, m.shoulderY + 2.4, 0.36, 0, Math.PI * 2);
              ctx.arc(m.centerX, m.shoulderY + 3.6, 0.36, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.fillStyle = shadeHexColor(teeBase, 0.14);
              ctx.strokeStyle = 'rgba(20, 40, 32, 0.28)';
              ctx.lineWidth = 0.45;
              ctx.beginPath();
              ctx.roundRect(m.centerX + 1.1, m.shoulderY + 2.2, 1.8, 1.9, 0.35);
              ctx.fill();
              ctx.stroke();
            }
          }
        }

        const sleeveFraction = isCardigan ? 0.78 : isIndigo ? 0.6 : 0.45;
        const drawTeeSleeve = (sx: number, sy: number, hx: number, hy: number) => {
          const cutX = sx + (hx - sx) * sleeveFraction;
          const cutY = sy + (hy - sy) * sleeveFraction;
          ctx.strokeStyle = outline;
          ctx.lineWidth = m.armThickness + 0.85;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(cutX, cutY);
          ctx.stroke();
          ctx.strokeStyle = teeBase;
          ctx.lineWidth = m.armThickness + 0.25;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(cutX, cutY);
          ctx.stroke();
        };

        if (!isSide) {
          drawTeeSleeve(m.centerX - m.shoulderHalfW + 0.45, m.shoulderY + 1.0, m.centerX - m.shoulderHalfW - 0.4, m.shoulderY + m.armLength + m.leftArmSwing * 0.65);
          drawTeeSleeve(m.centerX + m.shoulderHalfW - 0.45, m.shoulderY + 1.0, m.centerX + m.shoulderHalfW + 0.4, m.shoulderY + m.armLength + m.rightArmSwing * 0.65);
        } else {
          drawTeeSleeve(
            m.centerX - dirSign * 0.8,
            m.shoulderY + 1.0,
            m.centerX - dirSign * 0.3 + m.sideArmSwing,
            m.shoulderY + m.armLength + 0.1
          );
        }
        break;
      }

      // ==================== 5. PANTS & SKIRTS ====================
      case 'pants_classic_denim': {
        drawContouredTrousers(ctx, m, '#254a8a', outline);
        break;
      }
      case 'pants_olive_chino': {
        drawContouredTrousers(ctx, m, '#5e6b38', outline);
        break;
      }
      case 'pants_charcoal_slacks': {
        drawContouredTrousers(ctx, m, '#334155', outline, { beltColor: '#1e293b', buckleColor: '#cbd5e1' });
        break;
      }
      case 'pants_khaki_shorts': {
        drawContouredTrousers(ctx, m, '#a68b5b', outline, { kneeLength: true });
        break;
      }
      case 'pants_pleated_skirt': {
        const skBase = '#1e3a6d';
        const skLight = '#34589e';
        const skDark = '#112347';
        const wW = isSide ? m.waistHalfW * 0.68 : m.waistHalfW + 0.25;
        const flareW = isSide ? m.hipHalfW * 0.96 : m.hipHalfW + 2.05;
        const topY = m.waistY + 0.5;
        const botY = m.isSeated ? m.hipY + 2.8 : m.kneeY + 0.45;

        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.moveTo(m.centerX - wW - 0.35, topY - 0.25);
        ctx.lineTo(m.centerX - flareW - 0.35, botY + 0.35);
        ctx.quadraticCurveTo(m.centerX, botY + 1.15, m.centerX + flareW + 0.35, botY + 0.35);
        ctx.lineTo(m.centerX + wW + 0.35, topY - 0.25);
        ctx.closePath();
        ctx.fill();

        const sg = ctx.createLinearGradient(m.centerX - flareW, topY, m.centerX + flareW, botY);
        sg.addColorStop(0, skLight);
        sg.addColorStop(0.55, skBase);
        sg.addColorStop(1, skDark);
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(m.centerX - wW, topY);
        ctx.lineTo(m.centerX - flareW, botY);
        ctx.quadraticCurveTo(m.centerX, botY + 0.85, m.centerX + flareW, botY);
        ctx.lineTo(m.centerX + wW, topY);
        ctx.closePath();
        ctx.fill();

        // Crisp pleats & white collegiate stripe
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.lineWidth = 0.55;
        for (const px of [-2.4, -0.8, 0.8, 2.4]) {
          ctx.beginPath();
          ctx.moveTo(m.centerX + px * 0.55, topY + 1.1);
          ctx.lineTo(m.centerX + px * 1.1, botY - 0.2);
          ctx.stroke();
        }
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(m.centerX - flareW + 0.3, botY - 0.55);
        ctx.quadraticCurveTo(m.centerX, botY + 0.3, m.centerX + flareW - 0.3, botY - 0.55);
        ctx.stroke();

        // Waistband
        ctx.fillStyle = skDark;
        ctx.fillRect(m.centerX - wW, topY, wW * 2, 1.15);
        break;
      }

      // ==================== 6. ACCESSORIES ====================
      case 'acc_crimson_scarf': {
        const scBase = '#b91c1c';
        const scLight = '#ef4444';
        const scDark = '#7f1d1d';
        const scY = m.shoulderY + 0.1;
        const scW = isSide ? m.neckW * 1.45 : m.shoulderHalfW * 0.82;

        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.ellipse(m.centerX, scY + 0.5, scW + 0.45, 2.05, 0, 0, Math.PI * 2);
        ctx.fill();

        const sg = ctx.createLinearGradient(m.centerX - scW, scY, m.centerX + scW, scY + 2);
        sg.addColorStop(0, scLight);
        sg.addColorStop(0.55, scBase);
        sg.addColorStop(1, scDark);
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.ellipse(m.centerX, scY + 0.5, scW, 1.65, 0, 0, Math.PI * 2);
        ctx.fill();

        if (!isBack) {
          const tx = isSide ? m.centerX + dirSign * 1.2 : m.centerX + 1.4;
          ctx.fillStyle = outline;
          ctx.beginPath();
          ctx.roundRect(tx - 1.35, scY + 1.0, 2.7, 5.2, 0.7);
          ctx.fill();
          ctx.fillStyle = scBase;
          ctx.beginPath();
          ctx.roundRect(tx - 1.05, scY + 1.1, 2.1, 4.8, 0.5);
          ctx.fill();
          ctx.fillStyle = '#fca5a5';
          ctx.fillRect(tx - 0.9, scY + 5.4, 0.4, 0.65);
          ctx.fillRect(tx - 0.2, scY + 5.4, 0.4, 0.65);
          ctx.fillRect(tx + 0.5, scY + 5.4, 0.4, 0.65);
        }
        break;
      }

      case 'acc_satchel_bag': {
        const leather = '#92400e';
        const leatherLight = '#b45309';
        const strap = '#5a280a';

        ctx.strokeStyle = strap;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        if (!isSide) {
          ctx.moveTo(m.centerX - m.shoulderHalfW * 0.55, m.shoulderY + 0.2);
          ctx.lineTo(m.centerX + m.hipHalfW * 0.78, m.hipY - 0.5);
        } else {
          ctx.moveTo(m.centerX - dirSign * 1.6, m.shoulderY + 0.3);
          ctx.lineTo(m.centerX + dirSign * 1.8, m.hipY - 0.5);
        }
        ctx.stroke();

        const bagX = isSide ? m.centerX + dirSign * 2.1 : m.centerX + m.hipHalfW * 0.75;
        const bagY = m.hipY - 1.4;
        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.roundRect(bagX - 2.3, bagY - 0.4, 4.6, 4.8, 1.0);
        ctx.fill();

        const bg = ctx.createLinearGradient(bagX - 2, bagY, bagX + 2, bagY + 4);
        bg.addColorStop(0, leatherLight);
        bg.addColorStop(1, leather);
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.roundRect(bagX - 1.9, bagY, 3.8, 4.1, 0.8);
        ctx.fill();

        ctx.fillStyle = shadeHexColor(leatherLight, 0.14);
        ctx.beginPath();
        ctx.roundRect(bagX - 1.9, bagY, 3.8, 1.8, 0.6);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(bagX - 0.5, bagY + 1.4, 1.0, 0.9);
        break;
      }

      case 'acc_amber_backpack': {
        const packBase = '#c27834';
        const packDark = '#8b4f1b';
        const strapCol = '#5c3110';

        // Twin padded straps visible from front and back
        if (!isSide) {
          ctx.strokeStyle = strapCol;
          ctx.lineWidth = 1.1;
          for (const sx of [-m.shoulderHalfW * 0.52, m.shoulderHalfW * 0.52]) {
            ctx.beginPath();
            ctx.moveTo(m.centerX + sx, m.shoulderY + 0.1);
            ctx.lineTo(m.centerX + sx * 0.92, m.waistY + 1.6);
            ctx.stroke();
          }
        }

        if (isBack || isSide) {
          const px = isBack ? m.centerX - 3.6 : m.centerX - dirSign * 4.2;
          const pw = isBack ? 7.2 : 3.4;
          const py = m.shoulderY + 0.8;
          const ph = 7.8;

          ctx.fillStyle = outline;
          ctx.beginPath();
          ctx.roundRect(px - 0.35, py - 0.35, pw + 0.7, ph + 0.7, 1.2);
          ctx.fill();

          const g = ctx.createLinearGradient(px, py, px, py + ph);
          g.addColorStop(0, packBase);
          g.addColorStop(1, packDark);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.roundRect(px, py, pw, ph, 1.0);
          ctx.fill();

          // Top canvas flap + twin leather buckle straps
          ctx.fillStyle = '#7c3f14';
          ctx.beginPath();
          ctx.roundRect(px + 0.2, py + 0.2, pw - 0.4, 2.8, 0.7);
          ctx.fill();
          ctx.fillStyle = '#fbbf24';
          if (isBack) {
            ctx.fillRect(px + 1.4, py + 2.4, 0.9, 1.0);
            ctx.fillRect(px + pw - 2.3, py + 2.4, 0.9, 1.0);
          } else {
            ctx.fillRect(px + pw * 0.35, py + 2.4, 0.9, 1.0);
          }
        }
        break;
      }

      case 'acc_floral_ribbon': {
        const ribY = m.shoulderY + 1.25;
        const ribX = isSide ? m.centerX + dirSign * 1.4 : m.centerX;
        if (!isBack) {
          ctx.fillStyle = outline;
          ctx.beginPath();
          ctx.ellipse(ribX - 1.2, ribY, 1.4, 0.9, -0.25, 0, Math.PI * 2);
          ctx.ellipse(ribX + 1.2, ribY, 1.4, 0.9, 0.25, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#eab308';
          ctx.beginPath();
          ctx.ellipse(ribX - 1.15, ribY, 1.15, 0.68, -0.25, 0, Math.PI * 2);
          ctx.ellipse(ribX + 1.15, ribY, 1.15, 0.68, 0.25, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(ribX, ribY, 0.58, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      default:
        break;
    }
  }

  /**
   * Renders the semi-realistic base character matching WorldScene spritesheet
   * for live React profile / wardrobe / shop previews.
   */
  public static drawBasePlayerFrame(
    ctx: CanvasRenderingContext2D,
    gender: 'male' | 'female',
    frameIndex: number,
    appearance?: CharacterPreviewAppearance & {
      hideBaseSkirt?: boolean;
      hideBaseBoots?: boolean;
    }
  ): void {
    const defaults = getDefaultAppearanceForGender(gender);
    drawCharacterFrame(ctx, {
      gender,
      role: 'player',
      skinColor: appearance?.skinTone || defaults.skinTone,
      hairColor: appearance?.hairColor || defaults.hairColor,
      hairStyle: appearance?.hairStyle || defaults.hairStyle,
      faceShape: appearance?.faceShape || defaults.faceShape,
      clothesColor: defaults.clothesColor,
      hideBaseSkirt: appearance?.hideBaseSkirt,
      hideBaseBoots: appearance?.hideBaseBoots,
      isBlinking: appearance?.isBlinking,
      frameIndex,
    });
  }

  /**
   * Renders full semi-realistic character + equipped clothing stack to an HTML canvas.
   */
  public static renderCharacterPreviewCanvas(
    canvas: HTMLCanvasElement,
    gender: 'male' | 'female',
    equipped: EquippedClothingState | undefined | null,
    direction: 0 | 1 | 2 | 3 = 0,
    appearance?: CharacterPreviewAppearance,
    frameOverride?: number
  ): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width || 256;
    const h = canvas.height || 352;
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const frameIndex = typeof frameOverride === 'number' ? frameOverride : direction * 4;
    ctx.save();
    ctx.scale(w / 32, h / 44);

    // Subtle soft studio ground ellipse under feet
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(16, 40.2, 6.2, 1.65, 0, 0, Math.PI * 2);
    ctx.fill();

    const hideBaseSkirt = Boolean(equipped?.pants || equipped?.suit);
    const hideBaseBoots = Boolean(equipped?.shoes);

    this.drawBasePlayerFrame(ctx, gender, frameIndex, {
      ...appearance,
      hideBaseSkirt,
      hideBaseBoots,
    });

    if (equipped) {
      const hasSuit = Boolean(equipped.suit);
      for (const slot of CLOTHING_RENDER_LAYER_ORDER) {
        if (hasSuit && (slot === 'tshirt' || slot === 'pants')) continue;
        const itemId = equipped[slot];
        if (!itemId) continue;
        const def = getClothingItemById(itemId);
        if (!def) continue;
        if (def.applicableGender !== 'both' && def.applicableGender !== gender) continue;
        this.drawClothingFrame(ctx, itemId, gender, frameIndex);
      }
    }

    ctx.restore();
  }

  /**
   * Renders a centered garment/accessory thumbnail cleanly for Shop & Wardrobe cards.
   */
  public static renderClothingItemPreviewCanvas(
    canvas: HTMLCanvasElement,
    itemId: string,
    gender: 'male' | 'female' = 'male'
  ): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width || 128;
    const h = canvas.height || 128;
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const item = AUNTY_GYI_CATALOG.find((c) => c.itemId === itemId);
    if (!item) return;

    const renderGender =
      item.applicableGender === 'female'
        ? 'female'
        : item.applicableGender === 'male'
        ? 'male'
        : gender;

    const scale = w / 32;
    let zoom = 1.6;
    let offsetY = -12;
    let offsetX = 0;
    let previewFrame = 0;

    if (item.category === 'hats') {
      zoom = 1.72;
      offsetY = 4;
    } else if (item.category === 'shoes') {
      zoom = 1.92;
      offsetY = -51;
    } else if (item.category === 'tshirts') {
      zoom = 1.78;
      offsetY = -22;
    } else if (item.category === 'pants') {
      zoom = itemId === 'pants_pleated_skirt' || itemId === 'pants_khaki_shorts' ? 1.72 : 1.48;
      offsetY = itemId === 'pants_pleated_skirt' || itemId === 'pants_khaki_shorts' ? -35 : -33;
    } else if (item.category === 'suits') {
      zoom = 1.24;
      offsetY = -14;
    } else if (item.category === 'accessories') {
      if (item.itemId === 'acc_crimson_scarf' || item.itemId === 'acc_floral_ribbon') {
        zoom = 1.98;
        offsetY = -21;
      } else if (item.itemId === 'acc_amber_backpack') {
        zoom = 1.78;
        offsetY = -22;
        previewFrame = 12; // Back view shows backpack clearly
      } else {
        zoom = 1.82;
        offsetX = -3.5;
        offsetY = -27;
      }
    }

    ctx.save();
    ctx.translate(w / 2 + offsetX * (scale / 2), offsetY * (scale / 2) + h * 0.14);
    ctx.scale(scale * zoom, scale * zoom);
    ctx.translate(-16, 0);
    this.drawClothingFrame(ctx, itemId, renderGender, previewFrame);
    ctx.restore();
  }
}
