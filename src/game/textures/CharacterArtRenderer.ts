/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  FaceShapeId,
  HairStyleId,
  normalizeFaceShape,
  normalizeHairColor,
  normalizeHairStyle,
  normalizeSkinTone,
} from '../data/AppearanceCatalog';
import {
  CharacterBuildPreset,
  CharacterPoseMetrics,
  getCharacterPoseMetrics,
  shadeHexColor,
} from './CharacterAnatomy';

export type CharacterArtRole =
  | 'player'
  | 'elder'
  | 'clerk'
  | 'baker'
  | 'merchant'
  | 'west_merchant'
  | 'settler'
  | 'market_vendor'
  | 'blacksmith'
  | 'grocer'
  | 'florist'
  | 'countryside_vendor'
  | 'farmer'
  | 'ranch_chicken_merchant'
  | 'ranch_pig_merchant'
  | 'ranch_cow_merchant';

export interface CharacterRenderOptions {
  gender: 'male' | 'female';
  role?: CharacterArtRole;
  skinColor?: string;
  hairColor?: string;
  hairStyle?: HairStyleId | string;
  faceShape?: FaceShapeId | string;
  clothesColor?: string;
  irisColor?: string;
  build?: CharacterBuildPreset;
  frameIndex: number;
  hideBaseSkirt?: boolean;
  hideBaseBoots?: boolean;
  isBlinking?: boolean;
}

export interface NpcDesignPreset {
  textureKey: string;
  role: Exclude<CharacterArtRole, 'player'>;
  gender: 'male' | 'female';
  build: CharacterBuildPreset;
  skinColor: string;
  hairColor: string;
  hairStyle: HairStyleId;
  clothesColor: string;
  accentColor: string;
  irisColor: string;
  facialHair?: 'beard_elder' | 'beard_smith' | 'mustache_farmer' | 'goatee_merchant';
  glasses?: boolean;
  headwear?: 'toque' | 'straw_hat' | 'beret' | 'flower_crown' | 'headband' | 'kerchief' | 'country_scarf' | 'market_cap';
  prop?: 'staff' | 'scroll' | 'apron_baker' | 'apron_grocer' | 'apron_florist' | 'apron_smith' | 'overalls' | 'satchel_merchant' | 'shawl_inn' | 'shawl_market' | 'basket_apron';
}

export const NPC_CHARACTER_DESIGN_PRESETS: Record<string, NpcDesignPreset> = {
  npc_elder: {
    textureKey: 'npc_elder',
    role: 'elder',
    gender: 'male',
    build: 'elder',
    skinColor: '#dfb893',
    hairColor: '#cbd5e1',
    hairStyle: 'classic_taper',
    clothesColor: '#134e4a',
    accentColor: '#d4af37',
    irisColor: '#475569',
    facialHair: 'beard_elder',
    prop: 'staff',
  },
  npc_clerk: {
    textureKey: 'npc_clerk',
    role: 'clerk',
    gender: 'male',
    build: 'elder',
    skinColor: '#e5be9b',
    hairColor: '#64748b',
    hairStyle: 'tidy_crop',
    clothesColor: '#1e3a5f',
    accentColor: '#93c5fd',
    irisColor: '#3b4f6b',
    glasses: true,
    prop: 'scroll',
  },
  npc_baker: {
    textureKey: 'npc_baker',
    role: 'baker',
    gender: 'female',
    build: 'standard',
    skinColor: '#f1c7a5',
    hairColor: '#8b4513',
    hairStyle: 'braided_crown',
    clothesColor: '#c2593f',
    accentColor: '#fef3c7',
    irisColor: '#6b4226',
    headwear: 'toque',
    prop: 'apron_baker',
  },
  npc_merchant: {
    textureKey: 'npc_merchant',
    role: 'merchant',
    gender: 'male',
    build: 'standard',
    skinColor: '#e5ad7c',
    hairColor: '#3e2316',
    hairStyle: 'windswept_layers',
    clothesColor: '#5b3473',
    accentColor: '#f5c451',
    irisColor: '#4a3525',
    facialHair: 'goatee_merchant',
    headwear: 'beret',
    prop: 'satchel_merchant',
  },
  npc_west_merchant: {
    textureKey: 'npc_west_merchant',
    role: 'west_merchant',
    gender: 'male',
    build: 'standard',
    skinColor: '#cf8e5a',
    hairColor: '#1c1917',
    hairStyle: 'tidy_crop',
    clothesColor: '#b45309',
    accentColor: '#fed7aa',
    irisColor: '#2c1e16',
    headwear: 'market_cap',
    prop: 'satchel_merchant',
  },
  npc_settler: {
    textureKey: 'npc_settler',
    role: 'settler',
    gender: 'female',
    build: 'standard',
    skinColor: '#ecc09c',
    hairColor: '#2d1e18',
    hairStyle: 'braided_crown',
    clothesColor: '#2d6a6a',
    accentColor: '#fbbf24',
    irisColor: '#3b2820',
    headwear: 'kerchief',
    prop: 'shawl_inn',
  },
  npc_market_vendor: {
    textureKey: 'npc_market_vendor',
    role: 'market_vendor',
    gender: 'female',
    build: 'slim',
    skinColor: '#e7b185',
    hairColor: '#4a2c1d',
    hairStyle: 'sleek_bob',
    clothesColor: '#be5b38',
    accentColor: '#fde68a',
    irisColor: '#4b3621',
    headwear: 'kerchief',
    prop: 'shawl_market',
  },
  npc_blacksmith: {
    textureKey: 'npc_blacksmith',
    role: 'blacksmith',
    gender: 'male',
    build: 'sturdy',
    skinColor: '#c9824f',
    hairColor: '#291711',
    hairStyle: 'tidy_crop',
    clothesColor: '#7f1d1d',
    accentColor: '#94a3b8',
    irisColor: '#3b2316',
    facialHair: 'beard_smith',
    headwear: 'headband',
    prop: 'apron_smith',
  },
  npc_grocer: {
    textureKey: 'npc_grocer',
    role: 'grocer',
    gender: 'female',
    build: 'standard',
    skinColor: '#e8b68c',
    hairColor: '#6e341c',
    hairStyle: 'countryside_waves',
    clothesColor: '#2e6b3e',
    accentColor: '#fdba74',
    irisColor: '#4d6a3e',
    headwear: 'kerchief',
    prop: 'apron_grocer',
  },
  npc_florist: {
    textureKey: 'npc_florist',
    role: 'florist',
    gender: 'female',
    build: 'slim',
    skinColor: '#f3ccb0',
    hairColor: '#8d4d2c',
    hairStyle: 'countryside_waves',
    clothesColor: '#c44d7a',
    accentColor: '#fbcfe8',
    irisColor: '#4f7a65',
    headwear: 'flower_crown',
    prop: 'apron_florist',
  },
  npc_countryside_vendor: {
    textureKey: 'npc_countryside_vendor',
    role: 'countryside_vendor',
    gender: 'female',
    build: 'standard',
    skinColor: '#dca06f',
    hairColor: '#1f1916',
    hairStyle: 'braided_crown',
    clothesColor: '#3b6e58',
    accentColor: '#f59e0b',
    irisColor: '#3a261c',
    headwear: 'country_scarf',
    prop: 'basket_apron',
  },
  npc_farmer: {
    textureKey: 'npc_farmer',
    role: 'farmer',
    gender: 'male',
    build: 'sturdy',
    skinColor: '#d08b55',
    hairColor: '#5b371b',
    hairStyle: 'classic_taper',
    clothesColor: '#3b6e35',
    accentColor: '#274c8e',
    irisColor: '#423326',
    facialHair: 'mustache_farmer',
    headwear: 'straw_hat',
    prop: 'overalls',
  },
};

/**
 * Step 87: Dedicated visual presets for the 3 Northern Ranch Livestock Merchants.
 * Kept separate from `NPC_CHARACTER_DESIGN_PRESETS` so the 12 existing village/town NPCs
 * remain 100% untouched.
 */
export const RANCH_MERCHANT_DESIGN_PRESETS: Record<string, NpcDesignPreset> = {
  npc_ranch_chicken_merchant: {
    textureKey: 'npc_ranch_chicken_merchant',
    role: 'ranch_chicken_merchant',
    gender: 'male',
    build: 'slim',
    skinColor: '#e4b386',
    hairColor: '#4c2c19',
    hairStyle: 'windswept_layers',
    clothesColor: '#b76e22',
    accentColor: '#fde68a',
    irisColor: '#4a3525',
    headwear: 'straw_hat',
    prop: 'satchel_merchant',
  },
  npc_ranch_pig_merchant: {
    textureKey: 'npc_ranch_pig_merchant',
    role: 'ranch_pig_merchant',
    gender: 'male',
    build: 'sturdy',
    skinColor: '#cf9262',
    hairColor: '#2d1c14',
    hairStyle: 'tidy_crop',
    clothesColor: '#8d4343',
    accentColor: '#f5d0c5',
    irisColor: '#3a241b',
    facialHair: 'mustache_farmer',
    headwear: 'market_cap',
    prop: 'overalls',
  },
  npc_ranch_cow_merchant: {
    textureKey: 'npc_ranch_cow_merchant',
    role: 'ranch_cow_merchant',
    gender: 'female',
    build: 'standard',
    skinColor: '#e9be98',
    hairColor: '#2a1d17',
    hairStyle: 'braided_crown',
    clothesColor: '#385f7f',
    accentColor: '#e2e8f0',
    irisColor: '#334155',
    headwear: 'country_scarf',
    prop: 'basket_apron',
  },
};

function findPresetByRole(role: CharacterArtRole): NpcDesignPreset | undefined {
  if (role === 'player') return undefined;
  return (
    Object.values(NPC_CHARACTER_DESIGN_PRESETS).find((p) => p.role === role) ||
    Object.values(RANCH_MERCHANT_DESIGN_PRESETS).find((p) => p.role === role)
  );
}

/**
 * Draws one frame (0..19) in the logical 32x44 character space using smooth
 * semi-realistic curves, directional lighting, contoured faces, articulated limbs,
 * and layered hairstyles.
 */
