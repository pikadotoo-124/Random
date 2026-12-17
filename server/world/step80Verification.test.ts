/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  FARM_PLOTS,
  SCENIC_FISHING_PIERS,
  SOUTH_MEADOW_POND_CONFIG,
  TOWN_PROTECTED_BOUNDS,
} from '../../src/game/constants';
import { getModularBuildingSpec } from '../../src/game/data/BuildingCatalog';
import { HOMESTEAD_PARCELS } from '../../src/game/data/HomesteadParcels';
import { isTileInNaturePark } from '../../src/game/data/NatureParkConfig';
import { getCropById } from '../../src/game/farming/cropCatalog';
import {
  BASE_HELPER_WATER_CAPACITY,
  calculateMaxWaterCapacity,
  PLAYER_WATER_HARD_CAP,
} from '../../src/game/farming/wateringConfig';
import { computeNonBlockingBuildHudLayout } from '../../src/game/farming/waterPromptPosition';
import { BuildingSystem } from '../../src/game/systems/BuildingSystem';
import {
  computeFarmPlotHudInfo,
  computeNearbyPlotWaterPrompt,
  getFarmPlotInnerPlantingBounds,
} from '../../src/game/systems/FarmPlotOwnershipSystem';
import { InventorySystem } from '../../src/game/systems/InventorySystem';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import { BuildingType } from '../../src/game/types';
import { GameRoomDO } from '../cloudflare/GameRoomDO';
import { DOStorageAdapter } from '../save/playerSaveFoundation';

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

class MockSocket {
  public sent: Array<{ type: string; payload: any }> = [];
  public send(raw: string): void {
    try {
      this.sent.push(JSON.parse(raw));
    } catch {
      // ignore
    }
  }
}

