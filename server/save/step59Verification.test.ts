/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CRAFTING_RECIPES,
  FARM_PLOTS,
  ITEMS,
  MAP_CONFIG,
  MERCHANT_CATALOG,
} from '../../src/game/constants';
import {
  BUILD_MENU_CATEGORIES,
  MODULAR_BUILDING_CATALOG,
  SHOP_DIRECTORY_GROUP_LABELS,
  SHOP_DIRECTORY_MERCHANTS,
  buildShopDirectoryEntries,
  getVisibleBuildMenuSpecs,
} from '../../src/game/data/BuildingCatalog';
import {
  LAKESIDE_DOUBLE_BENCHES,
  getLakesideBenchById,
  getNearestLakesideBench,
} from '../../src/game/data/LakesideBenches';
import { BuildingSystem } from '../../src/game/systems/BuildingSystem';
import { validateFarmFencePlacement } from '../../src/game/systems/FarmPlotOwnershipSystem';
import {
  FENCE_BIT_NW,
  FENCE_BIT_SE,
  computeFenceConnectionMask,
  formatFenceInsufficientMessage,
  getContinuousFenceCostPlan,
  getFenceRawMaterialRequirement,
  isFenceBuildingType,
} from '../../src/game/systems/FenceTopology';
import { InventorySystem } from '../../src/game/systems/InventorySystem';
import { canOwnerModifyBuilding } from '../../src/game/systems/LandOwnershipSystem';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { CURRENT_SAVE_VERSION, SaveSystem } from '../../src/game/systems/SaveSystem';
import { normalizeStorageSlots } from '../economy/inventoryAuthority';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(
      `ASSERTION FAILED: ${message} (expected=${String(expected)}, actual=${String(actual)})`
    );
  }
}

function testMapAndSaveCompatibility() {
  assertEqual(CURRENT_SAVE_VERSION, 2, 'CURRENT_SAVE_VERSION must remain 2');
  assertEqual(MAP_CONFIG.MIN_X, -64, 'Map MIN_X expanded to -64');
  assertEqual(MAP_CONFIG.MAX_X, 119, 'Map MAX_X must remain 119');
  assertEqual(MAP_CONFIG.MIN_Y, -68, 'Map MIN_Y expanded northward to -68');
  assertEqual(MAP_CONFIG.MAX_Y, 184, 'Map MAX_Y expanded to 184');
  assertEqual(MAP_CONFIG.WIDTH, 184, 'Map WIDTH expanded to 184');
  assertEqual(MAP_CONFIG.HEIGHT, 253, 'Map HEIGHT expanded to 253');

  // Verify existing Gold prices remain untouched
  assertEqual(ITEMS.wood.buyPrice, 4, 'wood buyPrice unchanged');
  assertEqual(ITEMS.wood.sellPrice, 2, 'wood sellPrice unchanged');
  assertEqual(ITEMS.stone.buyPrice, 6, 'stone buyPrice unchanged');
  assertEqual(ITEMS.stone.sellPrice, 3, 'stone sellPrice unchanged');
  assertEqual(ITEMS.cooked_meat.buyPrice, 20, 'cooked_meat buyPrice unchanged');
  assertEqual(ITEMS.cooked_meat.sellPrice, 12, 'cooked_meat sellPrice unchanged');
  assertEqual(ITEMS.grilled_fish.buyPrice, 25, 'grilled_fish buyPrice unchanged');
  assertEqual(ITEMS.grilled_fish.sellPrice, 15, 'grilled_fish sellPrice unchanged');
  assertEqual(ITEMS.rod_basic.buyPrice, 25, 'rod_basic buyPrice unchanged');
  assertEqual(ITEMS.house_small.buyPrice, 120, 'house_small buyPrice unchanged');
  assertEqual(ITEMS.storage_box.buyPrice, 35, 'storage_box buyPrice unchanged');
  assert(
    MERCHANT_CATALOG.some((e) => e.id === 'fence_gate' && e.price === 16),
    'fence_gate price in merchant catalog'
  );
  console.log('✓ Map bounds, CURRENT_SAVE_VERSION=2, and Gold prices preserved');
}

