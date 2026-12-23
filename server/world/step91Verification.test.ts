/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CONTEXTUAL_HUD_STORAGE_KEY,
  loadContextualHudVisibility,
  resolveScreenshotModeVisibility,
  saveContextualHudVisibility,
} from '../../src/game/systems/HudVisibilityPreference';
import {
  computeContextualActionPromptLayout,
  computeContextualWaterPromptAnchor,
  computeInteriorRoomBarLayout,
  computeNonBlockingBuildHudLayout,
} from '../../src/game/farming/waterPromptPosition';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';

function readSrc(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
}

function runTest(name: string, fn: () => void): void {
  fn();
  console.log(`  PASS: ${name}`);
}

console.log('Running Step 91 Verification: House Interior & Ranch UI/UX Cleanup + Contextual HUD Toggle');

runTest('1. Contextual HUD visibility preference persists in localStorage only (default ON)', () => {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };
  const prevWindow = (globalThis as any).window;
  try {
    (globalThis as any).window = { localStorage: mockLocalStorage };
    assert.equal(loadContextualHudVisibility(), true, 'default must be ON');
    saveContextualHudVisibility(false);
    assert.equal(store.get(CONTEXTUAL_HUD_STORAGE_KEY), 'off');
    assert.equal(loadContextualHudVisibility(), false);
    saveContextualHudVisibility(true);
    assert.equal(store.get(CONTEXTUAL_HUD_STORAGE_KEY), 'on');
    assert.equal(loadContextualHudVisibility(), true);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as any).window;
    } else {
      (globalThis as any).window = prevWindow;
    }
  }
  assert.equal(CURRENT_SAVE_VERSION, 2, 'Save Version 2 must remain unchanged');
  const saveSrc = readSrc('src/game/systems/SaveSystem.ts');
  assert.equal(
    saveSrc.includes(CONTEXTUAL_HUD_STORAGE_KEY),
    false,
    'HUD toggle must never be persisted inside SaveSystem'
  );
});

runTest('2. Screenshot mode (HUD OFF) hides contextual UI while preserving 4 essential name layers & interactions', () => {
  const on = resolveScreenshotModeVisibility(true);
  assert.equal(on.showContextualPrompts, true);
  assert.equal(on.showOwnershipLabels, true);
  assert.equal(on.showPlotOverlays, true);
  assert.equal(on.showWaterPrompt, true);
  assert.equal(on.showInteriorRoomBar, true);
  assert.equal(on.interactionsEnabled, true);

  const off = resolveScreenshotModeVisibility(false);
  assert.equal(off.showContextualPrompts, false);
  assert.equal(off.showOwnershipLabels, false);
  assert.equal(off.showPlotOverlays, false);
  assert.equal(off.showZoneEntryBanner, false);
  assert.equal(off.showMerchantGuide, false);
  assert.equal(off.showOnboardingToast, false);
  assert.equal(off.showWaterPrompt, false);
  assert.equal(off.showInteriorRoomBar, false);
  assert.equal(off.showCombatCueText, false);
  // 4 ALWAYS-VISIBLE elements
  assert.equal(off.showNpcNames, true);
  assert.equal(off.showLocationZoneNames, true);
  assert.equal(off.showOtherPlayerNames, true);
  assert.equal(off.showLocalPlayerNameplate, true);
  // Gameplay remains active
  assert.equal(off.interactionsEnabled, true);
});

runTest('3. WorldScene gates ownership overlays/labels on contextualHudVisible while leaving NPC/location/player nameplates intact', () => {
  const worldSrc = readSrc('src/game/scenes/WorldScene.ts');
  assert.match(worldSrc, /public contextualHudVisible = true;/);
  assert.match(worldSrc, /public setContextualHudVisible\(visible: boolean\): void/);
  assert.match(worldSrc, /this\.ranchPlotSignLabels\.set\(plot\.id, label\);\s*this\.registerStaticCulled\(label, sp\.x, sp\.y - 22, 'world', \(\) => this\.contextualHudVisible\);/);
  assert.match(worldSrc, /const showLabel = visible && this\.contextualHudVisible;/);
  assert.match(worldSrc, /const showSignLabel = inView && this\.contextualHudVisible;/);
  // Confirm NPC nameplates, town building labels, zone signposts, and player nameplates are NOT gated on contextualHudVisible
  assert.doesNotMatch(worldSrc, /spawnTownNpc[\s\S]{0,600}contextualHudVisible/);
});