export function drawCharacterFrame(
  ctx: CanvasRenderingContext2D,
  opts: CharacterRenderOptions
): void {
  const gender = opts.gender;
  const role: CharacterArtRole = opts.role || 'player';
  const npcPreset = findPresetByRole(role);

  const skinColor = npcPreset
    ? npcPreset.skinColor
    : normalizeSkinTone(opts.skinColor, gender);
  const hairColor = npcPreset
    ? npcPreset.hairColor
    : normalizeHairColor(opts.hairColor, gender);
  const hairStyle = npcPreset
    ? npcPreset.hairStyle
    : normalizeHairStyle(opts.hairStyle, gender);
  const faceShape: FaceShapeId = npcPreset
    ? gender === 'female'
      ? 'soft_oval'
      : 'natural_oval'
    : normalizeFaceShape(opts.faceShape, gender);
  const clothesColor = npcPreset
    ? npcPreset.clothesColor
    : opts.clothesColor || (gender === 'female' ? '#2e6f5e' : '#2f528f');
  const irisColor = npcPreset
    ? npcPreset.irisColor
    : opts.irisColor || (gender === 'female' ? '#3d2a20' : '#2b3442');
  const build: CharacterBuildPreset = npcPreset?.build || opts.build || 'standard';
  const hideBaseSkirt = Boolean(opts.hideBaseSkirt);
  const hideBaseBoots = Boolean(opts.hideBaseBoots);
  const isBlinking = Boolean(opts.isBlinking);

  const m = getCharacterPoseMetrics(gender, opts.frameIndex, build);
  const outline = 'rgba(26, 18, 14, 0.88)';
  const skinHighlight = shadeHexColor(skinColor, 0.18);
  const skinShadow = shadeHexColor(skinColor, -0.2);
  const skinDeepShadow = shadeHexColor(skinColor, -0.34);
  const hairHighlight = shadeHexColor(hairColor, 0.25);
  const hairShadow = shadeHexColor(hairColor, -0.28);
  const clothLight = shadeHexColor(clothesColor, 0.22);
  const clothDark = shadeHexColor(clothesColor, -0.28);

  const pantsColor =
    role === 'elder'
      ? '#163834'
      : role === 'clerk'
      ? '#1d2939'
      : role === 'farmer'
      ? '#21407a'
      : role === 'merchant'
      ? '#2e244d'
      : role === 'blacksmith'
      ? '#29221e'
      : '#2e394a';
  const pantsShadow = shadeHexColor(pantsColor, -0.28);
  const bootColor =
    role === 'blacksmith'
      ? '#3a1e12'
      : role === 'florist'
      ? '#6b3e2e'
      : '#55301a';
  const bootLight = shadeHexColor(bootColor, 0.22);
  const bootSole = '#1a110c';

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // --- HELPER: ARTICULATED LEG + BOOT ---
  const drawArticulatedBoot = (
    footX: number,
    footY: number,
    w: number,
    h: number,
    shaded: boolean,
    toeDir: -1 | 0 | 1
  ) => {
    if (hideBaseBoots) {
      // Clean socked foot cap when external shoes layer is equipped so base boots never poke out
      const fw = Math.max(2.6, w * 0.86);
      const fh = 2.4;
      const fx = footX - fw / 2 + toeDir * 0.3;
      const fy = footY - fh;
      ctx.save();
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.roundRect(fx - 0.3, fy - 0.25, fw + 0.6, fh + 0.45, 0.85);
      ctx.fill();
      ctx.fillStyle = shaded ? skinShadow : skinColor;
      ctx.beginPath();
      ctx.roundRect(fx, fy, fw, fh, 0.65);
      ctx.fill();
      ctx.restore();
      return;
    }
    const bx = footX - w / 2 + toeDir * 0.45;
    const by = footY - h;
    ctx.save();
    // Subtle dark silhouette edge
    ctx.fillStyle = outline;
    ctx.beginPath();
    ctx.roundRect(bx - 0.45, by - 0.35, w + 0.9, h + 0.7, [1.0, 1.0, 1.4, 1.4]);
    ctx.fill();

    // Boot shaft
    const bg = ctx.createLinearGradient(bx, by, bx + w, by + h);
    bg.addColorStop(0, shaded ? shadeHexColor(bootColor, -0.15) : bootLight);
    bg.addColorStop(0.55, shaded ? shadeHexColor(bootColor, -0.24) : bootColor);
    bg.addColorStop(1, shadeHexColor(bootColor, -0.35));
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, h - 0.85, [0.8, 0.8, 1.1, 1.1]);
    ctx.fill();

    // Ankle cuff & subtle lace seam
    ctx.fillStyle = shadeHexColor(bootColor, 0.14);
    ctx.fillRect(bx + 0.25, by + 0.2, w - 0.5, 0.85);
    if (!shaded) {
      ctx.fillStyle = 'rgba(255, 248, 235, 0.22)';
      ctx.fillRect(bx + w * 0.34, by + 1.4, w * 0.3, 0.38);
      ctx.fillRect(bx + w * 0.34, by + 2.2, w * 0.3, 0.38);
    }

    // Sculpted rubber/leather sole
    ctx.fillStyle = bootSole;
    ctx.beginPath();
    ctx.roundRect(bx - 0.2, footY - 1.1, w + 0.4, 1.15, [0.3, 0.3, 0.9, 0.9]);
    ctx.fill();
    ctx.restore();
  };

  const drawFrontBackLegs = () => {
    const legTopW = gender === 'female' ? 3.25 : build === 'sturdy' ? 3.9 : 3.55;
    const calfW = gender === 'female' ? 2.55 : 2.95;

    if (m.isSeated) {
      // Seated thighs + bent calves
      for (const [fx, fy, side] of [
        [m.leftFootX, m.leftFootY, -1],
        [m.rightFootX, m.rightFootY, 1],
      ] as const) {
        const hipAnchor = m.centerX + side * (m.hipHalfW * 0.48);
        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.roundRect(hipAnchor - legTopW / 2 - 0.4, m.hipY - 0.6, legTopW + 0.8, 7.6, 1.6);
        ctx.fill();
        const lg = ctx.createLinearGradient(hipAnchor - 2, m.hipY, hipAnchor + 2, m.hipY + 7);
        lg.addColorStop(0, pantsColor);
        lg.addColorStop(1, pantsShadow);
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.roundRect(hipAnchor - legTopW / 2, m.hipY - 0.2, legTopW, 7.0, 1.3);
        ctx.fill();
        drawArticulatedBoot(fx, fy, calfW + 0.75, 4.3, false, 0);
      }
      return;
    }

    // Standing / Walking articulated thigh + knee + calf
    for (const [fx, fy, lift, side] of [
      [m.leftFootX, m.leftFootY, m.leftFootLift, -1],
      [m.rightFootX, m.rightFootY, m.rightFootLift, 1],
    ] as const) {
      const hipAnchor = m.centerX + side * (m.hipHalfW * 0.46);
      const shaded = lift > 0.1;
      const bootTopY = fy - 4.7;
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.moveTo(hipAnchor - legTopW / 2 - 0.45, m.crotchY - 0.4);
      ctx.lineTo(hipAnchor + legTopW / 2 + 0.45, m.crotchY - 0.4);
      ctx.lineTo(fx + calfW / 2 + 0.45, bootTopY + 0.8);
      ctx.lineTo(fx - calfW / 2 - 0.45, bootTopY + 0.8);
      ctx.closePath();
      ctx.fill();

      const legGrad = ctx.createLinearGradient(hipAnchor - 2, m.crotchY, fx + 2, bootTopY);
      legGrad.addColorStop(0, shaded ? pantsShadow : shadeHexColor(pantsColor, 0.12));
      legGrad.addColorStop(0.55, shaded ? pantsShadow : pantsColor);
      legGrad.addColorStop(1, pantsShadow);
      ctx.fillStyle = legGrad;
      ctx.beginPath();
      ctx.moveTo(hipAnchor - legTopW / 2, m.crotchY - 0.1);
      ctx.lineTo(hipAnchor + legTopW / 2, m.crotchY - 0.1);
      ctx.lineTo(fx + calfW / 2, bootTopY + 0.5);
      ctx.lineTo(fx - calfW / 2, bootTopY + 0.5);
      ctx.closePath();
      ctx.fill();

      // Subtle knee shading crease
      if (!shaded) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.fillRect(fx - 0.9, m.kneeY, 1.8, 0.65);
      }

      drawArticulatedBoot(fx, fy, calfW + 0.8, 4.9, shaded, 0);
    }
  };

  const drawSideLegs = (facingLeft: boolean) => {
    const dirSign: -1 | 1 = facingLeft ? -1 : 1;
    const thighW = gender === 'female' ? 3.5 : 3.9;
    const backFx = facingLeft ? m.rightFootX : m.leftFootX;
    const backFy = facingLeft ? m.rightFootY : m.leftFootY;
    const frontFx = facingLeft ? m.leftFootX : m.rightFootX;
    const frontFy = facingLeft ? m.leftFootY : m.rightFootY;

    const drawSingleSideLeg = (fx: number, fy: number, shaded: boolean) => {
      const bootH = m.isSeated ? 4.2 : 4.8;
      const bootTopY = fy - bootH;
      const hipX = m.centerX - dirSign * 0.4;
      const kneeX = m.isSeated ? fx + dirSign * 1.8 : (hipX + fx) * 0.5 + dirSign * 0.45;
      const kneeY = m.isSeated ? m.hipY + 2.5 : m.kneeY;

      ctx.strokeStyle = outline;
      ctx.lineWidth = thighW + 0.95;
      ctx.beginPath();
      ctx.moveTo(hipX, m.hipY - 0.3);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(fx, bootTopY + 0.5);
      ctx.stroke();

      ctx.strokeStyle = shaded ? pantsShadow : pantsColor;
      ctx.lineWidth = thighW;
      ctx.beginPath();
      ctx.moveTo(hipX, m.hipY - 0.3);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(fx, bootTopY + 0.5);
      ctx.stroke();

      drawArticulatedBoot(fx, fy, 3.9, bootH, shaded, dirSign);
    };

    if (m.isStride || m.isSeated) {
      drawSingleSideLeg(backFx, backFy, true);
    }
    drawSingleSideLeg(frontFx, frontFy, false);
  };

  if (m.dirIndex === 0 || m.dirIndex === 3) {
    drawFrontBackLegs();
  } else {
    drawSideLegs(m.dirIndex === 1);
  }

  // --- HELPER: ARTICULATED ARM + ELBOW + HAND ---
  const drawArticulatedArm = (
    shoulderX: number,
    shoulderY: number,
    handX: number,
    handY: number,
    sleeveRatio: number,
    shaded: boolean
  ) => {
    const elbowX = (shoulderX + handX) * 0.5 + (handX >= m.centerX ? 0.4 : -0.4);
    const elbowY = (shoulderY + handY) * 0.5 - 0.2;
    const armW = m.armThickness;

    ctx.save();
    // Outer arm outline
    ctx.strokeStyle = outline;
    ctx.lineWidth = armW + 0.9;
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(handX, handY);
    ctx.stroke();

    // Bare forearm / skin base
    ctx.strokeStyle = shaded ? skinShadow : skinColor;
    ctx.lineWidth = armW;
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(handX, handY);
    ctx.stroke();

    // Sleeve segment
    if (sleeveRatio > 0) {
      const sx = shoulderX + (handX - shoulderX) * sleeveRatio;
      const sy = shoulderY + (handY - shoulderY) * sleeveRatio;
      const sleeveMidX = sleeveRatio > 0.5 ? elbowX : (shoulderX + sx) * 0.5;
      const sleeveMidY = sleeveRatio > 0.5 ? elbowY : (shoulderY + sy) * 0.5;

      // Soft rounded deltoid shoulder cap merging sleeve seamlessly into torso
      ctx.fillStyle = shaded ? clothDark : clothLight;
      ctx.beginPath();
      ctx.arc(shoulderX, shoulderY + 0.15, (armW + 0.7) * 0.52, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = shaded ? clothDark : clothesColor;
      ctx.lineWidth = armW + 0.25;
      ctx.beginPath();
      ctx.moveTo(shoulderX, shoulderY);
      ctx.lineTo(sleeveMidX, sleeveMidY);
      ctx.lineTo(sx, sy);
      ctx.stroke();

      // Sleeve cuff fold
      ctx.fillStyle = shadeHexColor(clothesColor, 0.25);
      ctx.beginPath();
      ctx.arc(sx, sy, (armW + 0.35) * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // Articulated sculpted hand
    ctx.fillStyle = outline;
    ctx.beginPath();
    ctx.arc(handX, handY + 0.2, armW * 0.52 + 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shaded ? skinShadow : skinHighlight;
    ctx.beginPath();
    ctx.arc(handX, handY + 0.2, armW * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Back arm behind torso for side views
  const sleeveRatio =
    role === 'blacksmith' || role === 'west_merchant' ? 0.36 : gender === 'female' ? 0.68 : 0.78;
  if (m.dirIndex === 1) {
    drawArticulatedArm(
      m.centerX - 0.6,
      m.shoulderY + 0.8,
      m.centerX - 1.2 - m.sideArmSwing * 0.7,
      m.shoulderY + m.armLength - 0.3,
      sleeveRatio,
      true
    );
  } else if (m.dirIndex === 2) {
    drawArticulatedArm(
      m.centerX + 0.6,
      m.shoulderY + 0.8,
      m.centerX + 1.2 - m.sideArmSwing * 0.7,
      m.shoulderY + m.armLength - 0.3,
      sleeveRatio,
      true
    );
  }

  // --- 2. TAILORED HUMAN TORSO (SLOPED SHOULDERS, WAIST TAPER & HIPS) ---
  const drawTorsoShape = (extraPad = 0) => {
    const sW = (m.dirIndex === 1 || m.dirIndex === 2 ? m.shoulderHalfW * 0.62 : m.shoulderHalfW) + extraPad;
    const wW = (m.dirIndex === 1 || m.dirIndex === 2 ? m.waistHalfW * 0.64 : m.waistHalfW) + extraPad;
    const hW = (m.dirIndex === 1 || m.dirIndex === 2 ? m.hipHalfW * 0.64 : m.hipHalfW) + extraPad;
    const cx = m.centerX;

    ctx.beginPath();
    ctx.moveTo(cx - m.neckW * 0.6, m.shoulderY - 0.7 - extraPad * 0.5);
    ctx.quadraticCurveTo(cx - sW * 0.75, m.shoulderY - 0.25, cx - sW, m.shoulderY + 1.15);
    ctx.quadraticCurveTo(cx - wW * 1.05, m.waistY, cx - hW, m.hipY + 0.8 + extraPad * 0.5);
    ctx.lineTo(cx + hW, m.hipY + 0.8 + extraPad * 0.5);
    ctx.quadraticCurveTo(cx + wW * 1.05, m.waistY, cx + sW, m.shoulderY + 1.15);
    ctx.quadraticCurveTo(cx + sW * 0.75, m.shoulderY - 0.25, cx + m.neckW * 0.6, m.shoulderY - 0.7 - extraPad * 0.5);
    ctx.closePath();
  };

  ctx.fillStyle = outline;
  drawTorsoShape(0.65);
  ctx.fill();

  const torsoGrad = ctx.createLinearGradient(
    m.centerX - m.shoulderHalfW,
    m.shoulderY,
    m.centerX + m.shoulderHalfW,
    m.hipY + 1
  );
  torsoGrad.addColorStop(0, clothLight);
  torsoGrad.addColorStop(0.55, clothesColor);
  torsoGrad.addColorStop(1, clothDark);
  ctx.fillStyle = torsoGrad;
  drawTorsoShape(0);
  ctx.fill();

  // Soft chest/waist fabric drape fold lines
  ctx.strokeStyle = 'rgba(20, 14, 10, 0.22)';
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.moveTo(m.centerX - 1.5, m.waistY - 1.2);
  ctx.quadraticCurveTo(m.centerX - 0.8, m.waistY + 0.5, m.centerX - 1.2, m.hipY - 0.6);
  ctx.moveTo(m.centerX + 1.5, m.waistY - 1.2);
  ctx.quadraticCurveTo(m.centerX + 0.8, m.waistY + 0.5, m.centerX + 1.2, m.hipY - 0.6);
  ctx.stroke();

  // Female skirt / pleated tunic hem vs Male tailored jacket hem
  if (gender === 'female' && role !== 'blacksmith' && !hideBaseSkirt) {
    const skirtColor =
      role === 'florist'
        ? '#9d3258'
        : role === 'baker'
        ? '#9f3f2a'
        : role === 'settler'
        ? '#1f4f4f'
        : role === 'countryside_vendor'
        ? '#264d3e'
        : shadeHexColor(clothesColor, -0.15);
    const skW = m.dirIndex === 1 || m.dirIndex === 2 ? m.hipHalfW * 0.72 : m.hipHalfW + 1.05;
    const skirtBottom = m.isSeated ? m.hipY + 2.8 : m.hipY + 4.3;

    ctx.fillStyle = outline;
    ctx.beginPath();
    ctx.moveTo(m.centerX - skW * 0.86 - 0.5, m.hipY - 0.4);
    ctx.lineTo(m.centerX + skW * 0.86 + 0.5, m.hipY - 0.4);
    ctx.lineTo(m.centerX + skW + 0.55, skirtBottom + 0.5);
    ctx.quadraticCurveTo(m.centerX, skirtBottom + 1.2, m.centerX - skW - 0.55, skirtBottom + 0.5);
    ctx.closePath();
    ctx.fill();

    const sg = ctx.createLinearGradient(m.centerX - skW, m.hipY, m.centerX + skW, skirtBottom);
    sg.addColorStop(0, shadeHexColor(skirtColor, 0.16));
    sg.addColorStop(1, shadeHexColor(skirtColor, -0.25));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(m.centerX - skW * 0.86, m.hipY - 0.2);
    ctx.lineTo(m.centerX + skW * 0.86, m.hipY - 0.2);
    ctx.lineTo(m.centerX + skW, skirtBottom);
    ctx.quadraticCurveTo(m.centerX, skirtBottom + 0.75, m.centerX - skW, skirtBottom);
    ctx.closePath();
    ctx.fill();

    // Soft pleat lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 0.5;
    for (const px of [-2.4, 0, 2.4]) {
      ctx.beginPath();
      ctx.moveTo(m.centerX + px * 0.7, m.hipY + 0.4);
      ctx.lineTo(m.centerX + px, skirtBottom - 0.3);
      ctx.stroke();
    }
  }

  // --- ROLE & STARTER ATTIRE DETAILS ---
  const tw = m.dirIndex === 1 || m.dirIndex === 2 ? m.waistHalfW * 1.15 : m.waistHalfW * 2;
  const txLeft = m.centerX - tw / 2;

  if (npcPreset?.prop === 'overalls') {
    // Farmer Thomas denim bib overalls
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(txLeft + 0.8, m.shoulderY + 0.4, 1.5, 4.4);
    ctx.fillRect(txLeft + tw - 2.3, m.shoulderY + 0.4, 1.5, 4.4);
    ctx.beginPath();
    ctx.roundRect(txLeft + 0.4, m.shoulderY + 3.6, tw - 0.8, 6.2, 1.0);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(txLeft + 1.0, m.shoulderY + 3.7, 0.9, 0.9);
    ctx.fillRect(txLeft + tw - 1.9, m.shoulderY + 3.7, 0.9, 0.9);
  } else if (npcPreset?.prop === 'apron_smith') {
    // Blacksmith rugged leather forge apron & iron buckle
    ctx.fillStyle = '#3e1f0d';
    ctx.beginPath();
    ctx.roundRect(txLeft + 0.8, m.shoulderY + 2.0, tw - 1.6, 8.6, 1.2);
    ctx.fill();
    ctx.fillStyle = '#5a2d14';
    ctx.fillRect(txLeft + 1.3, m.shoulderY + 2.4, tw - 2.6, 3.2);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(m.centerX - 1.1, m.waistY + 0.4, 2.2, 1.3);
  } else if (
    npcPreset?.prop === 'apron_baker' ||
    npcPreset?.prop === 'apron_grocer' ||
    npcPreset?.prop === 'apron_florist' ||
    npcPreset?.prop === 'basket_apron'
  ) {
    const apColor =
      npcPreset.prop === 'apron_grocer'
        ? '#f0fdf4'
        : npcPreset.prop === 'apron_florist'
        ? '#fff1f2'
        : '#fffbeb';
    ctx.fillStyle = apColor;
    ctx.beginPath();
    ctx.roundRect(txLeft + 0.8, m.shoulderY + 3.0, tw - 1.6, 8.2, 1.1);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 90, 60, 0.25)';
    ctx.lineWidth = 0.5;
    ctx.stroke();
    ctx.fillStyle = npcPreset.accentColor;
    ctx.fillRect(txLeft + 0.7, m.waistY - 0.3, tw - 1.4, 1.2);
    if (npcPreset.prop === 'apron_florist' && m.dirIndex === 0) {
      // Rose emblem pocket
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.arc(m.centerX, m.waistY + 2.6, 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (role === 'elder') {
    // Village Elder gold-trimmed vest stole & pocket watch chain
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(m.centerX - 1.1, m.shoulderY + 0.4, 2.2, 9.2);
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.arc(m.centerX + 1.8, m.waistY + 0.8, 1.5, 0.2, Math.PI * 0.95);
    ctx.stroke();
  } else if (role === 'clerk') {
    // Town Clerk civic waistcoat, crisp tie & silver lapel badge
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(m.centerX - 1.6, m.shoulderY + 0.3);
    ctx.lineTo(m.centerX, m.shoulderY + 4.0);
    ctx.lineTo(m.centerX + 1.6, m.shoulderY + 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(m.centerX - 0.45, m.shoulderY + 1.2, 0.9, 3.0);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(m.centerX + 2.1, m.shoulderY + 2.8, 0.65, 0, Math.PI * 2);
    ctx.fill();
  } else if (npcPreset?.prop === 'satchel_merchant') {
    // Merchant waistcoat & diagonal leather satchel strap
    if (m.dirIndex === 0) {
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(m.centerX - 1.2, m.shoulderY + 0.5, 2.4, 5.5);
    }
    ctx.strokeStyle = '#5a2d14';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(m.centerX - m.shoulderHalfW * 0.55, m.shoulderY + 0.4);
    ctx.lineTo(m.centerX + m.hipHalfW * 0.65, m.hipY - 0.4);
    ctx.stroke();
  } else if (npcPreset?.prop === 'shawl_inn' || npcPreset?.prop === 'shawl_market') {
    // Layered woven shawl draped over shoulders
    ctx.fillStyle = npcPreset.accentColor;
    ctx.beginPath();
    ctx.moveTo(m.centerX - m.shoulderHalfW * 0.85, m.shoulderY + 0.3);
    ctx.quadraticCurveTo(m.centerX, m.shoulderY + 4.2, m.centerX + m.shoulderHalfW * 0.85, m.shoulderY + 0.3);
    ctx.lineTo(m.centerX + m.shoulderHalfW * 0.65, m.shoulderY + 1.9);
    ctx.quadraticCurveTo(m.centerX, m.shoulderY + 5.2, m.centerX - m.shoulderHalfW * 0.65, m.shoulderY + 1.9);
    ctx.closePath();
    ctx.fill();
  } else {
    // Player natural countryside starter outfit: tailored V-collar, linen shirt insert, leather belt
    if (m.dirIndex === 0) {
      ctx.fillStyle = gender === 'female' ? '#fdf6ee' : '#f1f5f9';
      ctx.beginPath();
      ctx.moveTo(m.centerX - 1.9, m.shoulderY + 0.1);
      ctx.lineTo(m.centerX, m.shoulderY + 3.4);
      ctx.lineTo(m.centerX + 1.9, m.shoulderY + 0.1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(20, 14, 10, 0.25)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(m.centerX, m.shoulderY + 3.3);
    ctx.lineTo(m.centerX, m.waistY + 0.8);
    ctx.stroke();
  }

  // Natural leather belt + brass clasp on standard builds (skip over robes/aprons with own sashes)
  if (role !== 'elder' && !npcPreset?.prop?.startsWith('apron_') && npcPreset?.prop !== 'overalls') {
    const bw = m.dirIndex === 1 || m.dirIndex === 2 ? m.waistHalfW * 1.28 : m.waistHalfW * 2.02;
    ctx.fillStyle = '#4e2712';
    ctx.fillRect(m.centerX - bw / 2, m.waistY + 0.2, bw, 1.55);
    if (m.dirIndex !== 3) {
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.roundRect(m.centerX - 1.0, m.waistY + 0.05, 2.0, 1.85, 0.4);
      ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.fillRect(m.centerX - 0.45, m.waistY + 0.45, 0.9, 1.05);
    }
  }

  // --- NECK & COLLARBONE SHADOW ---
  ctx.fillStyle = outline;
  ctx.beginPath();
  ctx.roundRect(m.centerX - m.neckW / 2 - 0.45, m.neckTopY - 0.2, m.neckW + 0.9, m.shoulderY - m.neckTopY + 1.4, 1.1);
  ctx.fill();
  const neckGrad = ctx.createLinearGradient(m.centerX, m.neckTopY, m.centerX, m.shoulderY + 1.0);
  neckGrad.addColorStop(0, skinDeepShadow);
  neckGrad.addColorStop(0.55, skinShadow);
  neckGrad.addColorStop(1, skinColor);
  ctx.fillStyle = neckGrad;
  ctx.beginPath();
  ctx.roundRect(m.centerX - m.neckW / 2, m.neckTopY, m.neckW, m.shoulderY - m.neckTopY + 1.0, 0.9);
  ctx.fill();

  // --- FRONT/SIDE NEAR ARMS ---
  if (m.dirIndex === 0 || m.dirIndex === 3) {
    const leftShX = m.centerX - m.shoulderHalfW + 0.45;
    const rightShX = m.centerX + m.shoulderHalfW - 0.45;
    const armOutX = m.isSeated ? -0.4 : 0.85;
    drawArticulatedArm(
      leftShX,
      m.shoulderY + 1.0,
      leftShX - armOutX,
      m.shoulderY + m.armLength + m.leftArmSwing * 0.65,
      sleeveRatio,
      false
    );
    drawArticulatedArm(
      rightShX,
      m.shoulderY + 1.0,
      rightShX + armOutX,
      m.shoulderY + m.armLength + m.rightArmSwing * 0.65,
      sleeveRatio,
      false
    );
  } else if (m.dirIndex === 1) {
    drawArticulatedArm(
      m.centerX + 0.8,
      m.shoulderY + 1.0,
      m.centerX + 0.3 + m.sideArmSwing,
      m.shoulderY + m.armLength + 0.1,
      sleeveRatio,
      false
    );
  } else {
    drawArticulatedArm(
      m.centerX - 0.8,
      m.shoulderY + 1.0,
      m.centerX - 0.3 + m.sideArmSwing,
      m.shoulderY + m.armLength + 0.1,
      sleeveRatio,
      false
    );
  }

  // NPC Handheld Signature Props (Elder walking staff, Clerk town scroll)
  if (npcPreset?.prop === 'staff' && m.dirIndex !== 3) {
    const stX = m.dirIndex === 1 ? m.centerX - 5.2 : m.centerX + m.shoulderHalfW + 1.8;
    ctx.fillStyle = outline;
    ctx.fillRect(stX - 0.75, m.headBottomY + 0.6, 1.5, m.groundY - m.headBottomY - 0.4);
    ctx.fillStyle = '#6b3e1b';
    ctx.fillRect(stX - 0.45, m.headBottomY + 0.8, 0.9, m.groundY - m.headBottomY - 0.8);
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(stX, m.headBottomY + 0.6, 0.95, 0, Math.PI * 2);
    ctx.fill();
  } else if (npcPreset?.prop === 'scroll' && m.dirIndex === 0) {
    const scX = m.centerX + m.shoulderHalfW + 0.6;
    const scY = m.waistY + 1.5;
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.roundRect(scX - 0.9, scY - 2.4, 1.8, 4.8, 0.6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(scX - 0.9, scY - 0.3, 1.8, 0.7);
  }

  // --- 3. SCULPTED SEMI-REALISTIC HEAD, JAWLINE & EARS ---
  const shapeWidthMul =
    faceShape === 'gentle_round'
      ? 1.07
      : faceShape === 'refined_slim' || faceShape === 'natural_slim'
      ? 0.93
      : faceShape === 'delicate_heart'
      ? 1.02
      : 1.0;
  const hw = (m.dirIndex === 1 || m.dirIndex === 2 ? m.headW * 0.92 : m.headW) * shapeWidthMul;
  const hh =
    faceShape === 'natural_slim' || faceShape === 'refined_slim'
      ? m.headH + 0.25
      : faceShape === 'gentle_round'
      ? m.headH - 0.15
      : m.headH;
  const hCx = m.headCx;
  const hTop = m.headTopY;
  const hMidY = hTop + hh * 0.46;
  const hBot = hTop + hh;

  const traceHeadContour = (pad = 0) => {
    const rW = hw / 2 + pad;
    const cheekFactor =
      faceShape === 'gentle_round'
        ? 1.03
        : faceShape === 'delicate_heart'
        ? 1.01
        : faceShape === 'refined_slim' || faceShape === 'natural_slim'
        ? 0.94
        : 0.98;
    const jawFactor =
      faceShape === 'sculpted_jaw'
        ? 0.87
        : faceShape === 'gentle_round'
        ? 0.84
        : faceShape === 'delicate_heart'
        ? 0.71
        : faceShape === 'natural_slim' || faceShape === 'refined_slim'
        ? 0.73
        : 0.78;
    const chinFactor =
      faceShape === 'delicate_heart'
        ? 0.28
        : faceShape === 'natural_slim' || faceShape === 'refined_slim'
        ? 0.34
        : faceShape === 'sculpted_jaw'
        ? 0.54
        : faceShape === 'gentle_round'
        ? 0.52
        : gender === 'female'
        ? 0.36
        : 0.48;
    const cheekY = hTop + hh * 0.56;
    const jawY = hTop + hh * (faceShape === 'sculpted_jaw' ? 0.83 : 0.81);
    const chinW = rW * chinFactor;
    ctx.beginPath();
    // Rounded natural cranium
    ctx.moveTo(hCx - rW, hMidY);
    ctx.bezierCurveTo(
      hCx - rW,
      hTop - pad * 0.4,
      hCx + rW,
      hTop - pad * 0.4,
      hCx + rW,
      hMidY
    );
    // Cheekbone -> sculpted jaw -> natural chin
    ctx.bezierCurveTo(
      hCx + rW * cheekFactor,
      cheekY,
      hCx + rW * jawFactor,
      jawY,
      hCx + chinW,
      hBot - 0.25 + pad * 0.6
    );
    ctx.quadraticCurveTo(
      hCx,
      hBot + (faceShape === 'delicate_heart' ? 0.75 : 0.55) + pad * 0.75,
      hCx - chinW,
      hBot - 0.25 + pad * 0.6
    );
    ctx.bezierCurveTo(
      hCx - rW * jawFactor,
      jawY,
      hCx - rW * cheekFactor,
      cheekY,
      hCx - rW,
      hMidY
    );
    ctx.closePath();
  };

  // Sculpted ears
  const earY = hTop + hh * 0.52;
  const drawEar = (ex: number, ey: number) => {
    ctx.fillStyle = outline;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 0.95, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skinShadow;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 0.68, 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skinDeepShadow;
    ctx.beginPath();
    ctx.ellipse(ex, ey + 0.1, 0.28, 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  if (m.dirIndex === 0) {
    drawEar(hCx - hw / 2 - 0.22, earY);
    drawEar(hCx + hw / 2 + 0.22, earY);
  } else if (m.dirIndex === 1) {
    drawEar(hCx + 1.35, earY);
  } else if (m.dirIndex === 2) {
    drawEar(hCx - 1.35, earY);
  }

  // Head silhouette & directional skin shading
  ctx.fillStyle = outline;
  traceHeadContour(0.55);
  ctx.fill();

  const faceGrad = ctx.createRadialGradient(
    hCx - hw * 0.18,
    hTop + hh * 0.34,
    0.8,
    hCx,
    hTop + hh * 0.55,
    hw * 0.78
  );
  faceGrad.addColorStop(0, skinHighlight);
  faceGrad.addColorStop(0.58, skinColor);
  faceGrad.addColorStop(1, skinShadow);
  ctx.fillStyle = faceGrad;
  traceHeadContour(0);
  ctx.fill();

  // --- EXPRESSIVE SEMI-REALISTIC FACIAL FEATURES ---
  const drawCheekBlush = (bx: number, by: number, rx: number, ry: number, alpha: number) => {
    const blushGrad = ctx.createRadialGradient(bx, by, 0.1, bx, by, rx);
    blushGrad.addColorStop(0, gender === 'female' ? `rgba(232, 96, 108, ${alpha})` : `rgba(218, 114, 86, ${alpha})`);
    blushGrad.addColorStop(1, 'rgba(232, 96, 108, 0)');
    ctx.fillStyle = blushGrad;
    ctx.beginPath();
    ctx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  const drawAlmondEye = (ex: number, ey: number, ew: number, eh: number, dirBias: -1 | 0 | 1) => {
    if (isBlinking) {
      // Natural warm closed-eye blink arc with delicate outer lash curve
      ctx.strokeStyle = '#241813';
      ctx.lineWidth = gender === 'female' ? 0.68 : 0.58;
      ctx.beginPath();
      ctx.moveTo(ex - ew * 0.82, ey + 0.06);
      ctx.quadraticCurveTo(ex, ey + eh * 0.42, ex + ew * 0.82, ey + 0.04);
      ctx.stroke();
      if (gender === 'female') {
        const outerSide = dirBias === 0 ? (ex < hCx ? -1 : 1) : dirBias;
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.moveTo(ex + outerSide * ew * 0.72, ey + 0.08);
        ctx.lineTo(ex + outerSide * ew * 1.02, ey - 0.18);
        ctx.stroke();
      }
      return;
    }

    // Soft upper eyelid crease shadow
    ctx.strokeStyle = skinDeepShadow;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 0.38;
    ctx.beginPath();
    ctx.moveTo(ex - ew * 0.82, ey - eh * 0.66);
    ctx.quadraticCurveTo(ex, ey - eh * 1.12, ex + ew * 0.82, ey - eh * 0.58);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Luminous almond sclera
    ctx.fillStyle = '#fefcf9';
    ctx.beginPath();
    ctx.moveTo(ex - ew * 0.82, ey + 0.02);
    ctx.quadraticCurveTo(ex, ey - eh * 0.88, ex + ew * 0.82, ey + 0.02);
    ctx.quadraticCurveTo(ex, ey + eh * 0.76, ex - ew * 0.82, ey + 0.02);
    ctx.closePath();
    ctx.fill();

    // Rich shaded iris gradient + deep pupil + double sparkle catchlights
    const ix = ex + dirBias * 0.15;
    const iy = ey - 0.03;
    const irisR = Math.min(ew, eh) * 0.6;
    const irisGrad = ctx.createLinearGradient(ix, iy - irisR, ix, iy + irisR);
    irisGrad.addColorStop(0, shadeHexColor(irisColor, -0.35));
    irisGrad.addColorStop(0.55, irisColor);
    irisGrad.addColorStop(1, shadeHexColor(irisColor, 0.42));
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#120d0b';
    ctx.beginPath();
    ctx.arc(ix, iy - 0.02, irisR * 0.52, 0, Math.PI * 2);
    ctx.fill();

    // Primary sparkle catchlight (upper-left)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ix - irisR * 0.34, iy - irisR * 0.34, Math.max(0.22, irisR * 0.3), 0, Math.PI * 2);
    ctx.fill();
    // Secondary warm bounce catchlight (lower-right)
    ctx.fillStyle = 'rgba(255, 252, 240, 0.78)';
    ctx.beginPath();
    ctx.arc(ix + irisR * 0.3, iy + irisR * 0.3, Math.max(0.14, irisR * 0.16), 0, Math.PI * 2);
    ctx.fill();

    // Upper lash line (graceful curved arch with soft wing on female)
    ctx.strokeStyle = '#1b120e';
    ctx.lineWidth = gender === 'female' ? 0.7 : 0.56;
    ctx.beginPath();
    ctx.moveTo(ex - ew * 0.85, ey + 0.06);
    ctx.quadraticCurveTo(ex, ey - eh * 0.9, ex + ew * 0.85, ey + 0.04);
    ctx.stroke();
    if (gender === 'female') {
      const outerSide = dirBias === 0 ? (ex < hCx ? -1 : 1) : dirBias;
      ctx.lineWidth = 0.46;
      ctx.beginPath();
      ctx.moveTo(ex + outerSide * ew * 0.74, ey - 0.02);
      ctx.lineTo(ex + outerSide * ew * 1.04, ey - 0.34);
      ctx.stroke();
    }
  };

  if (m.dirIndex === 0) {
    const eyeY = hTop + hh * 0.49;
    const eyeSpan = hw * 0.225;
    const browY = eyeY - 1.32;

    // Soft radial warm cheek glow
    drawCheekBlush(hCx - hw * 0.285, eyeY + 1.48, 1.5, 0.82, gender === 'female' ? 0.34 : 0.22);
    drawCheekBlush(hCx + hw * 0.285, eyeY + 1.48, 1.5, 0.82, gender === 'female' ? 0.34 : 0.22);

    // Warm approachable curved eyebrows
    ctx.strokeStyle = npcPreset?.role === 'elder' ? '#94a3b8' : shadeHexColor(hairColor, -0.22);
    ctx.lineWidth = gender === 'female' ? 0.48 : 0.62;
    ctx.beginPath();
    ctx.moveTo(hCx - eyeSpan - 0.82, browY + 0.16);
    ctx.quadraticCurveTo(hCx - eyeSpan, browY - 0.32, hCx - eyeSpan + 0.82, browY + 0.08);
    ctx.moveTo(hCx + eyeSpan - 0.82, browY + 0.08);
    ctx.quadraticCurveTo(hCx + eyeSpan, browY - 0.32, hCx + eyeSpan + 0.82, browY + 0.16);
    ctx.stroke();

    drawAlmondEye(hCx - eyeSpan, eyeY, 1.28, 1.12, 0);
    drawAlmondEye(hCx + eyeSpan, eyeY, 1.28, 1.12, 0);

    // Clerk reading spectacles
    if (npcPreset?.glasses) {
      ctx.strokeStyle = '#d4af37';
      ctx.lineWidth = 0.48;
      ctx.beginPath();
      ctx.roundRect(hCx - eyeSpan - 1.15, eyeY - 0.95, 2.3, 1.8, 0.5);
      ctx.roundRect(hCx + eyeSpan - 1.15, eyeY - 0.95, 2.3, 1.8, 0.5);
      ctx.moveTo(hCx - eyeSpan + 1.15, eyeY - 0.1);
      ctx.lineTo(hCx + eyeSpan - 1.15, eyeY - 0.1);
      ctx.stroke();
    }

    // Soft natural nose shadow + tiny sunlit nose tip highlight
    ctx.strokeStyle = skinDeepShadow;
    ctx.globalAlpha = 0.52;
    ctx.lineWidth = 0.42;
    ctx.beginPath();
    ctx.moveTo(hCx + 0.12, eyeY + 0.45);
    ctx.quadraticCurveTo(hCx + 0.28, eyeY + 1.45, hCx - 0.2, eyeY + 1.65);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255, 248, 240, 0.38)';
    ctx.beginPath();
    ctx.ellipse(hCx - 0.04, eyeY + 1.38, 0.34, 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm friendly natural smile with tiny upturned corners & soft lower-lip sheen
    const mouthY = hTop + hh * 0.77;
    ctx.strokeStyle = gender === 'female' ? '#b34f5a' : '#854238';
    ctx.lineWidth = 0.56;
    ctx.beginPath();
    ctx.moveTo(hCx - 1.12, mouthY - 0.12);
    ctx.quadraticCurveTo(hCx, mouthY + 0.72, hCx + 1.12, mouthY - 0.12);
    ctx.stroke();
    // Subtle smile corner dimples
    ctx.fillStyle = 'rgba(130, 62, 52, 0.28)';
    ctx.beginPath();
    ctx.arc(hCx - 1.24, mouthY - 0.16, 0.18, 0, Math.PI * 2);
    ctx.arc(hCx + 1.24, mouthY - 0.16, 0.18, 0, Math.PI * 2);
    ctx.fill();
    if (gender === 'female') {
      ctx.fillStyle = 'rgba(232, 128, 134, 0.46)';
      ctx.beginPath();
      ctx.ellipse(hCx, mouthY + 0.48, 0.72, 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Facial hair presets (Elder, Blacksmith, Farmer, Merchant)
    if (npcPreset?.facialHair === 'beard_elder') {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(hCx - hw * 0.34, mouthY - 0.5);
      ctx.quadraticCurveTo(hCx, mouthY - 0.1, hCx + hw * 0.34, mouthY - 0.5);
      ctx.lineTo(hCx + hw * 0.22, hBot + 2.4);
      ctx.quadraticCurveTo(hCx, hBot + 3.2, hCx - hw * 0.22, hBot + 2.4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 0.45;
      ctx.stroke();
    } else if (npcPreset?.facialHair === 'beard_smith') {
      ctx.fillStyle = hairColor;
      ctx.beginPath();
      ctx.moveTo(hCx - hw * 0.38, mouthY - 0.5);
      ctx.quadraticCurveTo(hCx, mouthY + 0.3, hCx + hw * 0.38, mouthY - 0.5);
      ctx.quadraticCurveTo(hCx + hw * 0.32, hBot + 0.6, hCx, hBot + 0.8);
      ctx.quadraticCurveTo(hCx - hw * 0.32, hBot + 0.6, hCx - hw * 0.38, mouthY - 0.5);
      ctx.closePath();
      ctx.fill();
    } else if (npcPreset?.facialHair === 'mustache_farmer') {
      ctx.fillStyle = shadeHexColor(hairColor, 0.12);
      ctx.beginPath();
      ctx.moveTo(hCx, mouthY - 0.45);
      ctx.quadraticCurveTo(hCx - 1.3, mouthY - 0.75, hCx - 2.1, mouthY + 0.05);
      ctx.quadraticCurveTo(hCx - 0.9, mouthY + 0.1, hCx, mouthY - 0.1);
      ctx.quadraticCurveTo(hCx + 0.9, mouthY + 0.1, hCx + 2.1, mouthY + 0.05);
      ctx.quadraticCurveTo(hCx + 1.3, mouthY - 0.75, hCx, mouthY - 0.45);
      ctx.fill();
    } else if (npcPreset?.facialHair === 'goatee_merchant') {
      ctx.fillStyle = hairColor;
      ctx.beginPath();
      ctx.moveTo(hCx - 1.1, mouthY + 0.65);
      ctx.lineTo(hCx + 1.1, mouthY + 0.65);
      ctx.lineTo(hCx, hBot + 0.45);
      ctx.closePath();
      ctx.fill();
    }
  } else if (m.dirIndex === 1 || m.dirIndex === 2) {
    const faceDir: -1 | 1 = m.dirIndex === 1 ? -1 : 1;
    const eyeY = hTop + hh * 0.49;
    const eyeX = hCx + faceDir * (hw * 0.25);

    drawCheekBlush(eyeX - faceDir * 0.28, eyeY + 1.42, 1.25, 0.68, gender === 'female' ? 0.3 : 0.2);

    // Profile eyebrow + eye + sculpted nose profile
    ctx.strokeStyle = npcPreset?.role === 'elder' ? '#94a3b8' : shadeHexColor(hairColor, -0.22);
    ctx.lineWidth = gender === 'female' ? 0.46 : 0.6;
    ctx.beginPath();
    ctx.moveTo(eyeX - 0.75, eyeY - 1.18);
    ctx.quadraticCurveTo(eyeX, eyeY - 1.5, eyeX + 0.75, eyeY - 1.18);
    ctx.stroke();

    drawAlmondEye(eyeX, eyeY, 1.12, 1.06, faceDir);

    if (npcPreset?.glasses) {
      ctx.strokeStyle = '#d4af37';
      ctx.lineWidth = 0.46;
      ctx.beginPath();
      ctx.roundRect(eyeX - 1.05, eyeY - 0.9, 2.1, 1.75, 0.45);
      ctx.stroke();
    }

    // Soft nose profile peak
    ctx.fillStyle = skinColor;
    ctx.strokeStyle = skinDeepShadow;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 0.42;
    ctx.beginPath();
    ctx.moveTo(hCx + faceDir * (hw * 0.46), eyeY + 0.2);
    ctx.lineTo(hCx + faceDir * (hw * 0.56), eyeY + 1.45);
    ctx.lineTo(hCx + faceDir * (hw * 0.44), eyeY + 1.66);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Gentle side smile mouth profile
    const mouthY = hTop + hh * 0.77;
    ctx.strokeStyle = gender === 'female' ? '#b34f5a' : '#854238';
    ctx.lineWidth = 0.54;
    ctx.beginPath();
    ctx.moveTo(hCx + faceDir * (hw * 0.18), mouthY - 0.08);
    ctx.quadraticCurveTo(hCx + faceDir * (hw * 0.32), mouthY + 0.32, hCx + faceDir * (hw * 0.46), mouthY - 0.14);
    ctx.stroke();

    if (npcPreset?.facialHair === 'beard_elder') {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(hCx + faceDir * 0.8, mouthY - 0.2);
      ctx.lineTo(hCx + faceDir * 3.8, mouthY - 0.1);
      ctx.lineTo(hCx + faceDir * 2.5, hBot + 2.2);
      ctx.lineTo(hCx + faceDir * 0.6, hBot + 1.5);
      ctx.closePath();
      ctx.fill();
    } else if (npcPreset?.facialHair === 'beard_smith') {
      ctx.fillStyle = hairColor;
      ctx.beginPath();
      ctx.roundRect(
        faceDir < 0 ? hCx - hw * 0.45 : hCx + 0.4,
        mouthY - 0.2,
        hw * 0.4,
        2.1,
        0.7
      );
      ctx.fill();
    }
  }

  // --- 4. VOLUMETRIC LAYERED SEMI-REALISTIC HAIRSTYLES (12 DISTINCT SILHOUETTES) ---
  const drawHair = () => {
    const hairGrad = ctx.createLinearGradient(hCx, hTop - 2.0, hCx, hBot + 6.5);
    hairGrad.addColorStop(0, hairHighlight);
    hairGrad.addColorStop(0.45, hairColor);
    hairGrad.addColorStop(1, hairShadow);
    const ribbonColor = npcPreset?.accentColor || '#e11d48';

    ctx.fillStyle = hairGrad;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.54;

    if (m.dirIndex === 3) {
      // --- BACK VIEW (distinct silhouettes per style) ---
      ctx.beginPath();
      if (hairStyle === 'textured_quiff') {
        ctx.ellipse(hCx, hTop + hh * 0.34, hw * 0.56, hh * 0.54, 0, 0, Math.PI * 2);
      } else if (hairStyle === 'windswept_layers') {
        ctx.ellipse(hCx, hTop + hh * 0.4, hw * 0.62, hh * 0.5, 0, 0, Math.PI * 2);
      } else {
        ctx.ellipse(hCx, hTop + hh * 0.42, hw * 0.56, hh * 0.49, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();

      if (gender === 'female') {
        if (hairStyle === 'braided_crown') {
          for (const side of [-1, 1]) {
            const bx = hCx + side * 2.5;
            ctx.fillStyle = hairGrad;
            ctx.beginPath();
            ctx.moveTo(bx - 1.05, hTop + hh * 0.62);
            ctx.quadraticCurveTo(bx - 1.35, hBot + 1.8, bx - 0.72, hBot + 4.4);
            ctx.quadraticCurveTo(bx, hBot + 5.1, bx + 0.72, hBot + 4.4);
            ctx.quadraticCurveTo(bx + 1.35, hBot + 1.8, bx + 1.05, hTop + hh * 0.62);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            // Braid weave notches
            ctx.strokeStyle = hairShadow;
            ctx.lineWidth = 0.45;
            for (const oy of [0.2, 1.4, 2.6]) {
              ctx.beginPath();
              ctx.moveTo(bx - 0.7, hBot + oy);
              ctx.lineTo(bx + 0.7, hBot + oy + 0.45);
              ctx.stroke();
            }
            ctx.strokeStyle = outline;
            ctx.lineWidth = 0.54;
            ctx.fillStyle = ribbonColor;
            ctx.beginPath();
            ctx.roundRect(bx - 1.05, hBot + 3.0, 2.1, 0.95, 0.4);
            ctx.fill();
          }
        } else if (hairStyle === 'sleek_bob') {
          ctx.fillStyle = hairGrad;
          ctx.beginPath();
          ctx.moveTo(hCx - hw * 0.54, hTop + hh * 0.46);
          ctx.quadraticCurveTo(hCx - hw * 0.64, hBot - 0.2, hCx - hw * 0.42, hBot + 1.5);
          ctx.quadraticCurveTo(hCx, hBot + 1.9, hCx + hw * 0.42, hBot + 1.5);
          ctx.quadraticCurveTo(hCx + hw * 0.64, hBot - 0.2, hCx + hw * 0.54, hTop + hh * 0.46);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (hairStyle === 'high_ponytail') {
          ctx.fillStyle = ribbonColor;
          ctx.beginPath();
          ctx.roundRect(hCx - 1.3, hTop + 0.5, 2.6, 1.15, 0.5);
          ctx.fill();
          ctx.fillStyle = hairGrad;
          ctx.beginPath();
          ctx.moveTo(hCx - 1.3, hTop + 1.3);
          ctx.bezierCurveTo(hCx - 3.6, hTop + hh * 0.55, hCx - 3.1, hBot + 3.2, hCx - 1.4, hBot + 5.6);
          ctx.quadraticCurveTo(hCx, hBot + 6.4, hCx + 1.4, hBot + 5.6);
          ctx.bezierCurveTo(hCx + 3.1, hBot + 3.2, hCx + 3.6, hTop + hh * 0.55, hCx + 1.3, hTop + 1.3);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (hairStyle === 'long_silky_straight') {
          ctx.fillStyle = hairGrad;
          ctx.beginPath();
          ctx.moveTo(hCx - hw * 0.56, hTop + hh * 0.42);
          ctx.lineTo(hCx - hw * 0.6, hBot + 7.2);
          ctx.quadraticCurveTo(hCx, hBot + 7.6, hCx + hw * 0.6, hBot + 7.2);
          ctx.lineTo(hCx + hw * 0.56, hTop + hh * 0.42);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (hairStyle === 'layered_shoulder') {
          ctx.fillStyle = hairGrad;
          ctx.beginPath();
          ctx.moveTo(hCx - hw * 0.55, hTop + hh * 0.44);
          ctx.bezierCurveTo(hCx - hw * 0.58, hBot + 0.6, hCx - hw * 0.78, hBot + 2.2, hCx - hw * 0.64, hBot + 3.2);
          ctx.quadraticCurveTo(hCx - hw * 0.25, hBot + 2.5, hCx, hBot + 3.4);
          ctx.quadraticCurveTo(hCx + hw * 0.25, hBot + 2.5, hCx + hw * 0.64, hBot + 3.2);
          ctx.bezierCurveTo(hCx + hw * 0.78, hBot + 2.2, hCx + hw * 0.58, hBot + 0.6, hCx + hw * 0.55, hTop + hh * 0.44);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          // countryside_waves
          ctx.fillStyle = hairGrad;
          ctx.beginPath();
          ctx.moveTo(hCx - hw * 0.56, hTop + hh * 0.44);
          ctx.bezierCurveTo(hCx - hw * 0.76, hBot - 0.5, hCx - hw * 0.48, hBot + 2.4, hCx - hw * 0.68, hBot + 5.2);
          ctx.quadraticCurveTo(hCx, hBot + 6.4, hCx + hw * 0.68, hBot + 5.2);
          ctx.bezierCurveTo(hCx + hw * 0.48, hBot + 2.4, hCx + hw * 0.76, hBot - 0.5, hCx + hw * 0.56, hTop + hh * 0.44);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else {
        // Male back silhouettes
        if (hairStyle === 'wavy_medium') {
          ctx.fillStyle = hairGrad;
          ctx.beginPath();
          ctx.moveTo(hCx - hw * 0.55, hTop + hh * 0.46);
          ctx.quadraticCurveTo(hCx - hw * 0.68, hBot + 1.2, hCx - hw * 0.45, hBot + 2.8);
          ctx.quadraticCurveTo(hCx, hBot + 3.4, hCx + hw * 0.45, hBot + 2.8);
          ctx.quadraticCurveTo(hCx + hw * 0.68, hBot + 1.2, hCx + hw * 0.55, hTop + hh * 0.46);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (hairStyle === 'windswept_layers') {
          ctx.fillStyle = hairGrad;
          ctx.beginPath();
          ctx.moveTo(hCx - hw * 0.56, hTop + hh * 0.52);
          ctx.lineTo(hCx - hw * 0.72, hTop + hh * 0.72);
          ctx.lineTo(hCx - hw * 0.4, hBot - 0.2);
          ctx.lineTo(hCx, hBot + 0.6);
          ctx.lineTo(hCx + hw * 0.4, hBot - 0.2);
          ctx.lineTo(hCx + hw * 0.72, hTop + hh * 0.72);
          ctx.lineTo(hCx + hw * 0.56, hTop + hh * 0.52);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (hairStyle === 'textured_quiff') {
          ctx.fillStyle = hairHighlight;
          ctx.beginPath();
          ctx.ellipse(hCx, hTop - 0.2, hw * 0.44, 1.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = hairShadow;
          ctx.fillRect(hCx - hw * 0.26, hBot - 1.3, hw * 0.52, 1.1);
        } else if (hairStyle === 'side_part_gentleman') {
          ctx.fillStyle = hairShadow;
          ctx.fillRect(hCx - hw * 0.28, hBot - 1.4, hw * 0.56, 1.1);
          ctx.strokeStyle = 'rgba(255,255,255,0.28)';
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(hCx - hw * 0.25, hTop + 0.8);
          ctx.quadraticCurveTo(hCx + 0.8, hTop + 2.0, hCx + hw * 0.34, hTop + 3.0);
          ctx.stroke();
        } else {
          // classic_taper / tidy_crop
          ctx.fillStyle = hairShadow;
          ctx.fillRect(hCx - hw * 0.28, hBot - 1.2, hw * 0.56, 1.1);
        }
      }

      // Gloss crown sheen arc
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(hCx, hTop + hh * 0.3, hw * 0.35, Math.PI * 1.16, Math.PI * 1.84);
      ctx.stroke();
      return;
    }

    // --- FRONT VIEW ---
    // 1. Back flowing hair masses behind head contour
    if (gender === 'female') {
      ctx.fillStyle = hairGrad;
      if (hairStyle === 'high_ponytail') {
        // High sweeping ponytail clearly peeking over crown & right side so it's unmistakable from front!
        ctx.beginPath();
        ctx.moveTo(hCx + 0.2, hTop - 0.8);
        ctx.bezierCurveTo(hCx + 4.4, hTop - 2.6, hCx + hw * 0.96, hTop + hh * 0.35, hCx + hw * 0.68, hBot + 3.4);
        ctx.quadraticCurveTo(hCx + hw * 0.45, hBot + 2.6, hCx + hw * 0.48, hTop + hh * 0.35);
        ctx.quadraticCurveTo(hCx + 2.4, hTop - 0.2, hCx - 0.8, hTop - 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Top puff & ribbon
        ctx.beginPath();
        ctx.ellipse(hCx + 0.3, hTop - 0.7, 2.45, 1.55, -0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = ribbonColor;
        ctx.beginPath();
        ctx.roundRect(hCx - 0.9, hTop - 0.3, 2.2, 0.95, 0.4);
        ctx.fill();
      } else if (hairStyle === 'countryside_waves') {
        for (const side of [-1, 1]) {
          ctx.fillStyle = side < 0 ? hairShadow : hairColor;
          ctx.beginPath();
          ctx.moveTo(hCx + side * (hw * 0.46), hTop + hh * 0.36);
          ctx.bezierCurveTo(
            hCx + side * (hw * 0.84),
            hTop + hh * 0.56,
            hCx + side * (hw * 0.54),
            hBot + 1.2,
            hCx + side * (hw * 0.76),
            hBot + 4.8
          );
          ctx.quadraticCurveTo(hCx + side * (hw * 0.42), hBot + 5.6, hCx + side * (hw * 0.3), hBot + 3.8);
          ctx.bezierCurveTo(
            hCx + side * (hw * 0.32),
            hBot + 0.8,
            hCx + side * (hw * 0.48),
            hTop + hh * 0.65,
            hCx + side * (hw * 0.4),
            hTop + hh * 0.4
          );
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (hairStyle === 'braided_crown') {
        for (const side of [-1, 1]) {
          const bx = hCx + side * (hw * 0.52);
          ctx.fillStyle = hairGrad;
          ctx.beginPath();
          ctx.moveTo(bx - 0.95, hTop + hh * 0.45);
          ctx.quadraticCurveTo(bx + side * 0.45, hBot + 1.2, bx + side * 0.2, hBot + 4.8);
          ctx.quadraticCurveTo(bx - side * 0.65, hBot + 5.2, bx - side * 0.95, hBot + 3.8);
          ctx.lineTo(bx - side * 0.75, hTop + hh * 0.52);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Braid weave ticks + bright tie
          ctx.strokeStyle = hairShadow;
          ctx.lineWidth = 0.45;
          for (const oy of [0.1, 1.3, 2.5]) {
            ctx.beginPath();
            ctx.moveTo(bx - 0.75, hBot + oy);
            ctx.lineTo(bx + 0.65, hBot + oy + 0.45);
            ctx.stroke();
          }
          ctx.strokeStyle = outline;
          ctx.lineWidth = 0.54;
          ctx.fillStyle = ribbonColor;
          ctx.beginPath();
          ctx.roundRect(bx - 0.95, hBot + 3.1, 1.9, 0.9, 0.4);
          ctx.fill();
        }
      } else if (hairStyle === 'sleek_bob') {
        for (const side of [-1, 1]) {
          ctx.fillStyle = hairGrad;
          ctx.beginPath();
          ctx.moveTo(hCx + side * (hw * 0.46), hTop + hh * 0.36);
          ctx.bezierCurveTo(
            hCx + side * (hw * 0.72),
            hTop + hh * 0.6,
            hCx + side * (hw * 0.68),
            hBot - 0.2,
            hCx + side * (hw * 0.32),
            hBot + 0.6
          );
          ctx.quadraticCurveTo(hCx + side * (hw * 0.42), hBot - 1.4, hCx + side * (hw * 0.44), hTop + hh * 0.46);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (hairStyle === 'long_silky_straight') {
        for (const side of [-1, 1]) {
          ctx.fillStyle = side < 0 ? hairShadow : hairColor;
          ctx.beginPath();
          ctx.moveTo(hCx + side * (hw * 0.46), hTop + hh * 0.35);
          ctx.lineTo(hCx + side * (hw * 0.64), hBot + 6.4);
          ctx.quadraticCurveTo(hCx + side * (hw * 0.46), hBot + 7.1, hCx + side * (hw * 0.34), hBot + 6.2);
          ctx.lineTo(hCx + side * (hw * 0.4), hTop + hh * 0.45);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (hairStyle === 'layered_shoulder') {
        for (const side of [-1, 1]) {
          ctx.fillStyle = hairGrad;
          ctx.beginPath();
          ctx.moveTo(hCx + side * (hw * 0.46), hTop + hh * 0.36);
          ctx.bezierCurveTo(
            hCx + side * (hw * 0.6),
            hTop + hh * 0.7,
            hCx + side * (hw * 0.86),
            hBot + 1.4,
            hCx + side * (hw * 0.78),
            hBot + 2.7
          );
          ctx.quadraticCurveTo(hCx + side * (hw * 0.44), hBot + 1.9, hCx + side * (hw * 0.36), hBot + 1.2);
          ctx.lineTo(hCx + side * (hw * 0.42), hTop + hh * 0.45);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    } else {
      // Male side/back peeking volume
      if (hairStyle === 'wavy_medium') {
        for (const side of [-1, 1]) {
          ctx.fillStyle = hairGrad;
          ctx.beginPath();
          ctx.moveTo(hCx + side * (hw * 0.46), hTop + hh * 0.38);
          ctx.bezierCurveTo(
            hCx + side * (hw * 0.74),
            hTop + hh * 0.66,
            hCx + side * (hw * 0.68),
            hBot + 0.6,
            hCx + side * (hw * 0.42),
            hBot + 2.0
          );
          ctx.quadraticCurveTo(hCx + side * (hw * 0.48), hBot - 0.6, hCx + side * (hw * 0.44), hTop + hh * 0.46);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (hairStyle === 'windswept_layers') {
        // Distinct spiky/feathery windswept side tufts protruding horizontally past ears
        for (const side of [-1, 1]) {
          ctx.fillStyle = hairGrad;
          ctx.beginPath();
          ctx.moveTo(hCx + side * (hw * 0.46), hTop + hh * 0.28);
          ctx.lineTo(hCx + side * (hw * 0.76), hTop + hh * 0.38);
          ctx.lineTo(hCx + side * (hw * 0.56), hTop + hh * 0.48);
          ctx.lineTo(hCx + side * (hw * 0.7), hTop + hh * 0.62);
          ctx.lineTo(hCx + side * (hw * 0.46), hTop + hh * 0.62);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // 2. Style-specific sculpted crown & bangs
    ctx.fillStyle = hairGrad;
    ctx.beginPath();
    if (hairStyle === 'textured_quiff') {
      // Dramatic lifted pompadour quiff clearly rising higher above forehead
      ctx.moveTo(hCx - hw * 0.54, hTop + hh * 0.42);
      ctx.bezierCurveTo(hCx - hw * 0.6, hTop - 0.4, hCx - hw * 0.25, hTop - 2.6, hCx + hw * 0.14, hTop - 2.2);
      ctx.bezierCurveTo(hCx + hw * 0.58, hTop - 1.6, hCx + hw * 0.6, hTop + hh * 0.14, hCx + hw * 0.54, hTop + hh * 0.42);
      ctx.quadraticCurveTo(hCx + hw * 0.36, hTop + 1.4, hCx + 0.3, hTop + 1.8);
      ctx.quadraticCurveTo(hCx - hw * 0.32, hTop + 1.1, hCx - hw * 0.54, hTop + hh * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hairStyle === 'windswept_layers') {
      // Dynamic tousled crown crest with diagonal windswept locks
      ctx.moveTo(hCx - hw * 0.56, hTop + hh * 0.44);
      ctx.quadraticCurveTo(hCx - hw * 0.54, hTop - 0.4, hCx - 1.2, hTop - 0.8);
      ctx.lineTo(hCx - 0.3, hTop - 1.65);
      ctx.lineTo(hCx + 1.4, hTop - 0.6);
      ctx.lineTo(hCx + 2.8, hTop - 1.1);
      ctx.quadraticCurveTo(hCx + hw * 0.6, hTop + 0.2, hCx + hw * 0.56, hTop + hh * 0.44);
      ctx.quadraticCurveTo(hCx + hw * 0.25, hTop + 2.2, hCx + 0.4, hTop + 3.0);
      ctx.quadraticCurveTo(hCx - 0.8, hTop + 1.9, hCx - hw * 0.38, hTop + 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hairStyle === 'tidy_crop') {
      // Tight neat close crop with crisp horizontal textured fringe
      ctx.arc(hCx, hTop + hh * 0.34, hw * 0.52, Math.PI, Math.PI * 2);
      ctx.lineTo(hCx + hw * 0.52, hTop + 2.65);
      ctx.lineTo(hCx + 2.1, hTop + 2.05);
      ctx.lineTo(hCx + 0.8, hTop + 2.6);
      ctx.lineTo(hCx - 0.8, hTop + 2.0);
      ctx.lineTo(hCx - 2.2, hTop + 2.6);
      ctx.lineTo(hCx - hw * 0.52, hTop + 2.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hairStyle === 'side_part_gentleman') {
      // Crisp high side part + glossy asymmetrical wave across forehead
      ctx.arc(hCx, hTop + hh * 0.34, hw * 0.54, Math.PI * 0.96, Math.PI * 2.04);
      ctx.quadraticCurveTo(hCx + hw * 0.5, hTop + 3.2, hCx + hw * 0.24, hTop + 2.55);
      ctx.quadraticCurveTo(hCx - 0.4, hTop + 1.2, hCx - 1.75, hTop + 1.0);
      ctx.lineTo(hCx - 2.2, hTop + 2.3);
      ctx.quadraticCurveTo(hCx - hw * 0.44, hTop + 2.8, hCx - hw * 0.54, hTop + 3.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Sharp part highlight line
      ctx.strokeStyle = skinColor;
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(hCx - 1.75, hTop + 0.25);
      ctx.lineTo(hCx - 1.9, hTop + 1.55);
      ctx.stroke();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 0.54;
    } else if (hairStyle === 'classic_taper') {
      // Classic gentle center-left tapered sweep with neat sideburns
      ctx.arc(hCx, hTop + hh * 0.34, hw * 0.54, Math.PI * 0.96, Math.PI * 2.04);
      ctx.lineTo(hCx + hw * 0.48, hTop + 4.3);
      ctx.lineTo(hCx + hw * 0.32, hTop + 2.8);
      ctx.quadraticCurveTo(hCx + 0.8, hTop + 1.5, hCx - 0.4, hTop + 2.55);
      ctx.quadraticCurveTo(hCx - hw * 0.32, hTop + 1.8, hCx - hw * 0.48, hTop + 4.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hairStyle === 'wavy_medium') {
      // Soft wide medium curtain bangs framing face
      ctx.arc(hCx, hTop + hh * 0.34, hw * 0.57, Math.PI * 0.94, Math.PI * 2.06);
      ctx.quadraticCurveTo(hCx + hw * 0.54, hTop + 4.5, hCx + 2.6, hTop + 3.5);
      ctx.quadraticCurveTo(hCx + 1.0, hTop + 1.4, hCx, hTop + 1.9);
      ctx.quadraticCurveTo(hCx - 1.0, hTop + 1.4, hCx - 2.6, hTop + 3.5);
      ctx.quadraticCurveTo(hCx - hw * 0.54, hTop + 4.5, hCx - hw * 0.57, hTop + hh * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hairStyle === 'sleek_bob') {
      // Polished curved bob dome with blunt soft fringe right above brows
      ctx.arc(hCx, hTop + hh * 0.34, hw * 0.56, Math.PI * 0.95, Math.PI * 2.05);
      ctx.lineTo(hCx + hw * 0.56, hTop + 3.4);
      ctx.quadraticCurveTo(hCx + hw * 0.25, hTop + 2.55, hCx, hTop + 2.8);
      ctx.quadraticCurveTo(hCx - hw * 0.25, hTop + 2.55, hCx - hw * 0.56, hTop + 3.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hairStyle === 'high_ponytail') {
      // Sleek swept-back crown revealing forehead with delicate wisp curls
      ctx.arc(hCx, hTop + hh * 0.35, hw * 0.53, Math.PI * 0.98, Math.PI * 2.02);
      ctx.quadraticCurveTo(hCx + hw * 0.44, hTop + 2.2, hCx + 1.8, hTop + 1.45);
      ctx.quadraticCurveTo(hCx, hTop + 2.0, hCx - 1.8, hTop + 1.45);
      ctx.quadraticCurveTo(hCx - hw * 0.44, hTop + 2.2, hCx - hw * 0.53, hTop + hh * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hairStyle === 'layered_shoulder') {
      // Asymmetric sweeping side bangs curving gracefully across one brow
      ctx.arc(hCx, hTop + hh * 0.34, hw * 0.56, Math.PI * 0.95, Math.PI * 2.05);
      ctx.quadraticCurveTo(hCx + hw * 0.52, hTop + 4.3, hCx + 1.2, hTop + 3.0);
      ctx.quadraticCurveTo(hCx - 1.2, hTop + 1.6, hCx - hw * 0.54, hTop + 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hairStyle === 'long_silky_straight') {
      // Glossy straight center-parted curtains flanking forehead
      ctx.arc(hCx, hTop + hh * 0.33, hw * 0.56, Math.PI * 0.95, Math.PI * 2.05);
      ctx.lineTo(hCx + hw * 0.56, hTop + 3.8);
      ctx.quadraticCurveTo(hCx + 2.0, hTop + 1.7, hCx, hTop + 1.5);
      ctx.quadraticCurveTo(hCx - 2.0, hTop + 1.7, hCx - hw * 0.56, hTop + 3.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hairStyle === 'braided_crown') {
      // Smooth braided headband crown + neat center part
      ctx.arc(hCx, hTop + hh * 0.34, hw * 0.55, Math.PI * 0.96, Math.PI * 2.04);
      ctx.quadraticCurveTo(hCx + hw * 0.42, hTop + 2.6, hCx, hTop + 1.55);
      ctx.quadraticCurveTo(hCx - hw * 0.42, hTop + 2.6, hCx - hw * 0.55, hTop + hh * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Woven crown braid band highlight
      ctx.strokeStyle = hairHighlight;
      ctx.lineWidth = 0.72;
      ctx.beginPath();
      ctx.arc(hCx, hTop + hh * 0.34, hw * 0.46, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else {
      // countryside_waves lush voluminous curtain bangs
      ctx.arc(hCx, hTop + hh * 0.34, hw * 0.58, Math.PI * 0.94, Math.PI * 2.06);
      ctx.quadraticCurveTo(hCx + hw * 0.56, hTop + 4.0, hCx + 2.2, hTop + 3.15);
      ctx.quadraticCurveTo(hCx + 0.5, hTop + 1.7, hCx, hTop + 2.0);
      ctx.quadraticCurveTo(hCx - 0.5, hTop + 1.7, hCx - 2.2, hTop + 3.15);
      ctx.quadraticCurveTo(hCx - hw * 0.56, hTop + 4.0, hCx - hw * 0.58, hTop + hh * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Soft glossy crown sheen
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(hCx - 0.25, hTop + hh * 0.24 - (hairStyle === 'textured_quiff' ? 1.1 : 0), hw * 0.33, Math.PI * 1.15, Math.PI * 1.8);
    ctx.stroke();
  };

  if (m.dirIndex === 1 || m.dirIndex === 2) {
    // --- SIDE PROFILE (12 DISTINCT SILHOUETTES) ---
    const faceDir = m.dirIndex === 1 ? -1 : 1;
    const backDir = -faceDir;
    const hairGrad = ctx.createLinearGradient(hCx, hTop - 1.6, hCx, hBot + 5.5);
    hairGrad.addColorStop(0, hairHighlight);
    hairGrad.addColorStop(0.5, hairColor);
    hairGrad.addColorStop(1, hairShadow);
    const ribbonColor = npcPreset?.accentColor || '#e11d48';

    ctx.fillStyle = hairGrad;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.54;

    if (gender === 'female' && hairStyle === 'high_ponytail') {
      // Sweeping arched ponytail off the high crown + ribbon
      ctx.beginPath();
      ctx.moveTo(hCx + backDir * (hw * 0.42), hTop + 1.2);
      ctx.bezierCurveTo(
        hCx + backDir * (hw * 1.12),
        hTop + 0.8,
        hCx + backDir * (hw * 1.05),
        hBot + 1.6,
        hCx + backDir * (hw * 0.68),
        hBot + 5.0
      );
      ctx.quadraticCurveTo(hCx + backDir * (hw * 0.42), hBot + 4.4, hCx + backDir * (hw * 0.54), hTop + hh * 0.5);
      ctx.quadraticCurveTo(hCx + backDir * (hw * 0.42), hTop + 2.2, hCx + backDir * (hw * 0.28), hTop + 1.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ribbonColor;
      ctx.beginPath();
      ctx.arc(hCx + backDir * (hw * 0.46), hTop + 1.5, 0.72, 0, Math.PI * 2);
      ctx.fill();
    }

    const sideBackLen =
      gender === 'female'
        ? hairStyle === 'sleek_bob'
          ? 1.2
          : hairStyle === 'layered_shoulder'
          ? 3.2
          : hairStyle === 'long_silky_straight'
          ? 6.8
          : hairStyle === 'high_ponytail'
          ? 0.2
          : hairStyle === 'braided_crown'
          ? 5.0
          : 5.8
        : hairStyle === 'wavy_medium'
        ? 2.4
        : hairStyle === 'windswept_layers'
        ? 1.2
        : 0.2;

    const quiffLift = hairStyle === 'textured_quiff' ? 2.4 : hairStyle === 'windswept_layers' ? 1.2 : 0.75;
    const flareOut = hairStyle === 'layered_shoulder' ? 0.38 : hairStyle === 'countryside_waves' ? 0.26 : 0;

    ctx.fillStyle = hairGrad;
    ctx.beginPath();
    ctx.moveTo(hCx + faceDir * (hw * 0.46), hTop + hh * 0.34);
    ctx.bezierCurveTo(
      hCx + faceDir * (hw * (hairStyle === 'textured_quiff' ? 0.56 : 0.3)),
      hTop - quiffLift,
      hCx + backDir * (hw * 0.65),
      hTop - 0.85,
      hCx + backDir * (hw * 0.6),
      hTop + hh * 0.52
    );
    ctx.lineTo(hCx + backDir * (hw * (0.56 + flareOut)), hBot + sideBackLen);
    ctx.lineTo(hCx + backDir * (hw * 0.08), hBot + (sideBackLen > 1 ? sideBackLen - 0.7 : -0.4));
    ctx.quadraticCurveTo(
      hCx + backDir * 0.28,
      hTop + hh * 0.56,
      hCx + faceDir * 0.62,
      hTop + hh * 0.32
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ribbon tie on braided crown side profile
    if (gender === 'female' && hairStyle === 'braided_crown') {
      ctx.fillStyle = ribbonColor;
      ctx.beginPath();
      ctx.roundRect(hCx + backDir * (hw * 0.48) - 0.7, hBot + 3.2, 1.6, 0.85, 0.4);
      ctx.fill();
    }

    // Soft side bang curl over forehead (distinct per length)
    ctx.fillStyle = hairGrad;
    ctx.beginPath();
    ctx.moveTo(hCx + faceDir * 0.5, hTop + 1.0);
    ctx.quadraticCurveTo(
      hCx + faceDir * (hw * 0.54),
      hTop + (hairStyle === 'tidy_crop' ? 1.5 : 2.1),
      hCx + faceDir * (hw * 0.48),
      hTop + (hairStyle === 'tidy_crop' ? 2.6 : hairStyle === 'high_ponytail' ? 2.2 : 3.5)
    );
    ctx.quadraticCurveTo(
      hCx + faceDir * (hw * 0.18),
      hTop + 2.4,
      hCx + faceDir * 0.2,
      hTop + 1.9
    );
    ctx.closePath();
    ctx.fill();

    // Side highlight arc
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(hCx + backDir * 0.35, hTop + hh * 0.27 - (hairStyle === 'textured_quiff' ? 0.9 : 0), hw * 0.34, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
  } else {
    drawHair();
  }

  // --- 5. DISTINCTIVE NPC HEADWEAR SIGNATURES ---
  if (npcPreset?.headwear === 'toque') {
    // Baker's pleated linen toque
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.58;
    ctx.beginPath();
    ctx.ellipse(hCx, hTop - 1.4, hw * 0.56, 2.35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.roundRect(hCx - hw * 0.46, hTop - 0.5, hw * 0.92, 2.0, 0.5);
    ctx.fill();
    ctx.stroke();
  } else if (npcPreset?.headwear === 'straw_hat') {
    // Farmer Thomas hand-woven straw hat with red ribbon
    ctx.fillStyle = '#eab308';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.58;
    ctx.beginPath();
    ctx.ellipse(hCx, hTop + 1.0, hw * 0.92, 2.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath();
    ctx.roundRect(hCx - hw * 0.46, hTop - 1.9, hw * 0.92, 2.9, 1.3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(hCx - hw * 0.46, hTop + 0.1, hw * 0.92, 0.85);
  } else if (npcPreset?.headwear === 'beret') {
    // Barnaby velvet merchant beret w/ gold feather clasp
    ctx.fillStyle = '#6d28d9';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.56;
    ctx.beginPath();
    ctx.ellipse(hCx - 0.35, hTop + 0.35, hw * 0.62, 2.15, -0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(hCx - hw * 0.38, hTop + 0.55, 0.72, 0, Math.PI * 2);
    ctx.fill();
  } else if (npcPreset?.headwear === 'flower_crown') {
    // Daisy's woven botanical floral crown
    ctx.strokeStyle = '#65a30d';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(hCx, hTop + hh * 0.36, hw * 0.52, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    for (const [fx, fy, col] of [
      [hCx - hw * 0.32, hTop + 0.95, '#f43f5e'],
      [hCx, hTop + 0.3, '#fef08a'],
      [hCx + hw * 0.32, hTop + 0.95, '#ec4899'],
    ] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(fx, fy, 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (npcPreset?.headwear === 'headband') {
    // Blacksmith crimson sweatband
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.roundRect(hCx - hw * 0.49, hTop + 1.25, hw * 0.98, 1.35, 0.5);
    ctx.fill();
  } else if (npcPreset?.headwear === 'kerchief' || npcPreset?.headwear === 'country_scarf') {
    const bandColor = npcPreset.accentColor || '#f97316';
    ctx.fillStyle = bandColor;
    ctx.beginPath();
    ctx.roundRect(hCx - hw * 0.49, hTop + 1.1, hw * 0.98, 1.3, 0.5);
    ctx.fill();
    ctx.fillStyle = shadeHexColor(bandColor, 0.25);
    ctx.beginPath();
    ctx.arc(hCx + hw * 0.34, hTop + 1.0, 0.78, 0, Math.PI * 2);
    ctx.fill();
  } else if (npcPreset?.headwear === 'market_cap') {
    // West Merchant structured peaked cloth cap
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.ellipse(hCx, hTop + 0.4, hw * 0.55, 1.9, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#451a03';
    ctx.fillRect(hCx - hw * 0.46, hTop + 0.3, hw * 0.94, 0.95);
  }
}
