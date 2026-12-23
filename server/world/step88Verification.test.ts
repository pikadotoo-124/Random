/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createServer } from '../../server';
import { MAP_CONFIG } from '../../src/game/constants';
import { LIVESTOCK_ECONOMY_CONFIG } from '../../src/game/data/LivestockEconomy';
import {
  findSuggestedRanchBuildingSpot,
  isBuildingFootprintInPlot,
  isTileBlockedByRanchBuilding,
  RANCH_BUILDING_CATALOG,
} from '../../src/game/data/RanchBuildings';
import {
  isTileInRanchPlotFootprint,
  RANCH_PLOTS,
} from '../../src/game/data/RanchPlots';
import { resolveAnimalFrameIndex } from '../../src/game/textures/RanchArtRenderer';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import { GameRoomDO } from '../cloudflare/GameRoomDO';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import { LivestockService } from '../ranch/livestockService';
import { RanchAnimalSimulation } from '../ranch/ranchAnimalSimulation';
import { RanchBuildingService } from '../ranch/ranchBuildingService';
import { RanchLandService } from '../ranch/ranchLandService';

class MockSocket {
  public readyState = 1;
  public sent: any[] = [];
  public send(raw: string) {
    this.sent.push(JSON.parse(raw));
  }
  public close() {
    this.readyState = 3;
  }
}

class MockStorage {
  public map = new Map<string, any>();
  public failPutKey: string | null = null;
  async get<T = any>(k: string): Promise<T | undefined> {
    const v = this.map.get(k);
    return v === undefined ? undefined : (JSON.parse(JSON.stringify(v)) as T);
  }
  async put<T = any>(k: string, v: T): Promise<void> {
    if (this.failPutKey && k === this.failPutKey) {
      throw new Error(`Simulated storage write error on ${k}`);
    }
    this.map.set(k, JSON.parse(JSON.stringify(v)));
  }
  async delete(k: string): Promise<void> {
    this.map.delete(k);
  }
  async list(): Promise<Map<string, any>> {
    return new Map(this.map);
  }
}

function createMockDOState(storage: MockStorage) {
  const pending: Promise<any>[] = [];
  return {
    id: { toString: () => 'step88-test-room' },
    storage,
    blockConcurrencyWhile: async <T>(fn: () => Promise<T>): Promise<T> => {
      const p = fn();
      pending.push(p);
      return p;
    },
    waitUntil: (p: Promise<any>) => pending.push(p),
    acceptWebSocket: () => {},
    getWebSockets: () => [],
    drain: () => Promise.allSettled(pending),
  };
}

function connectWs(url: string): Promise<{ ws: WebSocket; msgs: any[]; waitFor: (type: string, pred?: (m: any) => boolean) => Promise<any> }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const msgs: any[] = [];
    const listeners: Array<{ type: string; pred?: (m: any) => boolean; fn: (m: any) => void }> = [];
    ws.on('message', (data) => {
      const parsed = JSON.parse(String(data));
      msgs.push(parsed);
      for (let i = listeners.length - 1; i >= 0; i--) {
        const l = listeners[i];
        if (l.type === parsed.type && (!l.pred || l.pred(parsed))) {
          listeners.splice(i, 1);
          l.fn(parsed);
        }
      }
    });
    ws.on('open', () => {
      resolve({
        ws,
        msgs,
        waitFor: (type: string, pred?: (m: any) => boolean) => {
          const hit = msgs.find((m) => m.type === type && (!pred || pred(m)));
          if (hit) return Promise.resolve(hit);
          return new Promise((res, rej) => {
            const t = setTimeout(() => rej(new Error(`Timed out waiting for ${type}`)), 4500);
            listeners.push({
              type,
              pred,
              fn: (m) => {
                clearTimeout(t);
                res(m);
              },
            });
          });
        },
      });
    });
    ws.on('error', reject);
  });
}

