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
  BUILD_MENU_CATEGORIES,
  MODULAR_BUILDING_CATALOG,
  getModularBuildingSpec,
} from '../../src/game/data/BuildingCatalog';
import {
  FARM_COUNTRYSIDE_MARKET_VENDOR,
  FARM_COUNTRYSIDE_PROPS,
  FARMING_SERVICE_PROTECTED_TILES,
  FARMING_SERVICE_ZONE,
} from '../../src/game/farming/wateringConfig';
import {
  FENCE_BIT_NW,
  FENCE_BIT_SE,
  computeFenceConnectionMask,
  isFenceBuildingType,
  isFenceGateType,
  isLampBuildingType,
} from '../../src/game/systems/FenceTopology';
import { BuildingSystem } from '../../src/game/systems/BuildingSystem';
import { InventorySystem } from '../../src/game/systems/InventorySystem';
import {
  VALID_BUILDING_TYPES,
  findAttachableCornerPost,
  validateServerOrClientBuild,
} from '../../src/game/systems/LandOwnershipSystem';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { NAME_CHANGE_COOLDOWN_MS } from '../../src/game/systems/PlayerIdentitySystem';
import { CURRENT_SAVE_VERSION, SaveSystem } from '../../src/game/systems/SaveSystem';
import { isDomTextInputElement } from '../../src/game/utils/domInputGuard';
import { BuildingType, PlacedBuilding } from '../../src/game/types';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import { DOStorageAdapter } from '../save/playerSaveFoundation';
import { GameRoomDO } from '../cloudflare/GameRoomDO';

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

function testKeyboardInputGuardAndCooldownPreservation(): void {
  // 1. Text inputs & contentEditable must trigger guard so W/A/S/D/E/R/Enter/Escape/Myanmar text pass unobstructed
  assert.equal(isDomTextInputElement({ tagName: 'INPUT', getAttribute: () => 'text' }), true);
  assert.equal(isDomTextInputElement({ tagName: 'input', getAttribute: () => null }), true);
  assert.equal(isDomTextInputElement({ tagName: 'INPUT', getAttribute: () => 'search' }), true);
  assert.equal(isDomTextInputElement({ tagName: 'TEXTAREA' }), true);
  assert.equal(isDomTextInputElement({ tagName: 'DIV', isContentEditable: true }), true);

  // Non-text inputs & canvas/body must NOT trigger guard
  assert.equal(isDomTextInputElement({ tagName: 'INPUT', getAttribute: () => 'checkbox' }), false);
  assert.equal(isDomTextInputElement({ tagName: 'INPUT', getAttribute: () => 'button' }), false);
  assert.equal(isDomTextInputElement({ tagName: 'INPUT', getAttribute: () => 'range' }), false);
  assert.equal(isDomTextInputElement({ tagName: 'CANVAS' }), false);
  assert.equal(isDomTextInputElement({ tagName: 'BODY' }), false);
  assert.equal(isDomTextInputElement(null), false);

  // 2. Preserve 30-day Name Change Cooldown
  assert.equal(NAME_CHANGE_COOLDOWN_MS, 30 * 24 * 60 * 60 * 1000);
  console.log('✓ DOM text input guard & 30-day rename cooldown verified');
}

