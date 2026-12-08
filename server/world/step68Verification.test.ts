/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import {
  CRAFTING_RECIPES,
  ITEMS,
  MERCHANT_CATALOG,
} from '../../src/game/constants';
import {
  BUILD_MENU_CATEGORIES,
  MODULAR_BUILDING_CATALOG,
  getVisibleBuildMenuSpecs,
} from '../../src/game/data/BuildingCatalog';
import {
  DEFAULT_WATER_BUCKET_CARRY_IDLE_TIMEOUT_MS,
  DEFAULT_WATER_BUCKET_POST_WATER_SETTLE_MS,
  createInitialWaterBucketState,
  resolveWaterBucketTick,
  transitionBucketOnCancelOrActionSwitch,
  transitionBucketOnWateringComplete,
  transitionBucketOnWateringMode,
  transitionBucketOnWellFetch,
} from '../../src/game/farming/waterBucketState';
import { BuildingSystem } from '../../src/game/systems/BuildingSystem';
import {
  FENCE_BIT_NE,
  FENCE_BIT_NW,
  FENCE_BIT_SE,
  FENCE_BIT_SW,
} from '../../src/game/systems/FenceTopology';
import { InventorySystem } from '../../src/game/systems/InventorySystem';
import {
  VALID_BUILDING_TYPES,
  validateServerOrClientBuild,
} from '../../src/game/systems/LandOwnershipSystem';
import { MapSystem } from '../../src/game/systems/MapSystem';
import {
  DECORATIVE_PATH_TYPES,
  computePathConnectionMask,
  getNextContinuousPathTile,
  isDecorativePathType,
} from '../../src/game/systems/PathTopology';
import { CURRENT_SAVE_VERSION, SaveSystem } from '../../src/game/systems/SaveSystem';
import { PlacedBuilding } from '../../src/game/types';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import { GameRoomDO } from '../cloudflare/GameRoomDO';

function testWaterBucketTemporaryCarryState(): void {
  // 1. Default idle state hides bucket even if waterUnits > 0 from prior session
  let state = createInitialWaterBucketState();
  let tick = resolveWaterBucketTick(state, 10, 1000, false);
  assert.equal(tick.visible, false, 'Bucket must NOT stick permanently just because waterUnits > 0');
  assert.equal(tick.nextState.phase, 'idle');

  // 2. Fetching water from Stone Well activates temporary carry state
  state = transitionBucketOnWellFetch(8, 2000);
  assert.equal(state.phase, 'carry');
  tick = resolveWaterBucketTick(state, 8, 2500, false);
  assert.equal(tick.visible, true, 'Bucket visible while carrying right after fetching at well');

  // 3. Sensible idle timeout automatically puts away bucket even if water units remain
  tick = resolveWaterBucketTick(
    state,
    8,
    2000 + DEFAULT_WATER_BUCKET_CARRY_IDLE_TIMEOUT_MS + 1,
    false
  );
  assert.equal(tick.visible, false, 'Bucket must auto-stow after idle timeout even with remaining water');
  assert.equal(tick.nextState.phase, 'idle');

  // 4. Watering mode opens bucket carry -> Cancel hides immediately
  state = transitionBucketOnWateringMode(true, 6);
  assert.equal(resolveWaterBucketTick(state, 6, 3000, false).visible, true);
  state = transitionBucketOnWateringMode(false, 6);
  assert.equal(
    resolveWaterBucketTick(state, 6, 3010, false).visible,
    false,
    'Cancelling watering immediately hides bucket even when water units > 0'
  );

  // 5. Completing single crop watering settles briefly then auto-stows
  state = transitionBucketOnWateringComplete(5, 4000);
  assert.equal(resolveWaterBucketTick(state, 5, 4200, false).visible, true);
  tick = resolveWaterBucketTick(
    state,
    5,
    4000 + DEFAULT_WATER_BUCKET_POST_WATER_SETTLE_MS + 5,
    false
  );
  assert.equal(tick.visible, false, 'Bucket auto-stows cleanly after watering completes');
  assert.equal(tick.nextState.phase, 'idle');

  // 6. Depleting water to 0 hides immediately
  state = transitionBucketOnWellFetch(1, 5000);
  assert.equal(resolveWaterBucketTick(state, 0, 5100, false).visible, false);

  // 7. Switching to another action (gathering, combat, fishing, sitting, build mode, seed mode, disconnect) stows cleanly
  state = transitionBucketOnWellFetch(8, 6000);
  state = transitionBucketOnCancelOrActionSwitch();
  assert.equal(state.phase, 'idle');
  assert.equal(resolveWaterBucketTick(state, 8, 6100, false).visible, false);

  console.log('✓ Part 1 Water Bucket temporary carry state machine (fetch/timeout/cancel/complete/switch) verified');
}

