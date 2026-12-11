/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import {
  ALL_FIXED_BENCHES,
  LAKESIDE_DOUBLE_BENCHES,
  WORLD_PUBLIC_BENCHES,
  findNearestBench,
  getPlacedBenchConfig,
  isSeatableBuildingType,
  resolveBenchDef,
} from '../../src/game/data/LakesideBenches';
import {
  MODULAR_BUILDING_CATALOG,
  getModularBuildingSpec,
} from '../../src/game/data/BuildingCatalog';
import {
  computeContextualActionPromptLayout,
  computeNonBlockingBuildHudLayout,
} from '../../src/game/farming/waterPromptPosition';
import { BuildingSystem } from '../../src/game/systems/BuildingSystem';
import { InventorySystem } from '../../src/game/systems/InventorySystem';
import { validateDismantleAction } from '../../src/game/systems/LandOwnershipSystem';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { isDecorativePathType } from '../../src/game/systems/PathTopology';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import { BuildingType, PlacedBuilding } from '../../src/game/types';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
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

async function testDecorAndPathPlacementRemovalAndRefund(): Promise<void> {
  const allDecorAndPathTypes: BuildingType[] = (
    Object.keys(MODULAR_BUILDING_CATALOG) as BuildingType[]
  ).filter(
    (type) =>
      type.startsWith('decor_') ||
      type.startsWith('path_') ||
      type.startsWith('lamp_') ||
      type === 'lantern' ||
      type === 'wooden_mailbox'
  );

  assert.ok(allDecorAndPathTypes.includes('path_dirt_natural'));
  assert.ok(allDecorAndPathTypes.includes('path_stone_rustic'));
  assert.ok(allDecorAndPathTypes.includes('path_wood_walkway'));
  assert.ok(allDecorAndPathTypes.includes('decor_bush_green'));
  assert.ok(allDecorAndPathTypes.includes('decor_bush_round'));
  assert.ok(allDecorAndPathTypes.includes('decor_flower_pot'));
  assert.ok(allDecorAndPathTypes.includes('wooden_mailbox'));

  const map = new MapSystem();
  const sys = new BuildingSystem();
  const inv = new InventorySystem();

  for (const type of allDecorAndPathTypes) {
    const tx = 60;
    const ty = 60;

    inv.addItem(type, 1);
    assert.equal(inv.getItemCount(type), 1);

    const placed = sys.placeBuilding(
      type,
      tx,
      ty,
      'OwnerA',
      map,
      inv,
      undefined,
      undefined,
      undefined,
      undefined,
      isDecorativePathType(type) ? 1 : 0,
      'uid_owner_a'
    );
    assert.ok(placed, `Must place ${type} at (${tx}, ${ty})`);
    assert.equal(inv.getItemCount(type), 0, `${type} should consume 1 item`);

    if (isDecorativePathType(type)) {
      assert.equal(placed!.rotation, 1, `Path ${type} must preserve rotation`);
    }

    // Stranger cannot dismantle
    const strangerCheck = validateDismantleAction(sys.buildings, placed!.id, 'uid_stranger');
    assert.equal(strangerCheck.allowed, false, `Stranger must not dismantle ${type}`);
    assert.equal(strangerCheck.code, 'UNAUTHORIZED_OWNER');

    // Owner can dismantle and receives exact original item refund
    const ownerCheck = validateDismantleAction(sys.buildings, placed!.id, 'uid_owner_a');
    assert.equal(ownerCheck.allowed, true, `Owner must be able to dismantle ${type}`);

    const removed = sys.dismantleBuilding(placed!.id, map, inv);
    assert.ok(removed, `Must dismantle placed ${type}`);
    assert.equal(inv.getItemCount(type), 1, `Dismantling ${type} must refund 1x ${type}`);
    assert.equal(
      sys.buildings.filter((b) => b.tileX === tx && b.tileY === ty).length,
      0,
      `Tile (${tx},${ty}) should be clean after removing ${type}`
    );
  }

  // Server ledger atomic place & dismantle refund + duplicate dismantle safety
  const ledger = new FarmPlotServerLedger();
  ledger.hydrateFromStorage(
    {},
    { uid_owner_a: 1000 },
    {
      uid_owner_a: [
        { item: 'decor_rose_bush', quantity: 1 },
        { item: 'path_stone_rustic', quantity: 1 },
      ],
    },
    {}
  );

  for (const item of ['decor_rose_bush', 'path_stone_rustic'] as const) {
    const buildRes = await ledger.commitBuildWithWorldAtomic({
      uid: 'uid_owner_a',
      buildingType: item,
      isMove: false,
      commitWorld: () => {},
      rollbackWorld: () => {},
    });
    assert.equal(buildRes.ok, true);
    const dismantleRes = await ledger.commitDismantleWithWorldAtomic({
      uid: 'uid_owner_a',
      buildingType: item,
      commitWorld: () => {},
      rollbackWorld: () => {},
    });
    assert.equal(dismantleRes.ok, true);
    assert.equal(
      dismantleRes.inventorySlots?.find((s) => s.item === item)?.quantity,
      1,
      `Server dismantle must refund ${item}`
    );
  }

  console.log(
    `✓ All ${allDecorAndPathTypes.length} decorations & paths place, validate ownership, dismantle & refund cleanly`
  );
}