async function main() {
  const map = new MapSystem();

  // -------------------------------------------------------------------------
  // 1. Building Catalog linked to Step 87 maxPerPlot & save/map invariants
  // -------------------------------------------------------------------------
  assert.equal(CURRENT_SAVE_VERSION, 2, 'Save version must remain 2');
  assert.equal(MAP_CONFIG.WIDTH, 184);
  assert.equal(MAP_CONFIG.HEIGHT, 253);
  assert.equal(MAP_CONFIG.MIN_Y, -68);

  assert.equal(RANCH_BUILDING_CATALOG.chicken_coop.capacity, LIVESTOCK_ECONOMY_CONFIG.chicken.maxPerPlot);
  assert.equal(RANCH_BUILDING_CATALOG.chicken_coop.capacity, 20);
  assert.equal(RANCH_BUILDING_CATALOG.cow_barn.capacity, LIVESTOCK_ECONOMY_CONFIG.cow.maxPerPlot);
  assert.equal(RANCH_BUILDING_CATALOG.cow_barn.capacity, 12);
  assert.equal(RANCH_BUILDING_CATALOG.pig_pen.capacity, LIVESTOCK_ECONOMY_CONFIG.pig.maxPerPlot);
  assert.equal(RANCH_BUILDING_CATALOG.pig_pen.capacity, 12);

  // Confirm frame index resolver returns valid bounded frames across all species & activities
  assert.ok(resolveAnimalFrameIndex('chicken', 'peck', 1.2, 3) >= 0 && resolveAnimalFrameIndex('chicken', 'peck', 1.2, 3) < 7);
  assert.ok(resolveAnimalFrameIndex('pig', 'root', 2.4, 7) >= 0 && resolveAnimalFrameIndex('pig', 'root', 2.4, 7) < 6);
  assert.ok(resolveAnimalFrameIndex('cow', 'graze', 3.6, 11) >= 0 && resolveAnimalFrameIndex('cow', 'graze', 3.6, 11) < 8);
  assert.ok(resolveAnimalFrameIndex('cow', 'rest_lie', 0.5, 1) >= 0 && resolveAnimalFrameIndex('cow', 'rest_lie', 0.5, 1) < 8);
  console.log('✓ 1. Ranch Building catalog, Step 87 capacity link, art frame resolver & map invariants verified');

  // -------------------------------------------------------------------------
  // 2. Owner-only Place / Move / Remove, Plot Type Match, Bounds & Overlap Checks
  // -------------------------------------------------------------------------
  const chickenPlot = RANCH_PLOTS.find((p) => p.plotType === 'chicken_coop')!;
  const cowPlot = RANCH_PLOTS.find((p) => p.plotType === 'cow_pasture')!;
  const pigPlot = RANCH_PLOTS.find((p) => p.plotType === 'pig_pen')!;
  assert.ok(chickenPlot && cowPlot && pigPlot);

  const ledger = new FarmPlotServerLedger();
  const landService = new RanchLandService();
  const buildingService = new RanchBuildingService();
  const livestockService = new LivestockService();

  ledger.hydrateFromStorage({}, { 'uid-alice': 100_000, 'uid-bob': 50_000 }, {}, {}, {});
  for (const plot of [chickenPlot, cowPlot, pigPlot]) {
    const res = await landService.purchasePlotAtomic({
      plotId: plot.id,
      txId: `buy_${plot.id}`,
      buyerUid: 'uid-alice',
      buyerName: 'Alice',
      farmLedger: ledger,
    });
    assert.equal(res.ok, true);
  }

  // Wrong plot type rejected
  const mismatchRes = await buildingService.placeBuildingAtomic({
    type: 'cow_barn',
    ranchPlotId: chickenPlot.id,
    tileX: chickenPlot.bounds.minX + 2,
    tileY: chickenPlot.bounds.minY + 2,
    actorUid: 'uid-alice',
    actorName: 'Alice',
    ranchLandService: landService,
    serverMap: map,
  });
  assert.equal(mismatchRes.ok, false);
  assert.equal(mismatchRes.code, 'PLOT_TYPE_MISMATCH');

  // Non-owner rejected
  const coopSpot = findSuggestedRanchBuildingSpot(chickenPlot, 'chicken_coop', [], (tx, ty) => map.isWalkable(tx, ty))!;
  assert.ok(coopSpot, 'Chicken plot must have open building spot');
  const bobPlace = await buildingService.placeBuildingAtomic({
    type: 'chicken_coop',
    ranchPlotId: chickenPlot.id,
    tileX: coopSpot.tileX,
    tileY: coopSpot.tileY,
    actorUid: 'uid-bob',
    actorName: 'Bob',
    ranchLandService: landService,
    serverMap: map,
  });
  assert.equal(bobPlace.ok, false);
  assert.equal(bobPlace.code, 'NOT_PLOT_OWNER');

  // Out of bounds rejected
  const oobPlace = await buildingService.placeBuildingAtomic({
    type: 'chicken_coop',
    ranchPlotId: chickenPlot.id,
    tileX: chickenPlot.bounds.minX - 5,
    tileY: chickenPlot.bounds.minY - 5,
    actorUid: 'uid-alice',
    actorName: 'Alice',
    ranchLandService: landService,
    serverMap: map,
  });
  assert.equal(oobPlace.ok, false);
  assert.equal(oobPlace.code, 'INVALID_PLACEMENT');

  // Owner successfully places all 3 building types
  const coopRes = await buildingService.placeBuildingAtomic({
    type: 'chicken_coop',
    ranchPlotId: chickenPlot.id,
    tileX: coopSpot.tileX,
    tileY: coopSpot.tileY,
    actorUid: 'uid-alice',
    actorName: 'Alice',
    ranchLandService: landService,
    serverMap: map,
  });
  assert.equal(coopRes.ok, true);
  assert.ok(coopRes.building);

  const barnSpot = findSuggestedRanchBuildingSpot(cowPlot, 'cow_barn', [], (tx, ty) => map.isWalkable(tx, ty))!;
  const barnRes = await buildingService.placeBuildingAtomic({
    type: 'cow_barn',
    ranchPlotId: cowPlot.id,
    tileX: barnSpot.tileX,
    tileY: barnSpot.tileY,
    actorUid: 'uid-alice',
    actorName: 'Alice',
    ranchLandService: landService,
    serverMap: map,
  });
  assert.equal(barnRes.ok, true);

  const penSpot = findSuggestedRanchBuildingSpot(pigPlot, 'pig_pen', [], (tx, ty) => map.isWalkable(tx, ty))!;
  const penRes = await buildingService.placeBuildingAtomic({
    type: 'pig_pen',
    ranchPlotId: pigPlot.id,
    tileX: penSpot.tileX,
    tileY: penSpot.tileY,
    actorUid: 'uid-alice',
    actorName: 'Alice',
    ranchLandService: landService,
    serverMap: map,
  });
  assert.equal(penRes.ok, true);

  // Overlapping building rejected
  const overlapRes = await buildingService.placeBuildingAtomic({
    type: 'chicken_coop',
    ranchPlotId: chickenPlot.id,
    tileX: coopSpot.tileX,
    tileY: coopSpot.tileY,
    actorUid: 'uid-alice',
    actorName: 'Alice',
    ranchLandService: landService,
    serverMap: map,
  });
  assert.equal(overlapRes.ok, false);
  assert.equal(overlapRes.code, 'OVERLAPS_BUILDING');

  // Non-owner move & remove rejected
  const bobMove = await buildingService.moveBuildingAtomic({
    buildingId: coopRes.building!.buildingId,
    tileX: coopSpot.tileX + 1,
    tileY: coopSpot.tileY,
    actorUid: 'uid-bob',
    serverMap: map,
  });
  assert.equal(bobMove.ok, false);
  assert.equal(bobMove.code, 'NOT_BUILDING_OWNER');

  const bobRemove = await buildingService.removeBuildingAtomic({
    buildingId: coopRes.building!.buildingId,
    actorUid: 'uid-bob',
  });
  assert.equal(bobRemove.ok, false);
  assert.equal(bobRemove.code, 'NOT_BUILDING_OWNER');

  // Owner move works cleanly
  let movedSpot: { tileX: number; tileY: number } | null = null;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = coopSpot.tileX + dx;
    const ny = coopSpot.tileY + dy;
    if (isBuildingFootprintInPlot(chickenPlot, nx, ny, 3, 3)) {
      movedSpot = { tileX: nx, tileY: ny };
      break;
    }
  }
  assert.ok(movedSpot);
  const moveOk = await buildingService.moveBuildingAtomic({
    buildingId: coopRes.building!.buildingId,
    tileX: movedSpot!.tileX,
    tileY: movedSpot!.tileY,
    actorUid: 'uid-alice',
    serverMap: map,
  });
  assert.equal(moveOk.ok, true);
  assert.equal(moveOk.building!.tileX, movedSpot!.tileX);

  // Place a 2nd chicken coop to verify single-location transfer later
  const coop2Spot = findSuggestedRanchBuildingSpot(
    chickenPlot,
    'chicken_coop',
    buildingService.getBuildingsByPlot(chickenPlot.id),
    (tx, ty) => map.isWalkable(tx, ty)
  )!;
  assert.ok(coop2Spot, 'Plot must fit second chicken coop for transfer test');
  const coop2Res = await buildingService.placeBuildingAtomic({
    type: 'chicken_coop',
    ranchPlotId: chickenPlot.id,
    tileX: coop2Spot.tileX,
    tileY: coop2Spot.tileY,
    actorUid: 'uid-alice',
    actorName: 'Alice',
    ranchLandService: landService,
    serverMap: map,
  });
  assert.equal(coop2Res.ok, true);

  console.log('✓ 2. Place / move / remove authorization, bounds, plot-type & overlap checks verified');

  // -------------------------------------------------------------------------
  // 3. Assign Step 87 Animals, Single-Location Guarantee, Remove Preserves Animals
  // -------------------------------------------------------------------------
  const boughtAnimals: string[] = [];
  for (let i = 0; i < 4; i++) {
    const p = await livestockService.purchaseAnimalAtomic({
      animalType: 'chicken',
      ranchPlotId: chickenPlot.id,
      requestedGender: i % 2 === 0 ? 'female' : 'male',
      txId: `ch_${i}`,
      buyerUid: 'uid-alice',
      buyerName: 'Alice',
      farmLedger: ledger,
      ranchLandService: landService,
    });
    assert.equal(p.ok, true);
    boughtAnimals.push(p.animal!.animalId);
  }
  const pigPurchase = await livestockService.purchaseAnimalAtomic({
    animalType: 'pig',
    ranchPlotId: pigPlot.id,
    requestedGender: 'male',
    txId: 'pg_0',
    buyerUid: 'uid-alice',
    buyerName: 'Alice',
    farmLedger: ledger,
    ranchLandService: landService,
  });
  assert.equal(pigPurchase.ok, true);
  const cowPurchase = await livestockService.purchaseAnimalAtomic({
    animalType: 'cow',
    ranchPlotId: cowPlot.id,
    requestedGender: 'female',
    txId: 'cw_0',
    buyerUid: 'uid-alice',
    buyerName: 'Alice',
    farmLedger: ledger,
    ranchLandService: landService,
  });
  assert.equal(cowPurchase.ok, true);

  // Wrong species -> wrong building rejected
  const wrongAssign = await livestockService.assignAnimalToBuildingAtomic({
    animalId: pigPurchase.animal!.animalId,
    buildingId: coopRes.building!.buildingId,
    actorUid: 'uid-alice',
    ranchBuildingService: buildingService,
  });
  assert.equal(wrongAssign.ok, false);
  assert.equal(wrongAssign.code, 'BUILDING_TYPE_MISMATCH');

  // Non-owner assign rejected
  const bobAssign = await livestockService.assignAnimalToBuildingAtomic({
    animalId: boughtAnimals[0],
    buildingId: coopRes.building!.buildingId,
    actorUid: 'uid-bob',
    ranchBuildingService: buildingService,
  });
  assert.equal(bobAssign.ok, false);
  assert.equal(bobAssign.code, 'NOT_ANIMAL_OWNER');

  // Assign chickens to Coop #1, pig to Pig Pen, cow to Cow Barn
  for (const id of boughtAnimals) {
    const r = await livestockService.assignAnimalToBuildingAtomic({
      animalId: id,
      buildingId: coopRes.building!.buildingId,
      actorUid: 'uid-alice',
      ranchBuildingService: buildingService,
    });
    assert.equal(r.ok, true);
  }
  await livestockService.assignAnimalToBuildingAtomic({
    animalId: pigPurchase.animal!.animalId,
    buildingId: penRes.building!.buildingId,
    actorUid: 'uid-alice',
    ranchBuildingService: buildingService,
  });
  await livestockService.assignAnimalToBuildingAtomic({
    animalId: cowPurchase.animal!.animalId,
    buildingId: barnRes.building!.buildingId,
    actorUid: 'uid-alice',
    ranchBuildingService: buildingService,
  });

  // Single-location guarantee: moving chicken[0] to Coop #2 leaves it ONLY in Coop #2
  const transferRes = await livestockService.assignAnimalToBuildingAtomic({
    animalId: boughtAnimals[0],
    buildingId: coop2Res.building!.buildingId,
    actorUid: 'uid-alice',
    ranchBuildingService: buildingService,
  });
  assert.equal(transferRes.ok, true);
  assert.equal(livestockService.getAnimal(boughtAnimals[0])?.assignedBuildingId, coop2Res.building!.buildingId);
  assert.equal(livestockService.getAnimalsInBuilding(coopRes.building!.buildingId).length, 3);
  assert.equal(livestockService.getAnimalsInBuilding(coop2Res.building!.buildingId).length, 1);

  // Rollback safety when building remove storage write fails
  const failRm = await buildingService.removeBuildingAtomic({
    buildingId: coopRes.building!.buildingId,
    actorUid: 'uid-alice',
    unassignAnimals: (bid) => livestockService.unassignAnimalsFromBuilding(bid),
    rollbackUnassign: (ids, bid) => livestockService.rollbackUnassign(ids, bid),
    persist: async () => {
      throw new Error('forced persist failure');
    },
  });
  assert.equal(failRm.ok, false);
  assert.equal(failRm.code, 'PERSIST_FAILED');
  assert.equal(livestockService.getAnimalsInBuilding(coopRes.building!.buildingId).length, 3, 'Rollback must restore assignments');

  // Actual remove unassigns safely without deleting animals!
  const rmOk = await buildingService.removeBuildingAtomic({
    buildingId: coopRes.building!.buildingId,
    actorUid: 'uid-alice',
    unassignAnimals: (bid) => livestockService.unassignAnimalsFromBuilding(bid),
    rollbackUnassign: (ids, bid) => livestockService.rollbackUnassign(ids, bid),
  });
  assert.equal(rmOk.ok, true);
  assert.equal(rmOk.unassignedAnimalIds?.length, 3);
  assert.equal(livestockService.getAnimalsByPlot(chickenPlot.id).length, 4, 'Removing coop MUST NOT delete animals');
  assert.equal(livestockService.getAnimal(boughtAnimals[1])?.assignedBuildingId, null);

  console.log('✓ 3. Single-location assignment, ownership enforcement, rollback & safe building removal verified');

  // -------------------------------------------------------------------------
  // 4. Living Animal Simulation — Staggered Activities, Strict Bounds, Obstacle Avoidance
  // -------------------------------------------------------------------------
  const sim = new RanchAnimalSimulation();
  const activeBuildings = Object.values(buildingService.serializeBuildings());
  const activeAnimals = livestockService.getAllOwnedAnimals();
  sim.syncEntities({ animals: activeAnimals, buildings: activeBuildings, serverMap: map, nowMs: 1_000_000 });

  const chickenActivitiesSeen = new Set<string>();
  const pigActivitiesSeen = new Set<string>();
  const cowActivitiesSeen = new Set<string>();
  const seeds = new Set<number>();

  let nowMs = 1_000_000;
  for (let step = 0; step < 120; step++) {
    nowMs += 750;
    const { states } = sim.tick({ dtMs: 750, nowMs, buildings: activeBuildings, serverMap: map });
    for (const st of Object.values(states)) {
      seeds.add(st.phaseSeed);
      const plot = RANCH_PLOTS.find((p) => p.id === st.ranchPlotId)!;
      assert.ok(
        isTileInRanchPlotFootprint(plot, Math.round(st.tileX), Math.round(st.tileY), 0),
        `Animal ${st.animalId} (${st.tileX.toFixed(2)}, ${st.tileY.toFixed(2)}) escaped plot ${plot.id}`
      );
      for (const b of activeBuildings) {
        assert.ok(
          !isTileBlockedByRanchBuilding(b, Math.round(st.tileX), Math.round(st.tileY)),
          `Animal ${st.animalId} walked into solid wall of ${b.buildingId}`
        );
      }
      if (st.animalType === 'chicken') chickenActivitiesSeen.add(st.activity);
      if (st.animalType === 'pig') pigActivitiesSeen.add(st.activity);
      if (st.animalType === 'cow') cowActivitiesSeen.add(st.activity);
    }
  }
  const assignedCount = activeAnimals.filter((a) => Boolean(a.assignedBuildingId)).length;
  assert.equal(assignedCount, 3, 'Expected 1 assigned chicken, 1 pig, 1 cow after Coop #1 removal');
  assert.equal(seeds.size, assignedCount, 'Assigned animals must have distinct staggered phase seeds');
  assert.ok(chickenActivitiesSeen.size >= 2, `Chickens should vary activities, got ${[...chickenActivitiesSeen]}`);
  assert.ok(pigActivitiesSeen.size >= 2, `Pigs should vary activities, got ${[...pigActivitiesSeen]}`);
  assert.ok(cowActivitiesSeen.size >= 2, `Cows should vary activities, got ${[...cowActivitiesSeen]}`);
  console.log('✓ 4. Living animal simulation verified (strict bounds, solid wall avoidance, staggered behaviors)');

  // -------------------------------------------------------------------------
  // 5. GameRoomDO Isolated Storage (`ranchBuildings`, `ranchAnimalStates`) & Persistence
  // -------------------------------------------------------------------------
  const storage = new MockStorage();
  storage.map.set('ranchPlotOwners', landService.serializePlots());
  storage.map.set('ranchAnimals', livestockService.serializeAnimals());
  storage.map.set('ranchBuildings', buildingService.serializeBuildings());
  storage.map.set('ranchAnimalStates', sim.serializeStates());

  const doState1 = createMockDOState(storage);
  const env: any = {
    FIREBASE_PROJECT_ID: 'test-proj',
    tokenVerifier: {
      verify: async (tok: string) => ({
        valid: true,
        uid: tok === 'tok-alice' ? 'uid-alice' : 'uid-bob',
        claims: {
          sub: tok === 'tok-alice' ? 'uid-alice' : 'uid-bob',
          iss: 'https://securetoken.google.com/test-proj',
          aud: 'test-proj',
          auth_time: 1,
          iat: 1,
          exp: 9999999999,
        },
      }),
    },
  };
  const room1 = new GameRoomDO(doState1 as any, env);
  await doState1.drain();

  const aliceSock = new MockSocket();
  const bobSock = new MockSocket();
  (room1 as any).sockets.set(aliceSock, 'uid-alice');
  (room1 as any).sockets.set(bobSock, 'uid-bob');
  (room1 as any).players.set('uid-alice', {
    playerId: 'uid-alice',
    playerName: 'Alice',
    gender: 'female',
    positionX: chickenPlot.entryTile.x,
    positionY: chickenPlot.entryTile.y,
    facingDirection: 'up',
    movementState: 'idle',
    color: '#fff',
    lastUpdate: Date.now(),
  });
  (room1 as any).players.set('uid-bob', {
    playerId: 'uid-bob',
    playerName: 'Bob',
    gender: 'male',
    positionX: chickenPlot.entryTile.x,
    positionY: chickenPlot.entryTile.y,
    facingDirection: 'up',
    movementState: 'idle',
    color: '#fff',
    lastUpdate: Date.now(),
  });

  // Verify DO hydrated isolated ranchBuildings & ranchAnimalStates without touching Step 86/87
  assert.equal(Object.keys((room1 as any).ranchBuildingService.serializeBuildings()).length, 3);
  assert.equal(Object.keys((room1 as any).ranchAnimalSimulation.serializeStates()).length, 3);
  assert.equal(Object.keys((room1 as any).ranchLandService.serializePlots()).length, 3);
  assert.equal(Object.keys((room1 as any).livestockService.serializeAnimals()).length, 6);

  // Bob attempts forged non-owner building placement -> REJECTED
  bobSock.sent = [];
  await (room1 as any).handleClientMessage(bobSock, {
    type: 'c:place_ranch_building',
    payload: { type: 'cow_barn', ranchPlotId: cowPlot.id, tileX: cowPlot.bounds.minX + 2, tileY: cowPlot.bounds.minY + 2 },
  });
  const bobRes = bobSock.sent.find((m) => m.type === 's:ranch_building_result');
  assert.ok(bobRes && bobRes.payload.ok === false, 'DO must reject non-owner building placement');

  // Alice successfully builds via DO -> persisted under isolated ranchBuildings
  aliceSock.sent = [];
  const nextCoopSpot = findSuggestedRanchBuildingSpot(
    chickenPlot,
    'chicken_coop',
    (room1 as any).ranchBuildingService.getBuildingsByPlot(chickenPlot.id),
    (tx, ty) => map.isWalkable(tx, ty)
  )!;
  await (room1 as any).handleClientMessage(aliceSock, {
    type: 'c:place_ranch_building',
    payload: {
      type: 'chicken_coop',
      ranchPlotId: chickenPlot.id,
      tileX: nextCoopSpot.tileX,
      tileY: nextCoopSpot.tileY,
    },
  });
  const aliceBuildRes = aliceSock.sent.find((m) => m.type === 's:ranch_building_result');
  assert.ok(aliceBuildRes?.payload?.ok, `Alice DO build should succeed: ${aliceBuildRes?.payload?.message}`);

  // Reboot persistence check (new GameRoomDO reading same storage)
  const doState2 = createMockDOState(storage);
  const room2 = new GameRoomDO(doState2 as any, env);
  await doState2.drain();
  assert.equal(Object.keys((room2 as any).ranchBuildingService.serializeBuildings()).length, 4);
  assert.equal(Object.keys((room2 as any).ranchAnimalSimulation.serializeStates()).length, 3);
  assert.equal(Object.keys((room2 as any).ranchLandService.serializePlots()).length, 3);
  assert.equal(Object.keys((room2 as any).livestockService.serializeAnimals()).length, 6);
  console.log('✓ 5. GameRoomDO isolated keys, non-owner rejection & reboot persistence verified');

  // -------------------------------------------------------------------------
  // 6. Express WS End-to-End Parity + Reconnect Persistence
  // -------------------------------------------------------------------------
  const expressStorage = new MockStorage();
  await expressStorage.put('ranchPlotOwners', {
    [cowPlot.id]: {
      plotId: cowPlot.id,
      plotType: 'cow_pasture',
      ownerId: 'ws_owner',
      ownerName: 'U Mya',
      purchasedAt: 1000,
      purchasePrice: 3500,
      status: 'owned',
    },
  });
  const srv = await createServer({
    port: 0,
    saveStorageAdapter: expressStorage,
    tokenVerifier: async (token: string) => ({
      valid: true,
      claims: {
        uid: token,
        sub: token,
        iss: 'https://securetoken.google.com/demo-test',
        aud: 'demo-test',
        auth_time: Math.floor(Date.now() / 1000) - 60,
        iat: Math.floor(Date.now() / 1000) - 60,
        exp: Math.floor(Date.now() / 1000) + 3600,
        email: `${token}@test.local`,
        email_verified: true,
        name: token === 'ws_owner' ? 'U Mya' : 'Visitor',
      },
    }),
    economySeedResolver: async () => ({
      ok: true,
      gold: 8000,
      inventorySlots: [],
      ownedClothing: [],
      source: 'test_seed' as any,
    }),
  });
  const addr = srv.server.address() as { port: number };
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;
  const client = await connectWs(wsUrl);
  const visitor = await connectWs(wsUrl);
  try {
    client.ws.send(JSON.stringify({
      type: 'c:auth_join',
      payload: { idToken: 'ws_owner', profile: { name: 'U Mya', gender: 'male', positionX: 69, positionY: -12 } },
    }));
    const roomState = await client.waitFor('s:room_state');
    assert.ok('ranchBuildings' in roomState.payload, 'Express WS s:room_state must expose ranchBuildings');
    assert.ok('ranchAnimalStates' in roomState.payload, 'Express WS s:room_state must expose ranchAnimalStates');

    // Buy a cow (Step 87), build a Cow Barn (Step 88), assign the cow -> animal spawns in simulation!
    client.ws.send(JSON.stringify({
      type: 'c:buy_ranch_animal',
      payload: { txId: 'ws_cow_88', animalType: 'cow', ranchPlotId: cowPlot.id, gender: 'female' },
    }));
    const buyEvt = await client.waitFor('s:ranch_animal_purchase_result');
    assert.equal(buyEvt.payload.ok, true);
    const cowId = buyEvt.payload.animal.animalId;

    const spot = findSuggestedRanchBuildingSpot(cowPlot, 'cow_barn', [], (tx, ty) => map.isWalkable(tx, ty))!;
    client.ws.send(JSON.stringify({
      type: 'c:place_ranch_building',
      payload: { type: 'cow_barn', ranchPlotId: cowPlot.id, tileX: spot.tileX, tileY: spot.tileY },
    }));
    const buildEvt = await client.waitFor('s:ranch_building_result');
    assert.equal(buildEvt.payload.ok, true);
    const barnId = buildEvt.payload.building.buildingId;

    client.ws.send(JSON.stringify({
      type: 'c:assign_ranch_animal',
      payload: { animalId: cowId, buildingId: barnId },
    }));
    const assignEvt = await client.waitFor('s:ranch_animal_assign_result');
    assert.equal(assignEvt.payload.ok, true);
    assert.equal(assignEvt.payload.animal.assignedBuildingId, barnId);

    // Non-owner visitor rejected
    visitor.ws.send(JSON.stringify({
      type: 'c:auth_join',
      payload: { idToken: 'ws_visitor', profile: { name: 'Visitor', gender: 'female', positionX: 69, positionY: -12 } },
    }));
    await visitor.waitFor('s:room_state');
    visitor.ws.send(JSON.stringify({
      type: 'c:remove_ranch_building',
      payload: { buildingId: barnId },
    }));
    const visRm = await visitor.waitFor('s:ranch_building_result');
    assert.equal(visRm.payload.ok, false);

    // Reconnect and confirm persistence of Cow Barn + assigned Cow
    client.ws.close();
    const client2 = await connectWs(wsUrl);
    try {
      client2.ws.send(JSON.stringify({
        type: 'c:auth_join',
        payload: { idToken: 'ws_owner', profile: { name: 'U Mya', gender: 'male', positionX: 69, positionY: -12 } },
      }));
      const rejoin = await client2.waitFor('s:room_state');
      assert.ok(rejoin.payload.ranchBuildings[barnId], 'Cow Barn must persist across reconnect');
      assert.equal(rejoin.payload.ranchAnimals[cowId].assignedBuildingId, barnId, 'Cow assignment must persist');
    } finally {
      client2.ws.close();
    }
  } finally {
    client.ws.close();
    visitor.ws.close();
    await new Promise<void>((r) => srv.server.close(() => r()));
  }
  console.log('✓ 6. Express WS end-to-end parity, non-owner rejection & reconnect persistence verified');
  console.log('ALL STEP 88 VERIFICATION TESTS PASSED (6/6)');
  process.exit(0);
}

main().catch((err) => {
  console.error('STEP 88 VERIFICATION FAILED:', err);
  process.exit(1);
});
