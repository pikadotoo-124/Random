/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MAP_CONFIG } from '../../src/game/constants';
import { CENTRAL_LIVESTOCK_MARKET_BOUNDS } from '../../src/game/data/CentralLivestockMarket';
import { LIVESTOCK_BREEDING_RUNTIME_CONFIG } from '../../src/game/data/LivestockBreedingConfig';
import { LIVESTOCK_MERCHANTS } from '../../src/game/data/LivestockEconomy';
import {
  NORTHERN_RANCH_BOUNDS,
  RANCH_EXPANSION_AREAS,
  RANCH_RESERVED_AREAS,
} from '../../src/game/data/NorthernRanchConfig';
import {
  doRanchBuildingsOverlap,
  isBuildingFootprintInPlot,
  RANCH_BUILDING_CATALOG,
} from '../../src/game/data/RanchBuildings';
import {
  getRanchPlotById,
  isTileInRanchPlotFootprint,
  RANCH_PLOTS,
} from '../../src/game/data/RanchPlots';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { ResourceSystem } from '../../src/game/systems/ResourceSystem';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import type { InventorySlot, LivestockFeedItemId, RanchBuildingType } from '../../src/game/types';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import { LivestockCareService } from '../ranch/livestockCareService';
import { LivestockService } from '../ranch/livestockService';
import { RanchBuildingService } from '../ranch/ranchBuildingService';
import { RanchLandService } from '../ranch/ranchLandService';

function countItem(slots: InventorySlot[], itemId: string): number {
  let n = 0;
  for (const s of slots) {
    if (s && s.item === itemId) n += s.quantity;
  }
  return n;
}

function isReachableByBfs(
  map: MapSystem,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number
): boolean {
  const visited = new Set<string>();
  const q: Array<[number, number]> = [[startX, startY]];
  visited.add(`${startX},${startY}`);
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  while (q.length > 0) {
    const [cx, cy] = q.shift()!;
    if (cx === goalX && cy === goalY) return true;
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      if (!map.isWalkable(nx, ny)) continue;
      visited.add(key);
      q.push([nx, ny]);
    }
  }
  return false;
}

