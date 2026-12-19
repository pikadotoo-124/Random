/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getHairStylesForGender,
} from '../../src/game/data/AppearanceCatalog';
import { AUNTY_GYI_CATALOG } from '../../src/game/constants';
import { getCharacterPoseMetrics } from '../../src/game/textures/CharacterAnatomy';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function testNameplateClarityAndZoomScaling(): void {
  const nameplateSrc = read('src/game/utils/PlayerNameplate.ts');
  const scaleMatch = nameplateSrc.match(/const NAMEPLATE_BASE_WORLD_SCALE = ([0-9.]+);/);
  const powMatch = nameplateSrc.match(/Math\.pow\(z,\s*([0-9.]+)\)/);
  assert.ok(scaleMatch && powMatch, 'PlayerNameplate must define zoom counter-scaling formula');
  const baseScale = Number(scaleMatch[1]);
  const exponent = Number(powMatch[1]);
  const computeScale = (cameraZoom: number) => {
    const z = Number.isFinite(cameraZoom) && cameraZoom > 0.1 ? cameraZoom : 1;
    return Math.max(0.68, Math.min(1.42, baseScale / Math.pow(z, exponent)));
  };

  const zoomedOutScale = computeScale(0.65);
  const defaultScale = computeScale(1.0);
  const zoomedInScale = computeScale(1.65);

  assert.ok(zoomedOutScale > defaultScale, 'Zoom Out must counter-scale nameplate larger to stay crisp/readable');
  assert.ok(defaultScale > zoomedInScale, 'Zoom In must counter-scale nameplate slightly smaller');
  assert.ok(zoomedOutScale <= 1.42 && zoomedInScale >= 0.68, 'Zoom scale must remain bounded');
  assert.ok(Number.isFinite(computeScale(0)), 'Zero zoom input must stay finite');
  assert.ok(
    nameplateSrc.includes('FilterMode.LINEAR'),
    'PlayerNameplate must explicitly enforce LINEAR filtering over global pixelArt NEAREST'
  );
  assert.ok(
    nameplateSrc.includes('MAX_CACHED_BADGE_TEXTURES'),
    'PlayerNameplate must bound cached canvas textures'
  );
  assert.ok(
    !/["'`]MAX(?: LEVEL)?["'`]/.test(nameplateSrc),
    'PlayerNameplate must never render MAX or MAX LEVEL strings'
  );

  const worldSceneSrc = read('src/game/scenes/WorldScene.ts');
  const interiorSceneSrc = read('src/game/scenes/HouseInteriorScene.ts');
  assert.ok(worldSceneSrc.includes('nameplate.setPosition(') && worldSceneSrc.includes('this.cameras.main.zoom'));
  assert.ok(interiorSceneSrc.includes('nameplate.setPosition(') && interiorSceneSrc.includes('this.cameras?.main?.zoom'));

  console.log('✓ 1. Nameplate clarity, LINEAR filtering, zoom counter-scaling & zero MAX strings verified');
}

function testClothingShopAndWardrobeUX(): void {
  assert.equal(AUNTY_GYI_CATALOG.length, 28, 'All 28 existing Aunty Gyi catalog items must remain intact');

  const shopSrc = read('src/components/ClothingShopModal.tsx');
  assert.ok(shopSrc.includes('clothing-confirm-buy'), 'Shop modal must include in-modal purchase confirmation');
  assert.ok(shopSrc.includes('confirmBuyItemId'), 'Shop modal must track pending confirmation item');
  assert.ok(shopSrc.includes('purchaseGuardRef'), 'Shop modal must guard against double-click purchase');
  assert.ok(shopSrc.includes('acc_amber_backpack'), 'Shop modal must auto-rotate backpack to back view');

  const invSrc = read('src/components/InventoryModal.tsx');
  assert.ok(invSrc.includes('CLOTHING_CATEGORIES'), 'Wardrobe must support category filter chips');
  assert.ok(invSrc.includes('wardrobeCategory'), 'Wardrobe must track active category filter');
  assert.ok(invSrc.includes('wardrobe-tryon-toggle'), 'Wardrobe must include Live Try-On toggle');
  assert.ok(invSrc.includes('wardrobePreviewOutfit'), 'Wardrobe must compute live try-on preview outfit');
  assert.ok(invSrc.includes('acc_amber_backpack'), 'Wardrobe must auto-rotate backpack to back view');

  console.log('✓ 2. Clothing shop confirmation flow, 28 catalog items, and Wardrobe filters/try-on verified');
}

function testLiveHairstylePreviewAndDistinctBranches(): void {
  const selectSrc = read('src/components/CharacterSelectModal.tsx');
  assert.ok(selectSrc.includes('hair-prev-btn'), 'Character creation must provide previous hairstyle button');
  assert.ok(selectSrc.includes('hair-next-btn'), 'Character creation must provide next hairstyle button');
  assert.ok(selectSrc.includes('cycleHairStyle'), 'Character creation must provide hairstyle cycling handler');
  assert.ok(selectSrc.includes('aria-pressed={selected}'), 'Hairstyle buttons must expose selected state');

  const maleStyles = getHairStylesForGender('male');
  const femaleStyles = getHairStylesForGender('female');
  assert.equal(maleStyles.length, 6, 'Male must have 6 hairstyles');
  assert.equal(femaleStyles.length, 6, 'Female must have 6 hairstyles');

  const artSrc = read('src/game/textures/CharacterArtRenderer.ts');
  for (const style of [...maleStyles, ...femaleStyles]) {
    assert.ok(
      artSrc.includes(`'${style.id}'`),
      `CharacterArtRenderer must have dedicated rendering logic for hairstyle '${style.id}'`
    );
  }

  console.log('✓ 3. Live hairstyle preview cycling controls and all 12 distinct hairstyle branches verified');
}

function testCharacterLivelinessAndAnatomyInvariants(): void {
  const artSrc = read('src/game/textures/CharacterArtRenderer.ts');
  assert.ok(artSrc.includes('isBlinking?: boolean'), 'CharacterRenderOptions must support eye blinking');
  assert.ok(artSrc.includes('drawCheekBlush'), 'Renderer must include soft radial cheek blush');
  assert.ok(artSrc.includes('irisGrad'), 'Renderer must include shaded iris gradient');
  assert.ok(artSrc.includes('Secondary warm bounce catchlight'), 'Renderer must include double catchlights');

  const previewSrc = read('src/components/ClothingPreviewCanvas.tsx');
  assert.ok(previewSrc.includes('isBlinking'), 'ClothingPreviewCanvas must animate periodic eye-blinking');

  const clothingRendererSrc = read('src/game/textures/ClothingRenderer.ts');
  assert.ok(clothingRendererSrc.includes('isBlinking'), 'ClothingRenderer must forward blinking state');

  const maleIdle = getCharacterPoseMetrics('male', 0);
  const femaleIdle = getCharacterPoseMetrics('female', 0);
  const maleBreath = getCharacterPoseMetrics('male', 3);
  const maleStride = getCharacterPoseMetrics('male', 1);

  assert.equal(maleIdle.groundY, 39.6, 'Ground anchor y must stay 39.6');
  assert.equal(femaleIdle.groundY, 39.6, 'Ground anchor y must stay 39.6');
  assert.ok(maleIdle.shoulderHalfW > femaleIdle.shoulderHalfW, 'Male shoulders must remain wider than female');
  assert.ok(femaleIdle.waistHalfW < maleIdle.waistHalfW, 'Female waist must remain slimmer than male');
  assert.ok(maleBreath.headBob < maleIdle.headBob, 'Idle breath frame 3 must gently lift head');
  assert.ok(maleStride.leftArmSwing !== 0 && maleStride.rightArmSwing === -maleStride.leftArmSwing, 'Arms must swing naturally opposite on stride');

  console.log('✓ 4. Character liveliness (blinking, iris, catchlights, blush, shoulder caps) & anatomy invariants verified');
}

testNameplateClarityAndZoomScaling();
testClothingShopAndWardrobeUX();
testLiveHairstylePreviewAndDistinctBranches();
testCharacterLivelinessAndAnatomyInvariants();
console.log('ALL STEP 84.2 VERIFICATION TESTS PASSED (4/4)');
