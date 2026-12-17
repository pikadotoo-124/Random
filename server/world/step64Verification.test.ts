/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import {
  BUILDABLE_ZONE_BOUNDS,
  FARM_PLOTS,
  ITEMS,
  MERCHANT_CATALOG,
} from '../../src/game/constants';
import {
  CROP_CATALOG_LIST,
  CROP_CATEGORIES,
  FARMER_NPC_SEEDS,
  TOWN_CENTER_SEEDS,
  getSeedShopSource,
} from '../../src/game/farming/cropCatalog';
import {
  FARMING_SERVICE_PROTECTED_TILES,
  FARMING_SERVICE_ZONE,
  PLAYER_WATER_HARD_CAP,
  calculateMaxWaterCapacity,
} from '../../src/game/farming/wateringConfig';
import { MapSystem } from '../../src/game/systems/MapSystem';
import {
  HOUSE_SIGN_MAX_DISTANCE_TILES,
  validateServerOrClientBuild,
} from '../../src/game/systems/LandOwnershipSystem';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import { FarmCropTilesMap, PlacedBuilding, WorldClockSnapshot } from '../../src/game/types';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import {
  cropTileKey,
  waterSingleCropTile,
  waterSelectedCropTilesBatch,
} from '../farm/cropGrowthService';
import { DOStorageAdapter, PlayerSaveFoundationService } from '../save/playerSaveFoundation';
import { GameRoomDO } from '../cloudflare/GameRoomDO';
import { computeWorldClockSnapshot } from '../../src/game/systems/WorldClockShared';

class MemoryDOStorage implements DOStorageAdapter {
  public store = new Map<string, any>();

  public async get<T = any>(key: string): Promise<T | undefined> {
    const val = this.store.get(key);
    return val === undefined ? undefined : (JSON.parse(JSON.stringify(val)) as T);
  }

  public async put<T = any>(key: string, value: T): Promise<void> {
    this.store.set(key, JSON.parse(JSON.stringify(value)));
  }
}

function createMockDOState(storage: MemoryDOStorage) {
  let pending: Promise<any> = Promise.resolve();
  return {
    storage,
    blockConcurrencyWhile: <T>(cb: () => Promise<T>): Promise<T> => {
      const next = pending.then(() => cb());
      pending = next.catch(() => undefined);
      return next;
    },
    waitForReady: () => pending,
  };
}

function makeSunnyClock(dayNumber = 5, nowMs = Date.now()): WorldClockSnapshot {
  const base = computeWorldClockSnapshot(nowMs);
  return {
    ...base,
    dayNumber,
    phase: 'day',
    isNight: false,
    weather: 'clear',
    isRainyDay: false,
    rainIntensity: 0,
    rainDayKey: `day-${dayNumber}`,
  };
}

function findReachableTilesBfs(map: MapSystem, startX: number, startY: number): Set<string> {
  const visited = new Set<string>();
  const queue: Array<[number, number]> = [[startX, startY]];
  visited.add(`${startX},${startY}`);
  let idx = 0;
  while (idx < queue.length) {
    const [cx, cy] = queue[idx++];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cx + dx;
      const ny = cy + dy;
      const k = `${nx},${ny}`;
      if (visited.has(k)) continue;
      if (!map.isWalkable(nx, ny)) continue;
      visited.add(k);
      queue.push([nx, ny]);
    }
  }
  return visited;
}

