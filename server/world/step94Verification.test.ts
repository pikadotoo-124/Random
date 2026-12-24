/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MAP_CONFIG } from '../../src/game/constants';
import {
  CENTRAL_LIVESTOCK_MARKET_BOUNDS,
  CENTRAL_MARKET_STALLS,
  isTileInCentralLivestockMarket,
} from '../../src/game/data/CentralLivestockMarket';
import { LIVESTOCK_MERCHANTS } from '../../src/game/data/LivestockEconomy';
import {
  FOREST_TRANSITION_BOUNDS,
  NORTHERN_RANCH_BOUNDS,
  OUTER_MOUNTAIN_BOUNDS,
  RANCH_EXPANSION_AREAS,
  RANCH_RESERVED_AREAS,
} from '../../src/game/data/NorthernRanchConfig';
import {
  doRanchBuildingsOverlap,
  isBuildingFootprintInPlot,
  RANCH_BUILDING_CATALOG,
} from '../../src/game/data/RanchBuildings';
import { ensureBuildingsInsideUpdatedPlots } from '../../src/game/data/RanchPlotMigration';
import {
  getRanchPlotById,
  isTileInRanchPlotFootprint,
  RANCH_PLOTS,
} from '../../src/game/data/RanchPlots';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { ResourceSystem } from '../../src/game/systems/ResourceSystem';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import type { RanchBuildingRecord, RanchBuildingType } from '../../src/game/types';
import { RanchBuildingService } from '../ranch/ranchBuildingService';

function bfsReachable(map: MapSystem, startX: number, startY: number): Set<string> {
  const visited = new Set<string>([`${startX},${startY}`]);
  const q: Array<[number, number]> = [[startX, startY]];
  while (q.length > 0) {
    const [cx, cy] = q.shift()!;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cx + dx;
      const ny = cy + dy;
      const key = `${nx},${ny}`;
      if (visited.has(key) || !map.isWalkable(nx, ny)) continue;
      visited.add(key);
      q.push([nx, ny]);
    }
  }
  return visited;
}

