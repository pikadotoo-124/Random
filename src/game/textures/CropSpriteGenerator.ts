/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as Phaser from 'phaser';
import { CROP_CATALOG_LIST, CropCatalogEntry } from '../farming/cropCatalog';
import type { CropGrowthStage } from '../types';

/**
 * Procedural Pixel-Art / Stylized Isometric Generator for Step 61:
 * - Wet/dry tilled farmland tile variants & soil burst / harvest sparkle particles
 * - 20 distinct crop species × 5 growth stages = 100 crisp canvas sprites (`crop_<id>_s0..s4`)
 */
export class CropSpriteGenerator {
  public static generateAll(textures: Phaser.Textures.TextureManager): void {
    this.createFarmlandMoistureAndFxTextures(textures);
    for (const crop of CROP_CATALOG_LIST) {
      for (const stage of [0, 1, 2, 3, 4] as CropGrowthStage[]) {
        const key = `crop_${crop.id}_s${stage}`;
        if (!textures.exists(key)) {
          const canvas = this.renderCropSpriteCanvas(crop, stage);
          textures.addCanvas(key, canvas);
        }
      }
    }
  }

  private static createFarmlandMoistureAndFxTextures(textures: Phaser.Textures.TextureManager): void {
    // Moist watered farmland tile (rich dark chocolate loam + subtle glossy water sheen)
    if (!textures.exists('tile_farmland_wet')) {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;

      ctx.fillStyle = '#331908';
      ctx.beginPath();
      ctx.moveTo(32, 0);
      ctx.lineTo(64, 16);
      ctx.lineTo(32, 32);
      ctx.lineTo(0, 16);
      ctx.closePath();
      ctx.fill();

      // Deep dark furrows
      ctx.strokeStyle = '#1f0e04';
      ctx.lineWidth = 1.4;
      for (let i = -1; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(16 + i * 10, 8 + i * 5);
        ctx.lineTo(44 + i * 10, 22 + i * 5);
        ctx.stroke();
      }

      // Moist sheen ridge highlights
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
      ctx.lineWidth = 1.0;
      for (let i = -1; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(18 + i * 10, 7 + i * 5);
        ctx.lineTo(45 + i * 10, 20.5 + i * 5);
        ctx.stroke();
      }

      textures.addCanvas('tile_farmland_wet', canvas);
    }

    // Soil clod burst particle for planting
    if (!textures.exists('fx_soil_clod')) {
      const c = document.createElement('canvas');
      c.width = 8;
      c.height = 8;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#451a03';
      ctx.fillRect(1, 2, 6, 4);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(2, 1, 4, 3);
      textures.addCanvas('fx_soil_clod', c);
    }

    // Ready-to-harvest golden twinkle sparkle
    if (!textures.exists('fx_harvest_sparkle')) {
      const c = document.createElement('canvas');
      c.width = 12;
      c.height = 12;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(7.5, 4.5);
      ctx.lineTo(12, 6);
      ctx.lineTo(7.5, 7.5);
      ctx.lineTo(6, 12);
      ctx.lineTo(4.5, 7.5);
      ctx.lineTo(0, 6);
      ctx.lineTo(4.5, 4.5);
      ctx.closePath();
      ctx.fill();
      textures.addCanvas('fx_harvest_sparkle', c);
    }
  }

  private static renderCropSpriteCanvas(
    crop: CropCatalogEntry,
    stage: CropGrowthStage
  ): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 48;
    c.height = 56;
    const ctx = c.getContext('2d')!;
    const cx = 24;
    const groundY = 44;