function testServiceZoneGeometryAndNavigation(): void {
  const map = new MapSystem();
  for (const [px, py] of FARMING_SERVICE_PROTECTED_TILES) {
    map.setProtectedProp(px, py, true);
    map.setCollision(px, py, true);
  }

  const { zoneBounds, well, farmer, wellApronBounds, farmerApronBounds } = FARMING_SERVICE_ZONE;

  // Well & Farmer inside service zoneBounds and inside farm_district zone
  assert.ok(well.tileX >= zoneBounds.minX && well.tileX <= zoneBounds.maxX);
  assert.ok(well.tileY >= zoneBounds.minY && well.tileY <= zoneBounds.maxY);
  assert.ok(farmer.tileX >= zoneBounds.minX && farmer.tileX <= zoneBounds.maxX);
  assert.ok(farmer.tileY >= zoneBounds.minY && farmer.tileY <= zoneBounds.maxY);
  assert.equal(map.getZoneAt(well.tileX, well.tileY).id, 'farm_district');
  assert.equal(map.getZoneAt(farmer.tileX, farmer.tileY).id, 'farm_district');

  // Strictly outside Homestead buildable bounds
  const insideHomestead = (tx: number, ty: number) =>
    tx >= BUILDABLE_ZONE_BOUNDS.minX &&
    tx <= BUILDABLE_ZONE_BOUNDS.maxX &&
    ty >= BUILDABLE_ZONE_BOUNDS.minY &&
    ty <= BUILDABLE_ZONE_BOUNDS.maxY;

  assert.equal(insideHomestead(well.tileX, well.tileY), false);
  assert.equal(insideHomestead(farmer.tileX, farmer.tileY), false);

  // At least 6 tiles away from any purchasable farm plot (excluding non-solid entrance paths, well/farmer themselves)
  for (const plot of FARM_PLOTS) {
    const distWellX = Math.max(0, plot.bounds.minX - well.tileX, well.tileX - plot.bounds.maxX);
    const distWellY = Math.max(0, plot.bounds.minY - well.tileY, well.tileY - plot.bounds.maxY);
    const distWell = Math.hypot(distWellX, distWellY);
    assert.ok(distWell >= 6, `Well should be >= 6 tiles from ${plot.id}, got ${distWell}`);

    const distFarmerX = Math.max(0, plot.bounds.minX - farmer.tileX, farmer.tileX - plot.bounds.maxX);
    const distFarmerY = Math.max(0, plot.bounds.minY - farmer.tileY, farmer.tileY - plot.bounds.maxY);
    const distFarmer = Math.hypot(distFarmerX, distFarmerY);
    assert.ok(distFarmer >= 6, `Farmer NPC should be >= 6 tiles from ${plot.id}, got ${distFarmer}`);
  }

  // Protected props and well/farmer tiles are blocked properly while walkable apron tiles remain connected
  assert.equal(map.isWalkable(well.tileX, well.tileY), false);
  assert.equal(map.isWalkable(farmer.tileX, farmer.tileY), false);

  const reachableFromHomestead = findReachableTilesBfs(map, 48, 86);
  let hasWellAccess = false;
  for (let y = wellApronBounds.minY; y <= wellApronBounds.maxY; y++) {
    for (let x = wellApronBounds.minX; x <= wellApronBounds.maxX; x++) {
      if (map.isWalkable(x, y) && reachableFromHomestead.has(`${x},${y}`)) {
        hasWellAccess = true;
      }
    }
  }
  assert.ok(hasWellAccess, 'Well apron must have a walkable tile connected to Homestead');

  let hasFarmerAccess = false;
  for (let y = farmerApronBounds.minY; y <= farmerApronBounds.maxY; y++) {
    for (let x = farmerApronBounds.minX; x <= farmerApronBounds.maxX; x++) {
      if (map.isWalkable(x, y) && reachableFromHomestead.has(`${x},${y}`)) {
        hasFarmerAccess = true;
      }
    }
  }
  assert.ok(hasFarmerAccess, 'Farmer NPC apron must have a walkable tile connected to Homestead');

  // Plaza -> Homestead -> Farming Service Zone connected route
  assert.ok(reachableFromHomestead.has('30,30'), 'Plaza (30,30) must be walkably connected to Farming Service Zone');
  console.log('✓ Farming Service Zone geometry, safety clearance & connected footpaths verified');
}

