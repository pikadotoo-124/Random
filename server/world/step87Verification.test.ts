/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createServer } from '../../server';
import { MAP_CONFIG } from '../../src/game/constants';
import {
  calculateLivestockEconomics,
  canSellAnimalOnce,
  LIVESTOCK_ECONOMY_CONFIG,
  LIVESTOCK_MERCHANTS,
} from '../../src/game/data/LivestockEconomy';
import { getRanchPlotAtTile, RANCH_PLOTS } from '../../src/game/data/RanchPlots';
import {
  NPC_CHARACTER_DESIGN_PRESETS,
  RANCH_MERCHANT_DESIGN_PRESETS,
} from '../../src/game/textures/CharacterArtRenderer';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import { GameRoomDO } from '../cloudflare/GameRoomDO';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import { RanchLandService } from '../ranch/ranchLandService';
import { LivestockService } from '../ranch/livestockService';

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
    id: { toString: () => 'step87-test-room' },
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

function connectWs(url: string): Promise<{ ws: WebSocket; msgs: any[]; waitFor: (type: string) => Promise<any> }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const msgs: any[] = [];
    const listeners = new Map<string, ((m: any) => void)[]>();
    ws.on('message', (data) => {
      const parsed = JSON.parse(String(data));
      msgs.push(parsed);
      const list = listeners.get(parsed.type) || [];
      listeners.delete(parsed.type);
      for (const fn of list) fn(parsed);
    });
    ws.on('open', () => {
      resolve({
        ws,
        msgs,
        waitFor: (type: string) => {
          const hit = msgs.find((m) => m.type === type);
          if (hit) return Promise.resolve(hit);
          return new Promise((res, rej) => {
            const t = setTimeout(() => rej(new Error(`Timed out waiting for ${type}`)), 4000);
            const list = listeners.get(type) || [];
            list.push((m) => {
              clearTimeout(t);
              res(m);
            });
            listeners.set(type, list);
          });
        },
      });
    });
    ws.on('error', reject);
  });
}

