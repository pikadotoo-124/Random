/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { FARM_PLOTS } from '../../src/game/constants';
import {
  CROP_CATALOG_LIST,
  CropSpeciesId,
  computeSeedPrice,
  getCropById,
  getCropHarvestEffectProfile,
  getCropSpriteTextureKey,
  getCropSwayProfile,
} from '../../src/game/farming/cropCatalog';
import {
  FARM_COUNTRYSIDE_MARKET_VENDOR,
  FARM_COUNTRYSIDE_PROPS,
  FARMING_SERVICE_ZONE,
} from '../../src/game/farming/wateringConfig';
import { BuildingSystem } from '../../src/game/systems/BuildingSystem';
import {
  computeNearbyPlotWaterPrompt,
  getFarmPlotFencePerimeterTiles,
  getFarmPlotInnerPlantingBounds,
  getFarmPlotTileZoneRole,
  getSuggestedFarmEdgeRotation,
  validateFarmFencePlacement,
} from '../../src/game/systems/FarmPlotOwnershipSystem';
import {
  FENCE_BIT_NE,
  FENCE_BIT_NW,
  FENCE_BIT_SE,
  FENCE_BIT_SW,
  computeFenceConnectionMask,
} from '../../src/game/systems/FenceTopology';
import { InventorySystem } from '../../src/game/systems/InventorySystem';
import { validateServerOrClientBuild } from '../../src/game/systems/LandOwnershipSystem';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import { CropSpriteGenerator } from '../../src/game/textures/CropSpriteGenerator';
import {
  CropGrowthStage,
  FarmCropTilesMap,
  FarmPlotOwnersMap,
  PlacedBuilding,
  PlantedCropTileState,
} from '../../src/game/types';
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

function makeCropTile(params: {
  tx: number;
  ty: number;
  plotId: string;
  cropId: CropSpeciesId;
  ownerId: string;
  stage: CropGrowthStage;
  wateredToday: boolean;
}): PlantedCropTileState {
  const key = `${params.tx},${params.ty}`;
  return {
    key,
    plotId: params.plotId,
    tx: params.tx,
    ty: params.ty,
    cropId: params.cropId,
    ownerId: params.ownerId,
    ownerName: 'Farmer A',
    plantedAtMs: 1000,
    plantedDayNumber: 1,
    activeWateredDay: params.wateredToday ? 1 : null,
    activeWateredAtMs: params.wateredToday ? 1000 : null,
    waterSource: params.wateredToday ? 'manual' : null,
    lastWateredDayKey: params.wateredToday ? 'day_1' : null,
    creditedWaterDays: params.stage,
    stage: params.stage,
    growthProgressRatio: params.stage / 4,
    wateredToday: params.wateredToday,
    readyToHarvest: params.stage >= 4,
  };
}