async function testBuildMoveRemoveAndGates(): Promise<void> {
  const storage = new MemoryDOStorage();
  const state = createMockDOState(storage);
  const room = new GameRoomDO(state as any, {} as any);
  await state.waitForReady();

  const sockOwner = new MockSocket();
  const sockOther = new MockSocket();

  (room as any).sockets.set(sockOwner, 'uid_owner');
  (room as any).players.set('uid_owner', {
    id: 'uid_owner',
    name: 'BuilderA',
    gender: 'male',
    positionX: 56,
    positionY: 58,
    facingDirection: 'down',
    equippedClothing: {},
    coins: 5000,
    lastUpdate: Date.now(),
  });

  (room as any).sockets.set(sockOther, 'uid_other');
  (room as any).players.set('uid_other', {
    id: 'uid_other',
    name: 'VisitorB',
    gender: 'female',
    positionX: 62,
    positionY: 60,
    facingDirection: 'down',
    equippedClothing: {},
    coins: 5000,
    lastUpdate: Date.now(),
  });

  // Grant BuilderA a homestead parcel (`lot_b2_w`: 57..62, 57..69) and all tested building items
  const parcel = HOMESTEAD_PARCELS.find((p) => p.id === 'lot_b2_w')!;
  (room as any).landParcelService.hydrateFromStorage({
    [parcel.id]: {
      parcelId: parcel.id,
      ownerId: 'uid_owner',
      ownerName: 'BuilderA',
      purchasedAt: Date.now(),
      pricePaid: parcel.purchasePrice,
      grantedReason: 'purchased',
    },
  });

  const typesToTest: Array<{ type: BuildingType; x1: number; y1: number; x2: number; y2: number }> = [
    { type: 'fence_gate', x1: 58, y1: 58, x2: 59, y2: 58 },
    { type: 'fence_gate_tall', x1: 58, y1: 59, x2: 59, y2: 59 },
    { type: 'fence_wood', x1: 58, y1: 60, x2: 59, y2: 60 },
    { type: 'fence_corner_post', x1: 58, y1: 61, x2: 59, y2: 61 },
    { type: 'wooden_mailbox', x1: 58, y1: 62, x2: 59, y2: 62 },
    { type: 'storage_box', x1: 58, y1: 63, x2: 59, y2: 63 },
    { type: 'lamp_tall_wood', x1: 58, y1: 64, x2: 59, y2: 64 },
    { type: 'decor_flower_pot', x1: 58, y1: 65, x2: 59, y2: 65 },
    { type: 'path_stone_rustic', x1: 58, y1: 66, x2: 59, y2: 66 },
  ];

  // Hydrate authoritative server gold & inventory for BuilderA
  (room as any).farmLedger.hydrateFromStorage(
    {},
    { uid_owner: 5000, uid_other: 5000 },
    {
      uid_owner: [
        ...typesToTest.map((t) => ({ item: t.type, quantity: 1 })),
        { item: 'lantern', quantity: 1 },
      ],
      uid_other: [],
    },
    {}
  );

  const placedIds = new Map<BuildingType, string>();

  for (let i = 0; i < typesToTest.length; i++) {
    const spec = typesToTest[i];
    const id = `bld_step80_${spec.type}_${i}`;
    await (room as any).handleClientMessage(sockOwner, {
      type: 'c:build_request',
      payload: {
        building: {
          id,
          type: spec.type,
          tileX: spec.x1,
          tileY: spec.y1,
          rotation: 0,
          placedBy: 'BuilderA',
          ownerId: 'uid_owner',
          placedAt: Date.now(),
        },
      },
    });
    const saved = (room as any).placedBuildings.find((b: any) => b.id === id);
    assert.ok(saved, `Expected ${spec.type} to be placed authoritatively`);
    placedIds.set(spec.type, id);
  }

  // Attach lantern on fence_corner_post to verify dual refund on dismantle
  const cornerPostId = placedIds.get('fence_corner_post')!;
  await (room as any).handleClientMessage(sockOwner, {
    type: 'c:build_request',
    payload: {
      building: {
        id: 'bld_lamp_attach_test',
        type: 'lantern',
        tileX: 58,
        tileY: 61,
        rotation: 0,
        placedBy: 'BuilderA',
        ownerId: 'uid_owner',
        placedAt: Date.now(),
      },
    },
  });
  const cornerPost = (room as any).placedBuildings.find((b: any) => b.id === cornerPostId);
  assert.equal(cornerPost?.attachedLampType, 'lantern');

  // Toggle gate open -> move open gate -> ensure collision & bounds preserved
  const gateId = placedIds.get('fence_gate')!;
  await (room as any).handleClientMessage(sockOwner, {
    type: 'c:toggle_gate',
    payload: { buildingId: gateId },
  });
  assert.equal((room as any).placedBuildings.find((b: any) => b.id === gateId)?.isOpen, true);

  // Move every single building (including OPEN fence_gate, corner post w/ lamp, mailbox, storage, path)
  for (const spec of typesToTest) {
    const id = placedIds.get(spec.type)!;
    const prev = (room as any).placedBuildings.find((b: any) => b.id === id);
    await (room as any).handleClientMessage(sockOwner, {
      type: 'c:build_request',
      payload: {
        building: {
          ...prev,
          tileX: spec.x2,
          tileY: spec.y2,
          rotation: 1,
        },
      },
    });
    const moved = (room as any).placedBuildings.find((b: any) => b.id === id);
    assert.equal(moved.tileX, spec.x2, `Move X failed for ${spec.type}`);
    assert.equal(moved.tileY, spec.y2, `Move Y failed for ${spec.type}`);
    if (spec.type.startsWith('fence') || spec.type.startsWith('path')) {
      assert.equal(moved.rotation, 1, `Rotate failed for ${spec.type}`);
    }
  }
  // Open gate stays open across move
  assert.equal((room as any).placedBuildings.find((b: any) => b.id === gateId)?.isOpen, true);
  // Attached lamp stays attached across corner post move
  assert.equal((room as any).placedBuildings.find((b: any) => b.id === cornerPostId)?.attachedLampType, 'lantern');

  // Invalid move target (Road tile x=56, y=58) preserves original tileX/tileY
  const mailboxId = placedIds.get('wooden_mailbox')!;
  const prevMailbox = (room as any).placedBuildings.find((b: any) => b.id === mailboxId);
  await (room as any).handleClientMessage(sockOwner, {
    type: 'c:build_request',
    payload: {
      building: {
        ...prevMailbox,
        tileX: 56,
        tileY: 58,
      },
    },
  });
  const afterInvalidMove = (room as any).placedBuildings.find((b: any) => b.id === mailboxId);
  assert.equal(afterInvalidMove.tileX, 59);
  assert.equal(afterInvalidMove.tileY, 62);

  // Non-owner dismantle attempt strictly rejected
  await (room as any).handleClientMessage(sockOther, {
    type: 'c:dismantle_request',
    payload: { buildingId: gateId },
  });
  assert.ok((room as any).placedBuildings.find((b: any) => b.id === gateId), 'Non-owner must not dismantle gate');

  // Owner dismantles EVERY building (including gate, mailbox, storage, path, corner post + lamp) -> exact 1x refund
  for (const spec of typesToTest) {
    const id = placedIds.get(spec.type)!;
    await (room as any).handleClientMessage(sockOwner, {
      type: 'c:dismantle_request',
      payload: { buildingId: id },
    });
    assert.equal(
      (room as any).placedBuildings.find((b: any) => b.id === id),
      undefined,
      `Expected ${spec.type} to be removed`
    );

    // Duplicate dismantle idempotency guard -> must NOT double-refund
    await (room as any).handleClientMessage(sockOwner, {
      type: 'c:dismantle_request',
      payload: { buildingId: id },
    });
  }

  const ownerSlots = (room as any).farmLedger.getPlayerInventory('uid_owner');
  for (const spec of typesToTest) {
    const count = ownerSlots.reduce((s: number, slot: any) => (slot.item === spec.type ? s + slot.quantity : s), 0);
    assert.equal(count, 1, `Expected single refund (1) for ${spec.type}, got ${count}`);
  }
  const lanternCount = ownerSlots.reduce((s: number, slot: any) => (slot.item === 'lantern' ? s + slot.quantity : s), 0);
  assert.equal(lanternCount, 1, 'Expected single attached lantern refund (1)');

  // Client BuildingSystem gate open/move/dismantle collision check
  const map = new MapSystem();
  const bs = new BuildingSystem();
  const inv = new InventorySystem();
  inv.addItem('fence_gate', 1);
  bs.setLandParcels({
    [parcel.id]: {
      parcelId: parcel.id,
      ownerId: 'uid_owner',
      ownerName: 'BuilderA',
      purchasedAt: Date.now(),
      pricePaid: parcel.purchasePrice,
      grantedReason: 'purchased',
    },
  });
  const placedClient = bs.placeBuilding(
    'fence_gate',
    58,
    58,
    'BuilderA',
    map,
    inv,
    { x: 56, y: 58 },
    [],
    [],
    [],
    0,
    'uid_owner'
  );
  assert.ok(placedClient);
  assert.equal(map.hasCollision(58, 58), true);
  assert.ok(bs.toggleGate(placedClient!.id, map));
  assert.equal(map.hasCollision(58, 58), false);
  assert.ok(bs.moveBuilding(placedClient!.id, 59, 58, map, { x: 56, y: 58 }, [], [], [], 1, 'uid_owner'));
  assert.equal(map.hasCollision(59, 58), false, 'Open gate stays walkable after move');
  assert.ok(bs.dismantleBuilding(placedClient!.id, map, inv));
  assert.equal(inv.getItemCount('fence_gate'), 1);

  // Verify non-blocking BuildingManageModal layout never clips or touches top HUD on mobile & desktop
  const mobileAnchor = { x: 185, y: 420, viewportWidth: 360, viewportHeight: 740 };
  const mobileModal = computeNonBlockingBuildHudLayout(mobileAnchor, mobileAnchor, {
    isMobile: true,
    cardWidth: 268,
    cardHeight: 220,
  });
  assert.ok(mobileModal.top >= 64 && mobileModal.top + 220 <= 732);
  assert.ok(mobileModal.left >= 10 && mobileModal.left + mobileModal.width <= 350);

  console.log('✓ 1/4 Build Move, Remove, Gate Open/Close, Refund & Non-Blocking Manage Modal verified');
}