function testGatesTopologyRotationAndCollision(): void {
  const gates: BuildingType[] = [
    'fence_gate',
    'fence_gate_tall',
    'fence_gate_double',
    'fence_gate_decorative',
    'fence_gate_heavy',
  ];

  for (const g of gates) {
    assert.equal(isFenceGateType(g), true, `${g} must pass isFenceGateType`);
    assert.equal(isFenceBuildingType(g), true, `${g} must pass isFenceBuildingType`);
  }

  // Build fence_wood + each new gate adjacent, verify topology connectivity & collision toggle
  const map = new MapSystem();
  const sys = new BuildingSystem();
  const inv = new InventorySystem();
  inv.addItem('fence_wood', 10);
  inv.addItem('fence_gate_tall', 1);
  inv.addItem('fence_gate_double', 1);
  inv.addItem('fence_gate_decorative', 1);
  inv.addItem('fence_gate_heavy', 1);

  const f1 = sys.placeBuilding('fence_wood', 58, 58, 'Tester', map, inv, undefined, undefined, undefined, undefined, 0, 'uid_tester');
  const f2 = sys.placeBuilding('fence_wood', 60, 58, 'Tester', map, inv, undefined, undefined, undefined, undefined, 0, 'uid_tester');
  const gate = sys.placeBuilding('fence_gate_double', 59, 58, 'Tester', map, inv, undefined, undefined, undefined, undefined, 1, 'uid_tester');
  assert.ok(f1 && f2 && gate, 'Gate and adjacent fences must place cleanly');
  assert.equal(gate!.rotation, 1);
  assert.equal(gate!.isOpen, false);

  // Closed gate is solid
  assert.equal(map.isWalkable(59, 58), false);

  // Topology recognizes NW/SE neighbor mask & rotated axis texture for fence_gate_double
  const maskInfo = computeFenceConnectionMask(sys.buildings, 59, 58, gate!.rotation, gate!.type, gate!.isOpen);
  assert.equal((maskInfo.rawMask & FENCE_BIT_NW) !== 0, true, 'Must detect NW neighbor at (58,58)');
  assert.equal((maskInfo.rawMask & FENCE_BIT_SE) !== 0, true, 'Must detect SE neighbor at (60,58)');
  assert.equal(maskInfo.textureKey, 'obj_fence_gate_double_closed_ne_sw');

  // Toggling gate makes tile passable & updates sprite texture to open; toggling back blocks it again
  const opened = sys.toggleGate(gate!.id, map);
  assert.ok(opened && opened.isOpen === true);
  assert.equal(map.isWalkable(59, 58), true);
  const openMask = computeFenceConnectionMask(sys.buildings, 59, 58, opened!.rotation, opened!.type, opened!.isOpen);
  assert.equal(openMask.textureKey, 'obj_fence_gate_double_open_ne_sw');

  const closed = sys.toggleGate(gate!.id, map);
  assert.ok(closed && closed.isOpen === false);
  assert.equal(map.isWalkable(59, 58), false);

  // Rotate other new gates cleanly via moveBuilding
  const heavy = sys.placeBuilding('fence_gate_heavy', 62, 58, 'Tester', map, inv, undefined, undefined, undefined, undefined, 0, 'uid_tester');
  assert.ok(heavy);
  const rotated = sys.moveBuilding(
    heavy!.id,
    62,
    58,
    map,
    undefined,
    undefined,
    undefined,
    undefined,
    1,
    'uid_tester'
  );
  assert.ok(rotated && rotated.rotation === 1);

  console.log('✓ All 5 wooden fence gates (topology, [R] rotation, [E] open/close collision) verified');
}