function testStorageBoxHiddenFromBuildMenuOnly() {
  assertEqual(BUILD_MENU_CATEGORIES.length, 9, 'BuildMenu must expose 9 modular categories (Step 65 expansion)');
  const expectedIds = BUILD_MENU_CATEGORIES.map((c) => c.id);
  assertEqual(
    JSON.stringify(expectedIds),
    JSON.stringify([
      'houses',
      'fencing',
      'flowers_plants',
      'trees_bushes',
      'garden_decor',
      'lighting',
      'outdoor_furniture',
      'farm_decor',
      'tools_weapons',
    ]),
    'BuildMenu category IDs match expanded modular taxonomy'
  );

  const allVisible = getVisibleBuildMenuSpecs();
  assert(
    !allVisible.some((s) => s.type === 'storage_box'),
    'storage_box must NEVER appear in getVisibleBuildMenuSpecs()'
  );
  for (const cat of expectedIds) {
    const specs = getVisibleBuildMenuSpecs(cat);
    assert(
      !specs.some((s) => s.type === 'storage_box'),
      `storage_box must not appear in category ${cat}`
    );
  }
  assertEqual(
    MODULAR_BUILDING_CATALOG.storage_box.hiddenFromBuildMenu,
    true,
    'storage_box hiddenFromBuildMenu flag set'
  );

  // Existing placed storage_box chests, storage slots, and ownership rules must stay 100% functional
  const mapSystem = new MapSystem();
  const buildingSystem = new BuildingSystem();
  const chestState = {
    version: 2,
    lastSaved: Date.now(),
    currentZone: 'Homestead District',
    player: {
      name: 'ChestTester',
      gender: 'male' as const,
      skinTone: '#d97706',
      hairColor: '#292524',
      clothesColor: '#3b82f6',
      coins: 100,
      currentTool: 'axe_basic' as const,
    },
    position: { tileX: 50, tileY: 50 },
    inventory: {
      coins: 100,
      slots: [{ item: 'axe_basic' as const, quantity: 1 }],
    },
    buildings: [
      {
        id: 'existing_chest_1',
        type: 'storage_box' as const,
        tileX: 52,
        tileY: 52,
        width: 1,
        height: 1,
        placedBy: 'ChestTester',
        ownerId: 'uid_chest_1',
        createdAt: 1000,
        storage: [{ item: 'wood' as const, quantity: 12 }],
      },
    ],
  };

  const migrated = SaveSystem.migrateGameState(chestState);
  buildingSystem.deserialize(migrated.buildings, mapSystem, 'uid_chest_1');
  assertEqual(buildingSystem.buildings.length, 1, 'Existing placed storage_box loaded');
  assertEqual(buildingSystem.buildings[0].storage?.[0]?.quantity, 12, 'Chest contents preserved');
  assertEqual(
    canOwnerModifyBuilding(buildingSystem.buildings[0], 'uid_chest_1'),
    true,
    'Existing storage_box owner modify/dismantle/open access preserved'
  );
  const normSlots = normalizeStorageSlots([{ item: 'fish', quantity: 5 }]);
  assertEqual(normSlots[0].quantity, 5, 'Storage slot normalization intact');
  console.log('✓ storage_box removed from Build Menu while existing chests stay 100% intact');
}

function testModularFenceAndGateSystem() {
  assert(isFenceBuildingType('fence_wood'), 'fence_wood is modular fence');
  assert(isFenceBuildingType('fence_gate'), 'fence_gate is modular fence');
  assert(isFenceBuildingType('fence_gate_post'), 'fence_gate_post is modular fence');
  assert(isFenceBuildingType('fence_corner_post'), 'fence_corner_post is modular fence');
  assert(!isFenceBuildingType('house_small'), 'house_small is not fence');

  const sampleLine = [
    { type: 'fence_corner_post' as const, tileX: 50, tileY: 50 },
    { type: 'fence_wood' as const, tileX: 51, tileY: 50 },
    { type: 'fence_gate' as const, tileX: 52, tileY: 50 },
    { type: 'fence_gate_post' as const, tileX: 53, tileY: 50 },
  ];

  const woodInfo = computeFenceConnectionMask(sampleLine, 51, 50, 0, 'fence_wood', false);
  assertEqual(woodInfo.mask, FENCE_BIT_NW | FENCE_BIT_SE, 'Fence connects NW corner post and SE gate');

  const closedGateInfo = computeFenceConnectionMask(sampleLine, 52, 50, 0, 'fence_gate', false);
  assertEqual(
    closedGateInfo.textureKey,
    'obj_fence_gate_closed_nw_se',
    'Closed gate visual texture key'
  );
  const openGateInfo = computeFenceConnectionMask(sampleLine, 52, 50, 0, 'fence_gate', true);
  assertEqual(
    openGateInfo.textureKey,
    'obj_fence_gate_open_nw_se',
    'Open gate visual texture key'
  );

  // Placement & Gate open/close passability toggle
  const mapSystem = new MapSystem();
  const buildingSystem = new BuildingSystem();
  const inventory = new InventorySystem();
  inventory.addItem('fence_gate', 1);

  const gate = buildingSystem.placeBuilding(
    'fence_gate',
    60,
    60,
    'BuilderA',
    mapSystem,
    inventory,
    { x: 58, y: 60 },
    [],
    [],
    [],
    0,
    'uid_builder_a'
  );
  assert(gate !== null, 'Gate placed successfully in Homestead District');
  assertEqual(Boolean(gate.isOpen), false, 'Gate defaults to closed');
  assertEqual(BuildingSystem.isBuildingSolid(gate), true, 'Closed gate is solid');
  assertEqual(mapSystem.isWalkable(60, 60), false, 'Map tile non-walkable while gate closed');

  const opened = buildingSystem.toggleGate(gate.id, mapSystem, true);
  assert(opened && opened.isOpen === true, 'toggleGate opens gate');
  assertEqual(BuildingSystem.isBuildingSolid(opened), false, 'Open gate is passable');
  assertEqual(mapSystem.isWalkable(60, 60), true, 'Map tile walkable while gate open');

  const closedAgain = buildingSystem.toggleGate(gate.id, mapSystem, false);
  assert(closedAgain && closedAgain.isOpen === false, 'toggleGate closes gate');
  assertEqual(mapSystem.isWalkable(60, 60), false, 'Map tile non-walkable again when gate closed');

  // Farm plot fence/gate ownership check
  const plot0 = FARM_PLOTS[0];
  const plotOwners = {
    [plot0.id]: {
      plotId: plot0.id,
      ownerId: 'uid_farmer_1',
      ownerName: 'FarmerOne',
      purchasedAt: 1000,
      pricePaid: plot0.purchasePrice,
    },
  };
  const fenceCandidate = {
    type: 'fence_gate' as const,
    tileX: plot0.bounds.minX,
    tileY: plot0.bounds.minY,
    width: 1,
    height: 1,
  };
  const ownerFenceOk = validateFarmFencePlacement(
    plotOwners,
    [],
    fenceCandidate,
    'uid_farmer_1',
    mapSystem
  );
  assert(ownerFenceOk.allowed, 'Farm plot owner can place fence_gate on owned plot');
  const nonOwnerFenceNo = validateFarmFencePlacement(
    plotOwners,
    [],
    fenceCandidate,
    'uid_stranger',
    mapSystem
  );
  assert(!nonOwnerFenceNo.allowed, 'Stranger cannot place fence_gate on someone else farm plot');

  // Cost plan checks
  const inv2 = new InventorySystem();
  inv2.addItem('wood', 3);
  inv2.addItem('stone', 1);
  inv2.addItem('fiber', 1);
  const gatePlan = getContinuousFenceCostPlan(inv2, 'fence_gate');
  assertEqual(gatePlan.canAfford, true, 'Raw materials plan affords fence_gate');
  assertEqual(gatePlan.source, 'raw', 'Raw materials plan uses raw source');
  assertEqual(getFenceRawMaterialRequirement('fence_corner_post').stone, 2, 'Corner post stone req=2');
  const emptyInv = new InventorySystem();
  const insufficientPlan = getContinuousFenceCostPlan(emptyInv, 'fence_gate');
  assertEqual(insufficientPlan.canAfford, false, 'Empty inventory fails fence_gate plan');
  assert(
    formatFenceInsufficientMessage(insufficientPlan, 'fence_gate').includes('ကျောက်တုံး'),
    'Insufficient message mentions stone for fence_gate'
  );
  console.log('✓ Modular fence, gate toggle, post auto-connection & farm ownership verified');
}