function testDecorativePathRegistriesAndCatalog(): void {
  assert.equal(BUILD_MENU_CATEGORIES.length, 9, 'Keep existing 9 BuildMenu categories intact');
  const decorSpecs = getVisibleBuildMenuSpecs('garden_decor');

  for (const pathType of DECORATIVE_PATH_TYPES) {
    assert.ok(isDecorativePathType(pathType), `${pathType} recognized as decorative path`);
    assert.ok(ITEMS[pathType], `${pathType} must exist in ITEMS`);
    assert.ok(VALID_BUILDING_TYPES.has(pathType), `${pathType} must exist in VALID_BUILDING_TYPES`);
    assert.ok(
      MERCHANT_CATALOG.some((m) => m.id === pathType && m.category === 'decoration'),
      `${pathType} listed in MERCHANT_CATALOG decoration category`
    );

    const spec = MODULAR_BUILDING_CATALOG[pathType];
    assert.ok(spec, `${pathType} must exist in MODULAR_BUILDING_CATALOG`);
    assert.equal(spec.category, 'garden_decor', `${pathType} placed under garden_decor (Decoration)`);
    assert.equal(spec.isNonSolid, true, `${pathType} must be walkable (isNonSolid: true)`);
    assert.equal(spec.supportsRotation, true, `${pathType} must support [R] rotation`);
    assert.equal(spec.footprint.width, 1);
    assert.equal(spec.footprint.height, 1);
    assert.ok(
      decorSpecs.some((s) => s.type === pathType),
      `${pathType} visible in Build Menu garden_decor specs`
    );

    const recipe = CRAFTING_RECIPES.find((r) => r.resultItem === pathType);
    assert.ok(recipe, `${pathType} crafting recipe exists`);
    assert.equal(recipe!.resultCount, 4, `${pathType} crafts 4 tiles per craft`);
  }

  console.log('✓ 3 Natural Decorative Paths registered cleanly across ITEMS, Shop, Recipes & Decoration Build Menu');
}

function testPathAutoTilingRotationAndContinuousPlacement(): void {
  // Cross + corner + isolated mask verification
  const cluster: Array<Pick<PlacedBuilding, 'type' | 'tileX' | 'tileY'>> = [
    { type: 'path_stone_rustic', tileX: 55, tileY: 55 },
    { type: 'path_stone_rustic', tileX: 54, tileY: 55 }, // NW
    { type: 'path_stone_rustic', tileX: 55, tileY: 54 }, // NE
    { type: 'path_stone_rustic', tileX: 56, tileY: 55 }, // SE
    { type: 'path_stone_rustic', tileX: 55, tileY: 56 }, // SW
    // Different path adjacent should NOT warp stone mask
    { type: 'path_dirt_natural', tileX: 60, tileY: 60 },
  ];

  const centerMask = computePathConnectionMask(cluster, 55, 55, 'path_stone_rustic', 0);
  assert.equal(
    centerMask.mask,
    FENCE_BIT_NW | FENCE_BIT_NE | FENCE_BIT_SE | FENCE_BIT_SW,
    '4-way stone intersection computes all 4 isometric bits'
  );
  assert.equal(centerMask.textureKey, 'obj_path_stone_rustic_m15_r0');

  const nwTip = computePathConnectionMask(cluster, 54, 55, 'path_stone_rustic', 0);
  assert.equal(nwTip.mask, FENCE_BIT_SE, 'NW end connects to SE center');

  const isolatedRot0 = computePathConnectionMask(cluster, 60, 60, 'path_dirt_natural', 0);
  const isolatedRot1 = computePathConnectionMask(cluster, 60, 60, 'path_dirt_natural', 1);
  assert.equal(isolatedRot0.textureKey, 'obj_path_dirt_natural_m0_r0');
  assert.equal(isolatedRot1.textureKey, 'obj_path_dirt_natural_m0_r1');

  // Continuous stepping along axis respects bounds and obstacles
  const map = new MapSystem();
  const blocked = new Set<string>(['52_50']);
  const nextStep = getNextContinuousPathTile(map, 51, 50, 0, (tx, ty) => !blocked.has(`${tx}_${ty}`));
  assert.ok(nextStep, 'Continuous placement steps cleanly around occupied tile');
  assert.notEqual(`${nextStep!.tileX}_${nextStep!.tileY}`, '52_50');

  console.log('✓ Path auto-tiling 4-bit masks, [R] orientations & continuous placement stepping verified');
}