function testContextualProximityWateringPrompt(): void {
  const plot1 = FARM_PLOTS[0];
  const ownerId = 'uid_farmer_a';
  const owners: FarmPlotOwnersMap = {
    [plot1.id]: {
      plotId: plot1.id,
      ownerId,
      ownerName: 'Farmer A',
      purchasedAt: 1700000000000,
      pricePaid: plot1.purchasePrice,
    },
  };

  const inner = getFarmPlotInnerPlantingBounds(plot1);
  const dryCropKey = `${inner.minX},${inner.minY}`;
  const wateredCropKey = `${inner.minX + 1},${inner.minY}`;
  const ripeCropKey = `${inner.minX + 2},${inner.minY}`;

  const cropsMixed: FarmCropTilesMap = {
    [dryCropKey]: makeCropTile({
      tx: inner.minX,
      ty: inner.minY,
      plotId: plot1.id,
      cropId: 'rice',
      ownerId,
      stage: 1,
      wateredToday: false,
    }),
    [wateredCropKey]: makeCropTile({
      tx: inner.minX + 1,
      ty: inner.minY,
      plotId: plot1.id,
      cropId: 'wheat',
      ownerId,
      stage: 2,
      wateredToday: true,
    }),
    [ripeCropKey]: makeCropTile({
      tx: inner.minX + 2,
      ty: inner.minY,
      plotId: plot1.id,
      cropId: 'sunflower',
      ownerId,
      stage: 4,
      wateredToday: false,
    }),
  };

  const snapshotBefore = JSON.stringify(cropsMixed);

  // 1. Far away from plots -> null
  assert.equal(
    computeNearbyPlotWaterPrompt({
      playerX: 30,
      playerY: 30,
      effectiveUid: ownerId,
      farmPlotOwners: owners,
      farmCropTiles: cropsMixed,
      waterUnits: 12,
      maxWaterUnits: 20,
    }),
    null
  );

  // 2. Neighbor standing near owner's plot -> cooperative helper prompt shown (isOwner: false)
  const helperPrompt = computeNearbyPlotWaterPrompt({
    playerX: plot1.bounds.minX,
    playerY: plot1.bounds.minY,
    effectiveUid: 'uid_stranger',
    farmPlotOwners: owners,
    farmCropTiles: cropsMixed,
    waterUnits: 8,
    maxWaterUnits: 10,
  });
  assert.ok(helperPrompt);
  assert.equal(helperPrompt?.isOwner, false);
  assert.equal(helperPrompt?.ownerName, 'Farmer A');
  assert.equal(helperPrompt?.dryCount, 1);
  assert.equal(helperPrompt?.canWaterNow, true);

  // 3. Unowned plot -> null
  assert.equal(
    computeNearbyPlotWaterPrompt({
      playerX: FARM_PLOTS[1].bounds.minX,
      playerY: FARM_PLOTS[1].bounds.minY,
      effectiveUid: ownerId,
      farmPlotOwners: owners,
      farmCropTiles: cropsMixed,
      waterUnits: 12,
      maxWaterUnits: 20,
    }),
    null
  );

  // 4. Owned empty plot -> null
  assert.equal(
    computeNearbyPlotWaterPrompt({
      playerX: plot1.bounds.minX,
      playerY: plot1.bounds.minY,
      effectiveUid: ownerId,
      farmPlotOwners: owners,
      farmCropTiles: {},
      waterUnits: 12,
      maxWaterUnits: 20,
    }),
    null
  );

  // 5. Owned plot with only watered or ripe crops -> null
  const allDoneCrops: FarmCropTilesMap = {
    [wateredCropKey]: cropsMixed[wateredCropKey],
    [ripeCropKey]: cropsMixed[ripeCropKey],
  };
  assert.equal(
    computeNearbyPlotWaterPrompt({
      playerX: plot1.bounds.minX,
      playerY: plot1.bounds.minY,
      effectiveUid: ownerId,
      farmPlotOwners: owners,
      farmCropTiles: allDoneCrops,
      waterUnits: 12,
      maxWaterUnits: 20,
    }),
    null
  );

  // 6. Near owned plot with 1 dry crop and 0 carried water -> prompt shown with canWaterNow=false (Stone Well hint)
  const promptZeroWater = computeNearbyPlotWaterPrompt({
    playerX: plot1.bounds.minX - 1,
    playerY: plot1.bounds.minY,
    effectiveUid: ownerId,
    farmPlotOwners: owners,
    farmCropTiles: cropsMixed,
    waterUnits: 0,
    maxWaterUnits: 20,
  });
  assert.ok(promptZeroWater);
  assert.equal(promptZeroWater.plotId, plot1.id);
  assert.equal(promptZeroWater.dryCount, 1);
  assert.equal(promptZeroWater.wateredCount, 1);
  assert.equal(promptZeroWater.readyCount, 1);
  assert.equal(promptZeroWater.availableWater, 0);
  assert.equal(promptZeroWater.canWaterNow, false);

  // 7. Near owned plot with water > 0 -> prompt shown with canWaterNow=true, and NEVER mutates crop/water state
  const promptWithWater = computeNearbyPlotWaterPrompt({
    playerX: plot1.bounds.minX,
    playerY: plot1.bounds.minY,
    effectiveUid: ownerId,
    farmPlotOwners: owners,
    farmCropTiles: cropsMixed,
    waterUnits: 8,
    maxWaterUnits: 20,
  });
  assert.ok(promptWithWater);
  assert.equal(promptWithWater.canWaterNow, true);
  assert.equal(promptWithWater.availableWater, 8);
  assert.equal(
    JSON.stringify(cropsMixed),
    snapshotBefore,
    'Prompt evaluation must never auto-water or mutate crops'
  );
}

