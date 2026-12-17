/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeContextualActionPromptLayout,
  computeInteriorRoomBarLayout,
  computeNonBlockingBuildHudLayout,
  type ScreenRect,
} from '../../src/game/farming/waterPromptPosition';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';

function rectsOverlap(a: ScreenRect, b: ScreenRect): boolean {
  return !(
    a.left + a.width <= b.left ||
    b.left + b.width <= a.left ||
    a.top + a.height <= b.top ||
    b.top + b.height <= a.top
  );
}

function getTopNavBox(vw: number, isHudExpanded: boolean, isBuildActive: boolean): ScreenRect | null {
  if (isBuildActive) return null;
  const isDesktopLabels = vw >= 768;
  const top = vw >= 640 ? 64 : 56;
  const rightMargin = vw >= 640 ? 12 : 10;
  const width = !isHudExpanded
    ? isDesktopLabels
      ? 92
      : 48
    : isDesktopLabels
    ? 414
    : 236;
  return {
    left: vw - rightMargin - width,
    top,
    width,
    height: 46,
  };
}

function testInteriorRoomBarNonOverlap(): void {
  const viewports = [
    { name: 'mobile_portrait_360', vw: 360, vh: 800 },
    { name: 'mobile_portrait_390', vw: 390, vh: 844 },
    { name: 'mobile_landscape_844', vw: 844, vh: 390 },
    { name: 'tablet_768', vw: 768, vh: 1024 },
    { name: 'desktop_1440', vw: 1440, vh: 900 },
  ];

  for (const vp of viewports) {
    for (const isHudExpanded of [true, false]) {
      for (const isBuildActive of [false, true]) {
        const bar = computeInteriorRoomBarLayout({
          viewportWidth: vp.vw,
          viewportHeight: vp.vh,
          isHudExpanded,
          isBuildActive,
        });

        assert.ok(bar.left >= 0, `${vp.name}: room bar left >= 0`);
        assert.ok(bar.top >= 52, `${vp.name}: room bar top stays below header`);
        assert.ok(
          bar.left + bar.maxWidth <= vp.vw,
          `${vp.name}: room bar fits inside viewport width`
        );
        assert.ok(bar.avoidBox.height <= 44, `${vp.name}: room bar stays compact single row`);

        const navBox = getTopNavBox(vp.vw, isHudExpanded, isBuildActive);
        if (navBox) {
          assert.equal(
            rectsOverlap(bar.avoidBox, navBox),
            false,
            `${vp.name} (expanded=${isHudExpanded}): RoomBar must not overlap TopNavHUD menu`
          );
        }
      }
    }
  }
}