function testModularNonSolidAndSolidCollisionRules(): void {
  const nonSolidNonInteractive: BuildingType[] = [
    'decor_flower_pot',
    'decor_flowerbed',
    'decor_wildflower_patch',
    'decor_colorful_flowers',
    'decor_rose_bush',
    'decor_sunflower_cluster',
    'decor_lavender_patch',
    'decor_white_blossom',
    'decor_dense_flowers',
    'decor_wood_flower_pot',
    'decor_stone_flower_pot',
    'decor_ground_flower',
    'decor_flower_basket',
    'decor_stone_cluster',
  ];

  const solidTypes: BuildingType[] = [
    'decor_flower_stand',
    'decor_tree_small',
    'decor_tree_blossom',
    'decor_bush_green',
    'decor_tree_fruit',
    'decor_tree_tall_pine',
    'decor_bush_round',
    'decor_bench',
    'decor_stone_bench',
    'decor_wood_table',
    'decor_picnic_set',
    'decor_hay_bale',
    'decor_farm_sign',
    'decor_water_barrel',
    'decor_produce_crates',
    'decor_wood_planter',
    'decor_stone_planter',
    'decor_garden_post',
  ];

  const map = new MapSystem();
  const sys = new BuildingSystem();
  const inv = new InventorySystem();

  for (const t of nonSolidNonInteractive) {
    const spec = getModularBuildingSpec(t);
    assert.ok(spec, `Missing spec for ${t}`);
    assert.equal(spec!.isNonSolid, true, `${t} must be non-solid`);
    assert.equal(spec!.isInteractive, false, `${t} must have isInteractive: false (no walk-up [E] prompt)`);
  }

  for (const t of solidTypes) {
    const spec = getModularBuildingSpec(t);
    assert.ok(spec, `Missing spec for ${t}`);
    assert.equal(Boolean(spec!.isNonSolid), false, `${t} must be solid`);
  }

  inv.addItem('decor_lavender_patch', 1);
  inv.addItem('decor_tree_blossom', 1);

  const lavender = sys.placeBuilding('decor_lavender_patch', 60, 60, 'Tester', map, inv, undefined, undefined, undefined, undefined, 0, 'uid_tester');
  assert.ok(lavender);
  assert.equal(map.isWalkable(60, 60), true, 'Pass-through flower must remain walkable');

  const blossom = sys.placeBuilding('decor_tree_blossom', 62, 60, 'Tester', map, inv, undefined, undefined, undefined, undefined, 0, 'uid_tester');
  assert.ok(blossom);
  assert.equal(map.isWalkable(62, 60), false, 'Decorative tree must block movement');

  console.log('✓ Modular non-solid vs solid collision rules verified');
}

