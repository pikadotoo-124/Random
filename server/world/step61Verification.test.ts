/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import {
  FARM_PLOTS,
  ITEMS,
  MERCHANT_CATALOG,
  SHOP_CATEGORIES,
} from '../../src/game/constants';
import {
  SHOP_DIRECTORY_GROUP_LABELS,
  buildShopDirectoryEntries,
} from '../../src/game/data/BuildingCatalog';
import {
  CROP_CATALOG_LIST,
  CROP_CATEGORIES,
  CROP_GROWTH_STAGE_LABELS_MY,
  computeSeedPrice,
  getCropByHarvestItemId,
  getCropById,
  getCropBySeedItemId,
  getCropSpriteTextureKey,
  isHarvestCropItemId,
  isSeedItemId,
} from '../../src/game/farming/cropCatalog';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import {
  DEFAULT_DAY_DURATION_MS,
  computeWorldClockSnapshot,
} from '../../src/game/systems/WorldClockShared';
import {
  FarmCropTilesMap,
  FarmPlotOwnersMap,
  InventorySlot,
  PlacedBuilding,
} from '../../src/game/types';
import { MAX_INVENTORY_SLOTS, createStarterInventorySlots } from '../economy/inventoryAuthority';
import {
  computeCropStateWithClock,
  createPlantedCropRecord,
  cropTileKey,
  normalizeFarmCropTiles,
  reconcileAllCropsWithClock,
  stageFromGrowthRatio,
  validateHarvestCropTarget,
  validatePlantCropTarget,
  waterAllCropsInPlot,
  waterSingleCropTile,
} from '../farm/cropGrowthService';
import { FarmPlotServerLedger } from '../farm/farmPlotService';

function createOwnersFixture(): FarmPlotOwnersMap {
  const plot1 = FARM_PLOTS[0];
  const plot2 = FARM_PLOTS[1];
  return {
    [plot1.id]: {
      plotId: plot1.id,
      ownerId: 'uid_farmer_a',
      ownerName: 'FarmerA',
      purchasedAt: 1_750_000_000_000,
      pricePaid: plot1.purchasePrice,
    },
    [plot2.id]: {
      plotId: plot2.id,
      ownerId: 'uid_farmer_b',
      ownerName: 'FarmerB',
      purchasedAt: 1_750_000_000_100,
      pricePaid: plot2.purchasePrice,
    },
  };
}