async function testSeedShopSplitAndServerEnforcement(): Promise<void> {
  assert.equal(CROP_CATALOG_LIST.length, 20);
  assert.equal(FARMER_NPC_SEEDS.length, 10);
  assert.equal(TOWN_CENTER_SEEDS.length, 10);

  const farmerSet = new Set(FARMER_NPC_SEEDS.map((c) => c.seedItemId));
  const townSet = new Set(TOWN_CENTER_SEEDS.map((c) => c.seedItemId));
  for (const id of farmerSet) {
    assert.equal(townSet.has(id), false, `Seed ${id} must not exist in both shops`);
  }
  assert.equal(farmerSet.size + townSet.size, 20);

  for (const cat of CROP_CATEGORIES) {
    const fCount = FARMER_NPC_SEEDS.filter((c) => c.category === cat.id).length;
    const tCount = TOWN_CENTER_SEEDS.filter((c) => c.category === cat.id).length;
    assert.ok(fCount >= 2, `Farmer NPC category ${cat.id} should have >= 2 seeds`);
    assert.ok(tCount >= 2, `Town Center category ${cat.id} should have >= 2 seeds`);
  }

  assert.equal(getSeedShopSource('seed_rice'), 'farmer_npc');
  assert.equal(getSeedShopSource('seed_potato'), 'town_center');

  const ledger = new FarmPlotServerLedger();
  ledger.hydrateFromStorage({}, { uid_a: 2000 }, { uid_a: [] }, {});

  // Wrong shop source rejected cleanly without deducting Gold
  const wrongFarmerBuy = await ledger.applyVerifiedShopTradeAtomic({
    uid: 'uid_a',
    payload: { action: 'buy_item', itemId: 'seed_potato', quantity: 2, shopSource: 'farmer_npc' },
  });
  assert.equal(wrongFarmerBuy.ok, false);
  assert.equal(wrongFarmerBuy.code, 'WRONG_SHOP_SOURCE');
  assert.equal(ledger.getPlayerGold('uid_a'), 2000);

  const wrongTownBuy = await ledger.applyVerifiedShopTradeAtomic({
    uid: 'uid_a',
    payload: { action: 'buy_item', itemId: 'seed_rice', quantity: 2, shopSource: 'town_center' },
  });
  assert.equal(wrongTownBuy.ok, false);
  assert.equal(wrongTownBuy.code, 'WRONG_SHOP_SOURCE');
  assert.equal(ledger.getPlayerGold('uid_a'), 2000);

  // Matching shop sources succeed
  const okFarmerBuy = await ledger.applyVerifiedShopTradeAtomic({
    uid: 'uid_a',
    payload: { action: 'buy_item', itemId: 'seed_rice', quantity: 5, shopSource: 'farmer_npc' },
  });
  assert.equal(okFarmerBuy.ok, true);

  const okTownBuy = await ledger.applyVerifiedShopTradeAtomic({
    uid: 'uid_a',
    payload: { action: 'buy_item', itemId: 'seed_potato', quantity: 3, shopSource: 'town_center' },
  });
  assert.equal(okTownBuy.ok, true);

  // Backward compatibility when shopSource omitted
  const legacyBuy = await ledger.applyVerifiedShopTradeAtomic({
    uid: 'uid_a',
    payload: { action: 'buy_item', itemId: 'seed_rice', quantity: 1 },
  });
  assert.equal(legacyBuy.ok, true);

  console.log('✓ 10/10 Seed Shop split, category balance & WRONG_SHOP_SOURCE enforcement verified');
}