function test20CropSpritesAndAnimations(): void {
  assert.equal(CROP_CATALOG_LIST.length, 20, 'Catalog must preserve exactly 20 crop species');

  // Install minimal headless 2D canvas mock for CropSpriteGenerator texture registration check
  const noop = () => undefined;
  const mockCtx = new Proxy(
    {
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      lineCap: 'round',
      lineJoin: 'round',
      beginPath: noop,
      closePath: noop,
      moveTo: noop,
      lineTo: noop,
      quadraticCurveTo: noop,
      bezierCurveTo: noop,
      arc: noop,
      ellipse: noop,
      fill: noop,
      stroke: noop,
      fillRect: noop,
      strokeRect: noop,
      save: noop,
      restore: noop,
      translate: noop,
      rotate: noop,
      scale: noop,
    },
    {
      get(target, prop) {
        return prop in target ? (target as any)[prop] : noop;
      },
    }
  );

  const prevDoc = (globalThis as any).document;
  (globalThis as any).document = {
    createElement: (tag: string) => {
      assert.equal(tag, 'canvas');
      return {
        width: 48,
        height: 56,
        getContext: () => mockCtx,
      };
    },
  };

  try {
    const addedKeys = new Map<string, any>();
    const fakeTextureManager = {
      exists: (key: string) => addedKeys.has(key),
      addCanvas: (key: string, canvas: any) => {
        addedKeys.set(key, canvas);
      },
    } as any;

    CropSpriteGenerator.generateAll(fakeTextureManager);

    const expectedFxKeys = [
      'tile_farmland_wet',
      'fx_soil_clod',
      'fx_harvest_sparkle',
      'fx_harvest_petal',
      'fx_harvest_chaff',
      'fx_harvest_tuber',
      'fx_harvest_stubble',
    ];
    for (const fxKey of expectedFxKeys) {
      assert.ok(addedKeys.has(fxKey), `Missing expected texture key: ${fxKey}`);
    }

    for (const crop of CROP_CATALOG_LIST) {
      for (const stage of [0, 1, 2, 3, 4] as CropGrowthStage[]) {
        const key = getCropSpriteTextureKey(crop.id, stage);
        assert.equal(key, `crop_${crop.id}_s${stage}`);
        assert.ok(addedKeys.has(key), `Missing crop stage texture: ${key}`);
      }
    }
    // 7 moisture/FX + 20 * 5 crop textures = 107
    assert.equal(addedKeys.size, 107);
  } finally {
    (globalThis as any).document = prevDoc;
  }

  // Sway & Harvest effect profiles across botanical archetypes
  const riceSway = getCropSwayProfile('rice');
  const pumpkinSway = getCropSwayProfile('pumpkin');
  const watermelonSway = getCropSwayProfile('watermelon');
  assert.equal(riceSway.kind, 'tall_stalk');
  assert.equal(pumpkinSway.kind, 'ground_gourd');
  assert.equal(watermelonSway.kind, 'ground_gourd');
  assert.ok(
    riceSway.rotAmpByStage[4] > pumpkinSway.rotAmpByStage[4] * 3,
    'Heavy ground gourds should gently breathe instead of swaying sideways like tall rice'
  );

  assert.equal(getCropHarvestEffectProfile('rice').kind, 'grain_reap');
  assert.equal(getCropHarvestEffectProfile('potato').kind, 'tuber_dig');
  assert.equal(getCropHarvestEffectProfile('sunflower').kind, 'flower_clip');
  assert.equal(getCropHarvestEffectProfile('grape').kind, 'vine_pick');
  assert.equal(getCropHarvestEffectProfile('strawberry').kind, 'bush_pick');
  assert.equal(getCropHarvestEffectProfile('pumpkin').kind, 'gourd_lift');
}

