/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createServer } from '../../server';
import { ITEMS } from '../../src/game/constants';
import { LIVESTOCK_ECONOMY_CONFIG } from '../../src/game/data/LivestockEconomy';
import {
  computeRanchEconomySummary,
  RANCH_ECONOMY_LEDGER_KEY,
  RANCH_PRODUCT_STORAGE_CAPACITY,
  RANCH_PRODUCT_STORAGE_KEY,
  RANCH_PRODUCT_SPECS,
} from '../../src/game/data/RanchEconomyConfig';
import { RANCH_PLOTS } from '../../src/game/data/RanchPlots';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import { computeWorldClockSnapshot } from '../../src/game/systems/WorldClockShared';
import type {
  InventorySlot,
  RanchAnimalRecord,
  RanchBuildingRecord,
} from '../../src/game/types';
import { GameRoomDO } from '../cloudflare/GameRoomDO';
import { MAX_INVENTORY_SLOTS } from '../economy/inventoryAuthority';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import { LivestockCareService } from '../ranch/livestockCareService';
import { LivestockService } from '../ranch/livestockService';
import { RanchBuildingService } from '../ranch/ranchBuildingService';
import { RanchEconomyService } from '../ranch/ranchEconomyService';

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
      throw new Error(`Simulated storage error on ${k}`);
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
    id: { toString: () => 'step90-test-room' },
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