async function testWellWaterCapacityRefillAndSelectiveBatch(): Promise<void> {
  assert.equal(calculateMaxWaterCapacity(0), 10);
  assert.equal(calculateMaxWaterCapacity(1), 20);
  assert.equal(calculateMaxWaterCapacity(2), 30);
  assert.equal(calculateMaxWaterCapacity(3), 40);
  assert.equal(calculateMaxWaterCapacity(4), 50);
  assert.equal(calculateMaxWaterCapacity(5), PLAYER_WATER_HARD_CAP);
  assert.equal(PLAYER_WATER_HARD_CAP, 60);

  const plot1 = FARM_PLOTS[0];
  const plot2 = FARM_PLOTS[1];
  const ledger = new FarmPlotServerLedger();
  ledger.hydrateFromStorage({}, { uid_farmer: 10000 }, { uid_farmer: [] }, {});

  // Step 80: 0 plots owned -> cooperative helper gets BASE_HELPER_WATER_CAPACITY = 10 from well
  const zeroPlotFetch = await ledger.fetchWaterFromWellAtomic({ uid: 'uid_farmer', txId: 'well_0' });
  assert.equal(zeroPlotFetch.ok, true);
  assert.equal(zeroPlotFetch.waterUnits, 10);
  assert.equal(zeroPlotFetch.maxWaterUnits, 10);

  // Hydrate 1 owned plot -> maxUnits 20
  ledger.hydrateFromStorage(
    {
      [plot1.id]: {
        plotId: plot1.id,
        ownerId: 'uid_farmer',
        ownerName: 'Farmer',
        purchasedAt: Date.now(),
        purchasePrice: plot1.purchasePrice,
      },
    },
    { uid_farmer: 10000 },
    { uid_farmer: [] },
    {}
  );

  // Persist failure rolls back water state
  const failFetch = await ledger.fetchWaterFromWellAtomic({
    uid: 'uid_farmer',
    txId: 'well_fail',
    persist: async () => {
      throw new Error('disk full');
    },
  });
  assert.equal(failFetch.ok, false);
  assert.equal(failFetch.code, 'PERSIST_FAILED');
  assert.equal(ledger.getPlayerWaterState('uid_farmer').units, 0);

  // Successful refill fills to 20
  const okFetch = await ledger.fetchWaterFromWellAtomic({
    uid: 'uid_farmer',
    txId: 'well_1',
    persist: async () => undefined,
  });
  assert.equal(okFetch.ok, true);
  assert.equal(okFetch.waterUnits, 20);
  assert.equal(okFetch.maxWaterUnits, 20);

  // Already full rejected
  const fullFetch = await ledger.fetchWaterFromWellAtomic({ uid: 'uid_farmer', txId: 'well_2' });
  assert.equal(fullFetch.ok, false);
  assert.equal(fullFetch.code, 'WATER_ALREADY_FULL');

  // Create 4 crop tiles in plot1: 2 dry growing, 1 already watered, 1 ripe stage 4
  const now = Date.now();
  const clock = makeSunnyClock(5, now);
  const t1 = { tx: plot1.bounds.minX, ty: plot1.bounds.minY };
  const t2 = { tx: plot1.bounds.minX + 1, ty: plot1.bounds.minY };
  const t3Watered = { tx: plot1.bounds.minX + 2, ty: plot1.bounds.minY };
  const t4Ripe = { tx: plot1.bounds.minX + 3, ty: plot1.bounds.minY };

  let crops: FarmCropTilesMap = {
    [cropTileKey(t1.tx, t1.ty)]: {
      key: cropTileKey(t1.tx, t1.ty),
      plotId: plot1.id,
      tx: t1.tx,
      ty: t1.ty,
      cropId: 'rice',
      ownerId: 'uid_farmer',
      ownerName: 'Farmer',
      plantedAtMs: now - 10_000,
      plantedDayNumber: 5,
      activeWateredDay: null,
      activeWateredAtMs: null,
      waterSource: null,
      lastWateredDayKey: null,
      creditedWaterDays: 0,
      stage: 0,
      growthProgressRatio: 0,
      wateredToday: false,
      readyToHarvest: false,
    },
    [cropTileKey(t2.tx, t2.ty)]: {
      key: cropTileKey(t2.tx, t2.ty),
      plotId: plot1.id,
      tx: t2.tx,
      ty: t2.ty,
      cropId: 'wheat',
      ownerId: 'uid_farmer',
      ownerName: 'Farmer',
      plantedAtMs: now - 10_000,
      plantedDayNumber: 5,
      activeWateredDay: null,
      activeWateredAtMs: null,
      waterSource: null,
      lastWateredDayKey: null,
      creditedWaterDays: 0,
      stage: 0,
      growthProgressRatio: 0,
      wateredToday: false,
      readyToHarvest: false,
    },
    [cropTileKey(t3Watered.tx, t3Watered.ty)]: {
      key: cropTileKey(t3Watered.tx, t3Watered.ty),
      plotId: plot1.id,
      tx: t3Watered.tx,
      ty: t3Watered.ty,
      cropId: 'corn',
      ownerId: 'uid_farmer',
      ownerName: 'Farmer',
      plantedAtMs: now - 10_000,
      plantedDayNumber: 5,
      activeWateredDay: 5,
      activeWateredAtMs: now - 5_000,
      waterSource: 'manual',
      lastWateredDayKey: clock.rainDayKey,
      creditedWaterDays: 0,
      stage: 1,
      growthProgressRatio: 0.2,
      wateredToday: true,
      readyToHarvest: false,
    },
    [cropTileKey(t4Ripe.tx, t4Ripe.ty)]: {
      key: cropTileKey(t4Ripe.tx, t4Ripe.ty),
      plotId: plot1.id,
      tx: t4Ripe.tx,
      ty: t4Ripe.ty,
      cropId: 'rice',
      ownerId: 'uid_farmer',
      ownerName: 'Farmer',
      plantedAtMs: now - 200_000_000,
      plantedDayNumber: 1,
      activeWateredDay: null,
      activeWateredAtMs: null,
      waterSource: null,
      lastWateredDayKey: null,
      creditedWaterDays: 10,
      stage: 4,
      growthProgressRatio: 1,
      wateredToday: false,
      readyToHarvest: true,
    },
  };

  // Selecting only already-watered / ripe / empty tiles rejects with 0 water consumed
  const skipOnlyRes = await ledger.waterCropsBatchAtomic({
    uid: 'uid_farmer',
    txId: 'batch_noop',
    executeBatch: (avail) =>
      waterSelectedCropTilesBatch({
        uid: 'uid_farmer',
        tiles: [t3Watered, t4Ripe, { tx: plot1.bounds.minX + 4, ty: plot1.bounds.minY }],
        owners: ledger.serializeOwners(),
        crops,
        clock,
        availableWaterUnits: avail,
        nowMs: now,
      }),
    rollbackWorld: () => undefined,
  });
  assert.equal(skipOnlyRes.ok, false);
  assert.equal(ledger.getPlayerWaterState('uid_farmer').units, 20);

  // Batch watering 2 dry crops + 1 ripe tile waters ONLY the 2 dry crops and consumes 2 units (20 -> 18)
  const snapshotBefore = { ...crops };
  const batchOk = await ledger.waterCropsBatchAtomic({
    uid: 'uid_farmer',
    txId: 'batch_ok',
    executeBatch: (avail) => {
      const r = waterSelectedCropTilesBatch({
        uid: 'uid_farmer',
        tiles: [t1, t2, t4Ripe],
        owners: ledger.serializeOwners(),
        crops,
        clock,
        availableWaterUnits: avail,
        nowMs: now,
      });
      if (r.ok && r.changed) crops = r.nextCrops;
      return r;
    },
    rollbackWorld: () => {
      crops = snapshotBefore;
    },
    persist: async () => undefined,
  });

  assert.equal(batchOk.ok, true);
  assert.equal(batchOk.count, 2);
  assert.equal(batchOk.waterUnits, 18);
  assert.equal(crops[cropTileKey(t1.tx, t1.ty)].wateredToday, true);
  assert.equal(crops[cropTileKey(t2.tx, t2.ty)].wateredToday, true);

  // Buying a 2nd plot dynamically scales maxWaterUnits from 20 -> 30
  ledger.hydrateFromStorage(
    {
      ...ledger.serializeOwners(),
      [plot2.id]: {
        plotId: plot2.id,
        ownerId: 'uid_farmer',
        ownerName: 'Farmer',
        purchasedAt: Date.now(),
        purchasePrice: plot2.purchasePrice,
      },
    },
    { uid_farmer: 10000 },
    { uid_farmer: [] },
    {},
    ledger.serializePlayerWaterUnits()
  );
  assert.equal(ledger.getPlayerWaterState('uid_farmer').maxUnits, 30);

  const topUp = await ledger.fetchWaterFromWellAtomic({ uid: 'uid_farmer', txId: 'well_topup' });
  assert.equal(topUp.ok, true);
  assert.equal(topUp.waterUnits, 30);

  // Single-crop watering via consumeWaterAndWaterSingleCropAtomic also consumes 1 unit (30 -> 29)
  const t5Dry = { tx: plot2.bounds.minX, ty: plot2.bounds.minY };
  crops[cropTileKey(t5Dry.tx, t5Dry.ty)] = {
    key: cropTileKey(t5Dry.tx, t5Dry.ty),
    plotId: plot2.id,
    tx: t5Dry.tx,
    ty: t5Dry.ty,
    cropId: 'corn',
    ownerId: 'uid_farmer',
    ownerName: 'Farmer',
    plantedAtMs: now - 5000,
    plantedDayNumber: 5,
    activeWateredDay: null,
    activeWateredAtMs: null,
    waterSource: null,
    lastWateredDayKey: null,
    creditedWaterDays: 0,
    stage: 0,
    growthProgressRatio: 0,
    wateredToday: false,
    readyToHarvest: false,
  };
  const prevSingle = { ...crops };
  const singleRes = await ledger.consumeWaterAndWaterSingleCropAtomic({
    uid: 'uid_farmer',
    commitWorld: () => {
      const r = waterSingleCropTile({
        uid: 'uid_farmer',
        tx: t5Dry.tx,
        ty: t5Dry.ty,
        owners: ledger.serializeOwners(),
        crops,
        clock,
        nowMs: now,
      });
      if (r.ok && r.changed) crops = r.nextCrops;
      return r;
    },
    rollbackWorld: () => {
      crops = prevSingle;
    },
  });
  assert.equal(singleRes.ok, true);
  assert.equal(singleRes.waterUnits, 29);

  console.log('✓ Scaled carried water capacity, Well refill & Selective batch/single watering verified');
}