function testCatalogItemsShopAndDirectory(): void {
  assert.equal(CROP_CATALOG_LIST.length, 20, 'Step 61 must define exactly 20 crop species');
  assert.equal(CROP_CATEGORIES.length, 4, 'Must define 4 crop categories');

  for (const cat of CROP_CATEGORIES) {
    const count = CROP_CATALOG_LIST.filter((c) => c.category === cat.id).length;
    assert.equal(count, 5, `Crop category ${cat.id} should contain 5 crops`);
  }

  assert.ok(
    SHOP_CATEGORIES.some((c) => c.id === 'seeds'),
    'SHOP_CATEGORIES must include seeds category'
  );

  // Guard Step 59 Shop Directory invariant (must stay 5 groups)
  assert.equal(Object.keys(SHOP_DIRECTORY_GROUP_LABELS).length, 5);
  const directory = buildShopDirectoryEntries();

  for (const crop of CROP_CATALOG_LIST) {
    // 1% seed price formula verification
    const expectedSeedPrice = Math.max(1, Math.ceil(0.01 * crop.harvestYield * crop.sellPrice));
    assert.equal(
      crop.seedPrice,
      expectedSeedPrice,
      `Seed price mismatch for ${crop.id}: expected ${expectedSeedPrice}, got ${crop.seedPrice}`
    );
    assert.equal(computeSeedPrice(crop.harvestYield, crop.sellPrice), expectedSeedPrice);

    // Registry & lookup helpers
    assert.equal(getCropById(crop.id)?.id, crop.id);
    assert.equal(getCropBySeedItemId(crop.seedItemId)?.id, crop.id);
    assert.equal(getCropByHarvestItemId(crop.cropItemId)?.id, crop.id);
    assert.equal(isSeedItemId(crop.seedItemId), true);
    assert.equal(isHarvestCropItemId(crop.cropItemId), true);

    // ITEMS registration (seeds vs harvested crops)
    const seedDef = ITEMS[crop.seedItemId];
    const cropDef = ITEMS[crop.cropItemId];
    assert.ok(seedDef, `Missing ITEMS entry for ${crop.seedItemId}`);
    assert.ok(cropDef, `Missing ITEMS entry for ${crop.cropItemId}`);
    assert.equal(seedDef.category, 'seed');
    assert.equal(seedDef.buyPrice, expectedSeedPrice);
    assert.equal(cropDef.category, 'crop');
    assert.equal(cropDef.sellPrice, crop.sellPrice);

    // MERCHANT_CATALOG registration
    const shopSeed = MERCHANT_CATALOG.find((e) => e.id === crop.seedItemId);
    assert.ok(shopSeed, `Missing MERCHANT_CATALOG entry for ${crop.seedItemId}`);
    assert.equal(shopSeed.category, 'seeds');
    assert.equal(shopSeed.price, expectedSeedPrice);

    // Shop Directory entry registration
    const dirCrop = directory.find((d) => d.id === crop.cropItemId);
    assert.ok(dirCrop, `Missing Shop Directory entry for ${crop.cropItemId}`);

    // Sprite keys 0..4 and Myanmar labels
    for (let s = 0 as 0 | 1 | 2 | 3 | 4; s <= 4; s = (s + 1) as 0 | 1 | 2 | 3 | 4) {
      assert.equal(getCropSpriteTextureKey(crop.id, s), `crop_${crop.id}_s${s}`);
      assert.ok(CROP_GROWTH_STAGE_LABELS_MY[s]);
    }
  }

  console.log('✓ 20 crops, 4 categories, 1% seed pricing, ITEMS, Merchant Shop & 5-group Directory verified');
}

async function testSeedShopAndCropEconomy(): Promise<void> {
  const ledger = new FarmPlotServerLedger();
  const uid = 'uid_shop_tester';
  ledger.seedAuthoritativeGold(uid, 500, true);
  ledger.seedAuthoritativeInventory(uid, createStarterInventorySlots(), true);
  ledger.seedAuthoritativeClothing(uid, [], true);

  // Buy 10 Rice seeds (seedPrice = ceil(0.01 * 3 * 20) = 1g -> 10g total)
  const buy10 = await ledger.applyVerifiedShopTradeAtomic({
    uid,
    payload: { txId: 'tx_buy_rice_10', action: 'buy_item', itemId: 'seed_rice', quantity: 10 },
  });
  assert.equal(buy10.ok, true);
  assert.equal(buy10.balance, 490);
  assert.equal(
    buy10.inventorySlots?.find((s) => s.item === 'seed_rice')?.quantity,
    10
  );

  // Buy 5 Watermelon seeds (seedPrice = ceil(0.01 * 2 * 65) = ceil(1.3) = 2g -> 10g total)
  const buy5 = await ledger.applyVerifiedShopTradeAtomic({
    uid,
    payload: { txId: 'tx_buy_melon_5', action: 'buy_item', itemId: 'seed_watermelon', quantity: 5 },
  });
  assert.equal(buy5.ok, true);
  assert.equal(buy5.balance, 480);

  // Deduplicated retry should not double-charge
  const dupBuy = await ledger.applyVerifiedShopTradeAtomic({
    uid,
    payload: { txId: 'tx_buy_melon_5', action: 'buy_item', itemId: 'seed_watermelon', quantity: 5 },
  });
  assert.equal(dupBuy.ok, true);
  assert.equal(dupBuy.deduplicated, true);
  assert.equal(dupBuy.balance, 480);

  // Selling starter tool remains blocked
  const sellAxe = await ledger.applyVerifiedShopTradeAtomic({
    uid,
    payload: { txId: 'tx_sell_axe', action: 'sell_item', itemId: 'axe_basic', quantity: 1 },
  });
  assert.equal(sellAxe.ok, false);
  assert.equal(sellAxe.code, 'STARTER_TOOL_LOCKED');

  console.log('✓ Server Seed Shop x1/x5/x10 purchase, pricing, deduplication & tool protection verified');
}