function testDecorativePlantAndBushCollisionRules(): void {
  const passThroughPlantsAndPaths: BuildingType[] = [
    'decor_bush_green',
    'decor_bush_round',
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
    'path_dirt_natural',
    'path_stone_rustic',
    'path_wood_walkway',
  ];

  const solidStructures: BuildingType[] = [
    'house_small',
    'house_medium',
    'house_large',
    'decor_tree_small',
    'decor_tree_blossom',
    'decor_tree_fruit',
    'decor_tree_tall_pine',
    'decor_bench',
    'decor_stone_bench',
    'decor_picnic_set',
    'decor_wood_table',
    'fence_wood',
    'fence_gate',
  ];

  const map = new MapSystem();
  const sys = new BuildingSystem();
  const inv = new InventorySystem();

  const findOpenSpot = (type: BuildingType, minX: number, maxX: number, minY: number, maxY: number) => {
    for (let y = minY; y <= maxY; y += 2) {
      for (let x = minX; x <= maxX; x += 2) {
        if (
          sys.canPlaceBuilding(type, x, y, map, undefined, undefined, undefined, undefined, undefined, {
            ownerId: 'uid_b',
          }).valid
        ) {
          return { x, y };
        }
      }
    }
    throw new Error(`No open spot found for ${type}`);
  };

  for (const type of passThroughPlantsAndPaths) {
    const spec = getModularBuildingSpec(type);
    assert.ok(spec, `Missing spec for ${type}`);
    assert.equal(spec!.isNonSolid, true, `${type} must have isNonSolid: true`);

    const { x: tx, y: ty } = findOpenSpot(type, 46, 68, 56, 74);
    inv.addItem(type, 1);
    const placed = sys.placeBuilding(type, tx, ty, 'Builder', map, inv, undefined, undefined, undefined, undefined, 0, 'uid_b');
    assert.ok(placed, `Should place ${type}`);
    assert.equal(map.isWalkable(tx, ty), true, `${type} must NOT block player walkability`);
  }

  for (const type of solidStructures) {
    const spec = getModularBuildingSpec(type);
    assert.ok(spec, `Missing spec for ${type}`);
    assert.equal(Boolean(spec!.isNonSolid), false, `${type} must remain solid`);

    const { x: sx, y: sy } = findOpenSpot(type, 46, 72, 48, 76);
    inv.addItem(type, 1);
    const placed = sys.placeBuilding(type, sx, sy, 'Builder', map, inv, undefined, undefined, undefined, undefined, 0, 'uid_b');
    assert.ok(placed, `Should place solid ${type}`);
    assert.equal(map.isWalkable(sx, sy), false, `Solid ${type} MUST still block player walkability`);
  }

  // Gate open vs closed toggle still switches walkability dynamically
  const gate = sys.buildings.find((b) => b.type === 'fence_gate');
  assert.ok(gate);
  assert.equal(map.isWalkable(gate!.tileX, gate!.tileY), false, 'Closed gate blocks walkability');
  sys.toggleGate(gate!.id, map);
  assert.equal(map.isWalkable(gate!.tileX, gate!.tileY), true, 'Open gate allows walkability');

  // Map water & bounds still non-walkable
  assert.equal(map.isWalkable(24, 60), false, 'Mirror Lake water tile must remain non-walkable');
  assert.equal(map.isWalkable(-999, -999), false, 'Out-of-bounds tile must remain non-walkable');

  console.log('✓ Walk-through bushes/flowers/paths & solid houses/trees/fences/benches verified');
}