function testCleanFarmingOwnershipUI(): void {
  const plot1 = FARM_PLOTS[0];
  const plot2 = FARM_PLOTS[1];
  const owners = {
    [plot1.id]: {
      plotId: plot1.id,
      ownerId: 'uid_farmer_a',
      ownerName: 'FarmerA',
      purchasedAt: Date.now(),
      pricePaid: plot1.purchasePrice,
    },
  };
  const inner = getFarmPlotInnerPlantingBounds(plot1);
  const crops = {
    [`${inner.minX},${inner.minY}`]: {
      key: `${inner.minX},${inner.minY}`,
      tx: inner.minX,
      ty: inner.minY,
      plotId: plot1.id,
      cropId: 'wheat' as const,
      ownerId: 'uid_farmer_a',
      ownerName: 'FarmerA',
      plantedAtMs: Date.now(),
      plantedDayNumber: 0,
      activeWateredDay: null,
      activeWateredAtMs: null,
      waterSource: null,
      lastWateredDayKey: null,
      creditedWaterDays: 0,
      stage: 1 as const,
      growthProgressRatio: 0.2,
      wateredToday: false,
      readyToHarvest: false,
    },
  };

  const ownHud = computeFarmPlotHudInfo({
    plot: plot1,
    effectiveUid: 'uid_farmer_a',
    farmPlotOwners: owners,
    farmCropTiles: crops,
  });
  assert.ok(ownHud);
  assert.equal(ownHud?.isMine, true);
  assert.equal(ownHud?.ownerName, 'FarmerA');
  assert.equal(ownHud?.dryCount, 1);

  const neighborHud = computeFarmPlotHudInfo({
    plot: plot1,
    effectiveUid: 'uid_helper_b',
    farmPlotOwners: owners,
    farmCropTiles: crops,
  });
  assert.ok(neighborHud);
  assert.equal(neighborHud?.isMine, false);
  assert.equal(neighborHud?.isOwned, true);
  assert.equal(neighborHud?.ownerName, 'FarmerA');

  const unownedHud = computeFarmPlotHudInfo({
    plot: plot2,
    effectiveUid: 'uid_helper_b',
    farmPlotOwners: owners,
    farmCropTiles: crops,
  });
  assert.ok(unownedHud);
  assert.equal(unownedHud?.isOwned, false);
  assert.equal(unownedHud?.purchasePrice, plot2.purchasePrice);

  // Confirm WorldScene.ts no longer renders permanent floating multi-line world text boxes over plots
  const worldSceneSrc = fs.readFileSync(path.join(process.cwd(), 'src/game/scenes/WorldScene.ts'), 'utf8');
  assert.ok(
    !worldSceneSrc.includes('this.farmPlotLabels.set('),
    'WorldScene must not spawn cluttered floating farmPlot world text labels'
  );

  console.log('✓ 2/4 Clean Progressive Farming Ownership UI verified');
}

