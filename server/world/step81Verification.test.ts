/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CRAFTING_RECIPES,
  ITEMS,
  MERCHANT_CATALOG,
} from '../../src/game/constants';
import { HOMESTEAD_PARCELS } from '../../src/game/data/HomesteadParcels';
import {
  HOUSE_INTERIOR_TEMPLATES,
  INTERIOR_FURNITURE_CATALOG,
  INTERIOR_FURNITURE_TYPES,
  createDefaultHouseInterior,
  getHouseDoorFrontAnchor,
  hasNonStarterFurniture,
  isInteriorTileWalkable,
  isPlayerNearHouseDoor,
  normalizeFurnitureRotation,
  resolveHouseOutdoorExitTile,
  validateInteriorFurniturePlacement,
} from '../../src/game/data/HouseInteriorCatalog';
import { BuildingSystem } from '../../src/game/systems/BuildingSystem';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import { getBuildingLightAnchors } from '../../src/game/systems/WorldAtmosphereSystem';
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
  public lastOfType(type: string) {
    for (let i = this.sent.length - 1; i >= 0; i--) {
      if (this.sent[i].type === type) return this.sent[i];
    }
    return undefined;
  }
}

function countInventoryItem(slots: Array<{ item: string; quantity: number }>, itemId: string): number {
  let total = 0;
  for (const s of slots) {
    if (s.item === itemId) total += s.quantity;
  }
  return total;
}