function testNonBlockingHudAndPromptLayouts(): void {
  const samplePoints: Array<{ vw: number; vh: number; isMobile: boolean; px: number; py: number; tx: number; ty: number }> = [
    // Desktop (1280x720) — center, left, right, top, bottom-right
    { vw: 1280, vh: 720, isMobile: false, px: 640, py: 360, tx: 690, ty: 390 },
    { vw: 1280, vh: 720, isMobile: false, px: 1180, py: 660, tx: 1140, ty: 640 },
    { vw: 1280, vh: 720, isMobile: false, px: 120, py: 120, tx: 160, ty: 140 },
    // Mobile (390x844) — center, bottom-left near joystick, bottom-right, near top HUD
    { vw: 390, vh: 844, isMobile: true, px: 195, py: 422, tx: 225, ty: 440 },
    { vw: 390, vh: 844, isMobile: true, px: 80, py: 740, tx: 110, ty: 710 },
    { vw: 390, vh: 844, isMobile: true, px: 340, py: 780, tx: 310, ty: 750 },
    { vw: 390, vh: 844, isMobile: true, px: 200, py: 130, tx: 230, ty: 150 },
  ];

  for (const pt of samplePoints) {
    const playerAnchor = { x: pt.px, y: pt.py, viewportWidth: pt.vw, viewportHeight: pt.vh };
    const targetAnchor = { x: pt.tx, y: pt.ty, viewportWidth: pt.vw, viewportHeight: pt.vh };

    // 1. Contextual Action Prompt beside player
    const promptLayout = computeContextualActionPromptLayout(playerAnchor, { isMobile: pt.isMobile });
    const promptW = promptLayout.maxWidth;
    const promptH = pt.isMobile ? 52 : 56;
    const promptRect = { left: promptLayout.left, top: promptLayout.top, width: promptW, height: promptH };
    const playerBox = { left: pt.px - 24, top: pt.py - 38, width: 48, height: 58 };

    assert.ok(promptRect.left >= (pt.isMobile ? 12 : 16), 'Prompt within left safe margin');
    assert.ok(promptRect.left + promptRect.width <= pt.vw - (pt.isMobile ? 12 : 16), 'Prompt within right safe margin');
    assert.ok(promptRect.top >= (pt.isMobile ? 108 : 78), 'Prompt stays below TopNavHUD');
    assert.ok(promptRect.top + promptRect.height <= pt.vh - (pt.isMobile ? 182 : 74) + 1, 'Prompt avoids bottom mobile joystick');
    assert.equal(
      rectsOverlap(promptRect, playerBox),
      false,
      `ActionPrompt must not cover player box (${pt.vw}x${pt.vh} @ ${pt.px},${pt.py})`
    );

    // 2. Non-Blocking Build Mode HUD
    const buildLayout = computeNonBlockingBuildHudLayout(playerAnchor, targetAnchor, { isMobile: pt.isMobile });
    const buildH = pt.isMobile ? 116 : 122;
    const buildRect = { left: buildLayout.left, top: buildLayout.top, width: buildLayout.width, height: buildH };
    const targetBox = { left: pt.tx - 46, top: pt.ty - 42, width: 92, height: 74 };

    assert.ok(buildRect.left >= (pt.isMobile ? 10 : 16), 'Build HUD within left margin');
    assert.ok(buildRect.left + buildRect.width <= pt.vw - (pt.isMobile ? 10 : 16), 'Build HUD within right margin');
    assert.ok(buildRect.top >= (pt.isMobile ? 106 : 78), 'Build HUD below TopNavHUD');
    assert.ok(buildRect.top + buildRect.height <= pt.vh - (pt.isMobile ? 12 : 18), 'Build HUD within bottom margin');
    if (pt.isMobile) {
      const joystickBox = { left: 0, top: pt.vh - 178, width: 158, height: 178 };
      assert.equal(rectsOverlap(buildRect, joystickBox), false, 'Build HUD must not cover Mobile Joystick');
    }
    assert.equal(
      rectsOverlap(buildRect, targetBox),
      false,
      `Build HUD must not cover target placement tile (${pt.vw}x${pt.vh} @ ${pt.tx},${pt.ty})`
    );
  }

  console.log('✓ Non-blocking Build Mode HUD & Contextual Action Prompt layout geometry verified');
}

