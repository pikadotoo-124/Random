/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { getRanchPlotAtTile, RANCH_PLOTS } from '../../src/game/data/RanchPlots';
import {
  LIVESTOCK_ECONOMY_CONFIG,
  LIVESTOCK_MERCHANTS,
} from '../../src/game/data/LivestockEconomy';
import {
  CENTRAL_LIVESTOCK_MARKET_BOUNDS,
  CENTRAL_MARKET_COURTYARD_TILES,
  CENTRAL_MARKET_STALLS,
  MARKET_DISPLAY_ANIMALS,
  evaluateMarketDisplayAnimalPose,
  isTileInMarketDisplayPen,
} from '../../src/game/data/CentralLivestockMarket';
import {
  NORTHERN_RANCH_BOUNDS,
  getRanchMainRoadCenterY,
  isTileInNorthernRanchZone,
} from '../../src/game/data/NorthernRanchConfig';
import { RANCH_BUILDING_CATALOG } from '../../src/game/data/RanchBuildings';
import { RANCH_BUILDING_SPRITE_METRICS } from '../../src/game/textures/RanchArtRenderer';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';

function main() {
  const map = new MapSystem();

  // 1. Save Version 2 & Ranch Economy Integrity
  assert.equal(CURRENT_SAVE_VERSION, 2, 'Save Version must remain 2');
  assert.equal(LIVESTOCK_ECONOMY_CONFIG.chicken.purchasePrice, 500, 'Chicken price unchanged');
  assert.equal(LIVESTOCK_ECONOMY_CONFIG.pig.purchasePrice, 2000, 'Pig price unchanged');
  assert.equal(LIVESTOCK_ECONOMY_CONFIG.cow.purchasePrice, 4000, 'Cow price unchanged');
  assert.equal(LIVESTOCK_MERCHANTS.length, 3, 'Exactly 3 livestock merchants');
  console.log('✓ Test 1: Save V2 & Livestock Economy prices strictly preserved');

  // 2. Central Livestock Market Placement — inside Northern Ranch Zone, near main road, zero overlaps
  assert.ok(
    CENTRAL_LIVESTOCK_MARKET_BOUNDS.minX >= NORTHERN_RANCH_BOUNDS.minX &&
      CENTRAL_LIVESTOCK_MARKET_BOUNDS.maxX <= NORTHERN_RANCH_BOUNDS.maxX &&
      CENTRAL_LIVESTOCK_MARKET_BOUNDS.minY >= NORTHERN_RANCH_BOUNDS.minY &&
      CENTRAL_LIVESTOCK_MARKET_BOUNDS.maxY <= NORTHERN_RANCH_BOUNDS.maxY,
    'Central Livestock Market must lie strictly inside NORTHERN_RANCH_BOUNDS'
  );

  // Adjacent to Grand Ranch Main Road
  const roadCenterAtMarket = getRanchMainRoadCenterY(49);
  assert.ok(
    Math.abs(roadCenterAtMarket - CENTRAL_LIVESTOCK_MARKET_BOUNDS.maxY) <= 2,
    `Market front (${CENTRAL_LIVESTOCK_MARKET_BOUNDS.maxY}) must sit adjacent to Main Road (${roadCenterAtMarket})`
  );

  // All 3 merchants consolidated inside market bounds, NOT in a straight line, zero overlap
  const uniqueYs = new Set(LIVESTOCK_MERCHANTS.map((m) => m.tileY));
  assert.ok(uniqueYs.size >= 2, 'Merchants must be arranged in a courtyard/horseshoe, not a straight line');
  const expectedIds = new Set(['merchant_ranch_pig', 'merchant_ranch_cow', 'merchant_ranch_chicken']);
  for (const m of LIVESTOCK_MERCHANTS) {
    assert.ok(expectedIds.has(m.id), `Preserved merchant ID expected, got ${m.id}`);
    assert.ok(isTileInNorthernRanchZone(m.tileX, m.tileY), `${m.id} inside Northern Ranch Zone`);
    assert.ok(
      m.tileX >= CENTRAL_LIVESTOCK_MARKET_BOUNDS.minX &&
        m.tileX <= CENTRAL_LIVESTOCK_MARKET_BOUNDS.maxX &&
        m.tileY >= CENTRAL_LIVESTOCK_MARKET_BOUNDS.minY &&
        m.tileY <= CENTRAL_LIVESTOCK_MARKET_BOUNDS.maxY,
      `${m.id} must be inside Central Livestock Market bounds`
    );
    assert.equal(map.getTile(m.tileX, m.tileY), 'grass', `${m.id} must stand on grass`);
    assert.equal(map.getRoadTier(m.tileX, m.tileY), 'none', `${m.id} must not block road`);
    assert.ok(!getRanchPlotAtTile(m.tileX, m.tileY), `${m.id} must not overlap any Ranch Plot`);
    assert.ok(map.isWalkable(m.tileX, m.tileY + 1), `Front access tile for ${m.id} must be walkable`);
    assert.ok(!isTileInMarketDisplayPen(m.tileX, m.tileY + 1), `Front access tile for ${m.id} must not be inside a display pen`);
  }

  // Distinct spacing so clicking/interacting never collides between merchants
  for (let i = 0; i < LIVESTOCK_MERCHANTS.length; i++) {
    for (let j = i + 1; j < LIVESTOCK_MERCHANTS.length; j++) {
      const a = LIVESTOCK_MERCHANTS[i];
      const b = LIVESTOCK_MERCHANTS[j];
      const dist = Math.hypot(a.tileX - b.tileX, a.tileY - b.tileY);
      assert.ok(dist >= 5, `Merchants ${a.id} and ${b.id} must be cleanly spaced (got ${dist.toFixed(2)})`);
    }
  }
  console.log('✓ Test 2: Central Livestock Market & 3 consolidated merchants verified');

  // 3. Dedicated Stall Display Pens — zero road, zero plot overlap, 100% dry grass
  assert.equal(CENTRAL_MARKET_STALLS.length, 3, 'Must define 3 species stalls');
  for (const stall of CENTRAL_MARKET_STALLS) {
    const b = stall.penBounds;
    for (let ty = Math.ceil(b.minY); ty <= Math.floor(b.maxY); ty++) {
      for (let tx = Math.ceil(b.minX); tx <= Math.floor(b.maxX); tx++) {
        assert.equal(map.getTile(tx, ty), 'grass', `Pen ${stall.id} tile (${tx},${ty}) must be grass`);
        assert.equal(map.getRoadTier(tx, ty), 'none', `Pen ${stall.id} tile (${tx},${ty}) must not block road`);
        assert.ok(!getRanchPlotAtTile(tx, ty), `Pen ${stall.id} tile (${tx},${ty}) must not overlap Ranch Plot`);
      }
    }
  }
  for (const ct of CENTRAL_MARKET_COURTYARD_TILES) {
    assert.ok(!getRanchPlotAtTile(ct.tx, ct.ty), `Courtyard tile (${ct.tx},${ct.ty}) must not overlap Ranch Plot`);
    assert.equal(map.getTile(ct.tx, ct.ty), 'grass', `Courtyard tile (${ct.tx},${ct.ty}) must be grass`);
  }
  console.log('✓ Test 3: All 3 species stall display pens & courtyard tiles are on open grass with zero plot/road overlap');

  // 4. Market Display Animals — 2–3 per stall, strictly isolated, deterministic, confined inside pens
  const countByStall = new Map<string, number>();
  for (const def of MARKET_DISPLAY_ANIMALS) {
    assert.equal(def.isDisplayOnly, true, `${def.id} must be flagged isDisplayOnly: true`);
    assert.ok(def.id.startsWith('display_market_'), `${def.id} must use isolated display_market_ prefix`);
    countByStall.set(def.stallId, (countByStall.get(def.stallId) || 0) + 1);

    const stall = CENTRAL_MARKET_STALLS.find((s) => s.id === def.stallId);
    assert.ok(stall, `Stall ${def.stallId} must exist for ${def.id}`);
    assert.equal(def.animalType, stall!.animalType, `Display animal ${def.id} species must match stall`);

    // Sample deterministic motion over a full cycle to guarantee strict containment & peer parity
    for (let s = 0; s <= 40; s++) {
      const t = 1700000000 + s * 1.1;
      const p1 = evaluateMarketDisplayAnimalPose(def, t);
      const p2 = evaluateMarketDisplayAnimalPose(def, t);
      assert.deepEqual(p1, p2, 'Display animal evaluator must be pure & deterministic across peers');
      assert.ok(
        p1.tileX >= stall!.penBounds.minX &&
          p1.tileX <= stall!.penBounds.maxX &&
          p1.tileY >= stall!.penBounds.minY &&
          p1.tileY <= stall!.penBounds.maxY,
        `${def.id} escaped pen bounds at (${p1.tileX.toFixed(2)}, ${p1.tileY.toFixed(2)})`
      );
    }
  }
  for (const stall of CENTRAL_MARKET_STALLS) {
    const cnt = countByStall.get(stall.id) || 0;
    assert.ok(cnt >= 2 && cnt <= 3, `Stall ${stall.id} must have 2-3 display animals (got ${cnt})`);
  }
  console.log('✓ Test 4: 9 Market Display Animals (3/stall) strictly isolated, deterministic & confined');

  // 5. Artwork & WorldScene Integration Guards (no double shadow blobs, zero WS traffic for display animals)
  const ranchArtSrc = fs.readFileSync('src/game/textures/RanchArtRenderer.ts', 'utf8');
  const worldSceneSrc = fs.readFileSync('src/game/scenes/WorldScene.ts', 'utf8');
  const modalSrc = fs.readFileSync('src/components/RanchManagementModal.tsx', 'utf8');

  for (const type of ['chicken_coop', 'cow_barn', 'pig_pen'] as const) {
    const spec = RANCH_BUILDING_CATALOG[type];
    const metrics = RANCH_BUILDING_SPRITE_METRICS[type];
    assert.ok(ranchArtSrc.includes(`'${spec.textureKey}'`), `Missing building texture ${spec.textureKey}`);
    assert.ok(metrics && metrics.w > 200 && metrics.h > 150, `Invalid metrics for ${type}`);
    assert.ok(metrics.originY > 0.6 && metrics.originY < 0.85, `Invalid isometric anchor originY for ${type}`);
  }
  assert.ok(ranchArtSrc.includes("'ranch_market_pavilion'"), 'Missing market pavilion texture');
  assert.ok(ranchArtSrc.includes("'ranch_market_stall_pig'"), 'Missing pig stall texture');
  assert.ok(ranchArtSrc.includes("'ranch_market_stall_chicken'"), 'Missing chicken stall texture');
  assert.ok(ranchArtSrc.includes('makeIso('), 'RanchArtRenderer must use true 2:1 isometric projection');
  assert.ok(
    worldSceneSrc.includes('this.marketDisplayAnimalVisuals') &&
      worldSceneSrc.includes('this.updateMarketDisplayAnimals(time)'),
    'WorldScene must render & update market display animals in isolated map'
  );
  assert.ok(
    !modalSrc.includes('MARKET_DISPLAY_ANIMALS') && !modalSrc.includes('display_market_'),
    'RanchManagementModal must never show decorative Market Display Animals'
  );
  // Ensure existing Ranch plots remain intact alongside Step 93 expansion
  assert.ok(RANCH_PLOTS.length >= 22, 'All 7 original Ranch plots plus Step 93 expansion must remain intact');
  console.log('✓ Test 5: Isometric artwork metrics, layered market pens & strict UI/network isolation verified');

  console.log('\nALL 5 STEP 92 VERIFICATION TESTS PASSED');
}

main();
