/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as Phaser from 'phaser';
import { AUNTY_GYI_CATALOG } from '../constants';
import { ClothingSystem } from '../systems/ClothingSystem';
import { ClothingRenderer } from './ClothingRenderer';
import { CropSpriteGenerator } from './CropSpriteGenerator';

/**
 * Modern Stylized 2D Texture Generator
 * Produces vibrant, organic, clean top-down/isometric nature tiles,
 * expressive stylized characters, animals, and charming town architecture.
 */
export class PixelArtGenerator {
  public static generateAll(scene: Phaser.Scene): void {
    const textures = scene.textures;

    // 1. High-Detail Stardew-Inspired Ground Tiles, Seamless Transitions & Curved Bezier Roads
    this.createGrassTiles(textures);
    this.createCobbleTiles(textures);
    this.createWaterTiles(textures);
    this.createTerrainTransitionOverlays(textures);
    this.createSandTiles(textures);
    this.createDirtTiles(textures);
    this.createCliffTiles(textures);
    this.createFarmlandTile(textures);
    CropSpriteGenerator.generateAll(textures);
    this.createBridgeTile(textures);
    this.createWoodFloorTile(textures);
    this.createGridHighlight(textures);
    this.createShadowTexture(textures);

    // 2. High-Fidelity Nature, Mountains & Resource Sprites
    this.createTreeSprite(textures);
    this.createPineTreeSprite(textures);
    this.createBirchTreeSprite(textures);
    this.createPhase2EnvironmentSprites(textures);
    this.createMountainSprites(textures);
    this.createRockSprite(textures);
    this.createBushSprite(textures);
    this.createHarvestGrassSprite(textures);
    this.createAnimalSprites(textures);
    this.createStep60WildlifeAndMushroomSprites(textures);
    this.createFishNodeSprite(textures);
    this.createWaterEnvironmentSprites(textures);

    // 3. Buildings & Town Landmarks (Upgraded Scale & Architectural Proportion)
    this.createHouseSprite(textures);
    this.createMediumHouseSprite(textures);
    this.createLargeHouseSprite(textures);
    this.createFenceSprite(textures);
    this.createCampfireSprites(textures);
    this.createStorageBoxSprite(textures);
    this.createLanternSprite(textures);
    this.createHouseSignSprite(textures);
    this.createWoodenMailboxSprite(textures);
    this.createMailboxMailBadgeSprite(textures);
    this.createShopStallSprite(textures);
    this.createCraftingBenchSprite(textures);
    this.createFountainSprite(textures);
    this.createTownPropsAndBuildings(textures);
    this.createVillageShopBuildings(textures);
    this.createFarmEnvironmentSprites(textures);

    // 4. Stylized 2D Characters & NPCs (2x Resolution 64x88 frames, 4 directions x 4 steps: idle, left, right, breath)
    this.createCharacterSpritesheet(textures, 'player_male', '#e08e45', '#1c1917', '#2563eb', 'male', 'player');
    this.createCharacterSpritesheet(textures, 'player_female', '#f2a65a', '#7c2d12', '#059669', 'female', 'player');
    this.createCharacterSpritesheet(textures, 'npc_merchant', '#e8a258', '#451a03', '#7c3aed', 'male', 'merchant');
    this.createCharacterSpritesheet(textures, 'npc_settler', '#f2b866', '#1e293b', '#d97706', 'female', 'settler');
    this.createCharacterSpritesheet(textures, 'npc_elder', '#d9a473', '#e2e8f0', '#0f766e', 'male', 'elder');
    this.createCharacterSpritesheet(textures, 'npc_blacksmith', '#d97f3e', '#451a03', '#991b1b', 'male', 'blacksmith');
    this.createCharacterSpritesheet(textures, 'npc_florist', '#f5ae68', '#78350f', '#ec4899', 'female', 'florist');
    this.createCharacterSpritesheet(textures, 'npc_baker', '#f3b76a', '#b45309', '#f59e0b', 'female', 'baker');
    this.createCharacterSpritesheet(textures, 'npc_grocer', '#efaa62', '#78350f', '#16a34a', 'female', 'grocer');
    this.createCharacterSpritesheet(textures, 'npc_farmer', '#d98845', '#713f12', '#15803d', 'male', 'farmer');
    this.createClothingSpritesheets(textures);

    // 5. Environmental Particles & Step 5/6/7 Atmosphere, Wildlife, Landmarks & Zone Composition
    this.createParticleTextures(textures);
    this.createAtmosphereTextures(textures);
    this.createWildlifeAndNatureFxTextures(textures);
    this.createStep7CompositionTextures(textures);
    this.createStep14ScenicProps(textures);
    this.createActionToolAndParticleSprites(textures);
    this.createStep65CountrysideAndDecorSprites(textures);
    this.createStep68DecorativePathSprites(textures);
    this.createStep71WaterfrontAndBridgeSprites(textures);
    this.createInteriorAndFurnitureSprites(textures);
  }

  // Draw smooth seamless isometric diamond without perimeter outline or skirt seams
  private static drawIsoDiamond(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    fillColor: string,
    edgeColor?: string
  ) {
    const hw = w / 2;
    const hh = h / 2;

    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.moveTo(hw, 0);
    ctx.lineTo(w, hh);
    ctx.lineTo(hw, h);
    ctx.lineTo(0, hh);
    ctx.closePath();
    ctx.fill();

    if (edgeColor && edgeColor !== fillColor) {
      ctx.strokeStyle = edgeColor;
      ctx.lineWidth = 0.75;
      ctx.stroke();
    }
  }

  // Clip canvas strictly inside 64x32 isometric diamond so overlays never bleed into neighbor tiles
  private static clipIsoDiamond(ctx: CanvasRenderingContext2D, w = 64, h = 32) {
    const hw = w / 2;
    const hh = h / 2;
    ctx.beginPath();
    ctx.moveTo(hw, 0);
    ctx.lineTo(w, hh);
    ctx.lineTo(hw, h);
    ctx.lineTo(0, hh);
    ctx.closePath();
    ctx.clip();
  }

  // Apply 2:1 isometric grid transform (u, v in [0..32] -> canvas 64x32)
  private static setIsoUVTransform(ctx: CanvasRenderingContext2D) {
    ctx.setTransform(1, 0.5, -1, 0.5, 32, 0);
  }

  // Soft layered ambient + contact drop shadow texture
  private static createShadowTexture(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('shadow_round')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 24;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createRadialGradient(24, 12, 1, 24, 12, 22);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.56)');
    grad.addColorStop(0.42, 'rgba(15, 23, 42, 0.36)');
    grad.addColorStop(0.75, 'rgba(15, 23, 42, 0.14)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(24, 12, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(2, 6, 23, 0.25)';
    ctx.beginPath();
    ctx.ellipse(24, 12.2, 10, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    textures.addCanvas('shadow_round', canvas);
  }

  // 1. Lush Stardew-Inspired Organic Grass Tiles (8 detailed variants sharing unified #5b9436 rim)
  private static createGrassTiles(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('tile_grass_0')) return;

    const rimGrass = '#5b9436';

    const drawBaseGrass = (ctx: CanvasRenderingContext2D, tintCenter?: string, seed = 0) => {
      this.drawIsoDiamond(ctx, 64, 32, rimGrass);
      if (tintCenter) {
        ctx.fillStyle = tintCenter;
        ctx.beginPath();
        ctx.ellipse(32, 16, 22, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Varied soft depth stipples & moss flecks inside diamond
      const s = seed * 7;
      ctx.fillStyle = '#4c812a';
      ctx.fillRect(22 + (s % 5), 11 + (s % 3), 2, 1);
      ctx.fillRect(36 + (s % 4), 18 + (s % 3), 2, 1);
      ctx.fillRect(28 + (s % 6), 21 - (s % 3), 2, 1);
      ctx.fillStyle = '#6ea942';
      ctx.fillRect(31 - (s % 5), 14 + (s % 3), 2, 1);
      ctx.fillRect(20 + (s % 4), 17 - (s % 2), 2, 1);
    };

    const drawTuft = (ctx: CanvasRenderingContext2D, bx: number, by: number, tall = false) => {
      ctx.fillStyle = '#477627';
      ctx.fillRect(bx - 1, by + 1, 3, 1);
      ctx.fillStyle = '#7fc04a';
      ctx.fillRect(bx, by - (tall ? 2 : 1), 1, tall ? 3 : 2);
      ctx.fillRect(bx + 1, by - 1, 1, 2);
      ctx.fillRect(bx - 1, by, 1, 1);
      if (tall) {
        ctx.fillStyle = '#99d35c';
        ctx.fillRect(bx, by - 2, 1, 1);
      }
    };

    // Variant 0: Calm Spring Meadow with multi-height grass blades
    {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;
      drawBaseGrass(ctx, '#619b39', 0);
      drawTuft(ctx, 25, 13, true);
      drawTuft(ctx, 40, 14, false);
      drawTuft(ctx, 30, 21, true);
      drawTuft(ctx, 19, 17, false);
      textures.addCanvas('tile_grass_0', canvas);
      textures.addCanvas('tile_grass', canvas);
    }

    // Variant 1: Meadow with three-leaf clover clusters & moss
    {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;
      drawBaseGrass(ctx, '#568e32', 1);

      for (const [cx, cy] of [[25, 14], [39, 18], [22, 19], [34, 11]]) {
        ctx.fillStyle = '#437025';
        ctx.fillRect(cx, cy + 1, 1, 2);
        ctx.fillStyle = '#82bf4b';
        ctx.fillRect(cx - 2, cy - 1, 2, 2);
        ctx.fillRect(cx + 1, cy - 1, 2, 2);
        ctx.fillRect(cx - 1, cy - 3, 2, 2);
      }
      textures.addCanvas('tile_grass_1', canvas);
    }

    // Variant 2: Wildflower Meadow (buttercups, daisies & periwinkle)
    {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;
      drawBaseGrass(ctx, '#609a38', 2);
      drawTuft(ctx, 26, 20, false);

      ctx.fillStyle = '#467427';
      ctx.fillRect(31, 14, 1, 2);
      ctx.fillRect(42, 18, 1, 2);
      ctx.fillRect(21, 17, 1, 2);

      ctx.fillStyle = '#fef08a';
      ctx.fillRect(30, 12, 3, 2);
      ctx.fillRect(31, 11, 1, 4);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(31, 13, 1, 1);

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(20, 15, 3, 2);
      ctx.fillRect(21, 14, 1, 3);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(21, 15, 1, 1);

      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(41, 16, 3, 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(42, 16, 1, 1);

      textures.addCanvas('tile_grass_2', canvas);
    }

    // Variant 3: Warm Sunlit Dappled Moss Clearing
    {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;
      drawBaseGrass(ctx, '#69a43e', 3);

      ctx.fillStyle = '#7bb948';
      ctx.beginPath();
      ctx.ellipse(32, 16, 13, 5.8, 0, 0, Math.PI * 2);
      ctx.fill();

      drawTuft(ctx, 28, 15, true);
      drawTuft(ctx, 37, 18, false);
      ctx.fillStyle = '#a3db65';
      ctx.fillRect(32, 12, 2, 1);

      textures.addCanvas('tile_grass_3', canvas);
    }

    // Variant 4: Woodland Moss & Warm Fallen Leaf Patch
    {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;
      drawBaseGrass(ctx, '#538a30', 4);

      ctx.fillStyle = '#6da640';
      ctx.fillRect(23, 14, 4, 2);
      ctx.fillRect(36, 13, 4, 2);
      drawTuft(ctx, 20, 16, false);

      ctx.fillStyle = '#c26018';
      ctx.fillRect(29, 19, 2, 1.5);
      ctx.fillRect(41, 17, 2, 1.5);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(30, 19, 1, 1);
      ctx.fillRect(34, 11, 2, 1);

      textures.addCanvas('tile_grass_4', canvas);
    }

    // Variant 5: Meadow with Smooth Pebbles & Tall Blades
    {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;
      drawBaseGrass(ctx, '#5e9737', 5);

      ctx.fillStyle = '#78716c';
      ctx.fillRect(26, 17, 3, 2);
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(26, 17, 2, 1);
      ctx.fillStyle = '#78716c';
      ctx.fillRect(38, 13, 2, 1.5);
      ctx.fillRect(22, 14, 2, 1);

      drawTuft(ctx, 34, 20, true);
      drawTuft(ctx, 42, 17, true);

      textures.addCanvas('tile_grass_5', canvas);
    }

    // Variant 6: Deep Emerald-Sage Meadow Turf with Shaded Blade Clusters
    {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;
      drawBaseGrass(ctx, '#4f852e', 6);

      ctx.fillStyle = '#447525';
      ctx.beginPath();
      ctx.ellipse(30, 17, 10, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      drawTuft(ctx, 26, 16, true);
      drawTuft(ctx, 35, 13, true);
      drawTuft(ctx, 38, 20, false);

      textures.addCanvas('tile_grass_6', canvas);
    }

    // Variant 7: Meadow Herbs & Tiny Pink/Lavender Clover Blossoms
    {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;
      drawBaseGrass(ctx, '#639e3b', 7);

      drawTuft(ctx, 23, 15, false);
      drawTuft(ctx, 37, 19, true);

      // Tiny pink & lavender meadow clover buds
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(29, 13, 2, 2);
      ctx.fillStyle = '#fbcfe8';
      ctx.fillRect(29, 13, 1, 1);

      ctx.fillStyle = '#c084fc';
      ctx.fillRect(40, 14, 2, 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(32, 20, 2, 1);

      textures.addCanvas('tile_grass_7', canvas);
    }
  }

  // 2. Warm Hand-Laid Cobblestone Pavers (4 non-repetitive variants)
  private static createCobbleTiles(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('tile_cobble_0')) return;

    const mortarColor = '#585148';

    const drawStones = (
      ctx: CanvasRenderingContext2D,
      stones: Array<{ x: number; y: number; rx: number; ry: number; col: string }>,
      mossPositions: Array<[number, number]>
    ) => {
      for (const s of stones) {
        ctx.fillStyle = '#3f3a33';
        ctx.beginPath();
        ctx.ellipse(s.x, s.y + 0.9, s.rx + 0.5, s.ry + 0.4, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = s.col;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(254, 249, 235, 0.25)';
        ctx.beginPath();
        ctx.ellipse(s.x - 1, s.y - 0.8, s.rx * 0.55, s.ry * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();

        // Subtle chisel grain pixel on larger stones
        if (s.rx >= 6.4) {
          ctx.fillStyle = 'rgba(41, 37, 36, 0.28)';
          ctx.fillRect(Math.round(s.x), Math.round(s.y + 0.5), 2, 1);
        }
      }
      for (const [mx, my] of mossPositions) {
        ctx.fillStyle = '#658f38';
        ctx.fillRect(mx, my, 2, 1);
      }
    };

    const variants: Array<{
      stones: Array<{ x: number; y: number; rx: number; ry: number; col: string }>;
      moss: Array<[number, number]>;
    }> = [
      {
        stones: [
          { x: 32, y: 7, rx: 6.5, ry: 3.2, col: '#8a8275' },
          { x: 20, y: 13, rx: 6, ry: 3, col: '#999082' },
          { x: 44, y: 13, rx: 6, ry: 3, col: '#7d7569' },
          { x: 32, y: 16, rx: 7.5, ry: 3.8, col: '#9e9587' },
          { x: 15, y: 18, rx: 5, ry: 2.6, col: '#827a6e' },
          { x: 49, y: 18, rx: 5, ry: 2.6, col: '#8c8477' },
          { x: 25, y: 23, rx: 6, ry: 3, col: '#7b7367' },
          { x: 39, y: 23, rx: 6, ry: 3, col: '#948b7e' },
        ],
        moss: [[31, 19], [23, 15]],
      },
      {
        stones: [
          { x: 32, y: 8, rx: 6, ry: 3, col: '#847c6f' },
          { x: 18, y: 12, rx: 5.5, ry: 2.8, col: '#968d7f' },
          { x: 46, y: 12, rx: 5.8, ry: 2.8, col: '#8a8275' },
          { x: 28, y: 16, rx: 6.8, ry: 3.4, col: '#9c9385' },
          { x: 41, y: 17, rx: 5.8, ry: 2.9, col: '#7f776b' },
          { x: 19, y: 21, rx: 5, ry: 2.5, col: '#766e62' },
          { x: 34, y: 23, rx: 6.8, ry: 3.3, col: '#91887b' },
          { x: 46, y: 21, rx: 5.2, ry: 2.6, col: '#867e71' },
        ],
        moss: [[36, 13], [27, 21]],
      },
      {
        stones: [
          { x: 29, y: 7, rx: 5.8, ry: 2.9, col: '#968d80' },
          { x: 40, y: 10, rx: 5.5, ry: 2.7, col: '#80786c' },
          { x: 18, y: 13, rx: 5.8, ry: 2.9, col: '#898174' },
          { x: 31, y: 15, rx: 6.4, ry: 3.2, col: '#a39a8c' },
          { x: 46, y: 15, rx: 6, ry: 3, col: '#8c8376' },
          { x: 23, y: 20, rx: 6.5, ry: 3.2, col: '#91887b' },
          { x: 38, y: 21, rx: 6.2, ry: 3.1, col: '#7c7468' },
          { x: 31, y: 25, rx: 5.2, ry: 2.6, col: '#8a8275' },
        ],
        moss: [[34, 10], [42, 19]],
      },
      {
        stones: [
          { x: 33, y: 8, rx: 6.8, ry: 3.2, col: '#8f877a' },
          { x: 21, y: 11, rx: 5.2, ry: 2.6, col: '#827a6d' },
          { x: 45, y: 13, rx: 5.8, ry: 2.9, col: '#999082' },
          { x: 26, y: 16, rx: 6.5, ry: 3.2, col: '#9a9183' },
          { x: 39, y: 17, rx: 6.2, ry: 3.1, col: '#867e71' },
          { x: 16, y: 17, rx: 4.8, ry: 2.4, col: '#7d7569' },
          { x: 30, y: 23, rx: 7, ry: 3.4, col: '#958c7f' },
          { x: 45, y: 21, rx: 5, ry: 2.5, col: '#797165' },
        ],
        moss: [[20, 17], [37, 23]],
      },
    ];

    variants.forEach((v, idx) => {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;
      this.drawIsoDiamond(ctx, 64, 32, mortarColor);
      drawStones(ctx, v.stones, v.moss);
      textures.addCanvas(`tile_cobble_${idx}`, canvas);
      if (idx === 0) textures.addCanvas('tile_cobble', canvas);
    });
  }

  // 3. Stardew-Inspired Serene Crystal Water (Shallow, Mid, Deep + Feathered Caustics & Sky Reflections)
  private static createWaterTiles(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('tile_water_0')) return;

    const makeWaterTile = (
      key: string,
      opts: {
        base: string;
        caustic: string;
        ripple: string;
        glint: string;
        skyStreak?: string;
        shallowPebbles?: boolean;
        deepTone?: string;
        style: 0 | 1 | 2;
      }
    ) => {
      if (textures.exists(key)) return;
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;
      ctx.save();
      this.clipIsoDiamond(ctx);
      this.drawIsoDiamond(ctx, 64, 32, opts.base);

      // Feathered radial underwater caustic / depth pocket (avoids hard grid ellipse borders)
      const cx = 32 + (opts.style - 1) * 3;
      const cy = 16 + (opts.style === 2 ? 1 : -0.5);
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22);
      grad.addColorStop(0, opts.caustic);
      grad.addColorStop(0.62, opts.deepTone || opts.caustic);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 32);

      // Secondary feathered organic dapple (non-grid feel)
      const secX = opts.style === 0 ? 41 : opts.style === 1 ? 22 : 34;
      const secY = opts.style === 0 ? 19 : 13;
      const grad2 = ctx.createRadialGradient(secX, secY, 1, secX, secY, 13);
      grad2.addColorStop(0, opts.caustic);
      grad2.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad2;
      ctx.fillRect(0, 0, 64, 32);

      // Subtle visible submerged gravel/pebbles in shallow water
      if (opts.shallowPebbles) {
        const pebbles: Array<[number, number, number, number]> =
          opts.style === 0
            ? [[23, 15, 2.2, 1.2], [38, 18, 1.8, 1.0], [31, 21, 2.0, 1.1]]
            : [[26, 13, 2.0, 1.1], [41, 16, 2.3, 1.2], [29, 19, 1.7, 1.0]];
        ctx.fillStyle = 'rgba(15, 76, 98, 0.22)';
        for (const [px, py, rx, ry] of pebbles) {
          ctx.beginPath();
          ctx.ellipse(px, py, rx, ry, 0.15, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Gentle diagonal sky-light reflection wash (matching top-left sunlight)
      if (opts.skyStreak) {
        const skyGrad = ctx.createLinearGradient(16, 9, 44, 21);
        skyGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        skyGrad.addColorStop(0.45, opts.skyStreak);
        skyGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = skyGrad;
        ctx.beginPath();
        ctx.ellipse(27 + opts.style * 2.5, 13.5, 13, 3.8, -0.32, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft broken water ripple waves
      ctx.strokeStyle = opts.ripple;
      ctx.lineWidth = 1.05;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (opts.style === 0) {
        ctx.moveTo(18, 12.5);
        ctx.quadraticCurveTo(27, 10.4, 35, 12.2);
        ctx.moveTo(28, 19.5);
        ctx.quadraticCurveTo(37, 17.6, 46, 19.4);
      } else if (opts.style === 1) {
        ctx.moveTo(21, 14);
        ctx.quadraticCurveTo(31, 12.1, 41, 14.1);
        ctx.moveTo(17, 20.2);
        ctx.quadraticCurveTo(25, 18.6, 33, 20.1);
      } else {
        ctx.moveTo(23, 11.8);
        ctx.quadraticCurveTo(32, 10.1, 42, 12.2);
        ctx.moveTo(20, 18.8);
        ctx.quadraticCurveTo(30, 16.9, 40, 18.9);
      }
      ctx.stroke();

      // Subtle sun sparkles
      ctx.fillStyle = opts.glint;
      ctx.fillRect(28 + opts.style * 3, 12, 2, 1);
      ctx.fillRect(38 - opts.style * 4, 17 + (opts.style % 2), 2, 1);
      ctx.restore();
      textures.addCanvas(key, canvas);
    };

    // Mid-depth serene cerulean water
    makeWaterTile('tile_water_0', {
      base: '#1f88b4',
      caustic: 'rgba(22, 118, 160, 0.55)',
      ripple: 'rgba(125, 211, 252, 0.58)',
      glint: 'rgba(224, 242, 254, 0.78)',
      skyStreak: 'rgba(186, 230, 253, 0.16)',
      style: 0,
    });
    if (!textures.exists('tile_water')) {
      textures.addCanvas('tile_water', textures.get('tile_water_0').getSourceImage() as HTMLCanvasElement);
    }
    makeWaterTile('tile_water_1', {
      base: '#218eba',
      caustic: 'rgba(42, 159, 204, 0.42)',
      ripple: 'rgba(165, 226, 252, 0.55)',
      glint: 'rgba(240, 249, 255, 0.78)',
      skyStreak: 'rgba(186, 230, 253, 0.14)',
      style: 1,
    });

    // Shallow shore-adjacent crystal turquoise water (subtle submerged pebble hints)
    makeWaterTile('tile_water_shallow_0', {
      base: '#2ba1cb',
      caustic: 'rgba(103, 232, 249, 0.24)',
      ripple: 'rgba(186, 230, 253, 0.65)',
      glint: 'rgba(240, 249, 255, 0.85)',
      skyStreak: 'rgba(224, 242, 254, 0.22)',
      shallowPebbles: true,
      style: 0,
    });
    makeWaterTile('tile_water_shallow_1', {
      base: '#299bc5',
      caustic: 'rgba(94, 234, 212, 0.20)',
      ripple: 'rgba(186, 230, 253, 0.60)',
      glint: 'rgba(240, 249, 255, 0.80)',
      skyStreak: 'rgba(224, 242, 254, 0.19)',
      shallowPebbles: true,
      style: 2,
    });

    // Deep open lake center rich indigo-cerulean water
    makeWaterTile('tile_water_deep_0', {
      base: '#166e97',
      caustic: 'rgba(15, 86, 126, 0.52)',
      deepTone: 'rgba(11, 64, 96, 0.34)',
      ripple: 'rgba(94, 194, 230, 0.45)',
      glint: 'rgba(186, 230, 253, 0.65)',
      skyStreak: 'rgba(125, 211, 252, 0.12)',
      style: 1,
    });
    makeWaterTile('tile_water_deep_1', {
      base: '#156a92',
      caustic: 'rgba(12, 74, 110, 0.50)',
      deepTone: 'rgba(9, 58, 88, 0.34)',
      ripple: 'rgba(125, 211, 252, 0.42)',
      glint: 'rgba(186, 230, 253, 0.62)',
      skyStreak: 'rgba(125, 211, 252, 0.10)',
      style: 2,
    });

    // Emerald Glade Woodland Lake (Shallow, Mid, Deep)
    makeWaterTile('tile_water_2', {
      base: '#177a94',
      caustic: 'rgba(17, 100, 122, 0.48)',
      ripple: 'rgba(94, 234, 212, 0.52)',
      glint: 'rgba(204, 251, 241, 0.78)',
      skyStreak: 'rgba(153, 246, 228, 0.15)',
      style: 2,
    });
    makeWaterTile('tile_water_glade_shallow', {
      base: '#1f8fa8',
      caustic: 'rgba(94, 234, 212, 0.25)',
      ripple: 'rgba(153, 246, 228, 0.60)',
      glint: 'rgba(240, 253, 250, 0.82)',
      skyStreak: 'rgba(204, 251, 241, 0.18)',
      shallowPebbles: true,
      style: 0,
    });
    makeWaterTile('tile_water_glade_deep', {
      base: '#115e75',
      caustic: 'rgba(11, 74, 94, 0.54)',
      deepTone: 'rgba(8, 56, 72, 0.36)',
      ripple: 'rgba(45, 212, 191, 0.44)',
      glint: 'rgba(153, 246, 228, 0.62)',
      skyStreak: 'rgba(94, 234, 212, 0.10)',
      style: 1,
    });

    // Silverbrook River Natural Channel (Shallow Bank, Mid Current, Deep Pool Grading)
    makeWaterTile('tile_water_river_shallow', {
      base: '#31a8cb',
      caustic: 'rgba(125, 232, 248, 0.28)',
      ripple: 'rgba(207, 245, 255, 0.68)',
      glint: 'rgba(240, 249, 255, 0.86)',
      skyStreak: 'rgba(224, 242, 254, 0.24)',
      shallowPebbles: true,
      style: 0,
    });
    makeWaterTile('tile_water_river_shallow_1', {
      base: '#2da0c3',
      caustic: 'rgba(94, 234, 212, 0.24)',
      ripple: 'rgba(186, 230, 253, 0.64)',
      glint: 'rgba(240, 249, 255, 0.82)',
      skyStreak: 'rgba(224, 242, 254, 0.20)',
      shallowPebbles: true,
      style: 2,
    });
    makeWaterTile('tile_water_river_0', {
      base: '#1e86af',
      caustic: 'rgba(24, 126, 166, 0.48)',
      ripple: 'rgba(147, 224, 252, 0.62)',
      glint: 'rgba(224, 242, 254, 0.80)',
      skyStreak: 'rgba(186, 230, 253, 0.18)',
      style: 1,
    });
    makeWaterTile('tile_water_river_1', {
      base: '#1b7fa7',
      caustic: 'rgba(20, 110, 148, 0.52)',
      ripple: 'rgba(125, 211, 252, 0.58)',
      glint: 'rgba(240, 249, 255, 0.78)',
      skyStreak: 'rgba(186, 230, 253, 0.16)',
      style: 2,
    });
    makeWaterTile('tile_water_river_deep_0', {
      base: '#14688f',
      caustic: 'rgba(12, 82, 118, 0.62)',
      ripple: 'rgba(94, 194, 230, 0.46)',
      glint: 'rgba(186, 230, 253, 0.64)',
      skyStreak: 'rgba(125, 211, 252, 0.11)',
      style: 1,
    });
    makeWaterTile('tile_water_river_deep_1', {
      base: '#126186',
      caustic: 'rgba(10, 72, 106, 0.60)',
      ripple: 'rgba(103, 212, 242, 0.44)',
      glint: 'rgba(186, 230, 253, 0.60)',
      skyStreak: 'rgba(125, 211, 252, 0.10)',
      style: 2,
    });
  }

  // 3B. Seamless Biome Transitions & Curved Shoreline Overlay Suite
  // Uses true affine (u, v) in [0..32] isometric space so scalloped shores, coves,
  // headlands, grassy overhangs, cobble curbs, and cliff ledges curve smoothly across tile edges!
  private static createTerrainTransitionOverlays(textures: Phaser.Textures.TextureManager) {
    const makeCanvas = (key: string, drawFn: (ctx: CanvasRenderingContext2D) => void) => {
      if (textures.exists(key)) return;
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;
      ctx.save();
      this.clipIsoDiamond(ctx);
      drawFn(ctx);
      ctx.restore();
      textures.addCanvas(key, canvas);
    };

    // Helper: draw wavy/scalloped strip in (u,v) space along an edge (edgeDir: 'nw'|'ne'|'se'|'sw')
    // In (u,v): nw is u=0 (v: 0->32, inward +u), ne is v=0 (u: 0->32, inward +v),
    // se is u=32 (v: 0->32, inward -u), sw is v=32 (u: 0->32, inward -v).
    const traceEdgeBand = (
      ctx: CanvasRenderingContext2D,
      dir: 'nw' | 'ne' | 'se' | 'sw',
      baseDepth: number,
      waveAmp: number,
      wavePhase = 0
    ) => {
      const steps = 12;
      ctx.beginPath();
      const pt = (t: number, d: number): [number, number] => {
        const s = t * 32;
        if (dir === 'nw') return [d, s];
        if (dir === 'ne') return [s, d];
        if (dir === 'se') return [32 - d, s];
        return [s, 32 - d];
      };
      const [sx, sy] = pt(0, -1);
      const [ex, ey] = pt(1, -1);
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      for (let i = steps; i >= 0; i--) {
        const t = i / steps;
        const wave = Math.sin(t * Math.PI * 3 + wavePhase) * waveAmp + Math.cos(t * Math.PI * 5) * (waveAmp * 0.4);
        const [wx, wy] = pt(t, Math.max(0.4, baseDepth + wave));
        ctx.lineTo(wx, wy);
      }
      ctx.closePath();
    };

    // Helper: inner concave cove arc bridging two adjacent land edges around a corner (n|e|s|w)
    const traceConcaveCove = (
      ctx: CanvasRenderingContext2D,
      corner: 'n' | 'e' | 's' | 'w',
      radius: number
    ) => {
      const cx = corner === 'n' || corner === 'w' ? 0 : 32;
      const cy = corner === 'n' || corner === 'e' ? 0 : 32;
      const ax = corner === 'n' || corner === 's' ? 0 : 32;
      const ay = corner === 'n' || corner === 'e' ? 0 : 32;
      // Corner vertex (vx, vy), points along edge1 and edge2 at distance `radius`
      const vx = corner === 'e' || corner === 's' ? 32 : 0;
      const vy = corner === 's' || corner === 'w' ? 32 : 0;
      const dx = vx === 0 ? 1 : -1;
      const dy = vy === 0 ? 1 : -1;
      void cx; void cy; void ax; void ay;
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(vx + dx * radius, vy);
      ctx.quadraticCurveTo(vx + dx * (radius * 0.35), vy + dy * (radius * 0.35), vx, vy + dy * radius);
      ctx.closePath();
    };

    // Helper: outer convex rounded tip around a corner vertex
    const traceConvexTip = (
      ctx: CanvasRenderingContext2D,
      corner: 'n' | 'e' | 's' | 'w',
      radius: number
    ) => {
      const vx = corner === 'e' || corner === 's' ? 32 : 0;
      const vy = corner === 's' || corner === 'w' ? 32 : 0;
      ctx.beginPath();
      ctx.arc(vx, vy, radius, 0, Math.PI * 2);
    };

    // --- 1. NATURAL CURVED SHORELINES (Non-Uniform Lapping Foam vs Calm Glassy Edges, Pebbles, Turquoise Shallows) ---
    const dirs = ['nw', 'ne', 'se', 'sw'] as const;
    const corners = ['n', 'e', 's', 'w'] as const;

    const pMap: Record<'nw' | 'ne' | 'se' | 'sw', Array<[number, number, number]>> = {
      nw: [[25, 6, 3], [18, 10, 2], [11, 13, 3], [29, 4, 2]],
      ne: [[39, 6, 3], [46, 10, 2], [53, 13, 3], [35, 4, 2]],
      se: [[53, 19, 3], [46, 22, 2], [39, 26, 3], [36, 28, 2]],
      sw: [[11, 19, 3], [18, 22, 2], [25, 26, 3], [28, 28, 2]],
    };

    for (const kind of ['sand', 'grass'] as const) {
      const lipColor = kind === 'sand' ? '#dfc07c' : '#5b9436';
      const wetColor = kind === 'sand' ? 'rgba(176, 138, 78, 0.86)' : 'rgba(130, 114, 72, 0.85)';

      for (const dir of dirs) {
        // Variant A: Organic gentle broken foam wash
        makeCanvas(`fx_shore_${kind}_${dir}`, (ctx) => {
          this.setIsoUVTransform(ctx);
          traceEdgeBand(ctx, dir, 7.6, 1.4, 0.6);
          ctx.fillStyle = 'rgba(103, 232, 249, 0.30)';
          ctx.fill();

          traceEdgeBand(ctx, dir, 4.9, 1.15, 1.8);
          ctx.fillStyle = 'rgba(224, 242, 254, 0.42)';
          ctx.fill();

          traceEdgeBand(ctx, dir, 3.6, 0.85, 0.2);
          ctx.fillStyle = wetColor;
          ctx.fill();

          traceEdgeBand(ctx, dir, 2.3, 0.65, 2.1);
          ctx.fillStyle = lipColor;
          ctx.fill();

          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.fillStyle = 'rgba(248, 250, 252, 0.82)';
          // Broken natural foam flecks (skip every 3rd for irregular rhythm)
          pMap[dir].forEach(([fx, fy, fw], i) => {
            if (i !== 2) ctx.fillRect(fx, fy, fw, 1.4);
          });

          if (kind === 'grass') {
            ctx.fillStyle = '#7ec249';
            for (const [fx, fy] of pMap[dir]) {
              ctx.fillRect(fx - 1, fy - 2, 1.5, 2);
            }
          } else {
            ctx.fillStyle = '#8c7456';
            const [px, py] = pMap[dir][1];
            ctx.fillRect(px, py - 1, 2, 1.5);
          }
        });

        // Variant B: Calm glassy shallow bank (no white foam ribbon — just clear turquoise shallows & wet bank)
        makeCanvas(`fx_shore_calm_${kind}_${dir}`, (ctx) => {
          this.setIsoUVTransform(ctx);
          traceEdgeBand(ctx, dir, 6.8, 1.1, 2.2);
          ctx.fillStyle = 'rgba(103, 232, 249, 0.24)';
          ctx.fill();

          traceEdgeBand(ctx, dir, 4.0, 0.9, 0.5);
          ctx.fillStyle = wetColor;
          ctx.fill();

          traceEdgeBand(ctx, dir, 2.4, 0.7, 2.4);
          ctx.fillStyle = lipColor;
          ctx.fill();

          ctx.setTransform(1, 0, 0, 1, 0, 0);
          if (kind === 'grass') {
            ctx.fillStyle = '#7ec249';
            for (const [fx, fy] of pMap[dir]) {
              ctx.fillRect(fx, fy - 2, 1.5, 2.2);
            }
          } else {
            ctx.fillStyle = '#9c8364';
            const [px, py] = pMap[dir][0];
            const [qx, qy] = pMap[dir][2];
            ctx.fillRect(px, py - 1, 2.5, 1.5);
            ctx.fillRect(qx, qy - 1, 2, 1.5);
          }
        });
      }

      // Concave Rounded Lagoon Coves (Foamy & Calm)
      for (const corner of corners) {
        makeCanvas(`fx_shore_in_${kind}_${corner}`, (ctx) => {
          this.setIsoUVTransform(ctx);
          traceConcaveCove(ctx, corner, 13.5);
          ctx.fillStyle = 'rgba(103, 232, 249, 0.25)';
          ctx.fill();

          traceConcaveCove(ctx, corner, 10.2);
          ctx.fillStyle = 'rgba(224, 242, 254, 0.48)';
          ctx.fill();

          traceConcaveCove(ctx, corner, 8.2);
          ctx.fillStyle = wetColor;
          ctx.fill();

          traceConcaveCove(ctx, corner, 6.4);
          ctx.fillStyle = lipColor;
          ctx.fill();

          if (kind === 'grass') {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.fillStyle = '#7ec249';
            const pos: Record<'n' | 'e' | 's' | 'w', [number, number]> = {
              n: [32, 4],
              e: [57, 16],
              s: [32, 28],
              w: [6, 16],
            };
            const [gx, gy] = pos[corner];
            ctx.fillRect(gx - 2, gy - 1, 2, 2);
            ctx.fillRect(gx + 1, gy, 2, 2);
          }
        });

        makeCanvas(`fx_shore_in_calm_${kind}_${corner}`, (ctx) => {
          this.setIsoUVTransform(ctx);
          traceConcaveCove(ctx, corner, 12.2);
          ctx.fillStyle = 'rgba(103, 232, 249, 0.22)';
          ctx.fill();

          traceConcaveCove(ctx, corner, 8.4);
          ctx.fillStyle = wetColor;
          ctx.fill();

          traceConcaveCove(ctx, corner, 6.4);
          ctx.fillStyle = lipColor;
          ctx.fill();
        });

        // Outer Convex Rounded Peninsula Tips (n, e, s, w)
        makeCanvas(`fx_shore_out_${kind}_${corner}`, (ctx) => {
          this.setIsoUVTransform(ctx);
          traceConvexTip(ctx, corner, 6.2);
          ctx.fillStyle = 'rgba(103, 232, 249, 0.26)';
          ctx.fill();

          traceConvexTip(ctx, corner, 4.4);
          ctx.fillStyle = 'rgba(240, 249, 255, 0.45)';
          ctx.fill();

          traceConvexTip(ctx, corner, 3.3);
          ctx.fillStyle = wetColor;
          ctx.fill();

          traceConvexTip(ctx, corner, 2.2);
          ctx.fillStyle = lipColor;
          ctx.fill();
        });
      }
    }

    // --- 2. GRASS OVERHANG ONTO SAND, DIRT & FARMLAND ---
    for (const dir of dirs) {
      makeCanvas(`fx_grass_edge_${dir}`, (ctx) => {
        this.setIsoUVTransform(ctx);
        traceEdgeBand(ctx, dir, 3.2, 1.0, 0.9);
        ctx.fillStyle = 'rgba(71, 118, 39, 0.45)';
        ctx.fill();

        traceEdgeBand(ctx, dir, 2.4, 0.85, 0.4);
        ctx.fillStyle = '#5b9436';
        ctx.fill();

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#7fc04a';
        const tufts: Record<'nw' | 'ne' | 'se' | 'sw', Array<[number, number]>> = {
          nw: [[25, 5], [16, 9], [9, 13]],
          ne: [[38, 5], [47, 9], [54, 13]],
          se: [[54, 19], [46, 23], [38, 27]],
          sw: [[9, 19], [17, 23], [25, 27]],
        };
        for (const [gx, gy] of tufts[dir]) {
          ctx.fillRect(gx, gy - 2, 1.5, 2.5);
          ctx.fillRect(gx + 2, gy - 1, 1.5, 2);
        }
      });
    }

    for (const corner of corners) {
      makeCanvas(`fx_grass_in_${corner}`, (ctx) => {
        this.setIsoUVTransform(ctx);
        traceConcaveCove(ctx, corner, 8.8);
        ctx.fillStyle = 'rgba(71, 118, 39, 0.4)';
        ctx.fill();
        traceConcaveCove(ctx, corner, 7.6);
        ctx.fillStyle = '#5b9436';
        ctx.fill();
      });

      makeCanvas(`fx_grass_out_${corner}`, (ctx) => {
        this.setIsoUVTransform(ctx);
        traceConvexTip(ctx, corner, 3.6);
        ctx.fillStyle = '#5b9436';
        ctx.fill();
      });
    }

    // --- 3. COBBLESTONE <-> GRASS & DIRT SOFT CURB TRANSITIONS ---
    for (const dir of dirs) {
      makeCanvas(`fx_cobble_grass_${dir}`, (ctx) => {
        this.setIsoUVTransform(ctx);
        traceEdgeBand(ctx, dir, 2.6, 0.7, 1.1);
        ctx.fillStyle = '#5b9436';
        ctx.fill();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#78b345';
        const pts: Record<'nw' | 'ne' | 'se' | 'sw', Array<[number, number]>> = {
          nw: [[26, 4], [14, 10]],
          ne: [[38, 4], [50, 10]],
          se: [[50, 22], [38, 28]],
          sw: [[14, 22], [26, 28]],
        };
        for (const [gx, gy] of pts[dir]) {
          ctx.fillRect(gx, gy - 1, 2, 2);
        }
      });

      makeCanvas(`fx_cobble_dirt_${dir}`, (ctx) => {
        this.setIsoUVTransform(ctx);
        traceEdgeBand(ctx, dir, 3.0, 0.8, 0.5);
        ctx.fillStyle = 'rgba(198, 152, 92, 0.78)';
        ctx.fill();
      });
    }

    // --- 4. CLIFF LEDGE & FOOTHILL SCREE TRANSITIONS ---
    for (const dir of dirs) {
      makeCanvas(`fx_cliff_ledge_${dir}`, (ctx) => {
        this.setIsoUVTransform(ctx);
        traceEdgeBand(ctx, dir, 2.8, 0.75, 0.3);
        ctx.fillStyle = '#5b9436';
        ctx.fill();
        traceEdgeBand(ctx, dir, 1.6, 0.45, 1.7);
        ctx.fillStyle = '#6da640';
        ctx.fill();
      });
    }
    for (const corner of corners) {
      makeCanvas(`fx_cliff_in_${corner}`, (ctx) => {
        this.setIsoUVTransform(ctx);
        traceConcaveCove(ctx, corner, 8.2);
        ctx.fillStyle = '#5b9436';
        ctx.fill();
      });
    }
    for (const dir of ['nw', 'ne'] as const) {
      makeCanvas(`fx_cliff_foothill_${dir}`, (ctx) => {
        this.setIsoUVTransform(ctx);
        traceEdgeBand(ctx, dir, 3.8, 0.9, 0.8);
        ctx.fillStyle = 'rgba(41, 37, 36, 0.24)';
        ctx.fill();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const rocks: Array<[number, number]> = dir === 'nw'
          ? [[24, 6], [17, 10], [11, 13]]
          : [[40, 6], [47, 10], [53, 13]];
        for (const [rx, ry] of rocks) {
          ctx.fillStyle = '#57534e';
          ctx.fillRect(rx, ry, 3, 2);
          ctx.fillStyle = '#a8a29e';
          ctx.fillRect(rx, ry, 2, 1);
        }
      });
    }

    // --- 5. SILVERBROOK RIVER SUBMERGED STONES, DEEP POOL BLEND & CUTBANK MOSS ---
    makeCanvas('fx_river_depth_pool', (ctx) => {
      const grad = ctx.createRadialGradient(32, 16, 2, 32, 16, 26);
      grad.addColorStop(0, 'rgba(11, 74, 110, 0.34)');
      grad.addColorStop(0.6, 'rgba(14, 92, 132, 0.18)');
      grad.addColorStop(1, 'rgba(14, 92, 132, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 32);
    });

    for (const idx of [0, 1] as const) {
      makeCanvas(`fx_river_submerged_stones_${idx}`, (ctx) => {
        const stones: Array<[number, number, number, number]> =
          idx === 0
            ? [
                [24, 15, 5.5, 2.8],
                [38, 18, 4.2, 2.2],
                [31, 11, 3.0, 1.6],
              ]
            : [
                [28, 17, 5.0, 2.5],
                [41, 13, 3.8, 2.0],
                [21, 13, 3.2, 1.7],
              ];
        for (const [sx, sy, rx, ry] of stones) {
          ctx.fillStyle = 'rgba(12, 54, 78, 0.32)';
          ctx.beginPath();
          ctx.ellipse(sx, sy, rx, ry, idx === 0 ? -0.18 : 0.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(56, 138, 168, 0.22)';
          ctx.beginPath();
          ctx.ellipse(sx - 0.6, sy - 0.5, rx * 0.55, ry * 0.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }

    for (const dir of dirs) {
      makeCanvas(`fx_river_moss_edge_${dir}`, (ctx) => {
        this.setIsoUVTransform(ctx);
        traceEdgeBand(ctx, dir, 3.3, 0.7, 1.3);
        ctx.fillStyle = 'rgba(68, 64, 52, 0.56)';
        ctx.fill();
        traceEdgeBand(ctx, dir, 1.9, 0.55, 0.4);
        ctx.fillStyle = 'rgba(63, 120, 48, 0.78)';
        ctx.fill();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const tufts: Record<'nw' | 'ne' | 'se' | 'sw', Array<[number, number]>> = {
          nw: [[24, 6], [15, 10], [9, 14]],
          ne: [[39, 6], [48, 10], [54, 14]],
          se: [[53, 19], [45, 23], [38, 27]],
          sw: [[10, 19], [18, 23], [25, 27]],
        };
        for (const [mx, my] of tufts[dir]) {
          ctx.fillStyle = '#4d7c0f';
          ctx.fillRect(mx, my - 1, 2.2, 1.6);
          ctx.fillStyle = '#84cc16';
          ctx.fillRect(mx + 1, my - 2, 1.4, 1.4);
        }
      });

      // --- 6. WET SAND & GRAVEL BANK TRANSITION ON LAND-SIDE SAND TILES BORDERING WATER ---
      makeCanvas(`fx_sand_wet_edge_${dir}`, (ctx) => {
        this.setIsoUVTransform(ctx);
        traceEdgeBand(ctx, dir, 4.2, 0.9, 0.7);
        ctx.fillStyle = 'rgba(146, 112, 64, 0.56)';
        ctx.fill();
        traceEdgeBand(ctx, dir, 2.1, 0.65, 1.9);
        ctx.fillStyle = 'rgba(116, 86, 46, 0.68)';
        ctx.fill();

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const pebbles: Record<'nw' | 'ne' | 'se' | 'sw', Array<[number, number]>> = {
          nw: [[25, 5], [16, 10], [10, 13]],
          ne: [[39, 5], [48, 10], [54, 13]],
          se: [[53, 19], [46, 23], [38, 27]],
          sw: [[10, 19], [18, 23], [26, 27]],
        };
        for (let i = 0; i < pebbles[dir].length; i++) {
          const [px, py] = pebbles[dir][i];
          ctx.fillStyle = i % 2 === 0 ? '#78716c' : '#a8a29e';
          ctx.fillRect(px, py, 2, 1.3);
        }
      });

      // --- 7. STEP 79: WOODEN GARDEN POND RETAINING BORDER (WITH WATER SHADOW & REFLECTION) ---
      makeCanvas(`fx_pond_timber_${dir}`, (ctx) => {
        this.setIsoUVTransform(ctx);
        // Water-contact shadow + soft sky reflection band in the pond beside the timber beam
        traceEdgeBand(ctx, dir, 6.2, 0.35, 0.9);
        ctx.fillStyle = 'rgba(2, 16, 34, 0.30)';
        ctx.fill();

        traceEdgeBand(ctx, dir, 5.2, 0.3, 0.4);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.34)';
        ctx.fill();

        // Dark mortised timber under-edge
        traceEdgeBand(ctx, dir, 3.8, 0.25, 0.3);
        ctx.fillStyle = '#4a2810';
        ctx.fill();

        // Weathered warm cedar timber retaining log top
        traceEdgeBand(ctx, dir, 2.7, 0.2, 0.2);
        ctx.fillStyle = '#9a6334';
        ctx.fill();

        traceEdgeBand(ctx, dir, 1.5, 0.15, 0.1);
        ctx.fillStyle = '#b77f47';
        ctx.fill();

        // Wooden retaining pegs & mossy bank tufts
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        pMap[dir].forEach(([fx, fy], idx) => {
          ctx.fillStyle = '#3b210d';
          ctx.fillRect(fx - 1, fy - 1.5, 2.4, 2.6);
          ctx.fillStyle = '#d6a15c';
          ctx.fillRect(fx - 0.6, fy - 1.7, 1.6, 1.1);
          if (idx === 1) {
            ctx.fillStyle = '#4d7c0f';
            ctx.fillRect(fx + 2, fy - 1, 2.2, 1.4);
          }
        });
      });
    }

    for (const corner of corners) {
      makeCanvas(`fx_pond_timber_in_${corner}`, (ctx) => {
        this.setIsoUVTransform(ctx);
        traceConcaveCove(ctx, corner, 11.4);
        ctx.fillStyle = 'rgba(2, 16, 34, 0.28)';
        ctx.fill();
        traceConcaveCove(ctx, corner, 9.6);
        ctx.fillStyle = '#4a2810';
        ctx.fill();
        traceConcaveCove(ctx, corner, 8.2);
        ctx.fillStyle = '#9a6334';
        ctx.fill();
        traceConcaveCove(ctx, corner, 6.7);
        ctx.fillStyle = '#b77f47';
        ctx.fill();
      });

      makeCanvas(`fx_pond_timber_out_${corner}`, (ctx) => {
        this.setIsoUVTransform(ctx);
        traceConvexTip(ctx, corner, 5.2);
        ctx.fillStyle = 'rgba(2, 16, 34, 0.26)';
        ctx.fill();
        traceConvexTip(ctx, corner, 3.8);
        ctx.fillStyle = '#4a2810';
        ctx.fill();
        traceConvexTip(ctx, corner, 2.8);
        ctx.fillStyle = '#9a6334';
        ctx.fill();
      });
    }
  }

  // 4. Warm Natural Golden-Cream River & Beach Sand Tiles (4 organic variants)
  private static createSandTiles(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('tile_sand_0')) return;

    const baseSand = '#dfc07c';

    const specs = [
      { center: '#e9cd8e', ripple: true, pebbles: false, shell: false },
      { center: '#d4b36f', ripple: false, pebbles: true, shell: true },
      { center: '#e3c480', ripple: true, pebbles: true, shell: false },
      { center: '#ecd195', ripple: false, pebbles: false, shell: true },
    ];

    specs.forEach((sp, idx) => {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;
      this.drawIsoDiamond(ctx, 64, 32, baseSand);

      ctx.fillStyle = sp.center;
      ctx.beginPath();
      ctx.ellipse(32, 16, 17, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (sp.ripple) {
        ctx.strokeStyle = 'rgba(180, 140, 74, 0.42)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(22, 14 + (idx % 2));
        ctx.quadraticCurveTo(32, 12 + (idx % 2), 42, 14 + (idx % 2));
        ctx.moveTo(25, 19);
        ctx.quadraticCurveTo(33, 17.5, 41, 19);
        ctx.stroke();
      }

      ctx.fillStyle = '#fef3c7';
      for (const [gx, gy] of [
        [21 + idx, 14],
        [34 - idx, 11],
        [43, 16 + (idx % 2)],
        [28, 20],
        [37, 21 - (idx % 2)],
      ]) {
        ctx.fillRect(gx, gy, 2, 1);
      }

      if (sp.pebbles) {
        ctx.fillStyle = '#9c8364';
        ctx.fillRect(29 + idx, 15, 3, 2);
        ctx.fillStyle = '#c7b8a3';
        ctx.fillRect(29 + idx, 15, 2, 1);
      }

      if (sp.shell) {
        ctx.fillStyle = '#fda4af';
        ctx.fillRect(36 - idx, 13, 2, 1.5);
        ctx.fillStyle = '#fff1f2';
        ctx.fillRect(36 - idx, 13, 1, 1);
      }

      textures.addCanvas(`tile_sand_${idx}`, canvas);
      if (idx === 0) textures.addCanvas('tile_sand', canvas);
    });
  }

  // 5. High-Detail Dirt Tiles + 16-Mask Affine Isometric Curved Bezier Roads & Woodland Trails
  private static createDirtTiles(textures: Phaser.Textures.TextureManager) {
    if (!textures.exists('tile_dirt_0')) {
      for (let v = 0; v < 2; v++) {
        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 32;
        const ctx = canvas.getContext('2d')!;
        this.drawIsoDiamond(ctx, 64, 32, v === 0 ? '#9a6838' : '#946234');

        ctx.fillStyle = '#b17b46';
        ctx.fillRect(24, 12, 3, 2);
        ctx.fillRect(36, 14 + v * 2, 4, 2);
        ctx.fillRect(28, 20, 3, 2);

        ctx.fillStyle = '#7c4e24';
        ctx.fillRect(32, 17, 2, 1);
        ctx.fillRect(42, 13, 2, 1);
        if (v === 1) {
          ctx.fillStyle = '#c4bcb3';
          ctx.fillRect(30, 12, 2, 1.5);
          ctx.fillRect(44, 16, 2, 1.5);
        }

        textures.addCanvas(`tile_dirt_${v}`, canvas);
        if (v === 0) textures.addCanvas('tile_dirt', canvas);
      }
    }

    // Generate 16-Bitmask Curved Bezier Road Autotiles (Main Road & Secondary Trail)
    // Mask bits: 1 = NW (u=0,v=16), 2 = NE (u=16,v=0), 4 = SE (u=32,v=16), 8 = SW (u=16,v=32)
    const generateRoadMaskSet = (tier: 'main' | 'trail') => {
      const isMain = tier === 'main';
      const outerStroke = isMain ? 25 : 17;
      const midStroke = isMain ? 21 : 13;
      const innerStroke = isMain ? 15 : 8;

      const borderCol = isMain ? '#9d723d' : '#734a22';
      const bodyCol = isMain ? '#c09359' : '#966533';
      const highlightCol = isMain ? '#cfa369' : '#aa7842';

      const anchors: Array<{ bit: number; u: number; v: number }> = [
        { bit: 1, u: 0, v: 16 },  // NW
        { bit: 2, u: 16, v: 0 },  // NE
        { bit: 4, u: 32, v: 16 }, // SE
        { bit: 8, u: 16, v: 32 }, // SW
      ];

      for (let mask = 0; mask < 16; mask++) {
        const key = `tile_road_${tier}_m${mask}`;
        if (textures.exists(key)) continue;

        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 32;
        const ctx = canvas.getContext('2d')!;

        ctx.save();
        this.clipIsoDiamond(ctx);
        this.setIsoUVTransform(ctx);

        const active = anchors.filter((a) => (mask & a.bit) !== 0);

        const traceRoadGeometry = () => {
          ctx.beginPath();
          if (active.length === 0) {
            // Isolated stepping circle
            ctx.arc(16, 16, midStroke * 0.45, 0, Math.PI * 2);
          } else if (active.length === 1) {
            // Rounded tapering dead-end road termination
            const a = active[0];
            ctx.moveTo(a.u, a.v);
            ctx.lineTo(16 + (a.u - 16) * 0.25, 16 + (a.v - 16) * 0.25);
          } else if (active.length === 2) {
            const [a, b] = active;
            const isOpposite = (mask === 5) || (mask === 10); // NW-SE or NE-SW
            if (isOpposite) {
              ctx.moveTo(a.u, a.v);
              ctx.lineTo(b.u, b.v);
            } else {
              // Smooth sweeping Bezier curve for 90-degree road turns (ZERO sharp square elbows!)
              ctx.moveTo(a.u, a.v);
              ctx.quadraticCurveTo(16, 16, b.u, b.v);
            }
          } else {
            // T-junctions & 4-way crossroads: draw curves between connected pairs for smooth rounded shoulders
            for (let i = 0; i < active.length; i++) {
              for (let j = i + 1; j < active.length; j++) {
                ctx.moveTo(active[i].u, active[i].v);
                ctx.quadraticCurveTo(16, 16, active[j].u, active[j].v);
              }
            }
          }
        };

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Layer 1: Soft soil/turf transition border
        traceRoadGeometry();
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = outerStroke;
        if (active.length === 0) {
          ctx.fillStyle = borderCol;
          ctx.fill();
        } else {
          ctx.stroke();
        }

        // Layer 2: Compacted earthy road body
        traceRoadGeometry();
        ctx.strokeStyle = bodyCol;
        ctx.lineWidth = midStroke;
        if (active.length === 0) {
          ctx.fillStyle = bodyCol;
          ctx.fill();
        } else {
          ctx.stroke();
        }

        // Layer 3: Sunlit compacted center crown
        traceRoadGeometry();
        ctx.strokeStyle = highlightCol;
        ctx.lineWidth = innerStroke;
        if (active.length === 0) {
          ctx.fillStyle = highlightCol;
          ctx.fill();
        } else {
          ctx.stroke();
        }

        // Gentle gravel stipples & tiny roadside pebbles inside road area
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = isMain ? '#e7cca0' : '#bc8c54';
        ctx.fillRect(30, 14, 2, 1.5);
        ctx.fillRect(35, 17, 2, 1);

        if (active.length === 1) {
          // Natural fading pebbles & grass wisps at dead-end road tip
          ctx.fillStyle = '#8c7a66';
          ctx.fillRect(28, 17, 2.5, 1.5);
          ctx.fillRect(35, 13, 2, 1.5);
          ctx.fillStyle = '#7bb846';
          ctx.fillRect(31, 18, 1.5, 2);
        }

        ctx.restore();
        textures.addCanvas(key, canvas);
      }
    };

    generateRoadMaskSet('main');
    generateRoadMaskSet('trail');

    // Backward-compatible static aliases
    if (!textures.exists('tile_road_main_0')) {
      textures.addCanvas('tile_road_main_0', textures.get('tile_road_main_m5').getSourceImage() as HTMLCanvasElement);
      textures.addCanvas('tile_road_main_1', textures.get('tile_road_main_m10').getSourceImage() as HTMLCanvasElement);
    }
    if (!textures.exists('tile_trail_0')) {
      textures.addCanvas('tile_trail_0', textures.get('tile_road_trail_m5').getSourceImage() as HTMLCanvasElement);
      textures.addCanvas('tile_trail_1', textures.get('tile_road_trail_m10').getSourceImage() as HTMLCanvasElement);
    }

    // Subtle non-repeating road surface detail overlays (pebbles, sandstone flecks, grass tufts)
    for (let v = 0; v < 4; v++) {
      const key = `fx_road_specks_${v}`;
      if (textures.exists(key)) continue;
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = v % 2 === 0 ? '#e7cca0' : '#8c7a66';
      ctx.fillRect(24 + v * 3, 13 + (v % 2) * 2, 2, 1.5);
      ctx.fillRect(38 - v * 2, 18 - (v % 2), 2, 1.5);
      if (v >= 2) {
        ctx.fillStyle = '#7bb846';
        ctx.fillRect(20 + v, 19, 1.5, 2);
        ctx.fillRect(43 - v, 12, 1.5, 2);
      }
      textures.addCanvas(key, canvas);
    }
  }

  // 6. Rugged Mountain & Plateau Cliff Strata Tiles (4 high-detail variants)
  private static createCliffTiles(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('tile_cliff_0')) return;

    const palette = [
      { base: '#585760', dark: '#3f3f46', light: '#7c7b86', moss: true },
      { base: '#515059', dark: '#36363d', light: '#72717c', moss: false },
      { base: '#5d5b65', dark: '#414048', light: '#85838f', moss: true },
      { base: '#4d4c55', dark: '#34333b', light: '#6e6c78', moss: true },
    ];

    palette.forEach((p, idx) => {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;
      this.drawIsoDiamond(ctx, 64, 32, p.base);

      ctx.strokeStyle = p.dark;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      if (idx % 2 === 0) {
        ctx.moveTo(18, 14);
        ctx.lineTo(46, 14);
        ctx.moveTo(24, 20);
        ctx.lineTo(40, 20);
      } else {
        ctx.moveTo(21, 11);
        ctx.lineTo(38, 16);
        ctx.moveTo(27, 19);
        ctx.lineTo(44, 23);
      }
      ctx.stroke();

      ctx.fillStyle = p.light;
      ctx.fillRect(20 + idx, 10, 8, 2);
      ctx.fillRect(35 - idx, 17, 7, 2);

      if (p.moss) {
        ctx.fillStyle = '#6ba338';
        ctx.fillRect(27 + idx, 15, 4, 2);
        ctx.fillRect(34, 19, 3, 1.5);
      }

      textures.addCanvas(`tile_cliff_${idx}`, canvas);
      if (idx === 0) textures.addCanvas('tile_cliff', canvas);
    });
  }

  // 7. Polished Cedar Wood Floor Tile
  private static createWoodFloorTile(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('tile_wood_floor')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 32;
    const ctx = canvas.getContext('2d')!;

    this.drawIsoDiamond(ctx, 64, 32, '#9a441a');

    ctx.strokeStyle = '#5c240c';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(18, 9);
    ctx.lineTo(46, 23);
    ctx.moveTo(26, 5);
    ctx.lineTo(54, 19);
    ctx.stroke();

    textures.addCanvas('tile_wood_floor', canvas);
  }

  // 8. Tilled Farmland Soil Tile with warm furrow ridges
  private static createFarmlandTile(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('tile_farmland')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 32;
    const ctx = canvas.getContext('2d')!;

    this.drawIsoDiamond(ctx, 64, 32, '#5b3114');

    ctx.strokeStyle = '#381c09';
    ctx.lineWidth = 1.2;
    for (let i = -1; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(16 + i * 10, 8 + i * 5);
      ctx.lineTo(44 + i * 10, 22 + i * 5);
      ctx.stroke();
    }

    ctx.strokeStyle = '#7c4520';
    ctx.lineWidth = 1;
    for (let i = -1; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(18 + i * 10, 7 + i * 5);
      ctx.lineTo(46 + i * 10, 21 + i * 5);
      ctx.stroke();
    }

    ctx.fillStyle = '#84cc16';
    ctx.fillRect(26, 14, 2, 2);
    ctx.fillRect(38, 20, 2, 2);
    ctx.fillRect(32, 11, 2, 2);

    textures.addCanvas('tile_farmland', canvas);
  }

  // 9. Natural Isometric Wooden Bridges & Scenic Fishing Piers (3 Styles x Neighbor-Aware Masks + Foreground Rails)
  private static createBridgeTile(textures: Phaser.Textures.TextureManager) {
    if (!textures.exists('tile_bridge')) {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;
      this.drawIsoDiamond(ctx, 64, 32, '#9a4a1a');
      ctx.strokeStyle = '#541c09';
      ctx.lineWidth = 1.5;
      for (let y = 6; y < 28; y += 5) {
        ctx.beginPath();
        ctx.moveTo(14, y);
        ctx.lineTo(50, y);
        ctx.stroke();
      }
      textures.addCanvas('tile_bridge', canvas);
    }

    type StyleId = 'main' | 'rustic' | 'pier';
    const PALETTES: Record<
      StyleId,
      {
        deckBase: string;
        plankA: string;
        plankB: string;
        plankSeam: string;
        highlight: string;
        skirtSe: string;
        skirtSw: string;
        piling: string;
        pilingCap: string;
        railPost: string;
        railBar: string;
        railTop: string;
        rivet: string;
        postCap: string;
        railHeight: number;
      }
    > = {
      main: {
        deckBase: '#8c3f16',
        plankA: '#c66d2d',
        plankB: '#b05a21',
        plankSeam: '#5a2209',
        highlight: 'rgba(254, 243, 199, 0.28)',
        skirtSe: '#5e2409',
        skirtSw: '#712e0d',
        piling: '#3f1805',
        pilingCap: '#e59a3c',
        railPost: '#4a1d06',
        railBar: '#7c320d',
        railTop: '#d98236',
        rivet: '#334155',
        postCap: '#fbbf24',
        railHeight: 8.0,
      },
      rustic: {
        deckBase: '#784822',
        plankA: '#ab733e',
        plankB: '#966131',
        plankSeam: '#4a2810',
        highlight: 'rgba(254, 240, 210, 0.22)',
        skirtSe: '#4d2b12',
        skirtSw: '#603819',
        piling: '#3b210d',
        pilingCap: '#b47d44',
        railPost: '#45250e',
        railBar: '#6e3f1b',
        railTop: '#b77f47',
        rivet: '#3f2e24',
        postCap: '#d6a15c',
        railHeight: 7.0,
      },
      pier: {
        deckBase: '#6e4c2e',
        plankA: '#a37b52',
        plankB: '#8e6741',
        plankSeam: '#442c17',
        highlight: 'rgba(241, 245, 249, 0.22)',
        skirtSe: '#472f19',
        skirtSw: '#583b21',
        piling: '#342110',
        pilingCap: '#c8a97e',
        railPost: '#3f2814',
        railBar: '#785230',
        railTop: '#c2996b',
        rivet: '#475569',
        postCap: '#e2c496',
        railHeight: 3.4, // Low unobstructed dock curb/bollards for fishing!
      },
    };

    const iso = (u: number, v: number, z = 0): [number, number] => [
      32 + (u - v),
      16 + (u + v) * 0.5 - z,
    ];

    const fillPoly = (ctx: CanvasRenderingContext2D, pts: Array<[number, number]>, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fill();
    };

    const drawPost = (
      ctx: CanvasRenderingContext2D,
      u: number,
      v: number,
      baseZ: number,
      height: number,
      pal: (typeof PALETTES)['main'],
      accentCap = false,
      withLanternCap = false
    ) => {
      const [px, py] = iso(u, v, baseZ);
      // Dark mortise base & iron collar shoe
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(px - 2.0, py - 1.4, 4.0, 2.2);
      ctx.fillStyle = pal.railPost;
      ctx.fillRect(px - 1.7, py - height - 0.5, 3.4, height + 1.1);
      ctx.fillStyle = pal.railTop;
      ctx.fillRect(px - 1.1, py - height - 0.5, 1.3, height);
      ctx.fillStyle = accentCap ? pal.postCap : pal.pilingCap;
      ctx.fillRect(px - 2.0, py - height - 2.2, 4.0, 2.0);
      if (withLanternCap) {
        // Brass/iron corner lantern perched on bridge post cap
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(px - 2.2, py - height - 6.8, 4.4, 4.8);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(px - 1.4, py - height - 5.8, 2.8, 3.0);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(px - 0.6, py - height - 5.1, 1.2, 1.4);
      }
    };

    const drawPiling = (ctx: CanvasRenderingContext2D, u: number, v: number, pal: (typeof PALETTES)['main']) => {
      const [px, py] = iso(u, v, 0);
      // Dual concentric water contact ripple rings around submerged timber piling
      ctx.strokeStyle = 'rgba(14, 116, 144, 0.34)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.ellipse(px, py + 4.1, 5.4, 2.4, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(224, 242, 254, 0.44)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(px, py + 3.8, 4.1, 1.85, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Piling body with sunlit rim, iron band collar & mossy waterline
      ctx.fillStyle = pal.piling;
      ctx.fillRect(px - 1.9, py - 1.6, 3.8, 6.0);
      ctx.fillStyle = pal.railTop;
      ctx.fillRect(px - 1.3, py - 1.4, 1.1, 4.4);
      ctx.fillStyle = '#334155';
      ctx.fillRect(px - 2.0, py + 0.6, 4.0, 1.2);
      ctx.fillStyle = 'rgba(21, 128, 61, 0.46)';
      ctx.fillRect(px - 1.9, py + 2.7, 3.8, 1.6);
    };

    const drawRailSegment = (
      ctx: CanvasRenderingContext2D,
      u1: number,
      v1: number,
      u2: number,
      v2: number,
      pal: (typeof PALETTES)['main'],
      style: StyleId,
      lanternStart = false,
      lanternEnd = false
    ) => {
      const zBase = 2.0;
      const rh = pal.railHeight;
      const [x1, y1] = iso(u1, v1, zBase);
      const [x2, y2] = iso(u2, v2, zBase);
      const [xm, ym] = iso((u1 + u2) * 0.5, (v1 + v2) * 0.5, zBase);

      drawPost(ctx, u1, v1, zBase, rh, pal, style === 'main', lanternStart && style !== 'pier');
      if (style !== 'pier') {
        drawPost(ctx, (u1 + u2) * 0.5, (v1 + v2) * 0.5, zBase, rh * 0.94, pal, false, false);
        // Subtle diagonal knee-braces between posts for authentic carpentry
        ctx.strokeStyle = pal.railPost;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(x1, y1 - rh * 0.35);
        ctx.lineTo((x1 + xm) * 0.5, (y1 + ym) * 0.5 - rh * 0.88);
        ctx.moveTo(x2, y2 - rh * 0.35);
        ctx.lineTo((x2 + xm) * 0.5, (y2 + ym) * 0.5 - rh * 0.88);
        ctx.stroke();
      } else {
        // Sturdy coastal mooring bollard cleat on fishing pier curbs
        ctx.fillStyle = pal.railPost;
        ctx.fillRect(xm - 1.5, ym - rh - 1.2, 3.0, rh + 1.5);
        ctx.fillStyle = pal.postCap;
        ctx.fillRect(xm - 2.1, ym - rh - 1.6, 4.2, 1.2);
      }
      drawPost(ctx, u2, v2, zBase, rh, pal, style === 'main', lanternEnd && style !== 'pier');

      // Mid stringer rail for main/rustic bridges
      if (style !== 'pier') {
        ctx.strokeStyle = pal.railBar;
        ctx.lineWidth = 1.75;
        ctx.beginPath();
        ctx.moveTo(x1, y1 - rh * 0.48);
        ctx.lineTo(x2, y2 - rh * 0.48);
        ctx.stroke();
      }

      // Top handrail / dock curb beam with upper sunlit bevel
      ctx.strokeStyle = pal.railBar;
      ctx.lineWidth = style === 'pier' ? 2.2 : 2.7;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - rh);
      ctx.lineTo(x2, y2 - rh);
      ctx.stroke();

      ctx.strokeStyle = pal.railTop;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - rh - 0.65);
      ctx.lineTo(x2, y2 - rh - 0.65);
      ctx.stroke();
    };

    const drawIronBracket = (ctx: CanvasRenderingContext2D, u: number, v: number, pal: (typeof PALETTES)['main']) => {
      const [bx, by] = iso(u, v, 2.05);
      ctx.fillStyle = pal.rivet;
      ctx.fillRect(bx - 1.3, by - 1.0, 2.6, 2.0);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
      ctx.fillRect(bx - 0.6, by - 0.6, 1.0, 0.9);
    };

    const drawDeckMask = (ctx: CanvasRenderingContext2D, style: StyleId, mask: number) => {
      const pal = PALETTES[style];
      const hasNW = (mask & 1) !== 0;
      const hasNE = (mask & 2) !== 0;
      const hasSE = (mask & 4) !== 0;
      const hasSW = (mask & 8) !== 0;

      const uMin = hasNW ? 0 : 5.2;
      const uMax = hasSE ? 32 : 26.8;
      const vMin = hasNE ? 0 : 5.2;
      const vMax = hasSW ? 32 : 26.8;

      // 1. Soft cool-indigo water drop-shadow under elevated deck
      fillPoly(
        ctx,
        [iso(uMin - 0.6, vMin - 0.6, -2.8), iso(uMax + 0.6, vMin - 0.6, -2.8), iso(uMax + 0.6, vMax + 0.6, -2.8), iso(uMin - 0.6, vMax + 0.6, -2.8)],
        'rgba(2, 16, 34, 0.38)'
      );

      // 2. Submerged pilings with iron collars & water contact rings
      if (!hasNW && !hasNE) drawPiling(ctx, uMin + 1.5, vMin + 1.5, pal);
      if (!hasNE && !hasSE) drawPiling(ctx, uMax - 1.5, vMin + 1.5, pal);
      if (!hasSW && !hasNW) drawPiling(ctx, uMin + 1.5, vMax - 1.5, pal);
      if (!hasSE && !hasSW) drawPiling(ctx, uMax - 1.5, vMax - 1.5, pal);
      if (!hasSE && (hasNW || hasNE)) drawPiling(ctx, uMax - 1.5, (vMin + vMax) * 0.5, pal);
      if (!hasSW && (hasNE || hasNW)) drawPiling(ctx, (uMin + uMax) * 0.5, vMax - 1.5, pal);

      // 3. Raised deck skirt beams along front water-facing edges (SE & SW) with cross-bracing
      if (!hasSE) {
        fillPoly(
          ctx,
          [iso(uMax, vMin, 2.0), iso(uMax, vMax, 2.0), iso(uMax, vMax, -0.9), iso(uMax, vMin, -0.9)],
          pal.skirtSe
        );
        const [s1x, s1y] = iso(uMax, vMin + 2, -0.2);
        const [s2x, s2y] = iso(uMax, vMax - 2, -0.2);
        ctx.strokeStyle = pal.piling;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(s1x, s1y);
        ctx.lineTo(s2x, s2y);
        ctx.stroke();
      }
      if (!hasSW) {
        fillPoly(
          ctx,
          [iso(uMin, vMax, 2.0), iso(uMax, vMax, 2.0), iso(uMax, vMax, -0.9), iso(uMin, vMax, -0.9)],
          pal.skirtSw
        );
        const [w1x, w1y] = iso(uMin + 2, vMax, -0.2);
        const [w2x, w2y] = iso(uMax - 2, vMax, -0.2);
        ctx.strokeStyle = pal.piling;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(w1x, w1y);
        ctx.lineTo(w2x, w2y);
        ctx.stroke();
      }

      // 4. Elevated deck dark timber bed (creates recessed plank seams)
      fillPoly(
        ctx,
        [iso(uMin, vMin, 2.0), iso(uMax, vMin, 2.0), iso(uMax, vMax, 2.0), iso(uMin, vMax, 2.0)],
        pal.plankSeam
      );

      // 5. Well-aligned weathered cross-planks with wood grain bevels & twin nail rivets
      const isPrimarilyNS = (hasNE || hasSW) && !(hasNW || hasSE);
      const steps = 6;
      if (!isPrimarilyNS) {
        const spanU = uMax - uMin;
        for (let i = 0; i < steps; i++) {
          const p0 = uMin + (spanU * i) / steps + 0.14;
          const p1 = uMin + (spanU * (i + 0.84)) / steps;
          fillPoly(
            ctx,
            [iso(p0, vMin + 0.5, 2.0), iso(p1, vMin + 0.5, 2.0), iso(p1, vMax - 0.5, 2.0), iso(p0, vMax - 0.5, 2.0)],
            i % 3 === 0 ? pal.plankA : i % 3 === 1 ? pal.plankB : pal.deckBase
          );
          const [h1x, h1y] = iso(p0 + 0.45, vMin + 1.3, 2.0);
          const [h2x, h2y] = iso(p0 + 0.45, vMax - 1.3, 2.0);
          ctx.strokeStyle = pal.highlight;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(h1x, h1y);
          ctx.lineTo(h2x, h2y);
          ctx.stroke();

          // Subtle mid-plank wood grain shadow line
          const [g1x, g1y] = iso((p0 + p1) * 0.52, vMin + 4.0, 2.0);
          const [g2x, g2y] = iso((p0 + p1) * 0.52, vMax - 4.0, 2.0);
          ctx.strokeStyle = 'rgba(42, 18, 6, 0.22)';
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(g1x, g1y);
          ctx.lineTo(g2x, g2y);
          ctx.stroke();

          const [r1x, r1y] = iso((p0 + p1) * 0.5, vMin + 2.4, 2.0);
          const [r2x, r2y] = iso((p0 + p1) * 0.5, vMax - 2.4, 2.0);
          ctx.fillStyle = pal.rivet;
          ctx.fillRect(r1x - 0.7, r1y - 0.7, 1.4, 1.3);
          ctx.fillRect(r2x - 0.7, r2y - 0.7, 1.4, 1.3);
        }
      } else {
        const spanV = vMax - vMin;
        for (let i = 0; i < steps; i++) {
          const p0 = vMin + (spanV * i) / steps + 0.14;
          const p1 = vMin + (spanV * (i + 0.84)) / steps;
          fillPoly(
            ctx,
            [iso(uMin + 0.5, p0, 2.0), iso(uMax - 0.5, p0, 2.0), iso(uMax - 0.5, p1, 2.0), iso(uMin + 0.5, p1, 2.0)],
            i % 3 === 0 ? pal.plankA : i % 3 === 1 ? pal.plankB : pal.deckBase
          );
          const [h1x, h1y] = iso(uMin + 1.3, p0 + 0.45, 2.0);
          const [h2x, h2y] = iso(uMax - 1.3, p0 + 0.45, 2.0);
          ctx.strokeStyle = pal.highlight;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(h1x, h1y);
          ctx.lineTo(h2x, h2y);
          ctx.stroke();

          const [g1x, g1y] = iso(uMin + 4.0, (p0 + p1) * 0.52, 2.0);
          const [g2x, g2y] = iso(uMax - 4.0, (p0 + p1) * 0.52, 2.0);
          ctx.strokeStyle = 'rgba(42, 18, 6, 0.22)';
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(g1x, g1y);
          ctx.lineTo(g2x, g2y);
          ctx.stroke();

          const [r1x, r1y] = iso(uMin + 2.4, (p0 + p1) * 0.5, 2.0);
          const [r2x, r2y] = iso(uMax - 2.4, (p0 + p1) * 0.5, 2.0);
          ctx.fillStyle = pal.rivet;
          ctx.fillRect(r1x - 0.7, r1y - 0.7, 1.4, 1.3);
          ctx.fillRect(r2x - 0.7, r2y - 0.7, 1.4, 1.3);
        }
      }

      // 5B. Side chamfered timber curb stringers along water-facing edges + iron corner brackets
      if (!hasNW) {
        fillPoly(ctx, [iso(uMin, vMin, 2.05), iso(uMin + 1.5, vMin, 2.05), iso(uMin + 1.5, vMax, 2.05), iso(uMin, vMax, 2.05)], pal.railBar);
      }
      if (!hasNE) {
        fillPoly(ctx, [iso(uMin, vMin, 2.05), iso(uMax, vMin, 2.05), iso(uMax, vMin + 1.5, 2.05), iso(uMin, vMin + 1.5, 2.05)], pal.railBar);
      }
      if (!hasSE) {
        fillPoly(ctx, [iso(uMax - 1.5, vMin, 2.05), iso(uMax, vMin, 2.05), iso(uMax, vMax, 2.05), iso(uMax - 1.5, vMax, 2.05)], pal.railBar);
      }
      if (!hasSW) {
        fillPoly(ctx, [iso(uMin, vMax - 1.5, 2.05), iso(uMax, vMax - 1.5, 2.05), iso(uMax, vMax, 2.05), iso(uMin, vMax, 2.05)], pal.railBar);
      }
      if (!hasNW && !hasNE) drawIronBracket(ctx, uMin + 1.3, vMin + 1.3, pal);
      if (!hasNE && !hasSE) drawIronBracket(ctx, uMax - 1.3, vMin + 1.3, pal);
      if (!hasSE && !hasSW) drawIronBracket(ctx, uMax - 1.3, vMax - 1.3, pal);
      if (!hasSW && !hasNW) drawIronBracket(ctx, uMin + 1.3, vMax - 1.3, pal);

      // 6. Back water-edge guardrails (NW & NE edges) rendered cleanly behind players
      const showMainCornerLantern = style === 'main';
      if (!hasNW) {
        drawRailSegment(
          ctx,
          uMin + 0.8,
          vMin + 0.8,
          uMin + 0.8,
          vMax - 0.8,
          pal,
          style,
          showMainCornerLantern && hasNE,
          false
        );
      }
      if (!hasNE) {
        drawRailSegment(
          ctx,
          uMin + 0.8,
          vMin + 0.8,
          uMax - 0.8,
          vMin + 0.8,
          pal,
          style,
          showMainCornerLantern && hasNW,
          false
        );
      }
    };

    const drawFrontRail = (
      ctx: CanvasRenderingContext2D,
      style: StyleId,
      openMask: number
    ) => {
      const pal = PALETTES[style];
      const hasNW = (openMask & 1) !== 0;
      const hasNE = (openMask & 2) !== 0;
      const hasSE = (openMask & 4) !== 0;
      const hasSW = (openMask & 8) !== 0;

      const uMin = hasNW ? 0 : 5.2;
      const uMax = hasSE ? 32 : 26.8;
      const vMin = hasNE ? 0 : 5.2;
      const vMax = hasSW ? 32 : 26.8;
      const showCornerLantern = style === 'main';

      if (!hasSE) {
        drawRailSegment(
          ctx,
          uMax - 0.8,
          vMin + (hasNE ? 0.5 : 0.8),
          uMax - 0.8,
          vMax - (hasSW ? 0.5 : 0.8),
          pal,
          style,
          false,
          showCornerLantern && hasSW
        );
      }
      if (!hasSW) {
        drawRailSegment(
          ctx,
          uMin + (hasNW ? 0.5 : 0.8),
          vMax - 0.8,
          uMax - (hasSE ? 0.5 : 0.8),
          vMax - 0.8,
          pal,
          style,
          false,
          showCornerLantern && hasSE
        );
      }
    };

    for (const style of ['main', 'rustic', 'pier'] as const) {
      for (let mask = 0; mask < 16; mask++) {
        const texKey = `obj_bridge_deck_${style}_m${mask}`;
        if (!textures.exists(texKey)) {
          const c = document.createElement('canvas');
          c.width = 64;
          c.height = 52;
          const ctx = c.getContext('2d')!;
          drawDeckMask(ctx, style, mask);
          textures.addCanvas(texKey, c);
        }
        const hasFrontWater = (mask & 4) === 0 || (mask & 8) === 0;
        if (hasFrontWater) {
          const rKey = `obj_bridge_rail_${style}_m${mask}`;
          if (!textures.exists(rKey)) {
            const c = document.createElement('canvas');
            c.width = 64;
            c.height = 52;
            const ctx = c.getContext('2d')!;
            drawFrontRail(ctx, style, mask);
            textures.addCanvas(rKey, c);
          }
        }
      }
    }

    // Legacy compatibility keys mapped cleanly to updated styles
    for (const [legacyKey, mask] of [
      ['obj_bridge_ew', 5],
      ['obj_bridge_ns', 10],
      ['obj_bridge_cross', 15],
    ] as const) {
      if (!textures.exists(legacyKey)) {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 52;
        const ctx = c.getContext('2d')!;
        drawDeckMask(ctx, 'rustic', mask);
        drawFrontRail(ctx, 'rustic', mask);
        textures.addCanvas(legacyKey, c);
      }
    }
  }

  // Placement Grid Highlights
  private static createGridHighlight(textures: Phaser.Textures.TextureManager) {
    // Valid placement (soft emerald ring)
    if (!textures.exists('grid_valid')) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 32;
      const ctx = c.getContext('2d')!;
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.fillStyle = 'rgba(34, 197, 94, 0.28)';
      ctx.beginPath();
      ctx.moveTo(32, 1);
      ctx.lineTo(63, 16);
      ctx.lineTo(32, 31);
      ctx.lineTo(1, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      textures.addCanvas('grid_valid', c);
    }

    // Invalid placement (soft red ring)
    if (!textures.exists('grid_invalid')) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 32;
      const ctx = c.getContext('2d')!;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.beginPath();
      ctx.moveTo(32, 1);
      ctx.lineTo(63, 16);
      ctx.lineTo(32, 31);
      ctx.lineTo(1, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      textures.addCanvas('grid_invalid', c);
    }

    // Hover tile
    if (!textures.exists('grid_hover')) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 32;
      const ctx = c.getContext('2d')!;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(32, 1);
      ctx.lineTo(63, 16);
      ctx.lineTo(32, 31);
      ctx.lineTo(1, 16);
      ctx.closePath();
      ctx.stroke();
      textures.addCanvas('grid_hover', c);
    }
  }

  // 7. Beautiful Stylized 2D Oak Trees (2 Rich Multi-Layered Variants + Ground Contact Details)
  private static createTreeSprite(textures: Phaser.Textures.TextureManager) {
    const drawSoftTreeShadow = (ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) => {
      const shadowGrad = ctx.createRadialGradient(cx + 4, cy + 1, 4, cx + 4, cy + 1, rx);
      shadowGrad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
      shadowGrad.addColorStop(0.65, 'rgba(15, 23, 42, 0.18)');
      shadowGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(cx + 4, cy + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    if (!textures.exists('res_tree')) {
      const canvas = document.createElement('canvas');
      canvas.width = 76;
      canvas.height = 92;
      const ctx = canvas.getContext('2d')!;

      drawSoftTreeShadow(ctx, 38, 81, 24, 9.5);

      // Trunk with organic bark, fork shadow & root flares
      ctx.fillStyle = '#5c3317';
      ctx.beginPath();
      ctx.moveTo(33, 46);
      ctx.lineTo(42, 46);
      ctx.lineTo(46, 78);
      ctx.lineTo(50, 82);
      ctx.lineTo(26, 82);
      ctx.lineTo(30, 78);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#78431f';
      ctx.beginPath();
      ctx.moveTo(35, 48);
      ctx.lineTo(39, 48);
      ctx.lineTo(42, 79);
      ctx.lineTo(36, 79);
      ctx.closePath();
      ctx.fill();

      // Grounded root moss, grass blades & fallen leaf flecks
      ctx.fillStyle = '#4d7c0f';
      ctx.fillRect(28, 79, 5, 3);
      ctx.fillRect(43, 80, 4, 2.5);
      ctx.fillStyle = '#7bb846';
      ctx.fillRect(26, 78, 1.5, 3);
      ctx.fillRect(48, 79, 1.5, 2.5);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(24, 82, 2, 1.5);
      ctx.fillRect(46, 83, 2, 1.5);

      // 4-tier stylized lush foliage canopy
      ctx.fillStyle = '#1e3a12';
      ctx.beginPath();
      ctx.arc(29, 39, 18, 0, Math.PI * 2);
      ctx.arc(47, 39, 18, 0, Math.PI * 2);
      ctx.arc(38, 25, 20, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#3f701b';
      ctx.beginPath();
      ctx.arc(27, 37, 16, 0, Math.PI * 2);
      ctx.arc(48, 37, 16, 0, Math.PI * 2);
      ctx.arc(38, 23, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#5c9c27';
      ctx.beginPath();
      ctx.arc(25, 32, 13, 0, Math.PI * 2);
      ctx.arc(47, 30, 13, 0, Math.PI * 2);
      ctx.arc(37, 17, 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#8bc34a';
      ctx.beginPath();
      ctx.arc(24, 27, 8, 0, Math.PI * 2);
      ctx.arc(46, 25, 7, 0, Math.PI * 2);
      ctx.arc(36, 13, 9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#aed581';
      ctx.beginPath();
      ctx.arc(34, 11, 4, 0, Math.PI * 2);
      ctx.arc(23, 24, 3, 0, Math.PI * 2);
      ctx.fill();

      textures.addCanvas('res_tree', canvas);
      textures.addCanvas('obj_tree', canvas);
    }

    // Variant 2: Broad Spreading Dual-Crown Woodland Oak
    if (!textures.exists('obj_tree_oak_1')) {
      const canvas = document.createElement('canvas');
      canvas.width = 80;
      canvas.height = 94;
      const ctx = canvas.getContext('2d')!;

      drawSoftTreeShadow(ctx, 40, 83, 26, 10);

      // Sturdy forked trunk
      ctx.fillStyle = '#4e2a12';
      ctx.beginPath();
      ctx.moveTo(35, 44);
      ctx.lineTo(44, 44);
      ctx.lineTo(47, 80);
      ctx.lineTo(52, 84);
      ctx.lineTo(28, 84);
      ctx.lineTo(33, 80);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6f3e1c';
      ctx.fillRect(36, 48, 4, 34);

      // Moss & tiny mushroom at root base
      ctx.fillStyle = '#4d7c0f';
      ctx.fillRect(30, 81, 6, 3);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(48, 81, 2.5, 2);

      // Deep shaded lower lobes
      ctx.fillStyle = '#1b3811';
      ctx.beginPath();
      ctx.arc(24, 40, 15, 0, Math.PI * 2);
      ctx.arc(54, 42, 14, 0, Math.PI * 2);
      ctx.arc(40, 32, 20, 0, Math.PI * 2);
      ctx.fill();

      // Mid sage-olive canopy
      ctx.fillStyle = '#36691c';
      ctx.beginPath();
      ctx.arc(23, 37, 14, 0, Math.PI * 2);
      ctx.arc(53, 39, 13, 0, Math.PI * 2);
      ctx.arc(39, 27, 18, 0, Math.PI * 2);
      ctx.arc(36, 16, 13, 0, Math.PI * 2);
      ctx.fill();

      // Warm sunlit leaf domes
      ctx.fillStyle = '#589628';
      ctx.beginPath();
      ctx.arc(22, 33, 10, 0, Math.PI * 2);
      ctx.arc(51, 35, 9, 0, Math.PI * 2);
      ctx.arc(37, 21, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#84bf42';
      ctx.beginPath();
      ctx.arc(21, 29, 6, 0, Math.PI * 2);
      ctx.arc(35, 16, 8, 0, Math.PI * 2);
      ctx.fill();

      textures.addCanvas('obj_tree_oak_1', canvas);
      textures.addCanvas('res_tree_oak_1', canvas);
    }
  }

  // 7B. Tall Mountain Evergreen Pine & Alpine Spruce (2 Variants + Pine Litter Base)
  private static createPineTreeSprite(textures: Phaser.Textures.TextureManager) {
    if (!textures.exists('res_tree_pine')) {
      const canvas = document.createElement('canvas');
      canvas.width = 66;
      canvas.height = 98;
      const ctx = canvas.getContext('2d')!;

      const sh = ctx.createRadialGradient(36, 88, 3, 36, 88, 22);
      sh.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
      sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.ellipse(36, 88, 22, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bark trunk & needle litter base
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.moveTo(30, 54);
      ctx.lineTo(36, 54);
      ctx.lineTo(38, 86);
      ctx.lineTo(28, 86);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5c2406';
      ctx.fillRect(32, 55, 2, 31);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(25, 85, 5, 1.5);
      ctx.fillRect(37, 86, 4, 1.5);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(27, 83, 2, 3);

      // Multi-tiered conical evergreen needle boughs
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.moveTo(33, 40);
      ctx.lineTo(55, 69);
      ctx.lineTo(33, 64);
      ctx.lineTo(11, 69);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#166534';
      ctx.beginPath();
      ctx.moveTo(33, 40);
      ctx.lineTo(51, 66);
      ctx.lineTo(33, 61);
      ctx.lineTo(15, 66);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.moveTo(33, 24);
      ctx.lineTo(51, 49);
      ctx.lineTo(33, 45);
      ctx.lineTo(15, 49);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.moveTo(33, 24);
      ctx.lineTo(47, 46);
      ctx.lineTo(33, 42);
      ctx.lineTo(19, 46);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.moveTo(33, 8);
      ctx.lineTo(45, 33);
      ctx.lineTo(33, 29);
      ctx.lineTo(21, 33);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.moveTo(33, 8);
      ctx.lineTo(39, 23);
      ctx.lineTo(33, 21);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#78350f';
      ctx.fillRect(21, 51, 3, 5);
      ctx.fillRect(43, 52, 3, 5);

      textures.addCanvas('res_tree_pine', canvas);
      textures.addCanvas('obj_tree_pine', canvas);
    }

    // Variant 2: Slender Blue-Green Highland Spruce (4 bough layers)
    if (!textures.exists('obj_tree_pine_1')) {
      const canvas = document.createElement('canvas');
      canvas.width = 62;
      canvas.height = 104;
      const ctx = canvas.getContext('2d')!;

      const sh = ctx.createRadialGradient(34, 94, 3, 34, 94, 19);
      sh.addColorStop(0, 'rgba(15, 23, 42, 0.40)');
      sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.ellipse(34, 94, 19, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#451a03';
      ctx.fillRect(29, 58, 4, 34);
      ctx.fillStyle = '#4d7c0f';
      ctx.fillRect(26, 90, 4, 2.5);

      const tiers: Array<[number, number, number, string, string]> = [
        [52, 78, 22, '#0f3f2b', '#14533a'],
        [37, 62, 19, '#14533a', '#1b6e4e'],
        [22, 46, 15, '#176648', '#22875f'],
        [7, 30, 11, '#1d7d57', '#34a876'],
      ];
      for (const [topY, botY, halfW, darkCol, litCol] of tiers) {
        ctx.fillStyle = darkCol;
        ctx.beginPath();
        ctx.moveTo(31, topY);
        ctx.lineTo(31 + halfW, botY);
        ctx.lineTo(31, botY - 4);
        ctx.lineTo(31 - halfW, botY);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = litCol;
        ctx.beginPath();
        ctx.moveTo(31, topY);
        ctx.lineTo(31 - halfW * 0.85, botY - 1);
        ctx.lineTo(31, botY - 5);
        ctx.closePath();
        ctx.fill();
      }

      textures.addCanvas('obj_tree_pine_1', canvas);
      textures.addCanvas('res_tree_pine_1', canvas);
    }
  }

  // 7C. Golden Autumn & Silver Woodland Birch Trees (2 Variants)
  private static createBirchTreeSprite(textures: Phaser.Textures.TextureManager) {
    if (!textures.exists('res_tree_birch')) {
      const canvas = document.createElement('canvas');
      canvas.width = 70;
      canvas.height = 90;
      const ctx = canvas.getContext('2d')!;

      const sh = ctx.createRadialGradient(38, 80, 3, 38, 80, 22);
      sh.addColorStop(0, 'rgba(15, 23, 42, 0.40)');
      sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.ellipse(38, 80, 22, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Slender white birch trunk
      ctx.fillStyle = '#e7e5e4';
      ctx.beginPath();
      ctx.moveTo(32, 44);
      ctx.lineTo(38, 44);
      ctx.lineTo(40, 78);
      ctx.lineTo(30, 78);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#292524';
      ctx.fillRect(31, 73, 5, 1.5);
      ctx.fillRect(34, 66, 4, 1.5);
      ctx.fillRect(32, 59, 4.5, 1.5);
      ctx.fillRect(33, 51, 4, 1.5);

      // Golden fallen leaf litter & moss at root base
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(29, 77, 3, 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(26, 80, 2.5, 1.5);
      ctx.fillRect(42, 79, 2.5, 1.5);

      // Multi-tiered Golden Amber & Honey Orange Autumn Canopy
      ctx.fillStyle = '#9a3412';
      ctx.beginPath();
      ctx.arc(27, 39, 16, 0, Math.PI * 2);
      ctx.arc(43, 39, 16, 0, Math.PI * 2);
      ctx.arc(35, 25, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(25, 37, 15, 0, Math.PI * 2);
      ctx.arc(45, 37, 15, 0, Math.PI * 2);
      ctx.arc(35, 23, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(24, 31, 12, 0, Math.PI * 2);
      ctx.arc(44, 29, 12, 0, Math.PI * 2);
      ctx.arc(35, 17, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(23, 26, 7, 0, Math.PI * 2);
      ctx.arc(43, 24, 6, 0, Math.PI * 2);
      ctx.arc(35, 13, 8, 0, Math.PI * 2);
      ctx.fill();

      textures.addCanvas('res_tree_birch', canvas);
      textures.addCanvas('obj_tree_birch', canvas);
    }

    // Variant 2: Twin-Stemmed Silver Birch with Sunlit Chartreuse-Gold Crown
    if (!textures.exists('obj_tree_birch_1')) {
      const canvas = document.createElement('canvas');
      canvas.width = 72;
      canvas.height = 92;
      const ctx = canvas.getContext('2d')!;

      const sh = ctx.createRadialGradient(39, 82, 3, 39, 82, 22);
      sh.addColorStop(0, 'rgba(15, 23, 42, 0.38)');
      sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.ellipse(39, 82, 22, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Twin slender white trunks
      ctx.fillStyle = '#e7e5e4';
      ctx.fillRect(30, 46, 4.5, 34);
      ctx.fillRect(38, 48, 4, 32);
      ctx.fillStyle = '#292524';
      ctx.fillRect(30, 68, 3, 1.5);
      ctx.fillRect(31, 56, 3, 1.5);
      ctx.fillRect(39, 72, 3, 1.5);
      ctx.fillRect(38, 60, 3, 1.5);

      ctx.fillStyle = '#84cc16';
      ctx.fillRect(28, 79, 3, 2.5);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(43, 80, 2.5, 1.5);

      ctx.fillStyle = '#65a30d';
      ctx.beginPath();
      ctx.arc(27, 36, 15, 0, Math.PI * 2);
      ctx.arc(45, 38, 15, 0, Math.PI * 2);
      ctx.arc(36, 22, 17, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#a3e635';
      ctx.beginPath();
      ctx.arc(25, 32, 13, 0, Math.PI * 2);
      ctx.arc(44, 33, 12, 0, Math.PI * 2);
      ctx.arc(35, 18, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(24, 27, 7.5, 0, Math.PI * 2);
      ctx.arc(35, 14, 8, 0, Math.PI * 2);
      ctx.fill();

      textures.addCanvas('obj_tree_birch_1', canvas);
      textures.addCanvas('res_tree_birch_1', canvas);
    }
  }

  // 7D-Extra: Blossom Trees (2 Variants), Forest/Cliff Flora, Water Reflections & Swimming Fish
  private static createPhase2EnvironmentSprites(textures: Phaser.Textures.TextureManager) {
    // 1. Lush Blossom Woodland Tree (Pink & Peach Fruit Variants)
    if (!textures.exists('obj_tree_blossom')) {
      const canvas = document.createElement('canvas');
      canvas.width = 74;
      canvas.height = 90;
      const ctx = canvas.getContext('2d')!;

      const sh = ctx.createRadialGradient(40, 80, 3, 40, 80, 23);
      sh.addColorStop(0, 'rgba(15, 23, 42, 0.40)');
      sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.ellipse(40, 80, 23, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#5c3317';
      ctx.beginPath();
      ctx.moveTo(33, 46);
      ctx.lineTo(41, 46);
      ctx.lineTo(45, 80);
      ctx.lineTo(29, 80);
      ctx.closePath();
      ctx.fill();

      // Fallen cherry petals around roots
      ctx.fillStyle = '#f9a8d4';
      ctx.fillRect(25, 80, 2.5, 1.5);
      ctx.fillRect(46, 81, 2.5, 1.5);
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(30, 78, 3, 2.5);

      ctx.fillStyle = '#2d5a27';
      ctx.beginPath();
      ctx.arc(27, 38, 17, 0, Math.PI * 2);
      ctx.arc(47, 38, 17, 0, Math.PI * 2);
      ctx.arc(37, 24, 19, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#4f8f33';
      ctx.beginPath();
      ctx.arc(26, 35, 14, 0, Math.PI * 2);
      ctx.arc(47, 34, 14, 0, Math.PI * 2);
      ctx.arc(37, 20, 16, 0, Math.PI * 2);
      ctx.fill();

      const blossoms = [
        [25, 29, '#f9a8d4'], [45, 26, '#fbcfe8'], [36, 14, '#f472b6'],
        [30, 37, '#fbcfe8'], [48, 36, '#f9a8d4'], [39, 23, '#fdf2f8'],
      ] as const;
      for (const [bx, by, col] of blossoms) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      textures.addCanvas('obj_tree_blossom', canvas);
      textures.addCanvas('res_tree_blossom', canvas);
    }

    if (!textures.exists('obj_tree_blossom_1')) {
      const canvas = document.createElement('canvas');
      canvas.width = 74;
      canvas.height = 90;
      const ctx = canvas.getContext('2d')!;

      const sh = ctx.createRadialGradient(40, 80, 3, 40, 80, 22);
      sh.addColorStop(0, 'rgba(15, 23, 42, 0.38)');
      sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.ellipse(40, 80, 22, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#6d3b1a';
      ctx.fillRect(34, 46, 6, 34);
      ctx.fillStyle = '#fbcfe8';
      ctx.fillRect(28, 81, 2, 1.5);
      ctx.fillRect(44, 80, 2, 1.5);

      ctx.fillStyle = '#9d174d';
      ctx.beginPath();
      ctx.arc(28, 38, 16, 0, Math.PI * 2);
      ctx.arc(46, 38, 16, 0, Math.PI * 2);
      ctx.arc(37, 23, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.arc(27, 35, 14, 0, Math.PI * 2);
      ctx.arc(45, 34, 14, 0, Math.PI * 2);
      ctx.arc(37, 20, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fbcfe8';
      ctx.beginPath();
      ctx.arc(25, 29, 8, 0, Math.PI * 2);
      ctx.arc(36, 16, 10, 0, Math.PI * 2);
      ctx.arc(45, 29, 7, 0, Math.PI * 2);
      ctx.fill();

      textures.addCanvas('obj_tree_blossom_1', canvas);
      textures.addCanvas('res_tree_blossom_1', canvas);
    }

    // 2. Meadow Wildflower Clump (30x22)
    if (!textures.exists('obj_wildflower_clump')) {
      const canvas = document.createElement('canvas');
      canvas.width = 30;
      canvas.height = 22;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(16, 17, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f6212';
      ctx.beginPath();
      ctx.ellipse(15, 16, 9, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(10, 10, 2, 6);
      ctx.fillRect(15, 8, 2, 8);
      ctx.fillRect(20, 11, 2, 5);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(11, 9, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.arc(16, 7, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(21, 10, 2.3, 0, Math.PI * 2);
      ctx.fill();
      textures.addCanvas('obj_wildflower_clump', canvas);
    }

    // 2B. Chamomile & Bluebell Meadow Patch (28x20)
    if (!textures.exists('obj_flower_meadow')) {
      const canvas = document.createElement('canvas');
      canvas.width = 28;
      canvas.height = 20;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(15, 15, 9, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4d7c0f';
      ctx.fillRect(9, 10, 2, 5);
      ctx.fillRect(14, 8, 2, 7);
      ctx.fillRect(19, 11, 2, 4);
      ctx.fillStyle = '#93c5fd';
      ctx.beginPath();
      ctx.arc(10, 9, 2.2, 0, Math.PI * 2);
      ctx.arc(20, 10, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(15, 7, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(14.5, 6.5, 1.2, 1.2);
      textures.addCanvas('obj_flower_meadow', canvas);
    }

    // 3. Forest & Foothill Fern Tuft (32x24)
    if (!textures.exists('obj_fern_tuft')) {
      const canvas = document.createElement('canvas');
      canvas.width = 32;
      canvas.height = 24;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
      ctx.beginPath();
      ctx.ellipse(17, 19.5, 11, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 2.2;
      for (const [ex, ey] of [[5, 12], [10, 7], [16, 5], [22, 7], [27, 12]]) {
        ctx.beginPath();
        ctx.moveTo(16, 18);
        ctx.quadraticCurveTo((16 + ex) / 2, ey + 2, ex, ey);
        ctx.stroke();
      }
      ctx.fillStyle = '#4ade80';
      for (const [fx, fy] of [[9, 10], [15, 7], [22, 10]]) {
        ctx.beginPath();
        ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      textures.addCanvas('obj_fern_tuft', canvas);
    }

    // 3B. Woodland Red-Cap & Golden Chanterelle Mushroom Clusters (24x20)
    if (!textures.exists('obj_mushroom_red')) {
      const c = document.createElement('canvas');
      c.width = 24;
      c.height = 20;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.beginPath();
      ctx.ellipse(13, 16, 8, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(8, 10, 2.5, 5);
      ctx.fillRect(14, 11, 2, 4);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(9.2, 10, 4, Math.PI, 0);
      ctx.arc(15, 11.5, 3, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(8, 7.5, 1.3, 1.3);
      ctx.fillRect(10.5, 8.2, 1.1, 1.1);
      textures.addCanvas('obj_mushroom_red', c);
    }

    if (!textures.exists('obj_mushroom_amber')) {
      const c = document.createElement('canvas');
      c.width = 24;
      c.height = 20;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(13, 16, 7.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(9, 10, 2, 5);
      ctx.fillRect(14, 12, 2, 3.5);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.ellipse(10, 9.5, 3.8, 2.2, 0, 0, Math.PI * 2);
      ctx.ellipse(15, 11.5, 3, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      textures.addCanvas('obj_mushroom_amber', c);
    }

    // 3C. Fallen Autumn Leaves & Woodland Twig Patch (28x18)
    if (!textures.exists('obj_fallen_leaves')) {
      const c = document.createElement('canvas');
      c.width = 28;
      c.height = 18;
      const ctx = c.getContext('2d')!;
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(8, 12);
      ctx.lineTo(18, 9);
      ctx.stroke();
      const leaves: Array<[number, number, string]> = [
        [7, 9, '#d97706'],
        [13, 12, '#b45309'],
        [18, 8, '#f59e0b'],
        [21, 13, '#c2410c'],
        [11, 7, '#eab308'],
      ];
      for (const [lx, ly, col] of leaves) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 2.3, 1.3, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      textures.addCanvas('obj_fallen_leaves', c);
    }

    // 3D. Moss-Covered Fieldstone & Hardy Cliff Shrub (32x22 & 30x24)
    if (!textures.exists('obj_moss_stone')) {
      const c = document.createElement('canvas');
      c.width = 32;
      c.height = 22;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
      ctx.beginPath();
      ctx.ellipse(17.5, 16, 10, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#52525b';
      ctx.beginPath();
      ctx.ellipse(15, 13.5, 8.5, 4.8, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#71717a';
      ctx.beginPath();
      ctx.ellipse(14, 12.2, 6, 3.2, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#65a30d';
      ctx.beginPath();
      ctx.arc(12, 11, 3, 0, Math.PI * 2);
      ctx.arc(16, 12.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      textures.addCanvas('obj_moss_stone', c);
    }

    if (!textures.exists('obj_cliff_shrub')) {
      const c = document.createElement('canvas');
      c.width = 30;
      c.height = 24;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.ellipse(16.5, 18.5, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e3a1e';
      ctx.beginPath();
      ctx.arc(11, 14, 5.5, 0, Math.PI * 2);
      ctx.arc(19, 14.5, 5, 0, Math.PI * 2);
      ctx.arc(15, 10.5, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4d7c0f';
      ctx.beginPath();
      ctx.arc(11, 12.5, 4.2, 0, Math.PI * 2);
      ctx.arc(18, 13, 4, 0, Math.PI * 2);
      ctx.arc(15, 9.5, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(10, 10, 1.8, 1.8);
      ctx.fillRect(16, 8, 1.8, 1.8);
      textures.addCanvas('obj_cliff_shrub', c);
    }

    // 4. Foothill Pebble Cluster (28x18)
    if (!textures.exists('obj_pebble_cluster')) {
      const canvas = document.createElement('canvas');
      canvas.width = 28;
      canvas.height = 18;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(15.5, 12.5, 9, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#52525b';
      ctx.beginPath();
      ctx.ellipse(11, 11, 5, 3, -0.2, 0, Math.PI * 2);
      ctx.ellipse(18, 12, 4, 2.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a1a1aa';
      ctx.beginPath();
      ctx.ellipse(10.5, 10, 3, 1.5, -0.2, 0, Math.PI * 2);
      ctx.ellipse(17.5, 11, 2.5, 1.3, 0.2, 0, Math.PI * 2);
      ctx.fill();
      textures.addCanvas('obj_pebble_cluster', canvas);
    }

    // 5. Directional Carved Cedar Zone Entrance Signposts (38x54)
    for (const facing of ['right', 'left'] as const) {
      const key = `obj_signpost_zone_${facing}`;
      if (!textures.exists(key)) {
        const canvas = document.createElement('canvas');
        canvas.width = 38;
        canvas.height = 54;
        const ctx = canvas.getContext('2d')!;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.40)';
        ctx.beginPath();
        ctx.ellipse(20, 48, 13, 4.8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Mossy cobblestone footing with wildflower accent
        ctx.fillStyle = '#44403c';
        ctx.beginPath();
        ctx.roundRect(11, 40, 16, 8, 3);
        ctx.fill();
        ctx.fillStyle = '#78716c';
        ctx.fillRect(12, 41, 14, 3);
        ctx.fillStyle = '#65a30d';
        ctx.fillRect(12, 45, 5, 2.5);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(13, 44.5, 1.8, 1.8);

        // Sturdy chamfered cedar post with iron collar
        ctx.fillStyle = '#451a03';
        ctx.fillRect(15, 7, 8, 35);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(16, 8, 4, 33);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(14, 5, 10, 3.5);
        ctx.fillStyle = '#334155';
        ctx.fillRect(15, 36, 8, 2);

        // Directional Arrow Board with dark outline & warm wood bevel
        ctx.fillStyle = '#292524';
        ctx.beginPath();
        if (facing === 'right') {
          ctx.moveTo(5, 11);
          ctx.lineTo(30, 11);
          ctx.lineTo(37, 19);
          ctx.lineTo(30, 27);
          ctx.lineTo(5, 27);
        } else {
          ctx.moveTo(33, 11);
          ctx.lineTo(8, 11);
          ctx.lineTo(1, 19);
          ctx.lineTo(8, 27);
          ctx.lineTo(33, 27);
        }
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        if (facing === 'right') {
          ctx.moveTo(7, 13);
          ctx.lineTo(29, 13);
          ctx.lineTo(35, 19);
          ctx.lineTo(29, 25);
          ctx.lineTo(7, 25);
        } else {
          ctx.moveTo(31, 13);
          ctx.lineTo(9, 13);
          ctx.lineTo(3, 19);
          ctx.lineTo(9, 25);
          ctx.lineTo(31, 25);
        }
        ctx.closePath();
        ctx.fill();

        // Top bevel & carved inscription lines + brass nail studs
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(facing === 'right' ? 8 : 10, 13.5, 20, 1.5);
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(10, 17, 17, 1.5);
        ctx.fillRect(10, 20.5, 13, 1.5);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(18, 14, 2, 2);
        ctx.fillRect(18, 22, 2, 2);

        textures.addCanvas(key, canvas);
      }
    }

    // 5B. Wooden Farm Plot Ownership Signboard (36x48)
    if (!textures.exists('obj_farm_plot_sign')) {
      const canvas = document.createElement('canvas');
      canvas.width = 36;
      canvas.height = 48;
      const ctx = canvas.getContext('2d')!;

      // Soft ground contact shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
      ctx.beginPath();
      ctx.ellipse(18, 42.5, 11.5, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Earth & stone base footing
      ctx.fillStyle = '#57534e';
      ctx.beginPath();
      ctx.roundRect(12, 36.5, 12, 5.5, 2.5);
      ctx.fill();
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(12.5, 39, 4, 2);
      ctx.fillRect(20, 38.5, 3, 2);

      // Sturdy dark-oak timber post
      ctx.fillStyle = '#451a03';
      ctx.fillRect(15, 19, 6, 19);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(16, 20, 3, 17);
      ctx.fillStyle = '#334155';
      ctx.fillRect(15, 33, 6, 2);

      // Outer wooden frame of signboard
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.roundRect(3, 5, 30, 17, 2.5);
      ctx.fill();

      // Warm pine plank face
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.roundRect(4.5, 6.5, 27, 14, 2);
      ctx.fill();

      ctx.fillStyle = '#d97706';
      ctx.fillRect(5.5, 7.5, 25, 11.5);

      // Top highlight plank bevel
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(6, 7.5, 24, 2);

      // Plank seam + brass corner rivets
      ctx.fillStyle = '#92400e';
      ctx.fillRect(5.5, 13, 25, 1);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(6.5, 8.5, 1.5, 1.5);
      ctx.fillRect(28, 8.5, 1.5, 1.5);
      ctx.fillRect(6.5, 16.5, 1.5, 1.5);
      ctx.fillRect(28, 16.5, 1.5, 1.5);

      // Small emerald sprout badge & carved inscription lines
      ctx.fillStyle = '#15803d';
      ctx.fillRect(9, 11, 3.5, 4);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(8, 10, 2.5, 2);
      ctx.fillRect(11, 9.5, 2.5, 2);

      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(15, 10.5, 11, 1.6);
      ctx.fillRect(15, 15, 9, 1.6);

      textures.addCanvas('obj_farm_plot_sign', canvas);
    }

    // 6. Animated Water Surface Shimmer & Soft Sky-Light Reflection Streak
    if (!textures.exists('fx_water_shimmer')) {
      const canvas = document.createElement('canvas');
      canvas.width = 48;
      canvas.height = 24;
      const ctx = canvas.getContext('2d')!;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(8, 11);
      ctx.quadraticCurveTo(18, 8.5, 28, 11);
      ctx.moveTo(18, 16);
      ctx.quadraticCurveTo(29, 13.5, 40, 16);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(16, 9.5, 1.2, 0, Math.PI * 2);
      ctx.arc(32, 14.5, 1.1, 0, Math.PI * 2);
      ctx.fill();
      textures.addCanvas('fx_water_shimmer', canvas);
    }

    if (!textures.exists('fx_water_reflection')) {
      const canvas = document.createElement('canvas');
      canvas.width = 56;
      canvas.height = 24;
      const ctx = canvas.getContext('2d')!;
      const grad = ctx.createLinearGradient(8, 6, 48, 18);
      grad.addColorStop(0, 'rgba(224, 242, 254, 0)');
      grad.addColorStop(0.5, 'rgba(224, 242, 254, 0.36)');
      grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(28, 12, 22, 4.2, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(240, 249, 255, 0.52)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(14, 10);
      ctx.quadraticCurveTo(28, 8.2, 42, 12.5);
      ctx.stroke();
      textures.addCanvas('fx_water_reflection', canvas);
    }

    // 6B. Step 32 Flowing River Current Streaks, Bend Swirls, Rock Wake Foam & Sun/Moon Glints
    for (const idx of [0, 1] as const) {
      const key = `fx_river_flow_streak_${idx}`;
      if (!textures.exists(key)) {
        const canvas = document.createElement('canvas');
        canvas.width = 32;
        canvas.height = 12;
        const ctx = canvas.getContext('2d')!;
        const grad = ctx.createLinearGradient(2, 6, 30, 6);
        grad.addColorStop(0, 'rgba(186, 230, 253, 0)');
        grad.addColorStop(0.35, idx === 0 ? 'rgba(207, 245, 255, 0.56)' : 'rgba(165, 232, 252, 0.52)');
        grad.addColorStop(0.75, 'rgba(240, 249, 255, 0.68)');
        grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = idx === 0 ? 1.4 : 1.15;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (idx === 0) {
          ctx.moveTo(3, 6);
          ctx.quadraticCurveTo(16, 4.2, 29, 6);
        } else {
          ctx.moveTo(4, 4.5);
          ctx.quadraticCurveTo(15, 6.2, 27, 4.8);
          ctx.moveTo(9, 8.5);
          ctx.quadraticCurveTo(18, 7.2, 26, 8.5);
        }
        ctx.stroke();
        textures.addCanvas(key, canvas);
      }
    }

    if (!textures.exists('fx_river_swirl')) {
      const canvas = document.createElement('canvas');
      canvas.width = 32;
      canvas.height = 18;
      const ctx = canvas.getContext('2d')!;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.46)';
      ctx.lineWidth = 1.15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(16, 9, 11, 5.2, 0.12, 0.35, Math.PI * 1.65);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.52)';
      ctx.beginPath();
      ctx.ellipse(16, 9, 6.2, 2.9, -0.1, 1.1, Math.PI * 2.25);
      ctx.stroke();
      textures.addCanvas('fx_river_swirl', canvas);
    }

    if (!textures.exists('fx_river_rock_foam')) {
      const canvas = document.createElement('canvas');
      canvas.width = 44;
      canvas.height = 24;
      const ctx = canvas.getContext('2d')!;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.58)';
      ctx.lineWidth = 1.3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(22, 13, 17, 7.5, 0, 0.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.62)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.ellipse(22, 13, 12.5, 5.2, 0, Math.PI * 0.65, Math.PI * 1.55);
      ctx.stroke();
      textures.addCanvas('fx_river_rock_foam', canvas);
    }

    if (!textures.exists('fx_water_sun_glint')) {
      const canvas = document.createElement('canvas');
      canvas.width = 24;
      canvas.height = 14;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = 'rgba(254, 249, 195, 0.32)';
      ctx.beginPath();
      ctx.ellipse(12, 7, 8, 2.6, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.fillRect(10, 6.5, 4, 1);
      ctx.fillRect(11.5, 5, 1, 4);
      textures.addCanvas('fx_water_sun_glint', canvas);
    }

    if (!textures.exists('fx_water_moon_glint')) {
      const canvas = document.createElement('canvas');
      canvas.width = 28;
      canvas.height = 14;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
      ctx.beginPath();
      ctx.ellipse(14, 7, 10, 2.8, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(224, 242, 254, 0.82)';
      ctx.fillRect(10, 6.5, 8, 1);
      ctx.fillRect(13.5, 5.2, 1, 3.6);
      textures.addCanvas('fx_water_moon_glint', canvas);
    }

    // 7. Animated Swimming Fish Sprites (Left & Right) for Lakes & Rivers (28x16)
    for (const dir of ['r', 'l'] as const) {
      const key = `obj_swim_fish_${dir}`;
      if (!textures.exists(key)) {
        const canvas = document.createElement('canvas');
        canvas.width = 28;
        canvas.height = 16;
        const ctx = canvas.getContext('2d')!;
        if (dir === 'l') {
          ctx.translate(28, 0);
          ctx.scale(-1, 1);
        }

        ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(8, 8, 6, Math.PI * 0.65, Math.PI * 1.35);
        ctx.stroke();

        ctx.fillStyle = 'rgba(12, 74, 110, 0.45)';
        ctx.beginPath();
        ctx.ellipse(15, 9.5, 6.5, 3, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.ellipse(15, 8, 6, 2.7, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(9, 8);
        ctx.lineTo(5, 5);
        ctx.lineTo(5, 11);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(13, 6.8, 5, 1);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(19, 7.2, 1.2, 1.2);

        textures.addCanvas(key, canvas);
      }
    }

    // 7B. Vivid Tri-Color Garden Koi Carp Sprites (Left & Right) for South Nature Park Circular Pond (28x16)
    for (const dir of ['r', 'l'] as const) {
      const key = `obj_swim_koi_${dir}`;
      if (!textures.exists(key)) {
        const canvas = document.createElement('canvas');
        canvas.width = 28;
        canvas.height = 16;
        const ctx = canvas.getContext('2d')!;
        if (dir === 'l') {
          ctx.translate(28, 0);
          ctx.scale(-1, 1);
        }

        ctx.strokeStyle = 'rgba(186, 230, 253, 0.58)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(8, 8, 6.2, Math.PI * 0.65, Math.PI * 1.35);
        ctx.stroke();

        // Soft underwater shadow
        ctx.fillStyle = 'rgba(12, 74, 110, 0.42)';
        ctx.beginPath();
        ctx.ellipse(15, 9.8, 6.8, 3.1, 0, 0, Math.PI * 2);
        ctx.fill();

        // Flowing pearl-white & vermilion tail fin
        ctx.fillStyle = '#fef2f2';
        ctx.beginPath();
        ctx.moveTo(10, 8);
        ctx.lineTo(4.5, 4.4);
        ctx.lineTo(6.2, 8);
        ctx.lineTo(4.5, 11.6);
        ctx.closePath();
        ctx.fill();

        // Pearl-white koi body + bright scarlet-orange & charcoal-gold dorsal spots
        ctx.fillStyle = '#fff7ed';
        ctx.beginPath();
        ctx.ellipse(15.5, 8, 6.4, 2.9, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.ellipse(18.2, 7.6, 2.5, 1.8, 0.2, 0, Math.PI * 2);
        ctx.ellipse(13.2, 8.2, 2.0, 1.6, -0.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(15.2, 6.5, 2.2, 1.3);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(14.0, 7.2, 1.2, 1.2);
        ctx.fillRect(19.6, 7.1, 1.1, 1.1);

        textures.addCanvas(key, canvas);
      }
    }

    // 8. Step 35.5 Natural Creek Cascade Step, Riffle Froth & Phase 5 Jumping Fish / Splash Sprites
    if (!textures.exists('fx_river_cascade')) {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 36;
      const ctx = canvas.getContext('2d')!;
      // Low stepped creek rock shelf
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.ellipse(32, 22, 21, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [sx, sy, rx, ry, col] of [
        [20, 17, 7, 3.6, '#475569'],
        [33, 16, 8, 4.0, '#64748b'],
        [45, 18, 6.2, 3.2, '#475569'],
      ] as const) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(sx, sy, rx, ry, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.ellipse(sx - 1, sy - 1, rx * 0.55, ry * 0.45, -0.1, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle cascading whitewater ribbons over rock shelf
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (const [x0, y0, x1, y1] of [
        [21, 16, 25, 22],
        [31, 15, 36, 23],
        [41, 17, 45, 23],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo((x0 + x1) * 0.5 + 1.5, y0 + 3, x1, y1);
        ctx.stroke();
      }
      // Soft foam droplets at shelf base
      ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
      for (const [fx, fy] of [[24, 23], [35, 24], [38, 23], [44, 24], [28, 22]] as const) {
        ctx.fillRect(fx, fy, 2.2, 1.3);
      }
      textures.addCanvas('fx_river_cascade', canvas);
    }

    if (!textures.exists('fx_river_riffle')) {
      const canvas = document.createElement('canvas');
      canvas.width = 44;
      canvas.height = 22;
      const ctx = canvas.getContext('2d')!;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.64)';
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(8, 9);
      ctx.quadraticCurveTo(16, 6.8, 24, 9.2);
      ctx.moveTo(18, 13.5);
      ctx.quadraticCurveTo(27, 11.4, 36, 13.8);
      ctx.stroke();
      ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.fillRect(15, 8, 2, 1);
      ctx.fillRect(28, 12.5, 2.2, 1);
      textures.addCanvas('fx_river_riffle', canvas);
    }

    for (const idx of [0, 1] as const) {
      const key = `obj_jumping_fish_${idx}`;
      if (!textures.exists(key)) {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 18;
        const ctx = canvas.getContext('2d')!;
        ctx.save();
        ctx.translate(12, 9);
        ctx.rotate(idx === 0 ? -0.48 : 0.45);
        // Silver-amber leaping body
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.ellipse(0, 0, 6.8, 3.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.ellipse(0, -0.3, 6.0, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.ellipse(0.6, 0.6, 4.5, 1.4, 0, 0, Math.PI * 2);
        ctx.fill();
        // Tail fin
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.moveTo(-5.2, 0);
        ctx.lineTo(-9.5, -3.2);
        ctx.lineTo(-9.5, 3.2);
        ctx.closePath();
        ctx.fill();
        // Sunlit highlight & eye
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-1.5, -1.6, 4.5, 1);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(3.6, -0.8, 1.3, 1.3);
        ctx.restore();
        textures.addCanvas(key, canvas);
      }
    }

    if (!textures.exists('fx_fish_splash_ring')) {
      const canvas = document.createElement('canvas');
      canvas.width = 36;
      canvas.height = 22;
      const ctx = canvas.getContext('2d')!;
      ctx.strokeStyle = 'rgba(240, 249, 255, 0.88)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(18, 14, 13, 5.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(18, 14, 7.5, 3.0, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Tiny splash droplets
      ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
      ctx.fillRect(13, 7, 1.6, 2.2);
      ctx.fillRect(18, 4.5, 1.6, 2.6);
      ctx.fillRect(22.5, 7.5, 1.6, 2.2);
      textures.addCanvas('fx_fish_splash_ring', canvas);
    }
  }

  // 7D. Majestic Mountain Ridges and Cliff Rock Formations (Consistent SE Cast Shadows)
  private static createMountainSprites(textures: Phaser.Textures.TextureManager) {
    if (!textures.exists('res_mountain_ridge')) {
      const canvas = document.createElement('canvas');
      canvas.width = 84;
      canvas.height = 82;
      const ctx = canvas.getContext('2d')!;

      const sh = ctx.createRadialGradient(44, 71, 6, 44, 71, 38);
      sh.addColorStop(0, 'rgba(15, 23, 42, 0.44)');
      sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.ellipse(44, 71, 36, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#27272a';
      ctx.beginPath();
      ctx.moveTo(8, 70);
      ctx.lineTo(24, 40);
      ctx.lineTo(40, 10);
      ctx.lineTo(56, 35);
      ctx.lineTo(72, 70);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#3f3f46';
      ctx.beginPath();
      ctx.moveTo(8, 70);
      ctx.lineTo(24, 40);
      ctx.lineTo(40, 10);
      ctx.lineTo(36, 70);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#71717a';
      ctx.beginPath();
      ctx.moveTo(40, 10);
      ctx.lineTo(56, 35);
      ctx.lineTo(72, 70);
      ctx.lineTo(36, 70);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#a1a1aa';
      ctx.beginPath();
      ctx.moveTo(40, 10);
      ctx.lineTo(44, 12);
      ctx.lineTo(42, 50);
      ctx.lineTo(38, 50);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(40, 10);
      ctx.lineTo(46, 22);
      ctx.lineTo(41, 19);
      ctx.lineTo(36, 23);
      ctx.lineTo(34, 18);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#65a30d';
      ctx.fillRect(18, 58, 8, 3);
      ctx.fillRect(48, 54, 10, 3);

      textures.addCanvas('res_mountain_ridge', canvas);
      textures.addCanvas('obj_mountain_ridge', canvas);
    }

    if (!textures.exists('res_cliff_rock')) {
      const canvas = document.createElement('canvas');
      canvas.width = 66;
      canvas.height = 54;
      const ctx = canvas.getContext('2d')!;

      const sh = ctx.createRadialGradient(36, 45, 4, 36, 45, 26);
      sh.addColorStop(0, 'rgba(15, 23, 42, 0.40)');
      sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.ellipse(36, 45, 26, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#3f3f46';
      ctx.beginPath();
      ctx.moveTo(10, 42);
      ctx.lineTo(16, 18);
      ctx.lineTo(34, 10);
      ctx.lineTo(54, 16);
      ctx.lineTo(56, 42);
      ctx.lineTo(44, 46);
      ctx.lineTo(20, 46);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#71717a';
      ctx.beginPath();
      ctx.moveTo(14, 40);
      ctx.lineTo(20, 20);
      ctx.lineTo(36, 14);
      ctx.lineTo(50, 20);
      ctx.lineTo(52, 40);
      ctx.lineTo(42, 44);
      ctx.lineTo(22, 44);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#a1a1aa';
      ctx.beginPath();
      ctx.moveTo(20, 20);
      ctx.lineTo(36, 14);
      ctx.lineTo(48, 18);
      ctx.lineTo(34, 26);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#65a30d';
      ctx.fillRect(15, 41, 6, 2.5);

      textures.addCanvas('res_cliff_rock', canvas);
      textures.addCanvas('obj_cliff_rock', canvas);
    }
  }

  // 8. Chiseled Mossy Granite Rock (SE Cast Shadow)
  private static createRockSprite(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('res_rock')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 50;
    canvas.height = 42;
    const ctx = canvas.getContext('2d')!;

    const sh = ctx.createRadialGradient(27, 34, 3, 27, 34, 19);
    sh.addColorStop(0, 'rgba(15, 23, 42, 0.38)');
    sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(27, 34, 19, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3f3f46';
    ctx.beginPath();
    ctx.moveTo(8, 28);
    ctx.lineTo(14, 14);
    ctx.lineTo(26, 8);
    ctx.lineTo(40, 12);
    ctx.lineTo(42, 28);
    ctx.lineTo(34, 34);
    ctx.lineTo(14, 34);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#71717a';
    ctx.beginPath();
    ctx.moveTo(11, 27);
    ctx.lineTo(16, 15);
    ctx.lineTo(27, 10);
    ctx.lineTo(39, 14);
    ctx.lineTo(40, 27);
    ctx.lineTo(32, 32);
    ctx.lineTo(16, 32);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#a1a1aa';
    ctx.beginPath();
    ctx.moveTo(16, 15);
    ctx.lineTo(27, 10);
    ctx.lineTo(38, 14);
    ctx.lineTo(26, 20);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#e4e4e7';
    ctx.beginPath();
    ctx.moveTo(27, 10);
    ctx.lineTo(34, 12);
    ctx.lineTo(28, 14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#65a30d';
    ctx.beginPath();
    ctx.arc(16, 28, 4, 0, Math.PI * 2);
    ctx.arc(22, 30, 3, 0, Math.PI * 2);
    ctx.fill();

    textures.addCanvas('res_rock', canvas);
    textures.addCanvas('obj_rock', canvas);

    // Additional Whispering Forest Rock Variants (obj_rock_1 faceted slate, obj_rock_2 moss-flecked twin boulder)
    if (!textures.exists('obj_rock_1')) {
      const c1 = document.createElement('canvas');
      c1.width = 50;
      c1.height = 42;
      const g1 = c1.getContext('2d')!;
      const sh1 = g1.createRadialGradient(26, 34, 3, 26, 34, 18);
      sh1.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
      sh1.addColorStop(1, 'rgba(15, 23, 42, 0)');
      g1.fillStyle = sh1;
      g1.beginPath();
      g1.ellipse(26, 34, 18, 6.5, 0, 0, Math.PI * 2);
      g1.fill();

      g1.fillStyle = '#334155';
      g1.beginPath();
      g1.moveTo(9, 29);
      g1.lineTo(13, 17);
      g1.lineTo(24, 9);
      g1.lineTo(36, 13);
      g1.lineTo(41, 26);
      g1.lineTo(31, 34);
      g1.lineTo(14, 34);
      g1.closePath();
      g1.fill();

      g1.fillStyle = '#64748b';
      g1.beginPath();
      g1.moveTo(12, 27);
      g1.lineTo(15, 17);
      g1.lineTo(24, 11);
      g1.lineTo(35, 15);
      g1.lineTo(38, 25);
      g1.lineTo(28, 31);
      g1.closePath();
      g1.fill();

      g1.fillStyle = '#94a3b8';
      g1.beginPath();
      g1.moveTo(15, 17);
      g1.lineTo(24, 11);
      g1.lineTo(34, 14);
      g1.lineTo(24, 21);
      g1.closePath();
      g1.fill();

      g1.fillStyle = '#cbd5e1';
      g1.beginPath();
      g1.moveTo(22, 12);
      g1.lineTo(30, 14);
      g1.lineTo(25, 16);
      g1.closePath();
      g1.fill();

      textures.addCanvas('obj_rock_1', c1);
    }

    if (!textures.exists('obj_rock_2')) {
      const c2 = document.createElement('canvas');
      c2.width = 50;
      c2.height = 42;
      const g2 = c2.getContext('2d')!;
      const sh2 = g2.createRadialGradient(26, 34, 3, 26, 34, 19);
      sh2.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
      sh2.addColorStop(1, 'rgba(15, 23, 42, 0)');
      g2.fillStyle = sh2;
      g2.beginPath();
      g2.ellipse(26, 34, 19, 7, 0, 0, Math.PI * 2);
      g2.fill();

      // Secondary lower boulder
      g2.fillStyle = '#44403c';
      g2.beginPath();
      g2.moveTo(26, 32);
      g2.lineTo(30, 21);
      g2.lineTo(40, 20);
      g2.lineTo(44, 29);
      g2.lineTo(37, 34);
      g2.closePath();
      g2.fill();
      g2.fillStyle = '#78716c';
      g2.beginPath();
      g2.moveTo(29, 29);
      g2.lineTo(31, 22);
      g2.lineTo(39, 21);
      g2.lineTo(41, 28);
      g2.closePath();
      g2.fill();

      // Main moss-topped rock
      g2.fillStyle = '#3f3f46';
      g2.beginPath();
      g2.moveTo(8, 30);
      g2.lineTo(12, 16);
      g2.lineTo(22, 11);
      g2.lineTo(32, 16);
      g2.lineTo(33, 30);
      g2.lineTo(19, 34);
      g2.closePath();
      g2.fill();
      g2.fillStyle = '#71717a';
      g2.beginPath();
      g2.moveTo(11, 28);
      g2.lineTo(14, 17);
      g2.lineTo(22, 13);
      g2.lineTo(30, 17);
      g2.lineTo(29, 28);
      g2.closePath();
      g2.fill();
      g2.fillStyle = '#a1a1aa';
      g2.beginPath();
      g2.moveTo(14, 17);
      g2.lineTo(22, 13);
      g2.lineTo(28, 17);
      g2.lineTo(21, 20);
      g2.closePath();
      g2.fill();

      g2.fillStyle = '#4d7c0f';
      g2.beginPath();
      g2.arc(17, 15, 3.5, 0, Math.PI * 2);
      g2.arc(21, 14, 2.8, 0, Math.PI * 2);
      g2.arc(33, 27, 2.6, 0, Math.PI * 2);
      g2.fill();

      textures.addCanvas('obj_rock_2', c2);
    }
  }

  // 9. Lush Wild Flowering Berry Bush (SE Cast Shadow)
  private static createBushSprite(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('res_bush')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 42;
    canvas.height = 38;
    const ctx = canvas.getContext('2d')!;

    const sh = ctx.createRadialGradient(23, 31, 2, 23, 31, 15);
    sh.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
    sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(23, 31, 15, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1e3a12';
    ctx.beginPath();
    ctx.arc(14, 20, 10, 0, Math.PI * 2);
    ctx.arc(26, 20, 10, 0, Math.PI * 2);
    ctx.arc(20, 14, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4d7c0f';
    ctx.beginPath();
    ctx.arc(14, 18, 9, 0, Math.PI * 2);
    ctx.arc(26, 18, 9, 0, Math.PI * 2);
    ctx.arc(20, 12, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#84cc16';
    ctx.beginPath();
    ctx.arc(18, 10, 5, 0, Math.PI * 2);
    ctx.arc(24, 14, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#dc2626';
    const berries = [[14, 14], [22, 12], [28, 16], [16, 22], [24, 20]];
    for (const [bx, by] of berries) {
      ctx.beginPath();
      ctx.arc(bx, by, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(bx - 0.5, by - 0.5, 1, 1);
      ctx.fillStyle = '#dc2626';
    }

    textures.addCanvas('res_bush', canvas);
    textures.addCanvas('obj_bush', canvas);
  }

  // 9B. Harvestable Lakeside Tall Grass Clump (Lush emerald blades + golden wheat plumes, distinct from decorative ground ferns)
  private static createHarvestGrassSprite(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('res_harvest_grass')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 42;
    canvas.height = 38;
    const ctx = canvas.getContext('2d')!;

    // Soft SE contact shadow matching bush/tree ground grounding
    const sh = ctx.createRadialGradient(22, 32, 2, 22, 32, 14);
    sh.addColorStop(0, 'rgba(15, 23, 42, 0.30)');
    sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(22, 32, 13, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base soil/mossy root mound
    ctx.fillStyle = '#1e3a12';
    ctx.beginPath();
    ctx.ellipse(21, 30, 10, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const drawBlade = (
      x0: number,
      y0: number,
      cx: number,
      cy: number,
      x1: number,
      y1: number,
      width: number,
      fill: string,
      plumeColor?: string
    ) => {
      // Crisp dark-olive outline for immediate harvestable readability
      ctx.strokeStyle = '#1a2e05';
      ctx.lineWidth = width + 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();

      ctx.strokeStyle = fill;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();

      if (plumeColor) {
        ctx.fillStyle = plumeColor;
        ctx.beginPath();
        ctx.ellipse(x1, y1, 2.3, 1.4, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(x1 - 0.6, y1 - 0.6, 1.2, 1.2);
      }
    };

    // Back-layer deep-green reeds/blades
    drawBlade(15, 30, 11, 20, 8, 12, 2.2, '#3f6212');
    drawBlade(20, 30, 18, 18, 17, 7, 2.4, '#3f6212', '#eab308');
    drawBlade(25, 30, 27, 19, 30, 10, 2.2, '#365314', '#eab308');
    drawBlade(28, 30, 32, 21, 35, 14, 2.0, '#3f6212');

    // Mid-layer bright sunlit blades
    drawBlade(13, 30, 10, 23, 7, 17, 2.2, '#65a30d');
    drawBlade(18, 31, 15, 21, 13, 11, 2.4, '#65a30d', '#facc15');
    drawBlade(22, 31, 22, 20, 23, 8, 2.5, '#84cc16', '#fde047');
    drawBlade(26, 31, 29, 22, 32, 13, 2.2, '#65a30d');

    // Front highlight wisps
    drawBlade(19, 31, 17, 25, 15, 19, 1.8, '#a3e635');
    drawBlade(24, 31, 26, 25, 28, 18, 1.8, '#84cc16');

    textures.addCanvas('res_harvest_grass', canvas);
    textures.addCanvas('obj_harvest_grass', canvas);
  }

  // 10. Stylized Wild Animals (Rabbit & Deer)
  private static createAnimalSprites(textures: Phaser.Textures.TextureManager) {
    // 1. Cute Stylized Rabbit (with crisp warm taupe outline & SE cast shadow)
    if (!textures.exists('res_animal_rabbit')) {
      const canvas = document.createElement('canvas');
      canvas.width = 36;
      canvas.height = 36;
      const ctx = canvas.getContext('2d')!;

      // SE Cast Shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
      ctx.beginPath();
      ctx.ellipse(19.5, 30.5, 9.5, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle warm dark outline behind ears, head & body
      ctx.fillStyle = '#57534e';
      ctx.beginPath();
      ctx.ellipse(18, 22, 9.8, 7.6, -0.1, 0, Math.PI * 2);
      ctx.ellipse(24, 16, 6.8, 5.8, 0, 0, Math.PI * 2);
      ctx.ellipse(22, 9, 3.2, 6.6, -0.2, 0, Math.PI * 2);
      ctx.ellipse(26, 8, 3.2, 6.6, 0.15, 0, Math.PI * 2);
      ctx.arc(9, 21, 3.6, 0, Math.PI * 2);
      ctx.fill();

      // Fluffy body (shaded underside + top-left fur highlight)
      ctx.fillStyle = '#e7e5e4';
      ctx.beginPath();
      ctx.ellipse(18, 22, 8.8, 6.6, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fafaf9';
      ctx.beginPath();
      ctx.ellipse(17.5, 20.8, 7.6, 5.0, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Cute head
      ctx.fillStyle = '#f5f5f4';
      ctx.beginPath();
      ctx.ellipse(24, 16, 5.9, 4.9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ears with pink interior
      ctx.fillStyle = '#f5f5f4';
      ctx.beginPath();
      ctx.ellipse(22, 9, 2.4, 5.8, -0.2, 0, Math.PI * 2);
      ctx.ellipse(26, 8, 2.4, 5.8, 0.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.ellipse(22, 9.2, 1.15, 4.2, -0.2, 0, Math.PI * 2);
      ctx.ellipse(26, 8.2, 1.15, 4.2, 0.15, 0, Math.PI * 2);
      ctx.fill();

      // Eye with catchlight & nose
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(26, 15, 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(25.5, 14.2, 0.7, 0.7);
      ctx.fillStyle = '#fda4af';
      ctx.fillRect(28, 17, 1.5, 1.4);

      // Tail
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(9, 21, 2.8, 0, Math.PI * 2);
      ctx.fill();

      textures.addCanvas('res_animal_rabbit', canvas);
      textures.addCanvas('res_animal', canvas); // fallback alias
      textures.addCanvas('obj_animal', canvas);
    }

    // 2. Graceful Forest Deer (with SE shadow, dark hooves & warm sunlit ridge)
    if (!textures.exists('res_animal_deer')) {
      const canvas = document.createElement('canvas');
      canvas.width = 48;
      canvas.height = 54;
      const ctx = canvas.getContext('2d')!;

      // SE Cast Shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(25.5, 48.5, 15.5, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Legs + crisp dark hooves
      ctx.fillStyle = '#78350f';
      ctx.fillRect(16, 32, 2.5, 16);
      ctx.fillRect(21, 32, 2.5, 15);
      ctx.fillRect(29, 32, 2.5, 16);
      ctx.fillRect(34, 32, 2.5, 15);
      ctx.fillStyle = '#292524';
      ctx.fillRect(16, 46.5, 2.5, 1.8);
      ctx.fillRect(21, 45.5, 2.5, 1.8);
      ctx.fillRect(29, 46.5, 2.5, 1.8);
      ctx.fillRect(34, 45.5, 2.5, 1.8);

      // Chestnut body outline & shaded torso
      ctx.fillStyle = '#5c280b';
      ctx.beginPath();
      ctx.ellipse(25, 30, 13.8, 8.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.ellipse(25, 29.6, 12.8, 7.8, 0, 0, Math.PI * 2);
      ctx.fill();
      // Top-left sunlit back ridge
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.ellipse(23.5, 26.2, 8.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // White dappled spots
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(22, 27, 2, 2);
      ctx.fillRect(26, 29, 2, 2);
      ctx.fillRect(30, 27, 2, 2);

      // Slender neck & head
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.moveTo(31, 26);
      ctx.lineTo(37, 14);
      ctx.lineTo(41, 14);
      ctx.lineTo(36, 28);
      ctx.closePath();
      ctx.fill();

      // Head
      ctx.beginPath();
      ctx.ellipse(40, 13, 5, 4, 0.3, 0, Math.PI * 2);
      ctx.fill();

      // Antlers
      ctx.strokeStyle = '#573315';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(38, 10);
      ctx.lineTo(36, 2);
      ctx.moveTo(37, 5);
      ctx.lineTo(40, 4);
      ctx.stroke();

      // Eye + catchlight
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(42, 12, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(41.5, 11.3, 0.6, 0.6);

      textures.addCanvas('res_animal_deer', canvas);
      textures.addCanvas('obj_animal_deer', canvas);
    }
  }

  // 10B. Step 60 Wildlife (Crocodile Swim/Land, Wild Boar, Woodland Leopard) & Bioluminescent Night Mushroom
  private static createStep60WildlifeAndMushroomSprites(textures: Phaser.Textures.TextureManager) {
    const drawWithMirror = (keyBase: string, width: number, height: number, drawRight: (ctx: CanvasRenderingContext2D) => void) => {
      const rightKey = `${keyBase}_r`;
      const leftKey = `${keyBase}_l`;
      if (!textures.exists(rightKey)) {
        const cR = document.createElement('canvas');
        cR.width = width;
        cR.height = height;
        const ctxR = cR.getContext('2d')!;
        drawRight(ctxR);
        textures.addCanvas(rightKey, cR);
      }
      if (!textures.exists(leftKey)) {
        const cL = document.createElement('canvas');
        cL.width = width;
        cL.height = height;
        const ctxL = cL.getContext('2d')!;
        const src = textures.get(rightKey).getSourceImage() as HTMLCanvasElement;
        ctxL.translate(width, 0);
        ctxL.scale(-1, 1);
        ctxL.drawImage(src, 0, 0);
        textures.addCanvas(leftKey, cL);
      }
    };

    // 1. Crocodile Swimming (56x32, facing right; mirrored for left)
    drawWithMirror('wildlife_croc_swim', 56, 32, (ctx) => {
      // Soft water ripple rings
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(27, 20, 23, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.40)';
      ctx.beginPath();
      ctx.ellipse(18, 20, 15, 5, 0, 0.3, Math.PI - 0.3);
      ctx.stroke();

      // Submerged dark shadow beneath body
      ctx.fillStyle = 'rgba(6, 78, 59, 0.45)';
      ctx.beginPath();
      ctx.ellipse(27, 20.5, 19, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Emergent armored back & tail scutes
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.ellipse(24, 18, 13.5, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f6212';
      ctx.beginPath();
      ctx.ellipse(24, 17, 11.5, 3.0, 0, 0, Math.PI * 2);
      ctx.fill();

      // Raised dorsal osteoderm ridges along back & tail
      ctx.fillStyle = '#1a2e05';
      for (let i = 0; i < 6; i++) {
        const sx = 9 + i * 4.4;
        ctx.beginPath();
        ctx.moveTo(sx - 1.5, 16);
        ctx.lineTo(sx, 12.6 + (i % 2) * 0.7);
        ctx.lineTo(sx + 1.8, 16);
        ctx.closePath();
        ctx.fill();
      }

      // Snout & brow ridge breaking water
      ctx.fillStyle = '#365314';
      ctx.beginPath();
      ctx.ellipse(41, 16.5, 9.2, 3.8, -0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4d7c0f';
      ctx.beginPath();
      ctx.ellipse(43, 16, 6.2, 2.4, -0.04, 0, Math.PI * 2);
      ctx.fill();

      // Raised brow + fierce amber slit eye + nostril tip
      ctx.fillStyle = '#365314';
      ctx.beginPath();
      ctx.arc(37.5, 13.5, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(37.7, 13.5, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.fillRect(37.5, 12.4, 0.7, 2.1);
      ctx.fillStyle = '#1a2e05';
      ctx.fillRect(48.5, 14.8, 1.6, 1.2);
    });

    // 2. Crocodile Land / Basking (64x36, facing right; mirrored for left)
    drawWithMirror('wildlife_croc_land', 64, 36, (ctx) => {
      // SE cast shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(32, 29, 25, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tail curving smoothly to left
      ctx.fillStyle = '#1a2e05';
      ctx.beginPath();
      ctx.moveTo(22, 20);
      ctx.quadraticCurveTo(10, 20, 4, 24.5);
      ctx.quadraticCurveTo(12, 26.5, 22, 25.5);
      ctx.closePath();
      ctx.fill();

      // Muscular splayed legs + claws
      ctx.fillStyle = '#365314';
      ctx.fillRect(22, 23, 4.5, 6);
      ctx.fillRect(39, 23, 4.5, 6);
      ctx.fillStyle = '#d6d3d1';
      ctx.fillRect(22, 28.5, 5.5, 1.4);
      ctx.fillRect(39, 28.5, 5.5, 1.4);

      // Armored olive-moss torso + cream belly edge
      ctx.fillStyle = '#1a2e05';
      ctx.beginPath();
      ctx.ellipse(32, 22, 16, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4d7c0f';
      ctx.beginPath();
      ctx.ellipse(32, 21, 14.5, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(32, 24.5, 11, 1.8, 0, 0, Math.PI);
      ctx.fill();

      // Armored dorsal scutes
      ctx.fillStyle = '#14532d';
      for (let i = 0; i < 7; i++) {
        const sx = 12 + i * 4.6;
        ctx.beginPath();
        ctx.moveTo(sx - 1.5, 18.2);
        ctx.lineTo(sx, 14.5);
        ctx.lineTo(sx + 1.8, 18.2);
        ctx.closePath();
        ctx.fill();
      }

      // Snout + teeth + fierce amber eye
      ctx.fillStyle = '#365314';
      ctx.beginPath();
      ctx.ellipse(50, 20.5, 9.6, 4.4, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#65a30d';
      ctx.beginPath();
      ctx.ellipse(50.5, 19.3, 8.0, 2.5, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fafaf9';
      for (const tx of [48, 52, 55.5]) {
        ctx.fillRect(tx, 22.3, 1.1, 1.8);
      }
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(45.5, 17.6, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.fillRect(45.2, 16.5, 0.7, 2.1);
    });

    // 3. Woodland Wild Boar (46x40, facing right)
    drawWithMirror('wildlife_boar', 46, 40, (ctx) => {
      // SE cast shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.beginPath();
      ctx.ellipse(23, 34, 14.5, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Curled little tail
      ctx.strokeStyle = '#3b1d0c';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(9, 21);
      ctx.quadraticCurveTo(5, 18, 7.5, 15.5);
      ctx.stroke();

      // Stout legs + dark cloven hooves
      ctx.fillStyle = '#451a03';
      ctx.fillRect(13, 25, 3, 8.5);
      ctx.fillRect(18, 25, 2.8, 8);
      ctx.fillRect(27, 25, 3, 8.5);
      ctx.fillRect(32, 25, 2.8, 8);
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(13, 32, 3, 2);
      ctx.fillRect(18, 31.5, 2.8, 2);
      ctx.fillRect(27, 32, 3, 2);
      ctx.fillRect(32, 31.5, 2.8, 2);

      // Barrel body (dark outline + warm mahogany-russet coat)
      ctx.fillStyle = '#29150a';
      ctx.beginPath();
      ctx.ellipse(23, 21.5, 13.5, 9.2, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6b3416';
      ctx.beginPath();
      ctx.ellipse(23, 21.5, 12.2, 8.0, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#854d27';
      ctx.beginPath();
      ctx.ellipse(22, 19.5, 9.5, 4.5, -0.05, 0, Math.PI * 2);
      ctx.fill();

      // Bristly dorsal mane crest
      ctx.fillStyle = '#1c1917';
      for (let i = 0; i < 6; i++) {
        const bx = 14 + i * 3.4;
        ctx.beginPath();
        ctx.moveTo(bx - 1.5, 14.5);
        ctx.lineTo(bx + 0.5, 10.8);
        ctx.lineTo(bx + 2.2, 14.5);
        ctx.closePath();
        ctx.fill();
      }

      // Snout, ear, eye & gleaming ivory tusk
      ctx.fillStyle = '#5c280b';
      ctx.beginPath();
      ctx.ellipse(35.5, 21.5, 5.5, 4.6, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.ellipse(40.2, 22.8, 2.1, 2.7, 0, 0, Math.PI * 2);
      ctx.fill();
      // Ear
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.ellipse(31.5, 15.5, 2.2, 3.6, -0.25, 0, Math.PI * 2);
      ctx.fill();
      // Ivory tusk
      ctx.fillStyle = '#fefce8';
      ctx.beginPath();
      ctx.moveTo(37.5, 24.5);
      ctx.quadraticCurveTo(42, 25, 41.5, 20.5);
      ctx.quadraticCurveTo(39.8, 23, 37.5, 23.2);
      ctx.closePath();
      ctx.fill();
      // Eye
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(35.2, 19.2, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(34.8, 18.5, 0.6, 0.6);
    });

    // 4. Woodland Spotted Leopard (54x42, facing right)
    drawWithMirror('wildlife_leopard', 54, 42, (ctx) => {
      // SE cast shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.beginPath();
      ctx.ellipse(27, 36, 17, 4.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Agile curved feline tail with dark tip
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(14, 21);
      ctx.bezierCurveTo(6, 20, 4, 13, 9, 10.5);
      ctx.stroke();
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(9, 10.5, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Muscular legs + paws
      ctx.fillStyle = '#b45309';
      ctx.fillRect(15, 24, 3.2, 11);
      ctx.fillRect(20, 24, 3, 10.5);
      ctx.fillRect(31, 24, 3.2, 11);
      ctx.fillRect(36, 24, 3, 10.5);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(15, 34, 3.6, 1.8);
      ctx.fillRect(20, 33.5, 3.4, 1.8);
      ctx.fillRect(31, 34, 3.6, 1.8);
      ctx.fillRect(36, 33.5, 3.4, 1.8);

      // Sleek tawny-gold body + cream underbelly
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.ellipse(26, 22, 13.8, 7.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.ellipse(26, 21.5, 12.8, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(26, 25.6, 9, 2.2, 0, 0, Math.PI);
      ctx.fill();

      // Rosette leopard spots
      ctx.fillStyle = '#292524';
      for (const [sx, sy] of [
        [18, 20], [22, 18.5], [24, 22.5], [28, 19], [31, 22], [34, 19.5], [20, 23],
      ] as const) {
        ctx.beginPath();
        ctx.arc(sx, sy, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Feline head, rounded ears & piercing green-gold eye
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.ellipse(41.5, 17, 6.2, 5.2, 0.1, 0, Math.PI * 2);
      ctx.fill();
      // Rounded ears
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(38, 12.2, 2.0, 0, Math.PI * 2);
      ctx.arc(43, 12.0, 2.0, 0, Math.PI * 2);
      ctx.fill();
      // Pale muzzle
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(45.5, 18.5, 2.8, 2.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(46.8, 17.4, 1.5, 1.2);
      // Piercing emerald-amber eye
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(43.2, 15.8, 1.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.fillRect(43.0, 14.8, 0.6, 2.0);
    });

    // 5. Bioluminescent Night Mushroom Cluster (36x36)
    if (!textures.exists('obj_night_mushroom')) {
      const c = document.createElement('canvas');
      c.width = 36;
      c.height = 36;
      const ctx = c.getContext('2d')!;

      // Soft cyan-violet ground glow
      const glow = ctx.createRadialGradient(18, 22, 2, 18, 22, 16);
      glow.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
      glow.addColorStop(0.6, 'rgba(167, 139, 250, 0.18)');
      glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(18, 22, 16, 0, Math.PI * 2);
      ctx.fill();

      // Moss base patch
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.ellipse(18, 29, 10.5, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      const drawCap = (cx: number, cy: number, rx: number, ry: number, stemH: number) => {
        // Luminous pale stem
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(cx - rx * 0.24, cy, rx * 0.48, stemH);
        // Dark crisp cap rim + glowing teal-lavender dome
        ctx.fillStyle = '#1e1b4b';
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx + 1.1, ry + 1.0, 0, Math.PI, Math.PI * 2);
        ctx.fill();

        const capGrad = ctx.createLinearGradient(cx, cy - ry, cx, cy);
        capGrad.addColorStop(0, '#a78bfa');
        capGrad.addColorStop(0.6, '#38bdf8');
        capGrad.addColorStop(1, '#0284c7');
        ctx.fillStyle = capGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, Math.PI * 2);
        ctx.fill();

        // Bioluminescent cap speckles
        ctx.fillStyle = '#ecfeff';
        ctx.beginPath();
        ctx.arc(cx - rx * 0.35, cy - ry * 0.48, 1.2, 0, Math.PI * 2);
        ctx.arc(cx + rx * 0.28, cy - ry * 0.56, 1.0, 0, Math.PI * 2);
        ctx.arc(cx + rx * 0.05, cy - ry * 0.24, 0.9, 0, Math.PI * 2);
        ctx.fill();
      };

      drawCap(11, 23, 5.2, 4.4, 5.5);
      drawCap(25, 24.5, 4.6, 3.8, 4.8);
      drawCap(18, 18.5, 8.2, 7.2, 9.5);

      // Tiny floating night spores
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(9, 11, 1.5, 1.5);
      ctx.fillRect(27, 13, 1.5, 1.5);
      ctx.fillRect(19, 7, 1.4, 1.4);

      textures.addCanvas('obj_night_mushroom', c);
    }
  }

  // 11. Crystal Lake Fishing Spot
  private static createFishNodeSprite(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('res_fish_node')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 44;
    canvas.height = 32;
    const ctx = canvas.getContext('2d')!;

    // Water ripple ring
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(22, 18, 16, 8, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.6)';
    ctx.beginPath();
    ctx.ellipse(22, 18, 10, 5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Jumping silver-blue fish
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(22, 12, 7, 3.5, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Tail fin
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(15, 14);
    ctx.lineTo(11, 11);
    ctx.lineTo(12, 17);
    ctx.closePath();
    ctx.fill();

    // Sparkle water droplet
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(25, 7, 1.2, 0, Math.PI * 2);
    ctx.arc(18, 9, 1, 0, Math.PI * 2);
    ctx.fill();

    textures.addCanvas('res_fish_node', canvas);
    textures.addCanvas('res_lake_fish', canvas);
    textures.addCanvas('obj_lake_fish', canvas);
  }

  // 12. High-Detail True Isometric Houses & Shop Buildings Helper
  private static drawIsoBuildingCanvas(opts: {
    canvasW: number;
    canvasH: number;
    baseCenterY: number;
    tileW: number;
    tileH: number;
    wallH: number;
    upperH?: number;
    roofH: number;
    wallLeftColor: string;
    wallRightColor: string;
    upperLeftColor?: string;
    upperRightColor?: string;
    roofLightColor: string;
    roofDarkColor: string;
    roofGableColor?: string;
    trimColor?: string;
    doorSide?: 'left' | 'right';
    hasAwning?: { colors: [string, string] };
    hasFlowerBoxes?: boolean;
    hasForgeHearth?: boolean;
    hasDormer?: boolean;
    hasTimberBeams?: boolean;
    chimneySide?: 'back' | 'right' | 'none';
    chimneyStyle?: 'brick' | 'stone' | 'forge_stack';
    footprintScale?: number;
    signType?: 'bakery' | 'general' | 'grocery' | 'blacksmith' | 'florist' | 'clothing' | 'town_hall' | 'inn' | 'none';
    roofStyle?:
      | 'gable_shingle'
      | 'hip_manor'
      | 'villa_cupola'
      | 'terracotta_barrel'
      | 'forge_monitor'
      | 'conservatory'
      | 'boutique_mansard'
      | 'market_eave';
    wallStyle?: 'log_timber' | 'tudor_brick' | 'dressed_stone' | 'soot_masonry' | 'painted_clapboard';
    hasPorchSconce?: boolean;
    hasPorch?: boolean;
  }): HTMLCanvasElement {
    const {
      canvasW,
      canvasH,
      baseCenterY,
      tileW,
      tileH,
      wallH,
      upperH = 0,
      roofH,
      wallLeftColor,
      wallRightColor,
      upperLeftColor = '#fef3c7',
      upperRightColor = '#fde68a',
      roofLightColor,
      roofDarkColor,
      roofGableColor = wallRightColor,
      trimColor = '#451a03',
      doorSide = 'left',
      hasAwning,
      hasFlowerBoxes = true,
      hasForgeHearth = false,
      hasDormer = false,
      hasTimberBeams = true,
      chimneySide = 'back',
      chimneyStyle = chimneySide === 'right' ? 'forge_stack' : 'brick',
      footprintScale = 0.94,
      signType = 'none',
      roofStyle = 'gable_shingle',
      wallStyle = 'log_timber',
      hasPorchSconce = true,
      hasPorch = false,
    } = opts;

    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d')!;

    const cx = canvasW / 2;
    const cy = baseCenterY;
    const s = footprintScale;

    const top = { x: cx + (tileH - tileW) * 16 * s, y: cy - (tileW + tileH) * 8 * s };
    const right = { x: cx + (tileW + tileH) * 16 * s, y: cy + (tileW - tileH) * 8 * s };
    const bottom = { x: cx + (tileW - tileH) * 16 * s, y: cy + (tileW + tileH) * 8 * s };
    const left = { x: cx - (tileW + tileH) * 16 * s, y: cy + (tileH - tileW) * 8 * s };

    const lerpPt = (a: { x: number; y: number }, b: { x: number; y: number }, t: number, yOff = 0) => ({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t + yOff,
    });

    const fillIsoQuad = (
      pA: { x: number; y: number },
      pB: { x: number; y: number },
      t0: number,
      t1: number,
      yBot: number,
      yTop: number,
      fill: string | CanvasGradient
    ) => {
      const a0 = lerpPt(pA, pB, t0, -yBot);
      const a1 = lerpPt(pA, pB, t1, -yBot);
      const b1 = lerpPt(pA, pB, t1, -yTop);
      const b0 = lerpPt(pA, pB, t0, -yTop);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(a0.x, a0.y);
      ctx.lineTo(a1.x, a1.y);
      ctx.lineTo(b1.x, b1.y);
      ctx.lineTo(b0.x, b0.y);
      ctx.closePath();
      ctx.fill();
    };

    // 1. Directional Cast Ground Shadow (bottom-right offset matching morning top-left sunlight)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.beginPath();
    ctx.moveTo(left.x + 4, left.y + 4);
    ctx.lineTo(top.x + 15, top.y + 7);
    ctx.lineTo(right.x + 17, right.y + 9);
    ctx.lineTo(bottom.x + 13, bottom.y + 10);
    ctx.closePath();
    ctx.fill();

    // Tighter contact ambient shadow around building base
    ctx.fillStyle = 'rgba(2, 6, 23, 0.28)';
    ctx.beginPath();
    ctx.moveTo(left.x - 2, left.y + 1);
    ctx.lineTo(bottom.x, bottom.y + 4);
    ctx.lineTo(right.x + 3, right.y + 2);
    ctx.lineTo(top.x, top.y);
    ctx.closePath();
    ctx.fill();

    // Natural woodland lawn blend & weathered river pebbles around house perimeter
    if (signType === 'none') {
      const grassTufts = [
        lerpPt(left, bottom, 0.04, 2.5),
        lerpPt(left, bottom, 0.45, 3.2),
        lerpPt(left, bottom, 0.90, 3.5),
        lerpPt(bottom, right, 0.08, 3.4),
        lerpPt(bottom, right, 0.48, 2.8),
        lerpPt(bottom, right, 0.93, 2.0),
      ];
      for (let gi = 0; gi < grassTufts.length; gi++) {
        const gp = grassTufts[gi];
        ctx.fillStyle = gi % 2 === 0 ? 'rgba(63, 98, 18, 0.52)' : 'rgba(77, 124, 15, 0.45)';
        ctx.beginPath();
        ctx.ellipse(gp.x, gp.y, 6.2, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#65a30d';
        ctx.fillRect(gp.x - 2.2, gp.y - 2.1, 1.3, 2.0);
        ctx.fillRect(gp.x + 0.8, gp.y - 1.7, 1.3, 1.8);
      }
      // Natural garden stepping stone & pebbles right below porch entrance
      const stepAnchor = lerpPt(left, bottom, 0.67, 10.5);
      for (const [ox, oy, rx, ry, col] of [
        [-7, 2.5, 4.2, 2.1, '#a8a29e'],
        [-11, 5.2, 3.6, 1.8, '#9ca3af'],
        [-4.5, 5.6, 2.4, 1.3, '#78716c'],
      ] as const) {
        ctx.fillStyle = 'rgba(28, 25, 23, 0.25)';
        ctx.beginPath();
        ctx.ellipse(stepAnchor.x + ox, stepAnchor.y + oy + 0.9, rx, ry, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(stepAnchor.x + ox, stepAnchor.y + oy, rx, ry, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. High-Detail Staggered Stone Masonry Foundation Plinth (height 11px)
    const plinthH = 11;
    fillIsoQuad(left, bottom, 0, 1, 0, plinthH, '#57534e');
    fillIsoQuad(bottom, right, 0, 1, 0, plinthH, '#44403c');

    // Alternating ashlar foundation block tints for crisp texture
    const leftPlinthBlocks = [
      [0.02, 0.24, 0.5, 5.2, '#68635e'],
      [0.46, 0.68, 0.5, 5.2, '#625d57'],
      [0.14, 0.38, 5.8, 10.2, '#78716c'],
      [0.72, 0.94, 5.8, 10.2, '#6c6660'],
    ] as const;
    for (const [t0, t1, y0, y1, col] of leftPlinthBlocks) {
      fillIsoQuad(left, bottom, t0, t1, y0, y1, col);
    }
    const rightPlinthBlocks = [
      [0.06, 0.30, 0.5, 5.2, '#524d49'],
      [0.54, 0.78, 0.5, 5.2, '#4d4843'],
      [0.24, 0.48, 5.8, 10.2, '#5e5853'],
      [0.68, 0.92, 5.8, 10.2, '#3a3633'],
    ] as const;
    for (const [t0, t1, y0, y1, col] of rightPlinthBlocks) {
      fillIsoQuad(bottom, right, t0, t1, y0, y1, col);
    }

    // Staggered stone mortar seams on plinth
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.55)';
    ctx.lineWidth = 1;
    const midL0 = lerpPt(left, bottom, 0, -5.5);
    const midL1 = lerpPt(left, bottom, 1, -5.5);
    const midR1 = lerpPt(bottom, right, 1, -5.5);
    ctx.beginPath();
    ctx.moveTo(midL0.x, midL0.y);
    ctx.lineTo(midL1.x, midL1.y);
    ctx.lineTo(midR1.x, midR1.y);
    ctx.stroke();

    for (const st of [0.24, 0.48, 0.72]) {
      const pL = lerpPt(left, bottom, st);
      ctx.beginPath();
      ctx.moveTo(pL.x, pL.y);
      ctx.lineTo(pL.x, pL.y - 5.5);
      ctx.stroke();
      const pLTop = lerpPt(left, bottom, Math.min(0.95, st + 0.12));
      ctx.beginPath();
      ctx.moveTo(pLTop.x, pLTop.y - 5.5);
      ctx.lineTo(pLTop.x, pLTop.y - plinthH);
      ctx.stroke();

      const pR = lerpPt(bottom, right, st);
      ctx.beginPath();
      ctx.moveTo(pR.x, pR.y);
      ctx.lineTo(pR.x, pR.y - 5.5);
      ctx.stroke();
      const pRTop = lerpPt(bottom, right, Math.min(0.95, st + 0.12));
      ctx.beginPath();
      ctx.moveTo(pRTop.x, pRTop.y - 5.5);
      ctx.lineTo(pRTop.x, pRTop.y - plinthH);
      ctx.stroke();
    }

    // Subtle cellar vent / iron grate on right plinth for larger 2-story residences & shops
    if (tileW >= 3 && upperH > 0) {
      fillIsoQuad(bottom, right, 0.66, 0.84, 2, 8.5, '#1c1917');
      ctx.strokeStyle = '#78716c';
      ctx.lineWidth = 0.9;
      for (const gt of [0.70, 0.75, 0.80]) {
        const g0 = lerpPt(bottom, right, gt, -2.5);
        const g1 = lerpPt(bottom, right, gt, -8);
        ctx.beginPath();
        ctx.moveTo(g0.x, g0.y);
        ctx.lineTo(g1.x, g1.y);
        ctx.stroke();
      }
    }

    // Chamfered limestone plinth ledge + under-ledge shadow
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y - plinthH + 1.2);
    ctx.lineTo(bottom.x, bottom.y - plinthH + 1.2);
    ctx.lineTo(right.x, right.y - plinthH + 1.2);
    ctx.stroke();

    ctx.strokeStyle = '#d6d3d1';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y - plinthH);
    ctx.lineTo(bottom.x, bottom.y - plinthH);
    ctx.lineTo(right.x, right.y - plinthH);
    ctx.stroke();

    // Mossy ground contact clusters, river-pebble edging, wild fern tufts & subtle woodland life
    for (const [a, b, t] of [
      [left, bottom, 0.09],
      [left, bottom, 0.41],
      [bottom, right, 0.17],
      [bottom, right, 0.52],
      [bottom, right, 0.88],
    ] as const) {
      const mp = lerpPt(a, b, t, 0.5);
      ctx.fillStyle = '#3f6212';
      ctx.beginPath();
      ctx.ellipse(mp.x, mp.y, 4.8, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(mp.x - 2.2, mp.y - 2.4, 1.6, 2.2);
      ctx.fillRect(mp.x + 1.0, mp.y - 1.8, 1.6, 2.0);
    }

    // Cozy stacked woodland firewood rack & rain barrel on shaded flanks of residential cottages
    if (signType === 'none') {
      const fw0 = lerpPt(bottom, right, 0.68, 1.5);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(fw0.x - 6, fw0.y - 8, 12, 8);
      for (const [lx, ly] of [
        [-4, -2], [0, -2], [4, -2],
        [-2.5, -5.2], [1.8, -5.2],
      ] as const) {
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.arc(fw0.x + lx, fw0.y + ly, 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(fw0.x + lx, fw0.y + ly, 1.25, 0, Math.PI * 2);
        ctx.fill();
      }
      // Small wooden rainwater barrel near left corner of cottage wall
      const rb = lerpPt(left, bottom, 0.05, 1.5);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.ellipse(rb.x - 1, rb.y + 1, 4.6, 2.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6b3e1b';
      ctx.beginPath();
      ctx.roundRect(rb.x - 5.2, rb.y - 10, 8.2, 10, 2);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.fillRect(rb.x - 5.3, rb.y - 7.8, 8.4, 1.1);
      ctx.fillRect(rb.x - 5.3, rb.y - 3.6, 8.4, 1.1);
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.ellipse(rb.x - 1.1, rb.y - 10, 4.1, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0369a1';
      ctx.beginPath();
      ctx.ellipse(rb.x - 1.1, rb.y - 10, 2.8, 1.0, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Main Ground-Floor Walls with Material-Specific Architectural Detailing & Natural Vertical Shading
    const totalWallTopOffset = wallH;
    const lGrad = ctx.createLinearGradient(left.x, left.y - wallH, left.x, bottom.y);
    lGrad.addColorStop(0, wallLeftColor);
    lGrad.addColorStop(0.55, wallLeftColor);
    lGrad.addColorStop(1, 'rgba(28, 25, 23, 0.14)');
    fillIsoQuad(left, bottom, 0, 1, plinthH, totalWallTopOffset, wallLeftColor);
    const leftShade = ctx.createLinearGradient(left.x, left.y - wallH, left.x, left.y - plinthH);
    leftShade.addColorStop(0, 'rgba(255, 251, 235, 0.08)');
    leftShade.addColorStop(0.65, 'rgba(0, 0, 0, 0)');
    leftShade.addColorStop(1, 'rgba(28, 25, 23, 0.16)');
    fillIsoQuad(left, bottom, 0, 1, plinthH, totalWallTopOffset, leftShade);

    fillIsoQuad(bottom, right, 0, 1, plinthH, totalWallTopOffset, wallRightColor);
    const rightShade = ctx.createLinearGradient(bottom.x, bottom.y - wallH, right.x, right.y - plinthH);
    rightShade.addColorStop(0, 'rgba(15, 23, 42, 0.04)');
    rightShade.addColorStop(1, 'rgba(15, 23, 42, 0.22)');
    fillIsoQuad(bottom, right, 0, 1, plinthH, totalWallTopOffset, rightShade);

    const drawWallTexture = (pA: { x: number; y: number }, pB: { x: number; y: number }, isSunlit: boolean) => {
      if (wallStyle === 'log_timber') {
        // Overlapping horizontal logs with sunlit upper rim & subtle vertical wood grain ticks
        for (let h = plinthH + 5; h < totalWallTopOffset - 2; h += 5.5) {
          ctx.strokeStyle = isSunlit ? 'rgba(69, 26, 3, 0.24)' : 'rgba(28, 25, 23, 0.30)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          const a0 = lerpPt(pA, pB, 0, -h);
          const a1 = lerpPt(pA, pB, 1, -h);
          ctx.moveTo(a0.x, a0.y);
          ctx.lineTo(a1.x, a1.y);
          ctx.stroke();

          if (isSunlit) {
            ctx.strokeStyle = 'rgba(254, 243, 199, 0.16)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(a0.x, a0.y - 1.2);
            ctx.lineTo(a1.x, a1.y - 1.2);
            ctx.stroke();
          }
        }
        // Subtle vertical log-joint / knot grain accents
        ctx.fillStyle = 'rgba(69, 26, 3, 0.22)';
        for (const [gt, gh] of [[0.22, plinthH + 14], [0.51, plinthH + 25], [0.81, plinthH + 17]] as const) {
          if (gh < totalWallTopOffset - 4) {
            const gp = lerpPt(pA, pB, gt, -gh);
            ctx.fillRect(gp.x, gp.y, 2.2, 1.4);
          }
        }
      } else if (wallStyle === 'tudor_brick') {
        // Warm brick lower wainscot + crisp plaster upper band + diagonal timber braces
        const dadoH = plinthH + 14;
        fillIsoQuad(pA, pB, 0, 1, plinthH, dadoH, isSunlit ? 'rgba(153, 27, 27, 0.22)' : 'rgba(127, 29, 29, 0.28)');
        ctx.strokeStyle = 'rgba(69, 26, 3, 0.22)';
        ctx.lineWidth = 0.9;
        for (let h = plinthH + 4; h <= dadoH; h += 4) {
          const a0 = lerpPt(pA, pB, 0, -h);
          const a1 = lerpPt(pA, pB, 1, -h);
          ctx.beginPath();
          ctx.moveTo(a0.x, a0.y);
          ctx.lineTo(a1.x, a1.y);
          ctx.stroke();
        }
        // Horizontal dado rail
        const dL = lerpPt(pA, pB, 0, -dadoH);
        const dR = lerpPt(pA, pB, 1, -dadoH);
        ctx.strokeStyle = trimColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(dL.x, dL.y);
        ctx.lineTo(dR.x, dR.y);
        ctx.stroke();

        // Diagonal Tudor corner braces on side panels
        ctx.strokeStyle = trimColor;
        ctx.lineWidth = 1.5;
        for (const [t0, t1] of [[0.03, 0.14], [0.86, 0.97]] as const) {
          const b0 = lerpPt(pA, pB, t0, -(totalWallTopOffset - 2));
          const b1 = lerpPt(pA, pB, t1, -dadoH);
          ctx.beginPath();
          ctx.moveTo(b0.x, b0.y);
          ctx.lineTo(b1.x, b1.y);
          ctx.stroke();
        }
      } else if (wallStyle === 'dressed_stone' || wallStyle === 'soot_masonry') {
        // Staggered ashlar masonry courses + stone block joints
        const seamCol = wallStyle === 'soot_masonry' ? 'rgba(15, 23, 42, 0.42)' : 'rgba(87, 83, 78, 0.28)';
        const hiCol = wallStyle === 'soot_masonry' ? 'rgba(148, 163, 184, 0.14)' : 'rgba(255, 255, 255, 0.22)';
        let rowIdx = 0;
        for (let h = plinthH + 7; h < totalWallTopOffset - 2; h += 7) {
          const a0 = lerpPt(pA, pB, 0, -h);
          const a1 = lerpPt(pA, pB, 1, -h);
          ctx.strokeStyle = seamCol;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a0.x, a0.y);
          ctx.lineTo(a1.x, a1.y);
          ctx.stroke();
          if (isSunlit) {
            ctx.strokeStyle = hiCol;
            ctx.beginPath();
            ctx.moveTo(a0.x, a0.y - 1);
            ctx.lineTo(a1.x, a1.y - 1);
            ctx.stroke();
          }
          const offset = (rowIdx % 2) * 0.11;
          for (let st = 0.14 + offset; st < 0.94; st += 0.22) {
            const v0 = lerpPt(pA, pB, st, -(h - 7));
            const v1 = lerpPt(pA, pB, st, -h);
            ctx.strokeStyle = seamCol;
            ctx.beginPath();
            ctx.moveTo(v0.x, v0.y);
            ctx.lineTo(v1.x, v1.y);
            ctx.stroke();
          }
          rowIdx++;
        }
        // Corner stone quoins (dressed stone) or riveted iron tie-plates (soot masonry)
        for (let qh = plinthH + 3; qh < totalWallTopOffset - 6; qh += 8) {
          if (wallStyle === 'dressed_stone') {
            fillIsoQuad(pA, pB, 0.01, 0.06, qh, qh + 5, isSunlit ? '#e7e5e4' : '#cbd5e1');
            fillIsoQuad(pA, pB, 0.94, 0.99, qh, qh + 5, isSunlit ? '#d6d3d1' : '#94a3b8');
          } else if (qh === plinthH + 19) {
            const pT1 = lerpPt(pA, pB, 0.08, -qh);
            const pT2 = lerpPt(pA, pB, 0.92, -qh);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(pT1.x - 1.5, pT1.y - 3, 3, 6);
            ctx.fillRect(pT2.x - 1.5, pT2.y - 3, 3, 6);
          }
        }
        if (wallStyle === 'soot_masonry') {
          // Subtle forge soot gradient near top of wall
          fillIsoQuad(pA, pB, 0.55, 0.98, totalWallTopOffset - 14, totalWallTopOffset, 'rgba(15, 23, 42, 0.22)');
        }
      } else if (wallStyle === 'painted_clapboard') {
        // Painted wood weatherboard siding + painted lower wainscoting band
        fillIsoQuad(pA, pB, 0, 1, plinthH, plinthH + 10, 'rgba(15, 23, 42, 0.14)');
        for (let h = plinthH + 5; h < totalWallTopOffset - 2; h += 4.5) {
          const a0 = lerpPt(pA, pB, 0, -h);
          const a1 = lerpPt(pA, pB, 1, -h);
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.12)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(a0.x, a0.y);
          ctx.lineTo(a1.x, a1.y);
          ctx.stroke();
          if (isSunlit) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.20)';
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(a0.x, a0.y - 0.9);
            ctx.lineTo(a1.x, a1.y - 0.9);
            ctx.stroke();
          }
        }
      }

      // Under-eave cast shadow across upper 4.5px of ground-floor wall
      fillIsoQuad(pA, pB, 0, 1, totalWallTopOffset - 4.5, totalWallTopOffset, 'rgba(15, 23, 42, 0.22)');
    };

    drawWallTexture(left, bottom, true);
    drawWallTexture(bottom, right, false);

    // Structural Corner Timber Posts / Pilasters + Woodland Oak Knee-Braces under Eaves
    ctx.strokeStyle = wallStyle === 'dressed_stone' ? '#6b655e' : trimColor;
    ctx.lineWidth = wallStyle === 'dressed_stone' ? 2.4 : 3.0;
    ctx.beginPath();
    ctx.moveTo(left.x + 1, left.y - plinthH);
    ctx.lineTo(left.x + 1, left.y - totalWallTopOffset);
    ctx.moveTo(bottom.x, bottom.y - plinthH);
    ctx.lineTo(bottom.x, bottom.y - totalWallTopOffset);
    ctx.moveTo(right.x - 1, right.y - plinthH);
    ctx.lineTo(right.x - 1, right.y - totalWallTopOffset);
    ctx.stroke();

    // Carved Oak Wall Plate Beam + Under-Eave Diagonal Timber Braces
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y - totalWallTopOffset + 1);
    ctx.lineTo(bottom.x, bottom.y - totalWallTopOffset + 1);
    ctx.lineTo(right.x, right.y - totalWallTopOffset + 1);
    ctx.stroke();

    if (hasTimberBeams) {
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.6;
      for (const [pA, pB, dir] of [
        [left, bottom, 1],
        [bottom, right, -1],
      ] as const) {
        const corner = dir === 1 ? left : right;
        const braceTop = lerpPt(pA, pB, dir === 1 ? 0.11 : 0.89, -(totalWallTopOffset - 1));
        const braceBot = { x: corner.x + dir * 1.5, y: corner.y - (totalWallTopOffset - 9) };
        ctx.beginPath();
        ctx.moveTo(braceBot.x, braceBot.y);
        ctx.lineTo(braceTop.x, braceTop.y);
        ctx.stroke();
      }
    }

    // Subtle sunlit highlight line on center-front corner post
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.20)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bottom.x - 1, bottom.y - plinthH - 1);
    ctx.lineTo(bottom.x - 1, bottom.y - totalWallTopOffset + 2);
    ctx.stroke();

    // Isometric Window Helper with Projecting Sill, Louvered Shutters, Glass Glint & Flowerbox
    const drawIsoWindow = (
      pA: { x: number; y: number },
      pB: { x: number; y: number },
      t0: number,
      t1: number,
      yBot: number,
      winH: number,
      withFlowerBox: boolean
    ) => {
      const a0 = lerpPt(pA, pB, t0, -yBot);
      const a1 = lerpPt(pA, pB, t1, -yBot);
      const b1 = lerpPt(pA, pB, t1, -(yBot + winH));
      const b0 = lerpPt(pA, pB, t0, -(yBot + winH));

      // Under-window drop shadow
      fillIsoQuad(pA, pB, t0 - 0.03, t1 + 0.03, yBot - 3.5, yBot, 'rgba(15, 23, 42, 0.24)');

      // Louvered wooden side shutters with hinge pins
      const shutterW = 0.045;
      const shutterColor =
        signType === 'florist' || signType === 'grocery'
          ? '#166534'
          : signType === 'clothing'
          ? '#701a75'
          : wallStyle === 'dressed_stone'
          ? '#1e3a5f'
          : '#5c2d12';
      for (const [st0, st1] of [[t0 - shutterW, t0], [t1, t1 + shutterW]] as const) {
        fillIsoQuad(pA, pB, st0, st1, yBot, yBot + winH, shutterColor);
        // Horizontal louver slats
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
        ctx.lineWidth = 0.8;
        for (let sy = yBot + 2.5; sy < yBot + winH - 1.5; sy += 2.8) {
          const sl0 = lerpPt(pA, pB, st0 + 0.005, -sy);
          const sl1 = lerpPt(pA, pB, st1 - 0.005, -sy);
          ctx.beginPath();
          ctx.moveTo(sl0.x, sl0.y);
          ctx.lineTo(sl1.x, sl1.y);
          ctx.stroke();
        }
      }

      // Crisp dark wood window casing
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.moveTo(a0.x, a0.y);
      ctx.lineTo(a1.x, a1.y);
      ctx.lineTo(b1.x, b1.y);
      ctx.lineTo(b0.x, b0.y);
      ctx.closePath();
      ctx.fill();

      // Window glass: natural deep interior slate-warm pane for cottages, warm amber display for shops
      const m0 = lerpPt(pA, pB, t0 + 0.014, -(yBot + 1.4));
      const m1 = lerpPt(pA, pB, t1 - 0.014, -(yBot + 1.4));
      const n1 = lerpPt(pA, pB, t1 - 0.014, -(yBot + winH - 1.4));
      const n0 = lerpPt(pA, pB, t0 + 0.014, -(yBot + winH - 1.4));
      const wGrad = ctx.createLinearGradient(n0.x, n0.y, m1.x, m1.y);
      if (signType === 'none') {
        wGrad.addColorStop(0, '#334155');
        wGrad.addColorStop(0.55, '#1e293b');
        wGrad.addColorStop(1, '#47362b');
      } else {
        wGrad.addColorStop(0, '#fef9c3');
        wGrad.addColorStop(0.55, '#fde047');
        wGrad.addColorStop(1, '#d97706');
      }
      ctx.fillStyle = wGrad;
      ctx.beginPath();
      ctx.moveTo(m0.x, m0.y);
      ctx.lineTo(m1.x, m1.y);
      ctx.lineTo(n1.x, n1.y);
      ctx.lineTo(n0.x, n0.y);
      ctx.closePath();
      ctx.fill();

      // Subtle warm interior hearth glint & diagonal daytime sky reflection
      if (signType === 'none') {
        const innerWarm = lerpPt(m0, m1, 0.55, -2.2);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
        ctx.beginPath();
        ctx.arc(innerWarm.x, innerWarm.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = signType === 'none' ? 'rgba(224, 242, 254, 0.52)' : 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.1;
      const gA = lerpPt(m0, n0, 0.72);
      const gB = lerpPt(m0, m1, 0.36);
      ctx.beginPath();
      ctx.moveTo(gA.x, gA.y);
      ctx.lineTo(gB.x, gB.y);
      ctx.stroke();

      // Blacksmith security window iron grille bars
      if (signType === 'blacksmith') {
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.1;
        for (const gt of [0.28, 0.72]) {
          const bTop = lerpPt(n0, n1, gt);
          const bBot = lerpPt(m0, m1, gt);
          ctx.beginPath();
          ctx.moveTo(bTop.x, bTop.y);
          ctx.lineTo(bBot.x, bBot.y);
          ctx.stroke();
        }
      }

      // Window mullions
      const midTop = lerpPt(b0, b1, 0.5);
      const midBot = lerpPt(a0, a1, 0.5);
      const midL = lerpPt(a0, b0, 0.5);
      const midR = lerpPt(a1, b1, 0.5);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(midTop.x, midTop.y);
      ctx.lineTo(midBot.x, midBot.y);
      ctx.moveTo(midL.x, midL.y);
      ctx.lineTo(midR.x, midR.y);
      ctx.stroke();

      // Projecting window sill
      const sill0 = lerpPt(pA, pB, t0 - 0.022, -(yBot - 0.6));
      const sill1 = lerpPt(pA, pB, t1 + 0.022, -(yBot - 0.6));
      ctx.strokeStyle = '#d6d3d1';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(sill0.x, sill0.y);
      ctx.lineTo(sill1.x, sill1.y);
      ctx.stroke();

      // Lush flower box under window
      if (withFlowerBox) {
        const fb0 = lerpPt(pA, pB, t0 - 0.025, -(yBot - 2.6));
        const fb1 = lerpPt(pA, pB, t1 + 0.025, -(yBot - 2.6));
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(fb0.x, fb0.y);
        ctx.lineTo(fb1.x, fb1.y);
        ctx.stroke();

        // Wooden box slat rim highlight
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(fb0.x, fb0.y - 1.5);
        ctx.lineTo(fb1.x, fb1.y - 1.5);
        ctx.stroke();

        for (let k = 0; k < 4; k++) {
          const fp = lerpPt(fb0, fb1, 0.14 + k * 0.24, -2.8);
          ctx.fillStyle = '#15803d';
          ctx.beginPath();
          ctx.arc(fp.x, fp.y + 1, 2.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle =
            signType === 'clothing'
              ? k % 2 === 0 ? '#f472b6' : '#c084fc'
              : k % 2 === 1 ? '#facc15' : '#ef4444';
          ctx.beginPath();
          ctx.arc(fp.x, fp.y, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    // Isometric Front Door Helper with Proportional Height (30-35px), Glass Transom, Iron Hinges & Porch/Stoop
    const drawIsoDoor = (pA: { x: number; y: number }, pB: { x: number; y: number }, t0: number, t1: number) => {
      const doorH = Math.min(35, Math.max(30, wallH - plinthH - 9));
      const d0 = lerpPt(pA, pB, t0, -plinthH);
      const d1 = lerpPt(pA, pB, t1, -plinthH);
      const u1 = lerpPt(pA, pB, t1, -(plinthH + doorH));
      const u0 = lerpPt(pA, pB, t0, -(plinthH + doorH));

      // Frame
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.moveTo(d0.x, d0.y);
      ctx.lineTo(d1.x, d1.y);
      ctx.lineTo(u1.x, u1.y);
      ctx.lineTo(u0.x, u0.y);
      ctx.closePath();
      ctx.fill();

      // Carved oak door panel
      const i0 = lerpPt(pA, pB, t0 + 0.015, -(plinthH + 0.5));
      const i1 = lerpPt(pA, pB, t1 - 0.015, -(plinthH + 0.5));
      const v1 = lerpPt(pA, pB, t1 - 0.015, -(plinthH + doorH - 1.5));
      const v0 = lerpPt(pA, pB, t0 + 0.015, -(plinthH + doorH - 1.5));
      ctx.fillStyle = signType === 'clothing' ? '#701a75' : wallStyle === 'dressed_stone' ? '#5c2d12' : '#78350f';
      ctx.beginPath();
      ctx.moveTo(i0.x, i0.y);
      ctx.lineTo(i1.x, i1.y);
      ctx.lineTo(v1.x, v1.y);
      ctx.lineTo(v0.x, v0.y);
      ctx.closePath();
      ctx.fill();

      // Vertical plank seams
      const midTop = lerpPt(v0, v1, 0.5);
      const midBot = lerpPt(i0, i1, 0.5);
      ctx.strokeStyle = 'rgba(28, 25, 23, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(midTop.x, midTop.y);
      ctx.lineTo(midBot.x, midBot.y);
      ctx.stroke();

      // Subtle window pane inside door (deep reflective slate for homes, warm amber for shops)
      fillIsoQuad(
        pA,
        pB,
        t0 + 0.045,
        t1 - 0.045,
        plinthH + doorH * 0.56,
        plinthH + doorH * 0.84,
        signType === 'none' ? '#334155' : '#fef08a'
      );
      const dpM0 = lerpPt(pA, pB, t0 + 0.045, -(plinthH + doorH * 0.70));
      const dpM1 = lerpPt(pA, pB, t1 - 0.045, -(plinthH + doorH * 0.70));
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(dpM0.x, dpM0.y);
      ctx.lineTo(dpM1.x, dpM1.y);
      ctx.stroke();

      // Iron strap hinges on left door stile
      ctx.fillStyle = '#1e293b';
      for (const hh of [0.24, 0.74]) {
        const hPt = lerpPt(i0, i1, 0.14, -doorH * hh);
        ctx.fillRect(hPt.x - 1, hPt.y - 0.8, 3.5, 1.6);
      }

      // Under-hood / porch shadow
      fillIsoQuad(pA, pB, t0 - 0.02, t1 + 0.02, plinthH + doorH - 2, plinthH + doorH + 1, 'rgba(15, 23, 42, 0.28)');

      // Brass knob
      const knob = lerpPt(i0, i1, 0.78, -doorH * 0.40);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(knob.x, knob.y, 1.6, 0, Math.PI * 2);
      ctx.fill();

      if (hasPorch) {
        // Raised Timber Veranda Porch Deck, Stone Steps, Cedar Columns & Pitched Porch Canopy
        const p0 = lerpPt(pA, pB, Math.max(0.49, t0 - 0.06), -plinthH + 1.5);
        const p1 = lerpPt(pA, pB, Math.min(0.86, t1 + 0.07), -plinthH + 1.5);
        const outX = -8.5;
        const outY = 5.0;

        // Porch cast shadow on ground
        ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
        ctx.beginPath();
        ctx.moveTo(p0.x + outX, p0.y + plinthH + outY);
        ctx.lineTo(p1.x + outX, p1.y + plinthH + outY);
        ctx.lineTo(p1.x + outX - 3, p1.y + plinthH + outY + 4.5);
        ctx.lineTo(p0.x + outX - 3, p0.y + plinthH + outY + 4.5);
        ctx.closePath();
        ctx.fill();

        // Stone/timber under-deck skirting
        ctx.fillStyle = '#57534e';
        ctx.beginPath();
        ctx.moveTo(p0.x + outX, p0.y + outY);
        ctx.lineTo(p1.x + outX, p1.y + outY);
        ctx.lineTo(p1.x + outX, p1.y + outY + plinthH - 1.5);
        ctx.lineTo(p0.x + outX, p0.y + outY + plinthH - 1.5);
        ctx.closePath();
        ctx.fill();

        // Warm sunlit oak veranda deck boards
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p1.x + outX, p1.y + outY);
        ctx.lineTo(p0.x + outX, p0.y + outY);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Front stone steps descending off the veranda center
        const s0 = lerpPt(p0, p1, 0.28);
        const s1 = lerpPt(p0, p1, 0.74);
        ctx.fillStyle = '#78716c';
        ctx.beginPath();
        ctx.moveTo(s0.x + outX, s0.y + outY + 2);
        ctx.lineTo(s1.x + outX, s1.y + outY + 2);
        ctx.lineTo(s1.x + outX - 5.5, s1.y + outY + plinthH + 2.5);
        ctx.lineTo(s0.x + outX - 5.5, s0.y + outY + plinthH + 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#d6d3d1';
        ctx.beginPath();
        ctx.moveTo(s0.x + outX - 1.5, s0.y + outY + 3.5);
        ctx.lineTo(s1.x + outX - 1.5, s1.y + outY + 3.5);
        ctx.lineTo(s1.x + outX - 3.5, s1.y + outY + 6.5);
        ctx.lineTo(s0.x + outX - 3.5, s0.y + outY + 6.5);
        ctx.closePath();
        ctx.fill();

        // Twin carved cedar veranda columns supporting porch rooflet
        const postH = doorH + 2;
        const postL = { x: p0.x + outX + 1.5, y: p0.y + outY };
        const postR = { x: p1.x + outX - 1.5, y: p1.y + outY };
        ctx.fillStyle = '#78350f';
        ctx.fillRect(postL.x - 1.4, postL.y - postH, 2.8, postH);
        ctx.fillRect(postR.x - 1.4, postR.y - postH, 2.8, postH);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(postL.x - 1.1, postL.y - postH + 1, 1.0, postH - 2);
        ctx.fillRect(postR.x - 1.1, postR.y - postH + 1, 1.0, postH - 2);

        // Porch balustrade side rail on right veranda wing
        const railA = lerpPt(postR, { x: p1.x, y: p1.y }, 0.05);
        const railB = { x: p1.x, y: p1.y };
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(railA.x, railA.y - 8);
        ctx.lineTo(railB.x, railB.y - 8);
        ctx.stroke();

        // Pitched porch canopy rooflet anchored to wall above door
        const wallTopL = lerpPt(pA, pB, Math.max(0.49, t0 - 0.06), -(plinthH + doorH + 4));
        const wallTopR = lerpPt(pA, pB, Math.min(0.86, t1 + 0.07), -(plinthH + doorH + 4));
        const eaveP0 = { x: postL.x - 2, y: postL.y - postH + 2 };
        const eaveP1 = { x: postR.x + 2, y: postR.y - postH + 2 };
        ctx.fillStyle = roofLightColor;
        ctx.beginPath();
        ctx.moveTo(wallTopL.x, wallTopL.y);
        ctx.lineTo(wallTopR.x, wallTopR.y);
        ctx.lineTo(eaveP1.x, eaveP1.y);
        ctx.lineTo(eaveP0.x, eaveP0.y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = trimColor;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Fascia highlight along porch rooflet front edge
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(eaveP0.x, eaveP0.y - 0.8);
        ctx.lineTo(eaveP1.x, eaveP1.y - 0.8);
        ctx.stroke();
      } else {
        // Bracketed porch lintel hood above door + two-stepped stone stoop
        const hoodL = lerpPt(pA, pB, t0 - 0.035, -(plinthH + doorH + 1));
        const hoodR = lerpPt(pA, pB, t1 + 0.035, -(plinthH + doorH + 1));
        ctx.fillStyle = roofDarkColor;
        ctx.beginPath();
        ctx.moveTo(hoodL.x, hoodL.y - 3.5);
        ctx.lineTo(hoodR.x, hoodR.y - 3.5);
        ctx.lineTo(hoodR.x - 4.5, hoodR.y + 3.2);
        ctx.lineTo(hoodL.x - 4.5, hoodL.y + 3.2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hoodL.x, hoodL.y - 3.2);
        ctx.lineTo(hoodR.x, hoodR.y - 3.2);
        ctx.stroke();

        const stepExt = 5.5;
        ctx.fillStyle = '#57534e';
        ctx.beginPath();
        ctx.moveTo(d0.x, d0.y + 10);
        ctx.lineTo(d1.x, d1.y + 10);
        ctx.lineTo(d1.x - stepExt, d1.y + 14.5);
        ctx.lineTo(d0.x - stepExt, d0.y + 14.5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#a8a29e';
        ctx.beginPath();
        ctx.moveTo(d0.x, d0.y + 8);
        ctx.lineTo(d1.x, d1.y + 8);
        ctx.lineTo(d1.x - 3.2, d1.y + 11.2);
        ctx.lineTo(d0.x - 3.2, d0.y + 11.2);
        ctx.closePath();
        ctx.fill();

        const mat0 = lerpPt(d0, d1, 0.22, 9.2);
        const mat1 = lerpPt(d0, d1, 0.78, 9.2);
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(mat0.x - 1.5, mat0.y);
        ctx.lineTo(mat1.x - 1.5, mat1.y);
        ctx.stroke();
      }
    };

    // Door & Windows on Ground Floor
    const winH = Math.min(16, Math.max(11, wallH - plinthH - 18));
    if (doorSide === 'left') {
      drawIsoDoor(left, bottom, 0.56, 0.78);
      drawIsoWindow(left, bottom, 0.16, 0.42, plinthH + 7, winH, hasFlowerBoxes);
      drawIsoWindow(bottom, right, 0.25, 0.56, plinthH + 7, winH, hasFlowerBoxes);
    } else {
      drawIsoDoor(bottom, right, 0.24, 0.52);
      drawIsoWindow(left, bottom, 0.16, 0.42, plinthH + 7, winH, hasFlowerBoxes);
      drawIsoWindow(left, bottom, 0.56, 0.82, plinthH + 7, winH, hasFlowerBoxes);
    }

    // Shop-Specific Window Display Details (matching getBuildingLightAnchors positions)
    if (signType === 'clothing') {
      const lw = lerpPt(left, bottom, 0.29, -(plinthH + 7 + winH / 2));
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(lw.x - 3, lw.y - 2, 4, 4);
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.moveTo(lw.x - 4, lw.y + 5);
      ctx.lineTo(lw.x + 2, lw.y + 5);
      ctx.lineTo(lw.x + 1, lw.y + 1);
      ctx.lineTo(lw.x - 3, lw.y + 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d97706';
      ctx.fillRect(lw.x + 1.5, lw.y - 4.5, 5, 1.8);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(lw.x + 2.5, lw.y - 6.2, 3, 2);

      const rw = lerpPt(bottom, right, 0.405, -(plinthH + 7 + winH / 2));
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(rw.x - 4.5, rw.y - 4, 5, 5.5);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(rw.x - 5.5, rw.y - 3.5, 1.5, 3);
      ctx.fillRect(rw.x + 0.2, rw.y - 3.5, 1.5, 3);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(rw.x + 1.5, rw.y + 1.5, 2.5, 3.2);
      ctx.fillRect(rw.x + 4.5, rw.y + 1.5, 2.5, 3.2);
    } else if (signType === 'bakery') {
      const lw = lerpPt(left, bottom, 0.29, -(plinthH + 7 + winH / 2));
      // Warm pastry loaves & berry tart visible inside bakery front window
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.ellipse(lw.x - 3.2, lw.y + 3, 3.2, 1.8, 0, 0, Math.PI * 2);
      ctx.ellipse(lw.x + 2.8, lw.y + 3.5, 2.8, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(lw.x + 1.8, lw.y + 2.5, 2, 1.3);
    } else if (signType === 'grocery') {
      const lw = lerpPt(left, bottom, 0.29, -(plinthH + 7 + winH / 2));
      // Stacked apples & leafy greens inside grocery window
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(lw.x - 4, lw.y + 1.5, 2.4, 2.4);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(lw.x - 0.5, lw.y + 1.5, 2.6, 2.4);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(lw.x + 2.8, lw.y + 2.0, 2.2, 2.2);
    } else if (signType === 'general') {
      const lw = lerpPt(left, bottom, 0.29, -(plinthH + 7 + winH / 2));
      // Supply bottle & amber jar inside general store window
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(lw.x - 3.5, lw.y + 0.5, 2.5, 4);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(lw.x + 0.5, lw.y + 1.2, 3.5, 3.3);
    } else if (signType === 'florist') {
      const lw = lerpPt(left, bottom, 0.29, -(plinthH + 7 + winH / 2));
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(lw.x, lw.y - 1.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(lw.x - 2, lw.y - 3, 2, 2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(lw.x + 1, lw.y - 2, 2, 2);
    }

    // Blacksmith Glowing Forge Hearth on Right Wall with Iron Stone Archway & Chimney Flue Hood
    if (hasForgeHearth) {
      const f0 = lerpPt(bottom, right, 0.62, -plinthH);
      const f1 = lerpPt(bottom, right, 0.88, -plinthH);
      const fu1 = lerpPt(bottom, right, 0.88, -(plinthH + 20));
      const fu0 = lerpPt(bottom, right, 0.62, -(plinthH + 20));
      // Stone arch surround
      fillIsoQuad(bottom, right, 0.59, 0.91, plinthH, plinthH + 23, '#334155');
      // Dark interior firebox
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.moveTo(f0.x, f0.y);
      ctx.lineTo(f1.x, f1.y);
      ctx.lineTo(fu1.x, fu1.y);
      ctx.lineTo(fu0.x, fu0.y);
      ctx.closePath();
      ctx.fill();
      // Glowing embers inside
      const hCx = (f0.x + f1.x) / 2;
      const hCy = (f0.y + f1.y) / 2 - 6;
      const fg = ctx.createRadialGradient(hCx, hCy, 1, hCx, hCy, 10);
      fg.addColorStop(0, '#fef9c3');
      fg.addColorStop(0.45, '#f97316');
      fg.addColorStop(1, 'rgba(220, 38, 38, 0.25)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(hCx, hCy, 7.5, 0, Math.PI * 2);
      ctx.fill();
      // Iron grate lip & hood flue
      fillIsoQuad(bottom, right, 0.62, 0.88, plinthH + 17, plinthH + 22, '#0f172a');
    }

    // Optional Striped Shop Awning along Left-Front Wall (with underside drop shadow & scalloped fringe)
    if (hasAwning) {
      const aL = lerpPt(left, bottom, 0.08, -(wallH - 6));
      const aR = lerpPt(left, bottom, 0.50, -(wallH - 6));
      const awSteps = 6;
      // Underside wall shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.moveTo(aL.x - 5, aL.y + 9);
      ctx.lineTo(aR.x - 5, aR.y + 9);
      ctx.lineTo(aR.x - 2, aR.y + 13);
      ctx.lineTo(aL.x - 2, aL.y + 13);
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < awSteps; i++) {
        const s0 = lerpPt(aL, aR, i / awSteps);
        const s1 = lerpPt(aL, aR, (i + 1) / awSteps);
        ctx.fillStyle = hasAwning.colors[i % 2];
        ctx.beginPath();
        ctx.moveTo(s0.x, s0.y);
        ctx.lineTo(s1.x, s1.y);
        ctx.lineTo(s1.x - 6, s1.y + 9);
        ctx.lineTo(s0.x - 6, s0.y + 9);
        ctx.closePath();
        ctx.fill();

        // Crisp scalloped trim
        ctx.beginPath();
        ctx.arc((s0.x + s1.x) / 2 - 6, (s0.y + s1.y) / 2 + 9, 3.2, 0, Math.PI);
        ctx.fill();
      }
    }

    // 4. Optional Second Story (Timber-Framed / Stucco Upper Level with Jetty Corbels)
    let eaveBase = wallH;
    if (upperH > 0) {
      const uBot = wallH;
      const uTop = wallH + upperH;
      eaveBase = uTop;

      // Left upper face
      ctx.fillStyle = upperLeftColor;
      ctx.beginPath();
      ctx.moveTo(left.x - 2, left.y - uBot);
      ctx.lineTo(bottom.x, bottom.y - uBot + 1);
      ctx.lineTo(bottom.x, bottom.y - uTop + 1);
      ctx.lineTo(left.x - 2, left.y - uTop);
      ctx.closePath();
      ctx.fill();

      // Right upper face (slightly shaded)
      ctx.fillStyle = upperRightColor;
      ctx.beginPath();
      ctx.moveTo(bottom.x, bottom.y - uBot + 1);
      ctx.lineTo(right.x + 2, right.y - uBot);
      ctx.lineTo(right.x + 2, right.y - uTop);
      ctx.lineTo(bottom.x, bottom.y - uTop + 1);
      ctx.closePath();
      ctx.fill();

      // Cast under-eave shadow on upper story
      fillIsoQuad(left, bottom, 0, 1, uTop - 4, uTop, 'rgba(15, 23, 42, 0.18)');
      fillIsoQuad(bottom, right, 0, 1, uTop - 4, uTop, 'rgba(15, 23, 42, 0.22)');

      if (hasTimberBeams) {
        ctx.strokeStyle = trimColor;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(left.x - 2, left.y - uBot);
        ctx.lineTo(bottom.x, bottom.y - uBot + 1);
        ctx.lineTo(right.x + 2, right.y - uBot);
        ctx.moveTo(left.x - 2, left.y - uTop);
        ctx.lineTo(bottom.x, bottom.y - uTop + 1);
        ctx.lineTo(right.x + 2, right.y - uTop);
        const mL = lerpPt(left, bottom, 0.5);
        ctx.moveTo(mL.x, mL.y - uBot);
        ctx.lineTo(mL.x, mL.y - uTop);
        ctx.moveTo(bottom.x, bottom.y - uBot + 1);
        ctx.lineTo(bottom.x, bottom.y - uTop + 1);
        ctx.stroke();

        // Decorative floor-joist jetty corbel pegs along belt line
        ctx.fillStyle = trimColor;
        for (const ct of [0.16, 0.34, 0.66, 0.84]) {
          const cp = lerpPt(left, bottom, ct, -uBot + 1.5);
          ctx.fillRect(cp.x - 1, cp.y, 2, 3);
        }
      }

      // Upper story windows (centered accurately at getBuildingLightAnchors coordinates)
      const upWinH = Math.max(9, upperH - 9);
      drawIsoWindow(left, bottom, 0.18, 0.40, uBot + 4, upWinH, false);
      drawIsoWindow(left, bottom, 0.58, 0.80, uBot + 4, upWinH, false);
      drawIsoWindow(bottom, right, 0.34, 0.66, uBot + 4, upWinH, false);
    }

    // 5. Stepped Brick / Stone / Forge Chimney (drawn behind roof ridge)
    if (chimneySide !== 'none') {
      const chBase = chimneySide === 'back'
        ? lerpPt(top, right, 0.35, -(eaveBase + roofH * 0.55))
        : lerpPt(bottom, right, 0.55, -(eaveBase + roofH * 0.65));

      if (chimneyStyle === 'forge_stack') {
        // Heavy dark quarry-stone furnace flue with iron strap bands & forge smoke
        ctx.fillStyle = '#44403c';
        ctx.fillRect(chBase.x - 7, chBase.y - 24, 14, 28);
        ctx.fillStyle = '#292524';
        ctx.fillRect(chBase.x, chBase.y - 24, 7, 28);
        // Iron straps
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(chBase.x - 7.5, chBase.y - 18, 15, 2);
        ctx.fillRect(chBase.x - 7.5, chBase.y - 10, 15, 2);
        // Corbeled cap
        ctx.fillStyle = '#57534e';
        ctx.fillRect(chBase.x - 8.5, chBase.y - 27, 17, 3.5);
        // Rising forge smoke & warm sparks
        ctx.fillStyle = 'rgba(148, 163, 184, 0.68)';
        ctx.beginPath();
        ctx.arc(chBase.x + 1, chBase.y - 32, 4.0, 0, Math.PI * 2);
        ctx.arc(chBase.x + 4, chBase.y - 39, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(chBase.x - 1, chBase.y - 31, 1.5, 1.5);
        ctx.fillRect(chBase.x + 3, chBase.y - 35, 1.4, 1.4);
      } else {
        const lightBrick = chimneyStyle === 'stone' ? '#78716c' : '#991b1b';
        const darkBrick = chimneyStyle === 'stone' ? '#57534e' : '#7f1d1d';
        const capCol = chimneyStyle === 'stone' ? '#a8a29e' : '#b91c1c';
        ctx.fillStyle = lightBrick;
        ctx.fillRect(chBase.x - 6, chBase.y - 20, 12, 24);
        ctx.fillStyle = darkBrick;
        ctx.fillRect(chBase.x, chBase.y - 20, 6, 24);
        // Brick/stone mortar lines
        ctx.fillStyle = 'rgba(28, 25, 23, 0.35)';
        ctx.fillRect(chBase.x - 6, chBase.y - 14, 12, 1);
        ctx.fillRect(chBase.x - 6, chBase.y - 8, 12, 1);
        // Stepped chimney cap + terracotta clay flue pot
        ctx.fillStyle = capCol;
        ctx.fillRect(chBase.x - 7.5, chBase.y - 22.5, 15, 3);
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(chBase.x - 2.5, chBase.y - 26, 5, 3.5);
        // Layered drifting smoke wisps
        ctx.fillStyle = 'rgba(241, 245, 249, 0.68)';
        ctx.beginPath();
        ctx.arc(chBase.x + 0.5, chBase.y - 30, 3.2, 0, Math.PI * 2);
        ctx.arc(chBase.x + 3.8, chBase.y - 36, 4.4, 0, Math.PI * 2);
        ctx.arc(chBase.x + 7.2, chBase.y - 42, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6. Distinct Roof Shapes & Layered Pixel-Art Shingles (generous overhanging eaves)
    const eaveOver = 7.5;
    const eaveLeft = { x: left.x - eaveOver, y: left.y - eaveBase + 3.5 };
    const eaveBot = { x: bottom.x, y: bottom.y - eaveBase + 5.5 };
    const eaveRight = { x: right.x + eaveOver, y: right.y - eaveBase + 3.5 };
    const eaveTop = { x: top.x, y: top.y - eaveBase - 1 };

    const isHipped = roofStyle === 'hip_manor' || roofStyle === 'villa_cupola';
    const hipInset = roofStyle === 'villa_cupola' ? 0.24 : 0.18;

    const rawRidgeBack = {
      x: (eaveLeft.x + eaveTop.x) / 2,
      y: (eaveLeft.y + eaveTop.y) / 2 - roofH,
    };
    const rawRidgeFront = {
      x: (eaveBot.x + eaveRight.x) / 2,
      y: (eaveBot.y + eaveRight.y) / 2 - roofH,
    };

    const ridgeBack = isHipped ? lerpPt(rawRidgeBack, rawRidgeFront, hipInset) : rawRidgeBack;
    const ridgeFront = isHipped ? lerpPt(rawRidgeBack, rawRidgeFront, 1 - hipInset) : rawRidgeFront;

    // Back-top roof slope
    ctx.fillStyle = roofDarkColor;
    ctx.beginPath();
    ctx.moveTo(eaveTop.x, eaveTop.y);
    ctx.lineTo(eaveRight.x, eaveRight.y);
    ctx.lineTo(ridgeFront.x, ridgeFront.y);
    ctx.lineTo(ridgeBack.x, ridgeBack.y);
    ctx.closePath();
    ctx.fill();

    if (isHipped) {
      // Hipped right roof slope (instead of open gable triangle)
      const hipRightGrad = ctx.createLinearGradient(ridgeFront.x, ridgeFront.y, eaveRight.x, eaveRight.y);
      hipRightGrad.addColorStop(0, roofLightColor);
      hipRightGrad.addColorStop(1, roofDarkColor);
      ctx.fillStyle = hipRightGrad;
      ctx.beginPath();
      ctx.moveTo(eaveBot.x, eaveBot.y);
      ctx.lineTo(eaveRight.x, eaveRight.y);
      ctx.lineTo(ridgeFront.x, ridgeFront.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Subtle shingle lines on right hip
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.20)';
      ctx.lineWidth = 1;
      for (const hr of [0.35, 0.65]) {
        const hp0 = lerpPt(ridgeFront, eaveBot, hr);
        const hp1 = lerpPt(ridgeFront, eaveRight, hr);
        ctx.beginPath();
        ctx.moveTo(hp0.x, hp0.y);
        ctx.lineTo(hp1.x, hp1.y);
        ctx.stroke();
      }
    } else {
      // Right Gable Triangle Wall (eaveBot -> eaveRight -> ridgeFront)
      ctx.fillStyle = roofGableColor;
      ctx.beginPath();
      ctx.moveTo(bottom.x, bottom.y - eaveBase + 1);
      ctx.lineTo(right.x, right.y - eaveBase);
      ctx.lineTo(ridgeFront.x, ridgeFront.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Decorative Louvered Attic Vent / Medallion inside Gable Triangle
      const gableCx = (bottom.x + right.x + ridgeFront.x) / 3;
      const gableCy = (bottom.y - eaveBase + right.y - eaveBase + ridgeFront.y) / 3;
      if (roofStyle === 'boutique_mansard') {
        ctx.fillStyle = '#fdf2f8';
        ctx.strokeStyle = '#db2777';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(gableCx, gableCy, 4.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = trimColor;
        ctx.beginPath();
        ctx.arc(gableCx, gableCy, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(gableCx - 2, gableCy - 1, 4, 0.9);
        ctx.fillRect(gableCx - 2, gableCy + 0.8, 4, 0.9);
      }
    }

    // Front-Left Sunlit Roof Slope
    const roofGrad = ctx.createLinearGradient(ridgeBack.x, ridgeBack.y, eaveBot.x, eaveBot.y);
    if (roofStyle === 'conservatory') {
      roofGrad.addColorStop(0, '#bbf7d0');
      roofGrad.addColorStop(0.5, '#86efac');
      roofGrad.addColorStop(1, '#22c55e');
    } else {
      roofGrad.addColorStop(0, roofLightColor);
      roofGrad.addColorStop(1, roofDarkColor);
    }
    ctx.fillStyle = roofGrad;
    ctx.beginPath();
    ctx.moveTo(eaveLeft.x, eaveLeft.y);
    ctx.lineTo(eaveBot.x, eaveBot.y);
    ctx.lineTo(ridgeFront.x, ridgeFront.y);
    ctx.lineTo(ridgeBack.x, ridgeBack.y);
    ctx.closePath();
    ctx.fill();

    // Style-specific roof surface texture
    if (roofStyle === 'terracotta_barrel') {
      // Curved barrel-tile ribs running ridge -> eave + scalloped horizontal overlaps
      ctx.strokeStyle = 'rgba(124, 45, 18, 0.42)';
      ctx.lineWidth = 1.2;
      for (let c = 0.1; c <= 0.92; c += 0.1) {
        const tPt = lerpPt(ridgeBack, ridgeFront, c);
        const bPt = lerpPt(eaveLeft, eaveBot, c);
        ctx.beginPath();
        ctx.moveTo(tPt.x, tPt.y);
        ctx.lineTo(bPt.x, bPt.y);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(254, 215, 170, 0.35)';
      ctx.lineWidth = 1;
      for (let r = 0.25; r <= 0.78; r += 0.26) {
        const p0 = lerpPt(ridgeBack, eaveLeft, r);
        const p1 = lerpPt(ridgeFront, eaveBot, r);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    } else if (roofStyle === 'conservatory') {
      // Botanical skylight glass panes + climbing blooming vine along eave
      const g0 = lerpPt(ridgeBack, eaveLeft, 0.18);
      const g1 = lerpPt(ridgeFront, eaveBot, 0.18);
      const g2 = lerpPt(ridgeFront, eaveBot, 0.78);
      const g3 = lerpPt(ridgeBack, eaveLeft, 0.78);
      const skyGrad = ctx.createLinearGradient(g0.x, g0.y, g2.x, g2.y);
      skyGrad.addColorStop(0, '#e0f2fe');
      skyGrad.addColorStop(1, '#38bdf8');
      ctx.fillStyle = skyGrad;
      ctx.beginPath();
      ctx.moveTo(lerpPt(g0, g1, 0.12).x, lerpPt(g0, g1, 0.12).y);
      ctx.lineTo(lerpPt(g0, g1, 0.88).x, lerpPt(g0, g1, 0.88).y);
      ctx.lineTo(lerpPt(g3, g2, 0.88).x, lerpPt(g3, g2, 0.88).y);
      ctx.lineTo(lerpPt(g3, g2, 0.12).x, lerpPt(g3, g2, 0.12).y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Glass ribs
      for (const rt of [0.37, 0.63]) {
        const rTop = lerpPt(g0, g1, rt);
        const rBot = lerpPt(g3, g2, rt);
        ctx.beginPath();
        ctx.moveTo(rTop.x, rTop.y);
        ctx.lineTo(rBot.x, rBot.y);
        ctx.stroke();
      }
      // Blooming pink/yellow climbing flowers along sunlit eave corner
      for (const [vt, col] of [[0.14, '#ec4899'], [0.22, '#facc15'], [0.80, '#f43f5e'], [0.88, '#facc15']] as const) {
        const vp = lerpPt(eaveLeft, eaveBot, vt, -1);
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(vp.x, vp.y, 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(vp.x, vp.y - 0.5, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Crisp Layered Roof Shingle Courses with subtle staggered shingle notches
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.lineWidth = 1.1;
      for (let r = 0.2; r <= 0.82; r += 0.2) {
        const p0 = lerpPt(ridgeBack, eaveLeft, r);
        const p1 = lerpPt(ridgeFront, eaveBot, r);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        // Staggered shingle teeth ticks
        const tickOffset = Math.round(r * 10) % 2 === 0 ? 0.08 : 0.16;
        for (let st = tickOffset; st < 0.92; st += 0.16) {
          const sp = lerpPt(p0, p1, st);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
          ctx.fillRect(sp.x, sp.y - 2.2, 2.2, 1.4);
        }
      }
    }

    // French Mansard Ornamental Cresting (Boutique)
    if (roofStyle === 'boutique_mansard') {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.4;
      for (let rt = 0.12; rt <= 0.88; rt += 0.15) {
        const rp = lerpPt(ridgeBack, ridgeFront, rt);
        ctx.beginPath();
        ctx.moveTo(rp.x, rp.y);
        ctx.lineTo(rp.x, rp.y - 4);
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(rp.x - 0.8, rp.y - 5, 1.6, 1.6);
      }
    }

    // Blacksmith Raised Forge Monitor Clerestory Vent along Roof Ridge
    if (roofStyle === 'forge_monitor') {
      const mB = lerpPt(ridgeBack, ridgeFront, 0.24, -8);
      const mF = lerpPt(ridgeBack, ridgeFront, 0.76, -8);
      const bB = lerpPt(ridgeBack, ridgeFront, 0.24, 1);
      const bF = lerpPt(ridgeBack, ridgeFront, 0.76, 1);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(bB.x, bB.y);
      ctx.lineTo(bF.x, bF.y);
      ctx.lineTo(mF.x, mF.y + 4);
      ctx.lineTo(mB.x, mB.y + 4);
      ctx.closePath();
      ctx.fill();
      // Warm glowing forge vent slats inside monitor
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lerpPt(bB, bF, 0.15, -2.5).x, lerpPt(bB, bF, 0.15, -2.5).y);
      ctx.lineTo(lerpPt(bB, bF, 0.85, -2.5).x, lerpPt(bB, bF, 0.85, -2.5).y);
      ctx.stroke();
      // Monitor cap roof
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(mB.x - 3, mB.y + 4);
      ctx.lineTo(mF.x + 3, mF.y + 4);
      ctx.lineTo(mF.x, mF.y);
      ctx.lineTo(mB.x, mB.y);
      ctx.closePath();
      ctx.fill();
    }

    // Subtle natural woodland moss cushions nestled cleanly on roof shingle slopes
    if (roofStyle === 'gable_shingle' || roofStyle === 'hip_manor' || roofStyle === 'terracotta_barrel') {
      for (const [rt, st, rad] of [
        [0.18, 0.68, 3.2],
        [0.44, 0.78, 2.5],
        [0.82, 0.74, 2.8],
      ] as const) {
        const rPt = lerpPt(ridgeBack, ridgeFront, rt);
        const ePt = lerpPt(eaveLeft, eaveBot, rt);
        const mp = lerpPt(rPt, ePt, st);
        ctx.fillStyle = 'rgba(77, 124, 15, 0.65)';
        ctx.beginPath();
        ctx.ellipse(mp.x, mp.y, rad, rad * 0.55, -0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Overhang Eaves Fascia Bargeboards, Exposed Rafter Tails & Timber Ridge Cap Beam
    if (signType === 'none') {
      // Exposed rustic cedar rafter tails & subtle copper rainwater downspout along left edge
      ctx.strokeStyle = '#3f1d0b';
      ctx.lineWidth = 1.6;
      for (let rt = 0.1; rt <= 0.92; rt += 0.16) {
        const ep = lerpPt(eaveLeft, eaveBot, rt);
        ctx.beginPath();
        ctx.moveTo(ep.x, ep.y + 0.8);
        ctx.lineTo(ep.x + 2.5, ep.y + 3.2);
        ctx.stroke();
      }
      // Subtle weathered copper downspout running to corner rain barrel
      ctx.strokeStyle = '#52525b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(eaveLeft.x + 4, eaveLeft.y + 1);
      ctx.lineTo(left.x + 2.5, left.y - 10);
      ctx.stroke();
    }

    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(eaveLeft.x, eaveLeft.y);
    ctx.lineTo(eaveBot.x, eaveBot.y);
    ctx.lineTo(ridgeFront.x, ridgeFront.y);
    ctx.lineTo(eaveRight.x, eaveRight.y);
    ctx.stroke();

    ctx.strokeStyle = signType === 'none' ? 'rgba(214, 211, 209, 0.36)' : 'rgba(254, 243, 199, 0.48)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(ridgeBack.x, ridgeBack.y);
    ctx.lineTo(ridgeFront.x, ridgeFront.y);
    ctx.stroke();

    // Carved Woodland Ridge Cap Posts at Roof Ends (for gable & hip roofs without cupola)
    if (roofStyle !== 'villa_cupola' && roofStyle !== 'forge_monitor') {
      for (const rp of [ridgeBack, ridgeFront]) {
        ctx.fillStyle = trimColor;
        ctx.fillRect(rp.x - 1.5, rp.y - 4.2, 3.0, 4.8);
        if (signType === 'none') {
          // Natural carved cedar cap instead of bright yellow ball
          ctx.fillStyle = '#78350f';
          ctx.beginPath();
          ctx.moveTo(rp.x - 2.3, rp.y - 4.0);
          ctx.lineTo(rp.x, rp.y - 7.2);
          ctx.lineTo(rp.x + 2.3, rp.y - 4.0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(rp.x, rp.y - 5.2, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Roof Dormers / Grand Villa Cupola
    if (roofStyle === 'villa_cupola') {
      // Twin 3D-cheek dormers flanking central cupola turret
      for (const dt of [0.27, 0.73]) {
        const dm = lerpPt(lerpPt(ridgeBack, ridgeFront, dt), lerpPt(eaveLeft, eaveBot, dt), 0.48);
        // Side cheek depth
        ctx.fillStyle = upperRightColor;
        ctx.beginPath();
        ctx.moveTo(dm.x + 5.5, dm.y - 8);
        ctx.lineTo(dm.x + 9.5, dm.y - 10);
        ctx.lineTo(dm.x + 9.5, dm.y);
        ctx.lineTo(dm.x + 5.5, dm.y + 2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = upperLeftColor;
        ctx.fillRect(dm.x - 6.5, dm.y - 8, 12.5, 10);
        ctx.fillStyle = roofDarkColor;
        ctx.beginPath();
        ctx.moveTo(dm.x - 8.5, dm.y - 8);
        ctx.lineTo(dm.x, dm.y - 15);
        ctx.lineTo(dm.x + 8.5, dm.y - 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = signType === 'none' ? '#334155' : '#fef08a';
        ctx.fillRect(dm.x - 3.5, dm.y - 6, 6.5, 6);
        ctx.fillStyle = trimColor;
        ctx.fillRect(dm.x - 0.5, dm.y - 6, 0.9, 6);
      }
      // Central Cupola Lantern Turret + Copper Spire Finial
      const cup = lerpPt(ridgeBack, ridgeFront, 0.5);
      ctx.fillStyle = upperRightColor;
      ctx.fillRect(cup.x + 4, cup.y - 14, 5.5, 15);
      ctx.fillStyle = upperLeftColor;
      ctx.fillRect(cup.x - 8.5, cup.y - 14, 13.5, 15);
      ctx.fillStyle = signType === 'none' ? '#334155' : '#fef08a';
      ctx.fillRect(cup.x - 6, cup.y - 11, 4.5, 7);
      ctx.fillRect(cup.x + 0.5, cup.y - 11, 4.5, 7);
      ctx.fillStyle = roofDarkColor;
      ctx.beginPath();
      ctx.moveTo(cup.x - 11, cup.y - 14);
      ctx.lineTo(cup.x, cup.y - 25);
      ctx.lineTo(cup.x + 11, cup.y - 14);
      ctx.closePath();
      ctx.fill();
      // Weathered copper weathervane spire
      ctx.fillStyle = signType === 'none' ? '#0f766e' : '#fbbf24';
      ctx.fillRect(cup.x - 1, cup.y - 30, 2, 6);
      ctx.fillRect(cup.x - 2.5, cup.y - 29, 5, 1.2);
    } else if (hasDormer) {
      const dm = lerpPt(lerpPt(ridgeBack, ridgeFront, 0.5), lerpPt(eaveLeft, eaveBot, 0.5), 0.45);
      // Side dormer cheek for authentic 3D projection
      ctx.fillStyle = upperRightColor;
      ctx.beginPath();
      ctx.moveTo(dm.x + 6, dm.y - 9);
      ctx.lineTo(dm.x + 11, dm.y - 11.5);
      ctx.lineTo(dm.x + 11, dm.y + 1);
      ctx.lineTo(dm.x + 6, dm.y + 3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = upperLeftColor;
      ctx.fillRect(dm.x - 8, dm.y - 9, 14.5, 12);
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(dm.x - 8, dm.y - 9, 14.5, 12);
      ctx.fillStyle = roofDarkColor;
      ctx.beginPath();
      ctx.moveTo(dm.x - 10, dm.y - 9);
      ctx.lineTo(dm.x - 0.5, dm.y - 17);
      ctx.lineTo(dm.x + 9, dm.y - 9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = signType === 'none' ? '#334155' : '#fef08a';
      ctx.fillRect(dm.x - 4.8, dm.y - 7, 8.5, 7);
      // Tiny window mullion & dormer flower sill
      ctx.fillStyle = trimColor;
      ctx.fillRect(dm.x - 0.9, dm.y - 7, 1, 7);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(dm.x - 4.5, dm.y + 0.8, 7.5, 1.8);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(dm.x - 3, dm.y + 0.8, 1.8, 1.5);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(dm.x + 0.5, dm.y + 0.8, 1.8, 1.5);
    }

    // 7. Porch Wall Lantern Sconce (all houses & shops matching WorldAtmosphereSystem.getBuildingLightAnchors)
    if (hasPorchSconce && doorSide === 'left') {
      const sconcePos = lerpPt(left, bottom, 0.49, -(plinthH + 25));
      // Wrought iron wall arm & cap
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(sconcePos.x - 2, sconcePos.y - 4, 4, 6);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(sconcePos.x - 2.5, sconcePos.y - 4.5, 5, 1.2);
      // Glowing glass lantern core
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(sconcePos.x - 1.2, sconcePos.y - 2, 2.4, 3);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(sconcePos.x - 0.6, sconcePos.y - 1.4, 1.2, 1.6);
    }

    // 8. Hanging Shop Signboard near front corner
    if (signType !== 'none') {
      const sp = lerpPt(left, bottom, 0.88, -(wallH - 9));
      // Wrought-iron hanging bracket & chain hooks
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sp.x - 8, sp.y - 3, 16, 2);
      ctx.fillRect(sp.x - 4, sp.y - 1, 1.5, 2);
      ctx.fillRect(sp.x + 2.5, sp.y - 1, 1.5, 2);
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(sp.x - 6.5, sp.y, 13, 10.5, 2);
      ctx.fill();
      ctx.stroke();

      if (signType === 'bakery') {
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y + 5.2, 4.2, 2.3, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(sp.x - 1.5, sp.y + 4.4, 3, 1);
      } else if (signType === 'general') {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(sp.x, sp.y + 5.2, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(sp.x - 0.8, sp.y + 3.6, 1.6, 3.2);
      } else if (signType === 'grocery') {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(sp.x - 1.6, sp.y + 5.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.arc(sp.x + 2, sp.y + 5.2, 2.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (signType === 'blacksmith') {
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sp.x - 3, sp.y + 7.2);
        ctx.lineTo(sp.x + 3, sp.y + 3.2);
        ctx.stroke();
        ctx.fillStyle = '#475569';
        ctx.fillRect(sp.x + 1, sp.y + 2, 3.5, 2.5);
      } else if (signType === 'florist') {
        ctx.fillStyle = '#ec4899';
        ctx.beginPath();
        ctx.arc(sp.x, sp.y + 5.2, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(sp.x - 0.9, sp.y + 4.3, 1.8, 1.8);
      } else if (signType === 'clothing') {
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(sp.x - 3.6, sp.y + 3.6);
        ctx.lineTo(sp.x, sp.y + 1.8);
        ctx.lineTo(sp.x + 3.6, sp.y + 3.6);
        ctx.stroke();
        ctx.fillStyle = '#db2777';
        ctx.beginPath();
        ctx.moveTo(sp.x - 2.2, sp.y + 3.6);
        ctx.lineTo(sp.x + 2.2, sp.y + 3.6);
        ctx.lineTo(sp.x + 3.4, sp.y + 8.6);
        ctx.lineTo(sp.x - 3.4, sp.y + 8.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fbcfe8';
        ctx.fillRect(sp.x - 1.2, sp.y + 4.8, 2.4, 1);
      } else if (signType === 'town_hall') {
        // Golden civic crest & tower bell emblem
        ctx.fillStyle = '#b45309';
        ctx.fillRect(sp.x - 3.5, sp.y + 2.5, 7, 1.2);
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(sp.x - 2.8, sp.y + 7.5);
        ctx.lineTo(sp.x + 2.8, sp.y + 7.5);
        ctx.lineTo(sp.x + 1.8, sp.y + 3.7);
        ctx.lineTo(sp.x - 1.8, sp.y + 3.7);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(sp.x - 0.8, sp.y + 7.5, 1.6, 1.5);
      } else if (signType === 'inn') {
        // Cozy Inn golden key & warm amber mug emblem
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.arc(sp.x - 2, sp.y + 5.2, 2.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(sp.x - 2.7, sp.y + 4.5, 1.4, 1.4);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(sp.x - 0.2, sp.y + 4.6, 4.4, 1.4);
        ctx.fillRect(sp.x + 2.5, sp.y + 5.6, 1.4, 1.8);
      }
    }

    return canvas;
  }

  // 12A. Cozy Woodland Cedar & Stone Cottage (2x2 Isometric Building - Natural Forest Palette)
  private static createHouseSprite(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('bld_house_small')) return;
    const canvas = this.drawIsoBuildingCanvas({
      canvasW: 176,
      canvasH: 204,
      baseCenterY: 158,
      tileW: 2,
      tileH: 2,
      wallH: 56,
      roofH: 44,
      wallLeftColor: '#a86b3a',
      wallRightColor: '#7d4b23',
      roofLightColor: '#8b4528',
      roofDarkColor: '#5e2c18',
      roofGableColor: '#986336',
      trimColor: '#3f1d0b',
      doorSide: 'left',
      hasFlowerBoxes: true,
      hasDormer: true,
      hasPorch: true,
      hasTimberBeams: true,
      chimneySide: 'back',
      chimneyStyle: 'stone',
      roofStyle: 'gable_shingle',
      wallStyle: 'log_timber',
      hasPorchSconce: true,
      footprintScale: 0.94,
    });
    textures.addCanvas('bld_house_small', canvas);
    textures.addCanvas('obj_house_small', canvas);
  }

  // 12B. Woodland Oak & Stone Manor (3x2 Two-Story Medium House - Grounded Earthy Tudor)
  private static createMediumHouseSprite(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('bld_house_medium')) return;
    const canvas = this.drawIsoBuildingCanvas({
      canvasW: 224,
      canvasH: 244,
      baseCenterY: 186,
      tileW: 3,
      tileH: 2,
      wallH: 54,
      upperH: 36,
      roofH: 46,
      wallLeftColor: '#8f552d',
      wallRightColor: '#693c1e',
      upperLeftColor: '#f3ead6',
      upperRightColor: '#d9cbb0',
      roofLightColor: '#7d3426',
      roofDarkColor: '#531f16',
      roofGableColor: '#d9cbb0',
      trimColor: '#3d1c0a',
      doorSide: 'left',
      hasFlowerBoxes: true,
      hasDormer: true,
      hasPorch: true,
      hasTimberBeams: true,
      chimneySide: 'back',
      chimneyStyle: 'stone',
      roofStyle: 'hip_manor',
      wallStyle: 'tudor_brick',
      hasPorchSconce: true,
      footprintScale: 0.94,
    });
    textures.addCanvas('bld_house_medium', canvas);
    textures.addCanvas('obj_house_medium', canvas);
  }

  // 12C. Grand Forest Stone & Timber Villa (3x3 Large Two-Story Villa - Weathered Limestone & Slate)
  private static createLargeHouseSprite(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('bld_house_large')) return;
    const canvas = this.drawIsoBuildingCanvas({
      canvasW: 264,
      canvasH: 276,
      baseCenterY: 208,
      tileW: 3,
      tileH: 3,
      wallH: 58,
      upperH: 40,
      roofH: 52,
      wallLeftColor: '#d4cec2',
      wallRightColor: '#afa799',
      upperLeftColor: '#f4edd9',
      upperRightColor: '#ddd2b6',
      roofLightColor: '#39575c',
      roofDarkColor: '#253b40',
      roofGableColor: '#ddd2b6',
      trimColor: '#3f220f',
      doorSide: 'left',
      hasFlowerBoxes: true,
      hasDormer: true,
      hasPorch: true,
      hasTimberBeams: true,
      chimneySide: 'back',
      chimneyStyle: 'stone',
      roofStyle: 'villa_cupola',
      wallStyle: 'dressed_stone',
      hasPorchSconce: true,
      footprintScale: 0.95,
    });
    textures.addCanvas('bld_house_large', canvas);
    textures.addCanvas('obj_house_large', canvas);
  }

  // 13. Auto-Connected Isometric Wooden Fence Suite (16 neighbor bitmasks + braced variants)
  // Bitmask: NW=1 (tx-1,ty), NE=2 (tx,ty-1), SE=4 (tx+1,ty), SW=8 (tx,ty+1)
  private static createFenceSprite(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('obj_fence_wood_m5')) return;

    // 64x56 canvas centered on tile diamond at (32, 38) -> originY = 38 / 56
    const drawFenceCanvas = (mask: number, braced: boolean) => {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 56;
      const ctx = canvas.getContext('2d')!;

      const midX = 32;
      const midY = 38;
      const endpoints = {
        nw: { x: 16, y: 30 },
        ne: { x: 48, y: 30 },
        se: { x: 48, y: 46 },
        sw: { x: 16, y: 46 },
      };

      const hasNW = (mask & 1) !== 0;
      const hasNE = (mask & 2) !== 0;
      const hasSE = (mask & 4) !== 0;
      const hasSW = (mask & 8) !== 0;

      // Ground contact shadows along active isometric arms
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.30)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      const drawShadowArm = (ex: number, ey: number) => {
        ctx.beginPath();
        ctx.moveTo(midX, midY + 2);
        ctx.lineTo(ex, ey + 2);
        ctx.stroke();
      };
      if (hasNW) drawShadowArm(endpoints.nw.x, endpoints.nw.y);
      if (hasNE) drawShadowArm(endpoints.ne.x, endpoints.ne.y);
      if (hasSE) drawShadowArm(endpoints.se.x, endpoints.se.y);
      if (hasSW) drawShadowArm(endpoints.sw.x, endpoints.sw.y);
      if (!hasNW && !hasNE && !hasSE && !hasSW) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
        ctx.beginPath();
        ctx.ellipse(midX, midY + 2, 7, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const drawPost = (px: number, py: number, height: number, width = 5, warmLit = true) => {
        const halfW = Math.floor(width / 2);
        // Dark timber post outline & shaded right face
        ctx.fillStyle = '#451a03';
        ctx.fillRect(px - halfW - 0.5, py - height, width + 1, height);
        ctx.fillStyle = '#5c2808';
        ctx.fillRect(px - halfW, py - height, width, height);
        // Sunlit left plank face & wood grain tick
        ctx.fillStyle = warmLit ? '#854d0e' : '#9a5b13';
        ctx.fillRect(px - halfW, py - height, Math.max(2, width - 2), height);
        ctx.fillStyle = 'rgba(28, 25, 23, 0.35)';
        ctx.fillRect(px - halfW + 1, py - height + 4, 1, Math.max(2, height - 8));
        // Pyramidal beveled post cap
        ctx.fillStyle = '#b45309';
        ctx.fillRect(px - halfW - 1, py - height - 2, width + 2, 3);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(px - halfW - 1, py - height - 2, width, 1.2);
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(px - halfW, py - height - 3, Math.max(2, width - 2), 1);
        // Tiny mossy grass tuft at post footing
        ctx.fillStyle = '#65a30d';
        ctx.fillRect(px - halfW - 1, py - 1, 2, 1.5);
      };

      const drawArmRails = (sx: number, sy: number, ex: number, ey: number) => {
        const drawRail = (offsetY: number, thickness: number, color: string, highlight: string) => {
          ctx.strokeStyle = 'rgba(28, 25, 23, 0.45)';
          ctx.lineWidth = thickness + 1.2;
          ctx.lineCap = 'butt';
          ctx.beginPath();
          ctx.moveTo(sx, sy - offsetY + 0.5);
          ctx.lineTo(ex, ey - offsetY + 0.5);
          ctx.stroke();

          ctx.strokeStyle = color;
          ctx.lineWidth = thickness;
          ctx.beginPath();
          ctx.moveTo(sx, sy - offsetY);
          ctx.lineTo(ex, ey - offsetY);
          ctx.stroke();

          ctx.strokeStyle = highlight;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(sx, sy - offsetY - thickness / 2);
          ctx.lineTo(ex, ey - offsetY - thickness / 2);
          ctx.stroke();

          // Forged iron nail dots near rail joints
          ctx.fillStyle = '#1e293b';
          const n1x = sx + (ex - sx) * 0.16;
          const n1y = sy + (ey - sy) * 0.16 - offsetY;
          const n2x = sx + (ex - sx) * 0.84;
          const n2y = sy + (ey - sy) * 0.84 - offsetY;
          ctx.fillRect(n1x - 0.8, n1y - 0.8, 1.5, 1.5);
          ctx.fillRect(n2x - 0.8, n2y - 0.8, 1.5, 1.5);
        };

        drawRail(6, 3.5, '#78350f', '#b45309');
        drawRail(13, 3.5, '#92400e', '#d97706');

        if (braced) {
          ctx.strokeStyle = '#b45309';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx + (ex - sx) * 0.18, sy + (ey - sy) * 0.18 - 12);
          ctx.lineTo(ex - (ex - sx) * 0.18, ey - (ey - sy) * 0.18 - 5);
          ctx.stroke();
        }
      };

      // Painters order depth: Back posts -> Back rails -> Center post -> Front rails -> Front posts
      if (hasNW) drawPost(endpoints.nw.x, endpoints.nw.y, 16, 4, true);
      if (hasNE) drawPost(endpoints.ne.x, endpoints.ne.y, 16, 4, false);

      if (hasNW) drawArmRails(endpoints.nw.x, endpoints.nw.y, midX, midY);
      if (hasNE) drawArmRails(endpoints.ne.x, endpoints.ne.y, midX, midY);

      drawPost(midX, midY, braced ? 20 : 18, braced ? 6 : 5, true);

      if (hasSE) drawArmRails(midX, midY, endpoints.se.x, endpoints.se.y);
      if (hasSW) drawArmRails(midX, midY, endpoints.sw.x, endpoints.sw.y);

      if (hasSE) drawPost(endpoints.se.x, endpoints.se.y, 16, 4, true);
      if (hasSW) drawPost(endpoints.sw.x, endpoints.sw.y, 16, 4, false);

      return canvas;
    };

    for (let mask = 0; mask < 16; mask++) {
      textures.addCanvas(`obj_fence_wood_m${mask}`, drawFenceCanvas(mask, false));
      textures.addCanvas(`obj_fence_wood_b_m${mask}`, drawFenceCanvas(mask, true));
    }

    // Legacy aliases for UI icons & fallbacks
    textures.addCanvas('obj_fence_wood_0', textures.get('obj_fence_wood_m5').getSourceImage() as HTMLCanvasElement);
    textures.addCanvas('obj_fence_wood_1', textures.get('obj_fence_wood_m10').getSourceImage() as HTMLCanvasElement);
    textures.addCanvas('obj_fence_wood_2', textures.get('obj_fence_wood_b_m5').getSourceImage() as HTMLCanvasElement);
    textures.addCanvas('obj_fence_wood_3', textures.get('obj_fence_wood_b_m10').getSourceImage() as HTMLCanvasElement);
    textures.addCanvas('bld_fence_wood', textures.get('obj_fence_wood_m5').getSourceImage() as HTMLCanvasElement);
    textures.addCanvas('obj_fence_wood', textures.get('obj_fence_wood_m5').getSourceImage() as HTMLCanvasElement);

    // Modular Fence Gate Post & Corner Post (16 neighbor bitmasks each, matching exact (32, 38) diamond alignment)
    const drawModularPostCanvas = (mask: number, variant: 'gate_post' | 'corner_post') => {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 56;
      const ctx = canvas.getContext('2d')!;
      const midX = 32;
      const midY = 38;
      const endpoints = {
        nw: { x: 16, y: 30 },
        ne: { x: 48, y: 30 },
        se: { x: 48, y: 46 },
        sw: { x: 16, y: 46 },
      };
      const hasNW = (mask & 1) !== 0;
      const hasNE = (mask & 2) !== 0;
      const hasSE = (mask & 4) !== 0;
      const hasSW = (mask & 8) !== 0;

      // Ground shadows
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(midX, midY + 2, 8.5, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();

      const drawRailArm = (sx: number, sy: number, ex: number, ey: number) => {
        for (const [oy, th, col, hl] of [
          [6, 3.5, '#78350f', '#b45309'],
          [13, 3.5, '#92400e', '#d97706'],
        ] as const) {
          ctx.strokeStyle = 'rgba(28, 25, 23, 0.45)';
          ctx.lineWidth = th + 1.2;
          ctx.beginPath();
          ctx.moveTo(sx, sy - oy + 0.5);
          ctx.lineTo(ex, ey - oy + 0.5);
          ctx.stroke();

          ctx.strokeStyle = col;
          ctx.lineWidth = th;
          ctx.beginPath();
          ctx.moveTo(sx, sy - oy);
          ctx.lineTo(ex, ey - oy);
          ctx.stroke();

          ctx.strokeStyle = hl;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(sx, sy - oy - th / 2);
          ctx.lineTo(ex, ey - oy - th / 2);
          ctx.stroke();
        }
        if (variant === 'corner_post') {
          // Diagonal timber corner knee brace
          ctx.strokeStyle = '#92400e';
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(sx + (ex - sx) * 0.25, sy + (ey - sy) * 0.25 - 12);
          ctx.lineTo(ex - (ex - sx) * 0.25, ey - (ey - sy) * 0.25 - 4);
          ctx.stroke();
        }
      };

      const drawSidePost = (px: number, py: number) => {
        ctx.fillStyle = '#451a03';
        ctx.fillRect(px - 2.5, py - 16, 5, 16);
        ctx.fillStyle = '#854d0e';
        ctx.fillRect(px - 2, py - 16, 3, 16);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(px - 2.5, py - 18, 5, 2);
      };

      if (hasNW) drawSidePost(endpoints.nw.x, endpoints.nw.y);
      if (hasNE) drawSidePost(endpoints.ne.x, endpoints.ne.y);
      if (hasNW) drawRailArm(endpoints.nw.x, endpoints.nw.y, midX, midY);
      if (hasNE) drawRailArm(endpoints.ne.x, endpoints.ne.y, midX, midY);

      // Center reinforced pillar
      const postW = variant === 'gate_post' ? 8 : 7;
      const postH = variant === 'gate_post' ? 24 : 21;
      const halfW = Math.floor(postW / 2);

      // Stone plinth footing
      ctx.fillStyle = '#475569';
      ctx.fillRect(midX - halfW - 1.5, midY - 4, postW + 3, 5);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(midX - halfW - 1.5, midY - 4, postW + 1, 1.5);

      // Heavy timber body
      ctx.fillStyle = '#3b1504';
      ctx.fillRect(midX - halfW - 0.6, midY - postH, postW + 1.2, postH - 2);
      ctx.fillStyle = '#5c2808';
      ctx.fillRect(midX - halfW, midY - postH, postW, postH - 2);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(midX - halfW, midY - postH, Math.max(3, postW - 3), postH - 2);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(midX - halfW + 1, midY - postH + 3, 1.4, postH - 7);

      if (variant === 'gate_post') {
        // Forged iron gate hinge strap & brass lantern-hook cap
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(midX - halfW - 1, midY - 16, postW + 2, 2.5);
        ctx.fillRect(midX - halfW - 1, midY - 8, postW + 2, 2.5);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(midX - halfW - 1.5, midY - postH - 3, postW + 3, 3.5);
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(midX - 2, midY - postH - 5, 4, 2.5);
      } else {
        // Iron corner band & carved acorn pyramid cap
        ctx.fillStyle = '#334155';
        ctx.fillRect(midX - halfW - 0.8, midY - 14, postW + 1.6, 2.0);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(midX - halfW - 1.5, midY - postH - 2.5, postW + 3, 3);
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(midX - halfW, midY - postH - 4, postW - 1, 2);
      }

      if (hasSE) drawRailArm(midX, midY, endpoints.se.x, endpoints.se.y);
      if (hasSW) drawRailArm(midX, midY, endpoints.sw.x, endpoints.sw.y);
      if (hasSE) drawSidePost(endpoints.se.x, endpoints.se.y);
      if (hasSW) drawSidePost(endpoints.sw.x, endpoints.sw.y);

      return canvas;
    };

    for (let mask = 0; mask < 16; mask++) {
      textures.addCanvas(`obj_fence_gate_post_m${mask}`, drawModularPostCanvas(mask, 'gate_post'));
      textures.addCanvas(`obj_fence_corner_post_m${mask}`, drawModularPostCanvas(mask, 'corner_post'));
    }
    textures.addCanvas('bld_fence_gate_post', textures.get('obj_fence_gate_post_m0').getSourceImage() as HTMLCanvasElement);
    textures.addCanvas('obj_fence_gate_post', textures.get('obj_fence_gate_post_m0').getSourceImage() as HTMLCanvasElement);
    textures.addCanvas('bld_fence_corner_post', textures.get('obj_fence_corner_post_m0').getSourceImage() as HTMLCanvasElement);
    textures.addCanvas('obj_fence_corner_post', textures.get('obj_fence_corner_post_m0').getSourceImage() as HTMLCanvasElement);

    // Modular Swing Fence Gate (Closed & Open states along NW-SE or NE-SW isometric axis)
    const drawFenceGateCanvas = (axis: 'nw_se' | 'ne_sw', isOpen: boolean) => {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 56;
      const ctx = canvas.getContext('2d')!;
      const p1 = axis === 'nw_se' ? { x: 16, y: 30 } : { x: 48, y: 30 };
      const p2 = axis === 'nw_se' ? { x: 48, y: 46 } : { x: 16, y: 46 };

      const drawHingePost = (px: number, py: number) => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
        ctx.beginPath();
        ctx.ellipse(px, py + 2, 5, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#3b1504';
        ctx.fillRect(px - 3, py - 21, 6, 21);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(px - 2.5, py - 21, 3.5, 21);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(px - 3.5, py - 23, 7, 2.5);
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(px - 2, py - 24, 4, 1.2);
        // Iron hinge collar
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(px - 3.2, py - 15, 6.4, 2);
        ctx.fillRect(px - 3.2, py - 7, 6.4, 2);
      };

      const drawGateLeaf = (sx: number, sy: number, ex: number, ey: number) => {
        // Gate leaf shadow
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sx, sy + 2);
        ctx.lineTo(ex, ey + 2);
        ctx.stroke();

        // Vertical pickets along leaf
        for (const t of [0.22, 0.41, 0.60, 0.79]) {
          const vx = sx + (ex - sx) * t;
          const vy = sy + (ey - sy) * t;
          ctx.fillStyle = '#451a03';
          ctx.fillRect(vx - 1.5, vy - 16, 3, 13);
          ctx.fillStyle = '#b45309';
          ctx.fillRect(vx - 1, vy - 16, 2, 13);
        }

        // Top & bottom iron-studded crossbars
        for (const [oy, col, hl] of [
          [5, '#78350f', '#b45309'],
          [14, '#92400e', '#d97706'],
        ] as const) {
          ctx.strokeStyle = '#3b1504';
          ctx.lineWidth = 4.2;
          ctx.beginPath();
          ctx.moveTo(sx, sy - oy);
          ctx.lineTo(ex, ey - oy);
          ctx.stroke();
          ctx.strokeStyle = col;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(sx, sy - oy);
          ctx.lineTo(ex, ey - oy);
          ctx.stroke();
          ctx.strokeStyle = hl;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(sx, sy - oy - 1.2);
          ctx.lineTo(ex, ey - oy - 1.2);
          ctx.stroke();
        }

        // Diagonal brace & brass latch handle
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx + (ex - sx) * 0.15, sy + (ey - sy) * 0.15 - 13);
        ctx.lineTo(ex - (ex - sx) * 0.15, ey - (ey - sy) * 0.15 - 5);
        ctx.stroke();

        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(ex - (ex - sx) * 0.18 - 1.5, ey - (ey - sy) * 0.18 - 11.5, 3, 2.5);
      };

      drawHingePost(p1.x, p1.y);
      if (!isOpen) {
        drawGateLeaf(p1.x, p1.y, p2.x, p2.y);
      } else {
        // Swing open 90 degrees inward toward back quadrant leaving the walkway clear
        const swingTarget =
          axis === 'nw_se'
            ? { x: p1.x + 14, y: p1.y - 8 }
            : { x: p1.x - 14, y: p1.y - 8 };
        drawGateLeaf(p1.x, p1.y, swingTarget.x, swingTarget.y);
      }
      drawHingePost(p2.x, p2.y);

      return canvas;
    };

    textures.addCanvas('obj_fence_gate_closed_nw_se', drawFenceGateCanvas('nw_se', false));
    textures.addCanvas('obj_fence_gate_closed_ne_sw', drawFenceGateCanvas('ne_sw', false));
    textures.addCanvas('obj_fence_gate_open_nw_se', drawFenceGateCanvas('nw_se', true));
    textures.addCanvas('obj_fence_gate_open_ne_sw', drawFenceGateCanvas('ne_sw', true));
    textures.addCanvas('bld_fence_gate', textures.get('obj_fence_gate_closed_nw_se').getSourceImage() as HTMLCanvasElement);
    textures.addCanvas('obj_fence_gate', textures.get('obj_fence_gate_closed_nw_se').getSourceImage() as HTMLCanvasElement);
  }

  // 14. Campfire (Lit & Unlit)
  private static createCampfireSprites(textures: Phaser.Textures.TextureManager) {
    const drawFacetedStoneRing = (ctx: CanvasRenderingContext2D) => {
      const stones = [
        [12, 28], [17, 32], [24, 34], [31, 32], [36, 28], [33, 24], [24, 22], [15, 24],
      ];
      for (const [sx, sy] of stones) {
        ctx.fillStyle = '#292524';
        ctx.beginPath();
        ctx.arc(sx, sy + 0.8, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#57534e';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#a8a29e';
        ctx.beginPath();
        ctx.arc(sx - 0.8, sy - 0.9, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawCrossedLogs = (ctx: CanvasRenderingContext2D) => {
      ctx.strokeStyle = '#3f1904';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(16, 24);
      ctx.lineTo(32, 32);
      ctx.moveTo(32, 24);
      ctx.lineTo(16, 32);
      ctx.stroke();

      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(16, 23.5);
      ctx.lineTo(32, 31.5);
      ctx.moveTo(32, 23.5);
      ctx.lineTo(16, 31.5);
      ctx.stroke();

      // Split heartwood ends
      ctx.fillStyle = '#d97706';
      ctx.fillRect(15, 23, 2, 2);
      ctx.fillRect(31, 31, 2, 2);
    };

    // Lit Campfire
    if (!textures.exists('bld_campfire_lit')) {
      const canvas = document.createElement('canvas');
      canvas.width = 48;
      canvas.height = 44;
      const ctx = canvas.getContext('2d')!;

      const glow = ctx.createRadialGradient(24, 28, 4, 24, 28, 22);
      glow.addColorStop(0, 'rgba(245, 158, 11, 0.48)');
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(24, 28, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      drawFacetedStoneRing(ctx);
      drawCrossedLogs(ctx);

      // Glowing ember coal bed
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(24, 28, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(24, 27.5, 3.6, 0, Math.PI * 2);
      ctx.fill();

      // Stylized dancing fire tongues + crisp ember sparks
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(18, 27);
      ctx.quadraticCurveTo(23, 11, 22, 7);
      ctx.quadraticCurveTo(25, 15, 28, 11);
      ctx.quadraticCurveTo(31, 18, 30, 27);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(21, 26);
      ctx.quadraticCurveTo(24, 15, 23, 12);
      ctx.quadraticCurveTo(26, 19, 27, 26);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(23.5, 20, 1.5, 4);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(20, 12, 1.5, 1.5);
      ctx.fillRect(27, 9, 1.5, 1.5);

      textures.addCanvas('bld_campfire_lit', canvas);
      textures.addCanvas('bld_campfire', canvas);
      textures.addCanvas('obj_campfire', canvas);
      textures.addCanvas('obj_campfire_lit', canvas);
    }

    // Unlit Campfire
    if (!textures.exists('bld_campfire_off')) {
      const canvas = document.createElement('canvas');
      canvas.width = 48;
      canvas.height = 44;
      const ctx = canvas.getContext('2d')!;

      drawFacetedStoneRing(ctx);
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.arc(24, 28, 6, 0, Math.PI * 2);
      ctx.fill();
      drawCrossedLogs(ctx);

      textures.addCanvas('bld_campfire_off', canvas);
    }
  }

  // 15. Sturdy Isometric Cedar Storage Chest (44x40)
  private static createStorageBoxSprite(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('bld_storage_box')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 44;
    canvas.height = 40;
    const ctx = canvas.getContext('2d')!;

    // SE Drop Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
    ctx.beginPath();
    ctx.ellipse(22.5, 34, 16.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Chest outer dark timber frame
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.roundRect(7, 13, 30, 21.5, 3);
    ctx.fill();

    // Sunlit slatted arched lid
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.roundRect(8, 14, 28, 9, [3, 3, 1, 1]);
    ctx.fill();
    ctx.fillStyle = '#d97706';
    ctx.fillRect(9, 14.8, 26, 2.5);
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(8, 18.5);
    ctx.lineTo(36, 18.5);
    ctx.stroke();

    // Cedar front plank panel
    ctx.fillStyle = '#92400e';
    ctx.fillRect(8.5, 23, 27, 10.5);
    ctx.strokeStyle = 'rgba(41, 37, 36, 0.42)';
    ctx.beginPath();
    ctx.moveTo(8.5, 28.5);
    ctx.lineTo(35.5, 28.5);
    ctx.stroke();

    // Forged iron corner straps & bright brass rivets
    ctx.fillStyle = '#334155';
    ctx.fillRect(8, 14, 4, 19.5);
    ctx.fillRect(32, 14, 4, 19.5);
    ctx.fillRect(8, 22, 28, 2.5);
    ctx.fillStyle = '#fbbf24';
    for (const [rx, ry] of [[9.5, 16], [9.5, 30], [33.5, 16], [33.5, 30]] as const) {
      ctx.fillRect(rx, ry, 1.4, 1.4);
    }

    // Ornate Brass Keyhole Clasp
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.roundRect(19, 20.5, 6, 7.5, 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(20, 21.5, 4, 1.2);
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(21.3, 24, 1.5, 2.5);

    textures.addCanvas('bld_storage_box', canvas);
    textures.addCanvas('obj_storage_box', canvas);
  }

  // 15B. House Ownership Plaque Signpost (40x52, base anchored to originY = 46/52)
  private static createHouseSignSprite(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('obj_house_sign')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 40;
    canvas.height = 52;
    const ctx = canvas.getContext('2d')!;

    // Soft ground contact shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
    ctx.beginPath();
    ctx.ellipse(20, 46.5, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cobblestone & moss footing
    ctx.fillStyle = '#44403c';
    ctx.beginPath();
    ctx.roundRect(13, 40.5, 14, 6, 2.5);
    ctx.fill();
    ctx.fillStyle = '#78716c';
    ctx.fillRect(14, 41.5, 12, 2.5);
    ctx.fillStyle = '#65a30d';
    ctx.fillRect(13.5, 44, 4, 2);
    ctx.fillRect(22.5, 43.5, 3.5, 2);

    // Chamfered walnut post with iron collar
    ctx.fillStyle = '#451a03';
    ctx.fillRect(17, 21, 6, 21);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(18, 22, 3, 19);
    ctx.fillStyle = '#334155';
    ctx.fillRect(17, 37, 6, 2);

    // Ornate golden-trimmed dark oak plaque board
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.roundRect(4, 7, 32, 18, 3);
    ctx.fill();

    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.roundRect(5.2, 8.2, 29.6, 15.6, 2.2);
    ctx.fill();

    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.roundRect(7, 10, 26, 12, 1.5);
    ctx.fill();

    // Small house emblem on left & engraved owner lines on right
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.moveTo(12, 12);
    ctx.lineTo(16, 15.5);
    ctx.lineTo(8, 15.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.fillRect(9.5, 15.5, 5, 4.5);

    ctx.fillStyle = '#451a03';
    ctx.fillRect(18, 13, 12, 1.8);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(18, 16.5, 9.5, 1.6);

    // Golden corner rivets & top finial
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(6, 9, 1.8, 1.8);
    ctx.fillRect(32.2, 9, 1.8, 1.8);
    ctx.fillRect(6, 21.2, 1.8, 1.8);
    ctx.fillRect(32.2, 21.2, 1.8, 1.8);
    ctx.fillRect(18, 4.5, 4, 3);

    textures.addCanvas('obj_house_sign', canvas);
    textures.addCanvas('bld_house_sign', canvas);
  }

  // 15C. Personal Wooden Mailbox with Pitched Roof & Postal Flag (44x56, originY = 48/56)
  private static createWoodenMailboxSprite(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('obj_wooden_mailbox')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 44;
    canvas.height = 56;
    const ctx = canvas.getContext('2d')!;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
    ctx.beginPath();
    ctx.ellipse(22, 48.5, 13.5, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stone & moss turf footing
    ctx.fillStyle = '#44403c';
    ctx.beginPath();
    ctx.roundRect(14, 42.5, 16, 6.5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#78716c';
    ctx.fillRect(15.5, 43.5, 13, 2.5);
    ctx.fillStyle = '#65a30d';
    ctx.fillRect(14.5, 46, 4.5, 2);
    ctx.fillRect(25, 45.5, 4, 2);

    // Carved oak post + diagonal brace
    ctx.fillStyle = '#451a03';
    ctx.fillRect(19, 24, 6, 20);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(20, 25, 3, 18);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(16, 25, 12, 3);
    ctx.fillStyle = '#334155';
    ctx.fillRect(19, 39, 6, 2);

    // Mailbox body (warm cedar box with isometric depth)
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.roundRect(9, 13, 26, 15, 2.5);
    ctx.fill();

    // Right side panel (shaded)
    ctx.fillStyle = '#78350f';
    ctx.fillRect(24, 15, 9.5, 12);
    // Front door panel (lit)
    ctx.fillStyle = '#b45309';
    ctx.fillRect(10.5, 15, 13.5, 12);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(11.5, 16, 11, 2);

    // Front brass mail slot + wooden pull latch
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(13, 18.5, 8.5, 2.2);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(12.5, 18, 9.5, 1);
    ctx.fillRect(16, 22.5, 2.5, 2.2);

    // Pitched cedar shingle roof
    ctx.fillStyle = '#431407';
    ctx.beginPath();
    ctx.moveTo(7, 15);
    ctx.lineTo(22, 6);
    ctx.lineTo(37, 15);
    ctx.lineTo(35, 17);
    ctx.lineTo(22, 9);
    ctx.lineTo(9, 17);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#9a3412';
    ctx.beginPath();
    ctx.moveTo(8, 14.5);
    ctx.lineTo(22, 6.8);
    ctx.lineTo(36, 14.5);
    ctx.lineTo(22, 10.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.moveTo(9, 14.2);
    ctx.lineTo(22, 7.6);
    ctx.lineTo(22, 10.2);
    ctx.closePath();
    ctx.fill();

    // Red postal flag raised on right side
    ctx.fillStyle = '#78350f';
    ctx.fillRect(32.5, 10.5, 1.8, 11);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(32.5, 9.5, 7, 4.2);
    ctx.fillStyle = '#fca5a5';
    ctx.fillRect(33.5, 10.2, 5, 1.2);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(32, 20.5, 2.8, 2.4);

    textures.addCanvas('obj_wooden_mailbox', canvas);
    textures.addCanvas('bld_wooden_mailbox', canvas);
  }

  // 15D. Floating New-Mail Envelope Badge (30x26) shown above owner mailbox when parcels await
  private static createMailboxMailBadgeSprite(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('obj_mailbox_mail_badge')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 30;
    canvas.height = 26;
    const ctx = canvas.getContext('2d')!;

    // Soft warm glow behind envelope
    const glow = ctx.createRadialGradient(15, 13, 2, 15, 13, 13);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 30, 26);

    // Outer dark ink border
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.roundRect(4, 5, 22, 16, 3);
    ctx.fill();

    // Golden frame
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(5, 6, 20, 14, 2.2);
    ctx.fill();

    // Cream envelope paper
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.roundRect(6.2, 7.2, 17.6, 11.6, 1.5);
    ctx.fill();

    // Flap V-lines
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(6.8, 7.8);
    ctx.lineTo(15, 14.2);
    ctx.lineTo(23.2, 7.8);
    ctx.stroke();

    // Crimson wax seal
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(15, 13.8, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fca5a5';
    ctx.fillRect(14.1, 12.6, 1.2, 1.2);

    textures.addCanvas('obj_mailbox_mail_badge', canvas);
  }

  // 16. Wrought-Iron Lantern Post with Ambient Warm Light Halo (base aligned to originY=0.9)
  private static createLanternSprite(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('bld_lantern')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 54;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.beginPath();
    ctx.ellipse(29, 57.5, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    const halo = ctx.createRadialGradient(27, 56, 2, 27, 56, 24);
    halo.addColorStop(0, 'rgba(251, 191, 36, 0.36)');
    halo.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(27, 56, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stepped stone & iron footing anchored flush at y=58 (0.9 * 64 = 57.6)
    ctx.fillStyle = '#44403c';
    ctx.fillRect(21.5, 54, 11, 4);
    ctx.fillStyle = '#78716c';
    ctx.fillRect(22.5, 52.5, 9, 2.5);
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(24, 50.5, 6, 2.5);

    // Fluted timber & iron post with sunlit left bevel
    ctx.fillStyle = '#334155';
    ctx.fillRect(25.2, 22, 3.6, 29);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(25.4, 23, 1.3, 27);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(24.5, 35, 5, 2);

    // Scrolled wrought-iron cross-bracket & top finial
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(21.5, 21, 15, 2.6);
    ctx.fillRect(32.5, 23.5, 1.8, 4);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(27.5, 28);
    ctx.quadraticCurveTo(31, 24, 32, 22.5);
    ctx.stroke();

    // Copper-Capped Multi-Pane Glass Lantern
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.moveTo(28.5, 28);
    ctx.lineTo(37.5, 28);
    ctx.lineTo(33, 25);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.roundRect(29, 28, 8, 12, 2);
    ctx.fill();

    // Glowing amber glass + pane mullions + filament
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(30.4, 29.8, 5.2, 8.4);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(31.5, 31.5, 3, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(32.2, 33, 1.6, 2);
    ctx.fillStyle = '#292524';
    ctx.fillRect(32.6, 29.8, 0.8, 8.4);

    textures.addCanvas('bld_lantern', canvas);
    textures.addCanvas('obj_lantern', canvas);
  }

  // 17. Vibrant Market Shop Stall (84x76)
  private static createShopStallSprite(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('obj_shop_stall')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 84;
    canvas.height = 76;
    const ctx = canvas.getContext('2d')!;

    // Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
    ctx.beginPath();
    ctx.ellipse(42, 66, 34, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Planked wooden counter + decorative burgundy cloth runner
    ctx.fillStyle = '#5c280b';
    ctx.fillRect(17, 42, 50, 22);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(19, 43, 46, 20);
    ctx.strokeStyle = 'rgba(41, 37, 36, 0.45)';
    ctx.lineWidth = 1;
    for (let px = 27; px <= 57; px += 10) {
      ctx.beginPath();
      ctx.moveTo(px, 44);
      ctx.lineTo(px, 63);
      ctx.stroke();
    }
    ctx.fillStyle = '#9f1239';
    ctx.fillRect(34, 44, 16, 15);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(34, 57, 16, 1.5);

    // Sunlit counter top plank
    ctx.fillStyle = '#b45309';
    ctx.fillRect(15, 39.5, 54, 5.5);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(15, 39.5, 54, 1.6);

    // Crates & Goods on Counter
    ctx.fillStyle = '#a16207';
    ctx.fillRect(19, 33.5, 14, 7.5);
    ctx.strokeStyle = '#713f12';
    ctx.strokeRect(19, 33.5, 14, 7.5);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(23, 33.5, 2.2, 0, Math.PI * 2);
    ctx.arc(27, 32.5, 2.2, 0, Math.PI * 2);
    ctx.arc(30.5, 34, 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Glass potion flasks + brass lantern jar
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(39, 32, 4, 7.5);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(40, 31, 2, 1.5);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(46, 32.5, 4, 7);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(54, 33, 6, 6.5);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(55, 34, 4, 4);

    // Corner Support Poles + diagonal timber knee-braces
    ctx.fillStyle = '#451a03';
    ctx.fillRect(16, 12, 3.2, 29);
    ctx.fillRect(64.8, 12, 3.2, 29);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(19, 29);
    ctx.lineTo(25, 24);
    ctx.moveTo(65, 29);
    ctx.lineTo(59, 24);
    ctx.stroke();

    // Cast awning shadow on poles
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.fillRect(16, 27, 52, 4);

    // Striped Canvas Awning (Burgundy & Cream)
    const stripes = ['#881337', '#fef08a', '#881337', '#fef08a', '#881337', '#fef08a', '#881337'];
    const sw = 56 / stripes.length;
    for (let i = 0; i < stripes.length; i++) {
      ctx.fillStyle = stripes[i];
      ctx.beginPath();
      ctx.moveTo(14 + i * sw, 14);
      ctx.lineTo(14 + (i + 1) * sw, 14);
      ctx.lineTo(16 + (i + 1) * sw, 28);
      ctx.lineTo(16 + i * sw, 28);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.arc(16 + i * sw + sw / 2, 28, sw / 2, 0, Math.PI);
      ctx.fill();
    }

    textures.addCanvas('obj_shop_stall', canvas);
  }

  // 18. Town Crafting Workbench & Anvil (68x56)
  private static createCraftingBenchSprite(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('obj_craft_bench')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 68;
    canvas.height = 56;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
    ctx.beginPath();
    ctx.ellipse(34, 46, 26, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mortised oak workbench frame & lower tool shelf
    ctx.fillStyle = '#451a03';
    ctx.fillRect(14, 30, 3, 16);
    ctx.fillRect(38, 30, 3, 16);
    ctx.fillStyle = '#5c280b';
    ctx.fillRect(15, 38, 25, 3);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(13, 30, 29, 7);
    // Sunlit benchtop with wood vise
    ctx.fillStyle = '#b45309';
    ctx.fillRect(11, 25, 34, 6);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(11, 25, 34, 1.5);
    ctx.fillStyle = '#334155';
    ctx.fillRect(14, 30, 5, 3.5);

    // Rolled blueprint & carpenter's saw/hammer on benchtop
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(14, 24, 9, 4);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(15, 25, 7, 2);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(27, 25.5);
    ctx.lineTo(36, 25.5);
    ctx.stroke();
    ctx.fillStyle = '#92400e';
    ctx.fillRect(36, 24.5, 4, 2.5);

    // Ringed oak tree stump + Heavy Sculpted Iron Anvil
    ctx.fillStyle = '#451a03';
    ctx.fillRect(44, 32, 14, 14);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(45.5, 32, 4, 13.5);
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.ellipse(51, 32.5, 7, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(41, 26);
    ctx.lineTo(59, 26);
    ctx.lineTo(56, 30);
    ctx.lineTo(44, 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#64748b';
    ctx.fillRect(43, 25.5, 13, 1.5);
    ctx.fillStyle = '#475569';
    ctx.fillRect(47, 30, 6, 3);
    ctx.fillRect(45, 33, 10, 2);

    textures.addCanvas('obj_craft_bench', canvas);
  }

  // 19. Carved Limestone Town Fountain (Tiered Rim, Mossy Base & Sparkling Jets)
  private static createFountainSprite(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('obj_town_fountain')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 76;
    canvas.height = 72;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.40)';
    ctx.beginPath();
    ctx.ellipse(40.5, 59.5, 32, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stone stepped base & outer masonry wall
    ctx.fillStyle = '#57534e';
    ctx.beginPath();
    ctx.ellipse(38, 50, 30, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78716c';
    ctx.beginPath();
    ctx.ellipse(38, 47, 29, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Radial stone block joint seams around basin wall
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.42)';
    ctx.lineWidth = 1;
    for (const bx of [18, 27, 38, 49, 58]) {
      ctx.beginPath();
      ctx.moveTo(bx, 50);
      ctx.lineTo(bx, 57);
      ctx.stroke();
    }

    // Subtle moss flecks along stone footing
    ctx.fillStyle = '#65a30d';
    ctx.fillRect(15, 53, 4, 2);
    ctx.fillRect(54, 54, 4, 2);
    ctx.fillRect(35, 58, 5, 1.8);

    // Chiseled limestone basin rim
    ctx.fillStyle = '#e7e5e4';
    ctx.beginPath();
    ctx.ellipse(38, 44.5, 26.5, 11.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a8a29e';
    ctx.beginPath();
    ctx.ellipse(38, 45.2, 24.5, 10.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shimmering turquoise water pool
    const poolGrad = ctx.createRadialGradient(38, 44, 2, 38, 45, 23);
    poolGrad.addColorStop(0, '#7dd3fc');
    poolGrad.addColorStop(0.65, '#06b6d4');
    poolGrad.addColorStop(1, '#0e7490');
    ctx.fillStyle = poolGrad;
    ctx.beginPath();
    ctx.ellipse(38, 45, 21.5, 8.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Center tiered pedestal & upper bowl
    ctx.fillStyle = '#57534e';
    ctx.fillRect(34, 26, 8, 19);
    ctx.fillStyle = '#a8a29e';
    ctx.fillRect(35, 27, 3, 17);
    ctx.fillStyle = '#78716c';
    ctx.beginPath();
    ctx.ellipse(38, 28.5, 13, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e7e5e4';
    ctx.beginPath();
    ctx.ellipse(38, 26.5, 12, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(38, 26.5, 8.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Top finial spire
    ctx.fillStyle = '#78716c';
    ctx.fillRect(36, 17, 4, 9);
    ctx.fillStyle = '#f5f5f4';
    ctx.beginPath();
    ctx.arc(38, 16, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Graceful water arcs & splash rings
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(38, 14);
    ctx.quadraticCurveTo(30, 12, 23, 41);
    ctx.moveTo(38, 14);
    ctx.quadraticCurveTo(46, 12, 53, 41);
    ctx.moveTo(32, 27);
    ctx.quadraticCurveTo(28, 34, 27, 44);
    ctx.moveTo(44, 27);
    ctx.quadraticCurveTo(48, 34, 49, 44);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(38, 45, 12.5, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(22, 40, 2, 1.5);
    ctx.fillRect(52, 40, 2, 1.5);
    ctx.fillRect(37, 11, 2, 1.5);

    textures.addCanvas('obj_town_fountain', canvas);
  }

  // 20. Water Environment Props (Water Lilies, Wetland Reeds, River Stones)
  private static createWaterEnvironmentSprites(textures: Phaser.Textures.TextureManager) {
    // 1. Water Lilypad Cluster with blooming lotus flower (36x24)
    if (!textures.exists('obj_lilypad')) {
      const canvas = document.createElement('canvas');
      canvas.width = 36;
      canvas.height = 24;
      const ctx = canvas.getContext('2d')!;

      // Water ripple beneath lilypad
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(18, 14, 15, 6, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Main emerald lilypad with characteristic wedge notch
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(16, 13, 9, 0.35, Math.PI * 1.85);
      ctx.lineTo(16, 13);
      ctx.closePath();
      ctx.fill();

      // Sunlit leaf surface
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(16, 13, 7.5, 0.4, Math.PI * 1.8);
      ctx.lineTo(16, 13);
      ctx.closePath();
      ctx.fill();

      // Secondary smaller lilypad
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(26, 15, 5, 0.5, Math.PI * 1.9);
      ctx.lineTo(26, 15);
      ctx.closePath();
      ctx.fill();

      // Blooming pink water lotus flower
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(17, 10, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbcfe8';
      ctx.beginPath();
      ctx.arc(17, 9.5, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a'; // Golden stamen center
      ctx.fillRect(16.5, 9, 1.5, 1.5);

      textures.addCanvas('obj_lilypad', canvas);
      textures.addCanvas('res_lilypad', canvas);
    }

    // 2. Wetland Reeds & Cattails (32x44)
    if (!textures.exists('obj_water_reed')) {
      const canvas = document.createElement('canvas');
      canvas.width = 32;
      canvas.height = 44;
      const ctx = canvas.getContext('2d')!;

      // Water ripple at stem base
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(16, 38, 11, 4, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Slender green reed stalks
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      // Left reed
      ctx.moveTo(12, 38);
      ctx.quadraticCurveTo(8, 24, 7, 10);
      // Center tall cattail
      ctx.moveTo(16, 38);
      ctx.quadraticCurveTo(16, 20, 16, 4);
      // Right reed
      ctx.moveTo(20, 38);
      ctx.quadraticCurveTo(24, 22, 25, 12);
      ctx.stroke();

      // Sunlight highlights on stems
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(15.5, 36);
      ctx.lineTo(15.5, 16);
      ctx.moveTo(11.5, 36);
      ctx.lineTo(8, 14);
      ctx.stroke();

      // Brown velvety cattail heads
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.roundRect(14.5, 6, 3.5, 10, [2]);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(6, 12, 3, 8, [2]);
      ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.fillRect(15, 7, 1.5, 8); // highlight

      textures.addCanvas('obj_water_reed', canvas);
      textures.addCanvas('res_water_reed', canvas);
    }

    // 3. Smooth Submerged River Stones (34x22)
    if (!textures.exists('obj_river_stone')) {
      const canvas = document.createElement('canvas');
      canvas.width = 34;
      canvas.height = 22;
      const ctx = canvas.getContext('2d')!;

      // Water ripple ring around stones
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(17, 14, 14, 6, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Main smooth granite stone
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.ellipse(15, 12, 9, 5, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.ellipse(14, 11, 7, 3.5, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.ellipse(13, 10, 4, 1.8, -0.15, 0, Math.PI * 2);
      ctx.fill();

      // Smaller companion pebble
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.ellipse(24, 14, 5, 3.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.ellipse(24, 13.5, 3.5, 2.2, 0.2, 0, Math.PI * 2);
      ctx.fill();

      textures.addCanvas('obj_river_stone', canvas);
      textures.addCanvas('res_river_stone', canvas);
    }
  }

  // 21. Charming Town Props & Architecture (Cottages, Bakery Stall, Benches, Flower Planters, Crates, Barrels, Signposts)
  private static createTownPropsAndBuildings(textures: Phaser.Textures.TextureManager) {
    // 1. Cozy Two-Story Woodland Town Cottage (2x2 True Isometric Architecture)
    if (!textures.exists('obj_town_house')) {
      const canvas = this.drawIsoBuildingCanvas({
        canvasW: 176,
        canvasH: 220,
        baseCenterY: 170,
        tileW: 2,
        tileH: 2,
        wallH: 50,
        upperH: 32,
        roofH: 40,
        wallLeftColor: '#867e76',
        wallRightColor: '#635d56',
        upperLeftColor: '#fef3c7',
        upperRightColor: '#e7d5a9',
        roofLightColor: '#b85021',
        roofDarkColor: '#853512',
        roofGableColor: '#e7d5a9',
        trimColor: '#451a03',
        doorSide: 'left',
        hasFlowerBoxes: true,
        hasDormer: true,
        hasPorch: true,
        hasTimberBeams: true,
        chimneySide: 'back',
        chimneyStyle: 'stone',
        roofStyle: 'gable_shingle',
        wallStyle: 'dressed_stone',
        hasPorchSconce: true,
        footprintScale: 0.94,
      });
      textures.addCanvas('obj_town_house', canvas);
      textures.addCanvas('bld_town_house', canvas);
    }

    // 2. Village Bakery Stall (64x56)
    if (!textures.exists('obj_bakery_stall')) {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 56;
      const ctx = canvas.getContext('2d')!;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
      ctx.beginPath();
      ctx.ellipse(32, 49, 28, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Planked counter & linen skirt trim
      ctx.fillStyle = '#5c280b';
      ctx.fillRect(10, 32, 44, 18);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(11.5, 33, 41, 16);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(12, 34, 40, 2.5);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(8, 29.5, 48, 4.5);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(8, 29.5, 48, 1.4);

      // Fresh bakery goods on counter
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.ellipse(18, 27.5, 6, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(16, 26.5, 4, 1.5);

      ctx.fillStyle = '#b45309';
      ctx.fillRect(28, 23.5, 3, 8);
      ctx.fillRect(32, 22.5, 3, 9);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(28.5, 24.5, 2, 2);
      ctx.fillRect(32.5, 23.5, 2, 2);

      ctx.fillStyle = '#9a3412';
      ctx.beginPath();
      ctx.ellipse(44, 27.5, 5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(43, 26.5, 2, 2);

      // Support poles + knee braces + canopy shadow
      ctx.fillStyle = '#451a03';
      ctx.fillRect(10, 10, 3, 22);
      ctx.fillRect(51, 10, 3, 22);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.fillRect(10, 21, 44, 3);

      const canopyStripes = ['#c2410c', '#fef9c3', '#c2410c', '#fef9c3', '#c2410c', '#fef9c3'];
      const cw = 48 / canopyStripes.length;
      for (let i = 0; i < canopyStripes.length; i++) {
        ctx.fillStyle = canopyStripes[i];
        ctx.fillRect(8 + i * cw, 10, cw, 12);
        ctx.beginPath();
        ctx.arc(8 + i * cw + cw / 2, 22, cw / 2, 0, Math.PI);
        ctx.fill();
      }

      textures.addCanvas('obj_bakery_stall', canvas);
    }

    // 3. Carved Cedar Park Bench with Cast-Iron Arms (42x28)
    if (!textures.exists('obj_bench')) {
      const canvas = document.createElement('canvas');
      canvas.width = 42;
      canvas.height = 28;
      const ctx = canvas.getContext('2d')!;

      // SE Drop shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(22.5, 23.5, 18, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cast iron legs and armrests
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(8, 14, 2.5, 10);
      ctx.fillRect(31.5, 14, 2.5, 10);
      ctx.fillRect(7, 10, 3, 5);
      ctx.fillRect(32, 10, 3, 5);

      // Wooden seat slats
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(6, 14, 30, 3);
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(6, 18, 30, 3);
      // Wooden backrest slats + sunlit top rim
      ctx.fillStyle = '#b45309';
      ctx.fillRect(6, 7, 30, 3);
      ctx.fillRect(6, 11, 30, 3);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(6, 7, 28, 1.2);

      textures.addCanvas('obj_bench', canvas);
    }

    // 3B. Lakeside 2-Seater Isometric Natural Cedar Benches (nw_se & ne_sw) — 58x38
    const drawDoubleBench = (key: string, mirrorX: boolean) => {
      if (textures.exists(key)) return;
      const canvas = document.createElement('canvas');
      canvas.width = 58;
      canvas.height = 38;
      const ctx = canvas.getContext('2d')!;

      ctx.save();
      if (mirrorX) {
        ctx.translate(58, 0);
        ctx.scale(-1, 1);
      }

      // Isometric cast shadow along NW->SE axis
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(29, 28, 22, 7.5, 0.44, 0, Math.PI * 2);
      ctx.fill();

      // Cast-iron rear & middle support legs
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(11, 14, 2.5, 9);
      ctx.fillRect(28, 19, 2.5, 9);
      ctx.fillRect(43, 25, 2.5, 9);

      // Backrest angled wooden slats (two rich cedar rails)
      const drawIsoPlank = (x1: number, y1: number, x2: number, y2: number, w: number, fill: string, hi: string) => {
        ctx.strokeStyle = fill;
        ctx.lineWidth = w;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = hi;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(x1, y1 - w * 0.45);
        ctx.lineTo(x2, y2 - w * 0.45);
        ctx.stroke();
      };

      // Backrest uprights
      ctx.fillStyle = '#334155';
      ctx.fillRect(13, 5, 2.2, 13);
      ctx.fillRect(29, 10, 2.2, 13);
      ctx.fillRect(44, 15, 2.2, 13);

      // Backrest top & mid planks
      drawIsoPlank(12, 7, 45, 18, 3.6, '#b45309', '#f59e0b');
      drawIsoPlank(12, 12, 45, 23, 3.4, '#92400e', '#d97706');

      // Deep 2-seater bench cushion planks (front & back plank for generous 2-person seat)
      drawIsoPlank(11, 16.5, 44, 27.5, 4.2, '#9a3412', '#d97706');
      drawIsoPlank(9, 19, 42, 30, 4.0, '#7c2d12', '#c2410c');

      // Curved cast-iron front legs + armrests on left, center divider peg, right
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(8.5, 20, 2.6, 8.5);
      ctx.fillRect(40.5, 30, 2.6, 8);
      // Curved armrests
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(13, 12);
      ctx.lineTo(8.5, 16);
      ctx.moveTo(44, 22);
      ctx.lineTo(39.5, 26);
      ctx.stroke();

      ctx.restore();
      textures.addCanvas(key, canvas);
    };

    drawDoubleBench('obj_double_bench_nw_se', false);
    drawDoubleBench('obj_double_bench_ne_sw', true);

    // 4. Barrel Planter with Blooming Flowers (28x32)
    if (!textures.exists('obj_flower_pot')) {
      const canvas = document.createElement('canvas');
      canvas.width = 28;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;

      // SE Drop shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
      ctx.beginPath();
      ctx.ellipse(15.5, 28.5, 11, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Oak wooden half-barrel
      ctx.fillStyle = '#5c280b';
      ctx.beginPath();
      ctx.roundRect(5.5, 15.5, 17, 13, [0, 0, 3, 3]);
      ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.roundRect(6, 16, 16, 12, [0, 0, 3, 3]);
      ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.fillRect(6.5, 17, 5, 10);
      // Iron metal bands
      ctx.fillStyle = '#334155';
      ctx.fillRect(6, 18, 16, 1.5);
      ctx.fillRect(6, 24, 16, 1.5);

      // Soil crest
      ctx.fillStyle = '#451a03';
      ctx.fillRect(6.5, 15, 15, 2);

      // Lush green foliage
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(14, 12.2, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(13.5, 11.8, 6.2, 0, Math.PI * 2);
      ctx.fill();

      // Multi-colored flowers (sunflowers, roses, lavender)
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(11, 10, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(17, 9, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.arc(14, 14, 2, 0, Math.PI * 2);
      ctx.fill();

      textures.addCanvas('obj_flower_pot', canvas);
    }

    // 5. Wooden Storage Barrel (26x30)
    if (!textures.exists('obj_barrel')) {
      const canvas = document.createElement('canvas');
      canvas.width = 26;
      canvas.height = 30;
      const ctx = canvas.getContext('2d')!;

      // SE Shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
      ctx.beginPath();
      ctx.ellipse(14.5, 26.5, 10, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Barrel body outline + curved bulge
      ctx.fillStyle = '#5c280b';
      ctx.beginPath();
      ctx.roundRect(4.5, 6.5, 17, 21, 4.5);
      ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.roundRect(5, 7, 16, 20, 4);
      ctx.fill();
      ctx.fillStyle = '#b45309';
      ctx.fillRect(6, 9, 4.5, 16);

      // Top wood lid
      ctx.fillStyle = '#c26917';
      ctx.beginPath();
      ctx.ellipse(13, 8, 7, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Steel hoops
      ctx.fillStyle = '#334155';
      ctx.fillRect(5, 10, 16, 2);
      ctx.fillRect(4.5, 16, 17, 2);
      ctx.fillRect(5, 22, 16, 2);

      textures.addCanvas('obj_barrel', canvas);
    }

    // 6. Orchard Produce Fruit Crate (28x24)
    if (!textures.exists('obj_crate_fruit')) {
      const canvas = document.createElement('canvas');
      canvas.width = 28;
      canvas.height = 24;
      const ctx = canvas.getContext('2d')!;

      // SE Shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(15.5, 20.5, 12, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Slatted wooden crate
      ctx.fillStyle = '#a16207';
      ctx.fillRect(4, 9, 20, 12);
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 1;
      ctx.strokeRect(4, 9, 20, 12);
      ctx.beginPath();
      ctx.moveTo(4, 15);
      ctx.lineTo(24, 15);
      ctx.stroke();

      // Overflowing crisp red and green apples
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(8, 9, 2.5, 0, Math.PI * 2);
      ctx.arc(14, 8, 2.5, 0, Math.PI * 2);
      ctx.arc(19, 9, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.arc(11, 7, 2.4, 0, Math.PI * 2);
      ctx.arc(16, 7, 2.4, 0, Math.PI * 2);
      ctx.fill();

      textures.addCanvas('obj_crate_fruit', canvas);
    }

    // 7. Village Directional Wooden Signpost (28x44)
    if (!textures.exists('obj_signpost')) {
      const canvas = document.createElement('canvas');
      canvas.width = 28;
      canvas.height = 44;
      const ctx = canvas.getContext('2d')!;

      // SE Shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(15.5, 40.5, 8, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Timber post
      ctx.fillStyle = '#5c280b';
      ctx.fillRect(11.5, 8, 5, 32);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(12, 8, 3.5, 32);

      // Top sign board pointing right (Town Plaza)
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.moveTo(6, 12);
      ctx.lineTo(22, 12);
      ctx.lineTo(26, 16);
      ctx.lineTo(22, 20);
      ctx.lineTo(6, 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(6, 12, 16, 1.2);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(8, 15, 12, 2);

      // Lower sign board pointing left (Homestead / River)
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.moveTo(22, 22);
      ctx.lineTo(6, 22);
      ctx.lineTo(2, 26);
      ctx.lineTo(6, 30);
      ctx.lineTo(22, 30);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#451a03';
      ctx.fillRect(8, 25, 10, 2);

      textures.addCanvas('obj_signpost', canvas);
    }

    // 8. Tavern Picnic Bench & Table (48x36)
    if (!textures.exists('obj_picnic_table')) {
      const canvas = document.createElement('canvas');
      canvas.width = 48;
      canvas.height = 36;
      const ctx = canvas.getContext('2d')!;

      // SE Shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
      ctx.beginPath();
      ctx.ellipse(25.5, 30.5, 21, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Table legs & frame
      ctx.fillStyle = '#451a03';
      ctx.fillRect(12, 16, 3, 14);
      ctx.fillRect(33, 16, 3, 14);

      // Table top surface
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(8, 14, 32, 6);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(6, 12, 36, 4);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(6, 12, 34, 1.2);

      // Bench seats on either side
      ctx.fillStyle = '#78350f';
      ctx.fillRect(6, 22, 36, 3);
      ctx.fillRect(6, 26, 36, 3);

      // Cider tankard on table
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(22, 8, 4, 4);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(22, 7, 4, 1.5);

      textures.addCanvas('obj_picnic_table', canvas);
    }

    // 9. Walkable Isometric Timber Town Entrance Archways (N/S & E/W orientations, 136x98, originY = 83/98)
    const drawTownGate = (key: string, flipAxis: boolean) => {
      if (textures.exists(key)) return;
      const canvas = document.createElement('canvas');
      canvas.width = 136;
      canvas.height = 98;
      const ctx = canvas.getContext('2d')!;
      ctx.save();
      if (flipAxis) {
        ctx.translate(136, 0);
        ctx.scale(-1, 1);
      }

      // Isometric pillar ground shadows (NW-to-SE span across 3-tile boulevard)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.beginPath();
      ctx.ellipse(34, 71, 12, 5, 0.25, 0, Math.PI * 2);
      ctx.ellipse(104, 88, 12, 5, 0.25, 0, Math.PI * 2);
      ctx.fill();

      const drawStonePillar = (px: number, py: number, postTopY: number) => {
        // Stone plinth pedestal
        ctx.fillStyle = '#57534e';
        ctx.fillRect(px - 8, py - 18, 16, 18);
        ctx.fillStyle = '#78716c';
        ctx.fillRect(px - 8, py - 18, 8, 18);
        ctx.fillStyle = '#a8a29e';
        ctx.fillRect(px - 9.5, py - 21, 19, 3.5);
        // Heavy carved oak post
        ctx.fillStyle = '#451a03';
        ctx.fillRect(px - 5, postTopY, 10, py - 21 - postTopY);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(px - 4.5, postTopY, 5, py - 21 - postTopY);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(px - 3.5, postTopY + 2, 1.5, py - 24 - postTopY);
      };

      const pLX = 32;
      const pLY = 70;
      const pRX = 104;
      const pRY = 86;
      drawStonePillar(pLX, pLY, 18);
      drawStonePillar(pRX, pRY, 26);

      // Sloped timber gate gable roof beam across span (leaves wide walkable clearance underneath!)
      const rLX = pLX - 10;
      const rLY = 18;
      const rRX = pRX + 10;
      const rRY = 27;
      const rPeakX = (rLX + rRX) / 2;
      const rPeakY = 7;

      // Cross tie beam + diagonal knee braces
      ctx.strokeStyle = '#5c280b';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(pLX, 25);
      ctx.lineTo(pRX, 34);
      ctx.stroke();

      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(pLX + 4, 34);
      ctx.lineTo(pLX + 16, 27);
      ctx.moveTo(pRX - 4, 42);
      ctx.lineTo(pRX - 16, 33);
      ctx.stroke();

      // Pitched timber shingle arch canopy
      ctx.fillStyle = '#9a3412';
      ctx.beginPath();
      ctx.moveTo(rLX, rLY);
      ctx.lineTo(rPeakX, rPeakY);
      ctx.lineTo(rRX, rRY);
      ctx.lineTo(rRX - 4, rRY + 5);
      ctx.lineTo(rPeakX, rPeakY + 6);
      ctx.lineTo(rLX + 4, rLY + 5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Sunlit ridge beam highlight
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(rLX, rLY);
      ctx.lineTo(rPeakX, rPeakY);
      ctx.lineTo(rRX, rRY);
      ctx.stroke();

      // Central town crest banner hanging under ridge beam
      const bx = (pLX + pRX) / 2;
      const by = 29;
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx - 12, by - 5, 24, 10, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b45309';
      ctx.fillRect(bx - 8, by - 1.5, 16, 3);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(bx - 2, by - 3, 4, 6);

      // Warm hanging iron lanterns on both pillars
      for (const [lx, ly] of [[pLX + 5, 34], [pRX - 5, 42]] as const) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(lx - 2, ly - 3, 4, 6);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(lx - 1.2, ly - 1.5, 2.4, 3);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(lx - 0.6, ly - 0.8, 1.2, 1.5);
      }

      ctx.restore();
      textures.addCanvas(key, canvas);
    };

    drawTownGate('obj_town_gate_ns', false);
    drawTownGate('obj_town_gate_ew', true);

    // 10. Horse & Wooden Market Carriage (72x52, originY = 44/52)
    if (!textures.exists('obj_horse_cart')) {
      const canvas = document.createElement('canvas');
      canvas.width = 72;
      canvas.height = 52;
      const ctx = canvas.getContext('2d')!;

      // SE Cast shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(37, 44, 28, 7, 0.08, 0, Math.PI * 2);
      ctx.fill();

      // Spoked wooden carriage wheels (back + front)
      const drawWheel = (wx: number, wy: number, r: number) => {
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(wx, wy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(wx - r + 1, wy);
        ctx.lineTo(wx + r - 1, wy);
        ctx.moveTo(wx, wy - r + 1);
        ctx.lineTo(wx, wy + r - 1);
        ctx.stroke();
        ctx.fillStyle = '#334155';
        ctx.fillRect(wx - 1.5, wy - 1.5, 3, 3);
      };

      // Wooden cargo cart bed + linen hoop canopy
      ctx.fillStyle = '#5c280b';
      ctx.fillRect(10, 22, 26, 14);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(11, 23, 24, 11);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(11, 23, 24, 2.5);
      // Produce sacks & crates visible in cart
      ctx.fillStyle = '#d97706';
      ctx.fillRect(13, 18, 7, 5);
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(24, 20, 4.5, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(29, 20, 3, 2.5);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(32, 20.5, 3, 2);

      // Harness shafts linking cart to horse
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(35, 30);
      ctx.lineTo(49, 27);
      ctx.stroke();

      // Wheels drawn over cart lower rim
      drawWheel(16, 37, 6.5);
      drawWheel(31, 38, 6.5);

      // Chestnut Draft Horse standing beside/pulling cart
      // Legs
      ctx.fillStyle = '#5c280b';
      ctx.fillRect(46, 31, 2.8, 11);
      ctx.fillRect(51, 31, 2.5, 11);
      ctx.fillRect(58, 31, 2.6, 11);
      ctx.fillRect(62, 31, 2.5, 10.5);
      // Barrel body
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.ellipse(54.5, 26.5, 10, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.ellipse(54, 25, 8, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      // Neck & head
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.moveTo(58, 24);
      ctx.lineTo(63, 14);
      ctx.lineTo(67, 15.5);
      ctx.lineTo(63, 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.ellipse(66, 17, 4.2, 2.4, 0.45, 0, Math.PI * 2);
      ctx.fill();
      // Dark mane, tail & leather saddle/collar
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(59, 15, 2.5, 8);
      ctx.beginPath();
      ctx.moveTo(45, 25);
      ctx.quadraticCurveTo(40, 29, 41, 36);
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#1c1917';
      ctx.stroke();
      ctx.fillStyle = '#451a03';
      ctx.fillRect(52, 21, 5, 3);

      textures.addCanvas('obj_horse_cart', canvas);
    }
  }

  // 21B. Integrated Village Shop Buildings (3x2 & 2x2) + Civic Town Hall & Inn + Front Display Shelves/Racks
  private static createVillageShopBuildings(textures: Phaser.Textures.TextureManager) {
    // 1. Village Bakery House (3x2) — Terracotta Barrel Roof & Tudor-Brick Walls
    if (!textures.exists('obj_house_bakery')) {
      const canvas = this.drawIsoBuildingCanvas({
        canvasW: 220,
        canvasH: 232,
        baseCenterY: 176,
        tileW: 3,
        tileH: 2,
        wallH: 56,
        roofH: 44,
        wallLeftColor: '#f5deb3',
        wallRightColor: '#d9bc8c',
        roofLightColor: '#ea580c',
        roofDarkColor: '#9a3412',
        roofGableColor: '#e2c598',
        doorSide: 'left',
        hasAwning: { colors: ['#ea580c', '#fef3c7'] },
        hasFlowerBoxes: true,
        chimneySide: 'back',
        chimneyStyle: 'brick',
        roofStyle: 'terracotta_barrel',
        wallStyle: 'tudor_brick',
        hasPorchSconce: true,
        footprintScale: 0.94,
        signType: 'bakery',
      });
      textures.addCanvas('obj_house_bakery', canvas);
    }

    // 2. General Store (3x2) — Market Eave & Painted Clapboard Storefront
    if (!textures.exists('obj_house_general')) {
      const canvas = this.drawIsoBuildingCanvas({
        canvasW: 220,
        canvasH: 240,
        baseCenterY: 182,
        tileW: 3,
        tileH: 2,
        wallH: 52,
        upperH: 30,
        roofH: 40,
        wallLeftColor: '#9f1239',
        wallRightColor: '#6d0d27',
        upperLeftColor: '#fde68a',
        upperRightColor: '#d9c074',
        roofLightColor: '#475569',
        roofDarkColor: '#334155',
        roofGableColor: '#d9c074',
        doorSide: 'left',
        hasAwning: { colors: ['#881337', '#fef08a'] },
        hasFlowerBoxes: false,
        hasPorch: true,
        chimneySide: 'none',
        roofStyle: 'market_eave',
        wallStyle: 'painted_clapboard',
        hasPorchSconce: true,
        footprintScale: 0.94,
        signType: 'general',
      });
      textures.addCanvas('obj_house_general', canvas);
    }

    // 3. Fresh Grocery Shop (3x2) — Market Eave & Mint Painted Clapboard
    if (!textures.exists('obj_house_grocery')) {
      const canvas = this.drawIsoBuildingCanvas({
        canvasW: 220,
        canvasH: 232,
        baseCenterY: 176,
        tileW: 3,
        tileH: 2,
        wallH: 56,
        roofH: 44,
        wallLeftColor: '#dcfce7',
        wallRightColor: '#b5d9c1',
        roofLightColor: '#15803d',
        roofDarkColor: '#14532d',
        roofGableColor: '#c3e6cf',
        doorSide: 'left',
        hasAwning: { colors: ['#16a34a', '#ffffff'] },
        hasFlowerBoxes: true,
        chimneySide: 'none',
        roofStyle: 'market_eave',
        wallStyle: 'painted_clapboard',
        hasPorchSconce: true,
        footprintScale: 0.94,
        signType: 'grocery',
      });
      textures.addCanvas('obj_house_grocery', canvas);
    }

    // 4. Blacksmith Forge Shop (3x2) — Raised Forge Monitor Roof & Soot Quarry Masonry
    if (!textures.exists('obj_house_blacksmith')) {
      const canvas = this.drawIsoBuildingCanvas({
        canvasW: 220,
        canvasH: 232,
        baseCenterY: 176,
        tileW: 3,
        tileH: 2,
        wallH: 56,
        roofH: 44,
        wallLeftColor: '#64748b',
        wallRightColor: '#475569',
        roofLightColor: '#334155',
        roofDarkColor: '#1e293b',
        roofGableColor: '#475569',
        trimColor: '#1c1917',
        doorSide: 'left',
        hasFlowerBoxes: false,
        hasForgeHearth: true,
        chimneySide: 'right',
        chimneyStyle: 'forge_stack',
        roofStyle: 'forge_monitor',
        wallStyle: 'soot_masonry',
        hasPorchSconce: true,
        footprintScale: 0.94,
        signType: 'blacksmith',
      });
      textures.addCanvas('obj_house_blacksmith', canvas);
    }

    // 5. Charming Flower Shop (2x2) — Botanical Conservatory Glass Roof & Painted Clapboard
    if (!textures.exists('obj_house_florist')) {
      const canvas = this.drawIsoBuildingCanvas({
        canvasW: 176,
        canvasH: 200,
        baseCenterY: 154,
        tileW: 2,
        tileH: 2,
        wallH: 54,
        roofH: 42,
        wallLeftColor: '#fce7f3',
        wallRightColor: '#e2c5d4',
        roofLightColor: '#22c55e',
        roofDarkColor: '#15803d',
        roofGableColor: '#e2c5d4',
        doorSide: 'left',
        hasAwning: { colors: ['#ec4899', '#fdf2f8'] },
        hasFlowerBoxes: true,
        chimneySide: 'none',
        roofStyle: 'conservatory',
        wallStyle: 'painted_clapboard',
        hasPorchSconce: true,
        footprintScale: 0.94,
        signType: 'florist',
      });
      textures.addCanvas('obj_house_florist', canvas);
    }

    // 5B. Aunty Gyi Clothing Boutique (2x2) — Plum Mansard Cresting Roof & Lavender Clapboard
    if (!textures.exists('obj_house_aunty_gyi')) {
      const canvas = this.drawIsoBuildingCanvas({
        canvasW: 176,
        canvasH: 200,
        baseCenterY: 154,
        tileW: 2,
        tileH: 2,
        wallH: 54,
        roofH: 42,
        wallLeftColor: '#f5e6f8',
        wallRightColor: '#d9c2e0',
        roofLightColor: '#9d174d',
        roofDarkColor: '#6b1035',
        roofGableColor: '#e7d5ec',
        trimColor: '#4c1d45',
        doorSide: 'left',
        hasAwning: { colors: ['#be185d', '#fdf2f8'] },
        hasFlowerBoxes: true,
        chimneySide: 'none',
        roofStyle: 'boutique_mansard',
        wallStyle: 'painted_clapboard',
        hasPorchSconce: true,
        footprintScale: 0.94,
        signType: 'clothing',
      });
      textures.addCanvas('obj_house_aunty_gyi', canvas);
    }

    // 5C. Civic Town Hall (3x2) — Dressed Limestone + Slate Cupola Bell Tower + Columned Veranda
    if (!textures.exists('obj_house_town_hall')) {
      const canvas = this.drawIsoBuildingCanvas({
        canvasW: 224,
        canvasH: 256,
        baseCenterY: 196,
        tileW: 3,
        tileH: 2,
        wallH: 56,
        upperH: 34,
        roofH: 48,
        wallLeftColor: '#e7e5e4',
        wallRightColor: '#c7c2bb',
        upperLeftColor: '#fef9c3',
        upperRightColor: '#e7dfb4',
        roofLightColor: '#33658a',
        roofDarkColor: '#1e425e',
        roofGableColor: '#e7dfb4',
        trimColor: '#451a03',
        doorSide: 'left',
        hasFlowerBoxes: true,
        hasDormer: true,
        hasPorch: true,
        hasTimberBeams: true,
        chimneySide: 'back',
        chimneyStyle: 'stone',
        roofStyle: 'villa_cupola',
        wallStyle: 'dressed_stone',
        hasPorchSconce: true,
        footprintScale: 0.94,
        signType: 'town_hall',
      });
      textures.addCanvas('obj_house_town_hall', canvas);
    }

    // 5D. Cozy Travelers Inn (3x2) — Tudor Brick + Terracotta Manor Roof + Striped Awning & Porch
    if (!textures.exists('obj_house_inn')) {
      const canvas = this.drawIsoBuildingCanvas({
        canvasW: 224,
        canvasH: 244,
        baseCenterY: 186,
        tileW: 3,
        tileH: 2,
        wallH: 54,
        upperH: 36,
        roofH: 46,
        wallLeftColor: '#b45309',
        wallRightColor: '#78350f',
        upperLeftColor: '#fef3c7',
        upperRightColor: '#fde68a',
        roofLightColor: '#9f1239',
        roofDarkColor: '#6b0e28',
        roofGableColor: '#fde68a',
        trimColor: '#451a03',
        doorSide: 'left',
        hasAwning: { colors: ['#9f1239', '#fef3c7'] },
        hasFlowerBoxes: true,
        hasDormer: true,
        hasPorch: true,
        hasTimberBeams: true,
        chimneySide: 'back',
        chimneyStyle: 'brick',
        roofStyle: 'hip_manor',
        wallStyle: 'tudor_brick',
        hasPorchSconce: true,
        footprintScale: 0.94,
        signType: 'inn',
      });
      textures.addCanvas('obj_house_inn', canvas);
    }

    // 6. Bakery Bread & Pastry Display Shelf (48x42)
    if (!textures.exists('obj_shelf_bakery')) {
      const c = document.createElement('canvas');
      c.width = 48;
      c.height = 42;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.beginPath();
      ctx.ellipse(24, 36, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c280b';
      ctx.fillRect(7.5, 11, 33, 25);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(9, 12, 30, 23);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(10, 14, 28, 8);
      ctx.fillRect(10, 25, 28, 8);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(8, 10, 32, 2.5);
      // Croissants & crusty loaves
      for (const bx of [14, 21, 28, 34]) {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.ellipse(bx, 18, 3.1, 2.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(bx - 1, 17, 2, 1);
      }
      ctx.fillStyle = '#d97706';
      ctx.fillRect(13, 27, 9, 4);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(15, 28, 5, 1);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(31, 29, 3.2, 0, Math.PI * 2);
      ctx.fill();
      textures.addCanvas('obj_shelf_bakery', c);
    }

    // 7. Grocery Fresh Produce Display Shelf (48x42)
    if (!textures.exists('obj_shelf_grocery')) {
      const c = document.createElement('canvas');
      c.width = 48;
      c.height = 42;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.beginPath();
      ctx.ellipse(24, 36, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c280b';
      ctx.fillRect(7.5, 13, 33, 23);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(9, 14, 30, 21);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(8, 12, 32, 2.5);
      // Upper bin: Red apples & carrots
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(14, 18, 2.8, 0, Math.PI * 2);
      ctx.arc(19, 17, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.fillRect(26, 16, 9, 3);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(35, 16.5, 2, 2);
      // Lower bin: Crisp cabbages & lemons
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(15, 28, 3.2, 0, Math.PI * 2);
      ctx.arc(22, 28, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(31, 28, 2.5, 0, Math.PI * 2);
      ctx.arc(35, 27, 2.5, 0, Math.PI * 2);
      ctx.fill();
      textures.addCanvas('obj_shelf_grocery', c);
    }

    // 8. Blacksmith Tool & Ingot Rack (48x44)
    if (!textures.exists('obj_rack_blacksmith')) {
      const c = document.createElement('canvas');
      c.width = 48;
      c.height = 44;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
      ctx.beginPath();
      ctx.ellipse(24, 38, 17, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#451a03';
      ctx.fillRect(10, 10, 3.5, 28);
      ctx.fillRect(34.5, 10, 3.5, 28);
      ctx.fillRect(10, 10, 28, 3.2);
      ctx.fillRect(10, 26, 28, 4.2);
      // Hanging iron broadsword & forged warhammer
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(17, 13, 3, 12);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(15.5, 14, 6, 1.5);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(25, 13, 3, 10);
      ctx.fillStyle = '#334155';
      ctx.fillRect(23, 20, 7, 4);
      // Stacked iron & copper ingots on shelf
      ctx.fillStyle = '#64748b';
      ctx.fillRect(15, 22, 6, 4);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(15.5, 22.5, 5, 1.2);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(28, 22, 6, 4);
      textures.addCanvas('obj_rack_blacksmith', c);
    }

    // 9. Tiered Florist Flower Stand (48x44)
    if (!textures.exists('obj_flower_stand')) {
      const c = document.createElement('canvas');
      c.width = 48;
      c.height = 44;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.beginPath();
      ctx.ellipse(24, 38, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c280b';
      ctx.fillRect(8, 18, 32, 18);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(10, 14, 28, 5);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(9, 26, 30, 3);
      // Lush greenery & vibrant floral buckets
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(16, 14, 5, 0, Math.PI * 2);
      ctx.arc(24, 13, 5.5, 0, Math.PI * 2);
      ctx.arc(32, 14, 5, 0, Math.PI * 2);
      ctx.fill();
      const blooms = [
        [14, 12, '#facc15'],
        [18, 15, '#ef4444'],
        [24, 11, '#ec4899'],
        [28, 14, '#c084fc'],
        [33, 12, '#f43f5e'],
        [16, 24, '#f97316'],
        [25, 24, '#38bdf8'],
        [32, 24, '#facc15'],
      ] as const;
      for (const [fx, fy, col] of blooms) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      textures.addCanvas('obj_flower_stand', c);
    }
  }

  // 22. Agricultural & Farm Environment Sprites (Stone Well, Hay Bales, Scarecrow, Wheat, Cabbage, Pumpkin)
  private static createFarmEnvironmentSprites(textures: Phaser.Textures.TextureManager) {
    // 1. Village Cobblestone Water Well with Windlass & Shingle Roof (48x56)
    if (!textures.exists('obj_water_well')) {
      const canvas = document.createElement('canvas');
      canvas.width = 48;
      canvas.height = 56;
      const ctx = canvas.getContext('2d')!;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.40)';
      ctx.beginPath();
      ctx.ellipse(25.5, 48.5, 20, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cobblestone well basin + staggered stone seams + mossy base
      ctx.fillStyle = '#44403c';
      ctx.beginPath();
      ctx.roundRect(10, 32, 28, 16, 4);
      ctx.fill();
      ctx.fillStyle = '#57534e';
      ctx.beginPath();
      ctx.roundRect(11, 32, 18, 15, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(28, 25, 23, 0.48)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(10, 38);
      ctx.lineTo(38, 38);
      ctx.moveTo(10, 43);
      ctx.lineTo(38, 43);
      ctx.moveTo(18, 32);
      ctx.lineTo(18, 38);
      ctx.moveTo(29, 32);
      ctx.lineTo(29, 38);
      ctx.moveTo(23, 38);
      ctx.lineTo(23, 43);
      ctx.stroke();

      ctx.fillStyle = '#65a30d';
      ctx.fillRect(12, 46, 5, 2);
      ctx.fillRect(29, 46.5, 4, 1.5);

      // Chiseled stone rim + deep water pool
      ctx.fillStyle = '#a8a29e';
      ctx.beginPath();
      ctx.ellipse(24, 32, 13.5, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.ellipse(24, 32, 10, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(19, 31, 6, 1.2);

      // Timber support posts & iron windlass crank
      ctx.fillStyle = '#5c280b';
      ctx.fillRect(11, 14, 3.2, 20);
      ctx.fillRect(33.8, 14, 3.2, 20);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(11.5, 14, 1.4, 19);
      ctx.fillRect(13, 21, 22, 2.5);
      // Crank handle on right
      ctx.fillStyle = '#334155';
      ctx.fillRect(37, 20, 2, 5);
      ctx.fillRect(37, 24, 3, 1.8);

      // Pitched shingle roof with sunlit left slope & ridge cap
      ctx.fillStyle = '#9a3412';
      ctx.beginPath();
      ctx.moveTo(24, 4);
      ctx.lineTo(42, 16);
      ctx.lineTo(6, 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c2410c';
      ctx.beginPath();
      ctx.moveTo(24, 4);
      ctx.lineTo(24, 16);
      ctx.lineTo(6, 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(28, 25, 23, 0.28)';
      ctx.lineWidth = 1;
      for (const ry of [9, 12.5]) {
        ctx.beginPath();
        ctx.moveTo(24 - (ry - 4) * 1.4, ry);
        ctx.lineTo(24 + (ry - 4) * 1.4, ry);
        ctx.stroke();
      }
      ctx.fillStyle = '#d97706';
      ctx.fillRect(21.5, 3, 5, 2);

      // Hanging rope & hooped oak bucket
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(24, 21);
      ctx.lineTo(24, 26);
      ctx.stroke();
      ctx.fillStyle = '#b45309';
      ctx.fillRect(21.5, 25.5, 5, 4.5);
      ctx.fillStyle = '#334155';
      ctx.fillRect(21.5, 27, 5, 1);

      textures.addCanvas('obj_water_well', canvas);
    }

    // 2. Agricultural Golden Hay Bale (38x28)
    if (!textures.exists('obj_hay_bale')) {
      const canvas = document.createElement('canvas');
      canvas.width = 38;
      canvas.height = 28;
      const ctx = canvas.getContext('2d')!;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(20.5, 23.5, 16, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.roundRect(5.5, 7.5, 27, 16, 5.5);
      ctx.fill();
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.roundRect(6, 8, 26, 15, 5);
      ctx.fill();

      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.ellipse(11, 15.5, 5, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#eab308';
      ctx.fillRect(11, 8, 21, 15);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(11, 8.5, 18, 2);
      // Crisp straw texture flecks
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(14, 13, 3, 1.2);
      ctx.fillRect(21, 17, 4, 1.2);

      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(18, 8);
      ctx.lineTo(18, 23);
      ctx.moveTo(26, 8);
      ctx.lineTo(26, 23);
      ctx.stroke();

      textures.addCanvas('obj_hay_bale', canvas);
    }

    // 3. Friendly Straw Scarecrow (38x52)
    if (!textures.exists('obj_scarecrow')) {
      const canvas = document.createElement('canvas');
      canvas.width = 38;
      canvas.height = 52;
      const ctx = canvas.getContext('2d')!;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(20.5, 48.5, 12, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#78350f';
      ctx.fillRect(18, 14, 3, 34);
      ctx.fillRect(7, 24, 25, 2.5);

      ctx.fillStyle = '#991b1b';
      ctx.fillRect(12.5, 19.5, 14, 17);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(13, 20, 13, 16);
      // Checkered flannel pattern & patched pocket
      ctx.fillStyle = 'rgba(69, 26, 3, 0.32)';
      ctx.fillRect(13, 25, 13, 1.5);
      ctx.fillRect(13, 30, 13, 1.5);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(15, 27, 4.5, 4.5);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(6, 23, 4, 4);
      ctx.fillRect(29, 23, 4, 4);

      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(19, 14, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#451a03';
      ctx.fillRect(17, 13, 1.5, 1.5);
      ctx.fillRect(20, 13, 1.5, 1.5);

      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.moveTo(19, 3);
      ctx.lineTo(28, 11);
      ctx.lineTo(10, 11);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b45309';
      ctx.fillRect(7, 10, 25, 2.5);

      textures.addCanvas('obj_scarecrow', canvas);
    }

    // 4. Golden Ripe Wheat Cluster (34x28)
    if (!textures.exists('obj_crop_wheat')) {
      const canvas = document.createElement('canvas');
      canvas.width = 34;
      canvas.height = 28;
      const ctx = canvas.getContext('2d')!;

      // Green & golden wheat stalks
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 1.2;
      for (let x = 6; x <= 28; x += 5) {
        ctx.beginPath();
        ctx.moveTo(x, 26);
        ctx.quadraticCurveTo(x + (x % 2 === 0 ? 3 : -3), 16, x + (x % 2 === 0 ? 4 : -4), 6);
        ctx.stroke();

        // Plump wheat head
        ctx.fillStyle = '#eab308';
        ctx.beginPath();
        ctx.ellipse(x + (x % 2 === 0 ? 4 : -4), 8, 2.5, 4.5, (x % 2 === 0 ? 0.2 : -0.2), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(x + (x % 2 === 0 ? 3.5 : -4.5), 6, 1.5, 3);
      }

      textures.addCanvas('obj_crop_wheat', canvas);
    }

    // 5. Crisp Farm Cabbage Row (36x24)
    if (!textures.exists('obj_crop_cabbage')) {
      const canvas = document.createElement('canvas');
      canvas.width = 36;
      canvas.height = 24;
      const ctx = canvas.getContext('2d')!;

      // Three cabbage heads in a neat row
      const cabbages = [9, 18, 27];
      for (const cx of cabbages) {
        // Shadow
        ctx.fillStyle = 'rgba(15, 23, 42, 0.3)';
        ctx.beginPath();
        ctx.ellipse(cx, 19, 5, 2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Dark outer ruffled leaves
        ctx.fillStyle = '#166534';
        ctx.beginPath();
        ctx.arc(cx - 2, 15, 4, 0, Math.PI * 2);
        ctx.arc(cx + 2, 15, 4, 0, Math.PI * 2);
        ctx.fill();

        // Bright green cabbage center
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(cx, 14, 4.5, 0, Math.PI * 2);
        ctx.fill();

        // Tender light green heart
        ctx.fillStyle = '#86efac';
        ctx.beginPath();
        ctx.arc(cx, 13.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      textures.addCanvas('obj_crop_cabbage', canvas);
    }

    // 6. Autumn Pumpkins & Vines (38x26)
    if (!textures.exists('obj_crop_pumpkin')) {
      const canvas = document.createElement('canvas');
      canvas.width = 38;
      canvas.height = 26;
      const ctx = canvas.getContext('2d')!;

      // Shadows
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.beginPath();
      ctx.ellipse(14, 21, 9, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(28, 20, 7, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Green curling vines
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(4, 20);
      ctx.quadraticCurveTo(14, 12, 24, 18);
      ctx.quadraticCurveTo(32, 14, 36, 19);
      ctx.stroke();

      // Big pumpkin (tx: 14)
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.ellipse(14, 16, 7.5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Pumpkin rib grooves
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(14, 16, 4.5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Green stem
      ctx.fillStyle = '#166534';
      ctx.fillRect(13, 9, 2, 3);

      // Smaller companion pumpkin (tx: 28)
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.ellipse(28, 16, 6, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(28, 16, 3.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#166534';
      ctx.fillRect(27.5, 10.5, 1.8, 2.5);

      textures.addCanvas('obj_crop_pumpkin', canvas);
    }
  }

  // 23. High-Resolution 2x Stardew-Inspired 2D Character Spritesheet (64x88 per frame, rendered at scale 0.5)
  // 20 frames: [Down 0..3, Left 4..7, Right 8..11, Up 12..15, Seated 16..19 (Down/Left/Right/Up)]
  // stepIndex mapping: 0 = TRUE IDLE (feet planted), 1 = LEFT STRIDE, 2 = RIGHT STRIDE, 3 = IDLE BREATH (feet planted)
  private static createCharacterSpritesheet(
    textures: Phaser.Textures.TextureManager,
    key: string,
    skinColor: string,
    hairColor: string,
    clothesColor: string,
    gender: 'male' | 'female',
    role: 'player' | 'merchant' | 'settler' | 'elder' | 'blacksmith' | 'florist' | 'baker' | 'grocer' | 'farmer' = 'player'
  ) {
    if (textures.exists(key)) return;

    const frameW = 64;
    const frameH = 88;
    const totalFrames = 20;
    const canvas = document.createElement('canvas');
    canvas.width = frameW * totalFrames;
    canvas.height = frameH;
    const ctx = canvas.getContext('2d')!;
    const outline = '#1b1411';

    for (let f = 0; f < totalFrames; f++) {
      const isSeated = f >= 16;
      const dirIndex = isSeated ? f - 16 : Math.floor(f / 4); // 0=down, 1=left, 2=right, 3=up
      const stepIndex = isSeated ? 0 : f % 4; // 0=idle, 1=left stride, 2=right stride, 3=idle breath

      ctx.save();
      ctx.translate(f * frameW, 0);
      ctx.scale(2, 2); // 32x44 logical sprite space rendered crisply at 2x resolution

      // Feet remain firmly planted in idle (0) and idle-breath (3); seated lowers torso +2.5px onto seat cushion
      const isStride = !isSeated && (stepIndex === 1 || stepIndex === 2);
      const strideBob = isStride ? -1.05 : 0;
      const breathOffset = !isSeated && stepIndex === 3 ? -0.55 : 0;
      const bodyBob = isSeated ? 2.5 : strideBob + breathOffset;
      const headBob = isSeated ? 2.4 : strideBob * 0.95 + (stepIndex === 3 ? -0.65 : 0);

      // --- 1. LEGS & SHADED BOOTS (ground contact aligned cleanly at y = 39.6 for originY = 0.90) ---
      const pantsColor =
        role === 'elder' ? '#134e4a' : role === 'farmer' ? '#1e40af' : role === 'merchant' ? '#312e81' : '#2b3648';
      const bootLeatherColor = role === 'blacksmith' ? '#3f2010' : role === 'elder' ? '#4a2c18' : '#5c3317';
      const bootHighlightColor = role === 'blacksmith' ? '#61341b' : '#854d27';
      const bootSoleColor = '#170e08';

      const drawBoot = (bx: number, by: number, w = 4.6, h = 5.2, shaded = false) => {
        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.roundRect(bx - 0.65, by - 0.5, w + 1.3, h + 1.15, 1.15);
        ctx.fill();
        // Trousers cuff
        ctx.fillStyle = pantsColor;
        ctx.fillRect(bx, by, w, 1.55);
        // Boot leather
        ctx.fillStyle = shaded ? '#422410' : bootLeatherColor;
        ctx.fillRect(bx, by + 1.45, w, h - 2.45);
        if (!shaded) {
          ctx.fillStyle = bootHighlightColor;
          ctx.fillRect(bx + 0.45, by + 1.65, w * 0.44, h - 2.9);
        }
        // Sole & subtle toe cap rim
        ctx.fillStyle = bootSoleColor;
        ctx.fillRect(bx - 0.25, by + h - 1.25, w + 0.5, 1.25);
      };

      if (isSeated) {
        // Seated bent thigh contour connecting hips to hanging/tucked boots
        ctx.fillStyle = outline;
        if (dirIndex === 1) {
          ctx.fillRect(10.0, 33.4, 9.2, 3.0);
          ctx.fillStyle = pantsColor;
          ctx.fillRect(10.4, 33.8, 8.4, 2.2);
          drawBoot(12.2, 35.1, 4.3, 4.1, true);
          drawBoot(10.5, 35.4, 4.6, 4.2, false);
        } else if (dirIndex === 2) {
          ctx.fillRect(12.8, 33.4, 9.2, 3.0);
          ctx.fillStyle = pantsColor;
          ctx.fillRect(13.2, 33.8, 8.4, 2.2);
          drawBoot(15.5, 35.1, 4.3, 4.1, true);
          drawBoot(16.9, 35.4, 4.6, 4.2, false);
        } else {
          ctx.fillRect(9.7, 33.5, 5.2, 2.4);
          ctx.fillRect(17.1, 33.5, 5.2, 2.4);
          ctx.fillStyle = pantsColor;
          ctx.fillRect(10.1, 33.8, 4.4, 1.8);
          ctx.fillRect(17.5, 33.8, 4.4, 1.8);
          drawBoot(10.0, 34.8, 4.6, 4.3, false);
          drawBoot(17.4, 34.8, 4.6, 4.3, false);
        }
      } else if (dirIndex === 0 || dirIndex === 3) {
        // Front / Back views: left & right boots planted cleanly at y = 34.4 (+5.2 = 39.6) during idle/breath
        const leftLegY = stepIndex === 1 ? 33.0 : stepIndex === 2 ? 34.8 : 34.4;
        const rightLegY = stepIndex === 2 ? 33.0 : stepIndex === 1 ? 34.8 : 34.4;
        drawBoot(10.6, leftLegY + strideBob, 4.6, 5.2, stepIndex === 2);
        drawBoot(16.8, rightLegY + strideBob, 4.6, 5.2, stepIndex === 1);
      } else if (dirIndex === 1) {
        // Left isometric profile: crisp depth separation between far boot and near boot
        const frontShift = stepIndex === 1 ? -2.7 : stepIndex === 2 ? 2.3 : 0;
        const backShift = -frontShift;
        const frontLift = stepIndex === 1 ? -0.8 : 0;
        const backLift = stepIndex === 2 ? -0.8 : 0;
        if (isStride) {
          drawBoot(13.4 + backShift, 34.4 + strideBob + backLift, 4.3, 5.0, true);
        }
        drawBoot(13.0 + frontShift, 34.4 + strideBob + frontLift, 4.8, 5.2, false);
      } else {
        // Right isometric profile
        const frontShift = stepIndex === 1 ? 2.7 : stepIndex === 2 ? -2.3 : 0;
        const backShift = -frontShift;
        const frontLift = stepIndex === 1 ? -0.8 : 0;
        const backLift = stepIndex === 2 ? -0.8 : 0;
        if (isStride) {
          drawBoot(14.3 + backShift, 34.4 + strideBob + backLift, 4.3, 5.0, true);
        }
        drawBoot(14.2 + frontShift, 34.4 + strideBob + frontLift, 4.8, 5.2, false);
      }

      // --- 2. TORSO, TUNIC & ROLE OUTFITS ---
      const torsoW = gender === 'female' ? 11.6 : role === 'blacksmith' ? 13.4 : 12.6;
      const torsoX = 16 - torsoW / 2;
      const torsoH = isSeated ? (role === 'elder' ? 12.0 : 11.0) : role === 'elder' ? 13.6 : 12.2;

      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.roundRect(torsoX - 0.85, 22.0 + bodyBob, torsoW + 1.7, torsoH + 1.6, 3.0);
      ctx.fill();

      ctx.fillStyle = clothesColor;
      ctx.beginPath();
      ctx.roundRect(torsoX, 22.8 + bodyBob, torsoW, torsoH, 2.3);
      ctx.fill();

      // Top-left sunlight rim & hem shadow for crisp readability against grass & trees
      const torsoShade = ctx.createLinearGradient(torsoX, 22.8 + bodyBob, torsoX + torsoW, 22.8 + torsoH + bodyBob);
      torsoShade.addColorStop(0, 'rgba(255, 251, 235, 0.28)');
      torsoShade.addColorStop(0.52, 'rgba(255, 255, 255, 0)');
      torsoShade.addColorStop(1, 'rgba(22, 14, 10, 0.34)');
      ctx.fillStyle = torsoShade;
      ctx.beginPath();
      ctx.roundRect(torsoX, 22.8 + bodyBob, torsoW, torsoH, 2.3);
      ctx.fill();

      // Role-specific torso attire & aprons
      if (role === 'farmer') {
        // Classic denim overalls over green shirt
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(torsoX + 1.4, 23.0 + bodyBob, 2.0, 4.4);
        ctx.fillRect(torsoX + torsoW - 3.4, 23.0 + bodyBob, 2.0, 4.4);
        ctx.fillRect(torsoX + 1.0, 26.8 + bodyBob, torsoW - 2.0, 7.8);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(torsoX + 1.8, 26.8 + bodyBob, 1.1, 1.1);
        ctx.fillRect(torsoX + torsoW - 2.9, 26.8 + bodyBob, 1.1, 1.1);
      } else if (role === 'blacksmith') {
        // Heavy dark leather forge apron & iron buckle
        ctx.fillStyle = '#451a03';
        ctx.fillRect(torsoX + 1.8, 24.4 + bodyBob, torsoW - 3.6, 10.6);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(torsoX + 2.4, 24.8 + bodyBob, torsoW - 5.2, 4.2);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(15.0, 29.8 + bodyBob, 2.0, 1.4);
      } else if (role === 'baker' || role === 'grocer' || role === 'florist') {
        // Cream cottage apron with colored ribbon tie
        const apronColor = role === 'grocer' ? '#f0fdf4' : '#fffbeb';
        ctx.fillStyle = apronColor;
        ctx.beginPath();
        ctx.roundRect(torsoX + 2.0, 26.0 + bodyBob, torsoW - 4.0, 9.2, 1.4);
        ctx.fill();
        if (role === 'grocer') {
          ctx.fillStyle = '#86efac';
          ctx.fillRect(torsoX + 2.4, 29.2 + bodyBob, torsoW - 4.8, 1.4);
        } else if (role === 'florist') {
          ctx.fillStyle = '#f472b6';
          ctx.fillRect(15.0, 28.0 + bodyBob, 2.0, 2.0);
        } else {
          ctx.fillStyle = '#fde68a';
          ctx.fillRect(torsoX + 2.8, 29.8 + bodyBob, torsoW - 5.6, 2.2);
        }
      } else if (role === 'elder') {
        // Gold-trimmed elder robe stole
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(14.5, 22.8 + bodyBob, 3.0, 12.8);
        ctx.fillStyle = '#eab308';
        ctx.fillRect(torsoX, 34.4 + bodyBob, torsoW, 1.3);
      } else if (role === 'merchant') {
        // Cream waistcoat & diagonal leather satchel strap
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(14.2, 23.0 + bodyBob, 3.6, 7.8);
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(torsoX + 1.2, 23.0 + bodyBob);
        ctx.lineTo(torsoX + torsoW - 1.2, 31.8 + bodyBob);
        ctx.stroke();
      } else if (role === 'settler') {
        // Warm woven traveler scarf & satchel strap
        ctx.fillStyle = '#0d9488';
        ctx.fillRect(torsoX + 1.2, 22.8 + bodyBob, torsoW - 2.4, 2.4);
        ctx.fillRect(15.2, 24.8 + bodyBob, 2.2, 3.4);
      } else {
        // Player tunic center placket
        ctx.fillStyle = 'rgba(28, 20, 14, 0.2)';
        ctx.fillRect(15.6, 25.6 + bodyBob, 0.85, 5.4);
      }

      // Collar / Scarf Detail
      if (dirIndex === 0 && role !== 'elder' && role !== 'blacksmith' && role !== 'settler') {
        ctx.fillStyle = gender === 'female' ? '#fff1f2' : '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(13.2, 22.8 + bodyBob);
        ctx.lineTo(16, 25.8 + bodyBob);
        ctx.lineTo(18.8, 22.8 + bodyBob);
        ctx.closePath();
        ctx.fill();
      } else if (dirIndex === 3) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.fillRect(torsoX + 2, 23.2 + bodyBob, torsoW - 4, 1.4);
      }

      // Leather Belt & Brass Buckle (skip over full elder robe)
      if (role !== 'elder') {
        ctx.fillStyle = '#6b3410';
        ctx.fillRect(torsoX, 31.0 + bodyBob, torsoW, 2.5);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(torsoX, 31.0 + bodyBob, torsoW, 0.9);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(14.5, 30.8 + bodyBob, 3.0, 2.7);
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(15.1, 31.2 + bodyBob, 1.8, 1.4);
      }

      // Tunic flared skirt hem for female characters
      if (gender === 'female') {
        ctx.fillStyle = clothesColor;
        ctx.fillRect(torsoX - 0.4, 33.0 + bodyBob, torsoW + 0.8, isSeated ? 1.5 : 2.2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.fillRect(torsoX - 0.4, (isSeated ? 33.8 : 34.7) + bodyBob, torsoW + 0.8, 0.7);
      }

      // --- ARMS & HANDS WITH NATURAL SWING OR RELAXED SEATED POSE ---
      const armBreath = !isSeated && stepIndex === 3 ? 0.35 : 0;
      if (dirIndex === 0 || dirIndex === 3) {
        const leftArmSwing = isSeated ? 0.8 : stepIndex === 1 ? 1.7 : stepIndex === 2 ? -1.7 : 0;
        const rightArmSwing = isSeated ? 0.8 : -leftArmSwing;
        const armLeftX = torsoX - 2.6 - armBreath + (isSeated ? 0.45 : 0);
        const armRightX = torsoX + torsoW - 0.4 + armBreath - (isSeated ? 0.45 : 0);

        for (const [ax, swing] of [
          [armLeftX, leftArmSwing],
          [armRightX, rightArmSwing],
        ]) {
          ctx.fillStyle = outline;
          ctx.beginPath();
          ctx.roundRect(ax - 0.5, 22.6 + bodyBob + swing * 0.55, 3.8, 8.2, 1.25);
          ctx.fill();
          ctx.fillStyle = role === 'blacksmith' ? skinColor : clothesColor;
          ctx.fillRect(ax, 23.1 + bodyBob + swing * 0.55, 2.8, 4.1);
          if (role !== 'blacksmith') {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
            ctx.fillRect(ax, 23.1 + bodyBob + swing * 0.55, 2.8, 1.1);
          } else {
            ctx.fillStyle = clothesColor;
            ctx.fillRect(ax, 23.1 + bodyBob + swing * 0.55, 2.8, 2.0);
          }
          ctx.fillStyle = skinColor;
          ctx.fillRect(ax, 27.1 + bodyBob + swing * 0.55, 2.8, 3.1);
        }

        // Elder's carved wooden walking staff on right side
        if (role === 'elder') {
          ctx.fillStyle = outline;
          ctx.fillRect(armRightX + 1.5, 19.5 + bodyBob, 2.2, 20.0);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(armRightX + 1.9, 20.0 + bodyBob, 1.4, 19.0);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(armRightX + 1.6, 19.4 + bodyBob, 2.0, 1.6);
        }
      } else if (dirIndex === 1) {
        const armOffset = isSeated ? -1.4 : stepIndex === 1 ? 2.7 : stepIndex === 2 ? -2.7 : 0;
        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.roundRect(13.2 + armOffset, 23.2 + bodyBob, 4.2, 8.2, 1.25);
        ctx.fill();
        ctx.fillStyle = clothesColor;
        ctx.fillRect(13.6 + armOffset, 23.7 + bodyBob, 3.4, role === 'blacksmith' ? 2.2 : 4.0);
        ctx.fillStyle = skinColor;
        ctx.fillRect(13.6 + armOffset, (role === 'blacksmith' ? 25.9 : 27.7) + bodyBob, 3.4, role === 'blacksmith' ? 5.0 : 3.2);
      } else {
        const armOffset = isSeated ? 1.4 : stepIndex === 1 ? -2.7 : stepIndex === 2 ? 2.7 : 0;
        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.roundRect(14.6 + armOffset, 23.2 + bodyBob, 4.2, 8.2, 1.25);
        ctx.fill();
        ctx.fillStyle = clothesColor;
        ctx.fillRect(15.0 + armOffset, 23.7 + bodyBob, 3.4, role === 'blacksmith' ? 2.2 : 4.0);
        ctx.fillStyle = skinColor;
        ctx.fillRect(15.0 + armOffset, (role === 'blacksmith' ? 25.9 : 27.7) + bodyBob, 3.4, role === 'blacksmith' ? 5.0 : 3.2);
      }

      // --- 3. HEAD & EXPRESSIVE ISOMETRIC FACE ---
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.roundRect(8.3, 7.5 + headBob, 15.4, 14.9, 6.6);
      ctx.fill();

      ctx.fillStyle = skinColor;
      ctx.beginPath();
      ctx.roundRect(9.2, 8.3 + headBob, 13.6, 13.4, 5.8);
      ctx.fill();

      // Warm top-left highlight & gentle chin shadow
      const headGrad = ctx.createRadialGradient(14.0, 11.6 + headBob, 1, 16, 15 + headBob, 7.4);
      headGrad.addColorStop(0, 'rgba(255, 255, 255, 0.26)');
      headGrad.addColorStop(0.62, 'rgba(255, 255, 255, 0)');
      headGrad.addColorStop(1, 'rgba(110, 40, 14, 0.22)');
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.roundRect(9.2, 8.3 + headBob, 13.6, 13.4, 5.8);
      ctx.fill();

      // Side ears for front view
      if (dirIndex === 0) {
        ctx.fillStyle = outline;
        ctx.fillRect(8.0, 13.9 + headBob, 1.4, 3.4);
        ctx.fillRect(22.6, 13.9 + headBob, 1.4, 3.4);
        ctx.fillStyle = skinColor;
        ctx.fillRect(8.4, 14.3 + headBob, 1.2, 2.6);
        ctx.fillRect(22.4, 14.3 + headBob, 1.2, 2.6);
      }

      if (dirIndex === 0) {
        // Warm cheek blush
        ctx.fillStyle = 'rgba(244, 63, 94, 0.34)';
        ctx.beginPath();
        ctx.ellipse(11.3, 17.5 + headBob, 1.9, 1.0, 0, 0, Math.PI * 2);
        ctx.ellipse(20.7, 17.5 + headBob, 1.9, 1.0, 0, 0, Math.PI * 2);
        ctx.fill();

        // Expressive Eyebrows
        ctx.fillStyle = hairColor;
        ctx.fillRect(11.8, 12.1 + headBob, 2.9, 0.95);
        ctx.fillRect(17.3, 12.1 + headBob, 2.9, 0.95);

        // Crisp Sclera + Deep Iris Eyes + Catchlights
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(11.9, 13.4 + headBob, 2.9, 3.0);
        ctx.fillRect(17.2, 13.4 + headBob, 2.9, 3.0);

        ctx.fillStyle = '#17131d';
        ctx.fillRect(12.3, 13.5 + headBob, 2.3, 2.8);
        ctx.fillRect(17.4, 13.5 + headBob, 2.3, 2.8);

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(12.5, 13.8 + headBob, 1.0, 1.0);
        ctx.fillRect(17.6, 13.8 + headBob, 1.0, 1.0);
        ctx.fillRect(13.7, 15.3 + headBob, 0.6, 0.6);
        ctx.fillRect(18.8, 15.3 + headBob, 0.6, 0.6);

        // Subtle pixel nose & friendly smile
        ctx.fillStyle = 'rgba(124, 45, 18, 0.32)';
        ctx.fillRect(15.6, 16.4 + headBob, 0.9, 0.9);

        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(14.5, 18.6 + headBob);
        ctx.quadraticCurveTo(16, 19.5 + headBob, 17.5, 18.6 + headBob);
        ctx.stroke();

        // Distinct Elder & Blacksmith facial hair
        if (role === 'elder') {
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.moveTo(11.8, 17.8 + headBob);
          ctx.lineTo(20.2, 17.8 + headBob);
          ctx.lineTo(18.4, 22.8 + headBob);
          ctx.lineTo(13.6, 22.8 + headBob);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 0.6;
          ctx.stroke();
        } else if (role === 'blacksmith') {
          ctx.fillStyle = '#451a03';
          ctx.fillRect(12.2, 18.8 + headBob, 7.6, 2.6);
        }
      } else if (dirIndex === 1) {
        ctx.fillStyle = 'rgba(244, 63, 94, 0.32)';
        ctx.beginPath();
        ctx.ellipse(11.8, 17.5 + headBob, 1.8, 1.0, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = hairColor;
        ctx.fillRect(10.6, 12.1 + headBob, 2.5, 0.95);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(10.6, 13.4 + headBob, 2.6, 2.9);
        ctx.fillStyle = '#17131d';
        ctx.fillRect(10.7, 13.5 + headBob, 2.2, 2.8);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(10.9, 13.8 + headBob, 1.0, 1.0);

        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(10.2, 18.6 + headBob, 2.1, 0.9);
        if (role === 'elder') {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(9.5, 18.2 + headBob, 4.2, 4.0);
        } else if (role === 'blacksmith') {
          ctx.fillStyle = '#451a03';
          ctx.fillRect(10.0, 18.8 + headBob, 4.0, 2.4);
        }
      } else if (dirIndex === 2) {
        ctx.fillStyle = 'rgba(244, 63, 94, 0.32)';
        ctx.beginPath();
        ctx.ellipse(20.2, 17.5 + headBob, 1.8, 1.0, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = hairColor;
        ctx.fillRect(18.9, 12.1 + headBob, 2.5, 0.95);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(18.8, 13.4 + headBob, 2.6, 2.9);
        ctx.fillStyle = '#17131d';
        ctx.fillRect(19.1, 13.5 + headBob, 2.2, 2.8);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(19.2, 13.8 + headBob, 1.0, 1.0);

        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(19.7, 18.6 + headBob, 2.1, 0.9);
        if (role === 'elder') {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(18.3, 18.2 + headBob, 4.2, 4.0);
        } else if (role === 'blacksmith') {
          ctx.fillStyle = '#451a03';
          ctx.fillRect(18.0, 18.8 + headBob, 4.0, 2.4);
        }
      }

      // --- 4. VOLUMETRIC LAYERED HAIR ---
      ctx.fillStyle = hairColor;
      if (dirIndex === 0) {
        ctx.beginPath();
        ctx.arc(16, 11.4 + headBob, 7.6, Math.PI * 0.92, Math.PI * 2.08);
        ctx.fill();
        ctx.strokeStyle = outline;
        ctx.lineWidth = 0.85;
        ctx.stroke();

        ctx.fillStyle = hairColor;
        ctx.fillRect(8.8, 10.6 + headBob, 3.2, 5.2);
        ctx.fillRect(20.0, 10.6 + headBob, 3.2, 5.2);
        ctx.fillRect(11.8, 9.5 + headBob, 8.4, 2.4);
        ctx.fillRect(13.6, 11.2 + headBob, 2.2, 1.5);
        ctx.fillRect(17.2, 11.2 + headBob, 2.0, 1.3);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(16, 8.9 + headBob, 4.6, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();

        if (gender === 'female') {
          ctx.fillStyle = hairColor;
          ctx.fillRect(8.0, 15.0 + headBob, 2.9, 8.6);
          ctx.fillRect(21.1, 15.0 + headBob, 2.9, 8.6);
          const ribbonCol = role === 'florist' ? '#f9a8d4' : role === 'grocer' ? '#4ade80' : '#f472b6';
          ctx.fillStyle = ribbonCol;
          ctx.fillRect(8.0, 17.5 + headBob, 2.9, 1.5);
          ctx.fillRect(21.1, 17.5 + headBob, 2.9, 1.5);
        }
      } else if (dirIndex === 1) {
        ctx.beginPath();
        ctx.arc(16.4, 11.4 + headBob, 7.5, Math.PI * 0.72, Math.PI * 1.98);
        ctx.fill();
        ctx.strokeStyle = outline;
        ctx.lineWidth = 0.85;
        ctx.stroke();

        ctx.fillStyle = hairColor;
        ctx.fillRect(10.0, 10.6 + headBob, 4.4, 3.0);
        ctx.fillRect(17.6, 12.2 + headBob, 5.8, 7.2);
        ctx.fillStyle = skinColor;
        ctx.fillRect(16.2, 14.5 + headBob, 1.8, 2.6);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(16.4, 9.2 + headBob, 4.5, Math.PI * 1.0, Math.PI * 1.75);
        ctx.stroke();

        if (gender === 'female') {
          ctx.fillStyle = hairColor;
          ctx.fillRect(17.4, 15.0 + headBob, 4.5, 9.0);
          ctx.fillStyle = role === 'florist' ? '#f9a8d4' : role === 'grocer' ? '#4ade80' : '#f472b6';
          ctx.fillRect(17.8, 17.2 + headBob, 3.2, 1.4);
        }
      } else if (dirIndex === 2) {
        ctx.beginPath();
        ctx.arc(15.6, 11.4 + headBob, 7.5, Math.PI * 1.02, Math.PI * 2.28);
        ctx.fill();
        ctx.strokeStyle = outline;
        ctx.lineWidth = 0.85;
        ctx.stroke();

        ctx.fillStyle = hairColor;
        ctx.fillRect(17.6, 10.6 + headBob, 4.4, 3.0);
        ctx.fillRect(8.6, 12.2 + headBob, 5.8, 7.2);
        ctx.fillStyle = skinColor;
        ctx.fillRect(14.0, 14.5 + headBob, 1.8, 2.6);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(15.6, 9.2 + headBob, 4.5, Math.PI * 1.25, Math.PI * 2.0);
        ctx.stroke();

        if (gender === 'female') {
          ctx.fillStyle = hairColor;
          ctx.fillRect(10.1, 15.0 + headBob, 4.5, 9.0);
          ctx.fillStyle = role === 'florist' ? '#f9a8d4' : role === 'grocer' ? '#4ade80' : '#f472b6';
          ctx.fillRect(11.0, 17.2 + headBob, 3.2, 1.4);
        }
      } else {
        ctx.beginPath();
        ctx.roundRect(8.4, 6.2 + headBob, 15.2, 15.8, 6.8);
        ctx.fill();
        ctx.strokeStyle = outline;
        ctx.lineWidth = 0.85;
        ctx.stroke();

        ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
        ctx.fillRect(10.5, 19.2 + headBob, 11, 2.4);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(16, 11.4 + headBob, 4.8, Math.PI * 1.18, Math.PI * 1.82);
        ctx.stroke();

        if (gender === 'female') {
          ctx.fillStyle = hairColor;
          ctx.fillRect(9.2, 16.0 + headBob, 3.6, 8.0);
          ctx.fillRect(19.2, 16.0 + headBob, 3.6, 8.0);
          ctx.fillStyle = role === 'florist' ? '#f9a8d4' : role === 'grocer' ? '#4ade80' : '#f472b6';
          ctx.fillRect(9.2, 18.0 + headBob, 3.6, 1.4);
          ctx.fillRect(19.2, 18.0 + headBob, 3.6, 1.4);
        }
      }

      // --- 5. DISTINCTIVE NPC HEADWEAR & SIGNATURES ---
      if (role === 'baker') {
        // Puffy white baker toque hat
        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.ellipse(16, 5.2 + headBob, 7.2, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(16, 5.2 + headBob, 6.4, 2.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(10.4, 6.8 + headBob, 11.2, 2.4);
        ctx.strokeStyle = outline;
        ctx.lineWidth = 0.8;
        ctx.strokeRect(10.4, 6.8 + headBob, 11.2, 2.4);
      } else if (role === 'farmer') {
        // Wide golden straw sun hat with red band
        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.ellipse(16, 8.2 + headBob, 10.6, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#eab308';
        ctx.beginPath();
        ctx.ellipse(16, 8.0 + headBob, 9.8, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ca8a04';
        ctx.beginPath();
        ctx.roundRect(10.8, 3.8 + headBob, 10.4, 4.2, 2.0);
        ctx.fill();
        ctx.strokeStyle = outline;
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(10.8, 6.6 + headBob, 10.4, 1.3);
      } else if (role === 'merchant') {
        // Plum merchant beret with brass feather clasp
        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.ellipse(16, 6.8 + headBob, 8.0, 3.2, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6d28d9';
        ctx.beginPath();
        ctx.ellipse(16, 6.8 + headBob, 7.2, 2.5, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(11.0, 6.4 + headBob, 1.8, 1.6);
      } else if (role === 'florist') {
        // Woven floral crown with daisies & rose buds
        ctx.fillStyle = '#65a30d';
        ctx.fillRect(9.8, 7.6 + headBob, 12.4, 1.8);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(10.8, 7.0 + headBob, 2.4, 2.4);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(14.8, 6.8 + headBob, 2.4, 2.4);
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(18.8, 7.1 + headBob, 2.4, 2.4);
      } else if (role === 'blacksmith') {
        // Crimson forge headband
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(9.0, 8.6 + headBob, 14.0, 2.0);
        ctx.fillStyle = '#fca5a5';
        ctx.fillRect(11.0, 8.9 + headBob, 3.5, 0.7);
      } else if (role === 'grocer') {
        // Fresh coral-amber kerchief headband
        ctx.fillStyle = '#f97316';
        ctx.fillRect(9.2, 8.4 + headBob, 13.6, 2.1);
        ctx.fillStyle = '#fed7aa';
        ctx.fillRect(15.0, 7.8 + headBob, 2.2, 1.8);
      } else if (role === 'settler') {
        // Warm traveler teal hair ribbon
        ctx.fillStyle = '#0d9488';
        ctx.fillRect(9.4, 8.4 + headBob, 13.2, 1.9);
        ctx.fillStyle = '#5eead4';
        ctx.fillRect(18.6, 7.6 + headBob, 2.4, 1.8);
      }

      ctx.restore();
    }

    textures.addSpriteSheet(key, canvas as any, {
      frameWidth: frameW,
      frameHeight: frameH,
    });
  }

  private static createClothingSpritesheets(textures: Phaser.Textures.TextureManager): void {
    const frameW = 64;
    const frameH = 88;
    const totalFrames = 20;

    for (const item of AUNTY_GYI_CATALOG) {
      const genders = ClothingRenderer.getSupportedGendersForItem(item.itemId);
      for (const gender of genders) {
        const key = ClothingSystem.getClothingTextureKey(item.itemId, gender);
        if (textures.exists(key)) continue;

        const canvas = document.createElement('canvas');
        canvas.width = frameW * totalFrames;
        canvas.height = frameH;
        const ctx = canvas.getContext('2d')!;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        for (let f = 0; f < totalFrames; f++) {
          ctx.save();
          ctx.translate(f * frameW, 0);
          ctx.scale(2, 2);
          ClothingRenderer.drawClothingFrame(ctx, item.itemId, gender, f);
          ctx.restore();
        }

        textures.addSpriteSheet(key, canvas as any, {
          frameWidth: frameW,
          frameHeight: frameH,
        });
      }
    }
  }

  // 21. Particle Textures
  private static createParticleTextures(textures: Phaser.Textures.TextureManager) {
    // Wood chip
    if (!textures.exists('particle_wood')) {
      const c = document.createElement('canvas');
      c.width = 6;
      c.height = 6;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#b45309';
      ctx.fillRect(1, 1, 4, 3);
      textures.addCanvas('particle_wood', c);
    }

    // Stone dust
    if (!textures.exists('particle_stone')) {
      const c = document.createElement('canvas');
      c.width = 6;
      c.height = 6;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(1, 1, 3, 3);
      textures.addCanvas('particle_stone', c);
    }

    // Water splash
    if (!textures.exists('particle_water')) {
      const c = document.createElement('canvas');
      c.width = 6;
      c.height = 6;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.arc(3, 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
      textures.addCanvas('particle_water', c);
    }

    // Gold sparkle
    if (!textures.exists('particle_sparkle')) {
      const c = document.createElement('canvas');
      c.width = 8;
      c.height = 8;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(5, 3);
      ctx.lineTo(8, 4);
      ctx.lineTo(5, 5);
      ctx.lineTo(4, 8);
      ctx.lineTo(3, 5);
      ctx.lineTo(0, 4);
      ctx.lineTo(3, 3);
      ctx.closePath();
      ctx.fill();
      textures.addCanvas('particle_sparkle', c);
    }
  }

  // 22. Step 5: Pre-cached Dynamic Night Glows, Isometric House Windows, Rain Streaks & Ground/Water Splashes
  private static createAtmosphereTextures(textures: Phaser.Textures.TextureManager) {
    // Soft warm lantern & house spill glow (128x128)
    if (!textures.exists('fx_glow_warm')) {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      const g = ctx.createRadialGradient(64, 64, 3, 64, 64, 62);
      g.addColorStop(0, 'rgba(255, 240, 178, 0.92)');
      g.addColorStop(0.28, 'rgba(251, 191, 36, 0.48)');
      g.addColorStop(0.62, 'rgba(245, 158, 11, 0.16)');
      g.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      textures.addCanvas('fx_glow_warm', c);
    }

    // Hearth / campfire / forge warm orange glow (96x96)
    if (!textures.exists('fx_glow_fire')) {
      const c = document.createElement('canvas');
      c.width = 96;
      c.height = 96;
      const ctx = c.getContext('2d')!;
      const g = ctx.createRadialGradient(48, 48, 2, 48, 48, 46);
      g.addColorStop(0, 'rgba(254, 243, 199, 0.95)');
      g.addColorStop(0.3, 'rgba(249, 115, 22, 0.52)');
      g.addColorStop(0.68, 'rgba(234, 88, 12, 0.18)');
      g.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 96, 96);
      textures.addCanvas('fx_glow_fire', c);
    }

    // Town Plaza fountain soft welcoming ambient glow (160x160)
    if (!textures.exists('fx_glow_plaza')) {
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 160;
      const ctx = c.getContext('2d')!;
      const g = ctx.createRadialGradient(80, 80, 6, 80, 80, 78);
      g.addColorStop(0, 'rgba(254, 249, 195, 0.78)');
      g.addColorStop(0.35, 'rgba(253, 224, 71, 0.30)');
      g.addColorStop(0.7, 'rgba(186, 230, 253, 0.10)');
      g.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 160, 160);
      textures.addCanvas('fx_glow_plaza', c);
    }

    // Isometric Glowing Window Panes (skewed to left-facing and right-facing building walls)
    const createWindowGlow = (key: string, skewY: number) => {
      if (textures.exists(key)) return;
      const c = document.createElement('canvas');
      c.width = 24;
      c.height = 24;
      const ctx = c.getContext('2d')!;

      const g = ctx.createRadialGradient(12, 12, 1, 12, 12, 11);
      g.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
      g.addColorStop(0.5, 'rgba(251, 191, 36, 0.42)');
      g.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 24, 24);

      ctx.save();
      ctx.translate(12, 12);
      ctx.transform(1, skewY, 0, 1, 0, 0);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.95)';
      ctx.fillRect(-4.5, -5.5, 9, 11);
      ctx.fillStyle = 'rgba(255, 255, 230, 0.9)';
      ctx.fillRect(-3.5, -4.5, 3, 4);
      ctx.fillRect(0.5, -4.5, 3, 4);
      ctx.restore();

      textures.addCanvas(key, c);
    };
    createWindowGlow('fx_window_glow_l', 0.48);
    createWindowGlow('fx_window_glow_r', -0.48);

    // Lightweight Diagonal Rain Streak (10x22)
    if (!textures.exists('fx_rain_drop')) {
      const c = document.createElement('canvas');
      c.width = 10;
      c.height = 22;
      const ctx = c.getContext('2d')!;
      const g = ctx.createLinearGradient(7, 1, 2, 21);
      g.addColorStop(0, 'rgba(186, 230, 253, 0)');
      g.addColorStop(0.35, 'rgba(186, 230, 253, 0.55)');
      g.addColorStop(1, 'rgba(224, 242, 254, 0.88)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(7.5, 1.5);
      ctx.lineTo(2.5, 20.5);
      ctx.stroke();
      textures.addCanvas('fx_rain_drop', c);
    }

    // Ground Rain Splash Ring (18x10)
    if (!textures.exists('fx_rain_splash')) {
      const c = document.createElement('canvas');
      c.width = 18;
      c.height = 10;
      const ctx = c.getContext('2d')!;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(9, 5.5, 6.2, 2.7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.fillRect(6, 2, 1.4, 1.4);
      ctx.fillRect(11, 2.2, 1.4, 1.4);
      textures.addCanvas('fx_rain_splash', c);
    }

    // Water Surface Concentric Rain Ripple (24x12)
    if (!textures.exists('fx_water_rain_ripple')) {
      const c = document.createElement('canvas');
      c.width = 24;
      c.height = 12;
      const ctx = c.getContext('2d')!;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.78)';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.ellipse(12, 6, 9, 4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.52)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(12, 6, 4.5, 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      textures.addCanvas('fx_water_rain_ripple', c);
    }
  }

  // 23. Step 6: Pre-cached Ambient Wildlife (Butterflies, Dragonflies, Fireflies, Songbirds) & Fluttering Leaves
  private static createWildlifeAndNatureFxTextures(textures: Phaser.Textures.TextureManager) {
    // Meadow Butterflies (Saffron-Gold & Sky-Blue) 12x12
    const createButterfly = (key: string, wingOuter: string, wingInner: string) => {
      if (textures.exists(key)) return;
      const c = document.createElement('canvas');
      c.width = 12;
      c.height = 12;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = wingOuter;
      ctx.beginPath();
      ctx.ellipse(3.5, 4.5, 2.8, 3.2, -0.35, 0, Math.PI * 2);
      ctx.ellipse(8.5, 4.5, 2.8, 3.2, 0.35, 0, Math.PI * 2);
      ctx.ellipse(4.0, 8.2, 2.0, 2.1, 0.25, 0, Math.PI * 2);
      ctx.ellipse(8.0, 8.2, 2.0, 2.1, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = wingInner;
      ctx.fillRect(3, 4, 1.5, 1.8);
      ctx.fillRect(7.5, 4, 1.5, 1.8);
      ctx.fillStyle = '#292524';
      ctx.fillRect(5.5, 3, 1, 6);
      textures.addCanvas(key, c);
    };
    createButterfly('fx_butterfly_0', '#f59e0b', '#fef08a');
    createButterfly('fx_butterfly_1', '#38bdf8', '#e0f2fe');

    // Pond Dragonfly (Iridescent Cyan-Teal) 14x12
    if (!textures.exists('fx_dragonfly')) {
      const c = document.createElement('canvas');
      c.width = 14;
      c.height = 12;
      const ctx = c.getContext('2d')!;
      // Translucent wings
      ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.beginPath();
      ctx.ellipse(4.5, 3.5, 3.5, 1.4, -0.3, 0, Math.PI * 2);
      ctx.ellipse(9.5, 3.5, 3.5, 1.4, 0.3, 0, Math.PI * 2);
      ctx.fill();
      // Teal body
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(6, 3, 2, 7.5);
      ctx.fillStyle = '#14b8a6';
      ctx.fillRect(5.5, 2.2, 3, 2);
      textures.addCanvas('fx_dragonfly', c);
    }

    // Night Firefly Warm Glow Orb (14x14)
    if (!textures.exists('fx_firefly')) {
      const c = document.createElement('canvas');
      c.width = 14;
      c.height = 14;
      const ctx = c.getContext('2d')!;
      const g = ctx.createRadialGradient(7, 7, 1, 7, 7, 6.5);
      g.addColorStop(0, 'rgba(254, 249, 195, 1)');
      g.addColorStop(0.38, 'rgba(190, 242, 100, 0.72)');
      g.addColorStop(1, 'rgba(163, 230, 53, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 14, 14);
      textures.addCanvas('fx_firefly', c);
    }

    // Small High-Gliding Songbird (14x10)
    if (!textures.exists('fx_bird')) {
      const c = document.createElement('canvas');
      c.width = 14;
      c.height = 10;
      const ctx = c.getContext('2d')!;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(1.5, 3.5);
      ctx.quadraticCurveTo(4.5, 1.5, 7, 5);
      ctx.quadraticCurveTo(9.5, 1.5, 12.5, 3.5);
      ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.fillRect(6, 4.5, 2, 2);
      textures.addCanvas('fx_bird', c);
    }

    // Fluttering Tree Leaf & Pink Blossom Petal (8x8)
    if (!textures.exists('fx_leaf_flutter')) {
      const c = document.createElement('canvas');
      c.width = 8;
      c.height = 8;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#4d7c0f';
      ctx.beginPath();
      ctx.ellipse(4, 4, 3, 1.7, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#84cc16';
      ctx.fillRect(3, 3, 2, 1.2);
      textures.addCanvas('fx_leaf_flutter', c);
    }

    if (!textures.exists('fx_blossom_petal')) {
      const c = document.createElement('canvas');
      c.width = 8;
      c.height = 8;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#f9a8d4';
      ctx.beginPath();
      ctx.ellipse(4, 4, 2.4, 1.6, -0.4, 0, Math.PI * 2);
      ctx.fill();
      textures.addCanvas('fx_blossom_petal', c);
    }
  }

  // 24. Step 7: World Composition, Zone Identity & Landmark Detail Textures
  private static createStep7CompositionTextures(textures: Phaser.Textures.TextureManager) {
    // 1. Town Plaza Cobble Medallion beneath Fountain (96x48 ground inlay)
    if (!textures.exists('fx_plaza_medallion')) {
      const c = document.createElement('canvas');
      c.width = 96;
      c.height = 48;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(214, 211, 209, 0.34)';
      ctx.beginPath();
      ctx.ellipse(48, 24, 42, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78716c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(48, 24, 40, 19, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(48, 24, 34, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      textures.addCanvas('fx_plaza_medallion', c);
    }

    // 2. Town Stone-Edged Flowerbed (44x26)
    if (!textures.exists('obj_town_flowerbed')) {
      const c = document.createElement('canvas');
      c.width = 44;
      c.height = 26;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#44403c';
      ctx.beginPath();
      ctx.ellipse(22, 16.5, 19.5, 8.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      ctx.ellipse(22, 15.5, 18.5, 8.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.ellipse(22, 14.5, 16.2, 6.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.ellipse(22, 13.5, 14.8, 5.4, 0, 0, Math.PI * 2);
      ctx.fill();
      const blooms: Array<[number, number, string]> = [
        [13, 12, '#f43f5e'],
        [18, 10, '#facc15'],
        [23, 13, '#ec4899'],
        [28, 11, '#c084fc'],
        [31, 14, '#f97316'],
        [16, 15, '#fef08a'],
      ];
      for (const [bx, by, col] of blooms) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      textures.addCanvas('obj_town_flowerbed', c);
    }

    // 3. Shop A-Frame Chalkboard Menu Sign (24x32)
    if (!textures.exists('obj_shop_menu_board')) {
      const c = document.createElement('canvas');
      c.width = 24;
      c.height = 32;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(13.5, 28.5, 8, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c280b';
      ctx.fillRect(5, 8, 14, 19);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(6, 9, 12, 14);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(7.5, 10.5, 9, 11);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(9, 12.5, 6, 1.5);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(9, 15.5, 5, 1.2);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(9, 18, 6, 1.2);
      textures.addCanvas('obj_shop_menu_board', c);
    }

    // 4. Bridge Timber & Stone Abutment Approach Threshold Ramps + Shoreline Bank Blends (64x32 iso overlays)
    for (const dir of ['nw', 'ne', 'se', 'sw'] as const) {
      const key = `fx_bridge_approach_${dir}`;
      if (!textures.exists(key)) {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 32;
        const ctx = c.getContext('2d')!;
        ctx.save();
        this.clipIsoDiamond(ctx);
        this.setIsoUVTransform(ctx);

        // Soft stone-gravel foundation apron feathering gently into earth/sand/grass bank
        ctx.fillStyle = 'rgba(87, 83, 78, 0.34)';
        if (dir === 'nw') ctx.fillRect(0, 4.5, 9.5, 23);
        else if (dir === 'ne') ctx.fillRect(4.5, 0, 23, 9.5);
        else if (dir === 'se') ctx.fillRect(22.5, 4.5, 9.5, 23);
        else ctx.fillRect(4.5, 22.5, 23, 9.5);

        // Stepping flagstone & cobble masonry slabs under the timber ramp
        const stoneCols = ['#78716c', '#a8a29e', '#57534e'];
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = stoneCols[i % stoneCols.length];
          const s = 6.2 + i * 5.2;
          if (dir === 'nw') ctx.fillRect(4.4, s, 3.6, 4.2);
          else if (dir === 'ne') ctx.fillRect(s, 4.4, 4.2, 3.6);
          else if (dir === 'se') ctx.fillRect(24.0, s, 3.6, 4.2);
          else ctx.fillRect(s, 24.0, 4.2, 3.6);
        }

        // Solid masonry stone abutment corner shoulders with sunlit top cap
        const drawShoulder = (ux: number, vy: number, w: number, h: number) => {
          ctx.fillStyle = '#44403c';
          ctx.fillRect(ux, vy, w, h);
          ctx.fillStyle = '#a8a29e';
          ctx.fillRect(ux + 0.4, vy + 0.4, Math.max(1, w - 1.2), Math.max(1, h - 1.2));
        };
        if (dir === 'nw') {
          drawShoulder(0.2, 4.6, 4.4, 3.1);
          drawShoulder(0.2, 24.3, 4.4, 3.1);
        } else if (dir === 'ne') {
          drawShoulder(4.6, 0.2, 3.1, 4.4);
          drawShoulder(24.3, 0.2, 3.1, 4.4);
        } else if (dir === 'se') {
          drawShoulder(27.4, 4.6, 4.4, 3.1);
          drawShoulder(27.4, 24.3, 4.4, 3.1);
        } else {
          drawShoulder(4.6, 27.4, 3.1, 4.4);
          drawShoulder(24.3, 27.4, 3.1, 4.4);
        }

        // Beveled wooden entry ramp planks stepping smoothly up to the bridge deck
        const rampTones = ['#92400e', '#b45309', '#a16207', '#78350f'];
        for (let i = 0; i < 4; i++) {
          const s = 8.0 + i * 4.2;
          ctx.fillStyle = '#451a03';
          if (dir === 'nw') ctx.fillRect(0.2, s - 0.3, 4.8, 3.7);
          else if (dir === 'ne') ctx.fillRect(s - 0.3, 0.2, 3.7, 4.8);
          else if (dir === 'se') ctx.fillRect(27.0, s - 0.3, 4.8, 3.7);
          else ctx.fillRect(s - 0.3, 27.0, 3.7, 4.8);

          ctx.fillStyle = rampTones[i % rampTones.length];
          if (dir === 'nw') ctx.fillRect(0.4, s, 4.2, 3.0);
          else if (dir === 'ne') ctx.fillRect(s, 0.4, 3.0, 4.2);
          else if (dir === 'se') ctx.fillRect(27.4, s, 4.2, 3.0);
          else ctx.fillRect(s, 27.4, 3.0, 4.2);

          // Iron nail heads on ramp planks
          ctx.fillStyle = '#334155';
          if (dir === 'nw') ctx.fillRect(1.6, s + 1.1, 0.9, 0.9);
          else if (dir === 'ne') ctx.fillRect(s + 1.1, 1.6, 0.9, 0.9);
          else if (dir === 'se') ctx.fillRect(29.5, s + 1.1, 0.9, 0.9);
          else ctx.fillRect(s + 1.1, 29.5, 0.9, 0.9);
        }

        ctx.restore();
        textures.addCanvas(key, c);
      }

      // Soft stone & mossy water-bank contact blend painted underneath bridge abutments
      const bankKey = `fx_bridge_bank_blend_${dir}`;
      if (!textures.exists(bankKey)) {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 32;
        const ctx = c.getContext('2d')!;
        ctx.save();
        this.clipIsoDiamond(ctx);
        this.setIsoUVTransform(ctx);
        ctx.fillStyle = 'rgba(30, 41, 59, 0.32)';
        if (dir === 'nw') ctx.fillRect(0, 2, 4.8, 28);
        else if (dir === 'ne') ctx.fillRect(2, 0, 28, 4.8);
        else if (dir === 'se') ctx.fillRect(27.2, 2, 4.8, 28);
        else ctx.fillRect(2, 27.2, 28, 4.8);

        ctx.fillStyle = 'rgba(120, 113, 108, 0.72)';
        if (dir === 'nw') ctx.fillRect(0, 5, 2.6, 22);
        else if (dir === 'ne') ctx.fillRect(5, 0, 22, 2.6);
        else if (dir === 'se') ctx.fillRect(29.4, 5, 2.6, 22);
        else ctx.fillRect(5, 29.4, 22, 2.6);
        ctx.restore();
        textures.addCanvas(bankKey, c);
      }
    }

    // 5. Homestead Avenue Stone Intersection Corner Marker (64x32)
    if (!textures.exists('fx_homestead_corner')) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 32;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(120, 113, 108, 0.42)';
      ctx.beginPath();
      ctx.ellipse(32, 16, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(28, 14, 3, 2);
      ctx.fillRect(34, 16, 2.5, 1.5);
      ctx.fillRect(30, 17.5, 3, 1.5);
      textures.addCanvas('fx_homestead_corner', c);
    }

    // 6. Wild Meadows: Lush Blossom Patch (34x24) & Sunlit Meadow Stones (32x20)
    if (!textures.exists('obj_meadow_blossoms')) {
      const c = document.createElement('canvas');
      c.width = 34;
      c.height = 24;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(17, 18, 12, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4d7c0f';
      ctx.beginPath();
      ctx.ellipse(17, 16, 11, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(10, 11, 2, 5);
      ctx.fillRect(16, 9, 2, 7);
      ctx.fillRect(23, 10, 2, 6);
      const pts: Array<[number, number, string]> = [
        [11, 10, '#f472b6'],
        [17, 8, '#fef08a'],
        [24, 9, '#93c5fd'],
        [20, 13, '#ffffff'],
        [13, 14, '#fde047'],
      ];
      for (const [fx, fy, col] of pts) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      textures.addCanvas('obj_meadow_blossoms', c);
    }

    if (!textures.exists('obj_meadow_stones')) {
      const c = document.createElement('canvas');
      c.width = 32;
      c.height = 20;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.beginPath();
      ctx.ellipse(16, 14.5, 11, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      ctx.ellipse(13, 12, 6.5, 3.6, -0.1, 0, Math.PI * 2);
      ctx.ellipse(21, 13.5, 4.5, 2.6, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a8a29e';
      ctx.beginPath();
      ctx.ellipse(12.5, 11, 4, 2, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(16, 13, 3, 2);
      textures.addCanvas('obj_meadow_stones', c);
    }

    // 7. Mirror Lake: Dual Lilypad Cluster (40x26), Shore Sedge (30x34), Shore Pebbles (30x18), Driftwood (36x20)
    if (!textures.exists('obj_lilypad_cluster')) {
      const c = document.createElement('canvas');
      c.width = 40;
      c.height = 26;
      const ctx = c.getContext('2d')!;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(20, 15, 16, 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(14, 14, 7.5, 0.4, Math.PI * 1.9);
      ctx.lineTo(14, 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(14, 14, 6, 0.45, Math.PI * 1.85);
      ctx.lineTo(14, 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(26, 16, 6, 0.3, Math.PI * 1.8);
      ctx.lineTo(26, 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fdf2f8';
      ctx.beginPath();
      ctx.arc(15, 11, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(26, 13.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(14.3, 10.3, 1.4, 1.4);
      textures.addCanvas('obj_lilypad_cluster', c);
    }

    if (!textures.exists('obj_shore_sedge')) {
      const c = document.createElement('canvas');
      c.width = 30;
      c.height = 34;
      const ctx = c.getContext('2d')!;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(15, 29, 9.5, 3.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#166534';
      ctx.lineWidth = 1.8;
      for (const [ex, ey] of [[8, 12], [12, 8], [16, 7], [20, 10], [23, 15]]) {
        ctx.beginPath();
        ctx.moveTo(15, 29);
        ctx.quadraticCurveTo((15 + ex) / 2, ey + 6, ex, ey);
        ctx.stroke();
      }
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(15, 28);
      ctx.lineTo(15.5, 11);
      ctx.stroke();
      textures.addCanvas('obj_shore_sedge', c);
    }

    if (!textures.exists('obj_shore_pebbles')) {
      const c = document.createElement('canvas');
      c.width = 30;
      c.height = 18;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(120, 93, 55, 0.25)';
      ctx.beginPath();
      ctx.ellipse(15, 12, 10, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      ctx.ellipse(11, 11, 4, 2.2, -0.2, 0, Math.PI * 2);
      ctx.ellipse(18, 12, 3.5, 2, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d6d3d1';
      ctx.fillRect(10, 10, 2, 1);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(21, 9.5, 2.5, 2);
      textures.addCanvas('obj_shore_pebbles', c);
    }

    if (!textures.exists('obj_driftwood')) {
      const c = document.createElement('canvas');
      c.width = 36;
      c.height = 20;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
      ctx.beginPath();
      ctx.ellipse(18, 14.5, 13, 3.8, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78716c';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(7, 13);
      ctx.quadraticCurveTo(18, 11, 29, 9);
      ctx.stroke();
      ctx.strokeStyle = '#a8a29e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, 12);
      ctx.quadraticCurveTo(18, 10, 28, 8.5);
      ctx.stroke();
      ctx.strokeStyle = '#78716c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, 10);
      ctx.lineTo(24, 6);
      ctx.stroke();
      textures.addCanvas('obj_driftwood', c);
    }

    // 7B. Step 32 Silverbrook Riverbank Natural Environment Sprites
    if (!textures.exists('obj_river_rock_cluster')) {
      const c = document.createElement('canvas');
      c.width = 42;
      c.height = 26;
      const ctx = c.getContext('2d')!;
      // Water ripple & wet waterline shadow
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.56)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(21, 17, 17, 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Main river boulder
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.ellipse(18, 15, 10, 5.5, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.ellipse(17, 13.5, 8, 4, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.ellipse(15.5, 12, 4.5, 2.2, -0.1, 0, Math.PI * 2);
      ctx.fill();
      // Moss cap & wet stones
      ctx.fillStyle = '#4d7c0f';
      ctx.fillRect(14, 11, 4, 2);
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.ellipse(29, 16.5, 5.5, 3.4, 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(27, 15, 3, 1.5);
      textures.addCanvas('obj_river_rock_cluster', c);
    }

    if (!textures.exists('obj_cattail_reeds')) {
      const c = document.createElement('canvas');
      c.width = 32;
      c.height = 38;
      const ctx = c.getContext('2d')!;
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.48)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(16, 33, 10, 3.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Slender emerald blades
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 1.6;
      for (const [bx, tx, ty] of [[13, 8, 15], [15, 13, 10], [17, 19, 11], [19, 24, 16]] as const) {
        ctx.beginPath();
        ctx.moveTo(bx, 33);
        ctx.quadraticCurveTo((bx + tx) * 0.5, ty + 8, tx, ty);
        ctx.stroke();
      }
      // Cattail stems & brown heads
      ctx.strokeStyle = '#4d7c0f';
      ctx.lineWidth = 1.4;
      for (const [sx, ty] of [[12, 6], [20, 8]] as const) {
        ctx.beginPath();
        ctx.moveTo(sx + 2, 33);
        ctx.lineTo(sx, ty);
        ctx.stroke();
        ctx.fillStyle = '#78350f';
        ctx.fillRect(sx - 1.5, ty + 2, 3, 6.5);
        ctx.fillStyle = '#a16207';
        ctx.fillRect(sx - 1, ty + 3, 1.4, 4);
      }
      textures.addCanvas('obj_cattail_reeds', c);
    }

    if (!textures.exists('obj_river_fern')) {
      const c = document.createElement('canvas');
      c.width = 32;
      c.height = 26;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(20, 48, 22, 0.28)';
      ctx.beginPath();
      ctx.ellipse(16, 20, 10, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [dx, dy, col] of [
        [-9, -6, '#15803d'],
        [9, -5, '#166534'],
        [-6, -11, '#22c55e'],
        [6, -10, '#16a34a'],
        [0, -13, '#4ade80'],
      ] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(16, 20);
        ctx.quadraticCurveTo(16 + dx * 0.55, 19 + dy * 0.7, 16 + dx, 20 + dy);
        ctx.stroke();
      }
      textures.addCanvas('obj_river_fern', c);
    }

    if (!textures.exists('obj_river_flower_bank')) {
      const c = document.createElement('canvas');
      c.width = 30;
      c.height = 22;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#3f6212';
      ctx.beginPath();
      ctx.ellipse(15, 16, 9, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(9, 13, 3, 2);
      ctx.fillRect(17, 12, 3, 2);
      // Blue forget-me-nots & white river daisies
      for (const [fx, fy, col] of [[10, 11, '#60a5fa'], [15, 9, '#f8fafc'], [20, 11, '#93c5fd'], [13, 14, '#fef08a']] as const) {
        ctx.fillStyle = col;
        ctx.fillRect(fx, fy, 3, 3);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(fx + 1, fy + 1, 1, 1);
      }
      textures.addCanvas('obj_river_flower_bank', c);
    }

    if (!textures.exists('obj_mossy_bank_stone')) {
      const c = document.createElement('canvas');
      c.width = 34;
      c.height = 22;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(28, 25, 23, 0.28)';
      ctx.beginPath();
      ctx.ellipse(17, 16, 11, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#57534e';
      ctx.beginPath();
      ctx.ellipse(14, 14, 7.5, 4, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      ctx.ellipse(13.5, 12.8, 5, 2.4, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(10, 11, 5, 2);
      ctx.fillStyle = '#84cc16';
      ctx.fillRect(11, 11, 3, 1);
      ctx.fillStyle = '#a8a29e';
      ctx.beginPath();
      ctx.ellipse(23, 15.5, 4, 2.2, 0.1, 0, Math.PI * 2);
      ctx.fill();
      textures.addCanvas('obj_mossy_bank_stone', c);
    }

    // 7C. Step 35.5 Organic Lakeside & Creekside Willows, Bushes, Fallen Branches & Water Plants
    if (!textures.exists('obj_tree_willow')) {
      const c = document.createElement('canvas');
      c.width = 86;
      c.height = 98;
      const ctx = c.getContext('2d')!;
      // Soft SE ground shadow
      const sh = ctx.createRadialGradient(45, 86, 4, 45, 86, 28);
      sh.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
      sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.ellipse(45, 86, 26, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Gnarled willow trunk & mossy root flares
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.moveTo(36, 86);
      ctx.quadraticCurveTo(38, 66, 39, 44);
      ctx.lineTo(47, 44);
      ctx.quadraticCurveTo(48, 66, 51, 86);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.fillRect(40, 48, 4.5, 36);
      ctx.fillStyle = '#4d7c0f';
      ctx.fillRect(37, 81, 4, 3);
      ctx.fillRect(46, 82, 4, 2.5);

      // Crown & draping weeping willow curtains
      const crownBlobs: Array<[number, number, number, string]> = [
        [43, 30, 21, '#14532d'],
        [27, 37, 15, '#166534'],
        [59, 37, 15, '#15803d'],
        [43, 24, 17, '#16a34a'],
        [33, 27, 13, '#22c55e'],
        [51, 25, 11, '#4ade80'],
      ];
      for (const [bx, by, br, col] of crownBlobs) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      // Graceful hanging willow vines
      const vines: Array<[number, number, number, string]> = [
        [18, 38, 68, '#166534'],
        [23, 36, 73, '#15803d'],
        [29, 35, 71, '#22c55e'],
        [35, 38, 66, '#16a34a'],
        [49, 37, 68, '#22c55e'],
        [55, 36, 74, '#15803d'],
        [61, 38, 70, '#166534'],
        [66, 40, 65, '#14532d'],
      ];
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      for (const [vx, vy0, vy1, col] of vines) {
        ctx.strokeStyle = col;
        ctx.beginPath();
        ctx.moveTo(vx, vy0);
        ctx.quadraticCurveTo(vx + (vx < 43 ? -2 : 2), (vy0 + vy1) * 0.5, vx, vy1);
        ctx.stroke();
      }
      textures.addCanvas('obj_tree_willow', c);
    }

    if (!textures.exists('obj_shore_bush')) {
      const c = document.createElement('canvas');
      c.width = 38;
      c.height = 28;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.ellipse(20, 22, 13, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [bx, by, rx, ry, col] of [
        [19, 16, 12, 7.5, '#14532d'],
        [13, 16, 7.5, 6, '#166534'],
        [25, 16, 7.5, 6, '#15803d'],
        [19, 13, 9, 6, '#22c55e'],
        [16, 11, 5, 3.5, '#4ade80'],
      ] as const) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle lakeside blossoms
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(13, 12, 2, 2);
      ctx.fillRect(23, 13, 2, 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(19, 10, 2, 2);
      textures.addCanvas('obj_shore_bush', c);
    }

    if (!textures.exists('obj_fallen_branch')) {
      const c = document.createElement('canvas');
      c.width = 38;
      c.height = 20;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.ellipse(19, 15, 13.5, 3.8, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#57361c';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(7, 13.5);
      ctx.quadraticCurveTo(18, 12, 30, 10);
      ctx.stroke();
      ctx.strokeStyle = '#855832';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(8, 12.5);
      ctx.quadraticCurveTo(18, 11, 29, 9.5);
      ctx.stroke();
      // Fork & tiny sprout
      ctx.strokeStyle = '#57361c';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(21, 11);
      ctx.lineTo(25, 6.5);
      ctx.stroke();
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(14, 10.5, 4, 2);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(25, 5.5, 2.5, 2);
      textures.addCanvas('obj_fallen_branch', c);
    }

    if (!textures.exists('obj_water_plant')) {
      const c = document.createElement('canvas');
      c.width = 30;
      c.height = 32;
      const ctx = c.getContext('2d')!;
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.52)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(15, 27, 9.5, 3.4, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (const [lx, ly, col] of [
        [9, 15, '#15803d'],
        [21, 15, '#166534'],
        [15, 11, '#22c55e'],
      ] as const) {
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(15, 27);
        ctx.lineTo(lx, ly + 3);
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 3.2, 5.2, lx < 15 ? -0.35 : lx > 15 ? 0.35 : 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(14, 7.5, 2, 2);
      textures.addCanvas('obj_water_plant', c);
    }

    // 8. Whispering Forest: Mossy Tree Stump (34x30) & Fallen Mossy Log (42x24)
    if (!textures.exists('obj_tree_stump')) {
      const c = document.createElement('canvas');
      c.width = 34;
      c.height = 30;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(17, 23, 12, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.moveTo(10, 22);
      ctx.lineTo(12, 12);
      ctx.lineTo(22, 12);
      ctx.lineTo(24, 22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.fillRect(13, 13, 6, 9);
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.ellipse(17, 12, 5.5, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(17, 12, 3, 1.3, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#65a30d';
      ctx.beginPath();
      ctx.arc(12, 21, 2.5, 0, Math.PI * 2);
      ctx.arc(22, 20, 2, 0, Math.PI * 2);
      ctx.fill();
      textures.addCanvas('obj_tree_stump', c);
    }

    if (!textures.exists('obj_mossy_log')) {
      const c = document.createElement('canvas');
      c.width = 42;
      c.height = 24;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(21, 18, 16, 4.5, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.roundRect(7, 10, 27, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.roundRect(8, 10.5, 24, 5, 3);
      ctx.fill();
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.ellipse(33, 14, 2.5, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#65a30d';
      ctx.beginPath();
      ctx.ellipse(16, 10.5, 5, 2, 0, 0, Math.PI * 2);
      ctx.ellipse(24, 11.2, 4, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(19, 8.5, 2, 1.8);
      textures.addCanvas('obj_mossy_log', c);
    }

    // 9. Quarry & Outskirts: Scree (36x22), Crag (44x36), Ore Cart (46x40), Stacked Stone Blocks (40x32)
    if (!textures.exists('obj_quarry_scree')) {
      const c = document.createElement('canvas');
      c.width = 36;
      c.height = 22;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.ellipse(18, 15, 13, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [rx, ry, rw, rh, col] of [
        [10, 12, 6, 4, '#52525b'],
        [18, 11, 7, 4.5, '#71717a'],
        [24, 14, 5, 3, '#52525b'],
        [14, 15, 5, 3, '#a1a1aa'],
      ] as const) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(rx, ry, rw, rh, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      textures.addCanvas('obj_quarry_scree', c);
    }

    if (!textures.exists('obj_quarry_crag')) {
      const c = document.createElement('canvas');
      c.width = 44;
      c.height = 36;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
      ctx.beginPath();
      ctx.ellipse(24.5, 28.5, 16, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f3f46';
      ctx.beginPath();
      ctx.moveTo(8, 26);
      ctx.lineTo(14, 10);
      ctx.lineTo(25, 6);
      ctx.lineTo(36, 14);
      ctx.lineTo(35, 27);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#71717a';
      ctx.beginPath();
      ctx.moveTo(11, 25);
      ctx.lineTo(15, 12);
      ctx.lineTo(25, 8);
      ctx.lineTo(28, 25);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d4d4d8';
      ctx.beginPath();
      ctx.moveTo(15, 12);
      ctx.lineTo(25, 8);
      ctx.lineTo(22, 16);
      ctx.closePath();
      ctx.fill();
      textures.addCanvas('obj_quarry_crag', c);
    }

    if (!textures.exists('obj_ore_cart')) {
      const c = document.createElement('canvas');
      c.width = 46;
      c.height = 40;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
      ctx.beginPath();
      ctx.ellipse(24.5, 33.5, 18, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Iron wheels
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(14, 30, 4.5, 0, Math.PI * 2);
      ctx.arc(31, 30, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.fillRect(13, 29, 2, 2);
      ctx.fillRect(30, 29, 2, 2);
      // Timber cart hopper
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.moveTo(8, 16);
      ctx.lineTo(37, 16);
      ctx.lineTo(34, 29);
      ctx.lineTo(11, 29);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.fillRect(11, 18, 23, 9);
      ctx.fillStyle = '#334155';
      ctx.fillRect(9, 21, 27, 2);
      // Heaped quarry granite & iron ore
      ctx.fillStyle = '#71717a';
      ctx.beginPath();
      ctx.arc(16, 15, 5, 0, Math.PI * 2);
      ctx.arc(24, 13, 6, 0, Math.PI * 2);
      ctx.arc(31, 15, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(22, 10, 2, 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(16, 13, 2, 1.5);
      textures.addCanvas('obj_ore_cart', c);
    }

    if (!textures.exists('obj_quarry_blocks')) {
      const c = document.createElement('canvas');
      c.width = 40;
      c.height = 32;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
      ctx.beginPath();
      ctx.ellipse(21.5, 26.5, 16, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cut granite masonry blocks
      ctx.fillStyle = '#52525b';
      ctx.fillRect(7, 17, 13, 9);
      ctx.fillRect(21, 18, 12, 8);
      ctx.fillStyle = '#a1a1aa';
      ctx.fillRect(7, 15, 13, 3);
      ctx.fillRect(21, 16, 12, 3);
      ctx.fillStyle = '#71717a';
      ctx.fillRect(13, 9, 13, 8);
      ctx.fillStyle = '#d4d4d8';
      ctx.fillRect(13, 8, 13, 2.5);
      textures.addCanvas('obj_quarry_blocks', c);
    }

    // 10. Farm District: Young Sprout Row (34x22), Harvest Crates (36x28), Stone-Well Water Trough (38x28)
    if (!textures.exists('obj_crop_sprouts')) {
      const c = document.createElement('canvas');
      c.width = 34;
      c.height = 22;
      const ctx = c.getContext('2d')!;
      for (const [sx, sy] of [[9, 15], [17, 13], [25, 15], [13, 18], [21, 18]]) {
        ctx.fillStyle = '#15803d';
        ctx.fillRect(sx - 1, sy - 3, 2, 4);
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.ellipse(sx - 2, sy - 3, 2.4, 1.4, -0.4, 0, Math.PI * 2);
        ctx.ellipse(sx + 2, sy - 3, 2.4, 1.4, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      textures.addCanvas('obj_crop_sprouts', c);
    }

    if (!textures.exists('obj_farm_crates')) {
      const c = document.createElement('canvas');
      c.width = 36;
      c.height = 28;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(19.5, 23.5, 14, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c280b';
      ctx.fillRect(6, 12, 15, 11);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(7, 13, 13, 9);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(7, 13, 13, 3.5);
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.arc(11, 11, 2.8, 0, Math.PI * 2);
      ctx.arc(16, 11.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.fillRect(10.5, 8, 1.5, 1.5);
      ctx.fillStyle = '#d6b484';
      ctx.beginPath();
      ctx.ellipse(25, 18, 5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.fillRect(23, 13, 4, 1.5);
      textures.addCanvas('obj_farm_crates', c);
    }

    if (!textures.exists('obj_farm_trough')) {
      const c = document.createElement('canvas');
      c.width = 38;
      c.height = 28;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(20.5, 23.5, 15, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.roundRect(6, 12, 26, 11, 3);
      ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.fillRect(8, 12, 22, 4);
      ctx.fillStyle = '#334155';
      ctx.fillRect(10, 16, 2, 6);
      ctx.fillRect(26, 16, 2, 6);
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.ellipse(19, 14, 9.5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(15, 13.5, 5, 1);
      textures.addCanvas('obj_farm_trough', c);
    }
  }

  /**
   * Step 14: Cozy Fishing Pier Pergola Canopy with Hanging Lantern & Dock Flower Barrel Planter
   */
  private static createStep14ScenicProps(textures: Phaser.Textures.TextureManager) {
    // 1. Timber Shade Pergola / Gazebo Corner Canopy with Hanging Lantern (64x72, originY=0.88)
    if (!textures.exists('obj_pier_pergola')) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 72;
      const ctx = c.getContext('2d')!;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(32, 63, 21, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rear & front stout cedar support posts with iron footings
      ctx.fillStyle = '#451a03';
      ctx.fillRect(15, 28, 4.5, 34);
      ctx.fillRect(44.5, 28, 4.5, 34);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(15.5, 28, 2, 33);
      ctx.fillRect(45, 28, 2, 33);
      ctx.fillStyle = '#334155';
      ctx.fillRect(14.5, 59, 5.5, 3);
      ctx.fillRect(44, 59, 5.5, 3);

      // Diagonal timber knee-braces
      ctx.strokeStyle = '#5c280b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(19, 36);
      ctx.lineTo(26, 29);
      ctx.moveTo(45, 36);
      ctx.lineTo(38, 29);
      ctx.stroke();

      // Pitched cozy shingled awning roof
      ctx.fillStyle = '#5c260a';
      ctx.beginPath();
      ctx.moveTo(8, 30);
      ctx.lineTo(32, 13);
      ctx.lineTo(56, 30);
      ctx.lineTo(52, 33);
      ctx.lineTo(12, 33);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#9a3412';
      ctx.beginPath();
      ctx.moveTo(10, 29);
      ctx.lineTo(32, 14);
      ctx.lineTo(54, 29);
      ctx.closePath();
      ctx.fill();

      // Roof shingle courses & sunlit ridge beam
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1.2;
      for (const ry of [20, 24, 27]) {
        const inset = (29 - ry) * 1.1;
        ctx.beginPath();
        ctx.moveTo(12 + inset, ry);
        ctx.lineTo(52 - inset, ry);
        ctx.stroke();
      }
      ctx.fillStyle = '#d97706';
      ctx.fillRect(28, 12.5, 8, 2.5);

      // Hanging brass & amber glass pier lantern centered under ridge
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(31, 30, 2, 6);
      ctx.beginPath();
      ctx.roundRect(27.5, 35, 9, 11, 2);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(29, 37, 6, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(31, 39.5, 2, 2);

      // Climbing vine flourish on left post
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(17.5, 42, 3.2, 0, Math.PI * 2);
      ctx.arc(16.5, 50, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(18, 41, 1.5, 0, Math.PI * 2);
      ctx.fill();

      textures.addCanvas('obj_pier_pergola', c);
    }

    // 2. Rope-Bound Dock Flower Barrel & Bollard Planter (34x38, originY=0.86)
    if (!textures.exists('obj_pier_planter')) {
      const c = document.createElement('canvas');
      c.width = 34;
      c.height = 38;
      const ctx = c.getContext('2d')!;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(18, 33, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#5c3a21';
      ctx.beginPath();
      ctx.roundRect(8, 18, 18, 15, [0, 0, 3, 3]);
      ctx.fill();
      ctx.fillStyle = '#8c5e3c';
      ctx.fillRect(9.5, 19, 6, 13);

      ctx.fillStyle = '#d6b484';
      ctx.fillRect(8, 21, 18, 2);
      ctx.fillRect(8, 28, 18, 2);

      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(17, 15, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(16.5, 14, 6.2, 0, Math.PI * 2);
      ctx.fill();

      for (const [bx, by, col] of [
        [13, 12, '#38bdf8'],
        [19, 11, '#fde047'],
        [16, 16, '#fb7185'],
        [21, 15, '#fef08a'],
      ] as const) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(bx, by, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }

      textures.addCanvas('obj_pier_planter', c);
    }
  }

  // ===========================================================================
  // STEP 16: HAND-HELD TOOL SPRITES & IMPACT CHIP PARTICLE TEXTURES
  // ===========================================================================
  private static createActionToolAndParticleSprites(textures: Phaser.Textures.TextureManager): void {
    const outline = '#1b1411';

    // 1. Woodcutter's Axe (28x28, grip near bottom-left [6,22])
    if (!textures.exists('tool_axe')) {
      const c = document.createElement('canvas');
      c.width = 28;
      c.height = 28;
      const ctx = c.getContext('2d')!;

      // Oak handle outline & fill
      ctx.lineCap = 'round';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(6, 22);
      ctx.lineTo(20, 8);
      ctx.stroke();

      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(6, 22);
      ctx.lineTo(20, 8);
      ctx.stroke();

      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(6.5, 21.5);
      ctx.lineTo(18.5, 9.5);
      ctx.stroke();

      // Forged steel axe blade (extending outward toward upper-left/top of head)
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.moveTo(15, 6);
      ctx.lineTo(22.5, 5.5);
      ctx.lineTo(24.5, 13.5);
      ctx.quadraticCurveTo(19, 15.5, 16, 11.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(16, 7);
      ctx.lineTo(21.6, 6.7);
      ctx.lineTo(23.2, 12.6);
      ctx.quadraticCurveTo(19, 14, 16.8, 11);
      ctx.closePath();
      ctx.fill();

      // Gleaming sharpened edge bevel
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(20.6, 6.8);
      ctx.lineTo(23.1, 12.6);
      ctx.lineTo(21.4, 12.8);
      ctx.lineTo(19.4, 7.6);
      ctx.closePath();
      ctx.fill();

      textures.addCanvas('tool_axe', c);
    }

    // 2. Miner's Pickaxe (28x28, grip near [6,22])
    if (!textures.exists('tool_pickaxe')) {
      const c = document.createElement('canvas');
      c.width = 28;
      c.height = 28;
      const ctx = c.getContext('2d')!;

      ctx.lineCap = 'round';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(6, 22);
      ctx.lineTo(20, 8);
      ctx.stroke();

      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(6, 22);
      ctx.lineTo(20, 8);
      ctx.stroke();

      // Curved double-tipped iron pick head
      ctx.lineJoin = 'round';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(11.5, 4.5);
      ctx.quadraticCurveTo(19.5, 7.5, 24, 15.5);
      ctx.stroke();

      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(11.5, 4.5);
      ctx.quadraticCurveTo(19.5, 7.5, 24, 15.5);
      ctx.stroke();

      // Bright tempered pick tips + brass collar
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(11.5, 4.5);
      ctx.lineTo(14.8, 5.4);
      ctx.moveTo(22.6, 12.4);
      ctx.lineTo(24, 15.5);
      ctx.stroke();

      ctx.fillStyle = '#d97706';
      ctx.fillRect(17.5, 6.8, 3.2, 3.2);

      textures.addCanvas('tool_pickaxe', c);
    }

    // 3. Farmer's Curved Scythe (28x28, grip near [6,22])
    if (!textures.exists('tool_scythe')) {
      const c = document.createElement('canvas');
      c.width = 28;
      c.height = 28;
      const ctx = c.getContext('2d')!;

      ctx.lineCap = 'round';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.moveTo(5.5, 22.5);
      ctx.quadraticCurveTo(13, 14, 19.5, 6.5);
      ctx.stroke();

      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(5.5, 22.5);
      ctx.quadraticCurveTo(13, 14, 19.5, 6.5);
      ctx.stroke();

      // Sweeping crescent steel scythe blade
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.moveTo(18, 6);
      ctx.quadraticCurveTo(25.5, 6.5, 25.5, 16.5);
      ctx.quadraticCurveTo(22.5, 11, 17, 9);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(18.4, 6.8);
      ctx.quadraticCurveTo(24.4, 7.2, 24.4, 15.2);
      ctx.quadraticCurveTo(22, 10.6, 17.6, 8.6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.moveTo(19, 7);
      ctx.quadraticCurveTo(23.8, 7.6, 24.2, 14.5);
      ctx.quadraticCurveTo(22.5, 9.6, 18.8, 7.8);
      ctx.closePath();
      ctx.fill();

      textures.addCanvas('tool_scythe', c);
    }

    // 4. Hunter's Carved Spear-Knife (28x28, grip near [6,22])
    if (!textures.exists('tool_hunt')) {
      const c = document.createElement('canvas');
      c.width = 28;
      c.height = 28;
      const ctx = c.getContext('2d')!;

      ctx.lineCap = 'round';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.moveTo(5.5, 22.5);
      ctx.lineTo(16.5, 11.5);
      ctx.stroke();

      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(5.5, 22.5);
      ctx.lineTo(16.5, 11.5);
      ctx.stroke();

      // Brass crossguard
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(14, 9.5);
      ctx.lineTo(18.5, 14);
      ctx.stroke();

      // Leaf-point steel blade
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.moveTo(15.5, 10.5);
      ctx.lineTo(24.5, 3.5);
      ctx.lineTo(17.5, 12.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(16.2, 10.6);
      ctx.lineTo(23.6, 4.4);
      ctx.lineTo(17.4, 11.8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(16.6, 10.4);
      ctx.lineTo(23.2, 4.7);
      ctx.lineTo(18.2, 10.6);
      ctx.closePath();
      ctx.fill();

      textures.addCanvas('tool_hunt', c);
    }

    // 4B. Crafted Crocodile Hunting Spear (36x36, grip near [7,29], tip at [31,5])
    if (!textures.exists('tool_hunting_spear')) {
      const c = document.createElement('canvas');
      c.width = 36;
      c.height = 36;
      const ctx = c.getContext('2d')!;

      ctx.lineCap = 'round';
      // Long ash-hardwood spear shaft with dark outline
      ctx.strokeStyle = outline;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(5, 31);
      ctx.lineTo(24, 12);
      ctx.stroke();

      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(5, 31);
      ctx.lineTo(24, 12);
      ctx.stroke();

      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(6, 30);
      ctx.lineTo(23, 13);
      ctx.stroke();

      // Leather grip wrap near base & brass ferrule collar near spearhead
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(9, 27);
      ctx.lineTo(13, 23);
      ctx.stroke();

      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(22.2, 13.8);
      ctx.lineTo(24.5, 11.5);
      ctx.stroke();

      // Broad leaf-shaped forged iron spearhead
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.moveTo(22.5, 11);
      ctx.lineTo(32.5, 3.5);
      ctx.lineTo(25, 13.5);
      ctx.quadraticCurveTo(22.8, 13.2, 22.5, 11);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(23.5, 11.2);
      ctx.lineTo(31.4, 4.6);
      ctx.lineTo(24.8, 12.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(24.0, 10.8);
      ctx.lineTo(31.0, 4.9);
      ctx.lineTo(26.2, 10.6);
      ctx.closePath();
      ctx.fill();

      textures.addCanvas('tool_hunting_spear', c);
    }

    // 4B. Oak & Iron Water Bucket (28x28) for carried water indicator
    if (!textures.exists('tool_water_bucket')) {
      const c = document.createElement('canvas');
      c.width = 28;
      c.height = 28;
      const ctx = c.getContext('2d')!;

      // Wire bail handle
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(14, 11, 7, Math.PI, 0, false);
      ctx.stroke();

      // Bucket outline & oak staves
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.moveTo(6.5, 10.5);
      ctx.lineTo(21.5, 10.5);
      ctx.lineTo(19.5, 24.5);
      ctx.lineTo(8.5, 24.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.moveTo(7.5, 11.5);
      ctx.lineTo(20.5, 11.5);
      ctx.lineTo(18.7, 23.5);
      ctx.lineTo(9.3, 23.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#d97706';
      ctx.fillRect(10.5, 13, 3.5, 9.5);

      // Iron hoops
      ctx.fillStyle = '#475569';
      ctx.fillRect(8.3, 15.5, 11.4, 1.8);
      ctx.fillRect(9.1, 20.5, 9.8, 1.8);

      // Shimmering water top
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.ellipse(14, 11.5, 6, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(11, 10.8, 4.5, 1.2);

      textures.addCanvas('tool_water_bucket', c);
    }

    // 5. Crisp Impact Chip Particle Sprites (10x10)
    if (!textures.exists('fx_chip_wood')) {
      const c = document.createElement('canvas');
      c.width = 10;
      c.height = 10;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#92400e';
      ctx.fillRect(2, 3, 6, 3);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(3, 3.5, 4, 1.5);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(5, 6, 3, 2);
      textures.addCanvas('fx_chip_wood', c);
    }

    if (!textures.exists('fx_chip_stone')) {
      const c = document.createElement('canvas');
      c.width = 10;
      c.height = 10;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#64748b';
      ctx.fillRect(2, 3, 4, 4);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(2.5, 3.5, 2, 2);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(6, 2, 2.5, 2.5);
      textures.addCanvas('fx_chip_stone', c);
    }

    if (!textures.exists('fx_chip_grass')) {
      const c = document.createElement('canvas');
      c.width = 10;
      c.height = 10;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#15803d';
      ctx.fillRect(2, 4, 5, 2.5);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(4, 2, 3.5, 4);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(6, 6, 2, 2);
      textures.addCanvas('fx_chip_grass', c);
    }

    if (!textures.exists('fx_hit_spark')) {
      const c = document.createElement('canvas');
      c.width = 10;
      c.height = 10;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(4, 1, 2, 8);
      ctx.fillRect(1, 4, 8, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(4, 4, 2, 2);
      textures.addCanvas('fx_hit_spark', c);
    }
  }

  // 28. Step 65 Countryside Market, Covered Pavilion, 4 Wooden Fence Gates, 5 Lamps, Corner-Post Lamp Caps, Trees, Flowers & Props
  private static createStep65CountrysideAndDecorSprites(textures: Phaser.Textures.TextureManager) {
    const makeCanvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return [c, c.getContext('2d')!];
    };

    const cloneCanvas = (source: HTMLCanvasElement | HTMLImageElement): HTMLCanvasElement => {
      const w = Math.max(1, (source as HTMLCanvasElement).width || 32);
      const h = Math.max(1, (source as HTMLCanvasElement).height || 32);
      const [copy, copyCtx] = makeCanvas(w, h);
      copyCtx.drawImage(source as CanvasImageSource, 0, 0);
      return copy;
    };

    const regBoth = (name: string, canvas: HTMLCanvasElement) => {
      if (!textures.exists(`obj_${name}`)) textures.addCanvas(`obj_${name}`, cloneCanvas(canvas));
      if (!textures.exists(`bld_${name}`)) textures.addCanvas(`bld_${name}`, cloneCanvas(canvas));
    };

    const registerAlias = (targetKey: string, sourceKey: string) => {
      if (textures.exists(targetKey) || !textures.exists(sourceKey)) return;
      const src = textures.get(sourceKey).getSourceImage() as HTMLCanvasElement | HTMLImageElement | null;
      if (!src) return;
      textures.addCanvas(targetKey, cloneCanvas(src));
    };

    const regBothFromKey = (name: string, sourceKey: string) => {
      registerAlias(`obj_${name}`, sourceKey);
      registerAlias(`bld_${name}`, sourceKey);
    };

    // === A. 4 NEW WOODEN FENCE GATES (64x56, anchor originY = 38/56) ===
    const drawStyledGate = (
      variant: 'fence_gate_tall' | 'fence_gate_double' | 'fence_gate_decorative' | 'fence_gate_heavy',
      axis: 'nw_se' | 'ne_sw',
      isOpen: boolean
    ) => {
      const [c, ctx] = makeCanvas(64, 56);
      const p1 = axis === 'nw_se' ? { x: 16, y: 30 } : { x: 48, y: 30 };
      const p2 = axis === 'nw_se' ? { x: 48, y: 46 } : { x: 16, y: 46 };
      const postH = variant === 'fence_gate_tall' ? 28 : variant === 'fence_gate_heavy' ? 23 : 21;

      const drawPost = (px: number, py: number) => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
        ctx.beginPath();
        ctx.ellipse(px, py + 2, 5.2, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();

        const pw = variant === 'fence_gate_heavy' ? 7 : 6;
        ctx.fillStyle = '#3b1504';
        ctx.fillRect(px - pw / 2, py - postH, pw, postH);
        ctx.fillStyle = variant === 'fence_gate_heavy' ? '#6d2e0b' : '#92400e';
        ctx.fillRect(px - pw / 2 + 0.6, py - postH, pw - 2.2, postH);

        // Cap
        ctx.fillStyle = variant === 'fence_gate_heavy' ? '#475569' : '#d97706';
        ctx.fillRect(px - pw / 2 - 0.6, py - postH - 2, pw + 1.2, 2.5);
        if (variant === 'fence_gate_decorative') {
          ctx.fillStyle = '#f472b6';
          ctx.beginPath();
          ctx.arc(px, py - postH - 3, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        // Iron straps
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(px - pw / 2 - 0.4, py - 15, pw + 0.8, 2);
        ctx.fillRect(px - pw / 2 - 0.4, py - 7, pw + 0.8, 2);
      };

      const drawLeafSegment = (sx: number, sy: number, ex: number, ey: number, leafH = 14) => {
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sx, sy + 2);
        ctx.lineTo(ex, ey + 2);
        ctx.stroke();

        // Pickets
        const steps = variant === 'fence_gate_heavy' ? [0.18, 0.38, 0.58, 0.78] : [0.22, 0.5, 0.78];
        for (const t of steps) {
          const vx = sx + (ex - sx) * t;
          const vy = sy + (ey - sy) * t;
          ctx.fillStyle = variant === 'fence_gate_heavy' ? '#451a03' : '#5c2808';
          ctx.fillRect(vx - 1.6, vy - leafH - 2, 3.2, leafH);
          ctx.fillStyle = variant === 'fence_gate_heavy' ? '#92400e' : '#d97706';
          ctx.fillRect(vx - 1, vy - leafH - 2, 2, leafH);
        }

        // Crossbars
        const barOffsets = variant === 'fence_gate_heavy' ? [4, 10, 15] : [5, 14];
        for (const oy of barOffsets) {
          ctx.strokeStyle = variant === 'fence_gate_heavy' ? '#1e293b' : '#451a03';
          ctx.lineWidth = variant === 'fence_gate_heavy' ? 4.4 : 3.6;
          ctx.beginPath();
          ctx.moveTo(sx, sy - oy);
          ctx.lineTo(ex, ey - oy);
          ctx.stroke();

          ctx.strokeStyle = variant === 'fence_gate_heavy' ? '#78350f' : '#b45309';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(sx, sy - oy);
          ctx.lineTo(ex, ey - oy);
          ctx.stroke();
        }

        if (variant === 'fence_gate_decorative') {
          const mx = (sx + ex) / 2;
          const my = (sy + ey) / 2;
          ctx.fillStyle = '#16a34a';
          ctx.fillRect(mx - 4, my - 15, 8, 2.5);
          ctx.fillStyle = '#fb7185';
          ctx.fillRect(mx - 2.5, my - 16, 2.2, 2.2);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(mx + 1, my - 15.5, 2.2, 2.2);
        } else if (variant === 'fence_gate_heavy') {
          const mx = (sx + ex) / 2;
          const my = (sy + ey) / 2;
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(mx - 1.5, my - 11, 3, 2.4);
        } else {
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(ex - (ex - sx) * 0.2 - 1.2, ey - (ey - sy) * 0.2 - 11, 2.4, 2.2);
        }
      };

      drawPost(p1.x, p1.y);

      if (variant === 'fence_gate_tall') {
        // Overhead carved timber arch connecting both posts
        ctx.strokeStyle = '#3b1504';
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y - postH + 1);
        ctx.quadraticCurveTo((p1.x + p2.x) / 2, (p1.y + p2.y) / 2 - postH - 7, p2.x, p2.y - postH + 1);
        ctx.stroke();
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y - postH + 1);
        ctx.quadraticCurveTo((p1.x + p2.x) / 2, (p1.y + p2.y) / 2 - postH - 7, p2.x, p2.y - postH + 1);
        ctx.stroke();
      }

      if (!isOpen) {
        if (variant === 'fence_gate_double') {
          const mx = (p1.x + p2.x) / 2;
          const my = (p1.y + p2.y) / 2;
          drawLeafSegment(p1.x, p1.y, mx, my, 15);
          drawLeafSegment(p2.x, p2.y, mx, my, 15);
          // Brass center lock clasp
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(mx - 1.5, my - 12, 3, 4);
        } else {
          drawLeafSegment(p1.x, p1.y, p2.x, p2.y, variant === 'fence_gate_tall' ? 17 : 14);
        }
      } else {
        if (variant === 'fence_gate_double') {
          const swing1 = axis === 'nw_se' ? { x: p1.x + 9, y: p1.y - 6 } : { x: p1.x - 9, y: p1.y - 6 };
          const swing2 = axis === 'nw_se' ? { x: p2.x + 9, y: p2.y - 6 } : { x: p2.x - 9, y: p2.y - 6 };
          drawLeafSegment(p1.x, p1.y, swing1.x, swing1.y, 15);
          drawLeafSegment(p2.x, p2.y, swing2.x, swing2.y, 15);
        } else {
          const swingTarget =
            axis === 'nw_se' ? { x: p1.x + 14, y: p1.y - 8 } : { x: p1.x - 14, y: p1.y - 8 };
          drawLeafSegment(p1.x, p1.y, swingTarget.x, swingTarget.y, variant === 'fence_gate_tall' ? 17 : 14);
        }
      }

      drawPost(p2.x, p2.y);
      return c;
    };

    for (const gv of [
      'fence_gate_tall',
      'fence_gate_double',
      'fence_gate_decorative',
      'fence_gate_heavy',
    ] as const) {
      if (!textures.exists(`obj_${gv}_closed_nw_se`)) {
        textures.addCanvas(`obj_${gv}_closed_nw_se`, drawStyledGate(gv, 'nw_se', false));
      }
      if (!textures.exists(`obj_${gv}_closed_ne_sw`)) {
        textures.addCanvas(`obj_${gv}_closed_ne_sw`, drawStyledGate(gv, 'ne_sw', false));
      }
      if (!textures.exists(`obj_${gv}_open_nw_se`)) {
        textures.addCanvas(`obj_${gv}_open_nw_se`, drawStyledGate(gv, 'nw_se', true));
      }
      if (!textures.exists(`obj_${gv}_open_ne_sw`)) {
        textures.addCanvas(`obj_${gv}_open_ne_sw`, drawStyledGate(gv, 'ne_sw', true));
      }
      regBothFromKey(gv, `obj_${gv}_closed_nw_se`);
    }

    // === B. 5 NEW LAMPS + 6 CORNER-POST LAMP OVERLAYS ===
    const drawCornerLampHead = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      topY: number,
      style: 'lantern' | 'lamp_tall_wood' | 'lamp_rustic_farm' | 'lamp_garden' | 'lamp_stone_wood' | 'lamp_fence_small'
    ) => {
      // Soft halo bloom
      const grad = ctx.createRadialGradient(cx, topY - 4, 1, cx, topY - 4, 13);
      grad.addColorStop(0, 'rgba(253, 224, 71, 0.48)');
      grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, topY - 4, 13, 0, Math.PI * 2);
      ctx.fill();

      if (style === 'lamp_tall_wood') {
        // Extended finial pole + side iron bracket + warm lantern
        ctx.fillStyle = '#451a03';
        ctx.fillRect(cx - 2, topY - 12, 4, 12);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(cx - 1, topY - 12, 9, 2);
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(cx + 4, topY - 10, 6, 7);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(cx + 5, topY - 9, 4, 5);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(cx + 6, topY - 8, 2, 3);
      } else if (style === 'lamp_rustic_farm') {
        // Copper pitched hood & warm amber core right on cap
        ctx.fillStyle = '#451a03';
        ctx.fillRect(cx - 2.5, topY - 4, 5, 4);
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(cx - 4, topY - 11, 8, 7);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(cx - 2.5, topY - 9.8, 5, 4.6);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(cx - 1.3, topY - 8.8, 2.6, 2.6);
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.moveTo(cx - 6, topY - 11);
        ctx.lineTo(cx + 6, topY - 11);
        ctx.lineTo(cx, topY - 15);
        ctx.closePath();
        ctx.fill();
      } else if (style === 'lamp_garden') {
        // Flared wrought-iron lantern globe with emerald ivy accent
        ctx.fillStyle = '#334155';
        ctx.fillRect(cx - 3.5, topY - 2, 7, 2);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(cx - 4.5, topY - 10, 9, 8);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(cx - 3, topY - 8.5, 6, 5.2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 1.2, topY - 7.5, 2.4, 3);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(cx - 5.5, topY - 10);
        ctx.lineTo(cx + 5.5, topY - 10);
        ctx.lineTo(cx, topY - 14);
        ctx.closePath();
        ctx.fill();
      } else if (style === 'lamp_stone_wood') {
        // Carved stone collar + timber pagoda lamp head
        ctx.fillStyle = '#78716c';
        ctx.fillRect(cx - 5, topY - 3, 10, 3);
        ctx.fillStyle = '#451a03';
        ctx.fillRect(cx - 4, topY - 10, 8, 7);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(cx - 2.5, topY - 8.8, 5, 4.5);
        ctx.fillStyle = '#57534e';
        ctx.beginPath();
        ctx.moveTo(cx - 6.5, topY - 10);
        ctx.lineTo(cx + 6.5, topY - 10);
        ctx.lineTo(cx, topY - 14.5);
        ctx.closePath();
        ctx.fill();
      } else if (style === 'lamp_fence_small') {
        // Neat square brass-framed fence cap lantern
        ctx.fillStyle = '#78350f';
        ctx.fillRect(cx - 4, topY - 2, 8, 2.5);
        ctx.fillStyle = '#292524';
        ctx.fillRect(cx - 3.5, topY - 8.5, 7, 6.5);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(cx - 2.3, topY - 7.3, 4.6, 4.2);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(cx - 1, topY - 6.3, 2, 2.2);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(cx - 4.8, topY - 10, 9.6, 1.8);
      } else {
        // Classic lantern mounted onto corner post
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(cx - 3.5, topY - 2, 7, 2);
        ctx.fillStyle = '#1c1917';
        ctx.beginPath();
        ctx.roundRect(cx - 4, topY - 11, 8, 9, 1.5);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(cx - 2.6, topY - 9.4, 5.2, 6);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(cx - 1.2, topY - 8, 2.4, 3.2);
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.moveTo(cx - 5, topY - 11);
        ctx.lineTo(cx + 5, topY - 11);
        ctx.lineTo(cx, topY - 14.2);
        ctx.closePath();
        ctx.fill();
      }
    };

    // Corner-post overlays match obj_fence_corner_post_m* (64x56, post top center ~ x=32, y=16)
    for (const lampType of [
      'lantern',
      'lamp_tall_wood',
      'lamp_rustic_farm',
      'lamp_garden',
      'lamp_stone_wood',
      'lamp_fence_small',
    ] as const) {
      const [c, ctx] = makeCanvas(64, 56);
      drawCornerLampHead(ctx, 32, 16, lampType);
      const key = `fx_corner_lamp_${lampType}`;
      if (!textures.exists(key)) textures.addCanvas(key, c);
    }

    // Standalone 5 New Lamp Posts (54x64, originY=0.9 -> foot at y=58)
    const drawStandaloneLamp = (
      lampType: 'lamp_tall_wood' | 'lamp_rustic_farm' | 'lamp_garden' | 'lamp_stone_wood' | 'lamp_fence_small'
    ) => {
      const [c, ctx] = makeCanvas(54, 64);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(28, 57.5, 10, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();

      const halo = ctx.createRadialGradient(27, 56, 2, 27, 56, 22);
      halo.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
      halo.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.ellipse(27, 56, 22, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (lampType === 'lamp_stone_wood') {
        ctx.fillStyle = '#57534e';
        ctx.fillRect(20, 44, 14, 14);
        ctx.fillStyle = '#a8a29e';
        ctx.fillRect(21, 45, 5, 12);
        ctx.fillStyle = '#5c2808';
        ctx.fillRect(24, 24, 6, 21);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(24.5, 24, 3, 20);
        drawCornerLampHead(ctx, 27, 25, 'lamp_stone_wood');
      } else if (lampType === 'lamp_fence_small') {
        ctx.fillStyle = '#451a03';
        ctx.fillRect(22, 52, 10, 6);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(24, 36, 6, 17);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(24.5, 36, 2.5, 16);
        drawCornerLampHead(ctx, 27, 36, 'lamp_fence_small');
      } else if (lampType === 'lamp_garden') {
        // Stone plinth + dark green fluted post + flower ring
        ctx.fillStyle = '#44403c';
        ctx.fillRect(21, 53, 12, 5);
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(27, 52, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f472b6';
        ctx.fillRect(23, 50, 2, 2);
        ctx.fillRect(29, 51, 2, 2);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(25, 23, 4, 29);
        drawCornerLampHead(ctx, 27, 24, 'lamp_garden');
      } else if (lampType === 'lamp_rustic_farm') {
        ctx.fillStyle = '#451a03';
        ctx.fillRect(21.5, 53, 11, 5);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(24.2, 24, 5.6, 29);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(24.6, 25, 2.2, 27);
        drawCornerLampHead(ctx, 27, 24, 'lamp_rustic_farm');
      } else {
        // lamp_tall_wood
        ctx.fillStyle = '#44403c';
        ctx.fillRect(21, 54, 12, 4);
        ctx.fillStyle = '#5c2808';
        ctx.fillRect(24.5, 19, 5, 35);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(25, 20, 2.2, 33);
        drawCornerLampHead(ctx, 27, 21, 'lamp_tall_wood');
      }
      regBoth(lampType, c);
    };

    for (const lt of [
      'lamp_tall_wood',
      'lamp_rustic_farm',
      'lamp_garden',
      'lamp_stone_wood',
      'lamp_fence_small',
    ] as const) {
      drawStandaloneLamp(lt);
    }

    // === C. EXPANDED FLOWERS & NON-SOLID GROUND DECOR (36x32, originY=0.72..0.84) ===
    const drawFlowerPatch = (
      id: string,
      petals: string[],
      tallStalks = false,
      potStyle: 'none' | 'wood' | 'stone' = 'none'
    ) => {
      const [c, ctx] = makeCanvas(36, 32);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.beginPath();
      ctx.ellipse(18, 27, potStyle === 'none' ? 12 : 9, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();

      if (potStyle !== 'none') {
        ctx.fillStyle = potStyle === 'wood' ? '#78350f' : '#57534e';
        ctx.beginPath();
        ctx.roundRect(10, 17, 16, 11, 2);
        ctx.fill();
        ctx.fillStyle = potStyle === 'wood' ? '#334155' : '#a8a29e';
        ctx.fillRect(10, 20, 16, 1.8);
        ctx.fillStyle = '#451a03';
        ctx.fillRect(11, 16, 14, 2);
      }

      // Lush leaf cushion
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.ellipse(18, potStyle === 'none' ? 21 : 14, 11, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(17.5, potStyle === 'none' ? 19.5 : 13, 8.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      const spots = tallStalks
        ? [
            [12, 10],
            [18, 7],
            [24, 10],
            [15, 14],
            [21, 14],
          ]
        : [
            [11, 17],
            [15, 14],
            [19, 17],
            [23, 14],
            [25, 19],
            [13, 21],
          ];
      spots.forEach(([fx, fy], idx) => {
        const yOff = potStyle === 'none' ? fy : fy - 5;
        if (tallStalks) {
          ctx.strokeStyle = '#166534';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(fx, 21);
          ctx.lineTo(fx, yOff + 2);
          ctx.stroke();
        }
        const col = petals[idx % petals.length];
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(fx, yOff, tallStalks ? 3.1 : 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(fx - 0.8, yOff - 0.8, 1.6, 1.6);
      });
      regBoth(id, c);
    };

    drawFlowerPatch('decor_wildflower_patch', ['#facc15', '#fb7185', '#f8fafc', '#c084fc']);
    drawFlowerPatch('decor_colorful_flowers', ['#ef4444', '#facc15', '#38bdf8', '#f472b6']);
    drawFlowerPatch('decor_rose_bush', ['#e11d48', '#f43f5e', '#be123c']);
    drawFlowerPatch('decor_sunflower_cluster', ['#facc15', '#eab308', '#f59e0b'], true);
    drawFlowerPatch('decor_lavender_patch', ['#a855f7', '#c084fc', '#9333ea'], true);
    drawFlowerPatch('decor_white_blossom', ['#ffffff', '#f1f5f9', '#fef9c3']);
    drawFlowerPatch('decor_dense_flowers', ['#fb7185', '#facc15', '#c084fc', '#fb923c', '#38bdf8']);
    drawFlowerPatch('decor_wood_flower_pot', ['#ef4444', '#facc15', '#c084fc'], false, 'wood');
    drawFlowerPatch('decor_stone_flower_pot', ['#f472b6', '#ffffff', '#38bdf8'], false, 'stone');
    drawFlowerPatch('decor_ground_flower', ['#bef264', '#facc15', '#fb7185']);
    regBothFromKey('flower_pot', 'obj_flower_pot');
    regBothFromKey('flowerbed', 'obj_town_flowerbed');
    regBothFromKey('flower_stand', 'obj_flower_stand');

    // === D. DECORATIVE TREES & BUSHES (Solid) ===
    const drawDecorTree = (
      id: string,
      canopyColor: string,
      highlightColor: string,
      accentKind: 'none' | 'blossom' | 'fruit' | 'pine'
    ) => {
      const [c, ctx] = makeCanvas(56, 72);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.beginPath();
      ctx.ellipse(28, 63, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Trunk
      ctx.fillStyle = '#451a03';
      ctx.fillRect(24, 42, 8, 20);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(25, 43, 3.5, 18);

      if (accentKind === 'pine') {
        for (const [ty, rw] of [
          [46, 18],
          [34, 15],
          [22, 11],
        ] as const) {
          ctx.fillStyle = canopyColor;
          ctx.beginPath();
          ctx.moveTo(28, ty - 18);
          ctx.lineTo(28 + rw, ty);
          ctx.lineTo(28 - rw, ty);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = highlightColor;
          ctx.beginPath();
          ctx.moveTo(28, ty - 18);
          ctx.lineTo(28, ty);
          ctx.lineTo(28 - rw, ty);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        ctx.fillStyle = canopyColor;
        ctx.beginPath();
        ctx.arc(28, 28, 17, 0, Math.PI * 2);
        ctx.arc(19, 32, 11, 0, Math.PI * 2);
        ctx.arc(37, 32, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = highlightColor;
        ctx.beginPath();
        ctx.arc(24, 24, 12, 0, Math.PI * 2);
        ctx.fill();

        if (accentKind === 'blossom') {
          for (const [bx, by] of [
            [18, 24],
            [26, 18],
            [35, 25],
            [22, 33],
            [32, 34],
          ]) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(bx, by, 3, 3);
            ctx.fillStyle = '#f43f5e';
            ctx.fillRect(bx + 1, by + 1, 1.5, 1.5);
          }
        } else if (accentKind === 'fruit') {
          for (const [fx, fy] of [
            [19, 25],
            [28, 20],
            [36, 27],
            [24, 34],
          ]) {
            ctx.fillStyle = '#dc2626';
            ctx.beginPath();
            ctx.arc(fx, fy, 2.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(fx - 1, fy - 1.5, 1.2, 1.2);
          }
        }
      }
      regBoth(id, c);
    };

    drawDecorTree('decor_tree_small', '#15803d', '#22c55e', 'none');
    drawDecorTree('decor_tree_blossom', '#f472b6', '#fbcfe8', 'blossom');
    drawDecorTree('decor_tree_fruit', '#166534', '#22c55e', 'fruit');
    drawDecorTree('decor_tree_tall_pine', '#0f766e', '#14b8a6', 'pine');

    const drawDecorBush = (id: string, flowering: boolean) => {
      const [c, ctx] = makeCanvas(40, 34);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
      ctx.beginPath();
      ctx.ellipse(20, 28, 13, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.arc(20, 19, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(18.5, 17, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(16.5, 14.5, 5, 0, Math.PI * 2);
      ctx.fill();
      if (flowering) {
        for (const [px, py, col] of [
          [14, 15, '#fb7185'],
          [22, 14, '#facc15'],
          [25, 20, '#f472b6'],
          [17, 22, '#ffffff'],
        ] as const) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      regBoth(id, c);
    };

    drawDecorBush('decor_bush_green', false);
    drawDecorBush('decor_bush_round', true);

    // === E. GARDEN DECOR, OUTDOOR FURNITURE & FARM DECOR PROPS ===
    // 1) Wood & Stone Planters
    const drawPlanterBox = (id: string, stone: boolean) => {
      const [c, ctx] = makeCanvas(40, 34);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.beginPath();
      ctx.ellipse(20, 28.5, 15, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = stone ? '#57534e' : '#78350f';
      ctx.fillRect(6, 17, 28, 11);
      ctx.fillStyle = stone ? '#a8a29e' : '#b45309';
      ctx.fillRect(7, 17, 26, 3);
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.ellipse(20, 15, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [fx, fy, col] of [
        [12, 13, '#ef4444'],
        [18, 12, '#facc15'],
        [24, 14, '#c084fc'],
        [28, 13, '#fb7185'],
      ] as const) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      regBoth(id, c);
    };
    drawPlanterBox('decor_wood_planter', false);
    drawPlanterBox('decor_stone_planter', true);

    // 2) Flower Basket (non-solid)
    {
      const [c, ctx] = makeCanvas(34, 30);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.ellipse(17, 25, 10, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(17, 15, 7, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.roundRect(9, 16, 16, 9, 3);
      ctx.fill();
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(10, 14, 14, 3);
      for (const [fx, col] of [
        [12, '#f43f5e'],
        [17, '#facc15'],
        [22, '#c084fc'],
      ] as const) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(fx, 14, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      regBoth('decor_flower_basket', c);
    }

    // 3) Stone Cluster (non-solid pebbles)
    {
      const [c, ctx] = makeCanvas(36, 26);
      for (const [sx, sy, rx, ry, col] of [
        [12, 16, 6, 4, '#57534e'],
        [21, 17, 7, 4.5, '#78716c'],
        [16, 19, 4.5, 3, '#a8a29e'],
        [26, 14, 4, 2.5, '#64748b'],
      ] as const) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2, rx, ry * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(10, 17, 3, 2);
      regBoth('decor_stone_cluster', c);
    }

    // 4) Garden Wooden Post & Farm Sign
    const drawPostSign = (id: string, withBoard: boolean) => {
      const [c, ctx] = makeCanvas(38, 46);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(19, 41, 10, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c2808';
      ctx.fillRect(16.5, 18, 5, 23);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(17, 18, 2.5, 22);
      if (withBoard) {
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.roundRect(6, 9, 26, 14, 2.5);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(8, 11, 22, 10);
        ctx.fillStyle = '#15803d';
        ctx.fillRect(10, 13, 6, 6);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(18, 14, 10, 1.8);
        ctx.fillRect(18, 17.5, 8, 1.5);
      } else {
        ctx.fillStyle = '#d97706';
        ctx.fillRect(15, 15, 8, 3);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(14, 37, 4, 3);
      }
      regBoth(id, c);
    };
    drawPostSign('decor_garden_post', false);
    drawPostSign('decor_farm_sign', true);

    // 5) Stone Bench, Wood Table, Picnic Set
    {
      const [c, ctx] = makeCanvas(42, 28);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.beginPath();
      ctx.ellipse(21, 23.5, 18, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#57534e';
      ctx.fillRect(9, 15, 5, 8);
      ctx.fillRect(28, 15, 5, 8);
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(5, 11, 32, 5);
      ctx.fillStyle = '#e7e5e4';
      ctx.fillRect(6, 11, 30, 1.8);
      regBoth('decor_stone_bench', c);
    }
    {
      const [c, ctx] = makeCanvas(44, 34);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(22, 28, 17, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#451a03';
      ctx.fillRect(10, 18, 3.5, 10);
      ctx.fillRect(30.5, 18, 3.5, 10);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(6, 12, 32, 6.5);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(7, 12, 30, 2);
      // Small ceramic teapot + cups
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(18, 8.5, 5, 4);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(26, 9.5, 3, 3);
      regBoth('decor_wood_table', c);
    }
    {
      const [c, ctx] = makeCanvas(52, 38);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(26, 31, 22, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c2808';
      ctx.fillRect(12, 20, 28, 9);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(6, 22, 40, 4);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(11, 13, 30, 6);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(21, 13, 10, 6);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(22, 14, 8, 2);
      regBoth('decor_picnic_set', c);
    }

    // 6) Farm Decor aliases + Countryside Market Props
    regBothFromKey('decor_hay_bale', 'obj_hay_bale');
    regBothFromKey('decor_water_barrel', 'obj_barrel');
    regBothFromKey('decor_produce_crates', 'obj_crate_fruit');

    // === F. COUNTRYSIDE MARKET & REST PAVILION WORLD PROPS ===
    registerAlias('obj_countryside_hay_bale', 'obj_hay_bale');
    registerAlias('obj_countryside_produce_crates', 'obj_crate_fruit');
    registerAlias('obj_countryside_flower_barrel', 'obj_flower_pot');
    registerAlias('obj_countryside_bench', 'obj_bench');
    registerAlias('obj_countryside_lamp', 'obj_lamp_rustic_farm');
    registerAlias('obj_countryside_sign_farm', 'obj_decor_farm_sign');
    registerAlias('obj_countryside_wildflowers', 'obj_decor_wildflower_patch');
    registerAlias('obj_countryside_rest_table', 'obj_decor_wood_table');

    // 1) Countryside Covered Rest Pavilion (78x74)
    if (!textures.exists('obj_countryside_pavilion')) {
      const [c, ctx] = makeCanvas(78, 74);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
      ctx.beginPath();
      ctx.ellipse(39, 63, 33, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // Timber floor deck
      ctx.fillStyle = '#78350f';
      ctx.fillRect(13, 52, 52, 10);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(15, 52, 48, 4);
      // 4 sturdy timber pillars
      ctx.fillStyle = '#451a03';
      ctx.fillRect(16, 26, 4.5, 29);
      ctx.fillRect(57.5, 26, 4.5, 29);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(23, 24, 3.5, 28);
      ctx.fillRect(51.5, 24, 3.5, 28);
      // Pitched cozy shingle gazebo roof
      ctx.fillStyle = '#9a3412';
      ctx.beginPath();
      ctx.moveTo(39, 4);
      ctx.lineTo(72, 27);
      ctx.lineTo(6, 27);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c2410c';
      ctx.beginPath();
      ctx.moveTo(39, 4);
      ctx.lineTo(39, 27);
      ctx.lineTo(6, 27);
      ctx.closePath();
      ctx.fill();
      // Roof trim + hanging center warm lantern
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(37, 27, 4, 3);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(36, 30, 6, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(38, 32, 2, 3);
      textures.addCanvas('obj_countryside_pavilion', c);
    }

    // 2) Horse Cart — Produce & Flowers (76x64)
    const drawMarketCart = (texKey: string, flowerCart: boolean) => {
      if (textures.exists(texKey)) return;
      const [c, ctx] = makeCanvas(76, 64);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
      ctx.beginPath();
      ctx.ellipse(38, 53, 30, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cart tongue shafts on left
      ctx.strokeStyle = '#5c2808';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(8, 44);
      ctx.lineTo(22, 41);
      ctx.stroke();
      // Cart bed
      ctx.fillStyle = '#78350f';
      ctx.fillRect(20, 32, 42, 16);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(21, 32, 40, 4);
      // Goods on cart
      if (flowerCart) {
        for (const [bx, col] of [
          [26, '#fb7185'],
          [34, '#facc15'],
          [42, '#c084fc'],
          [50, '#38bdf8'],
          [56, '#f43f5e'],
        ] as const) {
          ctx.fillStyle = '#16a34a';
          ctx.beginPath();
          ctx.arc(bx, 31, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(bx, 29, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.arc(28, 30, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(38, 30, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(48, 30, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(56, 30.5, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
      // Canopy awning frame + striped cloth
      ctx.fillStyle = '#451a03';
      ctx.fillRect(22, 14, 2.5, 18);
      ctx.fillRect(57, 14, 2.5, 18);
      const stripes = flowerCart
        ? ['#be185d', '#fdf2f8', '#be185d', '#fdf2f8', '#be185d']
        : ['#15803d', '#fef9c3', '#15803d', '#fef9c3', '#15803d'];
      for (let i = 0; i < stripes.length; i++) {
        ctx.fillStyle = stripes[i];
        ctx.fillRect(19 + i * 8.4, 12, 8.4, 9);
      }
      // Spoked wooden wheels
      for (const wx of [29, 53]) {
        ctx.strokeStyle = '#3b1504';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(wx, 49, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(wx - 6, 49);
        ctx.lineTo(wx + 6, 49);
        ctx.moveTo(wx, 43);
        ctx.lineTo(wx, 55);
        ctx.stroke();
      }
      textures.addCanvas(texKey, c);
    };
    drawMarketCart('obj_countryside_horse_cart_produce', false);
    drawMarketCart('obj_countryside_horse_cart_flowers', true);

    // 3) Wagon Wheel, Water Buckets, Clay Pots
    if (!textures.exists('obj_countryside_wagon_wheel')) {
      const [c, ctx] = makeCanvas(34, 34);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
      ctx.beginPath();
      ctx.ellipse(17, 29, 10, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5c2808';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(17, 18, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.5;
      for (const a of [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4]) {
        ctx.beginPath();
        ctx.moveTo(17 - Math.cos(a) * 9, 18 - Math.sin(a) * 9);
        ctx.lineTo(17 + Math.cos(a) * 9, 18 + Math.sin(a) * 9);
        ctx.stroke();
      }
      textures.addCanvas('obj_countryside_wagon_wheel', c);
    }

    if (!textures.exists('obj_countryside_water_buckets')) {
      const [c, ctx] = makeCanvas(38, 32);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.beginPath();
      ctx.ellipse(19, 27, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const bx of [12, 26]) {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(bx - 5, 14, 10, 11);
        ctx.fillStyle = '#334155';
        ctx.fillRect(bx - 5, 17, 10, 1.5);
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.ellipse(bx, 14, 4.5, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#b45309';
      ctx.fillRect(8, 10, 22, 2.5);
      textures.addCanvas('obj_countryside_water_buckets', c);
    }

    if (!textures.exists('obj_countryside_clay_pots')) {
      const [c, ctx] = makeCanvas(36, 32);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
      ctx.beginPath();
      ctx.ellipse(18, 27, 13, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Large terracotta jar
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.ellipse(14, 20, 6.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(10.5, 12, 7, 2.5);
      // Companion pot
      ctx.fillStyle = '#9a3412';
      ctx.beginPath();
      ctx.ellipse(24, 22, 5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(21, 15, 6, 3);
      textures.addCanvas('obj_countryside_clay_pots', c);
    }
  }

  // 29. Step 68 Natural Decorative Paths (Isometric 4-neighbor auto-tiling m0..m15 x 2 orientations)
  private static createStep68DecorativePathSprites(textures: Phaser.Textures.TextureManager) {
    if (textures.exists('obj_path_dirt_natural_m0_r0')) return;

    const W = 68;
    const H = 36;
    const cx = 34;
    const cy = 18;

    // Neighbor vector offsets from center toward isometric tile edge midpoints (extended slightly for seamless overlap)
    const ARMS: ReadonlyArray<{ bit: number; dx: number; dy: number }> = [
      { bit: 1, dx: -17.5, dy: -8.8 }, // NW (tx - 1, ty)
      { bit: 2, dx: 17.5, dy: -8.8 },  // NE (tx, ty - 1)
      { bit: 4, dx: 17.5, dy: 8.8 },   // SE (tx + 1, ty)
      { bit: 8, dx: -17.5, dy: 8.8 },  // SW (tx, ty + 1)
    ];

    const makePathCanvas = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      return [c, c.getContext('2d')!];
    };

    const cloneCanvas = (source: HTMLCanvasElement): HTMLCanvasElement => {
      const [copy, copyCtx] = makePathCanvas();
      copyCtx.drawImage(source, 0, 0);
      return copy;
    };

    const drawGrassTuft = (ctx: CanvasRenderingContext2D, gx: number, gy: number, seed: number) => {
      ctx.fillStyle = seed % 2 === 0 ? '#4d7c2b' : '#3f6823';
      ctx.fillRect(Math.round(gx - 1), Math.round(gy), 2.5, 1.4);
      ctx.fillStyle = seed % 2 === 0 ? '#79b545' : '#659e38';
      ctx.fillRect(Math.round(gx - 0.5), Math.round(gy - 1.6), 1.1, 2);
      ctx.fillRect(Math.round(gx + 1), Math.round(gy - 1), 1, 1.4);
    };

    // --- 1) Natural Dirt Path ---
    const drawDirtPath = (mask: number, orient: 0 | 1): HTMLCanvasElement => {
      const [c, ctx] = makePathCanvas();

      // Soft soil border base (organic curves, zero harsh blocky edges)
      const paintDirtShape = (scale: number, fill: string, alpha = 1) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = fill;
        const hubRx = (mask === 0 ? 15.5 : 14.5) * scale;
        const hubRy = (mask === 0 ? 8.2 : 7.8) * scale;
        const hubAngle = mask === 0 ? (orient === 0 ? 0.35 : -0.35) : 0;
        ctx.beginPath();
        ctx.ellipse(cx, cy, hubRx, hubRy, hubAngle, 0, Math.PI * 2);
        ctx.fill();

        for (const arm of ARMS) {
          if ((mask & arm.bit) === 0) continue;
          const midX = cx + arm.dx * 0.55;
          const midY = cy + arm.dy * 0.55;
          const endX = cx + arm.dx;
          const endY = cy + arm.dy;
          ctx.lineCap = 'round';
          ctx.lineWidth = 14.2 * scale;
          ctx.strokeStyle = fill;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.quadraticCurveTo(midX, midY + (arm.bit % 3 === 0 ? 0.7 : -0.7), endX, endY);
          ctx.stroke();
        }
        ctx.restore();
      };

      // Outer damp earth rim, warm mid-earth, sunlit worn center
      paintDirtShape(1.06, '#5f4126', 0.55);
      paintDirtShape(0.96, '#875f3b', 0.96);
      paintDirtShape(0.72, '#a3774c', 0.92);
      paintDirtShape(0.42, '#b98c5f', 0.65);

      // Subtle worn soil mottling & tiny natural pebbles
      const pebbles: Array<[number, number, string]> =
        orient === 0
          ? [
              [cx - 6, cy - 2, '#6b4d32'],
              [cx + 5, cy + 2, '#c59b6d'],
              [cx - 2, cy + 4, '#78716c'],
              [cx + 8, cy - 3, '#a8a29e'],
            ]
          : [
              [cx + 5, cy - 2, '#6b4d32'],
              [cx - 6, cy + 2, '#c59b6d'],
              [cx + 2, cy + 4, '#78716c'],
              [cx - 8, cy - 3, '#a8a29e'],
            ];
      for (const [px, py, col] of pebbles) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(px, py, 1.5, 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Grass blades along unconnected borders for lived-in countryside feel
      for (const arm of ARMS) {
        if ((mask & arm.bit) !== 0) continue;
        drawGrassTuft(ctx, cx + arm.dx * 0.68, cy + arm.dy * 0.68, arm.bit + orient);
      }

      return c;
    };

    // --- 2) Rustic Stone Path (Irregular Natural Flagstones + Mossy Crevices) ---
    const drawStonePath = (mask: number, orient: 0 | 1): HTMLCanvasElement => {
      const [c, ctx] = makePathCanvas();

      // Earthy moss-dirt bed underneath flagstones
      ctx.save();
      ctx.fillStyle = 'rgba(72, 58, 42, 0.68)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 15.5, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const arm of ARMS) {
        if ((mask & arm.bit) === 0) continue;
        ctx.strokeStyle = 'rgba(72, 58, 42, 0.68)';
        ctx.lineCap = 'round';
        ctx.lineWidth = 12.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + arm.dx, cy + arm.dy);
        ctx.stroke();
      }
      ctx.restore();

      const drawFlagstone = (
        sx: number,
        sy: number,
        rx: number,
        ry: number,
        angle: number,
        col: string
      ) => {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(angle);
        // Crevice shadow under stone
        ctx.fillStyle = '#3f3a34';
        ctx.beginPath();
        ctx.ellipse(0.3, 0.85, rx + 0.6, ry + 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        // Main irregular stone body
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        // Top-left sunlit face highlight
        ctx.fillStyle = 'rgba(255, 250, 240, 0.24)';
        ctx.beginPath();
        ctx.ellipse(-rx * 0.2, -ry * 0.25, rx * 0.52, ry * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      // Hub flagstones (varied irregular shapes & tones, shifted by orient)
      if (orient === 0) {
        drawFlagstone(cx - 5.5, cy - 2.2, 5.4, 3.0, -0.25, '#9b9387');
        drawFlagstone(cx + 5.8, cy - 1.6, 4.8, 2.7, 0.3, '#847c70');
        drawFlagstone(cx + 0.5, cy + 2.8, 6.2, 3.3, 0.1, '#a69d90');
        drawFlagstone(cx - 8.2, cy + 2.5, 3.8, 2.1, -0.15, '#787166');
      } else {
        drawFlagstone(cx + 4.8, cy - 2.5, 5.2, 2.9, 0.25, '#9b9387');
        drawFlagstone(cx - 5.6, cy - 1.2, 4.7, 2.6, -0.28, '#877e72');
        drawFlagstone(cx - 0.5, cy + 3.0, 5.9, 3.1, -0.12, '#a69d90');
        drawFlagstone(cx + 8.0, cy + 2.2, 3.9, 2.1, 0.2, '#787166');
      }

      // Arm stepping stones reaching each connected neighbor
      for (const arm of ARMS) {
        if ((mask & arm.bit) === 0) continue;
        const ax = cx + arm.dx * 0.62;
        const ay = cy + arm.dy * 0.62;
        const bx = cx + arm.dx * 0.94;
        const by = cy + arm.dy * 0.94;
        drawFlagstone(ax, ay, 4.9, 2.6, arm.bit % 2 === 0 ? 0.28 : -0.28, '#8d8579');
        drawFlagstone(bx, by, 4.0, 2.2, arm.bit % 2 === 0 ? -0.18 : 0.18, '#9a9285');
      }

      // Moss accents in crevices & grass tufts on unconnected outer sides
      ctx.fillStyle = '#65943c';
      ctx.fillRect(Math.round(cx - 1), Math.round(cy - 1), 2, 1.5);
      ctx.fillStyle = '#7bb04c';
      ctx.fillRect(Math.round(cx + 3), Math.round(cy + 1), 2, 1.2);
      for (const arm of ARMS) {
        if ((mask & arm.bit) !== 0) continue;
        drawGrassTuft(ctx, cx + arm.dx * 0.66, cy + arm.dy * 0.66, arm.bit + orient);
      }

      return c;
    };

    // --- 3) Rustic Wooden Walkway (Weathered Timber Planks + Stringer Rails) ---
    const drawWoodWalkway = (mask: number, orient: 0 | 1): HTMLCanvasElement => {
      const [c, ctx] = makePathCanvas();

      // Determine axis preference: NW-SE (bits 1|4) vs NE-SW (bits 2|8)
      const hasNwSe = (mask & (1 | 4)) !== 0;
      const hasNeSw = (mask & (2 | 8)) !== 0;
      const primaryAxis: 'nw_se' | 'ne_sw' =
        hasNwSe && !hasNeSw ? 'nw_se' : hasNeSw && !hasNwSe ? 'ne_sw' : orient === 0 ? 'nw_se' : 'ne_sw';

      const drawPlankSegment = (
        x0: number,
        y0: number,
        x1: number,
        y1: number,
        axis: 'nw_se' | 'ne_sw',
        plankCount: number
      ) => {
        // Cross vector perpendicular to walkway direction in iso plane
        const [px, py] = axis === 'nw_se' ? [7.6, -3.8] : [7.6, 3.8];

        // Dark cedar stringer sleeper rails underneath planks
        ctx.strokeStyle = '#3e1e09';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        for (const railSide of [-0.62, 0.62]) {
          ctx.beginPath();
          ctx.moveTo(x0 + px * railSide, y0 + py * railSide + 1.2);
          ctx.lineTo(x1 + px * railSide, y1 + py * railSide + 1.2);
          ctx.stroke();
        }

        const tones = ['#9c5d2c', '#884e23', '#ad6c37', '#945628'];
        for (let i = 0; i < plankCount; i++) {
          const t = plankCount === 1 ? 0.5 : (i + 0.5) / plankCount;
          const mx = x0 + (x1 - x0) * t;
          const my = y0 + (y1 - y0) * t;
          const jitter = ((i + (axis === 'nw_se' ? 0 : 1)) % 3 - 1) * 0.45;

          // Plank drop shadow
          ctx.strokeStyle = '#3b1906';
          ctx.lineWidth = 4.2;
          ctx.lineCap = 'butt';
          ctx.beginPath();
          ctx.moveTo(mx - px * (0.95 + jitter * 0.05), my - py * (0.95 + jitter * 0.05) + 1.1);
          ctx.lineTo(mx + px * (0.95 - jitter * 0.05), my + py * (0.95 - jitter * 0.05) + 1.1);
          ctx.stroke();

          // Warm varied wood plank face
          ctx.strokeStyle = tones[i % tones.length];
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(mx - px * (0.92 + jitter * 0.05), my - py * (0.92 + jitter * 0.05));
          ctx.lineTo(mx + px * (0.92 - jitter * 0.05), my + py * (0.92 - jitter * 0.05));
          ctx.stroke();

          // Subtle wood grain highlight & iron nails
          ctx.strokeStyle = 'rgba(253, 224, 172, 0.25)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(mx - px * 0.55, my - py * 0.55 - 0.5);
          ctx.lineTo(mx + px * 0.45, my + py * 0.45 - 0.5);
          ctx.stroke();

          ctx.fillStyle = '#292524';
          ctx.fillRect(Math.round(mx - px * 0.62), Math.round(my - py * 0.62 - 0.4), 1.2, 1.2);
          ctx.fillRect(Math.round(mx + px * 0.62), Math.round(my + py * 0.62 - 0.4), 1.2, 1.2);
        }
      };

      // Center hub deck (2..3 planks)
      if (primaryAxis === 'nw_se') {
        drawPlankSegment(cx - 9.5, cy - 4.8, cx + 9.5, cy + 4.8, 'nw_se', 3);
      } else {
        drawPlankSegment(cx + 9.5, cy - 4.8, cx - 9.5, cy + 4.8, 'ne_sw', 3);
      }

      // Arm extensions toward connected neighbors
      for (const arm of ARMS) {
        if ((mask & arm.bit) === 0) continue;
        const armAxis: 'nw_se' | 'ne_sw' = arm.bit === 1 || arm.bit === 4 ? 'nw_se' : 'ne_sw';
        drawPlankSegment(
          cx + arm.dx * 0.35,
          cy + arm.dy * 0.35,
          cx + arm.dx * 1.0,
          cy + arm.dy * 1.0,
          armAxis,
          2
        );
      }

      // Tiny grass sprigs beside open plank edges
      for (const arm of ARMS) {
        if ((mask & arm.bit) !== 0) continue;
        drawGrassTuft(ctx, cx + arm.dx * 0.66, cy + arm.dy * 0.66, arm.bit + orient);
      }

      return c;
    };

    const generators = [
      { type: 'path_dirt_natural' as const, fn: drawDirtPath },
      { type: 'path_stone_rustic' as const, fn: drawStonePath },
      { type: 'path_wood_walkway' as const, fn: drawWoodWalkway },
    ];

    for (const { type, fn } of generators) {
      for (let mask = 0; mask < 16; mask++) {
        for (const orient of [0, 1] as const) {
          const texKey = `obj_${type}_m${mask}_r${orient}`;
          if (!textures.exists(texKey)) {
            textures.addCanvas(texKey, fn(mask, orient));
          }
        }
      }
      const fallback = textures.get(`obj_${type}_m0_r0`).getSourceImage() as HTMLCanvasElement;
      if (!textures.exists(`obj_${type}`)) textures.addCanvas(`obj_${type}`, cloneCanvas(fallback));
      if (!textures.exists(`bld_${type}`)) textures.addCanvas(`bld_${type}`, cloneCanvas(fallback));
    }
  }

  /**
   * Step 71: Lakeside Resort Gazebo Pavilion, Terracotta/Timber Flower Planters,
   * Resort Post Lanterns, Waterfront Signposts, Shoreline Stone Reeds & Night Water Reflection.
   */
  private static createStep71WaterfrontAndBridgeSprites(textures: Phaser.Textures.TextureManager): void {
    // 1. Isometric Timber Waterfront Gazebo / Pavilion (124x118, origin=(0.5, 0.85))
    if (!textures.exists('obj_waterfront_gazebo')) {
      const c = document.createElement('canvas');
      c.width = 124;
      c.height = 118;
      const ctx = c.getContext('2d')!;

      // Soft cast shadow on boardwalk deck
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(62, 100, 44, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      // Raised octagonal/diamond cedar floor deck plinth
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.moveTo(62, 74);
      ctx.lineTo(106, 92);
      ctx.lineTo(62, 109);
      ctx.lineTo(18, 92);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#a16207';
      ctx.beginPath();
      ctx.moveTo(62, 72);
      ctx.lineTo(104, 89);
      ctx.lineTo(62, 105);
      ctx.lineTo(20, 89);
      ctx.closePath();
      ctx.fill();

      // Deck plank stripes
      ctx.strokeStyle = 'rgba(69, 26, 3, 0.35)';
      ctx.lineWidth = 1.2;
      for (const d of [-14, -7, 0, 7, 14]) {
        ctx.beginPath();
        ctx.moveTo(62 + d - 20, 89 + d * 0.4);
        ctx.lineTo(62 + d + 20, 89 + d * 0.4);
        ctx.stroke();
      }

      // Warm cozy interior bench + small timber tea table inside gazebo
      ctx.fillStyle = '#78350f';
      ctx.fillRect(46, 75, 32, 6);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(47, 73, 30, 3);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(57, 83, 10, 5);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(60, 81, 4, 2.5);

      // Rear back railings (left & right back edges)
      ctx.strokeStyle = '#5c280b';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(27, 81);
      ctx.lineTo(62, 67);
      ctx.lineTo(97, 81);
      ctx.stroke();
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(27, 79.5);
      ctx.lineTo(62, 65.5);
      ctx.lineTo(97, 79.5);
      ctx.stroke();

      // 4 sturdy cedar corner pillars with iron footings & sunlit highlights
      const posts: Array<[number, number, number]> = [
        [62, 69, 36], // north peak post
        [25, 86, 40], // west post
        [99, 86, 40], // east post
        [62, 101, 38], // south foreground post
      ];
      for (const [px, py, ph] of posts) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(px - 3.5, py - 2, 7, 3.5);
        ctx.fillStyle = '#451a03';
        ctx.fillRect(px - 2.8, py - ph, 5.6, ph);
        ctx.fillStyle = '#9a3412';
        ctx.fillRect(px - 1.6, py - ph, 2.2, ph - 1);
      }

      // Partial foreground side railings (leaving front entry clear & inviting)
      ctx.strokeStyle = '#5c280b';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(25, 80);
      ctx.lineTo(42, 87);
      ctx.moveTo(99, 80);
      ctx.lineTo(82, 87);
      ctx.stroke();

      // Diagonal timber knee braces under eaves
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(26, 56);
      ctx.lineTo(38, 46);
      ctx.moveTo(98, 56);
      ctx.lineTo(86, 46);
      ctx.moveTo(62, 72);
      ctx.lineTo(74, 58);
      ctx.moveTo(62, 72);
      ctx.lineTo(50, 58);
      ctx.stroke();

      // Under-roof warm amber radial glow & hanging brass pavilion lantern
      const roofGlow = ctx.createRadialGradient(62, 54, 2, 62, 54, 26);
      roofGlow.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
      roofGlow.addColorStop(0.55, 'rgba(251, 191, 36, 0.25)');
      roofGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = roofGlow;
      ctx.fillRect(34, 34, 56, 40);

      // Pitched dark oak under-eave shadow apron
      ctx.fillStyle = '#431407';
      ctx.beginPath();
      ctx.moveTo(62, 16);
      ctx.lineTo(114, 48);
      ctx.lineTo(62, 67);
      ctx.lineTo(10, 48);
      ctx.closePath();
      ctx.fill();

      // Main cedar-terracotta shingled pyramidal pavilion roof (left sunlit slope + right warm shaded slope)
      ctx.fillStyle = '#c2410c';
      ctx.beginPath();
      ctx.moveTo(62, 14);
      ctx.lineTo(10, 46);
      ctx.lineTo(62, 64);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#9a3412';
      ctx.beginPath();
      ctx.moveTo(62, 14);
      ctx.lineTo(114, 46);
      ctx.lineTo(62, 64);
      ctx.closePath();
      ctx.fill();

      // Sunlit upper ridge & shingle course lines
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1.4;
      for (const step of [0.28, 0.54, 0.78]) {
        const yEdge = 14 + step * 32;
        const xSpan = step * 52;
        const yMid = 14 + step * 50;
        ctx.beginPath();
        ctx.moveTo(62 - xSpan, yEdge);
        ctx.lineTo(62, yMid);
        ctx.lineTo(62 + xSpan, yEdge);
        ctx.stroke();
      }
      ctx.strokeStyle = '#fdba74';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(62, 14);
      ctx.lineTo(62, 64);
      ctx.stroke();

      // Decorative turned wood & gold spire finial at roof apex
      ctx.fillStyle = '#451a03';
      ctx.fillRect(59, 10, 6, 5);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(62, 8.5, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Hanging brass & glowing amber glass lantern centered just beneath front eaves
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(61, 56, 2, 7);
      ctx.beginPath();
      ctx.roundRect(57.5, 62, 9, 11, 2);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(59, 64, 6, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(61, 66, 2, 2.5);

      // Climbing emerald ivy & little blossoms along front-west pillar
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(25, 66, 4.2, 0, Math.PI * 2);
      ctx.arc(27, 74, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(24, 65, 1.8, 0, Math.PI * 2);
      ctx.arc(28, 72, 1.5, 0, Math.PI * 2);
      ctx.fill();

      textures.addCanvas('obj_waterfront_gazebo', c);
    }

    // 2. Resort Park Timber & Terracotta Flower Planter Box (38x38, originY=0.86)
    if (!textures.exists('obj_pier_flower_planter')) {
      const c = document.createElement('canvas');
      c.width = 38;
      c.height = 38;
      const ctx = c.getContext('2d')!;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(19.5, 33, 13.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tapered wood & iron-strapped isometric planter tub
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.roundRect(7, 17, 24, 15, [1, 1, 4, 4]);
      ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.fillRect(8.5, 18.5, 10, 12);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(19, 18.5, 10.5, 12);
      // Warm rim molding & brass corner bands
      ctx.fillStyle = '#d97706';
      ctx.fillRect(6.5, 16, 25, 2.8);
      ctx.fillStyle = '#475569';
      ctx.fillRect(7.5, 22, 23, 1.6);
      ctx.fillRect(7.5, 27.5, 23, 1.6);

      // Rich potting foliage & vibrant multi-color blossoms
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.arc(19, 13.5, 10.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(14, 13, 6.2, 0, Math.PI * 2);
      ctx.arc(24, 13, 6.2, 0, Math.PI * 2);
      ctx.arc(19, 10, 6.5, 0, Math.PI * 2);
      ctx.fill();

      for (const [bx, by, col] of [
        [12, 11, '#f43f5e'],
        [18, 7.5, '#fde047'],
        [25, 10.5, '#c084fc'],
        [15, 14.5, '#38bdf8'],
        [22, 14, '#fef08a'],
      ] as const) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      textures.addCanvas('obj_pier_flower_planter', c);
    }

    // 3. Resort Park Lakeside Lantern Post (34x56, originY=0.90)
    if (!textures.exists('obj_lakeside_post_lantern')) {
      const c = document.createElement('canvas');
      c.width = 34;
      c.height = 56;
      const ctx = c.getContext('2d')!;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(17, 50, 9.5, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stone plinth & cedar timber column
      ctx.fillStyle = '#57534e';
      ctx.fillRect(12.5, 44, 9, 6);
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(13, 43, 8, 2);

      ctx.fillStyle = '#3f1805';
      ctx.fillRect(14.5, 15, 5, 30);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(15.2, 15, 2, 29);

      // Decorative wrought-iron lantern hanger arm
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(17, 17);
      ctx.quadraticCurveTo(22, 12, 25, 18);
      ctx.stroke();

      // Hanging brass & warm amber lantern housing
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.roundRect(20.5, 18, 9, 12, 2);
      ctx.fill();
      ctx.fillStyle = '#d97706';
      ctx.fillRect(19.5, 17, 11, 2.2);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(22, 20, 6, 8);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(24, 22, 2, 3);

      textures.addCanvas('obj_lakeside_post_lantern', c);
    }

    // 4. Cozy Waterfront Directional Signpost (36x44, originY=0.90)
    if (!textures.exists('obj_waterfront_signpost')) {
      const c = document.createElement('canvas');
      c.width = 36;
      c.height = 44;
      const ctx = c.getContext('2d')!;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
      ctx.beginPath();
      ctx.ellipse(18, 39, 9, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#451a03';
      ctx.fillRect(16, 10, 4, 29);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(16.8, 10, 1.5, 28);

      // Upper arrow sign pointing right
      ctx.fillStyle = '#5c280b';
      ctx.beginPath();
      ctx.moveTo(8, 13);
      ctx.lineTo(27, 13);
      ctx.lineTo(31, 16.5);
      ctx.lineTo(27, 20);
      ctx.lineTo(8, 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d97706';
      ctx.fillRect(10, 14.2, 16, 4.2);

      // Lower arrow sign pointing left
      ctx.fillStyle = '#5c280b';
      ctx.beginPath();
      ctx.moveTo(28, 22);
      ctx.lineTo(9, 22);
      ctx.lineTo(5, 25.5);
      ctx.lineTo(9, 29);
      ctx.lineTo(28, 29);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b45309';
      ctx.fillRect(10, 23.2, 16, 4.2);

      // Rope lashings & shore tuft
      ctx.fillStyle = '#e7d5b5';
      ctx.fillRect(15.5, 19.5, 5, 1.6);
      ctx.fillStyle = '#4d7c0f';
      ctx.fillRect(13, 37, 3, 2);
      ctx.fillRect(20, 37, 3, 2);

      textures.addCanvas('obj_waterfront_signpost', c);
    }

    // 5. Shoreline Decorative Smooth Stones & Sedge Reeds (44x30, originY=0.80)
    if (!textures.exists('obj_lakeside_stones_reeds')) {
      const c = document.createElement('canvas');
      c.width = 44;
      c.height = 30;
      const ctx = c.getContext('2d')!;

      ctx.fillStyle = '#4d7c0f';
      ctx.beginPath();
      ctx.ellipse(22, 22, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Smooth riverbank pebbles
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.ellipse(15, 22, 5.2, 3.2, -0.2, 0, Math.PI * 2);
      ctx.ellipse(27, 23, 6.0, 3.4, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.ellipse(14.2, 21, 3.2, 1.8, -0.2, 0, Math.PI * 2);
      ctx.ellipse(26.2, 22, 3.8, 2.0, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Tall arching reeds & cattail spikes
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 2.0;
      for (const [rx, ry, tx, ty] of [
        [18, 21, 14, 7],
        [21, 20, 21, 4],
        [24, 21, 29, 8],
        [31, 22, 35, 11],
      ]) {
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.quadraticCurveTo((rx + tx) * 0.5, ty + 4, tx, ty);
        ctx.stroke();
      }
      ctx.fillStyle = '#78350f';
      ctx.fillRect(19.8, 6, 2.6, 5.5);
      ctx.fillRect(27.5, 9.5, 2.4, 4.8);

      textures.addCanvas('obj_lakeside_stones_reeds', c);
    }

    // 6. Subtle Dusk/Night Warm Water Reflection Shimmer (128x64)
    if (!textures.exists('fx_water_warm_reflection')) {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      const g = ctx.createRadialGradient(64, 32, 4, 64, 32, 58);
      g.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
      g.addColorStop(0.38, 'rgba(251, 191, 36, 0.36)');
      g.addColorStop(0.75, 'rgba(245, 158, 11, 0.10)');
      g.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(64, 32, 58, 26, 0, 0, Math.PI * 2);
      ctx.fill();

      // Horizontal light ripple bands for water shimmer character
      ctx.fillStyle = 'rgba(254, 249, 195, 0.45)';
      ctx.fillRect(46, 22, 36, 2.2);
      ctx.fillRect(36, 30, 56, 2.6);
      ctx.fillRect(44, 39, 40, 2.0);
      ctx.fillRect(52, 46, 24, 1.5);

      textures.addCanvas('fx_water_warm_reflection', c);
    }

    // 7. South Nature Park Garden Swing (72x66, originY=0.88)
    if (!textures.exists('obj_park_swing')) {
      const c = document.createElement('canvas');
      c.width = 72;
      c.height = 66;
      const ctx = c.getContext('2d')!;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.ellipse(36, 58, 22, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rear A-frame timber posts
      ctx.strokeStyle = '#5c280b';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(15, 55);
      ctx.lineTo(22, 16);
      ctx.lineTo(29, 51);
      ctx.moveTo(43, 51);
      ctx.lineTo(50, 16);
      ctx.lineTo(57, 55);
      ctx.stroke();

      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(15, 55);
      ctx.lineTo(22, 16);
      ctx.moveTo(50, 16);
      ctx.lineTo(57, 55);
      ctx.stroke();

      // Top timber crossbeam + iron joinery brackets
      ctx.fillStyle = '#451a03';
      ctx.fillRect(19, 12.5, 34, 5.5);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(20, 13.5, 32, 3);
      ctx.fillStyle = '#475569';
      ctx.fillRect(21, 13, 3.5, 5);
      ctx.fillRect(47.5, 13, 3.5, 5);

      // Hanging ropes + wooden plank seat
      ctx.strokeStyle = '#d6b484';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(29, 18);
      ctx.lineTo(28, 43);
      ctx.moveTo(43, 18);
      ctx.lineTo(44, 43);
      ctx.stroke();

      ctx.fillStyle = '#78350f';
      ctx.fillRect(25, 42.5, 22, 4.5);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(26, 43, 20, 2.2);

      // Decorative climbing vine & clover accents on base
      ctx.fillStyle = '#15803d';
      ctx.fillRect(12, 54, 5, 3);
      ctx.fillRect(54, 54, 5, 3);

      textures.addCanvas('obj_park_swing', c);
    }

    // 8. South Nature Park Wooden Seesaw (78x52, originY=0.84)
    if (!textures.exists('obj_park_seesaw')) {
      const c = document.createElement('canvas');
      c.width = 78;
      c.height = 52;
      const ctx = c.getContext('2d')!;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.ellipse(39, 44, 26, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Central wooden A-frame fulcrum
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.moveTo(31, 44);
      ctx.lineTo(39, 27);
      ctx.lineTo(47, 44);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.moveTo(33, 44);
      ctx.lineTo(39, 29.5);
      ctx.lineTo(45, 44);
      ctx.closePath();
      ctx.fill();

      // Tilted seesaw beam (NW high, SE low)
      ctx.save();
      ctx.translate(39, 28.5);
      ctx.rotate(0.18);
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.roundRect(-29, -3, 58, 6.5, 2);
      ctx.fill();
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(-27, -2.2, 54, 3);
      // Left and right wooden saddle seats + safety handles
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-25, -4, 9, 2.5);
      ctx.fillRect(16, -4, 9, 2.5);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, -3);
      ctx.lineTo(-14, -9);
      ctx.lineTo(-10, -9);
      ctx.moveTo(14, -3);
      ctx.lineTo(14, -9);
      ctx.lineTo(10, -9);
      ctx.stroke();
      ctx.restore();

      // Brass pivot bolt
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(39, 28.5, 2.4, 0, Math.PI * 2);
      ctx.fill();

      textures.addCanvas('obj_park_seesaw', c);
    }

    // 9. South Nature Park Character-Proportioned Woodland Slide (102x88, originY=0.88)
    if (!textures.exists('obj_park_slide')) {
      const c = document.createElement('canvas');
      c.width = 102;
      c.height = 88;
      const ctx = c.getContext('2d')!;

      // Ground anchor (51, 77.4): top platform (-16, -46) => (35, 31.4), landing mat (+22, -2) => (73, 75.4)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
      ctx.beginPath();
      ctx.ellipse(52, 78, 36, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft moss & warm sand landing mat around chute exit
      ctx.fillStyle = '#e7d5b5';
      ctx.beginPath();
      ctx.ellipse(73, 75, 16, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sturdy timber ladder tower (left side)
      ctx.fillStyle = '#451a03';
      ctx.fillRect(21, 22, 5, 52);
      ctx.fillRect(36, 26, 5, 52);
      ctx.fillRect(19, 30, 24, 5);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(22, 23, 3, 50);
      ctx.fillRect(37, 27, 3, 50);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(20, 31, 22, 2.5);

      // Handrails & ladder steps
      ctx.fillStyle = '#d97706';
      for (const ry of [39, 48, 57, 66]) {
        ctx.fillRect(22, ry, 15, 3);
      }
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(22, 23);
      ctx.lineTo(39, 27);
      ctx.stroke();

      // Wide sky-blue & cedar-trimmed curved slide chute aligned cleanly to (35,31)->(73,75)
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(35, 32);
      ctx.quadraticCurveTo(57, 42, 73, 73);
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 10.5;
      ctx.beginPath();
      ctx.moveTo(35, 32);
      ctx.quadraticCurveTo(57, 42, 73, 73);
      ctx.stroke();

      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(36, 31.5);
      ctx.quadraticCurveTo(56, 40.5, 70, 69);
      ctx.stroke();

      textures.addCanvas('obj_park_slide', c);
    }

    // 9B. Step 78 Articulated Swing Frame (92x96, originY=0.90) & Pivoted Swing Seat/Ropes (36x52)
    if (!textures.exists('obj_park_swing_frame')) {
      const c = document.createElement('canvas');
      c.width = 92;
      c.height = 96;
      const ctx = c.getContext('2d')!;

      // Ground anchor is (46, 86.4); top beam hook is at y=14.4 (-72px above ground)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
      ctx.beginPath();
      ctx.ellipse(46, 86, 31, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Grassy base & stone footings
      ctx.fillStyle = '#4d7c0f';
      ctx.beginPath();
      ctx.ellipse(18, 86, 6, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(74, 86, 6, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Heavy timber A-frame legs (proportionate to 32x44 characters)
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(15, 85);
      ctx.lineTo(25, 16);
      ctx.lineTo(35, 79);
      ctx.moveTo(57, 79);
      ctx.lineTo(67, 16);
      ctx.lineTo(77, 85);
      ctx.stroke();

      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(15, 85);
      ctx.lineTo(25, 16);
      ctx.moveTo(67, 16);
      ctx.lineTo(77, 85);
      ctx.stroke();

      // Top timber crossbeam + forged iron brackets + hook rings centered at (46, 14.4)
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.roundRect(21, 10.5, 50, 7.5, 2);
      ctx.fill();
      ctx.fillStyle = '#b45309';
      ctx.fillRect(23, 12, 46, 3.8);
      ctx.fillStyle = '#475569';
      ctx.fillRect(24, 10.5, 4.5, 7.5);
      ctx.fillRect(63.5, 10.5, 4.5, 7.5);
      // Center swing rope ring brackets at x = 38 and x = 54 (around center x=46)
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(38, 16, 2.2, 0, Math.PI * 2);
      ctx.arc(54, 16, 2.2, 0, Math.PI * 2);
      ctx.fill();

      textures.addCanvas('obj_park_swing_frame', c);
    }

    if (!textures.exists('obj_park_swing_seat')) {
      const c = document.createElement('canvas');
      c.width = 36;
      c.height = 52;
      const ctx = c.getContext('2d')!;

      // Origin (0.5, 0) sits directly at beam hook (wx, wy + 16 - 72). Seat plank at y = 45 (ropeLength=45)
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(8, 44);
      ctx.moveTo(26, 0);
      ctx.lineTo(28, 44);
      ctx.stroke();

      ctx.strokeStyle = '#e7cfa6';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(8, 44);
      ctx.moveTo(26, 0);
      ctx.lineTo(28, 44);
      ctx.stroke();

      // Solid cedar seat plank centered at (18, 45)
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.roundRect(4, 42.5, 28, 6, 1.5);
      ctx.fill();
      ctx.fillStyle = '#d97706';
      ctx.fillRect(5, 43.2, 26, 3.2);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(6, 43.2, 24, 1);

      textures.addCanvas('obj_park_swing_seat', c);
    }

    // 9C. Step 78 Articulated Seesaw Base (66x48, originY=0.85) & Rotating Seesaw Board (118x30, origin 0.5/0.5)
    if (!textures.exists('obj_park_seesaw_base')) {
      const c = document.createElement('canvas');
      c.width = 66;
      c.height = 48;
      const ctx = c.getContext('2d')!;

      // Ground anchor (33, 40.8); pivot bolt is -20px above ground => (33, 20.8)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
      ctx.beginPath();
      ctx.ellipse(33, 41, 28, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Heavy timber A-frame fulcrum
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.moveTo(21, 41);
      ctx.lineTo(33, 18.5);
      ctx.lineTo(45, 41);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.moveTo(24, 40.5);
      ctx.lineTo(33, 21);
      ctx.lineTo(42, 40.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(33, 20.8, 3, 0, Math.PI * 2);
      ctx.fill();

      textures.addCanvas('obj_park_seesaw_base', c);
    }

    if (!textures.exists('obj_park_seesaw_board')) {
      const c = document.createElement('canvas');
      c.width = 118;
      c.height = 30;
      const ctx = c.getContext('2d')!;

      // Center (59, 15) is the seesaw pivot. Seats at x = 59 ± 38 (21 & 97), localY = -2 => y = 13
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.roundRect(7, 13, 104, 7.5, 2.5);
      ctx.fill();
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(9, 14, 100, 3.8);
      ctx.fillStyle = '#fdba74';
      ctx.fillRect(10, 14, 98, 1.2);

      // Left & right saddle cushions centered at x = 21 and x = 97
      for (const sx of [21, 97]) {
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.roundRect(sx - 9, 10.5, 18, 4.5, 1.5);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(sx - 8, 11, 16, 2.2);
      }

      // Left & right forged safety grip handles
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(35, 14);
      ctx.lineTo(35, 5);
      ctx.lineTo(40, 5);
      ctx.moveTo(83, 14);
      ctx.lineTo(83, 5);
      ctx.lineTo(78, 5);
      ctx.stroke();

      // Center brass pivot cap
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(59, 16.5, 3, 0, Math.PI * 2);
      ctx.fill();

      textures.addCanvas('obj_park_seesaw_board', c);
    }

    // 9D. Character-Proportioned Cedar Park Bench (62x42, originY=0.84) — comfortably seats two 32x44 players
    if (!textures.exists('obj_park_bench')) {
      const c = document.createElement('canvas');
      c.width = 62;
      c.height = 42;
      const ctx = c.getContext('2d')!;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(31, 35, 26, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stone & iron leg supports
      ctx.fillStyle = '#334155';
      ctx.fillRect(10, 18, 4, 17);
      ctx.fillRect(48, 18, 4, 17);
      ctx.fillStyle = '#475569';
      ctx.fillRect(8, 13, 4, 9);
      ctx.fillRect(50, 13, 4, 9);

      // Wide backrest slats
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(7, 8, 48, 4.5);
      ctx.fillRect(7, 14, 48, 4.5);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(8, 8.5, 46, 1.8);
      ctx.fillRect(8, 14.5, 46, 1.6);

      // Deep seat planks
      ctx.fillStyle = '#92400e';
      ctx.fillRect(6, 20, 50, 5);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(6, 25.5, 50, 4);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(7, 20.5, 48, 1.5);

      textures.addCanvas('obj_park_bench', c);
    }

    // 9E. Multi-Player 4-Seat Woodland Picnic Blanket Lounge (106x64, originY=0.56)
    if (!textures.exists('obj_park_rest_blanket')) {
      const c = document.createElement('canvas');
      c.width = 106;
      c.height = 64;
      const ctx = c.getContext('2d')!;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.20)';
      ctx.beginPath();
      ctx.moveTo(53, 10);
      ctx.lineTo(100, 34);
      ctx.lineTo(53, 58);
      ctx.lineTo(6, 34);
      ctx.closePath();
      ctx.fill();

      // Woven warm quilt diamond
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(53, 8);
      ctx.lineTo(97, 32);
      ctx.lineTo(53, 56);
      ctx.lineTo(9, 32);
      ctx.closePath();
      ctx.fillStyle = '#fef3c7';
      ctx.fill();
      ctx.clip();

      ctx.fillStyle = '#fb7185';
      for (let gx = 0; gx < 106; gx += 10) {
        ctx.fillRect(gx, 0, 5, 64);
      }
      ctx.fillStyle = 'rgba(244, 63, 94, 0.36)';
      for (let gy = 0; gy < 64; gy += 8) {
        ctx.fillRect(0, gy, 106, 4);
      }
      ctx.restore();

      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(53, 8);
      ctx.lineTo(97, 32);
      ctx.lineTo(53, 56);
      ctx.lineTo(9, 32);
      ctx.closePath();
      ctx.stroke();

      // 4 spacious corner seating cushions (aligned cleanly to seatOffsets)
      for (const [cx, cy, col] of [
        [31, 22, '#34d399'],
        [75, 24, '#60a5fa'],
        [33, 40, '#fbbf24'],
        [73, 42, '#c084fc'],
      ] as const) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.20)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 2, 10, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 9.5, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.ellipse(cx - 2, cy - 1, 5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cozy center picnic basket & fruit tray
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.roundRect(47, 26, 12, 8, 2);
      ctx.fill();
      ctx.fillStyle = '#d97706';
      ctx.fillRect(48, 27, 10, 4);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(50, 29, 2.5, 2);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(54, 29, 2.5, 2);

      textures.addCanvas('obj_park_rest_blanket', c);
    }

    // 9F. Multi-Player 4-Seat Pondside Timber Rest Deck (112x68, originY=0.62)
    if (!textures.exists('obj_park_rest_deck')) {
      const c = document.createElement('canvas');
      c.width = 112;
      c.height = 68;
      const ctx = c.getContext('2d')!;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.moveTo(56, 14);
      ctx.lineTo(106, 40);
      ctx.lineTo(56, 65);
      ctx.lineTo(6, 40);
      ctx.closePath();
      ctx.fill();

      // Timber deck front apron
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.moveTo(8, 37);
      ctx.lineTo(56, 61);
      ctx.lineTo(104, 37);
      ctx.lineTo(104, 43);
      ctx.lineTo(56, 66);
      ctx.lineTo(8, 43);
      ctx.closePath();
      ctx.fill();

      // Cedar plank surface
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(56, 10);
      ctx.lineTo(104, 36);
      ctx.lineTo(56, 61);
      ctx.lineTo(8, 36);
      ctx.closePath();
      ctx.fillStyle = '#92400e';
      ctx.fill();
      ctx.clip();

      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.4;
      for (let i = -80; i <= 160; i += 9) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 56, 68);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(56, 10);
      ctx.lineTo(104, 36);
      ctx.lineTo(56, 61);
      ctx.lineTo(8, 36);
      ctx.closePath();
      ctx.stroke();

      // 4 cushioned deck lounge mats
      for (const [cx, cy, col] of [
        [33, 27, '#38bdf8'],
        [77, 29, '#f59e0b'],
        [35, 46, '#4ade80'],
        [77, 48, '#fb7185'],
      ] as const) {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 1.5, 9.5, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 9, 4.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Warm low tea-lantern in center
      ctx.fillStyle = '#334155';
      ctx.fillRect(53, 30, 6, 7);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(54.5, 31.5, 3, 4);

      textures.addCanvas('obj_park_rest_deck', c);
    }

    // 9G. Multi-Tile Giant Woodland Forest Canopy Trees (3-4 tile overhang, rooted base)
    if (!textures.exists('obj_park_ancient_oak')) {
      const c = document.createElement('canvas');
      c.width = 148;
      c.height = 160;
      const ctx = c.getContext('2d')!;

      // Rich organic root-ground shadow + leaf-litter ring
      const sh = ctx.createRadialGradient(74, 142, 8, 74, 142, 56);
      sh.addColorStop(0, 'rgba(15, 23, 42, 0.38)');
      sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.ellipse(74, 142, 54, 18, 0, 0, Math.PI * 2);
      ctx.fill();

      // Flared ancient roots & bark trunk
      ctx.fillStyle = '#3b1806';
      ctx.beginPath();
      ctx.moveTo(56, 144);
      ctx.quadraticCurveTo(64, 122, 65, 86);
      ctx.lineTo(83, 86);
      ctx.quadraticCurveTo(84, 122, 93, 144);
      ctx.lineTo(81, 142);
      ctx.lineTo(74, 146);
      ctx.lineTo(67, 142);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#78350f';
      ctx.fillRect(68, 92, 9, 48);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(70, 96, 4, 42);
      // Mossy root pads + tiny shelf mushrooms
      ctx.fillStyle = '#4d7c0f';
      ctx.beginPath();
      ctx.ellipse(62, 140, 7, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(86, 141, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Multi-tier wide oak foliage canopy (4-tone sunlit depth)
      const blobs: Array<[number, number, number, string]> = [
        [74, 62, 46, '#14532d'],
        [40, 68, 30, '#14532d'],
        [108, 68, 30, '#14532d'],
        [56, 48, 34, '#166534'],
        [92, 48, 34, '#166534'],
        [74, 40, 36, '#15803d'],
        [44, 60, 24, '#15803d'],
        [104, 60, 24, '#166534'],
        [63, 35, 25, '#22c55e'],
        [86, 38, 22, '#22c55e'],
        [52, 52, 16, '#4ade80'],
        [74, 27, 18, '#4ade80'],
        [68, 24, 10, '#86efac'],
      ];
      for (const [bx, by, br, col] of blobs) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }

      textures.addCanvas('obj_park_ancient_oak', c);
    }

    if (!textures.exists('obj_park_giant_willow')) {
      const c = document.createElement('canvas');
      c.width = 140;
      c.height = 152;
      const ctx = c.getContext('2d')!;

      const sh = ctx.createRadialGradient(70, 136, 8, 70, 136, 52);
      sh.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
      sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.ellipse(70, 136, 50, 17, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.moveTo(57, 136);
      ctx.quadraticCurveTo(61, 106, 63, 72);
      ctx.lineTo(77, 72);
      ctx.quadraticCurveTo(79, 106, 84, 136);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.fillRect(65, 78, 8, 54);
      ctx.fillStyle = '#4d7c0f';
      ctx.fillRect(58, 131, 7, 4);
      ctx.fillRect(76, 131, 7, 4);

      for (const [bx, by, br, col] of [
        [70, 52, 42, '#14532d'],
        [40, 62, 26, '#166534'],
        [100, 62, 26, '#15803d'],
        [70, 38, 32, '#16a34a'],
        [54, 44, 22, '#22c55e'],
        [86, 40, 19, '#4ade80'],
      ] as const) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sweeping multi-curtain willow tendrils
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      for (const [vx, vy0, vy1, col] of [
        [20, 62, 114, '#14532d'],
        [28, 56, 120, '#166534'],
        [36, 52, 118, '#15803d'],
        [45, 50, 116, '#22c55e'],
        [54, 52, 110, '#16a34a'],
        [84, 52, 112, '#16a34a'],
        [93, 50, 118, '#22c55e'],
        [102, 54, 119, '#15803d'],
        [111, 58, 115, '#166534'],
        [119, 64, 110, '#14532d'],
      ] as const) {
        ctx.strokeStyle = col;
        ctx.beginPath();
        ctx.moveTo(vx, vy0);
        ctx.quadraticCurveTo(vx + (vx < 70 ? -4 : 4), (vy0 + vy1) * 0.5, vx, vy1);
        ctx.stroke();
      }

      textures.addCanvas('obj_park_giant_willow', c);
    }

    // Broadleaf Chestnut/Linden Canopy (replaces old spiky conifer so zero Christmas-tree silhouettes appear anywhere in Park)
    const drawBroadleafCanopyTree = (
      key: string,
      w: number,
      h: number,
      palette: {
        deep: string;
        olive: string;
        mid: string;
        light: string;
        warm: string;
        blossom?: readonly [string, string, string];
      }
    ) => {
      if (textures.exists(key)) return;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d')!;
      const cx = Math.round(w * 0.5);
      const baseY = h - 16;

      // Ground contact shadow + moss/petal ring
      const sh = ctx.createRadialGradient(cx, baseY, 7, cx, baseY, Math.round(w * 0.37));
      sh.addColorStop(0, 'rgba(15, 23, 42, 0.38)');
      sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.ellipse(cx, baseY, Math.round(w * 0.36), 16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Thick gnarled trunk with spreading main boughs reaching into the crown
      ctx.fillStyle = '#3f1c08';
      ctx.beginPath();
      ctx.moveTo(cx - 17, baseY + 2);
      ctx.quadraticCurveTo(cx - 9, baseY - 22, cx - 8, baseY - 58);
      ctx.lineTo(cx - 24, baseY - 78);
      ctx.lineTo(cx - 19, baseY - 82);
      ctx.lineTo(cx - 4, baseY - 65);
      ctx.lineTo(cx + 4, baseY - 65);
      ctx.lineTo(cx + 21, baseY - 80);
      ctx.lineTo(cx + 25, baseY - 75);
      ctx.lineTo(cx + 8, baseY - 58);
      ctx.quadraticCurveTo(cx + 10, baseY - 22, cx + 18, baseY + 2);
      ctx.lineTo(cx + 6, baseY);
      ctx.lineTo(cx, baseY + 4);
      ctx.lineTo(cx - 6, baseY);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#78350f';
      ctx.fillRect(cx - 5, baseY - 52, 7, 50);
      ctx.fillStyle = '#9a4c18';
      ctx.fillRect(cx - 3, baseY - 48, 3, 44);

      // Root moss & fallen leaf flecks
      ctx.fillStyle = '#4d7c0f';
      ctx.beginPath();
      ctx.ellipse(cx - 12, baseY - 1, 7, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 12, baseY, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Natural layered multi-tone Round & Broadleaf Foliage (deep, olive, mid, light, warm yellow-green)
      const blobs: Array<[number, number, number, string]> = [
        [cx, baseY - 82, 42, palette.deep],
        [cx - 33, baseY - 74, 28, palette.deep],
        [cx + 34, baseY - 73, 27, palette.deep],
        [cx - 19, baseY - 96, 31, palette.olive],
        [cx + 20, baseY - 95, 30, palette.olive],
        [cx, baseY - 102, 34, palette.mid],
        [cx - 32, baseY - 82, 23, palette.olive],
        [cx + 31, baseY - 81, 22, palette.mid],
        [cx - 12, baseY - 108, 24, palette.light],
        [cx + 14, baseY - 104, 21, palette.light],
        [cx - 26, baseY - 90, 16, palette.warm],
        [cx + 4, baseY - 114, 17, palette.warm],
        [cx + 24, baseY - 89, 13, palette.warm],
      ];
      for (const [bx, by, br, col] of blobs) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }

      if (palette.blossom) {
        const [b0, b1, b2] = palette.blossom;
        const clusters: Array<[number, number, number, string]> = [
          [cx - 34, baseY - 86, 6, b0],
          [cx - 20, baseY - 104, 7, b1],
          [cx - 4, baseY - 115, 6.5, b2],
          [cx + 16, baseY - 106, 7, b0],
          [cx + 31, baseY - 84, 6, b1],
          [cx - 14, baseY - 84, 5.5, b2],
          [cx + 12, baseY - 86, 5.5, b0],
          [cx + 2, baseY - 95, 5, b1],
        ];
        for (const [fx, fy, fr, fcol] of clusters) {
          ctx.fillStyle = fcol;
          ctx.beginPath();
          ctx.arc(fx, fy, fr, 0, Math.PI * 2);
          ctx.arc(fx + 3, fy - 2, fr * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        // Fallen blossom petals around root shadow
        ctx.fillStyle = b1;
        ctx.fillRect(cx - 24, baseY + 1, 3, 1.5);
        ctx.fillRect(cx + 18, baseY + 2, 3, 1.5);
        ctx.fillStyle = b2;
        ctx.fillRect(cx - 7, baseY + 4, 2.5, 1.5);
      }

      textures.addCanvas(key, c);
    };

    drawBroadleafCanopyTree('obj_park_broadleaf_elm', 144, 158, {
      deep: '#14532d',
      olive: '#3f6212',
      mid: '#15803d',
      light: '#65a30d',
      warm: '#a3e635',
    });

    drawBroadleafCanopyTree('obj_park_blossom_canopy', 138, 152, {
      deep: '#1e4620',
      olive: '#3f701b',
      mid: '#4d8b31',
      light: '#84cc16',
      warm: '#bef264',
      blossom: ['#f472b6', '#fbcfe8', '#fdf2f8'],
    });

    // Replace legacy tall cedar key with a natural Round-Canopy Broadleaf tree so no Christmas-tree spike exists
    drawBroadleafCanopyTree('obj_park_tall_cedar', 134, 154, {
      deep: '#164e2e',
      olive: '#3f6212',
      mid: '#228b3c',
      light: '#65a30d',
      warm: '#bef264',
    });

    const drawSoftTreeShadow = (ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) => {
      const shadowGrad = ctx.createRadialGradient(cx + 4, cy + 1, 4, cx + 4, cy + 1, rx);
      shadowGrad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
      shadowGrad.addColorStop(0.65, 'rgba(15, 23, 42, 0.18)');
      shadowGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(cx + 4, cy + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    // Small & Medium Ornamental Garden Trees (varied size & golden-flowering variety)
    if (!textures.exists('obj_park_garden_tree_small')) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 78;
      const ctx = c.getContext('2d')!;
      drawSoftTreeShadow(ctx, 32, 69, 20, 7.5);
      ctx.fillStyle = '#4e2a12';
      ctx.fillRect(29, 42, 6, 27);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(30.5, 44, 2.5, 24);
      ctx.fillStyle = '#4d7c0f';
      ctx.fillRect(26, 67, 4, 2.5);
      ctx.fillRect(35, 67, 4, 2.5);

      for (const [bx, by, br, col] of [
        [32, 33, 18, '#1e3a12'],
        [21, 37, 12, '#3f6212'],
        [43, 37, 12, '#365314'],
        [32, 26, 16, '#4d7c0f'],
        [24, 31, 10, '#65a30d'],
        [40, 31, 10, '#84cc16'],
        [31, 19, 10, '#a3e635'],
      ] as const) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      textures.addCanvas('obj_park_garden_tree_small', c);
    }

    if (!textures.exists('obj_park_golden_rain_tree')) {
      const c = document.createElement('canvas');
      c.width = 68;
      c.height = 82;
      const ctx = c.getContext('2d')!;
      drawSoftTreeShadow(ctx, 34, 72, 22, 8);
      ctx.fillStyle = '#5c3317';
      ctx.fillRect(31, 44, 6, 28);
      ctx.fillStyle = '#854d0e';
      ctx.fillRect(32.5, 46, 2.5, 25);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(26, 72, 2.5, 1.5);
      ctx.fillRect(39, 71, 2.5, 1.5);

      for (const [bx, by, br, col] of [
        [34, 34, 19, '#365314'],
        [22, 37, 13, '#4d7c0f'],
        [46, 37, 13, '#4d7c0f'],
        [34, 25, 17, '#65a30d'],
        [26, 30, 11, '#84cc16'],
        [42, 30, 10, '#84cc16'],
      ] as const) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const [gx, gy, gr, gcol] of [
        [22, 29, 4.5, '#facc15'],
        [33, 18, 5.2, '#fde047'],
        [44, 28, 4.5, '#facc15'],
        [29, 34, 4.2, '#fef08a'],
        [39, 36, 4.0, '#fde047'],
        [25, 23, 3.6, '#fef9c3'],
      ] as const) {
        ctx.fillStyle = gcol;
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
        ctx.fill();
      }
      textures.addCanvas('obj_park_golden_rain_tree', c);
    }

    // 9H. Dedicated Landscape Flower Beds & Flowering Bushes (7+ Flower Colors, Mixed Heights, Non-Grid Organic Clusters)
    const drawLandscapeFlowerBed = (
      key: string,
      bloomPalette: ReadonlyArray<string>,
      seedOffset: number
    ) => {
      if (textures.exists(key)) return;
      const c = document.createElement('canvas');
      c.width = 58;
      c.height = 36;
      const ctx = c.getContext('2d')!;

      // Soft mossy garden soil cushion
      ctx.fillStyle = 'rgba(20, 40, 15, 0.24)';
      ctx.beginPath();
      ctx.ellipse(29, 25, 25, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#4a3520';
      ctx.beginPath();
      ctx.ellipse(29, 24, 22, 7.6, -0.05, 0, Math.PI * 2);
      ctx.fill();

      // Varied grass tufts & leafy base foliage (not straight rows!)
      const leafTones = ['#166534', '#3f701b', '#4d7c0f', '#65a30d', '#84cc16'];
      for (let i = 0; i < 16; i++) {
        const angle = (i * 2.39996 + seedOffset) % (Math.PI * 2);
        const rad = 5 + ((i * 7 + seedOffset * 3) % 15);
        const lx = 29 + Math.cos(angle) * rad * 1.28;
        const ly = 22 + Math.sin(angle) * rad * 0.44;
        const hBlade = 4 + (i % 4);
        ctx.fillStyle = leafTones[i % leafTones.length];
        ctx.beginPath();
        ctx.ellipse(lx, ly, 4.2, 2.3, (i % 3) * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(lx - 0.8, ly - hBlade, 1.6, hBlade);
      }

      // Multi-height, multi-color blossom clusters + fallen petals
      for (let i = 0; i < 14; i++) {
        const angle = (i * 1.97 + seedOffset * 1.3) % (Math.PI * 2);
        const rad = 3 + ((i * 5 + seedOffset * 7) % 16);
        const fx = 29 + Math.cos(angle) * rad * 1.24;
        const stemH = 2.5 + ((i * 3 + seedOffset) % 5);
        const fy = 21 + Math.sin(angle) * rad * 0.42 - stemH;
        const col = bloomPalette[(i + seedOffset) % bloomPalette.length];
        const sz = i % 3 === 0 ? 2.5 : i % 3 === 1 ? 2.0 : 1.6;

        ctx.fillStyle = '#3f701b';
        ctx.fillRect(fx - 0.5, fy, 1, stemH + 1);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(fx, fy, sz, 0, Math.PI * 2);
        ctx.fill();
        if (i % 2 === 0) {
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(fx - 0.5, fy - 0.5, 1, 1);
        }
      }
      // Fallen petals & leaf flecks at rim
      ctx.fillStyle = bloomPalette[0];
      ctx.fillRect(14, 27, 2, 1.2);
      ctx.fillStyle = bloomPalette[1 % bloomPalette.length];
      ctx.fillRect(42, 26, 2, 1.2);

      textures.addCanvas(key, c);
    };

    // White, Pink, Sky Blue & Lavender pastel border
    drawLandscapeFlowerBed('obj_park_flowerbed_pastel', ['#ffffff', '#f9a8d4', '#7dd3fc', '#c084fc', '#fbcfe8'], 1);
    // Red, Yellow, Purple & White vivid cluster
    drawLandscapeFlowerBed('obj_park_flowerbed_vivid', ['#ef4444', '#facc15', '#a855f7', '#f8fafc', '#fb7185'], 4);
    // Light Blue, Butter Yellow, Pink & White wildflower drift
    drawLandscapeFlowerBed('obj_park_flowerbed_meadow', ['#93c5fd', '#fde047', '#f472b6', '#ffffff', '#ddd6fe'], 7);

    const drawFloweringBush = (key: string, blooms: ReadonlyArray<string>) => {
      if (textures.exists(key)) return;
      const c = document.createElement('canvas');
      c.width = 46;
      c.height = 40;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
      ctx.beginPath();
      ctx.ellipse(23, 32, 18, 6.8, 0, 0, Math.PI * 2);
      ctx.fill();

      for (const [bx, by, br, col] of [
        [23, 22, 14, '#14532d'],
        [13, 25, 9, '#166534'],
        [33, 25, 9, '#166534'],
        [23, 19, 12, '#3f701b'],
        [15, 21, 8, '#4d7c0f'],
        [31, 21, 8, '#65a30d'],
        [22, 15, 7, '#84cc16'],
      ] as const) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      const spots: ReadonlyArray<readonly [number, number]> = [
        [12, 22], [17, 16], [23, 13], [29, 17], [34, 23], [21, 23], [27, 25], [16, 26],
      ];
      spots.forEach(([sx, sy], idx) => {
        ctx.fillStyle = blooms[idx % blooms.length];
        ctx.beginPath();
        ctx.arc(sx, sy, idx % 2 === 0 ? 2.3 : 1.8, 0, Math.PI * 2);
        ctx.fill();
      });
      textures.addCanvas(key, c);
    };

    drawFloweringBush('obj_park_flowering_bush_pink', ['#f472b6', '#fbcfe8', '#ffffff']);
    drawFloweringBush('obj_park_flowering_bush_lilac', ['#a855f7', '#d8b4fe', '#93c5fd']);
    drawFloweringBush('obj_park_flowering_bush_sun', ['#facc15', '#fb7185', '#fef08a']);

    // 9I. Organic Nature Park Ground Decals & Garden Walkways (baked into ground chunks to break tile uniformity)
    const drawParkGroundDecal = (
      key: string,
      variant: number,
      kind: 'leaves' | 'moss' | 'stones' | 'tuft' | 'woodwalk' | 'fountain_apron'
    ) => {
      if (textures.exists(key)) return;
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 32;
      const ctx = c.getContext('2d')!;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(32, 0);
      ctx.lineTo(64, 16);
      ctx.lineTo(32, 32);
      ctx.lineTo(0, 16);
      ctx.closePath();
      ctx.clip();

      if (kind === 'leaves') {
        ctx.fillStyle = 'rgba(132, 204, 22, 0.14)';
        ctx.beginPath();
        ctx.ellipse(30 + variant * 4, 16, 16, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        const cols = ['#d97706', '#b45309', '#84cc16', '#65a30d', '#f59e0b'];
        for (let i = 0; i < 11; i++) {
          const lx = 14 + ((i * 19 + variant * 13) % 36);
          const ly = 8 + ((i * 11 + variant * 7) % 16);
          ctx.fillStyle = cols[(i + variant) % cols.length];
          ctx.fillRect(lx, ly, 2.5, 1.6);
        }
      } else if (kind === 'moss') {
        ctx.fillStyle = 'rgba(22, 163, 74, 0.18)';
        ctx.beginPath();
        ctx.ellipse(26 + variant * 8, 15, 15, 7, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(74, 222, 128, 0.28)';
        for (let i = 0; i < 6; i++) {
          ctx.fillRect(16 + ((i * 17 + variant * 9) % 32), 10 + ((i * 7) % 12), 2, 2);
        }
      } else if (kind === 'tuft') {
        ctx.fillStyle = 'rgba(101, 163, 13, 0.22)';
        ctx.beginPath();
        ctx.ellipse(32, 17, 15, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < 7; i++) {
          const tx = 18 + ((i * 9 + variant * 7) % 28);
          const ty = 11 + ((i * 5 + variant * 3) % 10);
          ctx.fillStyle = i % 2 === 0 ? '#4d7c0f' : '#84cc16';
          ctx.fillRect(tx, ty, 1.4, 3.2);
          ctx.fillRect(tx + 1.8, ty + 0.8, 1.2, 2.4);
        }
      } else if (kind === 'woodwalk') {
        // Warm cedar garden boardwalk slats nested seamlessly into turf
        ctx.fillStyle = 'rgba(20, 40, 15, 0.18)';
        ctx.beginPath();
        ctx.ellipse(32, 16.5, 22, 9.5, 0, 0, Math.PI * 2);
        ctx.fill();
        for (let i = -2; i <= 2; i++) {
          const bx = 32 + i * 7.5;
          const by = 16 + i * 2.1;
          ctx.fillStyle = '#4a2810';
          ctx.beginPath();
          ctx.ellipse(bx, by + 1, 5.8, 2.8, -0.42, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = i % 2 === 0 ? '#a16b3b' : '#8d5b30';
          ctx.beginPath();
          ctx.ellipse(bx, by, 5.4, 2.5, -0.42, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#c89662';
          ctx.fillRect(bx - 2, by - 0.8, 3.5, 0.9);
        }
      } else if (kind === 'fountain_apron') {
        // Organic circular pebble & sandstone surround fading softly into turf
        const gr = ctx.createRadialGradient(32, 16, 4, 32, 16, 26);
        gr.addColorStop(0, 'rgba(214, 211, 209, 0.72)');
        gr.addColorStop(0.65, 'rgba(168, 162, 158, 0.44)');
        gr.addColorStop(1, 'rgba(168, 162, 158, 0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.ellipse(32, 16, 26, 12.5, 0, 0, Math.PI * 2);
        ctx.fill();
        for (const [sx, sy, rx, ry, col] of [
          [23, 13, 5.2, 2.6, '#d6d3d1'],
          [39, 14, 5.5, 2.7, '#e7e5e4'],
          [31, 19, 6.0, 2.8, '#cbd5e1'],
          [21, 19, 4.4, 2.2, '#a8a29e'],
          [42, 19, 4.5, 2.2, '#d6d3d1'],
        ] as const) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#65a30d';
        ctx.fillRect(27, 15, 2, 1.5);
        ctx.fillRect(36, 18, 2, 1.5);
      } else {
        // Soft natural stepping stones over lush turf (2 subtle variants)
        const stones =
          variant === 0
            ? ([
                [24, 13, 6, 3.2],
                [38, 17, 7, 3.5],
                [30, 21, 5.5, 2.8],
              ] as const)
            : ([
                [22, 17, 6.2, 3.1],
                [34, 13, 6.4, 3.2],
                [40, 20, 5.2, 2.7],
              ] as const);
        for (const [sx, sy, rx, ry] of stones) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
          ctx.beginPath();
          ctx.ellipse(sx + 1, sy + 1, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath();
          ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.ellipse(sx - 1, sy - 0.6, rx * 0.65, ry * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      textures.addCanvas(key, c);
    };

    drawParkGroundDecal('fx_park_leaf_carpet_0', 0, 'leaves');
    drawParkGroundDecal('fx_park_leaf_carpet_1', 1, 'leaves');
    drawParkGroundDecal('fx_park_moss_tuft_0', 0, 'moss');
    drawParkGroundDecal('fx_park_moss_tuft_1', 1, 'moss');
    drawParkGroundDecal('fx_park_tuft_0', 0, 'tuft');
    drawParkGroundDecal('fx_park_tuft_1', 1, 'tuft');
    drawParkGroundDecal('fx_park_stepping_stones', 0, 'stones');
    drawParkGroundDecal('fx_park_stepping_stones_alt', 1, 'stones');
    drawParkGroundDecal('fx_park_wood_walkway', 0, 'woodwalk');
    drawParkGroundDecal('fx_park_fountain_apron', 0, 'fountain_apron');

    // 10. South Nature Park Stone Reflecting Fountain Landmark (92x78, originY=0.82) + Animated Water Overlay
    if (!textures.exists('obj_park_fountain')) {
      const c = document.createElement('canvas');
      c.width = 92;
      c.height = 78;
      const ctx = c.getContext('2d')!;

      // Soft ground shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.ellipse(46, 62, 37, 13.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stepped stone plinth & masonry wall
      ctx.fillStyle = '#57534e';
      ctx.beginPath();
      ctx.ellipse(46, 56, 34, 15.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      ctx.ellipse(46, 53, 33, 14.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle masonry seams & moss footing flecks
      ctx.strokeStyle = 'rgba(28, 25, 23, 0.36)';
      ctx.lineWidth = 1;
      for (const bx of [22, 33, 46, 59, 70]) {
        ctx.beginPath();
        ctx.moveTo(bx, 55);
        ctx.lineTo(bx, 62);
        ctx.stroke();
      }
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(20, 58, 4.5, 2);
      ctx.fillRect(66, 58, 4, 2);
      ctx.fillRect(43, 63, 5, 2);

      // Chiseled limestone rim
      ctx.fillStyle = '#e7e5e4';
      ctx.beginPath();
      ctx.ellipse(46, 48.5, 31.5, 13.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a8a29e';
      ctx.beginPath();
      ctx.ellipse(46, 49.2, 29, 12.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sparkling turquoise water pool with gradient depth
      const poolGrad = ctx.createRadialGradient(46, 48.5, 3, 46, 49.5, 26);
      poolGrad.addColorStop(0, '#7dd3fc');
      poolGrad.addColorStop(0.65, '#0284c7');
      poolGrad.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.ellipse(46, 49.5, 26, 10.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tiered stone pedestal & upper shell bowl
      ctx.fillStyle = '#78716c';
      ctx.fillRect(41.5, 27, 9, 22);
      ctx.fillStyle = '#d6d3d1';
      ctx.fillRect(42.5, 28, 3.5, 19);
      ctx.fillStyle = '#a8a29e';
      ctx.beginPath();
      ctx.ellipse(46, 30.5, 14.5, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5f5f4';
      ctx.beginPath();
      ctx.ellipse(46, 28.5, 13.5, 5.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(46, 28.5, 9.8, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Top finial & static base water arcs
      ctx.fillStyle = '#d6d3d1';
      ctx.fillRect(44, 17, 4, 11);
      ctx.fillStyle = '#f5f5f4';
      ctx.beginPath();
      ctx.arc(46, 16, 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(224, 242, 254, 0.86)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(46, 15);
      ctx.quadraticCurveTo(36, 15, 32, 43);
      ctx.moveTo(46, 15);
      ctx.quadraticCurveTo(56, 15, 60, 43);
      ctx.moveTo(39, 29);
      ctx.quadraticCurveTo(34, 37, 33, 47);
      ctx.moveTo(53, 29);
      ctx.quadraticCurveTo(58, 37, 59, 47);
      ctx.stroke();

      textures.addCanvas('obj_park_fountain', c);
    }

    // Animated Fountain Ripple & Mist Shimmer Frames (lightweight 2-frame water sparkle overlay)
    for (let frame = 0; frame < 2; frame++) {
      const rKey = `fx_park_fountain_ripple_${frame}`;
      if (!textures.exists(rKey)) {
        const c = document.createElement('canvas');
        c.width = 92;
        c.height = 78;
        const ctx = c.getContext('2d')!;
        const rOffset = frame * 3.5;

        ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(46, 49.5, 11 + rOffset, 4.4 + rOffset * 0.4, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(186, 230, 253, 0.48)';
        ctx.beginPath();
        ctx.ellipse(46, 49.5, 19 - rOffset * 0.7, 7.6 - rOffset * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        const sparkPts =
          frame === 0
            ? ([[46, 11], [31, 43], [60, 43], [33, 48], [59, 48]] as const)
            : ([[44, 12], [48, 12], [35, 39], [57, 39], [40, 49], [52, 49]] as const);
        for (const [sx, sy] of sparkPts) {
          ctx.fillRect(sx, sy, 2, 1.6);
        }
        textures.addCanvas(rKey, c);
      }
    }

    // 11. South Nature Park Checkered Picnic Blanket & Basket (64x40, originY=0.65)
    if (!textures.exists('obj_park_picnic_mat')) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 40;
      const ctx = c.getContext('2d')!;

      // Isometric diamond picnic blanket
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(32, 6);
      ctx.lineTo(58, 20);
      ctx.lineTo(32, 34);
      ctx.lineTo(6, 20);
      ctx.closePath();
      ctx.fillStyle = '#fef2f2';
      ctx.fill();
      ctx.clip();

      ctx.fillStyle = '#ef4444';
      for (let gx = 0; gx < 64; gx += 8) {
        ctx.fillRect(gx, 0, 4, 40);
      }
      ctx.fillStyle = 'rgba(220, 38, 38, 0.45)';
      for (let gy = 0; gy < 40; gy += 6) {
        ctx.fillRect(0, gy, 64, 3);
      }
      ctx.restore();

      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(32, 6);
      ctx.lineTo(58, 20);
      ctx.lineTo(32, 34);
      ctx.lineTo(6, 20);
      ctx.closePath();
      ctx.stroke();

      // Wicker picnic basket
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.roundRect(26, 13, 11, 8, 2);
      ctx.fill();
      ctx.fillStyle = '#d97706';
      ctx.fillRect(27, 14, 9, 4.5);
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(31.5, 13.5, 4, Math.PI, 0);
      ctx.stroke();

      textures.addCanvas('obj_park_picnic_mat', c);
    }

    // 12. Homestead Land Parcel Signboards (For Sale & Owned)
    const drawParcelSign = (key: string, accent: string, bg: string, border: string) => {
      if (textures.exists(key)) return;
      const c = document.createElement('canvas');
      c.width = 40;
      c.height = 48;
      const ctx = c.getContext('2d')!;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
      ctx.beginPath();
      ctx.ellipse(20, 43, 9, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Timber post
      ctx.fillStyle = '#451a03';
      ctx.fillRect(17.5, 10, 5, 33);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(18.5, 11, 2, 31);

      // Horizontal top arm
      ctx.fillStyle = '#5c280b';
      ctx.fillRect(7, 11, 26, 3.5);

      // Hanging deed plaque
      ctx.fillStyle = border;
      ctx.beginPath();
      ctx.roundRect(8, 15, 24, 15, 2.5);
      ctx.fill();
      ctx.fillStyle = bg;
      ctx.fillRect(10, 17, 20, 11);

      // Header band + crest/price bar
      ctx.fillStyle = accent;
      ctx.fillRect(11, 18, 18, 4);
      ctx.fillStyle = border;
      ctx.fillRect(12, 24, 16, 2);

      textures.addCanvas(key, c);
    };

    drawParcelSign('obj_land_parcel_sign_sale', '#16a34a', '#fef3c7', '#78350f');
    drawParcelSign('obj_land_parcel_sign_owned', '#d97706', '#fffbeb', '#451a03');
  }

  // 13. Cozy House Interior Floor, Timber Walls, Archways & Rotatable Furniture Sprites
  private static createInteriorAndFurnitureSprites(textures: Phaser.Textures.TextureManager) {
    const drawPlankFloor = (key: string, base: string, plankA: string, plankB: string, seam: string) => {
      if (textures.exists(key)) return;
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 32;
      const ctx = c.getContext('2d')!;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(32, 0);
      ctx.lineTo(64, 16);
      ctx.lineTo(32, 32);
      ctx.lineTo(0, 16);
      ctx.closePath();
      ctx.fillStyle = base;
      ctx.fill();
      ctx.clip();

      // Diagonal isometric floorboards aligned to +X axis
      for (let i = -3; i <= 5; i++) {
        ctx.fillStyle = i % 2 === 0 ? plankA : plankB;
        ctx.beginPath();
        const o = i * 8;
        ctx.moveTo(o, 0);
        ctx.lineTo(o + 32, 16);
        ctx.lineTo(o + 24, 20);
        ctx.lineTo(o - 8, 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = seam;
      ctx.lineWidth = 0.8;
      for (let i = -3; i <= 5; i++) {
        const o = i * 8;
        ctx.beginPath();
        ctx.moveTo(o, 0);
        ctx.lineTo(o + 40, 20);
        ctx.stroke();
      }
      ctx.restore();
      textures.addCanvas(key, c);
    };

    drawPlankFloor('int_floor_honey_oak', '#b67d47', '#c48b52', '#a86f3a', 'rgba(69, 26, 3, 0.34)');
    drawPlankFloor('int_floor_warm_cedar', '#9c6031', '#aa6c3a', '#8d5428', 'rgba(55, 22, 4, 0.38)');
    drawPlankFloor('int_floor_walnut_manor', '#6d4528', '#7b4f2f', '#5f3b21', 'rgba(28, 18, 10, 0.42)');

    // Interior back-wall panels (NW wall runs along +X right-down; NE wall runs along +Y left-down)
    const drawBackWall = (key: string, side: 'nw' | 'ne', withWindow: boolean) => {
      if (textures.exists(key)) return;
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 76;
      const ctx = c.getContext('2d')!;
      const p0 = side === 'nw' ? { x: 32, y: 58 } : { x: 0, y: 74 };
      const p1 = side === 'nw' ? { x: 64, y: 74 } : { x: 32, y: 58 };
      const wallH = 54;

      // Cream plaster upper wall
      ctx.fillStyle = side === 'nw' ? '#f5ebd6' : '#e6d8bd';
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p1.x, p1.y - wallH);
      ctx.lineTo(p0.x, p0.y - wallH);
      ctx.closePath();
      ctx.fill();

      // Lower wooden wainscoting
      const wainH = 19;
      ctx.fillStyle = side === 'nw' ? '#8b542b' : '#734320';
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p1.x, p1.y - wainH);
      ctx.lineTo(p0.x, p0.y - wainH);
      ctx.closePath();
      ctx.fill();

      // Wainscot dado trim & top timber cornice
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y - wainH);
      ctx.lineTo(p1.x, p1.y - wainH);
      ctx.moveTo(p0.x, p0.y - wallH + 1);
      ctx.lineTo(p1.x, p1.y - wallH + 1);
      ctx.stroke();

      // Vertical plank seams on wainscoting
      ctx.strokeStyle = 'rgba(41, 22, 10, 0.36)';
      ctx.lineWidth = 0.9;
      for (const t of [0.25, 0.5, 0.75]) {
        const bx = p0.x + (p1.x - p0.x) * t;
        const by = p0.y + (p1.y - p0.y) * t;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx, by - wainH);
        ctx.stroke();
      }

      if (withWindow) {
        const w0 = { x: p0.x + (p1.x - p0.x) * 0.25, y: p0.y + (p1.y - p0.y) * 0.25 - 24 };
        const w1 = { x: p0.x + (p1.x - p0.x) * 0.75, y: p0.y + (p1.y - p0.y) * 0.75 - 24 };
        const wh = 20;
        ctx.fillStyle = '#451a03';
        ctx.beginPath();
        ctx.moveTo(w0.x - 1, w0.y + 1);
        ctx.lineTo(w1.x + 1, w1.y + 1);
        ctx.lineTo(w1.x + 1, w1.y - wh - 1);
        ctx.lineTo(w0.x - 1, w0.y - wh - 1);
        ctx.closePath();
        ctx.fill();

        const wg = ctx.createLinearGradient(w0.x, w0.y - wh, w1.x, w1.y);
        wg.addColorStop(0, '#bae6fd');
        wg.addColorStop(0.55, '#fef9c3');
        wg.addColorStop(1, '#fde68a');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.moveTo(w0.x + 1.2, w0.y - 1);
        ctx.lineTo(w1.x - 1.2, w1.y - 1);
        ctx.lineTo(w1.x - 1.2, w1.y - wh + 1);
        ctx.lineTo(w0.x + 1.2, w0.y - wh + 1);
        ctx.closePath();
        ctx.fill();

        // Crossbars
        const mx = (w0.x + w1.x) / 2;
        const my = (w0.y + w1.y) / 2;
        ctx.strokeStyle = '#5c2d12';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx, my - wh);
        ctx.moveTo(w0.x, w0.y - wh / 2);
        ctx.lineTo(w1.x, w1.y - wh / 2);
        ctx.stroke();
      }
      textures.addCanvas(key, c);
    };

    drawBackWall('int_wall_nw', 'nw', false);
    drawBackWall('int_wall_ne', 'ne', false);
    drawBackWall('int_wall_nw_win', 'nw', true);
    drawBackWall('int_wall_ne_win', 'ne', true);

    // Interior Room Partition Wall & Open Doorway Arch (64x66, diamond base at y=50 -> originY=50/66)
    if (!textures.exists('int_partition_wall')) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 66;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.beginPath();
      ctx.moveTo(32, 34);
      ctx.lineTo(62, 50);
      ctx.lineTo(32, 65);
      ctx.lineTo(2, 50);
      ctx.closePath();
      ctx.fill();

      // Left face
      ctx.fillStyle = '#e7d8be';
      ctx.beginPath();
      ctx.moveTo(12, 46);
      ctx.lineTo(32, 56);
      ctx.lineTo(32, 16);
      ctx.lineTo(12, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#8b542b';
      ctx.beginPath();
      ctx.moveTo(12, 46);
      ctx.lineTo(32, 56);
      ctx.lineTo(32, 41);
      ctx.lineTo(12, 31);
      ctx.closePath();
      ctx.fill();

      // Right face
      ctx.fillStyle = '#d3c2a5';
      ctx.beginPath();
      ctx.moveTo(32, 56);
      ctx.lineTo(52, 46);
      ctx.lineTo(52, 6);
      ctx.lineTo(32, 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6f401e';
      ctx.beginPath();
      ctx.moveTo(32, 56);
      ctx.lineTo(52, 46);
      ctx.lineTo(52, 31);
      ctx.lineTo(32, 41);
      ctx.closePath();
      ctx.fill();

      // Timber beam top cap
      ctx.fillStyle = '#5c2d12';
      ctx.beginPath();
      ctx.moveTo(32, 2);
      ctx.lineTo(52, 12);
      ctx.lineTo(32, 22);
      ctx.lineTo(12, 12);
      ctx.closePath();
      ctx.fill();
      textures.addCanvas('int_partition_wall', c);
    }

    if (!textures.exists('int_arch_door')) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 66;
      const ctx = c.getContext('2d')!;
      // Two carved oak doorway pillars + upper arch lintel
      ctx.fillStyle = '#5c2d12';
      ctx.fillRect(14, 14, 5, 36);
      ctx.fillRect(45, 14, 5, 36);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(12, 10, 40, 6);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(14, 11, 36, 2);
      textures.addCanvas('int_arch_door', c);
    }

    // Interior Exit Doormat (64x36, originY=0.55)
    if (!textures.exists('int_doormat_exit')) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 36;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.moveTo(32, 7);
      ctx.lineTo(54, 19);
      ctx.lineTo(32, 31);
      ctx.lineTo(10, 19);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#9a3412';
      ctx.beginPath();
      ctx.moveTo(32, 6);
      ctx.lineTo(52, 17);
      ctx.lineTo(32, 28);
      ctx.lineTo(12, 17);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(32, 9);
      ctx.lineTo(47, 17);
      ctx.lineTo(32, 25);
      ctx.lineTo(17, 17);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(32, 17, 2.2, 0, Math.PI * 2);
      ctx.fill();
      textures.addCanvas('int_doormat_exit', c);
    }

    // Helper for crisp isometric furniture boxes
    const isoBox = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      h: number,
      topCol: string,
      leftCol: string,
      rightCol: string
    ) => {
      const hw = rx * 1.1;
      const hh = ry * 0.56;
      // Top
      ctx.fillStyle = topCol;
      ctx.beginPath();
      ctx.moveTo(cx, cy - hh - h);
      ctx.lineTo(cx + hw, cy - h);
      ctx.lineTo(cx, cy + hh - h);
      ctx.lineTo(cx - hw, cy - h);
      ctx.closePath();
      ctx.fill();
      // Left
      ctx.fillStyle = leftCol;
      ctx.beginPath();
      ctx.moveTo(cx - hw, cy - h);
      ctx.lineTo(cx, cy + hh - h);
      ctx.lineTo(cx, cy + hh);
      ctx.lineTo(cx - hw, cy);
      ctx.closePath();
      ctx.fill();
      // Right
      ctx.fillStyle = rightCol;
      ctx.beginPath();
      ctx.moveTo(cx, cy + hh - h);
      ctx.lineTo(cx + hw, cy - h);
      ctx.lineTo(cx + hw, cy);
      ctx.lineTo(cx, cy + hh);
      ctx.closePath();
      ctx.fill();
    };

    const registerFurn = (type: string, rot: number, c: HTMLCanvasElement) => {
      const key = `obj_${type}_r${rot}`;
      if (!textures.exists(key)) textures.addCanvas(key, c);
      if (rot === 0 && !textures.exists(`obj_${type}`)) {
        textures.addCanvas(`obj_${type}`, c);
      }
    };

    for (let rot = 0; rot < 4; rot++) {
      const flip = rot === 1 || rot === 3;
      const drawOriented = (
        type: string,
        w: number,
        h: number,
        paint: (ctx: CanvasRenderingContext2D, r: number) => void
      ) => {
        const key = `obj_${type}_r${rot}`;
        if (textures.exists(key)) return;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d')!;
        if (flip) {
          ctx.save();
          ctx.translate(w, 0);
          ctx.scale(-1, 1);
          paint(ctx, rot);
          ctx.restore();
        } else {
          paint(ctx, rot);
        }
        registerFurn(type, rot, c);
      };

      // 1. Cozy Wooden Bed (64x56)
      drawOriented('furn_bed_cozy', 64, 56, (ctx, r) => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.beginPath();
        ctx.ellipse(32, 42, 23, 10.5, 0, 0, Math.PI * 2);
        ctx.fill();
        // Oak frame
        isoBox(ctx, 32, 41, 20, 18, 9, '#92400e', '#78350f', '#5c280b');
        // Warm woven quilt
        isoBox(ctx, 32, 37, 17.5, 15.5, 4, r >= 2 ? '#b91c1c' : '#be123c', '#9f1239', '#881337');
        // Cream blanket fold & plump pillow
        isoBox(ctx, 27, 32, 9, 8.5, 4.5, '#fef3c7', '#fde68a', '#e7d5a8');
        // Headboard
        isoBox(ctx, 25, 27, 8, 7, 14, '#78350f', '#5c280b', '#451a03');
      });

      // 2. Oak Dining Table (56x54)
      drawOriented('furn_table_wood', 56, 54, (ctx) => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
        ctx.beginPath();
        ctx.ellipse(28, 40, 18, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();
        // Legs
        ctx.fillStyle = '#451a03';
        ctx.fillRect(14, 30, 3, 10);
        ctx.fillRect(39, 30, 3, 10);
        ctx.fillRect(26.5, 34, 3, 10);
        // Tabletop
        isoBox(ctx, 28, 30, 17.5, 17.5, 4.5, '#d97706', '#92400e', '#78350f');
        // Small teapot + warm candle
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(24, 23, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(32, 20, 2.5, 4.5);
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(33.2, 18.5, 1.8, 0, Math.PI * 2);
        ctx.fill();
      });

      // 3. Cottage Chair (44x48)
      drawOriented('furn_chair_wood', 44, 48, (ctx) => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
        ctx.beginPath();
        ctx.ellipse(22, 36, 10, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#451a03';
        ctx.fillRect(14, 28, 2.5, 8);
        ctx.fillRect(27.5, 28, 2.5, 8);
        ctx.fillRect(20.5, 31, 2.5, 8);
        isoBox(ctx, 22, 29, 9.5, 9.5, 3.5, '#b45309', '#78350f', '#5c280b');
        // Cushion + backrest
        isoBox(ctx, 22, 26, 7.5, 7.5, 2, '#dc2626', '#991b1b', '#7f1d1d');
        ctx.fillStyle = '#78350f';
        ctx.fillRect(15, 14, 14, 11);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(17, 16, 10, 3);
      });

      // 4. Cozy Sofa (62x56)
      drawOriented('furn_sofa_cozy', 62, 56, (ctx, r) => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.beginPath();
        ctx.ellipse(31, 42, 22, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        const seatCol = r >= 2 ? '#0f766e' : '#15803d';
        const darkCol = r >= 2 ? '#115e59' : '#166534';
        isoBox(ctx, 31, 41, 20, 17, 9, seatCol, darkCol, '#14532d');
        // Back cushion & armrests
        isoBox(ctx, 27, 31, 14, 10, 11, seatCol, darkCol, '#14532d');
        isoBox(ctx, 16, 37, 5, 5, 10, '#78350f', '#5c280b', '#451a03');
        isoBox(ctx, 44, 37, 5, 5, 10, '#78350f', '#5c280b', '#451a03');
        // Warm throw pillow
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.roundRect(22, 24, 6, 6, 1.5);
        ctx.fill();
      });

      // 5. Oak Bookshelf (56x64)
      drawOriented('furn_bookshelf', 56, 64, (ctx) => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.beginPath();
        ctx.ellipse(28, 52, 17, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();
        isoBox(ctx, 28, 51, 15, 12, 34, '#92400e', '#78350f', '#451a03');
        // Colored book rows on front face
        const bookCols = ['#dc2626', '#2563eb', '#16a34a', '#d97706', '#9333ea'];
        for (const shelfY of [24, 33, 42]) {
          ctx.fillStyle = '#292524';
          ctx.fillRect(15, shelfY, 13, 6);
          for (let b = 0; b < 5; b++) {
            ctx.fillStyle = bookCols[(b + shelfY) % bookCols.length];
            ctx.fillRect(16 + b * 2.3, shelfY + 1, 1.9, 5);
          }
        }
      });

      // 6. Stone Hearth Fireplace (64x68)
      drawOriented('furn_fireplace', 64, 68, (ctx) => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
        ctx.beginPath();
        ctx.ellipse(32, 55, 20, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        // Chimney stack + stone mantel
        isoBox(ctx, 32, 53, 17, 14, 38, '#78716c', '#57534e', '#44403c');
        isoBox(ctx, 32, 31, 19, 15, 4, '#78350f', '#5c280b', '#451a03');
        // Firebox opening + glowing embers & flame
        ctx.fillStyle = '#1c1917';
        ctx.beginPath();
        ctx.roundRect(22, 37, 14, 15, 4);
        ctx.fill();
        const fg = ctx.createRadialGradient(29, 46, 1, 29, 46, 9);
        fg.addColorStop(0, '#fef9c3');
        fg.addColorStop(0.45, '#f97316');
        fg.addColorStop(1, 'rgba(220, 38, 38, 0.25)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(29, 46, 6.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // 7. Potted Indoor Plant (44x52)
      drawOriented('furn_plant_potted', 44, 52, (ctx) => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.beginPath();
        ctx.ellipse(22, 40, 10, 4.8, 0, 0, Math.PI * 2);
        ctx.fill();
        // Terracotta pot
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.moveTo(15, 28);
        ctx.lineTo(29, 28);
        ctx.lineTo(26, 40);
        ctx.lineTo(18, 40);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#d97706';
        ctx.fillRect(14, 26, 16, 3.2);
        // Lush indoor fern leaves
        for (const [lx, ly, r, col] of [
          [22, 18, 7, '#15803d'],
          [16, 21, 5.2, '#16a34a'],
          [28, 21, 5.2, '#16a34a'],
          [22, 13, 5, '#4ade80'],
        ] as const) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(lx, ly, r, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // 8. Cozy Woven Rug (64x36, walkable floor decor)
      drawOriented('furn_rug_warm', 64, 36, (ctx, r) => {
        ctx.fillStyle = r >= 2 ? '#1e3a8a' : '#991b1b';
        ctx.beginPath();
        ctx.moveTo(32, 3);
        ctx.lineTo(60, 18);
        ctx.lineTo(32, 33);
        ctx.lineTo(4, 18);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(32, 6);
        ctx.lineTo(54, 18);
        ctx.lineTo(32, 30);
        ctx.lineTo(10, 18);
        ctx.closePath();
        ctx.stroke();

        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.moveTo(32, 11);
        ctx.lineTo(44, 18);
        ctx.lineTo(32, 25);
        ctx.lineTo(20, 18);
        ctx.closePath();
        ctx.fill();
      });

      // 9. Warm Floor Lamp (44x60)
      drawOriented('furn_lamp_warm', 44, 60, (ctx) => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.beginPath();
        ctx.ellipse(22, 49, 8.5, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        // Turned oak base & post
        ctx.fillStyle = '#5c280b';
        ctx.beginPath();
        ctx.ellipse(22, 48, 7, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#78350f';
        ctx.fillRect(20.5, 20, 3, 28);
        // Warm parchment lampshade
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.moveTo(15, 11);
        ctx.lineTo(29, 11);
        ctx.lineTo(32, 23);
        ctx.lineTo(12, 23);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.fillStyle = 'rgba(251, 191, 36, 0.36)';
        ctx.beginPath();
        ctx.arc(22, 19, 9, 0, Math.PI * 2);
        ctx.fill();
      });

      // 10. Oak Sideboard Cabinet (58x56)
      drawOriented('furn_cabinet_oak', 58, 56, (ctx) => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.beginPath();
        ctx.ellipse(29, 44, 18, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();
        isoBox(ctx, 29, 42, 16.5, 14, 18, '#b45309', '#92400e', '#78350f');
        // Cabinet doors & brass pulls
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(16, 29, 11, 11);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(25, 34, 1.5, 2.5);
        // Ceramic vase on top
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.arc(29, 18, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }
}