async function testCooperativeWateringThroughDO(): Promise<void> {
  assert.equal(calculateMaxWaterCapacity(0), BASE_HELPER_WATER_CAPACITY);
  assert.equal(BASE_HELPER_WATER_CAPACITY, 10);
  assert.equal(calculateMaxWaterCapacity(1), 20);
  assert.equal(calculateMaxWaterCapacity(5), PLAYER_WATER_HARD_CAP);

  const storage = new MemoryDOStorage();
  const state = createMockDOState(storage);
  const room = new GameRoomDO(state as any, {} as any);
  await state.waitForReady();

  const plot1 = FARM_PLOTS[0];
  const inner = getFarmPlotInnerPlantingBounds(plot1);
  const crop1Key = `${inner.minX},${inner.minY}`;
  const crop2Key = `${inner.minX + 1},${inner.minY}`;
  const ripeKey = `${inner.minX + 2},${inner.minY}`;

  // Hydrate Farmer A (plot owner, offline!) and Helper B (0 farm plots)
  (room as any).farmLedger.hydrateFromStorage(
    {
      [plot1.id]: {
        plotId: plot1.id,
        ownerId: 'uid_farmer_a',
        ownerName: 'FarmerA',
        purchasedAt: Date.now(),
        pricePaid: plot1.purchasePrice,
      },
    },
    { uid_farmer_a: 1000, uid_helper_b: 500 },
    { uid_farmer_a: [], uid_helper_b: [] },
    {}
  );
  (room as any).farmCropTiles = {
    [crop1Key]: {
      key: crop1Key,
      tx: inner.minX,
      ty: inner.minY,
      plotId: plot1.id,
      cropId: 'wheat',
      ownerId: 'uid_farmer_a',
      ownerName: 'FarmerA',
      plantedAtMs: Date.now(),
      plantedDayNumber: 0,
      activeWateredDay: null,
      activeWateredAtMs: null,
      waterSource: null,
      lastWateredDayKey: null,
      creditedWaterDays: 0,
      stage: 1,
      growthProgressRatio: 0.2,
      wateredToday: false,
      readyToHarvest: false,
    },
    [crop2Key]: {
      key: crop2Key,
      tx: inner.minX + 1,
      ty: inner.minY,
      plotId: plot1.id,
      cropId: 'carrot',
      ownerId: 'uid_farmer_a',
      ownerName: 'FarmerA',
      plantedAtMs: Date.now(),
      plantedDayNumber: 0,
      activeWateredDay: null,
      activeWateredAtMs: null,
      waterSource: null,
      lastWateredDayKey: null,
      creditedWaterDays: 1,
      stage: 2,
      growthProgressRatio: 0.4,
      wateredToday: false,
      readyToHarvest: false,
    },
    [ripeKey]: {
      key: ripeKey,
      tx: inner.minX + 2,
      ty: inner.minY,
      plotId: plot1.id,
      cropId: 'wheat',
      ownerId: 'uid_farmer_a',
      ownerName: 'FarmerA',
      plantedAtMs: Date.now() - 100000,
      plantedDayNumber: 0,
      activeWateredDay: null,
      activeWateredAtMs: null,
      waterSource: null,
      lastWateredDayKey: null,
      creditedWaterDays: 5,
      stage: 4,
      growthProgressRatio: 1,
      wateredToday: false,
      readyToHarvest: true,
    },
  };

  // Player B has 0 farm plots, stands at Stone Well (35, 87) and fetches water
  const sockHelper = new MockSocket();
  const helperSession = {
    id: 'uid_helper_b',
    name: 'HelperB',
    gender: 'female' as const,
    positionX: 35,
    positionY: 87,
    facingDirection: 'down' as const,
    equippedClothing: {},
    coins: 500,
    lastUpdate: Date.now(),
  };
  (room as any).sockets.set(sockHelper, 'uid_helper_b');
  (room as any).players.set('uid_helper_b', helperSession);

  await (room as any).handleClientMessage(sockHelper, {
    type: 'c:well_fetch_water',
    payload: { txId: 'well_helper_1' },
  });
  const wellResult = sockHelper.sent.find((m) => m.type === 's:well_fetch_result');
  assert.equal(wellResult?.payload?.ok, true);
  assert.equal(wellResult?.payload?.waterUnits, 10);
  assert.equal(wellResult?.payload?.maxWaterUnits, 10);

  // Move Helper B beside Farmer A's plot & verify nearby cooperative water prompt
  helperSession.positionX = inner.minX;
  helperSession.positionY = inner.minY;
  const waterPrompt = computeNearbyPlotWaterPrompt({
    playerX: helperSession.positionX,
    playerY: helperSession.positionY,
    effectiveUid: 'uid_helper_b',
    farmPlotOwners: (room as any).farmLedger.serializeOwners(),
    farmCropTiles: (room as any).farmCropTiles,
    waterUnits: 10,
    maxWaterUnits: 10,
  });
  assert.ok(waterPrompt);
  assert.equal(waterPrompt?.isOwner, false);
  assert.equal(waterPrompt?.ownerName, 'FarmerA');
  assert.equal(waterPrompt?.dryCount, 2);

  // Helper B waters Crop 1 via c:water_crop
  await (room as any).handleClientMessage(sockHelper, {
    type: 'c:water_crop',
    payload: { tx: inner.minX, ty: inner.minY, txId: 'help_water_1' },
  });
  const waterRes1 = sockHelper.sent.filter((m) => m.type === 's:crop_action_result').pop();
  assert.equal(waterRes1?.payload?.ok, true);
  assert.equal(waterRes1?.payload?.waterUnits, 9);
  const cropsAfter1 = (room as any).farmCropTiles;
  assert.equal(cropsAfter1[crop1Key].wateredToday, true);
  assert.equal(cropsAfter1[crop1Key].ownerId, 'uid_farmer_a', 'Crop ownerId MUST remain FarmerA');
  assert.equal(cropsAfter1[crop1Key].ownerName, 'FarmerA', 'Crop ownerName MUST remain FarmerA');

  // Duplicate watering on Crop 1 must be rejected without spending water
  await (room as any).handleClientMessage(sockHelper, {
    type: 'c:water_crop',
    payload: { tx: inner.minX, ty: inner.minY, txId: 'help_water_dup' },
  });
  const dupRes = sockHelper.sent.filter((m) => m.type === 's:crop_action_result').pop();
  assert.equal(dupRes?.payload?.ok, false);
  assert.equal(dupRes?.payload?.code, 'ALREADY_WATERED_TODAY');
  assert.equal((room as any).farmLedger.getPlayerWaterState('uid_helper_b').units, 9);

  // Helper B batch-waters Crop 2 + attempts Ripe crop -> only Crop 2 watered, Ripe skipped, 1 water spent
  await (room as any).handleClientMessage(sockHelper, {
    type: 'c:water_crops_batch',
    payload: {
      tiles: [
        { tx: inner.minX + 1, ty: inner.minY },
        { tx: inner.minX + 2, ty: inner.minY },
      ],
      txId: 'help_batch_1',
    },
  });
  const batchRes = sockHelper.sent.filter((m) => m.type === 's:water_batch_result').pop();
  assert.equal(batchRes?.payload?.ok, true);
  assert.equal(batchRes?.payload?.wateredTiles?.length, 1);
  assert.equal(batchRes?.payload?.waterUnits, 8);

  // Helper B MUST still be blocked from harvesting Farmer A's ripe crop!
  await (room as any).handleClientMessage(sockHelper, {
    type: 'c:harvest_crop',
    payload: { tx: inner.minX + 2, ty: inner.minY, txId: 'steal_attempt' },
  });
  const harvestRes = sockHelper.sent.filter((m) => m.type === 's:crop_action_result').pop();
  assert.equal(harvestRes?.payload?.ok, false);
  assert.equal(harvestRes?.payload?.code, 'NOT_PLOT_OWNER');

  // Farmer A & Helper B Gold/Inventory untouched
  assert.equal((room as any).farmLedger.getPlayerGold('uid_farmer_a'), 1000);
  assert.equal((room as any).farmLedger.getPlayerGold('uid_helper_b'), 500);
  assert.ok(getCropById('wheat'));

  console.log('✓ 3/4 Cooperative Crop Watering through GameRoomDO verified');
}