async function testPlantingValidationAtomicAndRollback(): Promise<void> {
  const owners = createOwnersFixture();
  const plot1 = FARM_PLOTS[0];
  const plot2 = FARM_PLOTS[1];
  const unownedPlot = FARM_PLOTS[2];

  let crops: FarmCropTilesMap = {};
  const placedBuildings: PlacedBuilding[] = [
    {
      id: 'b_storage_in_plot1',
      type: 'storage_box',
      tileX: plot1.bounds.minX + 1,
      tileY: plot1.bounds.minY + 1,
      width: 1,
      height: 1,
      ownerId: 'uid_farmer_a',
      placedBy: 'FarmerA',
      createdAt: 1_750_000_000_000,
    },
  ];

  // Outside plot rejected
  const outRes = validatePlantCropTarget({
    uid: 'uid_farmer_a',
    tx: 10,
    ty: 10,
    seedItemId: 'seed_rice',
    owners,
    crops,
    placedBuildings,
  });
  assert.equal(outRes.ok, false);
  assert.equal(outRes.code, 'OUTSIDE_FARM_PLOT');

  // Unowned plot rejected
  const unownedRes = validatePlantCropTarget({
    uid: 'uid_farmer_a',
    tx: unownedPlot.bounds.minX,
    ty: unownedPlot.bounds.minY,
    seedItemId: 'seed_rice',
    owners,
    crops,
    placedBuildings,
  });
  assert.equal(unownedRes.ok, false);
  assert.equal(unownedRes.code, 'PLOT_UNOWNED');

  // Other player's plot rejected
  const otherOwnerRes = validatePlantCropTarget({
    uid: 'uid_farmer_a',
    tx: plot2.bounds.minX,
    ty: plot2.bounds.minY,
    seedItemId: 'seed_rice',
    owners,
    crops,
    placedBuildings,
  });
  assert.equal(otherOwnerRes.ok, false);
  assert.equal(otherOwnerRes.code, 'NOT_PLOT_OWNER');

  // Tile occupied by building/fence rejected
  const bldgRes = validatePlantCropTarget({
    uid: 'uid_farmer_a',
    tx: plot1.bounds.minX + 1,
    ty: plot1.bounds.minY + 1,
    seedItemId: 'seed_rice',
    owners,
    crops,
    placedBuildings,
  });
  assert.equal(bldgRes.ok, false);
  assert.equal(bldgRes.code, 'TILE_OCCUPIED_BY_BUILDING');

  // Valid tile in owned plot
  const tx = plot1.bounds.minX + 2;
  const ty = plot1.bounds.minY + 2;
  const validRes = validatePlantCropTarget({
    uid: 'uid_farmer_a',
    tx,
    ty,
    seedItemId: 'seed_tomato',
    owners,
    crops,
    placedBuildings,
  });
  assert.equal(validRes.ok, true);
  assert.ok(validRes.plot && validRes.spec && validRes.key);

  const ledger = new FarmPlotServerLedger();
  ledger.seedAuthoritativeGold('uid_farmer_a', 100, true);
  ledger.seedAuthoritativeInventory(
    'uid_farmer_a',
    [...createStarterInventorySlots(), { item: 'seed_tomato', quantity: 3 }],
    true
  );
  ledger.seedAuthoritativeClothing('uid_farmer_a', [], true);

  const clearNoonMs = 20_100 * 86_400_000 + Math.round((12 / 24) * DEFAULT_DAY_DURATION_MS);
  const clearClock = computeWorldClockSnapshot(clearNoonMs);

  // Persist failure triggers atomic rollback of both seed & world crop tile
  const failRecord = createPlantedCropRecord({
    uid: 'uid_farmer_a',
    ownerName: 'FarmerA',
    tx,
    ty,
    plot: validRes.plot!,
    spec: validRes.spec!,
    clock: clearClock,
    nowMs: clearNoonMs,
  });
  const failCommit = await ledger.consumeSeedAndPlantAtomic({
    uid: 'uid_farmer_a',
    txId: 'plant_fail_1',
    seedItemId: 'seed_tomato',
    commitWorld: () => {
      crops[validRes.key!] = failRecord;
    },
    rollbackWorld: () => {
      delete crops[validRes.key!];
    },
    persist: async () => {
      throw new Error('DO storage timeout');
    },
  });
  assert.equal(failCommit.ok, false);
  assert.equal(failCommit.code, 'PERSIST_FAILED');
  assert.equal(crops[validRes.key!], undefined, 'World crop tile must roll back on persist error');
  assert.equal(
    ledger.getPlayerInventory('uid_farmer_a').find((s) => s.item === 'seed_tomato')?.quantity,
    3,
    'Seed quantity must roll back on persist error'
  );

  // Successful atomic plant
  const okCommit = await ledger.consumeSeedAndPlantAtomic({
    uid: 'uid_farmer_a',
    txId: 'plant_ok_1',
    seedItemId: 'seed_tomato',
    commitWorld: () => {
      crops[validRes.key!] = failRecord;
    },
    rollbackWorld: () => {
      delete crops[validRes.key!];
    },
    persist: async () => undefined,
  });
  assert.equal(okCommit.ok, true);
  assert.ok(crops[validRes.key!]);
  assert.equal(
    okCommit.inventorySlots.find((s) => s.item === 'seed_tomato')?.quantity,
    2
  );

  // Planting again on the same tile rejected
  const dupTile = validatePlantCropTarget({
    uid: 'uid_farmer_a',
    tx,
    ty,
    seedItemId: 'seed_tomato',
    owners,
    crops,
    placedBuildings,
  });
  assert.equal(dupTile.ok, false);
  assert.equal(dupTile.code, 'TILE_ALREADY_PLANTED');

  // Same txId retry deduplicated without deducting another seed
  const retryPlant = await ledger.consumeSeedAndPlantAtomic({
    uid: 'uid_farmer_a',
    txId: 'plant_ok_1',
    seedItemId: 'seed_tomato',
    commitWorld: () => undefined,
    rollbackWorld: () => undefined,
  });
  assert.equal(retryPlant.ok, true);
  assert.equal(retryPlant.deduplicated, true);
  assert.equal(
    ledger.getPlayerInventory('uid_farmer_a').find((s) => s.item === 'seed_tomato')?.quantity,
    2
  );

  console.log('✓ Planting ownership, building overlap, atomic seed consumption & rollback verified');
}