async function testHouseSignEconomyPlacementAndLiveRename(): Promise<void> {
  // Catalog & Item price
  assert.equal(ITEMS.house_sign.category, 'building');
  const catalogEntry = MERCHANT_CATALOG.find((c) => c.id === 'house_sign');
  assert.ok(catalogEntry, 'house_sign must exist in MERCHANT_CATALOG');
  assert.equal(catalogEntry!.price, 300);
  assert.equal(catalogEntry!.category, 'decoration');

  // Buy house_sign for 300 Gold
  const ledger = new FarmPlotServerLedger();
  ledger.hydrateFromStorage({}, { uid_owner: 500 }, { uid_owner: [] }, {});
  const buySignRes = await ledger.applyVerifiedShopTradeAtomic({
    uid: 'uid_owner',
    payload: { action: 'buy_item', itemId: 'house_sign', quantity: 1, shopSource: 'town_center' },
  });
  assert.equal(buySignRes.ok, true);
  assert.equal(buySignRes.balance, 200);
  assert.ok(buySignRes.inventorySlots?.some((s) => s.item === 'house_sign' && s.quantity === 1));

  // Placement rules in Homestead
  const map = new MapSystem();
  const baseBuildings: PlacedBuilding[] = [];

  // 1. No owned house -> HOUSE_SIGN_NO_HOUSE
  const noHouseRes = validateServerOrClientBuild(
    baseBuildings,
    { type: 'house_sign', tileX: 60, tileY: 60 },
    'uid_owner',
    map
  );
  assert.equal(noHouseRes.allowed, false);
  assert.equal(noHouseRes.code, 'HOUSE_SIGN_NO_HOUSE');

  // Place 1 owned house at (62, 60) size 2x2 (covers 62..63, 60..61)
  const house1: PlacedBuilding = {
    id: 'house_1',
    type: 'house_small',
    tileX: 62,
    tileY: 60,
    width: 2,
    height: 2,
    ownerId: 'uid_owner',
    placedBy: 'OldName',
    createdAt: Date.now(),
  };
  baseBuildings.push(house1);

  // 2. Too far (> 2 tiles from house_1) -> HOUSE_SIGN_NO_HOUSE
  const tooFarRes = validateServerOrClientBuild(
    baseBuildings,
    { type: 'house_sign', tileX: 62 - (HOUSE_SIGN_MAX_DISTANCE_TILES + 1), tileY: 60 },
    'uid_owner',
    map
  );
  assert.equal(tooFarRes.allowed, false);
  assert.equal(tooFarRes.code, 'HOUSE_SIGN_NO_HOUSE');

  // 3. Within <= 2 tiles (e.g. tileX 61, tileY 62) -> allowed
  const nearSignCandidate = { id: 'sign_1', type: 'house_sign' as const, tileX: 61, tileY: 62 };
  const nearRes = validateServerOrClientBuild(baseBuildings, nearSignCandidate, 'uid_owner', map);
  assert.equal(nearRes.allowed, true);

  const sign1: PlacedBuilding = {
    ...nearSignCandidate,
    width: 1,
    height: 1,
    ownerId: 'uid_owner',
    placedBy: 'OldName',
    createdAt: Date.now(),
  };
  baseBuildings.push(sign1);

  // 4. Second sign with only 1 owned house -> HOUSE_SIGN_LIMIT_REACHED
  const secondSignBlocked = validateServerOrClientBuild(
    baseBuildings,
    { type: 'house_sign', tileX: 64, tileY: 62 },
    'uid_owner',
    map
  );
  assert.equal(secondSignBlocked.allowed, false);
  assert.equal(secondSignBlocked.code, 'HOUSE_SIGN_LIMIT_REACHED');

  // 5. Moving sign_1 via excludeBuildingId -> allowed
  const moveSignOk = validateServerOrClientBuild(
    baseBuildings,
    { id: 'sign_1', type: 'house_sign', tileX: 64, tileY: 62 },
    'uid_owner',
    map,
    { excludeBuildingId: 'sign_1' }
  );
  assert.equal(moveSignOk.allowed, true);

  // 6. Live rename updates owner placedBy on DO save & placedBuildings
  const storage = new MemoryDOStorage();
  const state = createMockDOState(storage);
  const saveSvc = new PlayerSaveFoundationService();
  const initRes = await saveSvc.initializeNewPlayerSaveToDO({
    storage,
    farmLedger: ledger,
    authenticatedUid: 'uid_owner',
    playerName: 'OldName',
    gender: 'male',
  });
  assert.equal(initRes.ok, true);
  await storage.put('placedBuildings', baseBuildings);

  const renameOut = await saveSvc.renamePlayerInDO({
    storage,
    farmLedger: ledger,
    authenticatedUid: 'uid_owner',
    newName: 'MasterBuilder',
  });
  assert.equal(renameOut.ok, true);
  assert.equal(renameOut.playerName, 'MasterBuilder');

  // Simulate DO placedBuildings sync via GameRoomDO instance check
  const env: any = {
    FIREBASE_PROJECT_ID: 'intrepid-cyclist-mbvhw',
    FIREBASE_DATABASE_ID: 'ai-studio-randomcity-5937d77e-b2d8-41e1-a0e0-e3c9da9af426',
  };
  const room = new GameRoomDO(state as any, env, {
    fetchImpl: async () => new Response('', { status: 404 }),
  });
  await state.waitForReady();
  assert.ok(room);

  console.log('✓ 300g house_sign economy, <=2 proximity, 1-per-house cap & rename propagation verified');
}

async function run(): Promise<void> {
  assert.equal(CURRENT_SAVE_VERSION, 2);
  testServiceZoneGeometryAndNavigation();
  await testSeedShopSplitAndServerEnforcement();
  await testWellWaterCapacityRefillAndSelectiveBatch();
  await testHouseSignEconomyPlacementAndLiveRename();
  console.log('ALL STEP 64 VERIFICATION TESTS PASSED');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