function testPathPlacementCollisionWalkabilityAndDismantle(): void {
  const map = new MapSystem();
  const bs = new BuildingSystem();
  const inv = new InventorySystem();

  inv.addItem('house_small', 1);
  inv.addItem('path_wood_walkway', 3);
  inv.addItem('path_dirt_natural', 1);

  // Place house at (50, 50) -> 2x2
  const house = bs.placeBuilding(
    'house_small',
    50,
    50,
    'PathBuilder',
    map,
    inv,
    { x: 48, y: 50 },
    [],
    [],
    [],
    0,
    'uid_path_1'
  );
  assert.ok(house, 'House placed successfully');

  // Cannot overlap existing house
  const overlapHouse = bs.canPlaceBuilding(
    'path_wood_walkway',
    50,
    50,
    map,
    { x: 48, y: 52 },
    [],
    [],
    [],
    undefined,
    { ownerId: 'uid_path_1', checkLandOwnership: true }
  );
  assert.equal(overlapHouse.valid, false, 'Decorative path must NOT overlap existing house');

  // Can place right in front of house even while standing close/on non-solid path
  const pathTile = bs.placeBuilding(
    'path_wood_walkway',
    50,
    52,
    'PathBuilder',
    map,
    inv,
    { x: 50, y: 52 },
    [],
    [],
    [],
    1,
    'uid_path_1'
  );
  assert.ok(pathTile, 'Walkable decorative path places cleanly without self-trap rejection');
  assert.equal(pathTile!.rotation, 1, 'Path [R] rotation persisted on placement');
  assert.equal(BuildingSystem.isBuildingSolid(pathTile!), false, 'Path must be non-solid');
  assert.equal(map.isWalkable(50, 52), true, 'Tile remains walkable after placing path');

  // Cannot overlap existing path
  const overlapPath = bs.placeBuilding(
    'path_dirt_natural',
    50,
    52,
    'PathBuilder',
    map,
    inv,
    { x: 48, y: 52 },
    [],
    [],
    [],
    0,
    'uid_path_1'
  );
  assert.equal(overlapPath, null, 'Cannot place second path over existing path tile');

  // Move & rotate path
  const moved = bs.moveBuilding(
    pathTile!.id,
    51,
    52,
    map,
    { x: 49, y: 52 },
    [],
    [],
    [],
    3,
    'uid_path_1'
  );
  assert.ok(moved, 'Path moved successfully');
  assert.equal(moved!.rotation, 3, 'Path rotation preserved on moveBuilding');

  // Dismantle & refund
  const beforeCount = inv.getItemCount('path_wood_walkway');
  const dismantled = bs.dismantleBuilding(pathTile!.id, map, inv);
  assert.equal(dismantled, true, 'Path dismantled cleanly');
  assert.equal(inv.getItemCount('path_wood_walkway'), beforeCount + 1, 'Dismantled path refunded 1 item');
  assert.equal(map.isWalkable(51, 52), true);

  console.log('✓ Path non-solid walkability, house/building non-overlap, move/rotate & dismantle refund verified');
}