function testInteriorBuildAndActionCardPlacement(): void {
  const cases = [
    { name: 'mobile_portrait_360', vw: 360, vh: 800, isMobile: true, isCompactLandscape: false },
    { name: 'mobile_portrait_390', vw: 390, vh: 844, isMobile: true, isCompactLandscape: false },
    { name: 'mobile_landscape_844', vw: 844, vh: 390, isMobile: true, isCompactLandscape: true },
    { name: 'desktop_1440', vw: 1440, vh: 900, isMobile: false, isCompactLandscape: false },
  ];

  for (const c of cases) {
    const bar = computeInteriorRoomBarLayout({
      viewportWidth: c.vw,
      viewportHeight: c.vh,
      isHudExpanded: true,
      isBuildActive: true,
    });

    const anchorPositions = [
      { x: c.vw * 0.5, y: c.vh * 0.5 }, // centered character/furniture
      { x: c.vw - 70, y: c.vh - 70 }, // character near bottom-right -> card must flip away!
      { x: 60, y: c.vh - 60 }, // character near bottom-left
    ];

    for (const pos of anchorPositions) {
      const layout = computeNonBlockingBuildHudLayout(
        { x: pos.x, y: pos.y, viewportWidth: c.vw, viewportHeight: c.vh },
        { x: pos.x, y: pos.y, viewportWidth: c.vw, viewportHeight: c.vh },
        {
          isMobile: c.isMobile,
          cardWidth: c.isMobile ? 212 : 268,
          cardHeight: 112,
          targetFootprint: { width: 1, height: 1 },
          topReserveExtra: c.isCompactLandscape ? 42 : c.vw >= 640 ? 34 : 0,
          extraAvoidBoxes: [bar.avoidBox],
        }
      );

      const cardRect: ScreenRect = {
        left: layout.left,
        top: layout.top,
        width: layout.width,
        height: 112,
      };
      const playerBox: ScreenRect = { left: pos.x - 28, top: pos.y - 46, width: 56, height: 68 };

      assert.ok(cardRect.left >= 8, `${c.name}: card inside left edge`);
      assert.ok(cardRect.top >= 52, `${c.name}: card below top header`);
      assert.ok(cardRect.left + cardRect.width <= c.vw - 8, `${c.name}: card inside right edge`);
      assert.ok(cardRect.top + cardRect.height <= c.vh - 8, `${c.name}: card inside bottom edge`);
      assert.equal(
        rectsOverlap(cardRect, bar.avoidBox),
        false,
        `${c.name}: floating furniture card must not overlap interior room bar`
      );
      assert.equal(
        rectsOverlap(cardRect, playerBox),
        false,
        `${c.name}: floating furniture card must not overlap player/furniture at (${pos.x}, ${pos.y})`
      );
    }

    // Also verify contextual [E] prompt clamping & clearance on all viewports including 844x390 landscape
    const promptLayout = computeContextualActionPromptLayout(
      { x: c.vw * 0.5, y: c.vh * 0.5, viewportWidth: c.vw, viewportHeight: c.vh },
      {
        isMobile: c.isMobile,
        topReserveExtra: c.isMobile ? 46 : 38,
      }
    );
    assert.ok(promptLayout.left >= 10, `${c.name}: prompt inside left edge`);
    assert.ok(
      promptLayout.left + promptLayout.maxWidth <= c.vw - 10,
      `${c.name}: prompt inside right edge`
    );
    assert.ok(promptLayout.top >= 56, `${c.name}: prompt clear of header`);
    assert.ok(promptLayout.top + 54 <= c.vh - 10, `${c.name}: prompt inside bottom viewport edge`);
  }
}

function testStep82StructuralGuardsAndSaveSafety(): void {
  assert.equal(CURRENT_SAVE_VERSION, 2, 'Save Version 2 must remain unchanged');

  const sceneSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/game/scenes/HouseInteriorScene.ts'),
    'utf8'
  );
  // Ensure opaque center signpost boxes are not rendered on floor zone labels
  assert.ok(
    sceneSrc.includes("backgroundColor: ''") && sceneSrc.includes('padding: { x: 0, y: 0 }'),
    'HouseInteriorScene floor labels must not use opaque signpost boxes'
  );
  // Ensure selectedFurnitureId emits both player & target tile anchors
  assert.ok(
    sceneSrc.includes('!this.lastEmittedPromptId && !this.buildFurnitureType && !this.selectedFurnitureId'),
    'HouseInteriorScene must emit player anchor when furniture is selected'
  );
  assert.ok(
    sceneSrc.includes('this.activeInterior.furniture.find((f) => f.id === this.selectedFurnitureId)'),
    'HouseInteriorScene must emit target tile anchor for selected furniture'
  );
  // Ensure subtitles do not duplicate [E]
  assert.equal(
    sceneSrc.includes('မြို့ထဲသို့ ပြန်ထွက်ရန် [E]'),
    false,
    'House exit prompt subtitle should not duplicate [E]'
  );

  const gmSrc = fs.readFileSync(path.join(process.cwd(), 'src/game/GameManager.ts'), 'utf8');
  assert.ok(gmSrc.includes('public emitUiNotice('), 'GameManager should provide unified emitUiNotice');
  assert.ok(
    gmSrc.includes("payload.lastAction === 'place'") &&
      gmSrc.includes("payload.lastAction === 'move'") &&
      gmSrc.includes("payload.lastAction === 'remove'"),
    'GameManager should emit compact feedback for place/move/remove sync actions'
  );

  const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.ok(
    appSrc.includes('{placementNotice && !isAnyOverlayOpen && !isChatOpen'),
    'App.tsx must hide placement/action toasts when a modal or chat is open'
  );
  assert.ok(
    appSrc.includes('{mailboxToast && !isAnyOverlayOpen && !isChatOpen'),
    'App.tsx must hide mailbox toast when a modal or chat is open'
  );
}

function run(): void {
  testInteriorRoomBarNonOverlap();
  testInteriorBuildAndActionCardPlacement();
  testStep82StructuralGuardsAndSaveSafety();
  console.log('step82Verification passed!');
}

run();