async function testLampsAndCornerPostComboServerValidation(): Promise<void> {
  const allLamps: BuildingType[] = [
    'lantern',
    'lamp_tall_wood',
    'lamp_rustic_farm',
    'lamp_garden',
    'lamp_stone_wood',
    'lamp_fence_small',
  ];

  for (const l of allLamps) {
    assert.equal(isLampBuildingType(l), true, `${l} must be recognized as a lamp`);
    assert.equal(getModularBuildingSpec(l)?.canCombineWithFenceCorner, true);
  }

  const ledger = new FarmPlotServerLedger();
  ledger.hydrateFromStorage({}, { uid_p1: 2000, uid_p2: 2000 }, { uid_p1: [], uid_p2: [] }, {});

  // Buy all 6 lamps + corner post from shop
  for (const itemId of [...allLamps, 'fence_corner_post'] as const) {
    const res = await ledger.applyVerifiedShopTradeAtomic({
      uid: 'uid_p1',
      payload: { action: 'buy_item', itemId, quantity: 1, shopSource: 'town_center' },
    });
    assert.equal(res.ok, true, `Should be able to buy ${itemId}`);
  }

  const map = new MapSystem();
  const sys = new BuildingSystem();
  const inv = new InventorySystem();
  inv.addItem('fence_corner_post', 2);
  inv.addItem('fence_wood', 1);
  inv.addItem('fence_gate_tall', 1);
  inv.addItem('lamp_tall_wood', 2);
  inv.addItem('lamp_garden', 2);

  // Place owned corner post + regular fence + gate
  const corner = sys.placeBuilding('fence_corner_post', 64, 64, 'P1', map, inv, undefined, undefined, undefined, undefined, 0, 'uid_p1');
  const fence = sys.placeBuilding('fence_wood', 65, 64, 'P1', map, inv, undefined, undefined, undefined, undefined, 0, 'uid_p1');
  const gate = sys.placeBuilding('fence_gate_tall', 66, 64, 'P1', map, inv, undefined, undefined, undefined, undefined, 0, 'uid_p1');
  assert.ok(corner && fence && gate);

  // Other player's corner post
  const strangerCorner: PlacedBuilding = {
    id: 'stranger_cp',
    type: 'fence_corner_post',
    tileX: 68,
    tileY: 64,
    width: 1,
    height: 1,
    ownerId: 'uid_p2',
    placedBy: 'P2',
    createdAt: Date.now(),
  };
  sys.buildings.push(strangerCorner);

  // Validation allows lamp on owned empty corner post, rejects regular fence/gate/stranger corner
  assert.ok(findAttachableCornerPost(sys.buildings, 'lamp_tall_wood', 64, 64, 'uid_p1'));
  assert.equal(
    validateServerOrClientBuild(sys.buildings, { type: 'lamp_tall_wood', tileX: 64, tileY: 64 }, 'uid_p1', map).allowed,
    true
  );
  assert.equal(
    validateServerOrClientBuild(sys.buildings, { type: 'lamp_tall_wood', tileX: 65, tileY: 64 }, 'uid_p1', map).allowed,
    false,
    'Lamp must NOT attach to regular fence_wood'
  );
  assert.equal(
    validateServerOrClientBuild(sys.buildings, { type: 'lamp_tall_wood', tileX: 66, tileY: 64 }, 'uid_p1', map).allowed,
    false,
    'Lamp must NOT attach to fence gate'
  );
  assert.equal(
    validateServerOrClientBuild(sys.buildings, { type: 'lamp_tall_wood', tileX: 68, tileY: 64 }, 'uid_p1', map).allowed,
    false,
    'Lamp must NOT attach to another player corner post'
  );

  // Combine lamp onto corner post in single tile (consumes 1 lamp, keeps same building id)
  const combined = sys.placeBuilding('lamp_tall_wood', 64, 64, 'P1', map, inv, undefined, undefined, undefined, undefined, 0, 'uid_p1');
  assert.ok(combined);
  assert.equal(combined!.id, corner!.id);
  assert.equal(combined!.attachedLampType, 'lamp_tall_wood');
  assert.equal(inv.getItemCount('lamp_tall_wood'), 1);

  // Double-lamp stacking on occupied corner post is rejected
  const secondLampCheck = validateServerOrClientBuild(
    sys.buildings,
    { type: 'lamp_garden', tileX: 64, tileY: 64 },
    'uid_p1',
    map
  );
  assert.equal(secondLampCheck.allowed, false);
  assert.equal(secondLampCheck.code, 'TILE_OCCUPIED');
  assert.ok(secondLampCheck.reason?.includes('မီးအိမ်တပ်ဆင်ထားပြီး'));

  // Bag-full safety on dual-item dismantle (1 free slot -> cannot refund 2 distinct items!)
  const fullInv = new InventorySystem();
  for (let i = 0; i < fullInv.maxSlots - 1; i++) {
    fullInv.slots.push({ item: 'wood', quantity: 1 });
  }
  assert.equal(
    fullInv.canFitItems([
      { item: 'fence_corner_post', quantity: 1 },
      { item: 'lamp_tall_wood', quantity: 1 },
    ]),
    false
  );

  // Server FarmPlotServerLedger dual-item atomic dismantle check
  ledger.hydrateFromStorage(
    {},
    { uid_p1: 500 },
    {
      uid_p1: [
        { item: 'fence_corner_post', quantity: 1 },
        { item: 'lamp_tall_wood', quantity: 1 },
      ],
    },
    {}
  );
  let serverBuildings: PlacedBuilding[] = [
    {
      id: 'cp_srv_1',
      type: 'fence_corner_post',
      tileX: 64,
      tileY: 64,
      width: 1,
      height: 1,
      ownerId: 'uid_p1',
      placedBy: 'P1',
      createdAt: Date.now(),
    },
  ];
  const buildCorner = await ledger.commitBuildWithWorldAtomic({
    uid: 'uid_p1',
    buildingType: 'fence_corner_post',
    isMove: false,
    commitWorld: () => {},
    rollbackWorld: () => {},
  });
  assert.equal(buildCorner.ok, true);

  const attachLamp = await ledger.commitBuildWithWorldAtomic({
    uid: 'uid_p1',
    buildingType: 'lamp_tall_wood',
    isMove: false,
    commitWorld: () => {
      serverBuildings[0].attachedLampType = 'lamp_tall_wood';
    },
    rollbackWorld: () => {
      delete serverBuildings[0].attachedLampType;
    },
  });
  assert.equal(attachLamp.ok, true);
  const afterAttachSlots = ledger.getPlayerInventory('uid_p1');
  assert.equal(afterAttachSlots.some((s) => s.item === 'fence_corner_post' || s.item === 'lamp_tall_wood'), false);

  // Dismantle returns BOTH fence_corner_post AND lamp_tall_wood
  const dismantleBoth = await ledger.commitDismantleWithWorldAtomic({
    uid: 'uid_p1',
    buildingType: 'fence_corner_post',
    extraRefundItem: serverBuildings[0].attachedLampType,
    commitWorld: () => {
      serverBuildings = [];
    },
    rollbackWorld: () => {},
  });
  assert.equal(dismantleBoth.ok, true);
  const slotsAfter = dismantleBoth.inventorySlots!;
  assert.ok(slotsAfter.some((s) => s.item === 'fence_corner_post' && s.quantity === 1));
  assert.ok(slotsAfter.some((s) => s.item === 'lamp_tall_wood' && s.quantity === 1));

  // Verify GameRoomDO instantiates cleanly with storage
  const storage = new MemoryDOStorage();
  const state = createMockDOState(storage);
  const env: any = {
    FIREBASE_PROJECT_ID: 'intrepid-cyclist-mbvhw',
    FIREBASE_DATABASE_ID: 'ai-studio-randomcity-5937d77e-b2d8-41e1-a0e0-e3c9da9af426',
  };
  const room = new GameRoomDO(state as any, env, {
    fetchImpl: async () => new Response('', { status: 404 }),
  });
  await state.waitForReady();
  assert.ok(room);

  console.log('✓ All 6 lamps, single-tile fence_corner_post combo & dual-refund dismantle verified');
}