function connectWs(
  url: string
): Promise<{
  ws: WebSocket;
  msgs: any[];
  waitFor: (type: string, pred?: (m: any) => boolean) => Promise<any>;
}> {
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
            const timer = setTimeout(() => rej(new Error(`Timeout waiting for ${type}`)), 5000);
            listeners.push({
              type,
              pred,
              fn: (m) => {
                clearTimeout(timer);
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

function makeAnimal(overrides: Partial<RanchAnimalRecord> & Pick<RanchAnimalRecord, 'animalId' | 'animalType' | 'gender' | 'ownerId' | 'ranchPlotId'>): RanchAnimalRecord {
  return {
    ownerName: 'Tester',
    purchasePrice: LIVESTOCK_ECONOMY_CONFIG[overrides.animalType].purchasePrice,
    purchasedAt: 1000,
    status: 'owned',
    growthStage: 'adult',
    ageGameDays: 10,
    growthProgress: 100,
    isOffspring: false,
    breedingStatus: {
      eligible: false,
      cooldownUntilDay: 0,
      lastBredDay: null,
      totalOffspring: 0,
      parentIds: [],
    },
    productionStatus: {
      active: false,
      pausedReason: null,
      storedProductCount: 0,
      lastProducedDay: null,
    },
    healthStatus: 'healthy',
    isFedToday: true,
    lastFedDay: 10,
    lastFedAt: 1000,
    hungerLevel: 0,
    lastGrowthProcessedDay: 10,
    targetGrowthDays: 3,
    activeBreedingJobId: null,
    assignedBuildingId: null,
    sold: false,
    soldCategory: null,
    soldAt: null,
    ...overrides,
  };
}

function makeBuilding(overrides: Partial<RanchBuildingRecord> & Pick<RanchBuildingRecord, 'buildingId' | 'type' | 'ownerId' | 'ranchPlotId'>): RanchBuildingRecord {
  return {
    ownerName: 'Tester',
    tileX: 60,
    tileY: -24,
    width: 4,
    height: 3,
    doorTileX: 62,
    doorTileY: -21,
    capacity: 12,
    placedAt: 1000,
    updatedAt: 1000,
    ...overrides,
  };
}

async function runTest(name: string, fn: () => Promise<void> | void) {
  await fn();
  console.log(`  PASS: ${name}`);
}

async function main() {
  console.log('=== Step 90 Verification: Animal Products, Collection & Ranch Economy ===');

  const chickenPlot = RANCH_PLOTS.find((p) => p.plotType === 'chicken_coop')!;
  const cowPlot = RANCH_PLOTS.find((p) => p.plotType === 'cow_pasture')!;
  const pigPlot = RANCH_PLOTS.find((p) => p.plotType === 'pig_pen')!;
  const uidA = 'user_ranch_alpha';
  const uidB = 'user_ranch_beta';

  // 1. Config & Save V2 integrity
  await runTest('1. Config links directly to Step 87 LivestockEconomy & Save Version 2 intact', () => {
    assert.equal(CURRENT_SAVE_VERSION, 2);
    assert.equal(ITEMS.egg.sellPrice, 25);
    assert.equal(ITEMS.milk.sellPrice, 150);
    assert.equal(ITEMS.egg.maxStack, 99);
    assert.equal(ITEMS.milk.maxStack, 99);
    assert.equal(RANCH_PRODUCT_SPECS.egg.sellPrice, LIVESTOCK_ECONOMY_CONFIG.chicken.dailyProduction.unitPrice);
    assert.equal(RANCH_PRODUCT_SPECS.milk.sellPrice, LIVESTOCK_ECONOMY_CONFIG.cow.dailyProduction.unitPrice);
    assert.equal(RANCH_PRODUCT_STORAGE_CAPACITY.chicken_coop, 120);
    assert.equal(RANCH_PRODUCT_STORAGE_CAPACITY.cow_barn, 90);
    assert.equal(RANCH_PRODUCT_STORAGE_CAPACITY.pig_pen, 0);
  });

  // 2. Production eligibility rules (Adult Female Chicken/Cow only; Male/Baby/Juvenile/Pig excluded)
  await runTest('2. Only fed adult female Chickens & Cows produce; males, babies, juveniles & pigs excluded', () => {
    const ls = new LivestockService();
    const bs = new RanchBuildingService();
    const care = new LivestockCareService();
    const econ = new RanchEconomyService();

    const coop = makeBuilding({ buildingId: 'coop_1', type: 'chicken_coop', ownerId: uidA, ranchPlotId: chickenPlot.id });
    const barn = makeBuilding({ buildingId: 'barn_1', type: 'cow_barn', ownerId: uidA, ranchPlotId: cowPlot.id });
    const pen = makeBuilding({ buildingId: 'pen_1', type: 'pig_pen', ownerId: uidA, ranchPlotId: pigPlot.id });
    bs.hydrateFromStorage({ coop_1: coop, barn_1: barn, pen_1: pen });

    ls.hydrateFromStorage({
      hen_ok: makeAnimal({ animalId: 'hen_ok', animalType: 'chicken', gender: 'female', ownerId: uidA, ranchPlotId: chickenPlot.id, assignedBuildingId: 'coop_1', lastFedDay: 10 }),
      rooster: makeAnimal({ animalId: 'rooster', animalType: 'chicken', gender: 'male', ownerId: uidA, ranchPlotId: chickenPlot.id, assignedBuildingId: 'coop_1', lastFedDay: 10 }),
      chick: makeAnimal({ animalId: 'chick', animalType: 'chicken', gender: 'female', growthStage: 'baby', growthProgress: 0, ownerId: uidA, ranchPlotId: chickenPlot.id, assignedBuildingId: 'coop_1', lastFedDay: 10 }),
      juv_hen: makeAnimal({ animalId: 'juv_hen', animalType: 'chicken', gender: 'female', growthStage: 'juvenile', growthProgress: 60, ownerId: uidA, ranchPlotId: chickenPlot.id, assignedBuildingId: 'coop_1', lastFedDay: 10 }),
      unassigned_hen: makeAnimal({ animalId: 'unassigned_hen', animalType: 'chicken', gender: 'female', ownerId: uidA, ranchPlotId: chickenPlot.id, assignedBuildingId: null, lastFedDay: 10 }),
      cow_ok: makeAnimal({ animalId: 'cow_ok', animalType: 'cow', gender: 'female', ownerId: uidA, ranchPlotId: cowPlot.id, assignedBuildingId: 'barn_1', lastFedDay: 10 }),
      bull: makeAnimal({ animalId: 'bull', animalType: 'cow', gender: 'male', ownerId: uidA, ranchPlotId: cowPlot.id, assignedBuildingId: 'barn_1', lastFedDay: 10 }),
      sow: makeAnimal({ animalId: 'sow', animalType: 'pig', gender: 'female', ownerId: uidA, ranchPlotId: pigPlot.id, assignedBuildingId: 'pen_1', lastFedDay: 10 }),
    });

    const day11 = care.processGameDayAdvance({
      currentGameDay: 11,
      nowMs: 2000,
      livestockService: ls,
      ranchBuildingService: bs,
      ranchEconomyService: econ,
    });

    assert.ok(day11.eggsProducedToday >= 1 && day11.eggsProducedToday <= 2, `Expected 1..2 eggs, got ${day11.eggsProducedToday}`);
    assert.ok(day11.milkProducedToday >= 2 && day11.milkProducedToday <= 3, `Expected 2..3 milk, got ${day11.milkProducedToday}`);
    assert.equal(econ.getBuildingStorage('coop_1')?.pendingCount, day11.eggsProducedToday);
    assert.equal(econ.getBuildingStorage('barn_1')?.pendingCount, day11.milkProducedToday);
    assert.equal(econ.getBuildingStorage('pen_1'), undefined);

    // Re-running day 11 MUST NOT double-produce
    const dup = care.processGameDayAdvance({
      currentGameDay: 11,
      nowMs: 3000,
      livestockService: ls,
      ranchBuildingService: bs,
      ranchEconomyService: econ,
    });
    assert.equal(dup.eggsProducedToday, 0);
    assert.equal(dup.milkProducedToday, 0);
    assert.equal(econ.getBuildingStorage('coop_1')?.pendingCount, day11.eggsProducedToday);

    // Unfed day 12 MUST pause production with NO retroactive catch-up
    const day12 = care.processGameDayAdvance({
      currentGameDay: 12,
      nowMs: 4000,
      livestockService: ls,
      ranchBuildingService: bs,
      ranchEconomyService: econ,
    });
    assert.equal(day12.eggsProducedToday, 0);
    assert.equal(day12.milkProducedToday, 0);
    assert.equal(ls.getAnimal('hen_ok')?.productionStatus.pausedReason, 'unfed');
  });

  // 3. Storage cap safety, partial collection, idempotency, owner auth
  await runTest('3. Storage cap holds overflow safely; partial collection leaves remainder; owner & txId enforced', async () => {
    const bs = new RanchBuildingService();
    const econ = new RanchEconomyService();
    const ledger = new FarmPlotServerLedger();
    const coop = makeBuilding({ buildingId: 'coop_cap', type: 'chicken_coop', ownerId: uidA, ranchPlotId: chickenPlot.id });
    bs.hydrateFromStorage({ coop_cap: coop });

    // Fill storage past cap (120) -> holds at 120 without deleting/auto-selling
    const r1 = econ.recordProduction({ building: coop, animalId: 'h1', animalType: 'chicken', amount: 118, gameDay: 10, nowMs: 1000 });
    const r2 = econ.recordProduction({ building: coop, animalId: 'h2', animalType: 'chicken', amount: 5, gameDay: 11, nowMs: 2000 });
    assert.equal(r1.stored, 118);
    assert.equal(r2.stored, 2);
    assert.equal(r2.cappedOverflow, 3);
    assert.equal(econ.getBuildingStorage('coop_cap')?.pendingCount, 120);

    // Fill player inventory so only 4 eggs fit across MAX_INVENTORY_SLOTS
    const fullSlots: InventorySlot[] = [];
    for (let i = 0; i < MAX_INVENTORY_SLOTS - 1; i++) {
      fullSlots.push({ item: 'wood', quantity: 50 });
    }
    fullSlots.push({ item: 'egg', quantity: 95 }); // 4 remaining capacity
    ledger.hydrateFromStorage({}, { [uidA]: 1000, [uidB]: 1000 }, { [uidA]: fullSlots, [uidB]: [] }, {}, {});

    // Non-owner blocked
    const denied = await econ.collectProductsAtomic({
      actorUid: uidB,
      buildingId: 'coop_cap',
      currentGameDay: 11,
      nowMs: 2500,
      txId: 'col_deny',
      ranchBuildingService: bs,
      economyLedger: ledger,
      persistAll: async () => {},
    });
    assert.equal(denied.ok, false);
    assert.equal(denied.code, 'NOT_OWNER');

    // Partial collection deposits 4, leaves 116 safely in coop
    const col = await econ.collectProductsAtomic({
      actorUid: uidA,
      buildingId: 'coop_cap',
      currentGameDay: 11,
      nowMs: 3000,
      txId: 'col_partial_1',
      ranchBuildingService: bs,
      economyLedger: ledger,
      persistAll: async () => {},
    });
    assert.equal(col.ok, true);
    assert.equal(col.partial, true);
    assert.equal(col.collectedQty, 4);
    assert.equal(col.remainingPending, 116);

    // Duplicate txId does NOT double-deposit
    const colDup = await econ.collectProductsAtomic({
      actorUid: uidA,
      buildingId: 'coop_cap',
      currentGameDay: 11,
      nowMs: 3100,
      txId: 'col_partial_1',
      ranchBuildingService: bs,
      economyLedger: ledger,
      persistAll: async () => {},
    });
    assert.equal(colDup.ok, true);
    assert.equal(colDup.deduplicated, true);
    assert.equal(econ.getBuildingStorage('coop_cap')?.pendingCount, 116);
  });

  // 4. Product selling (inventory & storage) + rollback on persist failure + live animal selling guards
  await runTest('4. Server-authoritative product sales, rollback on error & single-sale live animal lock', async () => {
    const bs = new RanchBuildingService();
    const ls = new LivestockService();
    const care = new LivestockCareService();
    const econ = new RanchEconomyService();
    const ledger = new FarmPlotServerLedger();

    const coop = makeBuilding({ buildingId: 'coop_s', type: 'chicken_coop', ownerId: uidA, ranchPlotId: chickenPlot.id });
    bs.hydrateFromStorage({ coop_s: coop });
    econ.recordProduction({ building: coop, animalId: 'h1', animalType: 'chicken', amount: 10, gameDay: 10, nowMs: 1000 });
    ledger.hydrateFromStorage({}, { [uidA]: 500, [uidB]: 500 }, { [uidA]: [{ item: 'egg', quantity: 6 }, { item: 'milk', quantity: 2 }], [uidB]: [] }, {}, {});

    // Persist failure MUST roll back gold, inventory, and ledger
    const failSale = await econ.sellProductsAtomic({
      actorUid: uidA,
      productId: 'egg',
      source: 'inventory',
      quantity: 2,
      currentGameDay: 10,
      nowMs: 1500,
      txId: 'psale_fail',
      ranchBuildingService: bs,
      economyLedger: ledger,
      persistAll: async () => {
        throw new Error('disk full');
      },
    });
    assert.equal(failSale.ok, false);
    assert.equal(ledger.getPlayerGold(uidA), 500);
    assert.equal(ledger.getPlayerInventory(uidA).find((s) => s.item === 'egg')?.quantity, 6);

    // Sell 4 eggs from inventory (4 * 25 = 100G)
    const eggSale = await econ.sellProductsAtomic({
      actorUid: uidA,
      productId: 'egg',
      source: 'inventory',
      quantity: 4,
      currentGameDay: 10,
      nowMs: 1600,
      txId: 'psale_egg_4',
      ranchBuildingService: bs,
      economyLedger: ledger,
      persistAll: async () => {},
    });
    assert.equal(eggSale.ok, true);
    assert.equal(eggSale.goldEarned, 100);
    assert.equal(ledger.getPlayerGold(uidA), 600);

    // Sell all milk from inventory (2 * 150 = 300G)
    const milkSale = await econ.sellProductsAtomic({
      actorUid: uidA,
      productId: 'milk',
      source: 'inventory',
      sellAll: true,
      currentGameDay: 10,
      nowMs: 1700,
      txId: 'psale_milk_all',
      ranchBuildingService: bs,
      economyLedger: ledger,
      persistAll: async () => {},
    });
    assert.equal(milkSale.ok, true);
    assert.equal(milkSale.goldEarned, 300);
    assert.equal(ledger.getPlayerGold(uidA), 900);

    // Sell storage directly (10 eggs * 25 = 250G)
    const storeSale = await econ.sellProductsAtomic({
      actorUid: uidA,
      productId: 'egg',
      source: 'storage',
      buildingId: 'coop_s',
      sellAll: true,
      currentGameDay: 10,
      nowMs: 1800,
      txId: 'psale_store',
      ranchBuildingService: bs,
      economyLedger: ledger,
      persistAll: async () => {},
    });
    assert.equal(storeSale.ok, true);
    assert.equal(storeSale.goldEarned, 250);
    assert.equal(econ.getBuildingStorage('coop_s')?.pendingCount, 0);
    assert.equal(ledger.getPlayerGold(uidA), 1150);

    // Live adult animal selling guards
    ls.hydrateFromStorage({
      baby_pig: makeAnimal({ animalId: 'baby_pig', animalType: 'pig', gender: 'male', growthStage: 'baby', ownerId: uidA, ranchPlotId: pigPlot.id }),
      breeding_cow: makeAnimal({ animalId: 'breeding_cow', animalType: 'cow', gender: 'female', growthStage: 'adult', activeBreedingJobId: 'job_1', ownerId: uidA, ranchPlotId: cowPlot.id }),
      adult_pig: makeAnimal({ animalId: 'adult_pig', animalType: 'pig', gender: 'male', growthStage: 'adult', ownerId: uidA, ranchPlotId: pigPlot.id }),
    });
    care.hydrateFromStorage(
      {
        job_1: {
          jobId: 'job_1',
          animalType: 'cow',
          ownerId: uidA,
          ownerName: 'Tester',
          ranchPlotId: cowPlot.id,
          maleAnimalId: 'bull_x',
          femaleAnimalId: 'breeding_cow',
          offspringKind: 'calf',
          offspringLabel: 'Calf',
          startedAtMs: 1000,
          startedGameDay: 10,
          dueGameDay: 17,
          gestationDays: 7,
          breedingCost: 500,
          status: 'gestating',
        },
      },
      { schemaVersion: 1, lastProcessedGameDay: 10, updatedAt: 1000 }
    );

    const babySell = await econ.sellLiveAnimalAtomic({
      actorUid: uidA,
      animalId: 'baby_pig',
      currentGameDay: 10,
      nowMs: 2000,
      txId: 'as_baby',
      livestockService: ls,
      livestockCareService: care,
      economyLedger: ledger,
      persistAll: async () => {},
    });
    assert.equal(babySell.ok, false);
    assert.equal(babySell.code, 'NOT_ADULT');

    const breedSell = await econ.sellLiveAnimalAtomic({
      actorUid: uidA,
      animalId: 'breeding_cow',
      currentGameDay: 10,
      nowMs: 2100,
      txId: 'as_breed',
      livestockService: ls,
      livestockCareService: care,
      economyLedger: ledger,
      persistAll: async () => {},
    });
    assert.equal(breedSell.ok, false);
    assert.equal(breedSell.code, 'ACTIVE_BREEDING_LOCK');

    const nonOwnerSell = await econ.sellLiveAnimalAtomic({
      actorUid: uidB,
      animalId: 'adult_pig',
      currentGameDay: 10,
      nowMs: 2200,
      txId: 'as_unauth',
      livestockService: ls,
      livestockCareService: care,
      economyLedger: ledger,
      persistAll: async () => {},
    });
    assert.equal(nonOwnerSell.ok, false);
    assert.equal(nonOwnerSell.code, 'NOT_OWNER');

    // Valid adult pig sale -> 6,000G, marked sold, single-sale guarded
    const pigSell = await econ.sellLiveAnimalAtomic({
      actorUid: uidA,
      animalId: 'adult_pig',
      currentGameDay: 10,
      nowMs: 2300,
      txId: 'as_pig_1',
      livestockService: ls,
      livestockCareService: care,
      economyLedger: ledger,
      persistAll: async () => {},
    });
    assert.equal(pigSell.ok, true);
    assert.equal(pigSell.goldEarned, 6000);
    assert.equal(ls.getAnimal('adult_pig')?.sold, true);
    assert.equal(ls.getAnimal('adult_pig')?.soldCategory, 'live_animal_sale');
    assert.equal(ls.getAnimal('adult_pig')?.assignedBuildingId, null);

    // Second sale attempt with different txId MUST fail
    const pigSellAgain = await econ.sellLiveAnimalAtomic({
      actorUid: uidA,
      animalId: 'adult_pig',
      currentGameDay: 10,
      nowMs: 2400,
      txId: 'as_pig_2',
      livestockService: ls,
      livestockCareService: care,
      economyLedger: ledger,
      persistAll: async () => {},
    });
    assert.equal(pigSellAgain.ok, false);
    assert.equal(pigSellAgain.code, 'ALREADY_SOLD');

    // Economy summary math check (exact Net Profit formula, Animal Purchase Cost separate)
    econ.recordFeedPurchase({ ownerId: uidA, feedItemId: 'chicken_feed', quantity: 10, goldPaid: 100, gameDay: 10, nowMs: 2500 });
    econ.recordAnimalPurchase({ ownerId: uidA, animalType: 'pig', animalId: 'adult_pig', goldPaid: 2000, gameDay: 10, nowMs: 2550 });
    const summary = computeRanchEconomySummary({
      ledger: econ.getPlayerLedger(uidA),
      productStorage: econ.serializeProductStorage(),
      ownerId: uidA,
      currentGameDay: 10,
      window: 'all',
    });
    assert.equal(summary.productSaleGold, 650); // 100 + 300 + 250
    assert.equal(summary.liveAnimalSaleGold, 6000);
    assert.equal(summary.totalRevenue, 6650);
    assert.equal(summary.feedPurchaseGold, 100);
    assert.equal(summary.netProfit, 6550); // 6650 - 100 (NO animal purchase double-subtraction!)
    assert.equal(summary.animalPurchaseGold, 2000);
  });

  // 5. Persistence & Rehydration
  await runTest('5. Storage & Economy Ledger rehydrate cleanly with versioned keys', () => {
    const econ1 = new RanchEconomyService();
    const coop = makeBuilding({ buildingId: 'coop_p', type: 'chicken_coop', ownerId: uidA, ranchPlotId: chickenPlot.id });
    econ1.recordProduction({ building: coop, animalId: 'h1', animalType: 'chicken', amount: 7, gameDay: 5, nowMs: 1000 });
    econ1.recordFeedPurchase({ ownerId: uidA, feedItemId: 'chicken_feed', quantity: 3, goldPaid: 30, gameDay: 5, nowMs: 1100 });

    const serializedStorage = econ1.serializeProductStorage();
    const serializedLedgers = econ1.serializeEconomyLedgers();

    const econ2 = new RanchEconomyService();
    econ2.hydrateFromStorage(serializedStorage, serializedLedgers);
    assert.equal(econ2.getBuildingStorage('coop_p')?.pendingCount, 7);
    assert.equal(econ2.getPlayerLedger(uidA).totals.feedPurchaseGold, 30);
    assert.equal(econ2.getPlayerLedger(uidA).transactions.length, 2);
  });

  // 6. Cloudflare GameRoomDO parity & private ledger isolation
  await runTest('6. GameRoomDO supports collect/sell/live_sale and isolates private economy ledgers', async () => {
    const storage = new MockStorage();
    const coop = makeBuilding({ buildingId: 'do_coop', type: 'chicken_coop', ownerId: uidA, ranchPlotId: chickenPlot.id });
    const nowDay = computeWorldClockSnapshot(Date.now()).dayNumber;
    const hen = makeAnimal({ animalId: 'do_hen', animalType: 'chicken', gender: 'female', ownerId: uidA, ranchPlotId: chickenPlot.id, assignedBuildingId: 'do_coop', lastFedDay: nowDay, lastGrowthProcessedDay: nowDay });
    await storage.put('ranchPlotOwners', { [chickenPlot.id]: { plotId: chickenPlot.id, ownerId: uidA, ownerName: 'Alpha', purchasedAt: 1000, purchasePrice: 5000, status: 'owned' } });
    await storage.put('ranchBuildings', { do_coop: coop });
    await storage.put('ranchAnimals', { do_hen: hen });
    await storage.put('playerGoldBalances', { [uidA]: 1000, [uidB]: 1000 });
    await storage.put('playerInventories', { [uidA]: [], [uidB]: [] });
    await storage.put(RANCH_PRODUCT_STORAGE_KEY, {
      do_coop: {
        buildingId: 'do_coop',
        ownerId: uidA,
        ranchPlotId: chickenPlot.id,
        buildingType: 'chicken_coop',
        productId: 'egg',
        pendingCount: 5,
        capacity: 120,
        lastProducedDay: 1,
        totalProduced: 5,
        totalCollected: 0,
        updatedAt: 1000,
      },
    });
    await storage.put(RANCH_ECONOMY_LEDGER_KEY, {
      [uidA]: {
        ownerId: uidA,
        schemaVersion: 1,
        totals: { eggsProduced: 5, milkProduced: 0, eggsCollected: 0, milkCollected: 0, productSaleGold: 0, liveAnimalSaleGold: 0, feedPurchaseGold: 40, animalPurchaseGold: 500 },
        transactions: [],
        updatedAt: 1000,
      },
    });

    const state = createMockDOState(storage);
    const room = new GameRoomDO(state as any, {} as any);
    await state.drain();

    const sockA = new MockSocket();
    const sockB = new MockSocket();
    (room as any).sockets.set(sockA, uidA);
    (room as any).sockets.set(sockB, uidB);
    (room as any).players.set(uidA, { id: uidA, playerName: 'Alpha' });
    (room as any).players.set(uidB, { id: uidB, playerName: 'Beta' });

    await (room as any).handleClientMessage(sockA, { type: 'c:collect_ranch_products', payload: { txId: 'do_col_1', buildingId: 'do_coop' } });
    const colMsg = sockA.sent.find((m) => m.type === 's:ranch_collect_result');
    assert.equal(colMsg?.payload?.ok, true);
    assert.equal(colMsg?.payload?.collectedQty, 5);

    await (room as any).handleClientMessage(sockA, { type: 'c:sell_ranch_products', payload: { txId: 'do_ps_1', productId: 'egg', source: 'inventory', sellAll: true } });
    const psMsg = sockA.sent.find((m) => m.type === 's:ranch_product_sale_result');
    assert.equal(psMsg?.payload?.ok, true);
    assert.equal(psMsg?.payload?.goldEarned, 125);

    await (room as any).handleClientMessage(sockA, { type: 'c:sell_live_animal', payload: { txId: 'do_as_1', animalId: 'do_hen' } });
    const asMsg = sockA.sent.find((m) => m.type === 's:ranch_animal_sale_result');
    assert.equal(asMsg?.payload?.ok, true);
    assert.equal(asMsg?.payload?.goldEarned, 750);

    // Beta's ledger remains completely separate and zero
    assert.equal((room as any).ranchEconomyService.getPlayerLedger(uidB).totals.productSaleGold, 0);
    assert.equal((room as any).ranchEconomyService.getPlayerLedger(uidB).totals.liveAnimalSaleGold, 0);
  });

  // 7. Express server WebSocket E2E check
  await runTest('7. Express server WebSocket E2E handles collect/sell/live_sale & room_state sync', async () => {
    const storage = new MockStorage();
    const nowDay = computeWorldClockSnapshot(Date.now()).dayNumber;
    const coop = makeBuilding({ buildingId: 'ex_coop', type: 'chicken_coop', ownerId: uidA, ranchPlotId: chickenPlot.id });
    const hen = makeAnimal({ animalId: 'ex_hen', animalType: 'chicken', gender: 'female', ownerId: uidA, ranchPlotId: chickenPlot.id, assignedBuildingId: 'ex_coop', lastFedDay: nowDay, lastGrowthProcessedDay: nowDay });
    await storage.put('ranchPlotOwners', { [chickenPlot.id]: { plotId: chickenPlot.id, ownerId: uidA, ownerName: 'Alpha', purchasedAt: 1000, purchasePrice: 5000, status: 'owned' } });
    await storage.put('ranchBuildings', { ex_coop: coop });
    await storage.put('ranchAnimals', { ex_hen: hen });
    await storage.put('playerGoldBalances', { [uidA]: 1000 });
    await storage.put('playerInventories', { [uidA]: [] });
    await storage.put(RANCH_PRODUCT_STORAGE_KEY, {
      ex_coop: {
        buildingId: 'ex_coop',
        ownerId: uidA,
        ranchPlotId: chickenPlot.id,
        buildingType: 'chicken_coop',
        productId: 'egg',
        pendingCount: 3,
        capacity: 120,
        lastProducedDay: nowDay,
        totalProduced: 3,
        totalCollected: 0,
        updatedAt: 1000,
      },
    });

    const srv = await createServer({
      port: 0,
      saveStorageAdapter: storage,
      tokenVerifier: async (token: string) => ({
        valid: true,
        claims: {
          uid: token === 'tok_a' ? uidA : uidB,
          sub: token === 'tok_a' ? uidA : uidB,
          iss: 'https://securetoken.google.com/demo-test',
          aud: 'demo-test',
          auth_time: Math.floor(Date.now() / 1000) - 60,
          iat: Math.floor(Date.now() / 1000) - 60,
          exp: Math.floor(Date.now() / 1000) + 3600,
          email: `${token}@example.test`,
          email_verified: true,
          name: 'Alpha',
        },
      }),
      economySeedResolver: async (uid: string) => ({
        ok: true,
        gold: uid === uidA ? 1000 : 500,
        inventorySlots: [],
        ownedClothing: [],
        source: 'test_seed' as any,
      }),
    });

    const addr = srv.server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const client = await connectWs(`ws://127.0.0.1:${port}/ws`);

    try {
      client.ws.send(JSON.stringify({
        type: 'c:auth_join',
        payload: {
          idToken: 'tok_a',
          profile: { name: 'Alpha', gender: 'male', positionX: 10, positionY: 10, coins: 1000 },
        },
      }));
      const roomState = await client.waitFor('s:room_state');
      assert.equal(roomState.payload.ranchProductStorage?.ex_coop?.pendingCount, 3);
      assert.ok(roomState.payload.ranchEconomyLedger);

      client.ws.send(JSON.stringify({
        type: 'c:collect_ranch_products',
        payload: { txId: 'ex_col_1', buildingId: 'ex_coop' },
      }));
      const colRes = await client.waitFor('s:ranch_collect_result');
      assert.equal(colRes.payload.ok, true);
      assert.equal(colRes.payload.collectedQty, 3);

      client.ws.send(JSON.stringify({
        type: 'c:sell_ranch_products',
        payload: { txId: 'ex_ps_1', productId: 'egg', source: 'inventory', sellAll: true },
      }));
      const psRes = await client.waitFor('s:ranch_product_sale_result');
      assert.equal(psRes.payload.ok, true);
      assert.equal(psRes.payload.goldEarned, 75);

      client.ws.send(JSON.stringify({
        type: 'c:sell_live_animal',
        payload: { txId: 'ex_as_1', animalId: 'ex_hen' },
      }));
      const asRes = await client.waitFor('s:ranch_animal_sale_result');
      assert.equal(asRes.payload.ok, true);
      assert.equal(asRes.payload.goldEarned, 750);
    } finally {
      client.ws.close();
      await srv.close();
    }
  });

  console.log('ALL STEP 90 TESTS PASSED (7/7)!');
  process.exit(0);
}

main().catch((err) => {
  console.error('STEP 90 TEST FAILED:', err);
  process.exit(1);
});