function testNaturalHouseExteriorAlignmentAndCatalog(): void {
  assert.equal(CURRENT_SAVE_VERSION, 2, 'Save Version 2 must remain unchanged');

  // Verify footprints remain backward-compatible with placed player houses
  assert.deepEqual(BuildingSystem.getFootprint('house_small'), { width: 2, height: 2 });
  assert.deepEqual(BuildingSystem.getFootprint('house_medium'), { width: 3, height: 2 });
  assert.deepEqual(BuildingSystem.getFootprint('house_large'), { width: 3, height: 3 });

  // Verify WorldAtmosphereSystem light anchors exist for all 3 houses
  for (const h of ['house_small', 'house_medium', 'house_large'] as const) {
    const anchors = getBuildingLightAnchors(h);
    assert.ok(anchors.windows.length >= 2, `Expected window/lantern anchors for ${h}`);
  }

  // Verify PixelArtGenerator preserves exact sprite keys & baseCenterY alignment (158 / 186 / 208)
  const pixelArtPath = path.join(process.cwd(), 'src/game/textures/PixelArtGenerator.ts');
  const pixelArtSrc = fs.readFileSync(pixelArtPath, 'utf8');
  assert.ok(pixelArtSrc.includes("textures.addCanvas('bld_house_small'"));
  assert.ok(pixelArtSrc.includes("textures.addCanvas('obj_house_small'"));
  assert.ok(pixelArtSrc.includes("textures.addCanvas('bld_house_medium'"));
  assert.ok(pixelArtSrc.includes("textures.addCanvas('obj_house_medium'"));
  assert.ok(pixelArtSrc.includes("textures.addCanvas('bld_house_large'"));
  assert.ok(pixelArtSrc.includes("textures.addCanvas('obj_house_large'"));
  assert.ok(pixelArtSrc.includes('baseCenterY: 158'), 'house_small baseCenterY must stay 158');
  assert.ok(pixelArtSrc.includes('baseCenterY: 186'), 'house_medium baseCenterY must stay 186');
  assert.ok(pixelArtSrc.includes('baseCenterY: 208'), 'house_large baseCenterY must stay 208');

  // Verify all 10 interior furniture items are registered in ITEMS, MERCHANT_CATALOG, and CRAFTING_RECIPES
  assert.equal(INTERIOR_FURNITURE_TYPES.length, 10);
  for (const furnType of INTERIOR_FURNITURE_TYPES) {
    assert.ok(ITEMS[furnType], `ITEMS missing ${furnType}`);
    assert.ok(
      MERCHANT_CATALOG.some((entry) => entry.id === furnType),
      `MERCHANT_CATALOG missing ${furnType}`
    );
    assert.ok(
      CRAFTING_RECIPES.some((recipe) => recipe.resultItem === furnType),
      `CRAFTING_RECIPES missing craft recipe for ${furnType}`
    );
    assert.ok(
      pixelArtSrc.includes(`drawOriented('${furnType}'`) || pixelArtSrc.includes(furnType),
      `PixelArtGenerator missing texture for ${furnType}`
    );
  }

  // Verify all 3 templates & walkability rules
  assert.equal(HOUSE_INTERIOR_TEMPLATES.house_small.width, 7);
  assert.equal(HOUSE_INTERIOR_TEMPLATES.house_small.height, 7);
  assert.equal(HOUSE_INTERIOR_TEMPLATES.house_medium.width, 9);
  assert.equal(HOUSE_INTERIOR_TEMPLATES.house_medium.height, 8);
  assert.equal(HOUSE_INTERIOR_TEMPLATES.house_large.width, 11);
  assert.equal(HOUSE_INTERIOR_TEMPLATES.house_large.height, 10);

  // Medium house partition wall (5,0) blocked, archway (5,2) walkable
  const mdDefault = createDefaultHouseInterior({
    id: 'house_test_md',
    type: 'house_medium',
    ownerId: 'u1',
    placedBy: 'Tester',
  });
  assert.equal(isInteriorTileWalkable('house_medium', mdDefault.furniture, 5, 0), false);
  assert.equal(isInteriorTileWalkable('house_medium', mdDefault.furniture, 5, 2), true);
  // Rug tile without solid item on top is walkable (large house living rug at 3,4)
  const lgDefault = createDefaultHouseInterior({
    id: 'house_test_lg',
    type: 'house_large',
    ownerId: 'u1',
    placedBy: 'Tester',
  });
  assert.equal(isInteriorTileWalkable('house_large', lgDefault.furniture, 3, 4), true);

  // Door/spawn/archway clearance cannot be blocked by solid furniture
  const blockDoor = validateInteriorFurniturePlacement({
    houseType: 'house_medium',
    existingFurniture: mdDefault.furniture,
    candidate: {
      id: 'cand_door',
      type: 'furn_chair_wood',
      tileX: HOUSE_INTERIOR_TEMPLATES.house_medium.doorTile.tx,
      tileY: HOUSE_INTERIOR_TEMPLATES.house_medium.doorTile.ty,
      rotation: 0,
    },
  });
  assert.equal(blockDoor.allowed, false);
  assert.equal(blockDoor.code, 'DOOR_BLOCKED');

  const blockArch = validateInteriorFurniturePlacement({
    houseType: 'house_medium',
    existingFurniture: mdDefault.furniture,
    candidate: {
      id: 'cand_arch',
      type: 'furn_chair_wood',
      tileX: 5,
      tileY: 2,
      rotation: 0,
    },
  });
  assert.equal(blockArch.allowed, false);
  assert.equal(blockArch.code, 'DOOR_BLOCKED');

  // Non-solid rug can share a tile with a chair, and solid chair can sit on an existing rug
  const rugFirst = validateInteriorFurniturePlacement({
    houseType: 'house_large',
    existingFurniture: lgDefault.furniture,
    candidate: {
      id: 'cand_chair_on_rug',
      type: 'furn_chair_wood',
      tileX: 3,
      tileY: 4,
      rotation: 1,
    },
  });
  assert.equal(rugFirst.allowed, true);

  // Rotation normalization
  assert.equal(normalizeFurnitureRotation(4), 0);
  assert.equal(normalizeFurnitureRotation(-1), 3);

  // Door anchor proximity & safe outdoor exit resolution
  const map = new MapSystem();
  const sampleBuilding = {
    type: 'house_medium' as const,
    tileX: 58,
    tileY: 60,
    width: 3,
    height: 2,
  };
  const anchor = getHouseDoorFrontAnchor(sampleBuilding);
  const nearCheck = isPlayerNearHouseDoor(sampleBuilding, anchor.preferredExitTileX, anchor.preferredExitTileY);
  assert.equal(nearCheck.near, true);
  const farCheck = isPlayerNearHouseDoor(sampleBuilding, 10, 10);
  assert.equal(farCheck.near, false);
  const exitPos = resolveHouseOutdoorExitTile(sampleBuilding, map);
  assert.equal(map.isWalkable(exitPos.tileX, exitPos.tileY), true);
}