function testRegistryCompleteness(): void {
  const allTypes = Object.keys(MODULAR_BUILDING_CATALOG) as BuildingType[];
  const categoryIds = new Set(BUILD_MENU_CATEGORIES.map((c) => c.id));
  const merchantSet = new Set(MERCHANT_CATALOG.map((m) => m.id));

  for (const type of allTypes) {
    assert.ok(ITEMS[type], `${type} must exist in ITEMS`);
    assert.ok(VALID_BUILDING_TYPES.has(type), `${type} must exist in VALID_BUILDING_TYPES`);
    const spec = MODULAR_BUILDING_CATALOG[type];
    if (!spec.hiddenFromBuildMenu) {
      assert.ok(
        categoryIds.has(spec.category as any),
        `${type} category "${spec.category}" must exist in BUILD_MENU_CATEGORIES`
      );
    }
    if (!spec.hiddenFromBuildMenu && spec.craftIngredients.length === 0) {
      assert.ok(merchantSet.has(type), `Shop-acquired building ${type} must exist in MERCHANT_CATALOG`);
    }
  }

  // Backward compatibility: legacy SaveSystem payload without attachedLampType loads untouched
  const migrated = SaveSystem.migrateGameState({
    version: CURRENT_SAVE_VERSION,
    player: {
      name: 'OldPlayer',
      gender: 'male',
      skinTone: '#f5cfa0',
      hairColor: '#3b2414',
      clothesColor: '#4c7c59',
      currentTool: 'axe_basic',
      coins: 100,
    },
    inventory: { coins: 100, slots: [{ item: 'fence_gate', quantity: 1 }] },
    buildings: [
      {
        id: 'legacy_cp_1',
        type: 'fence_corner_post',
        tileX: 50,
        tileY: 50,
        width: 1,
        height: 1,
        rotation: 0,
        ownerId: 'uid_legacy',
        placedBy: 'OldPlayer',
        createdAt: 1700000000000,
      },
      {
        id: 'legacy_gate_1',
        type: 'fence_gate',
        tileX: 51,
        tileY: 50,
        width: 1,
        height: 1,
        rotation: 0,
        isOpen: true,
        ownerId: 'uid_legacy',
        placedBy: 'OldPlayer',
        createdAt: 1700000000001,
      },
    ],
  });
  assert.ok(migrated && migrated.buildings.length === 2);
  assert.equal(migrated.buildings[0].attachedLampType, undefined);
  assert.equal(migrated.buildings[1].isOpen, true);
  assert.equal(CURRENT_SAVE_VERSION, 2);

  console.log('✓ All BuildingType registries, Shop catalog & Save v2 backward compatibility verified');
}

