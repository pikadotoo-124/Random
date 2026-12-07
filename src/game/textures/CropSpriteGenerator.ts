/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as Phaser from 'phaser';
import { CROP_CATALOG_LIST, CropCatalogEntry } from '../farming/cropCatalog';
import type { CropGrowthStage } from '../types';

/**
 * Procedural Pixel-Art / Stylized Isometric Generator (Step 66 Botanical Upgrade):
 * - Wet/dry tilled farmland tile variants & species-matched harvest/soil FX particles
 * - 20 distinct crop species × 5 bespoke botanical growth stages = 100 crisp canvas sprites (`crop_<id>_s0..s4`)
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

    // Soil clod burst particle for planting & root digging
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

    // Species-tintable petal / fruit droplet burst particle (white base for setTint)
    if (!textures.exists('fx_harvest_petal')) {
      const c = document.createElement('canvas');
      c.width = 10;
      c.height = 10;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(5, 5, 4.0, 2.5, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(4, 4, 2, 2);
      textures.addCanvas('fx_harvest_petal', c);
    }

    // Golden grain chaff / stalk fleck for reaping animations
    if (!textures.exists('fx_harvest_chaff')) {
      const c = document.createElement('canvas');
      c.width = 10;
      c.height = 8;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#facc15';
      ctx.fillRect(1, 3, 7, 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(2, 2, 5, 1.5);
      textures.addCanvas('fx_harvest_chaff', c);
    }

    // Fresh golden potato tuber pop particle
    if (!textures.exists('fx_harvest_tuber')) {
      const c = document.createElement('canvas');
      c.width = 10;
      c.height = 10;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.ellipse(5, 5, 4.2, 3.2, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.ellipse(5, 4.6, 3.3, 2.4, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(3.5, 3.3, 1.5, 1);
      textures.addCanvas('fx_harvest_tuber', c);
    }

    // Brief cut stubble / cleared soil settle marker after reaping
    if (!textures.exists('fx_harvest_stubble')) {
      const c = document.createElement('canvas');
      c.width = 28;
      c.height = 18;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#5c3114';
      ctx.beginPath();
      ctx.ellipse(14, 13, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 1.8;
      for (const [sx, h] of [[9, 5], [13, 6], [17, 5], [20, 4]]) {
        ctx.beginPath();
        ctx.moveTo(sx, 12);
        ctx.lineTo(sx + (sx > 14 ? 1 : -1), 12 - h);
        ctx.stroke();
      }
      textures.addCanvas('fx_harvest_stubble', c);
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

    // Grounded ambient soil shadow & tilled mound
    ctx.fillStyle = 'rgba(28, 14, 5, 0.36)';
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 1.2, stage === 0 ? 11.5 : 14, stage === 0 ? 5.2 : 6.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Paddy puddle sheen for Rice
    if (crop.id === 'rice') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.beginPath();
      ctx.ellipse(cx, groundY + 0.5, 13, 5.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    ctx.fillStyle = crop.id === 'strawberry' || crop.id === 'blueberry' ? '#6b3e1b' : '#5c3114';
    ctx.beginPath();
    ctx.ellipse(cx, groundY, 10.2, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (stage === 0) {
      this.drawStage0SeedMound(ctx, cx, groundY, crop);
      return c;
    }

    if (stage === 1) {
      this.drawStage1Sprout(ctx, cx, groundY, crop);
      return c;
    }

    // Stages 2, 3, 4: Species-specific botanical architecture
    switch (crop.id) {
      case 'rice':
        this.drawRice(ctx, cx, groundY, stage);
        break;
      case 'wheat':
        this.drawWheat(ctx, cx, groundY, stage);
        break;
      case 'corn':
        this.drawTallCorn(ctx, cx, groundY, stage);
        break;
      case 'potato':
        this.drawPotato(ctx, cx, groundY, stage);
        break;
      case 'soybean':
        this.drawSoybean(ctx, cx, groundY, stage);
        break;
      case 'tomato':
        this.drawTomato(ctx, cx, groundY, stage);
        break;
      case 'chili':
        this.drawChili(ctx, cx, groundY, stage);
        break;
      case 'eggplant':
        this.drawEggplant(ctx, cx, groundY, stage);
        break;
      case 'cucumber':
        this.drawCucumber(ctx, cx, groundY, stage);
        break;
      case 'pumpkin':
        this.drawPumpkin(ctx, cx, groundY, stage);
        break;
      case 'grape':
        this.drawGrape(ctx, cx, groundY, stage);
        break;
      case 'strawberry':
        this.drawStrawberry(ctx, cx, groundY, stage);
        break;
      case 'watermelon':
        this.drawWatermelon(ctx, cx, groundY, stage);
        break;
      case 'melon':
        this.drawMelon(ctx, cx, groundY, stage);
        break;
      case 'blueberry':
        this.drawBlueberry(ctx, cx, groundY, stage);
        break;
      case 'sunflower':
        this.drawSunflower(ctx, cx, groundY, stage);
        break;
      case 'tulip':
        this.drawTulip(ctx, cx, groundY, stage);
        break;
      case 'rose':
        this.drawRose(ctx, cx, groundY, stage);
        break;
      case 'lavender':
        this.drawLavender(ctx, cx, groundY, stage);
        break;
      case 'chrysanthemum':
        this.drawChrysanthemum(ctx, cx, groundY, stage);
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
    // Mulch straw wisps for berries
    if (crop.id === 'strawberry' || crop.id === 'blueberry') {
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 1;
      for (const [sx, sy, ex, ey] of [[-7, 0, -2, -2], [2, 1, 7, -1], [-4, 2, 3, 2]]) {
        ctx.beginPath();
        ctx.moveTo(cx + sx, gy + sy);
        ctx.lineTo(cx + ex, gy + ey);
        ctx.stroke();
      }
    }

    if (crop.id === 'potato') {
      // Hilled seed potato tuber piece with tiny green eye bud
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.ellipse(cx, gy - 1, 5.2, 3.6, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ca8a04';
      ctx.beginPath();
      ctx.ellipse(cx, gy - 1.5, 4.2, 2.8, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a3e635';
      ctx.fillRect(cx + 1, gy - 4, 2, 2.2);
      return;
    }

    if (crop.id === 'tulip') {
      // Pointed tulip bulb crown peeking from earth
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.moveTo(cx - 3.5, gy + 1);
      ctx.quadraticCurveTo(cx, gy - 7, cx + 3.5, gy + 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(cx - 0.8, gy - 5, 1.6, 2.2);
      return;
    }

    if (crop.id === 'grape' || crop.id === 'rose') {
      // Nursery wooden cutting / rose cane stub
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, gy + 1);
      ctx.lineTo(cx + 2, gy - 8);
      ctx.stroke();
      ctx.strokeStyle = crop.id === 'grape' ? '#92400e' : '#15803d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, gy + 1);
      ctx.lineTo(cx + 2, gy - 8);
      ctx.stroke();
      ctx.fillStyle = crop.id === 'grape' ? '#a3e635' : '#fb7185';
      ctx.fillRect(cx + 1.5, gy - 8.5, 2.2, 2.2);
      return;
    }

    if (crop.id === 'sunflower') {
      // Distinct black-and-white striped teardrop seeds
      for (const [ox, oy, rot] of [[-4, -0.8, -0.4], [0, 0.8, 0.1], [4, -0.6, 0.4]]) {
        ctx.fillStyle = '#1c1917';
        ctx.beginPath();
        ctx.ellipse(cx + ox, gy + oy, 2.6, 1.5, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f5f5f4';
        ctx.fillRect(cx + ox - 0.7, gy + oy - 0.5, 1.4, 1);
      }
      return;
    }

    if (crop.id === 'corn') {
      // Bright yellow plump triangular kernels
      for (const [ox, oy] of [[-4, -0.5], [0, 1], [4, -0.5]]) {
        ctx.fillStyle = '#b45309';
        ctx.fillRect(cx + ox - 1.5, gy + oy - 1.5, 3, 3);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(cx + ox - 1.1, gy + oy - 1.8, 2.2, 2.4);
      }
      return;
    }

    // Distinct colored & shaped seeds per remaining species
    const seedCol =
      crop.id === 'rice'
        ? '#fef9c3'
        : crop.id === 'wheat'
        ? '#f59e0b'
        : crop.id === 'soybean'
        ? '#fde68a'
        : crop.id === 'watermelon'
        ? '#14532d'
        : crop.id === 'pumpkin'
        ? '#fed7aa'
        : crop.id === 'melon'
        ? '#ecfccb'
        : crop.id === 'lavender'
        ? '#c084fc'
        : crop.id === 'chrysanthemum'
        ? '#fde047'
        : crop.id === 'eggplant'
        ? '#a78bfa'
        : '#fca5a5';

    const rx = crop.id === 'cucumber' || crop.id === 'rice' ? 2.4 : 2.0;
    const ry = crop.id === 'cucumber' || crop.id === 'rice' ? 1.0 : 1.3;
    for (const [ox, oy] of [[-4.2, -0.8], [0, 1.0], [4.2, -0.6]]) {
      ctx.fillStyle = '#291406';
      ctx.beginPath();
      ctx.ellipse(cx + ox, gy + oy, rx + 0.5, ry + 0.4, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = seedCol;
      ctx.beginPath();
      ctx.ellipse(cx + ox, gy + oy - 0.4, rx, ry, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#84cc16';
    ctx.fillRect(cx - 1, gy - 3.2, 2, 2);
  }

  private static drawStage1Sprout(
    ctx: CanvasRenderingContext2D,
    cx: number,
    gy: number,
    crop: CropCatalogEntry
  ): void {
    // Grass / Bulb monocots
    if (crop.id === 'rice' || crop.id === 'wheat') {
      const bladeCol = crop.id === 'rice' ? '#a3e635' : '#4ade80';
      const blades = crop.id === 'rice' ? [[-3, 9, -2], [0, 12, 0.5], [3, 9, 2.5]] : [[-4, 8, -2.5], [-1, 10, -0.5], [2, 10, 1], [4, 7, 2.5]];
      for (const [dx, h, lean] of blades) {
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx + dx, gy);
        ctx.quadraticCurveTo(cx + dx + lean * 0.4, gy - h * 0.55, cx + dx + lean, gy - h);
        ctx.stroke();
        ctx.strokeStyle = bladeCol;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
      return;
    }

    if (crop.id === 'corn') {
      // Thick central corn whorl spike + two broad flaring blades
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.ellipse(cx - 4.5, gy - 6, 4.5, 1.9, -0.55, 0, Math.PI * 2);
      ctx.ellipse(cx + 4.5, gy - 6, 4.5, 1.9, 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(cx - 1.4, gy - 11, 2.8, 11);
      return;
    }

    if (crop.id === 'tulip') {
      // Upright cupped sword leaf
      ctx.fillStyle = '#0f766e';
      ctx.beginPath();
      ctx.ellipse(cx - 1.5, gy - 6.5, 2.3, 6.5, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2dd4bf';
      ctx.beginPath();
      ctx.ellipse(cx + 1.5, gy - 5.5, 2.0, 5.5, 0.18, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (crop.id === 'lavender') {
      // Silvery-sage needle cluster
      for (const [dx, dy, ang] of [[-3, -6, -0.4], [0, -8, 0], [3, -6, 0.4], [-1.5, -5, -0.2], [1.5, -5, 0.2]]) {
        ctx.strokeStyle = '#84a98c';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx + dx * 0.4, gy);
        ctx.lineTo(cx + dx + Math.sin(ang) * 2, gy + dy);
        ctx.stroke();
      }
      return;
    }

    if (crop.id === 'grape') {
      // Tiny nursery stake + first curling tendril leaf
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 2, gy);
      ctx.lineTo(cx - 2, gy - 12);
      ctx.stroke();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(cx + 2, gy - 7, 3.2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    // Stem + species-shaped pair of seedling leaves
    const stemCol = crop.id === 'eggplant' ? '#7e22ce' : crop.id === 'rose' ? '#be123c' : '#4ade80';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, gy);
    ctx.lineTo(cx, gy - 8.5);
    ctx.stroke();
    ctx.strokeStyle = stemCol;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const leafCol =
      crop.id === 'blueberry'
        ? '#15803d'
        : crop.id === 'sunflower'
        ? '#a3e635'
        : crop.id === 'watermelon'
        ? '#16a34a'
        : '#86efac';
    const leafW = crop.id === 'chili' ? 4.8 : crop.id === 'sunflower' ? 5.0 : 4.0;
    const leafH = crop.id === 'chili' ? 1.6 : crop.id === 'pumpkin' || crop.id === 'melon' ? 2.9 : 2.2;

    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.ellipse(cx + dir * 4.2, gy - 8.5, leafW + 0.6, leafH + 0.5, dir * -0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = leafCol;
      ctx.beginPath();
      ctx.ellipse(cx + dir * 4.0, gy - 8.9, leafW, leafH, dir * -0.42, 0, Math.PI * 2);
      ctx.fill();
    }

    if (crop.id === 'strawberry' || crop.id === 'potato' || crop.id === 'chrysanthemum') {
      // Third central trifoliate / lobed leaf
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(cx, gy - 11, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private static drawRice(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    const h = stage === 2 ? 16 : stage === 3 ? 22 : 25;
    const blades = stage === 2 ? 6 : 8;
    for (let i = 0; i < blades; i++) {
      const frac = (i / (blades - 1)) * 2 - 1;
      const baseX = cx + frac * 6.5;
      const bend = stage === 4 ? 4.5 : 1.5;
      const tipX = cx + frac * 10 + bend;
      const tipY = gy - h + Math.abs(frac) * 3.5 + (stage === 4 ? 2.5 : 0);

      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(baseX, gy);
      ctx.quadraticCurveTo(baseX + frac * 2.5, gy - h * 0.65, tipX, tipY);
      ctx.stroke();

      ctx.strokeStyle = stage === 4 ? '#a3e635' : '#4d7c0f';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      if (stage >= 3) {
        // Heavy drooping golden panicles in Stage 4
        ctx.fillStyle = stage === 4 ? '#facc15' : '#bef264';
        ctx.beginPath();
        ctx.ellipse(tipX + (stage === 4 ? 1.8 : 0.6), tipY + 2.2, 3.6, 1.5, 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private static drawWheat(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    const h = stage === 2 ? 17 : stage === 3 ? 23 : 27;
    const blades = stage === 2 ? 5 : 7;
    for (let i = 0; i < blades; i++) {
      const frac = (i / (blades - 1)) * 2 - 1;
      const baseX = cx + frac * 6.5;
      const tipX = cx + frac * 9.5;
      const tipY = gy - h + Math.abs(frac) * 3.0;

      ctx.strokeStyle = '#365314';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(baseX, gy);
      ctx.quadraticCurveTo(baseX + frac * 2, gy - h * 0.55, tipX, tipY);
      ctx.stroke();

      ctx.strokeStyle = stage === 4 ? '#ca8a04' : '#65a30d';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      if (stage >= 3) {
        ctx.fillStyle = stage === 4 ? '#f59e0b' : '#a3e635';
        ctx.beginPath();
        ctx.ellipse(tipX, tipY + 1, 2.1, 4.4, frac * 0.22, 0, Math.PI * 2);
        ctx.fill();
        if (stage === 4) {
          // Crisp golden wheat beard awn lines
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(tipX, tipY - 3);
          ctx.lineTo(tipX + frac * 2, tipY - 6);
          ctx.stroke();
        }
      }
    }
  }

  private static drawTallCorn(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    const h = stage === 2 ? 21 : stage === 3 ? 30 : 35;
    for (const offset of [-3.8, 3.8]) {
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx + offset, gy);
      ctx.lineTo(cx + offset * 0.8, gy - h);
      ctx.stroke();

      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = 1.9;
      ctx.stroke();

      for (const side of [-1, 1]) {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.ellipse(cx + offset + side * 6.5, gy - h * 0.52, 6.8, 2.0, side * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }

      if (stage >= 3) {
        // Branching tassel
        ctx.strokeStyle = stage === 4 ? '#fde047' : '#d9f99d';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx + offset * 0.8, gy - h);
        ctx.lineTo(cx + offset * 0.8 - 2.5, gy - h - 4);
        ctx.moveTo(cx + offset * 0.8, gy - h);
        ctx.lineTo(cx + offset * 0.8 + 2.5, gy - h - 4);
        ctx.stroke();

        // Corn cobs in green husk
        const cobY = gy - h * 0.46;
        const dir = offset < 0 ? -1 : 1;
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.ellipse(cx + offset + dir * 2.8, cobY + 0.5, 2.8, 5.0, dir * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = stage === 4 ? '#facc15' : '#bef264';
        ctx.beginPath();
        ctx.ellipse(cx + offset + dir * 3.1, cobY - 0.3, 2.0, 4.0, dir * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private static drawPotato(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    // Compound leafy potato haulm
    const col = stage === 4 ? '#65a30d' : '#16a34a';
    for (const [dx, dy, r] of [[-5, -9, 5.5], [5, -8, 5.2], [0, -13, 6.2], [-3, -15, 4.4], [4, -14, 4.2]]) {
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.arc(cx + dx, gy + dy, r + 1.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(cx + dx, gy + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (stage === 3) {
      // Crisp white star blossoms with yellow centers
      for (const [bx, by] of [[-4, -14], [4, -13], [0, -17]]) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx + bx, gy + by, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(cx + bx - 0.7, gy + by - 0.7, 1.4, 1.4);
      }
    } else if (stage === 4) {
      // Plump golden-brown tubers bursting visibly out of the cracked soil mound!
      for (const [tx, ty] of [[-5.5, -1], [0, 1.2], [5.5, -0.8]]) {
        ctx.fillStyle = '#451a03';
        ctx.beginPath();
        ctx.ellipse(cx + tx, gy + ty, 4.2, 2.8, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#eab308';
        ctx.beginPath();
        ctx.ellipse(cx + tx, gy + ty - 0.5, 3.3, 2.1, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(cx + tx - 1, gy + ty - 1.3, 1.2, 0.9);
      }
    }
  }

  private static drawSoybean(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    // Neat trifoliate upright bush
    for (const [dx, dy, r] of [[-5, -7, 5.0], [5, -7, 5.0], [0, -12, 6.2]]) {
      ctx.fillStyle = '#0f2918';
      ctx.beginPath();
      ctx.arc(cx + dx, gy + dy, r + 1.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = stage === 4 ? '#4d7c0f' : '#15803d';
      ctx.beginPath();
      ctx.arc(cx + dx, gy + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage < 3) return;
    // Hanging fuzzy soybean pods (green in S3, golden-tan 3-bean pods in S4)
    for (const [px, py, rot] of [[-6, -5, 0.4], [-1, -9, -0.3], [5, -6, -0.4], [2, -3, 0.5]]) {
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.ellipse(cx + px, gy + py, 3.6, 1.8, rot, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = stage === 4 ? '#fde047' : '#a3e635';
      ctx.beginPath();
      ctx.ellipse(cx + px, gy + py, 3.0, 1.3, rot, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private static drawTomato(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    const h = stage === 2 ? 22 : 30;
    // Bamboo stake & cross-tie
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx - 5, gy);
    ctx.lineTo(cx, gy - h);
    ctx.moveTo(cx + 5, gy);
    ctx.lineTo(cx, gy - h);
    ctx.stroke();

    // Feathery green tomato foliage
    ctx.fillStyle = '#166534';
    for (const [lx, ly, rad] of [[-5, -10, 5.5], [5, -11, 5.5], [0, -18, 6.8], [-4, -22, 4.8], [4, -22, 4.8]]) {
      ctx.beginPath();
      ctx.arc(cx + lx, gy + ly, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage < 3) return;

    for (const [fx, fy] of [[-5, -10], [4, -14], [0, -7], [-2, -21]]) {
      if (stage === 3) {
        // Yellow blossoms + tiny green tomatoes
        ctx.fillStyle = '#84cc16';
        ctx.beginPath();
        ctx.arc(cx + fx, gy + fy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Plump glossy crimson tomatoes
        ctx.fillStyle = '#991b1b';
        ctx.beginPath();
        ctx.arc(cx + fx, gy + fy, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(cx + fx, gy + fy - 0.3, 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fecaca';
        ctx.fillRect(cx + fx - 1.1, gy + fy - 1.8, 1.3, 1.2);
      }
    }
  }

  private static drawChili(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    // Upright forked pepper shrub
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx, gy);
    ctx.lineTo(cx, gy - 11);
    ctx.lineTo(cx - 5, gy - 18);
    ctx.moveTo(cx, gy - 11);
    ctx.lineTo(cx + 5, gy - 18);
    ctx.stroke();

    ctx.fillStyle = '#15803d';
    for (const [lx, ly] of [[-6, -15], [6, -15], [0, -19], [-4, -10], [4, -10]]) {
      ctx.beginPath();
      ctx.ellipse(cx + lx, gy + ly, 5.2, 3.0, lx < 0 ? -0.35 : 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage < 3) return;

    for (const [px, py] of [[-6, -11], [0, -14], [6, -11], [-3, -7], [4, -7]]) {
      ctx.fillStyle = stage === 4 ? '#dc2626' : '#84cc16';
      ctx.beginPath();
      ctx.ellipse(cx + px, gy + py, 1.7, 4.4, 0.25, 0, Math.PI * 2);
      ctx.fill();
      if (stage === 4) {
        ctx.fillStyle = '#fca5a5';
        ctx.fillRect(cx + px - 0.6, gy + py - 2.2, 1, 1.5);
      }
    }
  }

  private static drawEggplant(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    // Broad purple-tinted fuzzy leaves
    ctx.fillStyle = '#166534';
    for (const [lx, ly, r] of [[-6, -9, 6.2], [6, -9, 6.2], [0, -15, 7.2]]) {
      ctx.beginPath();
      ctx.arc(cx + lx, gy + ly, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage < 3) return;

    for (const [px, py] of [[-5, -6], [5, -6], [0, -11]]) {
      // Pear-shaped glossy purple eggplant with green calyx cap
      ctx.fillStyle = stage === 4 ? '#581c87' : '#a3e635';
      ctx.beginPath();
      ctx.ellipse(cx + px, gy + py + 1.2, 3.0, 4.6, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(cx + px - 2, gy + py - 4, 4, 2);
      if (stage === 4) {
        ctx.fillStyle = '#d8b4fe';
        ctx.fillRect(cx + px - 1.2, gy + py - 1.2, 1.3, 2.4);
      }
    }
  }

  private static drawCucumber(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    const h = stage === 2 ? 22 : 31;
    // Wooden A-frame lattice trellis
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx - 8, gy);
    ctx.lineTo(cx - 5, gy - h);
    ctx.moveTo(cx + 8, gy);
    ctx.lineTo(cx + 5, gy - h);
    ctx.moveTo(cx - 8, gy - h * 0.55);
    ctx.lineTo(cx + 8, gy - h * 0.55);
    ctx.moveTo(cx - 6, gy - h * 0.85);
    ctx.lineTo(cx + 6, gy - h * 0.85);
    ctx.stroke();

    ctx.fillStyle = '#15803d';
    for (const [lx, ly, r] of [[-5, -12, 5.2], [5, -14, 5.2], [0, -22, 6.4], [-4, -25, 4.8], [4, -24, 4.8]]) {
      ctx.beginPath();
      ctx.arc(cx + lx, gy + ly, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage < 3) return;

    for (const [fx, fy] of [[-5, -12], [4, -15], [0, -8], [-1, -21]]) {
      if (stage === 3) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(cx + fx, gy + fy - 1, 2.1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Long ridged emerald cucumber
        ctx.fillStyle = '#14532d';
        ctx.beginPath();
        ctx.ellipse(cx + fx, gy + fy + 2.2, 2.2, 4.8, 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.ellipse(cx + fx, gy + fy + 2.0, 1.7, 4.2, 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private static drawPumpkin(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    // Creeping vine & big scalloped leaves
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(cx - 13, gy + 1);
    ctx.quadraticCurveTo(cx, gy - 5, cx + 13, gy);
    ctx.stroke();

    for (const [lx, ly, rad] of [[-9, -3, 5.5], [9, -2, 5.2], [-3, -7, 5]]) {
      ctx.fillStyle = '#166534';
      ctx.beginPath();
      ctx.arc(cx + lx, gy + ly, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    if (stage === 2) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(cx + 3, gy - 5, 2.8, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const r = stage === 3 ? 6.0 : 8.6;
    const fy = gy - r * 0.52;
    ctx.fillStyle = '#291406';
    ctx.beginPath();
    ctx.ellipse(cx + 1, fy, r + 1.1, r * 0.84 + 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = stage === 4 ? '#f97316' : '#84cc16';
    ctx.beginPath();
    ctx.ellipse(cx + 1, fy, r, r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = stage === 4 ? '#c2410c' : '#4d7c0f';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(cx + 1, fy, r * 0.48, r * 0.80, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#365314';
    ctx.fillRect(cx, fy - r * 0.9 - 2, 2.4, 3.2);
  }

  private static drawGrape(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    const h = stage === 2 ? 23 : 32;
    // T-bar vineyard arbor post
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx, gy);
    ctx.lineTo(cx, gy - h);
    ctx.moveTo(cx - 10, gy - h * 0.78);
    ctx.lineTo(cx + 10, gy - h * 0.78);
    ctx.stroke();
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#15803d';
    for (const [lx, ly, r] of [[-6, -h * 0.78, 5.8], [6, -h * 0.78, 5.8], [0, -h * 0.88, 6.8]]) {
      ctx.beginPath();
      ctx.arc(cx + lx, gy + ly, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage < 3) return;

    const gCol = stage === 4 ? '#9333ea' : '#bef264';
    for (const [bx, by] of [[-6, -h * 0.62], [5, -h * 0.60], [0, -h * 0.68]]) {
      ctx.fillStyle = gCol;
      for (const [gx, gyOff] of [[-1.7, 0], [1.7, 0], [0, 2.2], [-1.1, 2.2], [1.1, 2.2], [0, 4.4]]) {
        ctx.beginPath();
        ctx.arc(cx + bx + gx, gy + by + gyOff, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
      if (stage === 4) {
        ctx.fillStyle = '#e9d5ff';
        ctx.fillRect(cx + bx - 0.8, gy + by, 1.1, 1.1);
      }
    }
  }

  private static drawStrawberry(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    // Low spreading leafy crown + creeping runners
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 10, gy);
    ctx.lineTo(cx + 10, gy);
    ctx.stroke();

    for (const [lx, ly, r] of [[-6, -4, 5.2], [6, -4, 5.2], [0, -8, 6.2]]) {
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.arc(cx + lx, gy + ly, r + 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(cx + lx, gy + ly, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage < 3) return;

    for (const [sx, sy] of [[-6, -2], [0, -5], [6, -2], [-2, -9], [4, -7]]) {
      if (stage === 3) {
        // White 5-petal strawberry flower
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx + sx, gy + sy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(cx + sx - 0.6, gy + sy - 0.6, 1.2, 1.2);
      } else {
        // Ruby-red strawberries with tiny golden seeds
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(cx + sx - 2.4, gy + sy - 1);
        ctx.lineTo(cx + sx + 2.4, gy + sy - 1);
        ctx.lineTo(cx + sx, gy + sy + 3.2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(cx + sx - 0.5, gy + sy + 0.4, 1, 1);
      }
    }
  }

  private static drawWatermelon(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    // Deeply lobed ground vine leaves
    for (const [lx, ly, r] of [[-9, -3, 5.2], [9, -2, 5.0], [-4, -7, 4.8]]) {
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(cx + lx, gy + ly, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage === 2) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(cx + 2, gy - 4, 2.4, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const r = stage === 3 ? 6.0 : 9.0;
    const fy = gy - r * 0.52;
    ctx.fillStyle = '#052e16';
    ctx.beginPath();
    ctx.ellipse(cx + 1, fy, r + 1.2, r * 0.78 + 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = stage === 4 ? '#15803d' : '#4ade80';
    ctx.beginPath();
    ctx.ellipse(cx + 1, fy, r, r * 0.76, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tiger stripes
    ctx.strokeStyle = '#052e16';
    ctx.lineWidth = 1.4;
    for (const rx of [-3, 1, 5]) {
      ctx.beginPath();
      ctx.moveTo(cx + rx, fy - r * 0.62);
      ctx.lineTo(cx + rx, fy + r * 0.62);
      ctx.stroke();
    }
  }

  private static drawMelon(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    for (const [lx, ly, r] of [[-8, -3, 5.0], [8, -2, 4.8], [0, -7, 4.6]]) {
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(cx + lx, gy + ly, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage === 2) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(cx - 2, gy - 4, 2.4, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const r = stage === 3 ? 5.6 : 8.0;
    const fy = gy - r * 0.56;
    ctx.fillStyle = '#365314';
    ctx.beginPath();
    ctx.ellipse(cx + 1, fy, r + 1.0, r * 0.86 + 1.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = stage === 4 ? '#bef264' : '#86efac';
    ctx.beginPath();
    ctx.ellipse(cx + 1, fy, r, r * 0.84, 0, 0, Math.PI * 2);
    ctx.fill();
    if (stage === 4) {
      // Creamy cantaloupe netting crosshatch
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(cx - 4, fy - 4);
      ctx.lineTo(cx + 6, fy + 4);
      ctx.moveTo(cx + 6, fy - 4);
      ctx.lineTo(cx - 4, fy + 4);
      ctx.stroke();
    }
  }

  private static drawBlueberry(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    // Woody branching heath shrub
    const r = stage === 2 ? 9 : stage === 3 ? 11.5 : 13;
    const cy = gy - r * 0.88;
    ctx.fillStyle = '#0f2918';
    ctx.beginPath();
    ctx.arc(cx - 5, cy + 2, r * 0.65, 0, Math.PI * 2);
    ctx.arc(cx + 5, cy + 2, r * 0.65, 0, Math.PI * 2);
    ctx.arc(cx, cy - 3, r * 0.74, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#166534';
    ctx.beginPath();
    ctx.arc(cx - 5, cy + 2, r * 0.56, 0, Math.PI * 2);
    ctx.arc(cx + 5, cy + 2, r * 0.56, 0, Math.PI * 2);
    ctx.arc(cx, cy - 3, r * 0.65, 0, Math.PI * 2);
    ctx.fill();

    if (stage < 3) return;

    for (const [fx, fy] of [[-5, 0], [0, -4], [5, 0], [-2, 4], [4, 4]]) {
      ctx.fillStyle = stage === 4 ? '#2563eb' : '#e0f2fe';
      ctx.beginPath();
      ctx.arc(cx + fx, cy + fy, 2.5, 0, Math.PI * 2);
      ctx.fill();
      if (stage === 4) {
        ctx.fillStyle = '#bfdbfe';
        ctx.fillRect(cx + fx - 0.8, cy + fy - 1.2, 1.1, 1.1);
      }
    }
  }

  private static drawSunflower(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    const h = stage === 2 ? 20 : stage === 3 ? 28 : 33;
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx, gy);
    ctx.lineTo(cx, gy - h);
    ctx.stroke();
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(cx + dir * 6, gy - h * 0.45, 5.4, 2.2, dir * -0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    const by = gy - h - 1;
    if (stage === 2) {
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(cx, by, 3.8, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (stage === 3) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(cx, by, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#65a30d';
      ctx.beginPath();
      ctx.arc(cx, by, 2.8, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#eab308';
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(ang) * 7.5, by + Math.sin(ang) * 7.5, 3.8, 2.0, ang, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.arc(cx, by, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.arc(cx - 1, by - 1, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawTulip(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    const h = stage === 2 ? 15 : stage === 3 ? 20 : 24;
    for (const sx of [-4.5, 0, 4.5]) {
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(cx + sx * 0.4, gy);
      ctx.lineTo(cx + sx, gy - h);
      ctx.stroke();
      // Cupped sword leaf
      ctx.fillStyle = '#2dd4bf';
      ctx.beginPath();
      ctx.ellipse(cx + sx * 0.6, gy - 5, 1.8, 4.8, sx * 0.08, 0, Math.PI * 2);
      ctx.fill();

      if (stage === 3) {
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.ellipse(cx + sx, gy - h - 1, 2.2, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (stage === 4) {
        const by = gy - h - 2;
        ctx.fillStyle = '#be123c';
        ctx.beginPath();
        ctx.ellipse(cx + sx, by, 3.4, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.ellipse(cx + sx, by - 0.8, 2.5, 3.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private static drawRose(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    const h = stage === 2 ? 15 : stage === 3 ? 20 : 23;
    // Thorny branching cane bush
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(cx, gy);
    ctx.lineTo(cx, gy - h);
    ctx.moveTo(cx, gy - 7);
    ctx.lineTo(cx - 5, gy - h + 4);
    ctx.moveTo(cx, gy - 8);
    ctx.lineTo(cx + 5, gy - h + 5);
    ctx.stroke();

    ctx.fillStyle = '#166534';
    for (const [lx, ly] of [[-5, -10], [5, -10], [0, -14]]) {
      ctx.beginPath();
      ctx.arc(cx + lx, gy + ly, 4.0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage < 3) return;

    const spots: Array<[number, number]> = [[-5, -h + 4], [5, -h + 5], [0, -h - 1]];
    for (const [rx, ry] of spots) {
      if (stage === 3) {
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.ellipse(cx + rx, gy + ry, 2.2, 3.0, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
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
    }
  }

  private static drawLavender(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    const h = stage === 2 ? 15 : stage === 3 ? 21 : 25;
    // Silvery-sage needle clump at base
    ctx.fillStyle = '#6b9080';
    ctx.beginPath();
    ctx.ellipse(cx, gy - 4, 8, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const sx of [-4, 0, 4]) {
      ctx.strokeStyle = '#4d7c0f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + sx * 0.4, gy - 2);
      ctx.lineTo(cx + sx, gy - h);
      ctx.stroke();

      if (stage === 3) {
        ctx.fillStyle = '#a78bfa';
        ctx.beginPath();
        ctx.ellipse(cx + sx, gy - h, 1.7, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (stage === 4) {
        for (let k = 0; k < 4; k++) {
          ctx.fillStyle = k % 2 === 0 ? '#9333ea' : '#c084fc';
          ctx.beginPath();
          ctx.arc(cx + sx + (k % 2 === 0 ? -0.8 : 0.8), gy - h + 4 - k * 3.0, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  private static drawChrysanthemum(ctx: CanvasRenderingContext2D, cx: number, gy: number, stage: CropGrowthStage): void {
    const h = stage === 2 ? 14 : stage === 3 ? 19 : 23;
    // Scalloped dark-green mound
    ctx.fillStyle = '#15803d';
    for (const [lx, ly, r] of [[-5, -7, 4.8], [5, -7, 4.8], [0, -11, 5.5]]) {
      ctx.beginPath();
      ctx.arc(cx + lx, gy + ly, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const by = gy - h - 1;
    if (stage === 2) {
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.arc(cx, by + 2, 3.2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (stage === 3) {
      for (const [bx, byOff] of [[-4, 2], [4, 2], [0, 0]]) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(cx + bx, by + byOff, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#fef08a';
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(ang) * 5.8, by + Math.sin(ang) * 5.8, 3.4, 1.7, ang, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(cx, by, 3.0, 0, Math.PI * 2);
    ctx.fill();
  }
}