async function testHouseInteriorMultiplayerPrivacyFurnitureAndPersistence(): Promise<void> {
  const storage = new MemoryDOStorage();
  const state = createMockDOState(storage);
  const room = new GameRoomDO(state as any, {} as any);
  await state.waitForReady();

  const sockOwner = new MockSocket();
  const sockVisitor = new MockSocket();

  (room as any).sockets.set(sockOwner, 'uid_owner');
  (room as any).players.set('uid_owner', {
    playerId: 'uid_owner',
    playerName: 'AungAung',
    gender: 'male',
    skinTone: 'warm',
    equippedClothing: {},
    positionX: 58,
    positionY: 62,
    facingDirection: 'down',
    movementState: 'idle',
    animationState: 'none',
    interiorHouseId: null,
    lastUpdate: Date.now(),
  });

  (room as any).sockets.set(sockVisitor, 'uid_visitor');
  (room as any).players.set('uid_visitor', {
    playerId: 'uid_visitor',
    playerName: 'MayThu',
    gender: 'female',
    skinTone: 'warm',
    equippedClothing: {},
    positionX: 59,
    positionY: 62,
    facingDirection: 'down',
    movementState: 'idle',
    animationState: 'none',
    interiorHouseId: null,
    lastUpdate: Date.now(),
  });

  const parcel = HOMESTEAD_PARCELS.find((p) => p.id === 'lot_b2_w')!;
  (room as any).landParcelService.hydrateFromStorage({
    [parcel.id]: {
      parcelId: parcel.id,
      ownerId: 'uid_owner',
      ownerName: 'AungAung',
      purchasedAt: Date.now(),
      pricePaid: parcel.purchasePrice,
      grantedReason: 'purchased',
    },
  });

  (room as any).farmLedger.hydrateFromStorage(
    {},
    { uid_owner: 5000, uid_visitor: 1000 },
    {
      uid_owner: [
        { item: 'house_medium', quantity: 1 },
        { item: 'furn_bookshelf', quantity: 1 },
        { item: 'furn_lamp_warm', quantity: 1 },
      ],
      uid_visitor: [],
    },
    {}
  );

  // 1. Owner builds house_medium on owned parcel
  const houseId = 'bld_step81_house_1';
  await (room as any).handleClientMessage(sockOwner, {
    type: 'c:build_request',
    payload: {
      building: {
        id: houseId,
        type: 'house_medium',
        tileX: 58,
        tileY: 60,
        rotation: 0,
        placedBy: 'AungAung',
        ownerId: 'uid_owner',
        placedAt: Date.now(),
      },
    },
  });

  const placedHouse = (room as any).placedBuildings.find((b: any) => b.id === houseId);
  assert.ok(placedHouse, 'House should be placed on owned parcel');
  assert.ok((room as any).houseInteriors[houseId], 'Default house interior should auto-create');
  assert.equal((room as any).houseInteriors[houseId].visitorPrivacy, 'owner_only');

  // 2. Visitor cannot enter while privacy is owner_only
  await (room as any).handleClientMessage(sockVisitor, {
    type: 'c:enter_house',
    payload: { buildingId: houseId },
  });
  const deniedEnter = sockVisitor.lastOfType('s:house_enter_result');
  assert.equal(deniedEnter?.payload?.ok, false);
  assert.equal(deniedEnter?.payload?.code, 'HOUSE_PRIVATE');
  assert.equal((room as any).players.get('uid_visitor').interiorHouseId, null);

  // 3. Owner enters own house; outdoor peers remain in players list (count unaffected), peer receives interiorHouseId
  await (room as any).handleClientMessage(sockOwner, {
    type: 'c:enter_house',
    payload: { buildingId: houseId },
  });
  const ownerEnter = sockOwner.lastOfType('s:house_enter_result');
  assert.equal(ownerEnter?.payload?.ok, true);
  assert.equal(ownerEnter?.payload?.buildingId, houseId);
  assert.equal((room as any).players.get('uid_owner').interiorHouseId, houseId);
  const movedNotify = sockVisitor.lastOfType('s:player_moved');
  assert.equal(movedNotify?.payload?.playerId, 'uid_owner');
  assert.equal(movedNotify?.payload?.interiorHouseId, houseId);
  assert.equal((room as any).players.size, 2, 'Total active player count must stay 2 when owner enters house');

  // 4. Visitor cannot change house privacy
  await (room as any).handleClientMessage(sockVisitor, {
    type: 'c:set_house_privacy',
    payload: { houseId, visitorPrivacy: 'everyone' },
  });
  const visitorPrivReject = sockVisitor.lastOfType('s:house_privacy_updated');
  assert.equal(visitorPrivReject?.payload?.ok, false);
  assert.equal(visitorPrivReject?.payload?.code, 'FORBIDDEN_OWNER_ONLY');

  // 5. Owner opens house to everyone -> visitor enters smoothly
  await (room as any).handleClientMessage(sockOwner, {
    type: 'c:set_house_privacy',
    payload: { houseId, visitorPrivacy: 'everyone' },
  });
  assert.equal((room as any).houseInteriors[houseId].visitorPrivacy, 'everyone');

  await (room as any).handleClientMessage(sockVisitor, {
    type: 'c:enter_house',
    payload: { buildingId: houseId },
  });
  const visitorEnterOk = sockVisitor.lastOfType('s:house_enter_result');
  assert.equal(visitorEnterOk?.payload?.ok, true);
  assert.equal((room as any).players.get('uid_visitor').interiorHouseId, houseId);
  assert.equal(visitorEnterOk?.payload?.occupants?.length, 2);

  // 6. Switching privacy back to owner_only evicts visitor safely outside, leaving owner inside
  await (room as any).handleClientMessage(sockOwner, {
    type: 'c:set_house_privacy',
    payload: { houseId, visitorPrivacy: 'owner_only' },
  });
  const evictedMsg = sockVisitor.lastOfType('s:house_evicted');
  assert.ok(evictedMsg, 'Visitor should receive s:house_evicted when owner closes privacy');
  assert.equal((room as any).players.get('uid_visitor').interiorHouseId, null);
  assert.equal((room as any).players.get('uid_owner').interiorHouseId, houseId);

  // 7. Re-open privacy so we can verify interior sync & furniture actions
  await (room as any).handleClientMessage(sockOwner, {
    type: 'c:set_house_privacy',
    payload: { houseId, visitorPrivacy: 'everyone' },
  });

  // 8. Place new furniture from bag -> consumes 1x atomically
  await (room as any).handleClientMessage(sockOwner, {
    type: 'c:interior_place_furniture',
    payload: {
      houseId,
      type: 'furn_bookshelf',
      tileX: 0,
      tileY: 2,
      rotation: 0,
    },
  });
  let ownerInv = (room as any).farmLedger.getPlayerInventory('uid_owner');
  assert.equal(countInventoryItem(ownerInv, 'furn_bookshelf'), 0, 'Placing bookshelf should consume 1 from bag');
  const placedBookshelf = (room as any).houseInteriors[houseId].furniture.find(
    (f: any) => f.type === 'furn_bookshelf' && f.tileX === 0 && f.tileY === 2
  );
  assert.ok(placedBookshelf, 'Bookshelf should exist in interior');
  assert.equal(Boolean(placedBookshelf.isStarter), false);

  // Placing an item without bag stock must fail cleanly
  await (room as any).handleClientMessage(sockOwner, {
    type: 'c:interior_place_furniture',
    payload: {
      houseId,
      type: 'furn_bookshelf',
      tileX: 1,
      tileY: 2,
      rotation: 0,
    },
  });
  const noStockMsg = sockOwner.lastOfType('s:house_furniture_rejected');
  assert.ok(noStockMsg, 'Second bookshelf without stock should be rejected');

  // 9. Move & rotate existing placed bookshelf -> must NOT consume bag items
  await (room as any).handleClientMessage(sockOwner, {
    type: 'c:interior_place_furniture',
    payload: {
      houseId,
      furnitureId: placedBookshelf.id,
      type: 'furn_bookshelf',
      tileX: 0,
      tileY: 3,
      rotation: 2,
    },
  });
  const movedBookshelf = (room as any).houseInteriors[houseId].furniture.find(
    (f: any) => f.id === placedBookshelf.id
  );
  assert.equal(movedBookshelf.tileX, 0);
  assert.equal(movedBookshelf.tileY, 3);
  assert.equal(movedBookshelf.rotation, 2);

  // 10. Starter item move & remove must NOT mint free inventory items
  await (room as any).handleClientMessage(sockOwner, {
    type: 'c:interior_place_furniture',
    payload: {
      houseId,
      furnitureId: 'starter_md_chair_1',
      type: 'furn_chair_wood',
      tileX: 3,
      tileY: 4,
      rotation: 3,
    },
  });
  const movedStarter = (room as any).houseInteriors[houseId].furniture.find(
    (f: any) => f.id === 'starter_md_chair_1'
  );
  assert.equal(movedStarter.tileX, 3);
  assert.equal(movedStarter.tileY, 4);
  assert.equal(movedStarter.isStarter, true);

  await (room as any).handleClientMessage(sockOwner, {
    type: 'c:interior_remove_furniture',
    payload: { houseId, furnitureId: 'starter_md_chair_1' },
  });
  ownerInv = (room as any).farmLedger.getPlayerInventory('uid_owner');
  assert.equal(countInventoryItem(ownerInv, 'furn_chair_wood'), 0, 'Removing starter chair must not mint free chair');

  // 11. Remove custom placed bookshelf -> refunds 1x to owner inventory
  await (room as any).handleClientMessage(sockOwner, {
    type: 'c:interior_remove_furniture',
    payload: { houseId, furnitureId: placedBookshelf.id },
  });
  ownerInv = (room as any).farmLedger.getPlayerInventory('uid_owner');
  assert.equal(countInventoryItem(ownerInv, 'furn_bookshelf'), 1, 'Removing placed bookshelf must refund 1x');

  // 12. Place furn_lamp_warm inside, verify house dismantle is blocked while non-starter furniture exists
  await (room as any).handleClientMessage(sockOwner, {
    type: 'c:interior_place_furniture',
    payload: {
      houseId,
      type: 'furn_lamp_warm',
      tileX: 1,
      tileY: 2,
      rotation: 1,
    },
  });
  const placedLamp = (room as any).houseInteriors[houseId].furniture.find(
    (f: any) => f.type === 'furn_lamp_warm' && !f.isStarter
  );
  assert.ok(placedLamp);
  assert.equal(hasNonStarterFurniture((room as any).houseInteriors[houseId]), true);

  // Exit house first
  await (room as any).handleClientMessage(sockOwner, {
    type: 'c:exit_house',
    payload: { buildingId: houseId },
  });
  assert.equal((room as any).players.get('uid_owner').interiorHouseId, null);

  // Try dismantle -> rejected with HOUSE_INTERIOR_NOT_EMPTY
  await (room as any).handleClientMessage(sockOwner, {
    type: 'c:dismantle_request',
    payload: { buildingId: houseId },
  });
  const dismantleBlocked = sockOwner.lastOfType('s:dismantle_rejected');
  assert.equal(dismantleBlocked?.payload?.buildingId, houseId);
  assert.equal(dismantleBlocked?.payload?.code, 'HOUSE_INTERIOR_NOT_EMPTY');
  assert.ok((room as any).placedBuildings.some((b: any) => b.id === houseId));

  // 13. Reload fresh GameRoomDO from MemoryDOStorage to confirm additive persistence of houseInteriors & placed lamp
  const reloadedRoom = new GameRoomDO(createMockDOState(storage) as any, {} as any);
  await (reloadedRoom as any).state.waitForReady();
  assert.ok((reloadedRoom as any).houseInteriors[houseId], 'houseInteriors must persist across DO reload');
  assert.equal((reloadedRoom as any).houseInteriors[houseId].visitorPrivacy, 'everyone');
  assert.ok(
    (reloadedRoom as any).houseInteriors[houseId].furniture.some(
      (f: any) => f.id === placedLamp.id && f.type === 'furn_lamp_warm'
    ),
    'Custom placed furniture must persist across DO reload'
  );

  // 14. Re-connect owner on reloaded room, remove custom lamp, and confirm house can now be dismantled cleanly
  const sockOwner2 = new MockSocket();
  (reloadedRoom as any).sockets.set(sockOwner2, 'uid_owner');
  (reloadedRoom as any).players.set('uid_owner', {
    playerId: 'uid_owner',
    playerName: 'AungAung',
    gender: 'male',
    skinTone: 'warm',
    equippedClothing: {},
    positionX: 58,
    positionY: 62,
    facingDirection: 'down',
    movementState: 'idle',
    animationState: 'none',
    interiorHouseId: null,
    lastUpdate: Date.now(),
  });

  await (reloadedRoom as any).handleClientMessage(sockOwner2, {
    type: 'c:interior_remove_furniture',
    payload: { houseId, furnitureId: placedLamp.id },
  });
  await (reloadedRoom as any).handleClientMessage(sockOwner2, {
    type: 'c:dismantle_request',
    payload: { buildingId: houseId },
  });
  const dismantleSuccess = sockOwner2.lastOfType('s:building_dismantled');
  assert.equal(dismantleSuccess?.payload?.buildingId, houseId);
  assert.equal((reloadedRoom as any).placedBuildings.some((b: any) => b.id === houseId), false);
  assert.equal((reloadedRoom as any).houseInteriors[houseId], undefined, 'Dismantling house removes its interior record');
  const finalInv = (reloadedRoom as any).farmLedger.getPlayerInventory('uid_owner');
  assert.equal(countInventoryItem(finalInv, 'house_medium'), 1, 'Dismantled house refunded');
  assert.equal(countInventoryItem(finalInv, 'furn_lamp_warm'), 1, 'Removed lamp refunded');
}

async function run(): Promise<void> {
  testNaturalHouseExteriorAlignmentAndCatalog();
  await testHouseInteriorMultiplayerPrivacyFurnitureAndPersistence();
  console.log('step81Verification passed!');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