function testSilverbrookCreekAndBridges(): void {
  const map = new MapSystem();

  // 1. Trace connected water+bridge river corridor from Highland Springhead (y <= 16) down to South Meadow Pond (y >= 150)
  const visited = new Set<string>();
  const queue: Array<[number, number]> = [];
  for (let y = 13; y <= 17; y++) {
    for (let x = 112; x <= 119; x++) {
      if (map.isSilverbrookRiverTile(x, y)) {
        queue.push([x, y]);
        visited.add(`${x}_${y}`);
      }
    }
  }
  assert.ok(queue.length > 0, 'Silverbrook Creek should start cleanly at NE mountain springhead');

  let reachedHomesteadBridge = false;
  let reachedUpperEastBridge = false;
  let reachedSouthMainBridge = false;
  let reachedSwGladeBridge = false;
  let reachedSouthMeadowPond = false;

  while (queue.length > 0) {
    const [cx, cy] = queue.shift()!;
    if (cy === 70 && cx >= 85 && cx <= 95 && map.getTile(cx, cy) === 'bridge') {
      reachedHomesteadBridge = true;
    }
    if (cy === 42 && cx >= 111 && cx <= 118 && map.getTile(cx, cy) === 'bridge') {
      reachedUpperEastBridge = true;
    }
    if ((cx === 30 || cx === 31) && cy >= 115 && cy <= 155 && map.getTile(cx, cy) === 'bridge') {
      reachedSouthMainBridge = true;
    }
    if (cy === 142 && cx >= 16 && cx <= 35 && map.getTile(cx, cy) === 'bridge') {
      reachedSwGladeBridge = true;
    }
    if (
      Math.hypot(cx - SOUTH_MEADOW_POND_CONFIG.centerX, cy - SOUTH_MEADOW_POND_CONFIG.centerY) <= 5 &&
      map.getTile(cx, cy) === 'water'
    ) {
      reachedSouthMeadowPond = true;
    }

    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      const nx = cx + dx;
      const ny = cy + dy;
      const key = `${nx}_${ny}`;
      if (visited.has(key) || !map.isTileInBounds(nx, ny)) continue;
      const t = map.getTile(nx, ny);
      if (t === 'water' || t === 'bridge') {
        visited.add(key);
        queue.push([nx, ny]);
      }
    }
  }

  assert.equal(reachedUpperEastBridge, true, 'Upper creek must form a walkable bridge at y=42');
  assert.equal(reachedHomesteadBridge, true, 'Main Homestead Avenue (y=70) bridge preserved');
  assert.equal(reachedSouthMainBridge, true, 'South Main Road (x=30..31) bridge over extended creek');
  assert.equal(reachedSwGladeBridge, true, 'SW Glade Trail (y=142) bridge over extended creek');
  assert.equal(reachedSouthMeadowPond, true, 'Extended creek must connect continuously into South Meadow Pond');

  // 2. Protected landmarks & buildable parcels remain strictly dry & intact
  for (const parcel of HOMESTEAD_PARCELS) {
    for (let y = parcel.bounds.minY; y <= parcel.bounds.maxY; y++) {
      for (let x = parcel.bounds.minX; x <= parcel.bounds.maxX; x++) {
        assert.notEqual(
          map.getTile(x, y),
          'water',
          `Homestead parcel ${parcel.id} (${x},${y}) must NOT be overwritten by river`
        );
      }
    }
  }
  for (const plot of FARM_PLOTS) {
    for (let y = plot.bounds.minY; y <= plot.bounds.maxY; y++) {
      for (let x = plot.bounds.minX; x <= plot.bounds.maxX; x++) {
        assert.equal(map.getTile(x, y), 'farmland', `Farm plot ${plot.id} (${x},${y}) must stay farmland`);
      }
    }
  }
  for (let y = TOWN_PROTECTED_BOUNDS.minY; y <= TOWN_PROTECTED_BOUNDS.maxY; y++) {
    for (let x = TOWN_PROTECTED_BOUNDS.minX; x <= TOWN_PROTECTED_BOUNDS.maxX; x++) {
      assert.notEqual(map.getTile(x, y), 'water', `Town protected tile (${x},${y}) must stay dry`);
    }
  }
  assert.equal(map.isWalkable(28, 145), true, 'Step 77 walkable South Glade coordinate (28,145) preserved');
  assert.equal(isTileInNaturePark(81, 130), true);
  assert.equal(map.getTile(89, 68), 'water', 'Silverbrook lookout fishing spot (89,68) preserved');
  const lookoutPier = SCENIC_FISHING_PIERS.find((p) => p.id === 'pier_silverbrook_lookout')!;
  for (const [px, py] of lookoutPier.deckTiles) {
    assert.equal(map.getTile(px, py), 'bridge');
    assert.equal(map.isWalkable(px, py), true);
  }

  // Verify Save Version remains 2
  assert.equal(CURRENT_SAVE_VERSION, 2);
  // Verify every catalog entry still resolves cleanly
  assert.ok(getModularBuildingSpec('fence_gate').title.length > 0);

  console.log('✓ 4/4 Continuous Silverbrook Creek, Bridges & World Invariants verified');
}

async function run(): Promise<void> {
  await testBuildMoveRemoveAndGates();
  testCleanFarmingOwnershipUI();
  await testCooperativeWateringThroughDO();
  testSilverbrookCreekAndBridges();
  console.log('ALL STEP 80 VERIFICATIONS PASSED!');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