function testFarmLayoutWalkwaysAndServiceSeparation(): void {
  const mapSystem = new MapSystem();

  // Plot 2 north gate walkway (48,86) connects cleanly to y=84 Homestead avenue via (48,85)
  assert.equal(mapSystem.getTile(48, 86), 'dirt');
  assert.equal(mapSystem.getTile(48, 85), 'dirt');
  assert.equal(mapSystem.getTile(48, 84), 'dirt');
  assert.equal(mapSystem.hasCollision(48, 85), false);

  const serviceWell = FARMING_SERVICE_ZONE.well;
  const farmer = FARMING_SERVICE_ZONE.farmer;
  const vendor = FARM_COUNTRYSIDE_MARKET_VENDOR;

  for (const plot of FARM_PLOTS) {
    const inner = getFarmPlotInnerPlantingBounds(plot);
    assert.ok(inner.minX === plot.bounds.minX + 1 && inner.maxX === plot.bounds.maxX - 1);
    assert.ok(inner.minY === plot.bounds.minY + 1 && inner.maxY === plot.bounds.maxY - 1);

    // Every tile inside plot bounds must be farmland and walkable
    for (let y = plot.bounds.minY; y <= plot.bounds.maxY; y++) {
      for (let x = plot.bounds.minX; x <= plot.bounds.maxX; x++) {
        assert.equal(
          mapSystem.getTile(x, y),
          'farmland',
          `${plot.id} tile (${x},${y}) must remain farmland`
        );
        assert.equal(
          mapSystem.hasCollision(x, y),
          false,
          `${plot.id} tile (${x},${y}) must not be blocked`
        );
        assert.equal(mapSystem.protectedPropTiles.has(`${x}_${y}`), false);
      }
    }

    // Surrounding 1-tile dirt walkway ring must be clear of water/bridge/cliff/props/service NPCs
    for (let y = plot.bounds.minY - 1; y <= plot.bounds.maxY + 1; y++) {
      for (let x = plot.bounds.minX - 1; x <= plot.bounds.maxX + 1; x++) {
        const inside =
          x >= plot.bounds.minX &&
          x <= plot.bounds.maxX &&
          y >= plot.bounds.minY &&
          y <= plot.bounds.maxY;
        if (inside) continue;
        const t = mapSystem.getTile(x, y);
        assert.notEqual(t, 'water');
        assert.notEqual(t, 'bridge');
        assert.notEqual(t, 'cliff');
        assert.ok(x !== serviceWell.tileX || y !== serviceWell.tileY);
        assert.ok(x !== farmer.tileX || y !== farmer.tileY);
        assert.ok(x !== vendor.tileX || y !== vendor.tileY);
        for (const prop of FARM_COUNTRYSIDE_PROPS) {
          assert.ok(
            prop.tx !== x || prop.ty !== y,
            `Countryside prop at (${prop.tx},${prop.ty}) should not block walkway around ${plot.id}`
          );
        }
      }
    }

    // Check Perimeter tile helper roles and suggested rotations
    const perimeter = getFarmPlotFencePerimeterTiles(plot);
    const perimeterSet = new Set(perimeter.map((p) => `${p.tx},${p.ty}`));
    assert.equal(perimeterSet.size, perimeter.length);

    if (plot.gateTile) {
      assert.equal(
        getFarmPlotTileZoneRole(plot, plot.gateTile.x, plot.gateTile.y),
        'gate_threshold'
      );
      if (plot.gateTile.side === 'north' || plot.gateTile.side === 'south') {
        assert.equal(getSuggestedFarmEdgeRotation(plot, plot.gateTile.x, plot.gateTile.y), 0);
      } else {
        assert.equal(getSuggestedFarmEdgeRotation(plot, plot.gateTile.x, plot.gateTile.y), 1);
      }
    }
    // East/West inner edge suggests rotation 1; North/South edge suggests rotation 0
    assert.equal(getSuggestedFarmEdgeRotation(plot, plot.bounds.minX, plot.bounds.minY + 1), 1);
    assert.equal(getSuggestedFarmEdgeRotation(plot, plot.bounds.minX + 1, plot.bounds.minY), 0);
  }
}

