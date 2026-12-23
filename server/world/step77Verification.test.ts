/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import WebSocket from 'ws';
import { createServer } from '../../server';
import {
  BUILDABLE_ZONE_BOUNDS,
  FARM_PLOTS,
  ITEMS,
  MAP_CONFIG,
  MERCHANT_LOCATION,
  TOWN_PROTECTED_BOUNDS,
  WEST_LAGOON_CONFIG,
  SW_GLADE_POND_CONFIG,
  SOUTH_MEADOW_POND_CONFIG,
  ZONE_SIGNPOSTS,
  ZONES,
} from '../../src/game/constants';
import {
  HOMESTEAD_PARCELS,
  LEGACY_PROTECTED_OWNER_ID,
  getLandParcelAtTile,
  getLandParcelById,
  getLandParcelsInFootprint,
  isLegacyProtectedRecord,
  reconcileLegacyLandParcels,
} from '../../src/game/data/HomesteadParcels';
import { ALL_FIXED_BENCHES, ALL_PARK_BENCHES_AND_RIDES, resolveBenchDef } from '../../src/game/data/LakesideBenches';
import {
  NATURE_PARK_BENCHES,
  NATURE_PARK_BOUNDS,
  NATURE_PARK_PLAYGROUND,
  NATURE_PARK_PROPS,
  NATURE_PARK_REST_PLATFORMS,
  isTileInNaturePark,
} from '../../src/game/data/NatureParkConfig';
import { computeNonBlockingBuildHudLayout } from '../../src/game/farming/waterPromptPosition';
import { BuildingSystem } from '../../src/game/systems/BuildingSystem';
import { InventorySystem } from '../../src/game/systems/InventorySystem';
import {
  canOwnerModifyBuilding,
  createAuthoritativeServerMap,
  validateServerOrClientBuild,
} from '../../src/game/systems/LandOwnershipSystem';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { CURRENT_SAVE_VERSION, SaveSystem } from '../../src/game/systems/SaveSystem';
import { PlacedBuilding } from '../../src/game/types';
import { GameRoomDO } from '../cloudflare/GameRoomDO';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import { LandParcelService } from '../land/landParcelService';
import { DOStorageAdapter } from '../save/playerSaveFoundation';

class MemoryDOStorage implements DOStorageAdapter {
  public store = new Map<string, any>();
  public putCount = 0;
  public failKeyPutOnce: string | null = null;

  public async get<T = any>(key: string): Promise<T | undefined> {
    const val = this.store.get(key);
    return val === undefined ? undefined : (JSON.parse(JSON.stringify(val)) as T);
  }