function testCountrysideMarketAndPavilionPlacement(): void {
  const map = new MapSystem();
  for (const [px, py] of FARMING_SERVICE_PROTECTED_TILES) {
    map.setProtectedProp(px, py, true);
  }

  const protectedKeys = new Set<string>();
  const allCountrysideCoords: Array<[number, number]> = [
    [FARM_COUNTRYSIDE_MARKET_VENDOR.tileX, FARM_COUNTRYSIDE_MARKET_VENDOR.tileY],
    ...FARM_COUNTRYSIDE_PROPS.map((p) => [p.tx, p.ty] as [number, number]),
  ];

  for (const [tx, ty] of allCountrysideCoords) {
    const key = `${tx},${ty}`;
    assert.equal(protectedKeys.has(key), false, `Duplicate countryside prop at (${tx}, ${ty})`);
    protectedKeys.add(key);

    // Must not overlap Stone Well (35,87) or Farmer NPC (39,90)
    assert.equal(
      tx === FARMING_SERVICE_ZONE.well.tileX && ty === FARMING_SERVICE_ZONE.well.tileY,
      false,
      'Must not overlap Stone Well'
    );
    assert.equal(
      tx === FARMING_SERVICE_ZONE.farmer.tileX && ty === FARMING_SERVICE_ZONE.farmer.tileY,
      false,
      'Must not overlap Farmer NPC'
    );

    // Must not overlap Homestead Buildable Zone
    const inHomestead =
      tx >= BUILDABLE_ZONE_BOUNDS.minX &&
      tx <= BUILDABLE_ZONE_BOUNDS.maxX &&
      ty >= BUILDABLE_ZONE_BOUNDS.minY &&
      ty <= BUILDABLE_ZONE_BOUNDS.maxY;
    assert.equal(inHomestead, false, `Countryside prop (${tx},${ty}) must stay outside Homestead`);

    // Must not overlap any Farm Plot or Pond Water or Main Paved Road
    for (const plot of FARM_PLOTS) {
      const inPlot =
        tx >= plot.bounds.minX &&
        tx <= plot.bounds.maxX &&
        ty >= plot.bounds.minY &&
        ty <= plot.bounds.maxY;
      assert.equal(inPlot, false, `Countryside prop (${tx},${ty}) must not overlap ${plot.id}`);
    }

    const tileType = map.getTile(tx, ty);
    assert.notEqual(tileType, 'water', `Countryside prop (${tx},${ty}) must not be placed on water`);
    assert.notEqual(tileType, 'road', `Countryside prop (${tx},${ty}) must not block main road`);
    assert.notEqual(tileType, 'path', `Countryside prop (${tx},${ty}) must not block dirt footpath`);

    // Must be protected from overlapping builds
    assert.equal(map.protectedPropTiles.has(`${tx}_${ty}`), true, `(${tx},${ty}) must be protected`);
  }

  // Must not collide with existing countryside landmark tree at (22, 92)
  assert.equal(protectedKeys.has('22,92'), false, 'Must not overlap landmark tree (22,92)');

  console.log('✓ Countryside Market & Rest Pavilion tile placement & non-overlap verified');
}

async function run(): Promise<void> {
  testKeyboardInputGuardAndCooldownPreservation();
  testGatesTopologyRotationAndCollision();
  testModularNonSolidAndSolidCollisionRules();
  await testLampsAndCornerPostComboServerValidation();
  testRegistryCompleteness();
  testCountrysideMarketAndPavilionPlacement();
  console.log('ALL STEP 65 VERIFICATION TESTS PASSED');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