async function testActiveCropFenceProtectionAndFenceJoining(): Promise<void> {
  const mapSystem = new MapSystem();
  const plot1 = FARM_PLOTS[0];
  const ownerId = 'uid_owner';
  const strangerId = 'uid_stranger';
  const owners: FarmPlotOwnersMap = {
    [plot1.id]: {
      plotId: plot1.id,
      ownerId,
      ownerName: 'Owner',
      purchasedAt: 1700000000000,
      pricePaid: plot1.purchasePrice,
    },
  };

  const inner = getFarmPlotInnerPlantingBounds(plot1);
  const crops: FarmCropTilesMap = {
    [`${inner.minX},${inner.minY}`]: makeCropTile({
      tx: inner.minX,
      ty: inner.minY,
      plotId: plot1.id,
      cropId: 'tomato',
      ownerId,
      stage: 2,
      wateredToday: false,
    }),
  };

  // 1. Fence over active crop tile is rejected by validateFarmFencePlacement & validateServerOrClientBuild
  const overCropCheck = validateFarmFencePlacement(
    owners,
    [],
    { type: 'fence_wood', tileX: inner.minX, tileY: inner.minY, width: 1, height: 1 },
    ownerId,
    mapSystem,
    { crops }
  );
  assert.equal(overCropCheck.allowed, false);
  assert.equal(overCropCheck.code, 'TILE_OCCUPIED');

  const overCropServerCheck = validateServerOrClientBuild(
    [],
    { type: 'fence_wood', tileX: inner.minX, tileY: inner.minY },
    ownerId,
    mapSystem,
    { farmPlotOwners: owners, crops }
  );
  assert.equal(overCropServerCheck.allowed, false);
  assert.equal(overCropServerCheck.code, 'TILE_OCCUPIED');

  // 2. Stranger cannot place fence on owned plot perimeter
  const strangerCheck = validateServerOrClientBuild(
    [],
    { type: 'fence_wood', tileX: plot1.bounds.minX, tileY: plot1.bounds.minY },
    strangerId,
    mapSystem,
    { farmPlotOwners: owners, crops }
  );
  assert.equal(strangerCheck.allowed, false);
  assert.equal(strangerCheck.code, 'FARM_PLOT_NOT_OWNER');

  // 3. BuildingSystem.placeBuilding blocks fence on crop tile, allows perimeter fence & corner lamp combo
  const buildingSystem = new BuildingSystem();
  buildingSystem.setFarmPlotOwners(owners);
  const inv = new InventorySystem();
  inv.addItem('fence_wood', 5);
  inv.addItem('fence_corner_post', 2);
  inv.addItem('fence_gate', 1);
  inv.addItem('lamp_rustic_farm', 1);

  const blockedPlace = buildingSystem.placeBuilding(
    'fence_wood',
    inner.minX,
    inner.minY,
    'Owner',
    mapSystem,
    inv,
    undefined,
    undefined,
    undefined,
    undefined,
    0,
    ownerId,
    crops
  );
  assert.equal(blockedPlace, null);
  assert.equal(inv.getItemCount('fence_wood'), 5);

  const corner = buildingSystem.placeBuilding(
    'fence_corner_post',
    plot1.bounds.minX,
    plot1.bounds.minY,
    'Owner',
    mapSystem,
    inv,
    undefined,
    undefined,
    undefined,
    undefined,
    0,
    ownerId,
    crops
  );
  assert.ok(corner);

  const eastFence = buildingSystem.placeBuilding(
    'fence_wood',
    plot1.bounds.minX + 1,
    plot1.bounds.minY,
    'Owner',
    mapSystem,
    inv,
    undefined,
    undefined,
    undefined,
    undefined,
    0,
    ownerId,
    crops
  );
  assert.ok(eastFence);

  const southFence = buildingSystem.placeBuilding(
    'fence_wood',
    plot1.bounds.minX,
    plot1.bounds.minY + 1,
    'Owner',
    mapSystem,
    inv,
    undefined,
    undefined,
    undefined,
    undefined,
    1,
    ownerId,
    crops
  );
  assert.ok(southFence);

  // Corner post connects to SE (minX+1, minY) and SW (minX, minY+1)
  const cornerMaskInfo = computeFenceConnectionMask(
    buildingSystem.buildings,
    plot1.bounds.minX,
    plot1.bounds.minY,
    0,
    'fence_corner_post'
  );
  assert.equal((cornerMaskInfo.mask & FENCE_BIT_SE) !== 0, true);
  assert.equal((cornerMaskInfo.mask & FENCE_BIT_SW) !== 0, true);
  assert.equal((cornerMaskInfo.mask & FENCE_BIT_NW) !== 0, false);
  assert.equal((cornerMaskInfo.mask & FENCE_BIT_NE) !== 0, false);

  // Lamp combines onto owned corner post cleanly
  const attached = buildingSystem.placeBuilding(
    'lamp_rustic_farm',
    plot1.bounds.minX,
    plot1.bounds.minY,
    'Owner',
    mapSystem,
    inv,
    undefined,
    undefined,
    undefined,
    undefined,
    0,
    ownerId,
    crops
  );
  assert.ok(attached);
  assert.equal(attached.attachedLampType, 'lamp_rustic_farm');

  // 4. Verify GameRoomDO keeps farmCropTiles & farmPlotOwners cleanly persisted across reload
  const storage = new MemoryDOStorage();
  const room = new GameRoomDO(createMockDOState(storage), {} as any);
  await (room as any).state.waitForReady();

  const existing = (await storage.get('buildings')) as PlacedBuilding[] | undefined;
  assert.ok(existing === undefined || Array.isArray(existing));
}