async function main() {
  console.log('=== Step 93 Verification Suite ===\n');

  // -------------------------------------------------------------------------
  // 1. Multi-Player Plot Catalog: >= 6 Cow, >= 6 Pig, >= 6 Chicken (22 total)
  // -------------------------------------------------------------------------
  assert.equal(CURRENT_SAVE_VERSION, 2, 'CURRENT_SAVE_VERSION must stay 2');
  assert.equal(MAP_CONFIG.MIN_X, -64, 'MAP_CONFIG.MIN_X must remain unchanged');
  assert.equal(MAP_CONFIG.MIN_Y, -68, 'MAP_CONFIG.MIN_Y must remain unchanged');
  assert.equal(RANCH_RESERVED_AREAS.length, 7, 'Original 7 reserved areas must stay unchanged');
  assert.equal(RANCH_EXPANSION_AREAS.length, 16, 'Must define 16 expansion areas (including Step 94 ranch_cow_pasture_7)');
  assert.equal(RANCH_PLOTS.length, 23, 'Total RANCH_PLOTS must be 23 (7 original + 16 expansion)');

  const cowPlots = RANCH_PLOTS.filter((p) => p.plotType === 'cow_pasture');
  const pigPlots = RANCH_PLOTS.filter((p) => p.plotType === 'pig_pen');
  const chickenPlots = RANCH_PLOTS.filter((p) => p.plotType === 'chicken_coop');
  assert.ok(cowPlots.length >= 6, `Expected >= 6 cow plots, got ${cowPlots.length}`);
  assert.ok(pigPlots.length >= 6, `Expected >= 6 pig plots, got ${pigPlots.length}`);
  assert.ok(chickenPlots.length >= 6, `Expected >= 6 chicken plots, got ${chickenPlots.length}`);

  // Original 7 plot IDs & prices preserved verbatim
  for (const orig of RANCH_RESERVED_AREAS) {
    assert.ok(getRanchPlotById(orig.id), `Original plot preserved: ${orig.id}`);
  }
  assert.equal(getRanchPlotById('ranch_cow_pasture')!.purchasePrice, 3500);
  assert.equal(getRanchPlotById('ranch_pig_area')!.purchasePrice, 2000);
  assert.equal(getRanchPlotById('ranch_chicken_area')!.purchasePrice, 1800);

  // Central Livestock Market & 3 NPC Merchants stay untouched inside NORTHERN_RANCH_BOUNDS
  assert.equal(CENTRAL_LIVESTOCK_MARKET_BOUNDS.minX, 42);
  assert.equal(CENTRAL_LIVESTOCK_MARKET_BOUNDS.maxX, 57);
  assert.equal(CENTRAL_LIVESTOCK_MARKET_BOUNDS.minY, -15);
  assert.equal(CENTRAL_LIVESTOCK_MARKET_BOUNDS.maxY, -11);
  assert.ok(CENTRAL_LIVESTOCK_MARKET_BOUNDS.minX >= NORTHERN_RANCH_BOUNDS.minX);
  assert.equal(LIVESTOCK_MERCHANTS.length, 3);
  console.log(
    `✓ Test 1: Plot catalog verified (${cowPlots.length} cow, ${pigPlots.length} pig, ${chickenPlots.length} chicken, ${RANCH_PLOTS.length} total)`
  );

  // -------------------------------------------------------------------------
  // 2. Zero Overlap, Zero Water/Cliffs/Trees/Rocks, Walkable Roads & 2-Building Capacity
  // -------------------------------------------------------------------------
  const map = new MapSystem();
  const resources = new ResourceSystem();
  resources.generateResources(map);

  const ownerCheck = new Map<string, string>();
  for (const plot of RANCH_PLOTS) {
    for (let ty = plot.bounds.minY; ty <= plot.bounds.maxY; ty++) {
      for (let tx = plot.bounds.minX; tx <= plot.bounds.maxX; tx++) {
        if (!isTileInRanchPlotFootprint(plot, tx, ty, 0)) continue;
        const key = `${tx},${ty}`;
        assert.ok(
          !ownerCheck.has(key),
          `Plot overlap at (${tx},${ty}) between ${ownerCheck.get(key)} and ${plot.id}`
        );
        ownerCheck.set(key, plot.id);

        const tile = map.getTile(tx, ty);
        assert.ok(
          tile !== 'water' && tile !== 'cliff',
          `Invalid terrain ${tile} inside plot ${plot.id} at (${tx},${ty})`
        );
        const blockingNode = resources.nodes.find((n) => n.tileX === tx && n.tileY === ty);
        assert.ok(
          !blockingNode,
          `Resource ${blockingNode?.type} must not block plot ${plot.id} at (${tx},${ty})`
        );
      }
    }

    assert.ok(
      map.isWalkable(plot.entryTile.x, plot.entryTile.y),
      `${plot.id} entryTile (${plot.entryTile.x},${plot.entryTile.y}) must be walkable`
    );
    assert.ok(
      map.isWalkable(plot.signTile.x, plot.signTile.y),
      `${plot.id} signTile (${plot.signTile.x},${plot.signTile.y}) must be walkable`
    );
    assert.ok(
      isReachableByBfs(map, 30, 30, plot.entryTile.x, plot.entryTile.y),
      `${plot.id} entryTile must be reachable from Town Center (30,30)`
    );

    if (
      plot.plotType === 'cow_pasture' ||
      plot.plotType === 'pig_pen' ||
      plot.plotType === 'chicken_coop'
    ) {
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
      let canFit2 = false;
      for (let i = 0; i < spots.length && !canFit2; i++) {
        for (let j = i + 1; j < spots.length; j++) {
          if (!doRanchBuildingsOverlap(spots[i], spots[j], 1)) {
            canFit2 = true;
            break;
          }
        }
      }
      assert.ok(canFit2, `${plot.id} (${plot.widthTiles}x${plot.heightTiles}) must fit 2 ${bType} buildings`);
    }
  }
  console.log('✓ Test 2: Zero overlap, zero obstacles, BFS reachability & 2-building fit passed for all 23 plots');

  // -------------------------------------------------------------------------
  // 3. 6-Player Simultaneous Independent Ownership + Race Lock + Non-Owner Security
  // -------------------------------------------------------------------------
  const farmLedger = new FarmPlotServerLedger();
  const initialGold: Record<string, number> = {
    race_a: 5000,
    race_b: 5000,
    broke_player: 5,
  };
  const initialInv: Record<string, InventorySlot[]> = {
    broke_player: [],
  };
  for (let i = 1; i <= 6; i++) {
    initialGold[`player_${i}`] = 25000;
    initialInv[`player_${i}`] = [];
  }
  farmLedger.hydrateFromStorage({}, initialGold, initialInv);
  const landSvc = new RanchLandService();
  const buildingSvc = new RanchBuildingService();
  const livestockSvc = new LivestockService();
  const careSvc = new LivestockCareService();

  for (let i = 0; i < 6; i++) {
    const uid = `player_${i + 1}`;
    const name = `Farmer ${i + 1}`;
    const cRes = await landSvc.purchasePlotAtomic({
      buyerUid: uid,
      buyerName: name,
      plotId: cowPlots[i].id,
      txId: `buy_cow_${i}`,
      farmLedger,
    });
    const pRes = await landSvc.purchasePlotAtomic({
      buyerUid: uid,
      buyerName: name,
      plotId: pigPlots[i].id,
      txId: `buy_pig_${i}`,
      farmLedger,
    });
    const chRes = await landSvc.purchasePlotAtomic({
      buyerUid: uid,
      buyerName: name,
      plotId: chickenPlots[i].id,
      txId: `buy_ch_${i}`,
      farmLedger,
    });
    assert.equal(cRes.ok, true, `${uid} must buy ${cowPlots[i].id}`);
    assert.equal(pRes.ok, true, `${uid} must buy ${pigPlots[i].id}`);
    assert.equal(chRes.ok, true, `${uid} must buy ${chickenPlots[i].id}`);
  }

  // Verify zero mixed ownership across all 18 species plots
  for (let i = 0; i < 6; i++) {
    const uid = `player_${i + 1}`;
    assert.equal(landSvc.getOwner(cowPlots[i].id)?.ownerId, uid);
    assert.equal(landSvc.getOwner(pigPlots[i].id)?.ownerId, uid);
    assert.equal(landSvc.getOwner(chickenPlots[i].id)?.ownerId, uid);
  }

  // Player 2 cannot buy Player 1's already-owned plot
  const crossBuy = await landSvc.purchasePlotAtomic({
    buyerUid: 'player_2',
    buyerName: 'Farmer 2',
    plotId: cowPlots[0].id,
    txId: 'steal_attempt_1',
    farmLedger,
  });
  assert.equal(crossBuy.ok, false, 'Non-owner must be rejected from buying owned plot');
  assert.equal(landSvc.getOwner(cowPlots[0].id)?.ownerId, 'player_1');

  // Non-owner cannot place a building on Player 1's plot
  const p1Plot = cowPlots[0];
  const stolenBuild = await buildingSvc.placeBuildingAtomic({
    actorUid: 'player_2',
    actorName: 'Farmer 2',
    type: 'cow_barn',
    ranchPlotId: p1Plot.id,
    tileX: p1Plot.bounds.minX + 2,
    tileY: p1Plot.bounds.minY + 1,
    ranchLandService: landSvc,
    serverMap: map,
  });
  assert.equal(stolenBuild.ok, false, 'Non-owner must not build on another player plot');

  // Concurrent double-buy race on an unowned plot (`ranch_house_site`): strictly 1 wins
  const [rA, rB] = await Promise.all([
    landSvc.purchasePlotAtomic({
      buyerUid: 'race_a',
      buyerName: 'Race A',
      plotId: 'ranch_house_site',
      txId: 'race_tx_a',
      farmLedger,
    }),
    landSvc.purchasePlotAtomic({
      buyerUid: 'race_b',
      buyerName: 'Race B',
      plotId: 'ranch_house_site',
      txId: 'race_tx_b',
      farmLedger,
    }),
  ]);
  assert.equal([rA.ok, rB.ok].filter(Boolean).length, 1, 'Exactly one concurrent buyer must succeed');
  const winnerGold = farmLedger.getPlayerGold(rA.ok ? 'race_a' : 'race_b');
  const loserGold = farmLedger.getPlayerGold(rA.ok ? 'race_b' : 'race_a');
  assert.equal(winnerGold, 2500);
  assert.equal(loserGold, 5000);
  console.log('✓ Test 3: 6-player ownership isolation, non-owner guard & concurrent race lock verified');

  // -------------------------------------------------------------------------
  // 4. All 3 NPC Merchant Feed Purchases (x1/x5/x10), Inventory & Manual-Only Consumption
  // -------------------------------------------------------------------------
  const buyerUid = 'player_1';
  const beforeGold = farmLedger.getPlayerGold(buyerUid);

  // Player 1 buys one chicken so we can prove buying feed does NOT auto-feed it
  const boughtChicken = await livestockSvc.purchaseAnimalAtomic({
    buyerUid,
    buyerName: 'Farmer 1',
    animalType: 'chicken',
    ranchPlotId: chickenPlots[0].id,
    requestedGender: 'female',
    txId: 'buy_ch_manual_check',
    ranchLandService: landSvc,
    farmLedger,
  });
  assert.equal(boughtChicken.ok, true);
  const goldAfterChicken = farmLedger.getPlayerGold(buyerUid);
  assert.equal(goldAfterChicken, beforeGold - 500);

  const feedTests: Array<{ itemId: LivestockFeedItemId; qty: number; expectedPrice: number }> = [
    { itemId: 'chicken_feed', qty: 10, expectedPrice: LIVESTOCK_BREEDING_RUNTIME_CONFIG.chicken.feedPrice },
    { itemId: 'pig_feed', qty: 5, expectedPrice: LIVESTOCK_BREEDING_RUNTIME_CONFIG.pig.feedPrice },
    { itemId: 'cow_feed', qty: 1, expectedPrice: LIVESTOCK_BREEDING_RUNTIME_CONFIG.cow.feedPrice },
  ];
  let expectedGold = goldAfterChicken;
  for (const ft of feedTests) {
    const res = await careSvc.buyFeedAtomic({
      buyerUid,
      itemId: ft.itemId,
      quantity: ft.qty,
      txId: `step93_feed_${ft.itemId}`,
      farmLedger,
    });
    assert.equal(res.ok, true, `Feed purchase must succeed for ${ft.itemId}`);
    expectedGold -= ft.qty * ft.expectedPrice;
    assert.equal(farmLedger.getPlayerGold(buyerUid), expectedGold);
    assert.equal(countItem(farmLedger.getPlayerInventory(buyerUid), ft.itemId), ft.qty);

    // Idempotent retry must NOT double-charge
    const retry = await careSvc.buyFeedAtomic({
      buyerUid,
      itemId: ft.itemId,
      quantity: ft.qty,
      txId: `step93_feed_${ft.itemId}`,
      farmLedger,
    });
    assert.equal(retry.ok, true);
    assert.equal(farmLedger.getPlayerGold(buyerUid), expectedGold);
    assert.equal(countItem(farmLedger.getPlayerInventory(buyerUid), ft.itemId), ft.qty);
  }

  // Verify feed was NOT auto-consumed and animal was NOT auto-fed
  const chickenRecord = livestockSvc.getAnimal(boughtChicken.animal!.animalId)!;
  assert.equal(Boolean(chickenRecord.isFedToday), false, 'Buying feed must NEVER auto-feed animals');
  assert.equal(countItem(farmLedger.getPlayerInventory(buyerUid), 'chicken_feed'), 10);

  // Insufficient Gold rejected cleanly
  const poorRes = await careSvc.buyFeedAtomic({
    buyerUid: 'broke_player',
    itemId: 'cow_feed',
    quantity: 1,
    txId: 'poor_buy_1',
    farmLedger,
  });
  assert.equal(poorRes.ok, false);
  assert.equal(farmLedger.getPlayerGold('broke_player'), 5);
  assert.equal(countItem(farmLedger.getPlayerInventory('broke_player'), 'cow_feed'), 0);
  console.log('✓ Test 4: NPC merchant feed purchases (x1/x5/x10), idempotency, inventory & manual-only feed verified');

  // -------------------------------------------------------------------------
  // 5. UI Source Guards (Feed moved to LivestockShopModal; removed from RanchManagementModal)
  // -------------------------------------------------------------------------
  const shopSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/LivestockShopModal.tsx'),
    'utf8'
  );
  const mgmtSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/RanchManagementModal.tsx'),
    'utf8'
  );
  assert.ok(shopSrc.includes('onBuyFeed'), 'LivestockShopModal must wire onBuyFeed');
  assert.ok(shopSrc.includes('[1, 5, 10]'), 'LivestockShopModal must expose x1/x5/x10 selector');
  assert.ok(shopSrc.includes("shopTab === 'feed'"), 'LivestockShopModal must include Feed tab');
  assert.ok(!mgmtSrc.includes("id: 'feed_shop'"), 'RanchManagementModal must no longer render feed_shop tab');
  assert.ok(!mgmtSrc.includes('onBuyFeed'), 'RanchManagementModal must no longer take onBuyFeed prop');
  assert.ok(mgmtSrc.includes("id: 'care'"), 'RanchManagementModal must preserve manual feeding care tab');
  assert.ok(
    mgmtSrc.includes('Central Livestock Market'),
    'RanchManagementModal care tab should guide players to Central Livestock Market merchants'
  );
  console.log('✓ Test 5: UI source guards verified (LivestockShopModal feed shop + RanchManagementModal cleanup)');

  console.log('\nALL 5 STEP 93 VERIFICATION TESTS PASSED');
}

main().catch((err) => {
  console.error('STEP 93 TEST FAILED:', err);
  process.exit(1);
});