async function testSaveV2AndServerAuthority(): Promise<void> {
  assert.equal(CURRENT_SAVE_VERSION, 2, 'CURRENT_SAVE_VERSION remains 2');

  const migrated = SaveSystem.migrateGameState({
    version: 2,
    lastSaved: Date.now(),
    currentZone: 'Homestead District',
    player: {
      name: 'SaveTester',
      gender: 'female',
      skinTone: '#f5cfa0',
      hairColor: '#3b2414',
      clothesColor: '#059669',
      coins: 500,
      currentTool: 'axe_basic',
    },
    position: { tileX: 52, tileY: 54 },
    inventory: {
      coins: 500,
      slots: [{ item: 'path_stone_rustic', quantity: 4 }],
    },
    buildings: [
      {
        id: 'path_saved_1',
        type: 'path_stone_rustic',
        tileX: 54,
        tileY: 54,
        width: 1,
        height: 1,
        rotation: 1,
        ownerId: 'uid_save_1',
        placedBy: 'SaveTester',
        createdAt: 123456,
      },
    ],
  });

  const map = new MapSystem();
  const bs = new BuildingSystem();
  bs.deserialize(migrated.buildings, map, 'uid_save_1');
  assert.equal(bs.buildings.length, 1);
  assert.equal(bs.buildings[0].type, 'path_stone_rustic');
  assert.equal(bs.buildings[0].rotation, 1, 'Saved decorative path rotation preserved on deserialize');
  assert.equal(map.isWalkable(54, 54), true, 'Deserialized path remains walkable');

  // Authoritative server ledger & DO instantiation smoke test
  const ledger = new FarmPlotServerLedger();
  ledger.hydrateFromStorage(
    {},
    { uid_path_srv: 200 },
    { uid_path_srv: [{ item: 'path_dirt_natural', quantity: 2 }] },
    {}
  );
  const worldBuildings: PlacedBuilding[] = [];
  const valRes = validateServerOrClientBuild(
    worldBuildings,
    { type: 'path_dirt_natural', tileX: 58, tileY: 58 },
    'uid_path_srv',
    map
  );
  assert.equal(valRes.allowed, true, 'validateServerOrClientBuild allows valid Homestead path tile');

  const commitRes = await ledger.commitBuildWithWorldAtomic({
    uid: 'uid_path_srv',
    buildingType: 'path_dirt_natural',
    isMove: false,
    commitWorld: () => {
      worldBuildings.push({
        id: 'srv_path_1',
        type: 'path_dirt_natural',
        tileX: 58,
        tileY: 58,
        width: 1,
        height: 1,
        rotation: 1,
        ownerId: 'uid_path_srv',
        placedBy: 'ServerPathTester',
        createdAt: Date.now(),
      });
    },
    rollbackWorld: () => {
      worldBuildings.length = 0;
    },
  });
  assert.equal(commitRes.ok, true);
  assert.equal(
    commitRes.inventorySlots.find((s) => s.item === 'path_dirt_natural')?.quantity,
    1,
    'Server ledger consumes 1 path item cleanly'
  );

  const dismantleRes = await ledger.commitDismantleWithWorldAtomic({
    uid: 'uid_path_srv',
    buildingType: 'path_dirt_natural',
    commitWorld: () => {
      worldBuildings.length = 0;
    },
    rollbackWorld: () => {},
  });
  assert.equal(dismantleRes.ok, true);
  assert.equal(
    dismantleRes.inventorySlots.find((s) => s.item === 'path_dirt_natural')?.quantity,
    2,
    'Server dismantle refunds exact decorative path item cleanly'
  );

  // DO construction sanity check
  const storageMap = new Map<string, unknown>();
  const mockState = {
    storage: {
      get: async (k: string) => storageMap.get(k),
      put: async (k: string, v: unknown) => {
        storageMap.set(k, v);
      },
      delete: async (k: string) => {
        storageMap.delete(k);
      },
      list: async () => new Map(),
      transaction: async <T>(fn: (tx: unknown) => Promise<T>) => fn(mockState.storage),
    },
    blockConcurrencyWhile: async <T>(fn: () => Promise<T>) => fn(),
    waitUntil: () => {},
  };
  const room = new GameRoomDO(mockState as any, {} as any, {
    fetchImpl: async () => new Response('', { status: 404 }),
  });
  assert.ok(room);

  console.log('✓ Save Version 2, BuildingSystem deserialize & server-authoritative build commit verified');
}

async function main(): Promise<void> {
  testWaterBucketTemporaryCarryState();
  testDecorativePathRegistriesAndCatalog();
  testPathAutoTilingRotationAndContinuousPlacement();
  testPathPlacementCollisionWalkabilityAndDismantle();
  await testSaveV2AndServerAuthority();
  console.log('\nALL STEP 68 VERIFICATION CHECKS PASSED!');
  process.exit(0);
}

main().catch((err) => {
  console.error('STEP 68 VERIFICATION FAILED:', err);
  process.exit(1);
});