    // Grounded ambient soil mound at planting base
    ctx.fillStyle = 'rgba(28, 14, 5, 0.36)';
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 1, stage === 0 ? 11 : 14, stage === 0 ? 5 : 6.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Small tilled earth mound
    ctx.fillStyle = '#5c3114';
    ctx.beginPath();
    ctx.ellipse(cx, groundY, 10, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (stage === 0) {
      this.drawStage0SeedMound(ctx, cx, groundY, crop);
      return c;
    }

    if (stage === 1) {
      this.drawStage1Sprout(ctx, cx, groundY, crop);
      return c;
    }

    // Stages 2, 3, 4: Archetype-specific botanical growth
    switch (crop.visualArchetype) {
      case 'paddy_grain':
      case 'wheat_grain':
        this.drawGrainTuft(ctx, cx, groundY, crop, stage);
        break;
      case 'tall_corn':
        this.drawTallCorn(ctx, cx, groundY, crop, stage);
        break;
      case 'leafy_tuber':
      case 'bush_pod':
      case 'pepper_bush':
      case 'eggplant_bush':
      case 'berry_shrub':
      case 'berry_runner':
        this.drawFruitingBush(ctx, cx, groundY, crop, stage);
        break;
      case 'vine_trellis_red':
      case 'vine_trellis_green':
      case 'grape_trellis':
        this.drawTrellisVine(ctx, cx, groundY, crop, stage);
        break;
      case 'ground_gourd':
      case 'ground_melon_striped':
      case 'ground_melon_golden':
        this.drawGroundMelonOrPumpkin(ctx, cx, groundY, crop, stage);
        break;
      case 'flower_sunflower':
      case 'flower_tulip':
      case 'flower_rose':
      case 'flower_lavender':
      case 'flower_chrysanthemum':
        this.drawDecorativeFlower(ctx, cx, groundY, crop, stage);
        break;
    }

    return c;
  }