  public async put<T = any>(key: string, value: T): Promise<void> {
    if (this.failKeyPutOnce && key === this.failKeyPutOnce) {
      this.failKeyPutOnce = null;
      throw new Error(`Simulated storage write error for ${key}`);
    }
    this.putCount += 1;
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
  public readyState = 1;
  public close(): void {}
  public send(raw: string): void {
    try {
      this.sent.push(JSON.parse(raw));
    } catch {
      // ignore
    }
  }
}

function rectsOverlap(
  a: { left: number; top: number; width: number; height: number },
  b: { left: number; top: number; width: number; height: number }
): boolean {
  return !(
    a.left + a.width <= b.left ||
    b.left + b.width <= a.left ||
    a.top + a.height <= b.top ||
    b.top + b.height <= a.top
  );
}

function testBuildHudSafeAreaAndClamping(): void {
  const viewports = [
    // Desktop
    { vw: 1280, vh: 720, isMobile: false, safeArea: { top: 0, right: 0, bottom: 0, left: 0 } },
    // Mobile Portrait (standard + iPhone notch)
    { vw: 390, vh: 844, isMobile: true, safeArea: { top: 47, right: 0, bottom: 34, left: 0 } },
    { vw: 360, vh: 800, isMobile: true, safeArea: { top: 0, right: 0, bottom: 0, left: 0 } },
    // Mobile Landscape (notched Android/iPhone)
    { vw: 844, vh: 390, isMobile: true, safeArea: { top: 0, right: 44, bottom: 21, left: 44 } },
    { vw: 667, vh: 375, isMobile: true, safeArea: { top: 0, right: 0, bottom: 0, left: 0 } },
  ];

  const footprints = [
    { width: 1, height: 1 },
    { width: 3, height: 3 },
  ];

  for (const vp of viewports) {
    for (const fp of footprints) {
      const anchors = [
        { px: vp.vw * 0.5, py: vp.vh * 0.5, tx: vp.vw * 0.54, ty: vp.vh * 0.54 },
        { px: vp.vw * 0.85, py: vp.vh * 0.85, tx: vp.vw * 0.82, ty: vp.vh * 0.8 },
        { px: 80, py: vp.vh - 90, tx: 110, ty: vp.vh - 110 },
      ];
      for (const a of anchors) {
        const layout = computeNonBlockingBuildHudLayout(
          { x: a.px, y: a.py, viewportWidth: vp.vw, viewportHeight: vp.vh },
          { x: a.tx, y: a.ty, viewportWidth: vp.vw, viewportHeight: vp.vh },
          {
            isMobile: vp.isMobile,
            safeArea: vp.safeArea,
            targetFootprint: fp,
          }
        );

        const isCompactLandscape = vp.isMobile && vp.vw > vp.vh && vp.vh <= 500;
        const marginLeft = (vp.isMobile ? 10 : 16) + vp.safeArea.left;
        const marginRight = (vp.isMobile ? 10 : 16) + vp.safeArea.right;
        const marginBottom = (vp.isMobile ? 12 : 18) + vp.safeArea.bottom;
        const minTop = (isCompactLandscape ? 62 : vp.isMobile ? 106 : 78) + vp.safeArea.top;

        assert.ok(layout.left >= marginLeft, `Build HUD left >= safe margin (${vp.vw}x${vp.vh})`);
        assert.ok(
          layout.left + layout.width <= vp.vw - marginRight,
          `Build HUD right <= safe margin (${vp.vw}x${vp.vh})`
        );
        assert.ok(layout.top >= minTop, `Build HUD top >= safe top (${vp.vw}x${vp.vh})`);
        assert.ok(
          layout.top + 88 <= vp.vh - marginBottom,
          `Build HUD fits above bottom safe inset (${vp.vw}x${vp.vh})`
        );
        assert.ok(layout.width >= 180 && layout.width <= layout.maxWidth);

        if (vp.isMobile) {
          const joystickBox = isCompactLandscape
            ? {
                left: 0,
                top: vp.vh - 140 - vp.safeArea.bottom,
                width: 132 + vp.safeArea.left,
                height: 140 + vp.safeArea.bottom,
              }
            : {
                left: 0,
                top: vp.vh - 178 - vp.safeArea.bottom,
                width: 158 + vp.safeArea.left,
                height: 178 + vp.safeArea.bottom,
              };
          const hudBox = { left: layout.left, top: layout.top, width: layout.width, height: 116 };
          assert.equal(
            rectsOverlap(hudBox, joystickBox),
            false,
            `Build HUD avoids mobile joystick (${vp.vw}x${vp.vh})`
          );
        }
      }
    }
  }

  // Ensure BuildingPlacementHUD uses safe-area insets, ResizeObserver, line-clamp-2 & wrapped buttons
  const hudSrc = fs.readFileSync(path.resolve('src/components/BuildingPlacementHUD.tsx'), 'utf8');
  assert.match(hudSrc, /safe-area-inset-top/);
  assert.match(hudSrc, /ResizeObserver/);
  assert.match(hudSrc, /BuildingSystem\.getFootprint/);
  assert.match(hudSrc, /line-clamp-2/);
  assert.match(hudSrc, /min-h-\[36px\]/);

  console.log('✓ Test 1: Build HUD safe-area, portrait/landscape, 3x3 footprint & joystick avoidance verified');
}

function testWorldExpansionAndZeroDataLoss(): void {
  // 1. Expanded world dimensions (-64..119 x -68..184 => 184x253, Step 85 northward expansion)
  assert.equal(MAP_CONFIG.MIN_X, -64);
  assert.equal(MAP_CONFIG.MAX_X, 119);
  assert.equal(MAP_CONFIG.MIN_Y, -68);
  assert.equal(MAP_CONFIG.MAX_Y, 184);
  assert.equal(MAP_CONFIG.WIDTH, 184);
  assert.equal(MAP_CONFIG.HEIGHT, 253);
  assert.equal(MAP_CONFIG.ORIGIN_X, 256 * 32);

  // 2. Existing coordinates remain strictly unshifted
  assert.equal(MERCHANT_LOCATION.tileX, 24);
  assert.equal(MERCHANT_LOCATION.tileY, 28);
  assert.equal(BUILDABLE_ZONE_BOUNDS.minX, 40);
  assert.equal(BUILDABLE_ZONE_BOUNDS.maxX, 114);
  assert.equal(BUILDABLE_ZONE_BOUNDS.minY, 40);
  assert.equal(BUILDABLE_ZONE_BOUNDS.maxY, 114);
  assert.equal(TOWN_PROTECTED_BOUNDS.minX, 10);
  assert.equal(TOWN_PROTECTED_BOUNDS.maxX, 39);
  assert.equal(TOWN_PROTECTED_BOUNDS.minY, 20);
  assert.equal(TOWN_PROTECTED_BOUNDS.maxY, 40);
  assert.equal(FARM_PLOTS[0].bounds.minX, 45);
  assert.equal(FARM_PLOTS[0].bounds.minY, 76);

  const map = createAuthoritativeServerMap();

  // Mirror Lake & Silverbrook Creek water preserved
  assert.equal(map.getTile(18, 60), 'water');
  // Town Hall / Spawn cobble preserved
  assert.equal(map.isWalkable(30, 30), true);
  // Expanded West Lagoon, SW Glade Pond, South Meadow Pond have real water tiles
  assert.equal(map.getTile(WEST_LAGOON_CONFIG.centerX, WEST_LAGOON_CONFIG.centerY), 'water');
  assert.equal(map.getTile(SW_GLADE_POND_CONFIG.centerX, SW_GLADE_POND_CONFIG.centerY), 'water');
  assert.equal(map.getTile(SOUTH_MEADOW_POND_CONFIG.centerX, SOUTH_MEADOW_POND_CONFIG.centerY), 'water');
  // Expanded roads West & South are walkable
  assert.equal(map.isWalkable(-42, 30), true);
  assert.equal(map.isWalkable(28, 145), true);

  // New Zones & Signposts registered
  assert.ok(ZONES.some((z) => z.id === 'west_commons'));
  assert.ok(ZONES.some((z) => z.id === 'south_nature_park'));
  assert.ok(ZONES.some((z) => z.id === 'south_frontier'));
  assert.ok(ZONE_SIGNPOSTS.some((s) => s.id === 'sign_west_sunset_shores'));
  assert.ok(ZONE_SIGNPOSTS.some((s) => s.id === 'sign_south_nature_park'));

  // Save V2 compatibility preserved
  assert.equal(CURRENT_SAVE_VERSION, 2);
  const saveV2 = SaveSystem.migrateGameState({
    version: CURRENT_SAVE_VERSION,
    player: {
      name: 'Tester',
      gender: 'male',
      skinTone: '#f5cfa0',
      hairColor: '#3b2f2f',
      clothesColor: '#2563eb',
      coins: 999,
      currentTool: null,
    },
    position: { tileX: -40, tileY: 62, facingDirection: 'left' },
    inventory: {
      coins: 999,
      slots: [{ item: 'axe_basic', quantity: 1 }],
    },
    buildings: [
      {
        id: 'b_keep_1',
        type: 'house_small',
        tileX: 50,
        tileY: 50,
        width: 2,
        height: 2,
        rotation: 0,
        placedBy: 'Tester',
        ownerId: 'uid_tester',
        createdAt: 1000,
      },
    ],
  });
  assert.equal(saveV2.version, 2);
  assert.equal(saveV2.inventory.coins, 999);
  assert.equal(saveV2.buildings.length, 1);
  assert.equal(saveV2.position.tileX, -40);

  console.log('✓ Test 2: Expanded 184x185 map West/South biomes, water bodies & Save V2 preservation verified');
}

function testSouthNatureParkAndPlayground(): void {
  const map = createAuthoritativeServerMap();

  // Park boundaries & unbuildable rules (Step 78 compact bounds: 50..90 x 116..142)
  assert.equal(isTileInNaturePark(70, 130), true);
  assert.equal(isTileInNaturePark(50, 116), true);
  assert.equal(isTileInNaturePark(90, 142), true);
  assert.equal(isTileInNaturePark(70, 114), false);

  assert.equal(map.isTileInBuildableZone(70, 130).allowed, false, 'Park interior is not buildable');
  assert.equal(map.isTileInBuildableZone(60, 128).allowed, false, 'Playground tile is not buildable');

  const parkBuildCheck = validateServerOrClientBuild(
    [],
    { type: 'house_small', tileX: 68, tileY: 126 },
    'uid_tester',
    map,
    { landParcels: {} }
  );
  assert.equal(parkBuildCheck.allowed, false);
  assert.equal(parkBuildCheck.code, 'OUT_OF_ZONE');

  // Playground attractions, park benches & multi-seat resting platforms registry
  assert.equal(ALL_FIXED_BENCHES.length, 19, 'Original Step 74 bench registry count preserved');
  assert.equal(NATURE_PARK_BENCHES.length, 4);
  assert.equal(NATURE_PARK_PLAYGROUND.length, 4);
  assert.equal(NATURE_PARK_REST_PLATFORMS.length, 2);
  assert.equal(ALL_PARK_BENCHES_AND_RIDES.length, 10);
  assert.ok(NATURE_PARK_PROPS.length >= 20);

  const swingWest = resolveBenchDef('park_swing_west', []);
  const seesawMain = resolveBenchDef('park_seesaw_main', []);
  const slideMain = resolveBenchDef('park_slide_main', []);
  assert.equal(swingWest?.maxOccupants, 1);
  assert.equal(swingWest?.playgroundKind, 'swing');
  assert.equal(seesawMain?.maxOccupants, 2);
  assert.equal(seesawMain?.playgroundKind, 'seesaw');
  assert.equal(slideMain?.maxOccupants, 1);
  assert.equal(slideMain?.playgroundKind, 'slide');

  // Verify WorldScene computes animated rider offsets for swing/seesaw/slide
  const worldSceneSrc = fs.readFileSync(path.resolve('src/game/scenes/WorldScene.ts'), 'utf8');
  assert.match(worldSceneSrc, /computePlaygroundRiderTransform/);
  assert.match(worldSceneSrc, /kind === 'swing'/);
  assert.match(worldSceneSrc, /kind === 'seesaw'/);
  assert.match(worldSceneSrc, /slideFinished/);

  console.log('✓ Test 3: South Nature Park unbuildability, 4 playground rides & 4 benches verified');
}

async function testLandParcelsLegacyProtectionAndUidSecurity(): Promise<void> {
  const map = createAuthoritativeServerMap();

  // 1. All 27 parcels lie cleanly inside Homestead District without overlapping Farm Plots or Park
  assert.equal(HOMESTEAD_PARCELS.length, 27);
  for (const p of HOMESTEAD_PARCELS) {
    assert.ok(p.bounds.minX >= 40 && p.bounds.maxX <= 114);
    assert.ok(p.bounds.minY >= 40 && p.bounds.maxY <= 114);
    assert.ok(p.purchasePrice >= 400);
    for (let ty = p.bounds.minY; ty <= p.bounds.maxY; ty++) {
      for (let tx = p.bounds.minX; tx <= p.bounds.maxX; tx++) {
        assert.equal(isTileInNaturePark(tx, ty), false);
        assert.equal(
          FARM_PLOTS.some(
            (f) => tx >= f.bounds.minX && tx <= f.bounds.maxX && ty >= f.bounds.minY && ty <= f.bounds.maxY
          ),
          false,
          `Parcel ${p.id} tile (${tx},${ty}) must not overlap Farm Plots`
        );
      }
    }
  }

  // 2. Footprint spanning across border/road rejected
  const crossBorderCheck = getLandParcelsInFootprint(55, 50, 2, 2); // crosses avenue at x=56
  assert.equal(crossBorderCheck.hasUncoveredTile, true);

  // 3. UID-only authorization: identical placedBy display name CANNOT spoof ownership!
  const victimBuilding: PlacedBuilding = {
    id: 'b_victim_house',
    type: 'house_small',
    tileX: 44,
    tileY: 44,
    width: 2,
    height: 2,
    rotation: 0,
    placedBy: 'TwinName',
    ownerId: 'uid_real_victim',
    createdAt: 1000,
  };
  assert.equal(canOwnerModifyBuilding(victimBuilding, 'uid_real_victim'), true);
  assert.equal(
    canOwnerModifyBuilding(victimBuilding, 'uid_imposter'),
    false,
    'Spoofing placedBy display name must NEVER authorize modify/dismantle'
  );
  assert.equal(
    new BuildingSystem().isPersonalBuilding(victimBuilding, 'uid_imposter', 'TwinName'),
    false,
    'BuildingSystem.isPersonalBuilding must strictly check UID when UID is present'
  );

  // 4. Legacy protection: unverified (!ownerId) building protects parcel & NEVER assigns ownership to placedBy
  const unverifiedLegacyBuilding: PlacedBuilding = {
    id: 'b_legacy_no_uid',
    type: 'house_small',
    tileX: 44,
    tileY: 45,
    width: 2,
    height: 2,
    rotation: 0,
    placedBy: 'AttackerDisplayName',
    createdAt: 900,
  };
  const verifiedLegacyBuilding: PlacedBuilding = {
    id: 'b_legacy_verified',
    type: 'fence_wood',
    tileX: 50,
    tileY: 50,
    width: 1,
    height: 1,
    rotation: 0,
    ownerId: 'uid_veteran',
    placedBy: 'VeteranPlayer',
    createdAt: 950,
  };

  const { nextParcels, changed } = reconcileLegacyLandParcels({}, [
    unverifiedLegacyBuilding,
    verifiedLegacyBuilding,
  ]);
  assert.equal(changed, true);
  assert.equal(nextParcels['lot_a1_w']?.ownerId, LEGACY_PROTECTED_OWNER_ID);
  assert.equal(isLegacyProtectedRecord(nextParcels['lot_a1_w']), true);
  assert.equal(nextParcels['lot_a1_e']?.ownerId, 'uid_veteran');
  assert.equal(nextParcels['lot_a1_e']?.grantedReason, 'legacy_uid');
  assert.equal(nextParcels['lot_a1_e']?.pricePaid, 0);

  // Legacy-protected parcel rejects new placement by anyone (even if display name matches placedBy)
  const legacyBuildAttempt = validateServerOrClientBuild(
    [unverifiedLegacyBuilding],
    { type: 'fence_wood', tileX: 46, tileY: 48 },
    'uid_attacker',
    map,
    { landParcels: nextParcels }
  );
  assert.equal(legacyBuildAttempt.allowed, false);
  assert.equal(legacyBuildAttempt.code, 'LAND_PARCEL_LEGACY_PROTECTED');

  // Verified legacy parcel permits UID owner and blocks stranger
  const veteranBuildOk = validateServerOrClientBuild(
    [verifiedLegacyBuilding],
    { type: 'fence_wood', tileX: 51, tileY: 50 },
    'uid_veteran',
    map,
    { landParcels: nextParcels }
  );
  assert.equal(veteranBuildOk.allowed, true);

  const strangerBuildReject = validateServerOrClientBuild(
    [verifiedLegacyBuilding],
    { type: 'fence_wood', tileX: 51, tileY: 50 },
    'uid_stranger',
    map,
    { landParcels: nextParcels }
  );
  assert.equal(strangerBuildReject.allowed, false);
  assert.equal(strangerBuildReject.code, 'LAND_PARCEL_NOT_OWNER');

  // Unowned parcel rejects build
  const unownedReject = validateServerOrClientBuild(
    [],
    { type: 'fence_wood', tileX: 58, tileY: 45 },
    'uid_veteran',
    map,
    { landParcels: nextParcels }
  );
  assert.equal(unownedReject.allowed, false);
  assert.equal(unownedReject.code, 'LAND_PARCEL_UNOWNED');

  // Full-footprint border overhang rejected on owned parcel (2x2 house at right edge maxX=55 -> x=55,56)
  const overhangReject = validateServerOrClientBuild(
    [],
    { type: 'house_small', tileX: 55, tileY: 50 },
    'uid_veteran',
    map,
    { landParcels: nextParcels }
  );
  assert.equal(overhangReject.allowed, false);
  assert.equal(overhangReject.code, 'OUT_OF_ZONE');

  // 5. LandParcelService atomic purchase, rollback, concurrency lock, idempotency & multi-parcel ownership
  const storage = new MemoryDOStorage();
  const ledger = new FarmPlotServerLedger();
  ledger.hydrateFromStorage(
    {},
    { uid_buyer: 1000, uid_poor: 50 },
    { uid_buyer: [], uid_poor: [] },
    { uid_buyer: [], uid_poor: [] }
  );
  const service = new LandParcelService();
  service.hydrateFromStorage(nextParcels);

  // Buying legacy-protected parcel fails & leaves Gold untouched
  const legacyBuy = await service.purchaseParcelAtomic({
    buyerUid: 'uid_buyer',
    buyerName: 'Buyer',
    parcelId: 'lot_a1_w',
    txId: 'tx_legacy_fail',
    farmLedger: ledger,
    persist: async (p) => storage.put('landParcelOwners', p),
  });
  assert.equal(legacyBuy.ok, false);
  assert.equal(legacyBuy.code, 'PARCEL_LEGACY_PROTECTED');
  assert.equal(ledger.getPlayerGold('uid_buyer'), 1000);

  // Buying with insufficient gold fails
  const poorBuy = await service.purchaseParcelAtomic({
    buyerUid: 'uid_poor',
    buyerName: 'Poor',
    parcelId: 'lot_a2_w',
    txId: 'tx_poor_fail',
    farmLedger: ledger,
    persist: async (p) => storage.put('landParcelOwners', p),
  });
  assert.equal(poorBuy.ok, false);
  assert.equal(poorBuy.code, 'INSUFFICIENT_GOLD');
  assert.equal(ledger.getPlayerGold('uid_poor'), 50);

  // Persist failure rolls back Gold and parcel map atomically
  storage.failKeyPutOnce = 'landParcelOwners';
  const failPersistBuy = await service.purchaseParcelAtomic({
    buyerUid: 'uid_buyer',
    buyerName: 'Buyer',
    parcelId: 'lot_a2_w',
    txId: 'tx_rollback',
    farmLedger: ledger,
    persist: async (p) => storage.put('landParcelOwners', p),
  });
  assert.equal(failPersistBuy.ok, false);
  assert.equal(failPersistBuy.code, 'PERSIST_FAILED');
  assert.equal(ledger.getPlayerGold('uid_buyer'), 1000, 'Gold rolled back cleanly on persist failure');
  assert.equal(service.serializeParcels()['lot_a2_w'], undefined);

  // Concurrency race: 2 concurrent attempts on same parcel -> 1 succeeds, 1 rejected without double charge
  const lotA2w = getLandParcelById('lot_a2_w')!;
  const [c1, c2] = await Promise.all([
    service.purchaseParcelAtomic({
      buyerUid: 'uid_buyer',
      buyerName: 'Buyer',
      parcelId: 'lot_a2_w',
      txId: 'tx_race_1',
      farmLedger: ledger,
      persist: async (p) => {
        await new Promise((r) => setTimeout(r, 15));
        await storage.put('landParcelOwners', p);
      },
    }),
    service.purchaseParcelAtomic({
      buyerUid: 'uid_buyer',
      buyerName: 'Buyer',
      parcelId: 'lot_a2_w',
      txId: 'tx_race_2',
      farmLedger: ledger,
      persist: async (p) => storage.put('landParcelOwners', p),
    }),
  ]);
  assert.equal([c1.ok, c2.ok].filter(Boolean).length, 1);
  assert.equal(ledger.getPlayerGold('uid_buyer'), 1000 - lotA2w.purchasePrice);

  // Idempotent duplicate txId returns success without double-charging
  const dupBuy = await service.purchaseParcelAtomic({
    buyerUid: 'uid_buyer',
    buyerName: 'Buyer',
    parcelId: 'lot_a2_w',
    txId: 'tx_race_1',
    farmLedger: ledger,
    persist: async (p) => storage.put('landParcelOwners', p),
  });
  assert.equal(dupBuy.ok, true);
  assert.equal(dupBuy.deduplicated, true);
  assert.equal(ledger.getPlayerGold('uid_buyer'), 1000 - lotA2w.purchasePrice);

  // Multi-parcel ownership: same buyer purchases 2nd parcel lot_b1_w
  const lotB1w = getLandParcelById('lot_b1_w')!;
  const secondParcelBuy = await service.purchaseParcelAtomic({
    buyerUid: 'uid_buyer',
    buyerName: 'Buyer',
    parcelId: 'lot_b1_w',
    txId: 'tx_multi_2',
    farmLedger: ledger,
    persist: async (p) => storage.put('landParcelOwners', p),
  });
  assert.equal(secondParcelBuy.ok, true);
  assert.equal(
    ledger.getPlayerGold('uid_buyer'),
    1000 - lotA2w.purchasePrice - lotB1w.purchasePrice
  );

  // 6. Client BuildingSystem enforces landParcels when set
  const clientSys = new BuildingSystem();
  clientSys.setLandParcels(service.serializeParcels());
  const clientInv = new InventorySystem();
  clientInv.addItem('fence_wood', 3);
  const ownedTile = { x: lotA2w.bounds.minX + 1, y: lotA2w.bounds.minY + 1 };
  const unownedTile = { x: 72, y: 45 }; // inside lot_a3_w (unowned)
  assert.equal(
    clientSys.canPlaceBuilding(
      'fence_wood',
      unownedTile.x,
      unownedTile.y,
      map,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      { ownerId: 'uid_buyer', checkLandOwnership: true }
    ).valid,
    false
  );
  assert.equal(
    clientSys.canPlaceBuilding(
      'fence_wood',
      ownedTile.x,
      ownedTile.y,
      map,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      { ownerId: 'uid_buyer', checkLandOwnership: true }
    ).valid,
    true
  );

  console.log('✓ Test 4: Land parcels, legacy protection, UID-only auth, rollback & multi-parcel ownership verified');
}

async function testGameRoomDoAndExpressParity(): Promise<void> {
  // Part A: Cloudflare GameRoomDO E2E (legacy preservation + parcel purchase + build auth + playground seating + reboot persistence)
  const storage = new MemoryDOStorage();
  const legacyNoUid: PlacedBuilding = {
    id: 'do_legacy_house',
    type: 'house_small',
    tileX: 44,
    tileY: 45,
    width: 2,
    height: 2,
    rotation: 0,
    placedBy: 'BobSpoofTarget',
    createdAt: 500,
  };
  await storage.put('placedBuildings', [legacyNoUid]);
  await storage.put('playerGoldBalances', { uid_alice: 1000, uid_bob: 1000 });
  await storage.put('playerInventories', {
    uid_alice: [
      { item: 'axe_basic', quantity: 1 },
      { item: 'fence_wood', quantity: 2 },
    ],
    uid_bob: [
      { item: 'axe_basic', quantity: 1 },
      { item: 'fence_wood', quantity: 2 },
    ],
  });
  await storage.put('playerOwnedClothing', { uid_alice: [], uid_bob: [] });

  const env: any = {
    FIREBASE_PROJECT_ID: 'intrepid-cyclist-mbvhw',
    FIREBASE_DATABASE_ID: 'ai-studio-randomcity-5937d77e-b2d8-41e1-a0e0-e3c9da9af426',
  };

  const tokenVerifier = async (token: string) => ({
    valid: true,
    claims: {
      uid: token,
      email: `${token}@example.com`,
      email_verified: true,
      name: token === 'uid_alice' ? 'Alice' : 'BobSpoofTarget',
    },
  });

  const makeRoom = () => {
    const state = createMockDOState(storage);
    const room = new GameRoomDO(state as any, env, {
      fetchImpl: async () => new Response('', { status: 404 }),
      tokenVerifier: tokenVerifier as any,
    });
    return { state, room };
  };

  const r1 = makeRoom();
  await r1.state.waitForReady();

  const wsAlice = new MockSocket();
  const wsBob = new MockSocket();

  await (r1.room as any).handleClientMessage(wsAlice, {
    type: 'c:auth_join',
    payload: { idToken: 'uid_alice', profile: { name: 'Alice', gender: 'female', positionX: 30, positionY: 30 } },
  });
  await (r1.room as any).handleClientMessage(wsBob, {
    type: 'c:auth_join',
    payload: { idToken: 'uid_bob', profile: { name: 'BobSpoofTarget', gender: 'male', positionX: 57, positionY: 129 } },
  });

  const aliceRoomState = wsAlice.sent.find((m) => m.type === 's:room_state')?.payload;
  assert.ok(aliceRoomState?.landParcels, 's:room_state must include landParcels');
  assert.equal(
    aliceRoomState.landParcels['lot_a1_w']?.legacyProtected,
    true,
    'Unverified legacy building protects lot_a1_w on DO boot'
  );
  assert.equal(aliceRoomState.placedBuildings.length, 1, 'Legacy building preserved untouched');

  // Bob with matching placedBy display name CANNOT buy legacy lot_a1_w
  await (r1.room as any).handleClientMessage(wsBob, {
    type: 'c:buy_land_parcel',
    payload: { parcelId: 'lot_a1_w', txId: 'do_bob_legacy_try' },
  });
  const bobLegacyBuy = [...wsBob.sent].reverse().find((m) => m.type === 's:land_parcel_purchase_result');
  assert.equal(bobLegacyBuy?.payload.ok, false);
  assert.equal(bobLegacyBuy?.payload.code, 'PARCEL_LEGACY_PROTECTED');

  // Alice buys lot_a2_w cleanly on DO -> Bob receives s:land_parcels_updated
  const lotA2w = getLandParcelById('lot_a2_w')!;
  await (r1.room as any).handleClientMessage(wsAlice, {
    type: 'c:buy_land_parcel',
    payload: { parcelId: 'lot_a2_w', txId: 'do_alice_buy_1' },
  });
  const aliceBuyRes = [...wsAlice.sent].reverse().find((m) => m.type === 's:land_parcel_purchase_result');
  assert.equal(aliceBuyRes?.payload.ok, true);
  assert.equal(aliceBuyRes?.payload.remainingGold, 1000 - lotA2w.purchasePrice);
  assert.ok(wsBob.sent.some((m) => m.type === 's:land_parcels_updated'));

  // Alice builds inside her parcel -> succeeds; Bob builds inside Alice's parcel -> rejected
  await (r1.room as any).handleClientMessage(wsAlice, {
    type: 'c:build_request',
    payload: {
      building: { id: 'do_alice_fence', type: 'fence_wood', tileX: 58, tileY: 45, width: 1, height: 1, rotation: 0 },
    },
  });
  assert.ok(wsBob.sent.some((m) => m.type === 's:building_placed' && m.payload.building.id === 'do_alice_fence'));

  await (r1.room as any).handleClientMessage(wsBob, {
    type: 'c:build_request',
    payload: {
      building: { id: 'do_bob_intrude', type: 'fence_wood', tileX: 59, tileY: 45, width: 1, height: 1, rotation: 0 },
    },
  });
  const bobRej = [...wsBob.sent].reverse().find((m) => m.type === 's:build_rejected');
  assert.equal(bobRej?.payload.code, 'LAND_PARCEL_NOT_OWNER');

  // Playground 1-rider Swing & 2-seater Seesaw enforcement on DO
  await (r1.room as any).handleClientMessage(wsBob, {
    type: 'c:bench_sit',
    payload: { benchId: 'park_swing_west' },
  });
  const bobSwingState = [...wsBob.sent].reverse().find((m) => m.type === 's:bench_state');
  assert.deepEqual(bobSwingState?.payload.benchSeats?.['park_swing_west'], ['uid_bob', null]);

  // Move Alice near park_swing_west and try sitting -> rejected with BENCH_FULL (1-rider cap)
  const alicePresence = (r1.room as any).players.get('uid_alice');
  alicePresence.positionX = 57;
  alicePresence.positionY = 129;
  await (r1.room as any).handleClientMessage(wsAlice, {
    type: 'c:bench_sit',
    payload: { benchId: 'park_swing_west' },
  });
  const swingFull = [...wsAlice.sent].reverse().find((m) => m.type === 's:error');
  assert.equal(swingFull?.payload.code, 'BENCH_FULL');

  // Move both near 2-seater park_seesaw_main -> both sit cleanly on slots 0 & 1!
  alicePresence.positionX = 58;
  alicePresence.positionY = 135;
  const bobPresence = (r1.room as any).players.get('uid_bob');
  bobPresence.positionX = 58;
  bobPresence.positionY = 135;
  await (r1.room as any).handleClientMessage(wsBob, {
    type: 'c:bench_sit',
    payload: { benchId: 'park_seesaw_main' },
  });
  await (r1.room as any).handleClientMessage(wsAlice, {
    type: 'c:bench_sit',
    payload: { benchId: 'park_seesaw_main' },
  });
  const aliceSeesawState = [...wsAlice.sent].reverse().find((m) => m.type === 's:bench_state');
  assert.deepEqual(aliceSeesawState?.payload.benchSeats?.['park_seesaw_main'], ['uid_bob', 'uid_alice']);

  // Reboot GameRoomDO from storage -> legacy building, lot_a1_w protection & lot_a2_w ownership survive intact!
  const r2 = makeRoom();
  await r2.state.waitForReady();
  const wsAliceReboot = new MockSocket();
  await (r2.room as any).handleClientMessage(wsAliceReboot, {
    type: 'c:auth_join',
    payload: { idToken: 'uid_alice', profile: { name: 'Alice', gender: 'female', positionX: 30, positionY: 30 } },
  });
  const rebootRoomState = wsAliceReboot.sent.find((m) => m.type === 's:room_state')?.payload;
  assert.equal(rebootRoomState.landParcels['lot_a2_w']?.ownerId, 'uid_alice');
  assert.equal(rebootRoomState.landParcels['lot_a1_w']?.legacyProtected, true);
  assert.ok(rebootRoomState.placedBuildings.some((b: any) => b.id === 'do_legacy_house'));

  // Part B: Express server.ts live WebSocket parity test
  const srv = await createServer({
    port: 0,
    skipVite: true,
    tokenVerifier: tokenVerifier as any,
    economySeedResolver: async ({ uid }) => ({
      ok: true,
      gold: 900,
      inventorySlots: [
        { item: 'axe_basic', quantity: 1 },
        { item: 'fence_wood', quantity: 2 },
      ],
      ownedClothing: [],
      source: 'test' as any,
    }),
  });
  const addr = srv.server.address();
  assert.ok(addr && typeof addr === 'object');
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;

  const connectClient = (uid: string, name: string) =>
    new Promise<{ ws: WebSocket; msgs: any[]; roomState: any }>((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const msgs: any[] = [];
      ws.on('message', (d) => {
        const parsed = JSON.parse(d.toString());
        msgs.push(parsed);
        if (parsed.type === 's:room_state') {
          resolve({ ws, msgs, roomState: parsed.payload });
        }
      });
      ws.on('open', () => {
        ws.send(
          JSON.stringify({
            type: 'c:auth_join',
            payload: { idToken: uid, profile: { name, gender: 'male', positionX: 30, positionY: 30 } },
          })
        );
      });
      ws.on('error', reject);
    });

  const waitForMsg = (msgs: any[], pred: (m: any) => boolean, fromIdx = 0, timeoutMs = 3500) =>
    new Promise<any>((resolve, reject) => {
      const started = Date.now();
      const timer = setInterval(() => {
        const hit = msgs.slice(fromIdx).find(pred);
        if (hit) {
          clearInterval(timer);
          resolve(hit);
        } else if (Date.now() - started > timeoutMs) {
          clearInterval(timer);
          reject(new Error('Timed out waiting for Express WS message'));
        }
      }, 20);
    });

  const cAlice = await connectClient('uid_alice', 'Alice');
  const cBob = await connectClient('uid_bob', 'BobSpoofTarget');
  try {
    const idxBuy = cAlice.msgs.length;
    const idxBobUpd = cBob.msgs.length;
    cAlice.ws.send(
      JSON.stringify({ type: 'c:buy_land_parcel', payload: { parcelId: 'lot_a2_w', txId: 'ws_buy_1' } })
    );
    const buyRes = await waitForMsg(cAlice.msgs, (m) => m.type === 's:land_parcel_purchase_result', idxBuy);
    assert.equal(buyRes.payload.ok, true);
    assert.equal(buyRes.payload.remainingGold, 900 - lotA2w.purchasePrice);
    await waitForMsg(cBob.msgs, (m) => m.type === 's:land_parcels_updated', idxBobUpd);

    const idxBobBuild = cBob.msgs.length;
    cBob.ws.send(
      JSON.stringify({
        type: 'c:build_request',
        payload: { building: { id: 'ws_bob_try', type: 'fence_wood', tileX: 58, tileY: 45, width: 1, height: 1, rotation: 0 } },
      })
    );
    const rej = await waitForMsg(cBob.msgs, (m) => m.type === 's:build_rejected', idxBobBuild);
    assert.equal(rej.payload.code, 'LAND_PARCEL_NOT_OWNER');

    const idxAliceBuild = cAlice.msgs.length;
    cAlice.ws.send(
      JSON.stringify({
        type: 'c:build_request',
        payload: { building: { id: 'ws_alice_ok', type: 'fence_wood', tileX: 58, tileY: 45, width: 1, height: 1, rotation: 0 } },
      })
    );
    const okPlaced = await waitForMsg(cAlice.msgs, (m) => m.type === 's:building_placed', idxAliceBuild);
    assert.equal(okPlaced.payload.building.id, 'ws_alice_ok');
  } finally {
    cAlice.ws.close();
    cBob.ws.close();
    await new Promise<void>((resolve) => srv.server.close(() => resolve()));
  }

  console.log('✓ Test 5: Live Express WS + Cloudflare GameRoomDO E2E parity & reboot persistence verified');
}

async function main(): Promise<void> {
  testBuildHudSafeAreaAndClamping();
  testWorldExpansionAndZeroDataLoss();
  testSouthNatureParkAndPlayground();
  await testLandParcelsLegacyProtectionAndUidSecurity();
  await testGameRoomDoAndExpressParity();
  console.log('\nALL STEP 77 VERIFICATION CHECKS PASSED!');
  process.exit(0);
}

main().catch((err) => {
  console.error('STEP 77 VERIFICATION FAILED:', err);
  process.exit(1);
});