async function testUniversalTwoPlayerBenchSeating(): Promise<void> {
  // 1. All fixed benches (7 lakeside + 12 town/park/homestead/countryside) have unique IDs & 2 distinct seat offsets
  assert.equal(LAKESIDE_DOUBLE_BENCHES.length, 7);
  assert.equal(WORLD_PUBLIC_BENCHES.length, 12);
  assert.equal(ALL_FIXED_BENCHES.length, 19);

  const idSet = new Set<string>();
  const coordSet = new Set<string>();
  for (const bench of ALL_FIXED_BENCHES) {
    assert.equal(idSet.has(bench.id), false, `Duplicate bench id ${bench.id}`);
    idSet.add(bench.id);
    const coordKey = `${bench.tileX}_${bench.tileY}`;
    assert.equal(coordSet.has(coordKey), false, `Duplicate bench coord ${coordKey}`);
    coordSet.add(coordKey);
    assert.equal(bench.seatOffsets.length, 2, `${bench.id} must expose 2 seats`);
    const [s0, s1] = bench.seatOffsets;
    assert.ok(
      Math.hypot(s0.dx - s1.dx, s0.dy - s1.dy) >= 10,
      `${bench.id} seatOffsets must be well separated`
    );
  }

  // 2. All placed seatable types resolve cleanly with 2 distinct seats
  const placedBenches: PlacedBuilding[] = [
    {
      id: 'placed_bench_wood_1',
      type: 'decor_bench',
      tileX: 52,
      tileY: 52,
      width: 1,
      height: 1,
      ownerId: 'uid_a',
      placedBy: 'Alice',
      createdAt: Date.now(),
    },
    {
      id: 'placed_bench_stone_1',
      type: 'decor_stone_bench',
      tileX: 55,
      tileY: 52,
      width: 1,
      height: 1,
      ownerId: 'uid_a',
      placedBy: 'Alice',
      createdAt: Date.now(),
    },
    {
      id: 'placed_picnic_set_1',
      type: 'decor_picnic_set',
      tileX: 58,
      tileY: 52,
      width: 1,
      height: 1,
      ownerId: 'uid_b',
      placedBy: 'Bob',
      createdAt: Date.now(),
    },
  ];

  for (const b of placedBenches) {
    assert.equal(isSeatableBuildingType(b.type), true);
    const cfg = getPlacedBenchConfig(b);
    assert.ok(cfg);
    assert.equal(cfg!.seatOffsets.length, 2);
    const [s0, s1] = cfg!.seatOffsets;
    assert.ok(Math.hypot(s0.dx - s1.dx, s0.dy - s1.dy) >= 12);
    assert.equal(resolveBenchDef(b.id, placedBenches)?.id, b.id);
    assert.equal(findNearestBench(b.tileX, b.tileY, placedBenches, 1.5)?.bench.id, b.id);
  }

  // Nearest town bench lookup
  assert.equal(findNearestBench(28, 29, placedBenches, 1.5)?.bench.id, 'bench_town_plaza_west');
  assert.equal(findNearestBench(34, 93, placedBenches, 1.5)?.bench.id, 'bench_countryside_pavilion_west');

  // 3. Authoritative GameRoomDO 2-player occupancy, duplicate prevention, stand release & dismantle release
  const storage = new MemoryDOStorage();
  await storage.put('placedBuildings', placedBenches);
  const state = createMockDOState(storage);
  const env: any = {
    FIREBASE_PROJECT_ID: 'intrepid-cyclist-mbvhw',
    FIREBASE_DATABASE_ID: 'ai-studio-randomcity-5937d77e-b2d8-41e1-a0e0-e3c9da9af426',
  };
  const room = new GameRoomDO(state as any, env, {
    fetchImpl: async () => new Response('', { status: 404 }),
  });
  await state.waitForReady();

  // Seed DO economy so uid_a can dismantle placed_bench_wood_1 cleanly later
  const roomAny = room as any;
  roomAny.farmLedger.hydrateFromStorage(
    {},
    { uid_a: 500, uid_b: 500, uid_c: 500 },
    { uid_a: [], uid_b: [], uid_c: [] },
    {}
  );

  const wsA = new MockSocket();
  const wsB = new MockSocket();
  const wsC = new MockSocket();
  const addPlayer = (ws: MockSocket, uid: string, name: string, tx: number, ty: number) => {
    roomAny.sockets.set(ws, uid);
    roomAny.players.set(uid, {
      id: uid,
      playerName: name,
      gender: 'male',
      positionX: tx,
      positionY: ty,
      facingDirection: 'down',
      movementState: 'idle',
      animationState: 'none',
      seatedBenchId: null,
      seatedSeatIndex: null,
      lastUpdate: Date.now(),
    });
  };

  addPlayer(wsA, 'uid_a', 'Alice', 52, 52);
  addPlayer(wsB, 'uid_b', 'Bob', 52, 52);
  addPlayer(wsC, 'uid_c', 'Charlie', 52, 52);

  // Player A sits on Seat 0 of placed wood bench
  await roomAny.handleClientMessage(wsA, {
    type: 'c:bench_sit',
    payload: { benchId: 'placed_bench_wood_1', seatIndex: 0 },
  });
  assert.deepEqual(roomAny.benchSeats.get('placed_bench_wood_1'), ['uid_a', null]);

  // Player B requests Seat 0 (already taken) -> atomically assigned Seat 1 (both seated without overlap!)
  await roomAny.handleClientMessage(wsB, {
    type: 'c:bench_sit',
    payload: { benchId: 'placed_bench_wood_1', seatIndex: 0 },
  });
  assert.deepEqual(roomAny.benchSeats.get('placed_bench_wood_1'), ['uid_a', 'uid_b']);

  // Player C tries sitting on full 2-seater -> rejected cleanly with BENCH_FULL
  await roomAny.handleClientMessage(wsC, {
    type: 'c:bench_sit',
    payload: { benchId: 'placed_bench_wood_1' },
  });
  assert.equal(wsC.sent.some((m) => m.type === 's:error' && m.payload?.code === 'BENCH_FULL'), true);
  assert.deepEqual(roomAny.benchSeats.get('placed_bench_wood_1'), ['uid_a', 'uid_b']);

  // Dismantling the placed bench while Player A & B sit on it releases both seats cleanly & refunds item
  await roomAny.handleClientMessage(wsA, {
    type: 'c:dismantle_request',
    payload: { buildingId: 'placed_bench_wood_1' },
  });
  assert.equal(roomAny.benchSeats.has('placed_bench_wood_1'), false, 'Dismantled bench seats must clear');
  assert.equal(roomAny.players.get('uid_a').seatedBenchId, undefined);
  assert.equal(roomAny.players.get('uid_b').seatedBenchId, undefined);

  // Duplicate dismantle of already-removed bench returns NOT_FOUND safely without crashing or double-refunding
  wsA.sent = [];
  await roomAny.handleClientMessage(wsA, {
    type: 'c:dismantle_request',
    payload: { buildingId: 'placed_bench_wood_1' },
  });
  const rejectMsg = wsA.sent.find((m) => m.type === 's:dismantle_rejected');
  assert.ok(rejectMsg);
  assert.equal(rejectMsg!.payload?.code, 'NOT_FOUND');
  assert.equal(rejectMsg!.payload?.building, undefined);

  // Fixed World Town Plaza Bench also accepts 2 simultaneous players & releases on stand
  roomAny.players.get('uid_a').positionX = 28;
  roomAny.players.get('uid_a').positionY = 29;
  roomAny.players.get('uid_b').positionX = 28;
  roomAny.players.get('uid_b').positionY = 29;
  await roomAny.handleClientMessage(wsA, {
    type: 'c:bench_sit',
    payload: { benchId: 'bench_town_plaza_west' },
  });
  await roomAny.handleClientMessage(wsB, {
    type: 'c:bench_sit',
    payload: { benchId: 'bench_town_plaza_west' },
  });
  assert.deepEqual(roomAny.benchSeats.get('bench_town_plaza_west'), ['uid_a', 'uid_b']);

  await roomAny.handleClientMessage(wsA, { type: 'c:bench_stand', payload: {} });
  assert.deepEqual(roomAny.benchSeats.get('bench_town_plaza_west'), [null, 'uid_b']);

  // Preserve Save Version 2 invariant
  assert.equal(CURRENT_SAVE_VERSION, 2);

  console.log('✓ Universal 2-player bench seating, occupancy lock, stand/dismantle release verified');
}

async function run(): Promise<void> {
  await testDecorAndPathPlacementRemovalAndRefund();
  testDecorativePlantAndBushCollisionRules();
  testNonBlockingHudAndPromptLayouts();
  await testUniversalTwoPlayerBenchSeating();
  console.log('ALL STEP 74 VERIFICATION TESTS PASSED');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