function testWateringRainAndGrowthStages(): void {
  const owners = createOwnersFixture();
  const plot1 = FARM_PLOTS[0];
  const tx = plot1.bounds.minX + 3;
  const ty = plot1.bounds.minY + 3;
  const key = cropTileKey(tx, ty);

  // Use Wheat (growthDays = 2) on an even epoch day (clear summer)
  const wheatSpec = getCropById('wheat')!;
  assert.equal(wheatSpec.growthDays, 2);

  // Pick a fixed reference timestamp aligned cleanly to start of an in-game cycle
  const cycleStartMs =
    Math.floor((20_100 * 86_400_000) / DEFAULT_DAY_DURATION_MS) * DEFAULT_DAY_DURATION_MS;
  const day0Clock = computeWorldClockSnapshot(cycleStartMs + Math.round(0.25 * DEFAULT_DAY_DURATION_MS));

  let crops: FarmCropTilesMap = {
    [key]: createPlantedCropRecord({
      uid: 'uid_farmer_a',
      ownerName: 'FarmerA',
      tx,
      ty,
      plot: plot1,
      spec: wheatSpec,
      clock: day0Clock,
      nowMs: day0Clock.serverTimeMs,
    }),
  };
  // Force clear weather on day 0 for deterministic dry test
  const clearDay0Clock = { ...day0Clock, weather: 'clear' as const, isRainyDay: false, rainIntensity: 0 };
  crops[key] = createPlantedCropRecord({
    uid: 'uid_farmer_a',
    ownerName: 'FarmerA',
    tx,
    ty,
    plot: plot1,
    spec: wheatSpec,
    clock: clearDay0Clock,
    nowMs: clearDay0Clock.serverTimeMs,
  });
  assert.equal(crops[key].stage, 0);
  assert.equal(crops[key].wateredToday, false);

  // Advance 2 full days WITHOUT watering -> growth MUST stall at stage 0!
  const clearDay2Clock = {
    ...computeWorldClockSnapshot(cycleStartMs + 2 * DEFAULT_DAY_DURATION_MS + Math.round(0.5 * DEFAULT_DAY_DURATION_MS)),
    weather: 'clear' as const,
    isRainyDay: false,
    rainIntensity: 0,
  };
  const stalled = computeCropStateWithClock(crops[key], clearDay2Clock, clearDay2Clock.serverTimeMs);
  assert.equal(stalled.nextCrop.creditedWaterDays, 0, 'Unwatered days must NOT credit growth');
  assert.equal(stalled.nextCrop.stage, 0, 'Unwatered crop must remain at Stage 0');
  assert.equal(stalled.nextCrop.readyToHarvest, false);

  // Empty tile manual watering rejected
  const emptyWater = waterSingleCropTile({
    uid: 'uid_farmer_b',
    tx: FARM_PLOTS[1].bounds.minX,
    ty: FARM_PLOTS[1].bounds.minY,
    owners,
    crops,
    clock: clearDay2Clock,
    nowMs: clearDay2Clock.serverTimeMs,
  });
  assert.equal(emptyWater.ok, false);
  assert.equal(emptyWater.code, 'NO_CROP');

  // Crop inside an unowned plot cannot be watered by another player
  const unownedKey = `${FARM_PLOTS[1].bounds.minX},${FARM_PLOTS[1].bounds.minY}`;
  const unownedOwners = { [FARM_PLOTS[0].id]: owners[FARM_PLOTS[0].id] };
  const unownedWater = waterSingleCropTile({
    uid: 'uid_farmer_b',
    tx: FARM_PLOTS[1].bounds.minX,
    ty: FARM_PLOTS[1].bounds.minY,
    owners: unownedOwners,
    crops: {
      ...crops,
      [unownedKey]: {
        ...crops[key],
        key: unownedKey,
        plotId: FARM_PLOTS[1].id,
        tx: FARM_PLOTS[1].bounds.minX,
        ty: FARM_PLOTS[1].bounds.minY,
      },
    },
    clock: clearDay2Clock,
    nowMs: clearDay2Clock.serverTimeMs,
  });
  assert.equal(unownedWater.ok, false);
  assert.equal(unownedWater.code, 'NOT_PLOT_OWNER');

  // Step 80: Cooperative neighbor watering on Day 2 succeeds while preserving ownerId & ownerName
  const helperWater = waterSingleCropTile({
    uid: 'uid_farmer_b',
    tx,
    ty,
    owners,
    crops,
    clock: clearDay2Clock,
    nowMs: clearDay2Clock.serverTimeMs,
  });
  assert.equal(helperWater.ok, true);
  assert.equal(helperWater.crop?.wateredToday, true);
  assert.equal(helperWater.crop?.waterSource, 'manual');
  assert.equal(helperWater.crop?.ownerId, 'uid_farmer_a');
  assert.equal(helperWater.crop?.ownerName, 'FarmerA');
  crops = helperWater.nextCrops;

  // Duplicate manual watering on same day rejected
  const dupWater = waterSingleCropTile({
    uid: 'uid_farmer_a',
    tx,
    ty,
    owners,
    crops,
    clock: clearDay2Clock,
    nowMs: clearDay2Clock.serverTimeMs + 5000,
  });
  assert.equal(dupWater.ok, false);
  assert.equal(dupWater.code, 'ALREADY_WATERED_TODAY');

  // Later in Day 2 (nearly full day elapsed since watering) -> stage reaches 1..2
  const lateDay2Ms = clearDay2Clock.serverTimeMs + Math.round(0.8 * DEFAULT_DAY_DURATION_MS);
  const lateDay2Clock = { ...clearDay2Clock, serverTimeMs: lateDay2Ms };
  const midGrowth = computeCropStateWithClock(crops[key], lateDay2Clock, lateDay2Ms);
  assert.ok(midGrowth.nextCrop.stage >= 1 && midGrowth.nextCrop.stage <= 2);

  // Day 3 with RAIN weather automatically waters crop once and advances stage further!
  const day3RainMs = cycleStartMs + 3 * DEFAULT_DAY_DURATION_MS + Math.round(0.35 * DEFAULT_DAY_DURATION_MS);
  const rainDay3Clock = {
    ...computeWorldClockSnapshot(day3RainMs),
    dayNumber: clearDay2Clock.dayNumber + 1,
    weather: 'rain' as const,
    isRainyDay: true,
    rainIntensity: 0.9,
  };
  const rainReconcile = reconcileAllCropsWithClock({
    crops,
    clock: rainDay3Clock,
    nowMs: day3RainMs,
  });
  assert.equal(rainReconcile.changed, true);
  crops = rainReconcile.nextCrops;
  assert.equal(crops[key].creditedWaterDays, 1);
  assert.equal(crops[key].waterSource, 'rain');
  assert.equal(crops[key].wateredToday, true);
  assert.ok(crops[key].stage >= 2);

  // Day 4 after rain day completes -> 2/2 credited water days -> Stage 4 Ready to Harvest!
  const day4Ms = day3RainMs + DEFAULT_DAY_DURATION_MS;
  const day4Clock = {
    ...computeWorldClockSnapshot(day4Ms),
    dayNumber: rainDay3Clock.dayNumber + 1,
    weather: 'clear' as const,
    isRainyDay: false,
    rainIntensity: 0,
  };
  const ripeRes = computeCropStateWithClock(crops[key], day4Clock, day4Ms);
  crops[key] = ripeRes.nextCrop;
  assert.equal(crops[key].creditedWaterDays, 2);
  assert.equal(crops[key].stage, 4);
  assert.equal(crops[key].readyToHarvest, true);

  // Check stage progression thresholds cleanly map 0 -> 1 -> 2 -> 3 -> 4
  assert.equal(stageFromGrowthRatio(0), 0);
  assert.equal(stageFromGrowthRatio(0.15), 1);
  assert.equal(stageFromGrowthRatio(0.42), 2);
  assert.equal(stageFromGrowthRatio(0.75), 3);
  assert.equal(stageFromGrowthRatio(1.0), 4);

  // Test plot-wide batch watering (`waterAllCropsInPlot`) skips ripe crops and waters dry sprouting ones
  const tx2 = plot1.bounds.minX + 4;
  const ty2 = plot1.bounds.minY + 4;
  const key2 = cropTileKey(tx2, ty2);
  crops[key2] = createPlantedCropRecord({
    uid: 'uid_farmer_a',
    ownerName: 'FarmerA',
    tx: tx2,
    ty: ty2,
    plot: plot1,
    spec: getCropById('rice')!,
    clock: day4Clock,
    nowMs: day4Ms,
  });
  const batchWater = waterAllCropsInPlot({
    uid: 'uid_farmer_a',
    plotId: plot1.id,
    owners,
    crops,
    clock: day4Clock,
    nowMs: day4Ms,
  });
  assert.equal(batchWater.changed, true);
  assert.equal(batchWater.wateredCount, 1, 'Only dry immature rice crop should be watered, ripe wheat skipped');
  assert.equal(batchWater.nextCrops[key2].wateredToday, true);

  console.log('✓ Water-dependent growth (stall when dry, 0..4 stages, rain auto-water & plot watering) verified');
}