async function main() {
  console.log('=== Step 94 Verification Suite ===\n');

  // -------------------------------------------------------------------------
  // 1. Save Version & Core Map Anchors Untouched
  // -------------------------------------------------------------------------
  assert.equal(CURRENT_SAVE_VERSION, 2, 'CURRENT_SAVE_VERSION must remain 2');
  assert.equal(MAP_CONFIG.MIN_X, -64);
  assert.equal(MAP_CONFIG.MIN_Y, -68);
  assert.equal(RANCH_RESERVED_AREAS.length, 7);
  assert.equal(RANCH_EXPANSION_AREAS.length, 16);
  assert.equal(RANCH_PLOTS.length, 23);
  assert.equal(CENTRAL_LIVESTOCK_MARKET_BOUNDS.minX, 42);
  assert.equal(CENTRAL_LIVESTOCK_MARKET_BOUNDS.maxX, 57);
  assert.equal(CENTRAL_LIVESTOCK_MARKET_BOUNDS.minY, -15);
  assert.equal(CENTRAL_LIVESTOCK_MARKET_BOUNDS.maxY, -11);
  console.log('✓ Test 1: Save V2, map origin, Central Market, and 23 plot registry preserved');

  // -------------------------------------------------------------------------
  // 2. Town Center Buffer: Zero Expansion Plots at ty >= 2 & Zero Ranch Plots in Buffer (5..19)
  // -------------------------------------------------------------------------
  for (const area of RANCH_EXPANSION_AREAS) {
    assert.ok(
      area.maxY < 2,
      `Expansion plot ${area.id} maxY (${area.maxY}) must stay strictly north of Town Center buffer (ty < 2)`
    );
  }
  for (const plot of RANCH_PLOTS) {
    assert.ok(
      plot.bounds.maxY <= NORTHERN_RANCH_BOUNDS.maxY,
      `Plot ${plot.id} maxY (${plot.bounds.maxY}) must stay strictly inside/north of NORTHERN_RANCH_BOUNDS (${NORTHERN_RANCH_BOUNDS.maxY})`
    );
  }
  const relocatedIds = [
    'ranch_pig_area_3',
    'ranch_pig_area_4',
    'ranch_pig_area_5',
    'ranch_pig_area_6',
    'ranch_chicken_area_5',
    'ranch_chicken_area_6',
  ];
  for (const id of relocatedIds) {
    const plot = getRanchPlotById(id);
    assert.ok(plot, `Relocated plot ID must be preserved: ${id}`);
    assert.ok(
      plot.bounds.minY >= -53 && plot.bounds.maxY <= -42,
      `Relocated plot ${id} should sit in outer north ridge meadow (-53..-42), got ${plot.bounds.minY}..${plot.bounds.maxY}`
    );
  }
  console.log('✓ Test 2: Zero ranch plots near Town Center (ty >= 2); 6 plots cleanly relocated north');

  // -------------------------------------------------------------------------
  // 3. Natural Single Continuous Mountain Ridge (Zero Floating Bluff Islands)
  // -------------------------------------------------------------------------
  assert.equal(OUTER_MOUNTAIN_BOUNDS.minY, -68);
  assert.equal(OUTER_MOUNTAIN_BOUNDS.maxY, -59);
  assert.equal(FOREST_TRANSITION_BOUNDS.minY, -58);

  const map = new MapSystem();
  const resources = new ResourceSystem();
  resources.generateResources(map);

  let outerCliffs = 0;
  for (let ty = OUTER_MOUNTAIN_BOUNDS.minY; ty <= OUTER_MOUNTAIN_BOUNDS.maxY; ty++) {
    for (let tx = map.minX; tx <= map.maxX; tx++) {
      if (map.getTile(tx, ty) === 'cliff') outerCliffs++;
    }
  }
  assert.ok(
    outerCliffs >= 1100 && outerCliffs <= 1700,
    `Single continuous outer ridge expected 1100..1700 cliffs, got ${outerCliffs}`
  );

  let islandCliffs = 0;
  for (let ty = -58; ty <= -33; ty++) {
    for (let tx = -54; tx <= 112; tx++) {
      if (map.getTile(tx, ty) === 'cliff') islandCliffs++;
    }
  }
  assert.equal(islandCliffs, 0, `Floating bluff islands must be 0, found ${islandCliffs}`);
  console.log(`✓ Test 3: Single continuous slender mountain ridge verified (${outerCliffs} cliffs, 0 islands)`);

  // -------------------------------------------------------------------------
  // 4. Split Oversized Cow Pasture (ranch_cow_pasture + ranch_cow_pasture_7)
  // -------------------------------------------------------------------------
  const cowMain = getRanchPlotById('ranch_cow_pasture')!;
  const cowSplit = getRanchPlotById('ranch_cow_pasture_7')!;
  assert.ok(cowMain && cowSplit, 'Both split cow pastures must exist');
  assert.deepEqual(cowMain.bounds, { minX: 43, minY: -31, maxX: 58, maxY: -16 });
  assert.equal(cowMain.purchasePrice, 3500, 'Original cow pasture price preserved');
  assert.deepEqual(cowSplit.bounds, { minX: 61, minY: -31, maxX: 75, maxY: -14 });
  assert.equal(cowSplit.plotType, 'cow_pasture');
  assert.ok(cowMain.bounds.maxX < cowSplit.bounds.minX, 'Gap walkway must separate split cow pastures');
  assert.ok(isTileInRanchPlotFootprint(cowMain, cowMain.signTile.x, cowMain.signTile.y, 1));
  console.log('✓ Test 4: Oversized cow pasture cleanly split into ranch_cow_pasture (16×16) and ranch_cow_pasture_7 (15×18)');

  // -------------------------------------------------------------------------
  // 5. Idempotent Safe Building Relocation on Resized ranch_cow_pasture
  // -------------------------------------------------------------------------
  const legacyBuilding: RanchBuildingRecord = {
    buildingId: 'bld_legacy_cow_001',
    ranchPlotId: 'ranch_cow_pasture',
    ownerId: 'uid_existing_rancher',
    ownerName: 'Existing Rancher',
    type: 'cow_barn',
    tileX: 66, // old right half before Step 94 split
    tileY: -24,
    width: RANCH_BUILDING_CATALOG.cow_barn.width,
    height: RANCH_BUILDING_CATALOG.cow_barn.height,
    doorTileX: 66 + Math.floor(RANCH_BUILDING_CATALOG.cow_barn.width / 2),
    doorTileY: -24 + RANCH_BUILDING_CATALOG.cow_barn.height,
    capacity: RANCH_BUILDING_CATALOG.cow_barn.capacity,
    placedAt: 1700000000000,
    updatedAt: 1700000000000,
  };

  const movedOnce = ensureBuildingsInsideUpdatedPlots([{ ...legacyBuilding }]);
  const relocated = movedOnce.records[0];
  assert.equal(movedOnce.relocatedCount, 1);
  assert.equal(relocated.buildingId, legacyBuilding.buildingId);
  assert.equal(relocated.ownerId, legacyBuilding.ownerId);
  assert.equal(relocated.ownerName, legacyBuilding.ownerName);
  assert.equal(relocated.ranchPlotId, 'ranch_cow_pasture');
  assert.equal(relocated.capacity, legacyBuilding.capacity);
  assert.equal(relocated.placedAt, legacyBuilding.placedAt);
  assert.ok(
    isBuildingFootprintInPlot(cowMain, relocated.tileX, relocated.tileY, relocated.width, relocated.height),
    `Relocated barn (${relocated.tileX},${relocated.tileY}) must sit inside resized ranch_cow_pasture`
  );

  // Idempotency: running a second time changes nothing
  const movedTwice = ensureBuildingsInsideUpdatedPlots(movedOnce.records);
  assert.equal(movedTwice.relocatedCount, 0);
  assert.equal(movedTwice.records[0].tileX, relocated.tileX);
  assert.equal(movedTwice.records[0].tileY, relocated.tileY);

  // Hydrate RanchBuildingService end-to-end with the legacy record
  const buildingSvc = new RanchBuildingService();
  buildingSvc.hydrateFromStorage({
    [legacyBuilding.buildingId]: { ...legacyBuilding },
  });
  const hydrated = buildingSvc.getBuilding(legacyBuilding.buildingId)!;
  assert.ok(hydrated);
  assert.equal(hydrated.ownerId, legacyBuilding.ownerId);
  assert.ok(
    isBuildingFootprintInPlot(cowMain, hydrated.tileX, hydrated.tileY, hydrated.width, hydrated.height),
    'RanchBuildingService.hydrateFromStorage must safely relocate out-of-bounds legacy barns'
  );
  console.log(
    `✓ Test 5: Idempotent building migration verified (66,-24) -> (${relocated.tileX},${relocated.tileY}) with 0 owner/ID loss`
  );

  // -------------------------------------------------------------------------
  // 6. All 23 Plots: Zero Overlap, Zero Water/Cliffs/Trees/Rocks, BFS & 2-Building Fit
  // -------------------------------------------------------------------------
  const fromTown = bfsReachable(map, 30, 30);
  const fromBuild = bfsReachable(map, 62, 40);
  const claimed = new Map<string, string>();
  for (const plot of RANCH_PLOTS) {
    for (let ty = plot.bounds.minY; ty <= plot.bounds.maxY; ty++) {
      for (let tx = plot.bounds.minX; tx <= plot.bounds.maxX; tx++) {
        if (!isTileInRanchPlotFootprint(plot, tx, ty, 0)) continue;
        const k = `${tx},${ty}`;
        assert.ok(!claimed.has(k), `Overlap at (${tx},${ty}) between ${claimed.get(k)} and ${plot.id}`);
        claimed.set(k, plot.id);
        const tile = map.getTile(tx, ty);
        assert.ok(tile !== 'water' && tile !== 'cliff', `Bad terrain ${tile} in ${plot.id} at (${tx},${ty})`);
        const blocker = resources.nodes.find((n) => n.tileX === tx && n.tileY === ty);
        assert.ok(!blocker, `Resource ${blocker?.type} inside ${plot.id} at (${tx},${ty})`);
      }
    }
    assert.ok(map.isWalkable(plot.entryTile.x, plot.entryTile.y), `${plot.id} entry walkable`);
    assert.ok(map.isWalkable(plot.signTile.x, plot.signTile.y), `${plot.id} sign walkable`);
    assert.ok(fromTown.has(`${plot.entryTile.x},${plot.entryTile.y}`), `${plot.id} reachable from Town`);
    assert.ok(fromBuild.has(`${plot.entryTile.x},${plot.entryTile.y}`), `${plot.id} reachable from Build Zone`);

    if (plot.plotType === 'cow_pasture' || plot.plotType === 'pig_pen' || plot.plotType === 'chicken_coop') {
      const bType: RanchBuildingType =
        plot.plotType === 'cow_pasture'
          ? 'cow_barn'
          : plot.plotType === 'pig_pen'
          ? 'pig_pen'
          : 'chicken_coop';
      const spec = RANCH_BUILDING_CATALOG[bType];
      const spots: Array<{ tileX: number; tileY: number; width: number; height: number }> = [];
      for (let ty = plot.bounds.minY; ty <= plot.bounds.maxY - spec.height + 1; ty++) {
        for (let tx = plot.bounds.minX; tx <= plot.bounds.maxX - spec.width + 1; tx++) {
          if (isBuildingFootprintInPlot(plot, tx, ty, spec.width, spec.height)) {
            spots.push({ tileX: tx, tileY: ty, width: spec.width, height: spec.height });
          }
        }
      }
      let fits2 = false;
      for (let i = 0; i < spots.length && !fits2; i++) {
        for (let j = i + 1; j < spots.length; j++) {
          if (!doRanchBuildingsOverlap(spots[i], spots[j], 1)) {
            fits2 = true;
            break;
          }
        }
      }
      assert.ok(fits2, `${plot.id} must fit 2 ${bType} buildings`);
    }
  }
  console.log('✓ Test 6: All 23 plots verified (0 overlap, 0 obstacles, BFS reachable, 2-building fit)');

  // -------------------------------------------------------------------------
  // 7. Central Livestock Market & Display Pens: Zero Trees/Rocks/Bushes
  // -------------------------------------------------------------------------
  const mktResources = resources.nodes.filter((n) => isTileInCentralLivestockMarket(n.tileX, n.tileY, 0));
  assert.equal(mktResources.length, 0, `Central Market must have 0 trees/rocks/bushes, found ${mktResources.length}`);
  for (const stall of CENTRAL_MARKET_STALLS) {
    const b = stall.penBounds;
    const penResources = resources.nodes.filter(
      (n) =>
        n.tileX >= Math.floor(b.minX) &&
        n.tileX <= Math.ceil(b.maxX) &&
        n.tileY >= Math.floor(b.minY) &&
        n.tileY <= Math.ceil(b.maxY)
    );
    assert.equal(penResources.length, 0, `Display pen ${stall.id} must have 0 trees/rocks/bushes`);
  }
  console.log('✓ Test 7: Central Livestock Market and all 3 display pens are completely tree/rock/clutter-free');

  // -------------------------------------------------------------------------
  // 8. Livestock Merchants: Burmese Names, High Depth, Safe Idle Movement
  // -------------------------------------------------------------------------
  const pig = LIVESTOCK_MERCHANTS.find((m) => m.id === 'merchant_ranch_pig')!;
  const cow = LIVESTOCK_MERCHANTS.find((m) => m.id === 'merchant_ranch_cow')!;
  const chicken = LIVESTOCK_MERCHANTS.find((m) => m.id === 'merchant_ranch_chicken')!;
  assert.equal(pig.nameMy, 'ဦးဘထွေး');
  assert.equal(cow.nameMy, 'ဒေါ်ခင်မြ');
  assert.equal(chicken.nameMy, 'ကိုဖြိုး');
  assert.equal(pig.tileX, 43);
  assert.equal(cow.tileX, 49);
  assert.equal(chicken.tileX, 55);

  const worldSceneSrc = fs.readFileSync(
    path.resolve('src/game/scenes/WorldScene.ts'),
    'utf8'
  );
  assert.ok(worldSceneSrc.includes('labelDepth: 25090'), 'Merchant labels must render at high depth (25090)');
  assert.ok(worldSceneSrc.includes('stationaryIdle: true'), 'Livestock merchants must use collision-safe stationary idle');
  assert.ok(worldSceneSrc.includes('isLivestockMerchantStationary'), 'Update loop must honor stationary idle for merchants');
  assert.ok(worldSceneSrc.includes('merchant.nameMy && merchant.shortLabelMy'), 'WorldScene must display Burmese merchant labels');

  // -------------------------------------------------------------------------
  // 9. Broadleaf Trees Only (Zero Spiky Pine Sprites)
  // -------------------------------------------------------------------------
  assert.ok(!worldSceneSrc.includes("'obj_tree_pine'"), 'WorldScene must not spawn spiky obj_tree_pine sprites');
  assert.ok(!worldSceneSrc.includes("'obj_tree_pine_1'"), 'WorldScene must not spawn spiky obj_tree_pine_1 sprites');
  assert.ok(
    NORTHERN_RANCH_BOUNDS.minX <= CENTRAL_LIVESTOCK_MARKET_BOUNDS.minX &&
      CENTRAL_LIVESTOCK_MARKET_BOUNDS.maxX <= NORTHERN_RANCH_BOUNDS.maxX
  );
  console.log('✓ Test 8–9: Burmese merchant names (ဦးဘထွေး/ဒေါ်ခင်မြ/ကိုဖြိုး), safe idle & broadleaf-only trees verified');

  console.log('\n=== Step 94 Verification Suite: ALL PASSED ===');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