  private static drawStage0SeedMound(
    ctx: CanvasRenderingContext2D,
    cx: number,
    gy: number,
    crop: CropCatalogEntry
  ): void {
    // Three distinct seeds nestled in freshly patted soil
    const seedCol =
      crop.category === 'grain_basic'
        ? '#fde047'
        : crop.category === 'flowers'
        ? '#f5d0fe'
        : crop.category === 'fruits_vines'
        ? '#fca5a5'
        : '#fef08a';
    for (const [ox, oy] of [[-4, -1], [0, 1], [4, -0.5]]) {
      ctx.fillStyle = '#291406';
      ctx.beginPath();
      ctx.ellipse(cx + ox, gy + oy, 2.4, 1.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = seedCol;
      ctx.beginPath();
      ctx.ellipse(cx + ox, gy + oy - 0.5, 1.8, 1.1, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Tiny species sprout hint dot
    ctx.fillStyle = '#84cc16';
    ctx.fillRect(cx - 1, gy - 3, 2, 2);
  }

  private static drawStage1Sprout(
    ctx: CanvasRenderingContext2D,
    cx: number,
    gy: number,
    crop: CropCatalogEntry
  ): void {
    const isGrassMonocot =
      crop.visualArchetype === 'paddy_grain' ||
      crop.visualArchetype === 'wheat_grain' ||
      crop.visualArchetype === 'tall_corn';

    if (isGrassMonocot) {
      // Crisp tender green shoot blades
      for (const [dx, h, lean] of [[-3, 8, -2], [0, 11, 0], [3, 9, 2]]) {
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(cx + dx, gy);
        ctx.quadraticCurveTo(cx + dx + lean * 0.5, gy - h * 0.6, cx + dx + lean, gy - h);
        ctx.stroke();

        ctx.strokeStyle = '#84cc16';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx + dx, gy);
        ctx.quadraticCurveTo(cx + dx + lean * 0.5, gy - h * 0.6, cx + dx + lean, gy - h);
        ctx.stroke();
      }
      return;
    }

    // Twin cotyledon sprout leaves
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, gy);
    ctx.lineTo(cx, gy - 8);
    ctx.stroke();

    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, gy);
    ctx.lineTo(cx, gy - 8);
    ctx.stroke();

    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.ellipse(cx + dir * 4.2, gy - 8.5, 4.2, 2.3, dir * -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#86efac';
      ctx.beginPath();
      ctx.ellipse(cx + dir * 4.0, gy - 9.0, 3.2, 1.7, dir * -0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private static drawGrainTuft(
    ctx: CanvasRenderingContext2D,
    cx: number,
    gy: number,
    crop: CropCatalogEntry,
    stage: CropGrowthStage
  ): void {
    const isRice = crop.id === 'rice';
    const blades = stage === 2 ? 5 : 7;
    const height = stage === 2 ? 17 : stage === 3 ? 23 : 26;
    const stemCol = stage === 4 ? (isRice ? '#a3e635' : '#ca8a04') : crop.foliageColor;

    for (let i = 0; i < blades; i++) {
      const frac = (i / (blades - 1)) * 2 - 1; // -1..1
      const baseX = cx + frac * 7;
      const tipX = cx + frac * 11 + (stage === 4 && isRice ? 2 : 0);
      const tipY = gy - height + Math.abs(frac) * 4;

      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(baseX, gy);
      ctx.quadraticCurveTo(baseX + frac * 3, gy - height * 0.55, tipX, tipY);
      ctx.stroke();

      ctx.strokeStyle = stemCol;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(baseX, gy);
      ctx.quadraticCurveTo(baseX + frac * 3, gy - height * 0.55, tipX, tipY);
      ctx.stroke();

      if (stage >= 3) {
        const grainCol = stage === 4 ? crop.accentColor : '#bef264';
        ctx.fillStyle = grainCol;
        ctx.beginPath();
        if (isRice && stage === 4) {
          // Drooping golden rice panicle
          ctx.ellipse(tipX + 2.2, tipY + 2.6, 3.3, 1.8, 0.7, 0, Math.PI * 2);
        } else {
          // Upright bearded wheat ear
          ctx.ellipse(tipX, tipY + 1, 2.2, 4.2, frac * 0.25, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    }
  }

  private static drawTallCorn(
    ctx: CanvasRenderingContext2D,
    cx: number,
    gy: number,
    crop: CropCatalogEntry,
    stage: CropGrowthStage
  ): void {
    const h = stage === 2 ? 20 : stage === 3 ? 29 : 34;

    // Two stalks in clump
    for (const offset of [-3.5, 3.5]) {
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx + offset, gy);
      ctx.lineTo(cx + offset * 0.85, gy - h);
      ctx.stroke();

      ctx.strokeStyle = crop.foliageColor;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(cx + offset, gy);
      ctx.lineTo(cx + offset * 0.85, gy - h);
      ctx.stroke();

      // Long arching corn leaves
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.ellipse(
          cx + offset + side * 6.5,
          gy - h * 0.52,
          6.5,
          2.0,
          side * 0.45,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // Golden tassel at top
      if (stage >= 3) {
        ctx.fillStyle = stage === 4 ? '#fde047' : '#d9f99d';
        ctx.fillRect(cx + offset * 0.85 - 1.5, gy - h - 4, 3, 4);
      }

      // Plump corn cobs peeking out
      if (stage >= 3) {
        const cobY = gy - h * 0.48;
        ctx.fillStyle = stage === 4 ? '#facc15' : '#a3e635';
        ctx.beginPath();
        ctx.ellipse(cx + offset + (offset < 0 ? -3 : 3), cobY, 2.4, 4.5, offset < 0 ? -0.35 : 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private static drawFruitingBush(
    ctx: CanvasRenderingContext2D,
    cx: number,
    gy: number,
    crop: CropCatalogEntry,
    stage: CropGrowthStage
  ): void {
    const r = stage === 2 ? 9 : stage === 3 ? 11.5 : 13;
    const cy = gy - r * 0.88;

    // Outline silhouette
    ctx.fillStyle = '#0f2918';
    ctx.beginPath();
    ctx.arc(cx - 5, cy + 2, r * 0.68, 0, Math.PI * 2);
    ctx.arc(cx + 5, cy + 2, r * 0.68, 0, Math.PI * 2);
    ctx.arc(cx, cy - 3, r * 0.78, 0, Math.PI * 2);
    ctx.fill();

    // Lush leaf canopy
    ctx.fillStyle = crop.foliageColor;
    ctx.beginPath();
    ctx.arc(cx - 5, cy + 2, r * 0.58, 0, Math.PI * 2);
    ctx.arc(cx + 5, cy + 2, r * 0.58, 0, Math.PI * 2);
    ctx.arc(cx, cy - 3, r * 0.68, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(cx - 2, cy - 5, r * 0.36, 0, Math.PI * 2);
    ctx.fill();

    if (stage === 2) return;

    // Stage 3 unripe buds/blossoms; Stage 4 ripe colorful produce
    if (crop.id === 'potato') {
      // White blossoms at Stage 3; golden tubers peeking at soil mound at Stage 4
      if (stage === 3) {
        for (const [fx, fy] of [[-4, -6], [4, -4], [0, -9]]) {
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.arc(cx + fx, cy + fy, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        for (const [tx, ty] of [[-5, -1], [0, 1], [5, -1]]) {
          ctx.fillStyle = '#78350f';
          ctx.beginPath();
          ctx.ellipse(cx + tx, gy + ty, 3.6, 2.4, 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#eab308';
          ctx.beginPath();
          ctx.ellipse(cx + tx, gy + ty - 0.5, 2.8, 1.8, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      return;
    }

    const fruitPositions = [
      [-6, 1],
      [0, -4],
      [6, 0],
      [-2, 5],
      [4, 5],
    ];
    for (const [fx, fy] of fruitPositions) {
      const px = cx + fx;
      const py = cy + fy;
      if (crop.id === 'chili') {
        ctx.fillStyle = stage === 4 ? '#ef4444' : '#84cc16';
        ctx.beginPath();
        ctx.ellipse(px, py + 1.5, 1.8, 4.2, 0.25, 0, Math.PI * 2);
        ctx.fill();
      } else if (crop.id === 'eggplant') {
        ctx.fillStyle = stage === 4 ? '#6b21a8' : '#a3e635';
        ctx.beginPath();
        ctx.ellipse(px, py + 1.5, 2.8, 4.5, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(px - 1, py - 0.5, 1.4, 2);
      } else if (crop.id === 'soybean') {
        ctx.fillStyle = stage === 4 ? '#d9f99d' : '#86efac';
        ctx.beginPath();
        ctx.ellipse(px, py, 3.2, 1.5, 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (crop.id === 'strawberry') {
        ctx.fillStyle = stage === 4 ? '#f43f5e' : '#fef2f2';
        ctx.beginPath();
        ctx.arc(px, py, stage === 4 ? 2.6 : 1.9, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Blueberry
        ctx.fillStyle = stage === 4 ? '#2563eb' : '#93c5fd';
        ctx.beginPath();
        ctx.arc(px, py, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dbeafe';
        ctx.fillRect(px - 0.8, py - 1.2, 1, 1);
      }
    }
  }

  private static drawTrellisVine(
    ctx: CanvasRenderingContext2D,
    cx: number,
    gy: number,
    crop: CropCatalogEntry,
    stage: CropGrowthStage
  ): void {
    const h = stage === 2 ? 22 : 31;

    // Wooden A-frame / arbor trellis stakes
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - 7, gy);
    ctx.lineTo(cx - 5, gy - h);
    ctx.moveTo(cx + 7, gy);
    ctx.lineTo(cx + 5, gy - h);
    ctx.moveTo(cx - 8, gy - h * 0.65);
    ctx.lineTo(cx + 8, gy - h * 0.65);
    ctx.stroke();

    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - 7, gy);
    ctx.lineTo(cx - 5, gy - h);
    ctx.moveTo(cx + 7, gy);
    ctx.lineTo(cx + 5, gy - h);
    ctx.moveTo(cx - 8, gy - h * 0.65);
    ctx.lineTo(cx + 8, gy - h * 0.65);
    ctx.stroke();

    // Climbing leafy canopy
    ctx.fillStyle = crop.foliageColor;
    for (const [lx, ly, rad] of [
      [-4, -h * 0.35, 6],
      [4, -h * 0.45, 6],
      [0, -h * 0.72, 7.5],
      [-5, -h * 0.78, 5.2],
      [5, -h * 0.80, 5.2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx + lx, gy + ly, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    if (stage < 3) return;

    // Hanging fruits
    const spots = [
      [-5, -h * 0.42],
      [4, -h * 0.56],
      [0, -h * 0.30],
      [-2, -h * 0.74],
    ];
    for (const [fx, fy] of spots) {
      const px = cx + fx;
      const py = gy + fy;
      if (crop.id === 'tomato') {
        ctx.fillStyle = stage === 4 ? '#ef4444' : '#84cc16';
        ctx.beginPath();
        ctx.arc(px, py, 3.0, 0, Math.PI * 2);
        ctx.fill();
        if (stage === 4) {
          ctx.fillStyle = '#fecaca';
          ctx.fillRect(px - 1, py - 1.5, 1.3, 1.3);
        }
      } else if (crop.id === 'cucumber') {
        ctx.fillStyle = stage === 4 ? '#22c55e' : '#bbf7d0';
        ctx.beginPath();
        ctx.ellipse(px, py + 2, 1.8, 4.4, 0.1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Grape cluster triangle
        const gCol = stage === 4 ? '#9333ea' : '#bef264';
        ctx.fillStyle = gCol;
        for (const [gx, gyOff] of [[-1.5, 0], [1.5, 0], [0, 2.2], [-1, 2.2], [1, 2.2], [0, 4.2]]) {
          ctx.beginPath();
          ctx.arc(px + gx, py + gyOff, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  private static drawGroundMelonOrPumpkin(
    ctx: CanvasRenderingContext2D,
    cx: number,
    gy: number,
    crop: CropCatalogEntry,
    stage: CropGrowthStage
  ): void {
    // Broad creeping vine tendrils & large ground leaves
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 12, gy + 1);
    ctx.quadraticCurveTo(cx, gy - 5, cx + 12, gy);
    ctx.stroke();

    for (const [lx, ly, rad] of [[-9, -3, 5.5], [9, -2, 5.2], [-3, -7, 5]]) {
      ctx.fillStyle = crop.foliageColor;
      ctx.beginPath();
      ctx.arc(cx + lx, gy + ly, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    if (stage === 2) {
      // Yellow squash blossom
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(cx + 3, gy - 5, 2.6, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const r = stage === 3 ? 5.8 : 8.4;
    const fruitY = gy - r * 0.55;

    ctx.fillStyle = '#142611';
    ctx.beginPath();
    ctx.ellipse(cx + 1, fruitY, r + 1.1, r * 0.84 + 1.1, 0, 0, Math.PI * 2);
    ctx.fill();

    if (crop.id === 'pumpkin') {
      ctx.fillStyle = stage === 4 ? '#f97316' : '#84cc16';
      ctx.beginPath();
      ctx.ellipse(cx + 1, fruitY, r, r * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();
      // Pumpkin ribs + curly stem
      ctx.strokeStyle = stage === 4 ? '#c2410c' : '#4d7c0f';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(cx + 1, fruitY, r * 0.48, r * 0.80, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#365314';
      ctx.fillRect(cx, fruitY - r * 0.88 - 2, 2.2, 3.2);
    } else if (crop.id === 'watermelon') {
      ctx.fillStyle = stage === 4 ? '#15803d' : '#4ade80';
      ctx.beginPath();
      ctx.ellipse(cx + 1, fruitY, r + 1, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 1.4;
      for (const rx of [-3, 1, 5]) {
        ctx.beginPath();
        ctx.moveTo(cx + rx, fruitY - r * 0.65);
        ctx.lineTo(cx + rx, fruitY + r * 0.65);
        ctx.stroke();
      }
    } else {
      // Golden melon
      ctx.fillStyle = stage === 4 ? '#d9f99d' : '#86efac';
      ctx.beginPath();
      ctx.ellipse(cx + 1, fruitY, r, r * 0.84, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  }

  private static drawDecorativeFlower(
    ctx: CanvasRenderingContext2D,
    cx: number,
    gy: number,
    crop: CropCatalogEntry,
    stage: CropGrowthStage
  ): void {
    const h =
      crop.id === 'sunflower'
        ? stage === 2
          ? 20
          : stage === 3
          ? 28
          : 33
        : stage === 2
        ? 15
        : stage === 3
        ? 20
        : 24;

    const stems = crop.id === 'tulip' || crop.id === 'lavender' ? [-4, 0, 4] : [0];
    for (const sx of stems) {
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = crop.id === 'sunflower' ? 3.2 : 2.3;
      ctx.beginPath();
      ctx.moveTo(cx + sx * 0.5, gy);
      ctx.lineTo(cx + sx, gy - h);
      ctx.stroke();

      ctx.strokeStyle = crop.foliageColor;
      ctx.lineWidth = crop.id === 'sunflower' ? 2.0 : 1.3;
      ctx.beginPath();
      ctx.moveTo(cx + sx * 0.5, gy);
      ctx.lineTo(cx + sx, gy - h);
      ctx.stroke();
    }

    // Side leaves
    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(cx + dir * 5.5, gy - h * 0.42, 4.8, 2.0, dir * -0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (stage === 2) {
      // Tight green sepal bud
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(cx, gy - h, 3.2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (stage === 3) {
      // Swelling colored bud
      for (const sx of stems) {
        ctx.fillStyle = crop.accentColor;
        ctx.beginPath();
        ctx.arc(cx + sx, gy - h - 1, crop.id === 'sunflower' ? 4.5 : 3.0, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    // Stage 4: Full ornate bloom!
    if (crop.id === 'sunflower') {
      const by = gy - h - 1;
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.ellipse(
          cx + Math.cos(ang) * 7.5,
          by + Math.sin(ang) * 7.5,
          3.8,
          2.0,
          ang,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.arc(cx, by, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.arc(cx - 1, by - 1, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (crop.id === 'tulip') {
      for (const sx of stems) {
        const by = gy - h - 2;
        ctx.fillStyle = '#be123c';
        ctx.beginPath();
        ctx.ellipse(cx + sx, by, 3.3, 4.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.ellipse(cx + sx, by - 0.8, 2.4, 3.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (crop.id === 'rose') {
      for (const [rx, ry] of [[-4, -h + 4], [4, -h + 5], [0, -h - 1]]) {
        ctx.fillStyle = '#881337';
        ctx.beginPath();
        ctx.arc(cx + rx, gy + ry, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.arc(cx + rx, gy + ry - 0.5, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fda4af';
        ctx.fillRect(cx + rx - 1, gy + ry - 1.5, 1.5, 1.5);
      }
    } else if (crop.id === 'lavender') {
      for (const sx of stems) {
        for (let k = 0; k < 4; k++) {
          ctx.fillStyle = k % 2 === 0 ? '#9333ea' : '#c084fc';
          ctx.beginPath();
          ctx.arc(cx + sx + (k % 2 === 0 ? -0.8 : 0.8), gy - h + 4 - k * 3.0, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      // Chrysanthemum golden pom-pom bloom
      const by = gy - h - 1;
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#fef08a';
        ctx.beginPath();
        ctx.ellipse(
          cx + Math.cos(ang) * 5.8,
          by + Math.sin(ang) * 5.8,
          3.4,
          1.7,
          ang,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(cx, by, 3.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