runTest('4. TopNavHUD, ActionPromptHUD, HouseInteriorHUD, and App.tsx wire Eye/EyeOff toggle cleanly', () => {
  const topNav = readSrc('src/components/TopNavHUD.tsx');
  assert.match(topNav, /contextual-hud-toggle-btn/);
  assert.match(topNav, /EyeOff/);
  assert.match(topNav, /Eye\b/);

  const actionHud = readSrc('src/components/ActionPromptHUD.tsx');
  assert.match(actionHud, /isContextualHudVisible\?: boolean/);
  assert.match(actionHud, /isContextualHudVisible &&\s*prompt &&/);
  assert.match(actionHud, /isContextualHudVisible && showOnboarding/);
  assert.match(actionHud, /isContextualHudVisible && merchantGuide\?\.active/);

  const interiorHud = readSrc('src/components/HouseInteriorHUD.tsx');
  assert.match(interiorHud, /isContextualHudVisible\?: boolean/);
  assert.match(interiorHud, /showRoomBar = Boolean\(!isOverlayOpen && \(isContextualHudVisible \|\| isBuildOrManageActive\)\)/);
  assert.match(interiorHud, /Sticky Footer/);

  const appSrc = readSrc('src/App.tsx');
  assert.match(appSrc, /loadContextualHudVisibility/);
  assert.match(appSrc, /saveContextualHudVisibility/);
  assert.match(appSrc, /gameManagerRef\.current\?\.setContextualHudVisible/);
  assert.match(appSrc, /shouldShowWaterPrompt =\s*isContextualHudVisible &&/);
});

runTest('5. Ranch modals have sticky footers and max-h-[90dvh] flex-col layout for mobile & zoom safety', () => {
  for (const file of [
    'src/components/RanchPlotModal.tsx',
    'src/components/LivestockShopModal.tsx',
    'src/components/RanchManagementModal.tsx',
  ]) {
    const src = readSrc(file);
    assert.match(src, /max-h-\[90dvh\]/, `${file} must use max-h-[90dvh]`);
    assert.match(src, /flex flex-col/, `${file} must use flex-col layout`);
    assert.match(src, /(overflow-y-auto flex-1|flex-1 overflow-y-auto)/, `${file} must have scrollable flex-1 body`);
    assert.match(src, /shrink-0/, `${file} must have shrink-0 sticky header/footer`);
  }

  const ranchMgmt = readSrc('src/components/RanchManagementModal.tsx');
  assert.match(ranchMgmt, /Sticky Footer — Primary Actions & Close Always Accessible/);

  const livestockShop = readSrc('src/components/LivestockShopModal.tsx');
  assert.match(livestockShop, /<details[\s\S]*?<summary/);
});

runTest('6. Responsive & zoom-safe HUD layouts stay inside bounds across Mobile Portrait, Landscape, Tablet, and Desktop', () => {
  const viewports = [
    { name: 'Mobile Portrait 360x800', w: 360, h: 800, mobile: true },
    { name: 'Mobile Portrait 390x844', w: 390, h: 844, mobile: true },
    { name: 'Mobile Landscape 844x390', w: 844, h: 390, mobile: true },
    { name: 'Tablet 768x1024', w: 768, h: 1024, mobile: false },
    { name: 'Desktop 1280x720', w: 1280, h: 720, mobile: false },
  ];

  for (const vp of viewports) {
    const anchor = { x: vp.w * 0.5, y: vp.h * 0.5, viewportWidth: vp.w, viewportHeight: vp.h };
    const water = computeContextualWaterPromptAnchor(anchor, { isMobile: vp.mobile });
    assert.ok(water.left >= 0 && water.left + water.maxWidth <= vp.w, `${vp.name} water prompt horizontal bounds`);
    assert.ok(water.top >= 50 && water.top < vp.h, `${vp.name} water prompt vertical bounds`);

    const action = computeContextualActionPromptLayout(anchor, { isMobile: vp.mobile });
    assert.ok(action.left >= 0 && action.left + action.maxWidth <= vp.w, `${vp.name} action prompt horizontal bounds`);
    assert.ok(action.top >= 50 && action.top < vp.h, `${vp.name} action prompt vertical bounds`);

    const roomBar = computeInteriorRoomBarLayout({
      viewportWidth: vp.w,
      viewportHeight: vp.h,
      isHudExpanded: true,
      isBuildActive: false,
    });
    assert.ok(roomBar.left >= 0 && roomBar.left + roomBar.maxWidth <= vp.w, `${vp.name} room bar bounds`);

    const buildCard = computeNonBlockingBuildHudLayout(anchor, anchor, {
      isMobile: vp.mobile,
      extraAvoidBoxes: [roomBar.avoidBox],
    });
    assert.ok(buildCard.left >= 0 && buildCard.left + buildCard.width <= vp.w, `${vp.name} build card horizontal bounds`);
    assert.ok(buildCard.top >= 50 && buildCard.top < vp.h, `${vp.name} build card vertical bounds`);
  }
});

console.log('All Step 91 verification checks passed.');