async function testHarvestValidationAtomicAndBagFullSafety(): Promise<void> {
  const owners = createOwnersFixture();
  const plot1 = FARM_PLOTS[0];
  const tx = plot1.bounds.minX + 5;
  const ty = plot1.bounds.minY + 5;
  const key = cropTileKey(tx, ty);
  const grapeSpec = getCropById('grape')!; // growthDays = 7, harvestYield = 4

  const baseMs = 20_200 * 86_400_000;
  const clearClock = {
    ...computeWorldClockSnapshot(baseMs),
    weather: 'clear' as const,
    isRainyDay: false,
    rainIntensity: 0,
  };

  let crops: FarmCropTilesMap = {
    [key]: createPlantedCropRecord({
      uid: 'uid_farmer_a',
      ownerName: 'FarmerA',
      tx,
      ty,
      plot: plot1,
      spec: grapeSpec,
      clock: clearClock,
      nowMs: baseMs,
    }),
  };

  // Immature harvest blocked
  const immatureHarvest = validateHarvestCropTarget({
    uid: 'uid_farmer_a',
    tx,
    ty,
    owners,
    crops,
    clock: clearClock,
    nowMs: baseMs,
  });
  assert.equal(immatureHarvest.ok, false);
  assert.equal(immatureHarvest.code, 'CROP_NOT_READY');

  // Advance crop to Stage 4
  crops[key] = {
    ...crops[key],
    creditedWaterDays: grapeSpec.growthDays,
    stage: 4,
    growthProgressRatio: 1,
    readyToHarvest: true,
  };

  // Non-owner harvest blocked
  const intruderHarvest = validateHarvestCropTarget({
    uid: 'uid_farmer_b',
    tx,
    ty,
    owners,
    crops,
    clock: clearClock,
    nowMs: baseMs,
  });
  assert.equal(intruderHarvest.ok, false);
  assert.equal(intruderHarvest.code, 'NOT_PLOT_OWNER');

  // Full-bag harvest blocked safely without removing ripe crop
  const fullBagSlots: InventorySlot[] = Array.from({ length: MAX_INVENTORY_SLOTS }, (_, i) =>
    i === 0
      ? { item: 'axe_basic', quantity: 1 }
      : i === 1
      ? { item: 'pickaxe_basic', quantity: 1 }
      : i === 2
      ? { item: 'rod_basic', quantity: 1 }
      : { item: 'wood', quantity: 99 }
  );

  const fullLedger = new FarmPlotServerLedger();
  fullLedger.seedAuthoritativeGold('uid_farmer_a', 100, true);
  fullLedger.seedAuthoritativeInventory('uid_farmer_a', fullBagSlots, true);
  fullLedger.seedAuthoritativeClothing('uid_farmer_a', [], true);

  const fullAttempt = await fullLedger.harvestCropAndGrantAtomic({
    uid: 'uid_farmer_a',
    txId: 'harvest_full_1',
    cropItemId: grapeSpec.cropItemId,
    quantity: grapeSpec.harvestYield,
    commitWorld: () => {
      delete crops[key];
    },
    rollbackWorld: () => {
      // no-op
    },
  });
  assert.equal(fullAttempt.ok, false);
  assert.equal(fullAttempt.code, 'INVENTORY_FULL');
  assert.ok(crops[key], 'Ripe crop MUST stay on the farm tile when inventory is full');

  // Open-bag harvest succeeds, grants exact harvestYield (4 grapes), removes crop tile
  const okLedger = new FarmPlotServerLedger();
  okLedger.seedAuthoritativeGold('uid_farmer_a', 100, true);
  okLedger.seedAuthoritativeInventory('uid_farmer_a', createStarterInventorySlots(), true);
  okLedger.seedAuthoritativeClothing('uid_farmer_a', [], true);

  const readyCheck = validateHarvestCropTarget({
    uid: 'uid_farmer_a',
    tx,
    ty,
    owners,
    crops,
    clock: clearClock,
    nowMs: baseMs,
  });
  assert.equal(readyCheck.ok, true);

  const savedTile = crops[key];
  const harvestOk = await okLedger.harvestCropAndGrantAtomic({
    uid: 'uid_farmer_a',
    txId: 'harvest_ok_1',
    cropItemId: grapeSpec.cropItemId,
    quantity: grapeSpec.harvestYield,
    commitWorld: () => {
      delete crops[key];
    },
    rollbackWorld: () => {
      crops[key] = savedTile;
    },
    persist: async () => undefined,
  });
  assert.equal(harvestOk.ok, true);
  assert.equal(harvestOk.quantity, 4);
  assert.equal(crops[key], undefined, 'Harvested crop tile should be cleared after success');
  assert.equal(
    harvestOk.inventorySlots.find((s) => s.item === 'crop_grape')?.quantity,
    4
  );

  // Verify duplicate harvest txId does not double-grant
  const dupHarvest = await okLedger.harvestCropAndGrantAtomic({
    uid: 'uid_farmer_a',
    txId: 'harvest_ok_1',
    cropItemId: grapeSpec.cropItemId,
    quantity: grapeSpec.harvestYield,
    commitWorld: () => undefined,
    rollbackWorld: () => undefined,
  });
  assert.equal(dupHarvest.ok, true);
  assert.equal(dupHarvest.deduplicated, true);
  assert.equal(
    okLedger.getPlayerInventory('uid_farmer_a').find((s) => s.item === 'crop_grape')?.quantity,
    4
  );

  // Sell harvested grapes for 4 * 35g = 140g
  const sellGrapes = await okLedger.applyVerifiedShopTradeAtomic({
    uid: 'uid_farmer_a',
    payload: { txId: 'sell_grapes_1', action: 'sell_item', itemId: 'crop_grape', quantity: 4 },
  });
  assert.equal(sellGrapes.ok, true);
  assert.equal(sellGrapes.balance, 240);
  assert.equal(
    sellGrapes.inventorySlots?.find((s) => s.item === 'crop_grape'),
    undefined
  );

  // Persistence normalization check (invalid coordinates/unknown crops stripped, valid preserved)
  const normalized = normalizeFarmCropTiles({
    bad_tile: { tx: 1, ty: 1, cropId: 'rice', ownerId: 'uid_farmer_a' },
    [cropTileKey(plot1.bounds.minX, plot1.bounds.minY)]: {
      tx: plot1.bounds.minX,
      ty: plot1.bounds.minY,
      cropId: 'sunflower',
      ownerId: 'uid_farmer_a',
      ownerName: 'FarmerA',
      stage: 3,
      creditedWaterDays: 2,
      growthProgressRatio: 0.72,
    },
  });
  assert.equal(Object.keys(normalized).length, 1);
  assert.equal(normalized[cropTileKey(plot1.bounds.minX, plot1.bounds.minY)].cropId, 'sunflower');

  console.log('✓ Harvest gating, bag-full protection, yield grant, selling & crop normalization verified');
}

function testProductionDataPreservation(): void {
  assert.equal(CURRENT_SAVE_VERSION, 2, 'CURRENT_SAVE_VERSION must stay 2');
  assert.equal(FARM_PLOTS.length, 5, 'FARM_PLOTS count must remain 5');
  assert.equal(FARM_PLOTS[0].purchasePrice, 12000);
  assert.equal(ITEMS.meat.sellPrice, 5);
  assert.equal(ITEMS.fish.sellPrice, 6);
  assert.equal(ITEMS.night_mushroom.sellPrice, 35);
  assert.equal(ITEMS.hunting_spear.buyPrice, 400);
  console.log('✓ Production save schema v2, farm plot pricing & legacy economy preserved');
}

async function main(): Promise<void> {
  testCatalogItemsShopAndDirectory();
  await testSeedShopAndCropEconomy();
  await testPlantingValidationAtomicAndRollback();
  testWateringRainAndGrowthStages();
  await testHarvestValidationAtomicAndBagFullSafety();
  testProductionDataPreservation();
  console.log('\nALL STEP 61 VERIFICATION CHECKS PASSED!');
}

main().catch((err) => {
  console.error('Step 61 verification failed:', err);
  process.exit(1);
});