async function main() {
  // -------------------------------------------------------------------------
  // 1. Exact 3 Livestock Merchants — distinct identity, open grass, non-blocking
  // -------------------------------------------------------------------------
  const map = new MapSystem();
  assert.equal(LIVESTOCK_MERCHANTS.length, 3, 'Must define exactly 3 Livestock Merchants');
  assert.equal(Object.keys(NPC_CHARACTER_DESIGN_PRESETS).length, 12, 'Must keep all 12 Step 84 town NPCs intact');
  assert.equal(Object.keys(RANCH_MERCHANT_DESIGN_PRESETS).length, 3, 'Must define 3 dedicated Ranch Merchant sprites');

  const seenCoords = new Set<string>();
  const seenTypes = new Set<string>();
  for (const m of LIVESTOCK_MERCHANTS) {
    assert.ok(RANCH_MERCHANT_DESIGN_PRESETS[m.npcKey], `Missing sprite preset for ${m.npcKey}`);
    const key = `${m.tileX},${m.tileY}`;
    assert.ok(!seenCoords.has(key), `Duplicate merchant coordinate ${key}`);
    seenCoords.add(key);
    assert.ok(!seenTypes.has(m.animalType), `Duplicate merchant species ${m.animalType}`);
    seenTypes.add(m.animalType);

    assert.equal(map.getTile(m.tileX, m.tileY), 'grass', `Merchant ${m.id} must stand on grass`);
    assert.equal(map.getRoadTier(m.tileX, m.tileY), 'none', `Merchant ${m.id} must not block a road`);
    assert.ok(!getRanchPlotAtTile(m.tileX, m.tileY), `Merchant ${m.id} must not overlap any Ranch Plot`);
    assert.ok(map.isWalkable(m.tileX, m.tileY + 1), `Tile in front of ${m.id} must be walkable`);
  }
  console.log('✓ 1. All 3 Livestock Merchants verified (distinct sprites, open grass, non-blocking)');

  // -------------------------------------------------------------------------
  // 2. Exact Prices, Configurable Economy & Gross vs Net Calculations
  // -------------------------------------------------------------------------
  assert.equal(LIVESTOCK_ECONOMY_CONFIG.chicken.purchasePrice, 500);
  assert.equal(LIVESTOCK_ECONOMY_CONFIG.pig.purchasePrice, 2000);
  assert.equal(LIVESTOCK_ECONOMY_CONFIG.cow.purchasePrice, 4000);

  assert.equal(LIVESTOCK_ECONOMY_CONFIG.chicken.growthDurationDays.min, 2);
  assert.equal(LIVESTOCK_ECONOMY_CONFIG.chicken.growthDurationDays.max, 3);
  assert.equal(LIVESTOCK_ECONOMY_CONFIG.chicken.dailyProduction.unitPrice, 25);
  assert.equal(LIVESTOCK_ECONOMY_CONFIG.chicken.adultSalePrice, 750);

  assert.equal(LIVESTOCK_ECONOMY_CONFIG.cow.growthDurationDays.min, 5);
  assert.equal(LIVESTOCK_ECONOMY_CONFIG.cow.growthDurationDays.max, 7);
  assert.equal(LIVESTOCK_ECONOMY_CONFIG.cow.dailyProduction.unitPrice, 150);
  assert.equal(LIVESTOCK_ECONOMY_CONFIG.cow.adultSalePrice, 9000);

  assert.equal(LIVESTOCK_ECONOMY_CONFIG.pig.growthDurationDays.min, 14);
  assert.equal(LIVESTOCK_ECONOMY_CONFIG.pig.growthDurationDays.max, 21);
  assert.equal(LIVESTOCK_ECONOMY_CONFIG.pig.dailyProduction.enabled, false);
  assert.equal(LIVESTOCK_ECONOMY_CONFIG.pig.adultSalePrice, 6000);

  for (const kind of ['chicken', 'pig', 'cow'] as const) {
    assert.equal(LIVESTOCK_ECONOMY_CONFIG[kind].feedRequirement.autoDieWhenUnfed, false);
    assert.equal(LIVESTOCK_ECONOMY_CONFIG[kind].feedRequirement.pauseProductionWhenUnfed, true);
    assert.equal(LIVESTOCK_ECONOMY_CONFIG[kind].saleCategory, 'live_animal_sale');
    assert.equal(LIVESTOCK_ECONOMY_CONFIG[kind].futureMeatProductSaleCategory, 'meat_product_sale');
  }

  const chick5 = calculateLivestockEconomics('chicken', 5);
  assert.equal(chick5.totalInvestment, 2500);
  assert.equal(chick5.grossDailyRevenueMin, 125);
  assert.equal(chick5.grossDailyRevenueMax, 250);
  assert.equal(chick5.netDailyRevenueMin, chick5.grossDailyRevenueMin - chick5.dailyFeedCost);
  assert.ok(chick5.breakEvenProductionDaysNet! > chick5.breakEvenProductionDaysGross!);

  const cow3 = calculateLivestockEconomics('cow', 3);
  assert.equal(cow3.totalInvestment, 12000);
  assert.equal(cow3.grossDailyRevenueMin, 900);
  assert.equal(cow3.grossDailyRevenueMax, 1350);
  assert.equal(cow3.netDailyRevenueMax, cow3.grossDailyRevenueMax - cow3.dailyFeedCost);

  const pig1 = calculateLivestockEconomics('pig', 1);
  assert.equal(pig1.totalInvestment, 2000);
  assert.equal(pig1.grossDailyRevenueAvg, 0);
  assert.equal(pig1.adultSaleGrossProfit, 4000);
  assert.equal(pig1.breakEvenProductionDaysGross, null);

  // Single-sale live-vs-meat guard
  assert.equal(
    canSellAnimalOnce({ status: 'owned', sold: false, soldCategory: null, growthStage: 'baby' }, 'live_animal_sale').ok,
    false
  );
  assert.equal(
    canSellAnimalOnce({ status: 'owned', sold: false, soldCategory: null, growthStage: 'adult' }, 'live_animal_sale').ok,
    true
  );
  assert.equal(
    canSellAnimalOnce({ status: 'sold', sold: true, soldCategory: 'live_animal_sale', growthStage: 'adult' }, 'meat_product_sale').ok,
    false
  );
  console.log('✓ 2. Economy config, exact prices, Gross vs Net math, and single-sale guard verified');

  // -------------------------------------------------------------------------
  // 3. Unit Tests for LivestockService (Ownership Gate, Insufficient Gold,
  //    Capacity Limits, Tampered Inputs Ignored, Rollback, Idempotency)
  // -------------------------------------------------------------------------
  const ledger = new FarmPlotServerLedger();
  ledger.hydrateFromStorage({}, { uidA: 10000, uidB: 300 }, {}, {}, {});
  const ranchLand = new RanchLandService();
  const animals = new LivestockService();

  // Buy without owning plot -> rejected
  const noPlotRes = await animals.purchaseAnimalAtomic({
    txId: 'tx_no_plot',
    animalType: 'chicken',
    ranchPlotId: 'ranch_chicken_area',
    buyerUid: 'uidA',
    buyerName: 'Alice',
    farmLedger: ledger,
    ranchLandService: ranchLand,
  });
  assert.equal(noPlotRes.ok, false);
  assert.equal(noPlotRes.code, 'PLOT_NOT_OWNED');
  assert.equal(ledger.getPlayerGold('uidA'), 10000);

  // Alice buys Chicken Ranch Plot (1,800 Gold -> 8,200 left)
  const plotBuy = await ranchLand.purchasePlotAtomic({
    txId: 'plot_chick',
    plotId: 'ranch_chicken_area',
    buyerUid: 'uidA',
    buyerName: 'Alice',
    farmLedger: ledger,
  });
  assert.equal(plotBuy.ok, true);
  assert.equal(ledger.getPlayerGold('uidA'), 8200);

  // Wrong plotType (trying to buy cow for chicken plot) -> rejected
  const wrongType = await animals.purchaseAnimalAtomic({
    txId: 'tx_wrong_type',
    animalType: 'cow',
    ranchPlotId: 'ranch_chicken_area',
    buyerUid: 'uidA',
    buyerName: 'Alice',
    farmLedger: ledger,
    ranchLandService: ranchLand,
  });
  assert.equal(wrongType.ok, false);
  assert.equal(wrongType.code, 'PLOT_TYPE_MISMATCH');

  // Non-owner Bob tries buying on Alice's plot -> rejected with PLOT_NOT_OWNED BEFORE Gold check
  const bobNotOwner = await animals.purchaseAnimalAtomic({
    txId: 'tx_bob',
    animalType: 'chicken',
    ranchPlotId: 'ranch_chicken_area',
    buyerUid: 'uidB',
    buyerName: 'Bob',
    farmLedger: ledger,
    ranchLandService: ranchLand,
  });
  assert.equal(bobNotOwner.ok, false);
  assert.equal(bobNotOwner.code, 'PLOT_NOT_OWNED');

  // Low-Gold owner tries buying -> rejected with INSUFFICIENT_GOLD
  ledger.hydrateFromStorage({}, { uidA: 8200, uidB: 300, uidLow: 250 }, {}, {}, {});
  ranchLand.hydrateFromStorage({
    ...ranchLand.serializePlots(),
    ranch_pig_area: {
      plotId: 'ranch_pig_area',
      plotType: 'pig_pen',
      ownerId: 'uidLow',
      ownerName: 'LowGold',
      purchasedAt: 1000,
      purchasePrice: 2000,
      status: 'owned',
    },
  });
  const lowGoldRes = await animals.purchaseAnimalAtomic({
    txId: 'tx_low_gold',
    animalType: 'pig',
    ranchPlotId: 'ranch_pig_area',
    buyerUid: 'uidLow',
    buyerName: 'LowGold',
    farmLedger: ledger,
    ranchLandService: ranchLand,
  });
  assert.equal(lowGoldRes.ok, false);
  assert.equal(lowGoldRes.code, 'INSUFFICIENT_GOLD');

  // Rollback on persist error -> Gold AND animal rolled back
  const rollbackRes = await animals.purchaseAnimalAtomic({
    txId: 'tx_rollback',
    animalType: 'chicken',
    ranchPlotId: 'ranch_chicken_area',
    buyerUid: 'uidA',
    buyerName: 'Alice',
    farmLedger: ledger,
    ranchLandService: ranchLand,
    persist: async () => {
      throw new Error('Disk failure');
    },
  });
  assert.equal(rollbackRes.ok, false);
  assert.equal(ledger.getPlayerGold('uidA'), 8200, 'Gold must roll back on persist error');
  assert.equal(animals.getAnimalsByOwner('uidA').length, 0, 'No animal must persist on rollback');

  // Valid atomic purchase + idempotent replay
  const okBuy = await animals.purchaseAnimalAtomic({
    txId: 'tx_ok_1',
    animalType: 'chicken',
    ranchPlotId: 'ranch_chicken_area',
    requestedGender: 'female',
    buyerUid: 'uidA',
    buyerName: 'Alice',
    farmLedger: ledger,
    ranchLandService: ranchLand,
  });
  assert.equal(okBuy.ok, true);
  assert.equal(okBuy.animal?.purchasePrice, 500);
  assert.equal(okBuy.animal?.growthStage, 'baby');
  assert.equal(okBuy.animal?.ageGameDays, 0);
  assert.equal(okBuy.animal?.productionStatus.active, false);
  assert.equal(okBuy.animal?.productionStatus.pausedReason, 'growing');
  assert.equal(okBuy.animal?.productionStatus.storedProductCount, 0);
  assert.equal(okBuy.animal?.sold, false);
  assert.equal(okBuy.animal?.soldCategory, null);
  assert.equal(ledger.getPlayerGold('uidA'), 7700);

  const replay = await animals.purchaseAnimalAtomic({
    txId: 'tx_ok_1',
    animalType: 'chicken',
    ranchPlotId: 'ranch_chicken_area',
    buyerUid: 'uidA',
    buyerName: 'Alice',
    farmLedger: ledger,
    ranchLandService: ranchLand,
  });
  assert.equal(replay.ok, true);
  assert.equal(replay.deduplicated, true);
  assert.equal(ledger.getPlayerGold('uidA'), 7700, 'Replay must NOT double-deduct Gold');
  assert.equal(animals.getAnimalsByOwner('uidA').length, 1);

  // Concurrent double-click with DIFFERENT txIds -> only 1 succeeds while in flight
  const [c1, c2] = await Promise.all([
    animals.purchaseAnimalAtomic({
      txId: 'tx_race_1',
      animalType: 'chicken',
      ranchPlotId: 'ranch_chicken_area',
      buyerUid: 'uidA',
      buyerName: 'Alice',
      farmLedger: ledger,
      ranchLandService: ranchLand,
      persist: async () => {
        await new Promise((r) => setTimeout(r, 30));
      },
    }),
    animals.purchaseAnimalAtomic({
      txId: 'tx_race_2',
      animalType: 'chicken',
      ranchPlotId: 'ranch_chicken_area',
      buyerUid: 'uidA',
      buyerName: 'Alice',
      farmLedger: ledger,
      ranchLandService: ranchLand,
    }),
  ]);
  const raceSuccesses = [c1, c2].filter((r) => r.ok);
  const raceRejected = [c1, c2].filter((r) => !r.ok);
  assert.equal(raceSuccesses.length, 1);
  assert.equal(raceRejected.length, 1);
  assert.equal(raceRejected[0].code, 'PURCHASE_IN_PROGRESS');
  assert.equal(ledger.getPlayerGold('uidA'), 7200);
  console.log('✓ 3. LivestockService security, ownership gate, rollback, idempotency, and race lock verified');

  // -------------------------------------------------------------------------
  // 4. Cloudflare GameRoomDO Parity + Isolated Storage Key + Save V2 Unchanged
  // -------------------------------------------------------------------------
  assert.equal(CURRENT_SAVE_VERSION, 2);
  assert.equal(MAP_CONFIG.MIN_Y, -68);
  assert.equal(RANCH_PLOTS.length, 7);

  const doStorage = new MockStorage();
  await doStorage.put('playerGoldBalances', { uid1: 10000 });
  await doStorage.put('ranchPlotOwners', {
    ranch_pig_area: {
      plotId: 'ranch_pig_area',
      plotType: 'pig_pen',
      ownerId: 'uid1',
      ownerName: 'U Hla',
      purchasedAt: 1000,
      purchasePrice: 2000,
      status: 'owned',
    },
  });
  const doState = createMockDOState(doStorage);
  const room = new GameRoomDO(doState as any, {
    FIREBASE_PROJECT_ID: 'demo-test',
  } as any);
  await doState.drain();

  const sock = new MockSocket();
  (room as any).sockets.set(sock, 'uid1');
  (room as any).players.set('uid1', {
    playerId: 'uid1',
    playerName: 'U Hla',
    gender: 'male',
    positionX: 45,
    positionY: -12,
    facingDirection: 'up',
    movementState: 'idle',
    color: '#fff',
    lastUpdate: Date.now(),
  });

  await (room as any).handleClientMessage(sock, {
    type: 'c:buy_ranch_animal',
    payload: {
      txId: 'do_pig_1',
      animalType: 'pig',
      ranchPlotId: 'ranch_pig_area',
      gender: 'male',
      // Forged fields ignored server-side:
      price: 1,
      ownerId: 'hacker',
      growthStage: 'adult',
    },
  });
  const doRes = sock.sent.find((m) => m.type === 's:ranch_animal_purchase_result');
  assert.ok(doRes?.payload?.ok);
  assert.equal(doRes.payload.animal.ownerId, 'uid1');
  assert.equal(doRes.payload.animal.purchasePrice, 2000);
  assert.equal(doRes.payload.animal.growthStage, 'baby');
  assert.equal(doRes.payload.remainingGold, 8000);

  const savedAnimals = await doStorage.get('ranchAnimals');
  const savedPlots = await doStorage.get('ranchPlotOwners');
  assert.equal(Object.keys(savedAnimals).length, 1);
  assert.equal(savedPlots.ranch_pig_area.ownerId, 'uid1', 'Step 86 ranchPlotOwners must remain untouched');
  console.log('✓ 4. GameRoomDO isolated storage, forged-field protection, and Step 86 preservation verified');

  // -------------------------------------------------------------------------
  // 5. Express WebSocket End-to-End Parity + Reconnect Persistence
  // -------------------------------------------------------------------------
  const expressStorage = new MockStorage();
  await expressStorage.put('ranchPlotOwners', {
    ranch_cow_pasture: {
      plotId: 'ranch_cow_pasture',
      plotType: 'cow_pasture',
      ownerId: 'ws_u1',
      ownerName: 'Maung',
      purchasedAt: 1000,
      purchasePrice: 3500,
      status: 'owned',
    },
  });
  const appInstance = await createServer({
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
        name: 'Maung',
      },
    }),
    economySeedResolver: async () => ({
      ok: true,
      gold: 6000,
      inventorySlots: [],
      ownedClothing: [],
      source: 'test_seed' as any,
    }),
  });
  const addr = appInstance.server.address() as any;
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;

  const client = await connectWs(wsUrl);
  client.ws.send(
    JSON.stringify({
      type: 'c:auth_join',
      payload: {
        idToken: 'ws_u1',
        profile: { name: 'Maung', gender: 'male', positionX: 69, positionY: -12 },
      },
    })
  );
  const joinState = await client.waitFor('s:room_state');
  assert.ok(joinState.payload.ranchAnimals && typeof joinState.payload.ranchAnimals === 'object');
  assert.equal(joinState.payload.ranchPlots.ranch_cow_pasture.ownerId, 'ws_u1');

  client.ws.send(
    JSON.stringify({
      type: 'c:buy_ranch_animal',
      payload: {
        txId: 'ws_cow_1',
        animalType: 'cow',
        ranchPlotId: 'ranch_cow_pasture',
        gender: 'female',
      },
    })
  );
  const buyEvt = await client.waitFor('s:ranch_animal_purchase_result');
  assert.equal(buyEvt.payload.ok, true);
  assert.equal(buyEvt.payload.animal.purchasePrice, 4000);
  assert.equal(buyEvt.payload.remainingGold, 2000);
  const boughtId = buyEvt.payload.animal.animalId;
  client.ws.close();

  // Reconnect and confirm persistence
  const client2 = await connectWs(wsUrl);
  client2.ws.send(
    JSON.stringify({
      type: 'c:auth_join',
      payload: {
        idToken: 'ws_u1',
        profile: { name: 'Maung', gender: 'male', positionX: 69, positionY: -12 },
      },
    })
  );
  const rejoinState = await client2.waitFor('s:room_state');
  assert.ok(rejoinState.payload.ranchAnimals[boughtId], 'Purchased animal must persist across reconnect');
  assert.equal(rejoinState.payload.ranchAnimals[boughtId].growthStage, 'baby');
  client2.ws.close();
  appInstance.server.close();
  console.log('✓ 5. Express WS live purchase, s:room_state sync, and reconnect persistence verified');
  console.log('ALL STEP 87 CHECKS PASSED!');
  process.exit(0);
}

main().catch((err) => {
  console.error('STEP 87 VERIFICATION FAILED:', err);
  process.exit(1);
});