function testLakesideTwoSeaterAndDirectory() {
  assert(LAKESIDE_DOUBLE_BENCHES.length >= 6, 'Curated lakeside double benches present');
  for (const bench of LAKESIDE_DOUBLE_BENCHES) {
    assertEqual(bench.seatOffsets.length, 2, `Bench ${bench.id} supports strictly 2 seats`);
    assert(
      bench.seatOffsets[0].dx !== bench.seatOffsets[1].dx ||
        bench.seatOffsets[0].dy !== bench.seatOffsets[1].dy,
      `Bench ${bench.id} has distinct offsets for seat 0 and seat 1`
    );
    assert(getLakesideBenchById(bench.id) === bench, `Bench lookup by id ${bench.id}`);
  }
  const nearEast = getNearestLakesideBench(30, 62);
  assert(nearEast && nearEast.bench.id === 'bench_mirror_east_pier', 'Nearest bench resolution works');

  // Shop directory & food separation checks
  const foodRecipes = CRAFTING_RECIPES.filter((r) => Boolean(r.requiresCampfire));
  assertEqual(foodRecipes.length, 2, 'Exactly 2 campfire cooking recipes exist');
  assert(SHOP_DIRECTORY_MERCHANTS.length >= 4, 'Shop directory lists all 4 merchants');

  const dirEntries = buildShopDirectoryEntries();
  const groupCount = Object.keys(SHOP_DIRECTORY_GROUP_LABELS).length;
  assertEqual(groupCount, 5, 'Shop directory organizes items into 5 groups');
  for (const g of Object.keys(SHOP_DIRECTORY_GROUP_LABELS) as Array<keyof typeof SHOP_DIRECTORY_GROUP_LABELS>) {
    assert(
      dirEntries.some((e) => e.group === g),
      `Shop directory contains entries for group ${g}`
    );
  }
  assert(
    !dirEntries.some((e) => e.id === 'storage_box'),
    'Shop directory build section excludes hidden storage_box'
  );
  console.log('✓ Lakeside 2-seater benches & Shop directory / Food separation verified');
}

function main() {
  testMapAndSaveCompatibility();
  testStorageBoxHiddenFromBuildMenuOnly();
  testModularFenceAndGateSystem();
  testLakesideTwoSeaterAndDirectory();
  console.log('ALL STEP 59 VERIFICATION TESTS PASSED');
}

main();