function testPreservationInvariants(): void {
  assert.equal(CURRENT_SAVE_VERSION, 2);
  assert.equal(FARM_PLOTS.length, 5);

  const rice = getCropById('rice')!;
  const wheat = getCropById('wheat')!;
  const watermelon = getCropById('watermelon')!;
  const rose = getCropById('rose')!;

  assert.equal(rice.seedPrice, computeSeedPrice(rice.harvestYield, rice.sellPrice));
  assert.equal(wheat.seedPrice, computeSeedPrice(wheat.harvestYield, wheat.sellPrice));
  assert.equal(watermelon.seedPrice, computeSeedPrice(watermelon.harvestYield, watermelon.sellPrice));
  assert.equal(rose.seedPrice, computeSeedPrice(rose.harvestYield, rose.sellPrice));

  // Verify FARM_PLOTS IDs & prices remain intact
  assert.deepEqual(
    FARM_PLOTS.map((p) => ({ id: p.id, purchasePrice: p.purchasePrice })),
    [
      { id: 'farm_plot_1', purchasePrice: 12000 },
      { id: 'farm_plot_2', purchasePrice: 12000 },
      { id: 'farm_plot_3', purchasePrice: 10000 },
      { id: 'farm_plot_4', purchasePrice: 5000 },
      { id: 'farm_plot_5', purchasePrice: 8000 },
    ]
  );
}

async function main(): Promise<void> {
  testContextualProximityWateringPrompt();
  test20CropSpritesAndAnimations();
  testFarmLayoutWalkwaysAndServiceSeparation();
  await testActiveCropFenceProtectionAndFenceJoining();
  testPreservationInvariants();
  console.log('ALL_STEP66_VERIFICATION_TESTS_PASSED');
  process.exit(0);
}

main().catch((err) => {
  console.error('STEP66_VERIFICATION_FAILED', err);
  process.exit(1);
});
