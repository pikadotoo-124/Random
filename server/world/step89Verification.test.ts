/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createServer } from '../../server';
import { ITEMS } from '../../src/game/constants';
import {
  computeGrowthStageFromProgress,
  LIVESTOCK_BREEDING_RUNTIME_CONFIG,
  RANCH_BREEDING_STORAGE_KEY,
  RANCH_CARE_MAX_HUNGER_LEVEL,
  RANCH_CARE_STATE_STORAGE_KEY,
} from '../../src/game/data/LivestockBreedingConfig';
import { LIVESTOCK_ECONOMY_CONFIG } from '../../src/game/data/LivestockEconomy';
import { RANCH_PLOTS } from '../../src/game/data/RanchPlots';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import { computeWorldClockSnapshot } from '../../src/game/systems/WorldClockShared';
import { GameRoomDO } from '../cloudflare/GameRoomDO';
import { MAX_INVENTORY_SLOTS } from '../economy/inventoryAuthority';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import { LivestockCareService } from '../ranch/livestockCareService';
import { LivestockService } from '../ranch/livestockService';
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
    id: { toString: () => 'step89-test-room' },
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

function totalFeedCount(slots: any[], itemId: string): number {
  return slots
    .filter((s) => s && s.item === itemId)
    .reduce((acc, s) => acc + (s.quantity || 0), 0);
}

async function seedOwnedPlotAndAnimals() {
  const chickenPlot = RANCH_PLOTS.find((p) => p.plotType === 'chicken_coop')!;
  const cowPlot = RANCH_PLOTS.find((p) => p.plotType === 'cow_pasture')!;
  const pigPlot = RANCH_PLOTS.find((p) => p.plotType === 'pig_pen')!;
  assert.ok(chickenPlot && cowPlot && pigPlot, 'All 3 ranch plot types must exist');

  const ledger = new FarmPlotServerLedger();
  const land = new RanchLandService();
  const livestock = new LivestockService();
  const care = new LivestockCareService();

  ledger.hydrateFromStorage({}, { ownerA: 25000, ownerB: 25000 }, { ownerA: [], ownerB: [] }, {}, {});
  await land.purchasePlotAtomic({
    plotId: chickenPlot.id,
    buyerUid: 'ownerA',
    buyerName: 'Alice',
    farmLedger: ledger,
  });
  await land.purchasePlotAtomic({
    plotId: cowPlot.id,
    buyerUid: 'ownerA',
    buyerName: 'Alice',
    farmLedger: ledger,
  });
  await land.purchasePlotAtomic({
    plotId: pigPlot.id,
    buyerUid: 'ownerA',
    buyerName: 'Alice',
    farmLedger: ledger,
  });

  const cMale = await livestock.purchaseAnimalAtomic({
    animalType: 'chicken',
    ranchPlotId: chickenPlot.id,
    requestedGender: 'male',
    buyerUid: 'ownerA',
    buyerName: 'Alice',
    farmLedger: ledger,
    ranchLandService: land,
  });
  const cFemale = await livestock.purchaseAnimalAtomic({
    animalType: 'chicken',
    ranchPlotId: chickenPlot.id,
    requestedGender: 'female',
    buyerUid: 'ownerA',
    buyerName: 'Alice',
    farmLedger: ledger,
    ranchLandService: land,
  });
  const cowMale = await livestock.purchaseAnimalAtomic({
    animalType: 'cow',
    ranchPlotId: cowPlot.id,
    requestedGender: 'male',
    buyerUid: 'ownerA',
    buyerName: 'Alice',
    farmLedger: ledger,
    ranchLandService: land,
  });
  const cowFemale = await livestock.purchaseAnimalAtomic({
    animalType: 'cow',
    ranchPlotId: cowPlot.id,
    requestedGender: 'female',
    buyerUid: 'ownerA',
    buyerName: 'Alice',
    farmLedger: ledger,
    ranchLandService: land,
  });
  const pigMale = await livestock.purchaseAnimalAtomic({
    animalType: 'pig',
    ranchPlotId: pigPlot.id,
    requestedGender: 'male',
    buyerUid: 'ownerA',
    buyerName: 'Alice',
    farmLedger: ledger,
    ranchLandService: land,
  });
  const pigFemale = await livestock.purchaseAnimalAtomic({
    animalType: 'pig',
    ranchPlotId: pigPlot.id,
    requestedGender: 'female',
    buyerUid: 'ownerA',
    buyerName: 'Alice',
    farmLedger: ledger,
    ranchLandService: land,
  });

  assert.ok(cMale.ok && cFemale.ok && cowMale.ok && cowFemale.ok && pigMale.ok && pigFemale.ok);
  return {
    chickenPlot,
    cowPlot,
    pigPlot,
    ledger,
    land,
    livestock,
    care,
    animals: {
      cMale: cMale.animal!,
      cFemale: cFemale.animal!,
      cowMale: cowMale.animal!,
      cowFemale: cowFemale.animal!,
      pigMale: pigMale.animal!,
      pigFemale: pigFemale.animal!,
    },
  };
}

async function runTests() {
  let passed = 0;

  // TEST 1: Config parity & Save Version 2 untouched
  {
    assert.equal(CURRENT_SAVE_VERSION, 2);
    assert.equal(ITEMS.chicken_feed.buyPrice, 10);
    assert.equal(ITEMS.pig_feed.buyPrice, 60);
    assert.equal(ITEMS.cow_feed.buyPrice, 85);
    assert.equal(LIVESTOCK_BREEDING_RUNTIME_CONFIG.chicken.feedPrice, 10);
    assert.equal(LIVESTOCK_BREEDING_RUNTIME_CONFIG.pig.feedPrice, 60);
    assert.equal(LIVESTOCK_BREEDING_RUNTIME_CONFIG.cow.feedPrice, 85);
    assert.equal(LIVESTOCK_BREEDING_RUNTIME_CONFIG.chicken.gestationGameDays, 1);
    assert.equal(LIVESTOCK_BREEDING_RUNTIME_CONFIG.cow.gestationGameDays, 2);
    assert.equal(LIVESTOCK_BREEDING_RUNTIME_CONFIG.pig.gestationGameDays, 3);
    assert.equal(LIVESTOCK_BREEDING_RUNTIME_CONFIG.chicken.autoDieWhenUnfed, false);
    assert.equal(LIVESTOCK_BREEDING_RUNTIME_CONFIG.pig.autoDieWhenUnfed, false);
    assert.equal(LIVESTOCK_BREEDING_RUNTIME_CONFIG.cow.autoDieWhenUnfed, false);
    assert.equal(RANCH_BREEDING_STORAGE_KEY, 'ranchBreedingJobs_v1');
    assert.equal(RANCH_CARE_STATE_STORAGE_KEY, 'ranchCareState_v1');
    assert.equal(computeGrowthStageFromProgress(0), 'baby');
    assert.equal(computeGrowthStageFromProgress(39), 'baby');
    assert.equal(computeGrowthStageFromProgress(40), 'juvenile');
    assert.equal(computeGrowthStageFromProgress(99.9), 'juvenile');
    assert.equal(computeGrowthStageFromProgress(100), 'adult');
    passed++;
    console.log('✅ Test 1: Config parity, prices, gestation & Save v2 intact');
  }

  // TEST 2: Feed Shop purchases, validation, stack/slot limit & rollback
  {
    const ledger = new FarmPlotServerLedger();
    const care = new LivestockCareService();
    ledger.hydrateFromStorage({}, { u1: 500, poor: 5 }, { u1: [], poor: [] }, {}, {});

    // Invalid item / quantity
    const badItem = await care.buyFeedAtomic({ itemId: 'diamond_feed', quantity: 1, buyerUid: 'u1', farmLedger: ledger });
    assert.equal(badItem.ok, false);
    assert.equal(badItem.code, 'INVALID_FEED_ITEM');

    const badQty = await care.buyFeedAtomic({ itemId: 'chicken_feed', quantity: 0, buyerUid: 'u1', farmLedger: ledger });
    assert.equal(badQty.ok, false);
    assert.equal(badQty.code, 'INVALID_QUANTITY');

    // Insufficient Gold
    const poorBuy = await care.buyFeedAtomic({ itemId: 'chicken_feed', quantity: 1, buyerUid: 'poor', farmLedger: ledger });
    assert.equal(poorBuy.ok, false);
    assert.equal(ledger.getPlayerGold('poor'), 5);

    // Valid purchase + txId idempotency
    const buy1 = await care.buyFeedAtomic({
      txId: 'tx_buy_1',
      itemId: 'chicken_feed',
      quantity: 5,
      buyerUid: 'u1',
      farmLedger: ledger,
    });
    assert.equal(buy1.ok, true);
    assert.equal(ledger.getPlayerGold('u1'), 450);
    assert.equal(totalFeedCount(ledger.getPlayerInventory('u1'), 'chicken_feed'), 5);

    const buyDup = await care.buyFeedAtomic({
      txId: 'tx_buy_1',
      itemId: 'chicken_feed',
      quantity: 5,
      buyerUid: 'u1',
      farmLedger: ledger,
    });
    assert.equal(buyDup.ok, true);
    assert.equal(buyDup.deduplicated, true);
    assert.equal(ledger.getPlayerGold('u1'), 450);
    assert.equal(totalFeedCount(ledger.getPlayerInventory('u1'), 'chicken_feed'), 5);

    // Persist failure rollback
    const failBuy = await care.buyFeedAtomic({
      txId: 'tx_buy_fail',
      itemId: 'cow_feed',
      quantity: 2,
      buyerUid: 'u1',
      farmLedger: ledger,
      persistEconomy: async () => {
        throw new Error('disk full');
      },
    });
    assert.equal(failBuy.ok, false);
    assert.equal(ledger.getPlayerGold('u1'), 450);
    assert.equal(totalFeedCount(ledger.getPlayerInventory('u1'), 'cow_feed'), 0);

    // Inventory full capacity rejection
    const fullSlots = Array.from({ length: MAX_INVENTORY_SLOTS }, () => ({ item: 'wood', quantity: 1 }));
    const fullLedger = new FarmPlotServerLedger();
    fullLedger.hydrateFromStorage({}, { fullUser: 5000 }, { fullUser: fullSlots }, {}, {});
    const fullBuy = await care.buyFeedAtomic({
      itemId: 'chicken_feed',
      quantity: 1,
      buyerUid: 'fullUser',
      farmLedger: fullLedger,
    });
    assert.equal(fullBuy.ok, false);
    assert.equal(fullLedger.getPlayerGold('fullUser'), 5000);
    passed++;
    console.log('✅ Test 2: Feed Shop atomic purchases, idempotency, capacity & rollback');
  }

  // TEST 3: Inventory-only feeding (NEVER auto-Gold), skip already-fed, non-owner & batch feed
  {
    const ctx = await seedOwnedPlotAndAnimals();
    const goldBeforeFeed = ctx.ledger.getPlayerGold('ownerA');

    // Feeding without feed in inventory MUST fail and NEVER deduct Gold
    const noFeedRes = await ctx.care.feedAnimalsAtomic({
      txId: 'f_none',
      actorUid: 'ownerA',
      animalIds: [ctx.animals.cMale.animalId],
      currentGameDay: 100,
      nowMs: 1_000_000,
      farmLedger: ctx.ledger,
      livestockService: ctx.livestock,
      ranchLandService: ctx.land,
    });
    assert.equal(noFeedRes.ok, false);
    assert.equal(ctx.ledger.getPlayerGold('ownerA'), goldBeforeFeed);

    // Buy 5 chicken feed
    await ctx.care.buyFeedAtomic({
      itemId: 'chicken_feed',
      quantity: 5,
      buyerUid: 'ownerA',
      farmLedger: ctx.ledger,
    });
    const goldAfterBuy = ctx.ledger.getPlayerGold('ownerA');

    // Non-owner rejection
    const stealFeed = await ctx.care.feedAnimalsAtomic({
      actorUid: 'ownerB',
      animalIds: [ctx.animals.cMale.animalId],
      currentGameDay: 100,
      nowMs: 1_000_000,
      farmLedger: ctx.ledger,
      livestockService: ctx.livestock,
      ranchLandService: ctx.land,
    });
    assert.equal(stealFeed.ok, false);
    assert.equal(stealFeed.code, 'NOT_ANIMAL_OWNER');

    // Feed 1 chicken
    const feed1 = await ctx.care.feedAnimalsAtomic({
      txId: 'tx_feed_one',
      actorUid: 'ownerA',
      animalIds: [ctx.animals.cMale.animalId],
      currentGameDay: 100,
      nowMs: 1_000_000,
      farmLedger: ctx.ledger,
      livestockService: ctx.livestock,
      ranchLandService: ctx.land,
    });
    assert.equal(feed1.ok, true);
    assert.deepEqual(feed1.fedAnimalIds, [ctx.animals.cMale.animalId]);
    assert.equal(totalFeedCount(ctx.ledger.getPlayerInventory('ownerA'), 'chicken_feed'), 4);
    assert.equal(ctx.ledger.getPlayerGold('ownerA'), goldAfterBuy);

    // Idempotent replay does NOT double-consume
    const feedDup = await ctx.care.feedAnimalsAtomic({
      txId: 'tx_feed_one',
      actorUid: 'ownerA',
      animalIds: [ctx.animals.cMale.animalId],
      currentGameDay: 100,
      nowMs: 1_000_000,
      farmLedger: ctx.ledger,
      livestockService: ctx.livestock,
      ranchLandService: ctx.land,
    });
    assert.equal(feedDup.ok, true);
    assert.equal(feedDup.deduplicated, true);
    assert.equal(totalFeedCount(ctx.ledger.getPlayerInventory('ownerA'), 'chicken_feed'), 4);

    // Batch feed plot skips already-fed male and feeds ONLY female
    const batch = await ctx.care.feedAnimalsAtomic({
      txId: 'tx_batch_1',
      actorUid: 'ownerA',
      ranchPlotId: ctx.chickenPlot.id,
      currentGameDay: 100,
      nowMs: 1_000_500,
      farmLedger: ctx.ledger,
      livestockService: ctx.livestock,
      ranchLandService: ctx.land,
    });
    assert.equal(batch.ok, true);
    assert.deepEqual(batch.fedAnimalIds, [ctx.animals.cFemale.animalId]);
    assert.deepEqual(batch.skippedAnimalIds, [ctx.animals.cMale.animalId]);
    assert.equal(totalFeedCount(ctx.ledger.getPlayerInventory('ownerA'), 'chicken_feed'), 3);

    // Re-feeding plot on same day returns ALREADY_FED_TODAY
    const again = await ctx.care.feedAnimalsAtomic({
      actorUid: 'ownerA',
      ranchPlotId: ctx.chickenPlot.id,
      currentGameDay: 100,
      nowMs: 1_001_000,
      farmLedger: ctx.ledger,
      livestockService: ctx.livestock,
      ranchLandService: ctx.land,
    });
    assert.equal(again.ok, false);
    assert.equal(again.code, 'ALREADY_FED_TODAY');
    assert.equal(totalFeedCount(ctx.ledger.getPlayerInventory('ownerA'), 'chicken_feed'), 3);
    passed++;
    console.log('✅ Test 3: Inventory-only feeding, no auto-Gold, batch skip & idempotency');
  }

  // TEST 4: Game-Day growth progression, offline multi-day catch-up & No-Death Policy
  {
    const ctx = await seedOwnedPlotAndAnimals();
    const startDay = 500;
    // Initialize care tracking at Day 500
    ctx.care.processGameDayAdvance({
      currentGameDay: startDay,
      nowMs: 1000,
      livestockService: ctx.livestock,
    });

    await ctx.care.buyFeedAtomic({ itemId: 'chicken_feed', quantity: 20, buyerUid: 'ownerA', farmLedger: ctx.ledger });

    // Feed chicken every day until adult (at most 3 days)
    for (let d = 0; d < 4; d++) {
      const day = startDay + d;
      ctx.care.processGameDayAdvance({
        currentGameDay: day,
        nowMs: 1000 + d * 1000,
        livestockService: ctx.livestock,
      });
      await ctx.care.feedAnimalsAtomic({
        actorUid: 'ownerA',
        animalIds: [ctx.animals.cMale.animalId],
        currentGameDay: day,
        nowMs: 1000 + d * 1000,
        farmLedger: ctx.ledger,
        livestockService: ctx.livestock,
        ranchLandService: ctx.land,
      });
      // Re-processing same day must NOT change progress
      const dupTick = ctx.care.processGameDayAdvance({
        currentGameDay: day,
        nowMs: 1000 + d * 1000,
        livestockService: ctx.livestock,
      });
      assert.equal(dupTick.changed, false);
    }

    const grownChicken = ctx.livestock.getAnimal(ctx.animals.cMale.animalId)!;
    assert.equal(grownChicken.growthStage, 'adult');
    assert.equal(grownChicken.growthProgress, 100);
    assert.equal(grownChicken.healthStatus, 'healthy');

    // Offline catch-up for UNFED cow: 10 days pass without feeding -> NO DEATH, hungry cap = 3, growth paused!
    ctx.care.processGameDayAdvance({
      currentGameDay: startDay + 10,
      nowMs: 99999,
      livestockService: ctx.livestock,
    });
    const unfedCow = ctx.livestock.getAnimal(ctx.animals.cowMale.animalId)!;
    assert.ok(unfedCow && !unfedCow.sold && unfedCow.status === 'owned', 'Unfed animal must NEVER die or be deleted');
    assert.equal(unfedCow.healthStatus, 'hungry');
    assert.equal(unfedCow.hungerLevel, RANCH_CARE_MAX_HUNGER_LEVEL);
    assert.equal(unfedCow.growthStage, 'baby');
    assert.equal(unfedCow.growthProgress, 0);

    // Feeding immediately restores healthStatus = 'healthy' and hungerLevel = 0
    await ctx.care.buyFeedAtomic({ itemId: 'cow_feed', quantity: 2, buyerUid: 'ownerA', farmLedger: ctx.ledger });
    const heal = await ctx.care.feedAnimalsAtomic({
      actorUid: 'ownerA',
      animalIds: [ctx.animals.cowMale.animalId],
      currentGameDay: startDay + 10,
      nowMs: 100000,
      farmLedger: ctx.ledger,
      livestockService: ctx.livestock,
      ranchLandService: ctx.land,
    });
    assert.equal(heal.ok, true);
    const healedCow = ctx.livestock.getAnimal(ctx.animals.cowMale.animalId)!;
    assert.equal(healedCow.healthStatus, 'healthy');
    assert.equal(healedCow.hungerLevel, 0);
    passed++;
    console.log('✅ Test 4: Game-Day growth, idempotent offline catch-up & No-Death Policy');
  }

  // TEST 5: Breeding eligibility, fees, gestation, cooldown, offspring creation & capacity waiting
  {
    const ctx = await seedOwnedPlotAndAnimals();
    const day = 800;

    // Make chicken pair & cow pair & pig pair adults, fed on day 800 (and leave cFemale unfed first to test check)
    const setAdult = (id: string, fed: boolean) => {
      const a = ctx.livestock.getAnimal(id)!;
      ctx.livestock.replaceAnimalRecord({
        ...a,
        growthStage: 'adult',
        growthProgress: 100,
        ageGameDays: 5,
        isFedToday: fed,
        lastFedDay: fed ? day : null,
        hungerLevel: fed ? 0 : 1,
        healthStatus: fed ? 'healthy' : 'hungry',
        lastGrowthProcessedDay: day,
      });
    };
    setAdult(ctx.animals.cMale.animalId, true);
    setAdult(ctx.animals.cFemale.animalId, false); // unfed!
    setAdult(ctx.animals.cowMale.animalId, true);
    setAdult(ctx.animals.cowFemale.animalId, true);
    setAdult(ctx.animals.pigMale.animalId, true);
    setAdult(ctx.animals.pigFemale.animalId, true);

    // Unfed parent rejected
    const unfedBreed = await ctx.care.startBreedingAtomic({
      actorUid: 'ownerA',
      actorName: 'Alice',
      maleAnimalId: ctx.animals.cMale.animalId,
      femaleAnimalId: ctx.animals.cFemale.animalId,
      currentGameDay: day,
      nowMs: 1000,
      farmLedger: ctx.ledger,
      livestockService: ctx.livestock,
      ranchLandService: ctx.land,
    });
    assert.equal(unfedBreed.ok, false);
    assert.equal(unfedBreed.code, 'FEMALE_NOT_ELIGIBLE');

    // Species mismatch rejected
    const mixBreed = await ctx.care.startBreedingAtomic({
      actorUid: 'ownerA',
      actorName: 'Alice',
      maleAnimalId: ctx.animals.cMale.animalId,
      femaleAnimalId: ctx.animals.cowFemale.animalId,
      currentGameDay: day,
      nowMs: 1000,
      farmLedger: ctx.ledger,
      livestockService: ctx.livestock,
      ranchLandService: ctx.land,
    });
    assert.equal(mixBreed.ok, false);
    assert.equal(mixBreed.code, 'SPECIES_MISMATCH');

    // Feed cFemale so chicken pair is eligible
    setAdult(ctx.animals.cFemale.animalId, true);
    const goldBefore = ctx.ledger.getPlayerGold('ownerA');
    const cBreed = await ctx.care.startBreedingAtomic({
      txId: 'tx_c_breed',
      actorUid: 'ownerA',
      actorName: 'Alice',
      maleAnimalId: ctx.animals.cMale.animalId,
      femaleAnimalId: ctx.animals.cFemale.animalId,
      currentGameDay: day,
      nowMs: 2000,
      farmLedger: ctx.ledger,
      livestockService: ctx.livestock,
      ranchLandService: ctx.land,
    });
    assert.equal(cBreed.ok, true);
    assert.equal(cBreed.job!.offspringKind, 'chick');
    assert.equal(cBreed.job!.dueGameDay, day + 1);
    assert.equal(ctx.ledger.getPlayerGold('ownerA'), goldBefore - 50);

    // Duplicate breeding while active rejected
    const dupActive = await ctx.care.startBreedingAtomic({
      actorUid: 'ownerA',
      actorName: 'Alice',
      maleAnimalId: ctx.animals.cMale.animalId,
      femaleAnimalId: ctx.animals.cFemale.animalId,
      currentGameDay: day,
      nowMs: 2500,
      farmLedger: ctx.ledger,
      livestockService: ctx.livestock,
      ranchLandService: ctx.land,
    });
    assert.equal(dupActive.ok, false);

    // Advance 1 Game Day -> Chick is born with parentIds linked & parents enter 4-day cooldown!
    const birthDay = ctx.care.processGameDayAdvance({
      currentGameDay: day + 1,
      nowMs: 3000,
      livestockService: ctx.livestock,
    });
    assert.equal(birthDay.bornOffspring.length, 1);
    const chick = birthDay.bornOffspring[0];
    assert.equal(chick.isOffspring, true);
    assert.equal(chick.growthStage, 'baby');
    assert.deepEqual(chick.breedingStatus.parentIds, [
      ctx.animals.cMale.animalId,
      ctx.animals.cFemale.animalId,
    ]);
    assert.equal(ctx.livestock.getAnimal(ctx.animals.cMale.animalId)!.breedingStatus.cooldownUntilDay, day + 1 + 4);

    // Cooldown prevents immediate re-breeding
    setAdult(ctx.animals.cMale.animalId, true);
    setAdult(ctx.animals.cFemale.animalId, true);
    const cdRes = await ctx.care.startBreedingAtomic({
      actorUid: 'ownerA',
      actorName: 'Alice',
      maleAnimalId: ctx.animals.cMale.animalId,
      femaleAnimalId: ctx.animals.cFemale.animalId,
      currentGameDay: day + 2,
      nowMs: 4000,
      farmLedger: ctx.ledger,
      livestockService: ctx.livestock,
      ranchLandService: ctx.land,
    });
    assert.equal(cdRes.ok, false);
    assert.equal(cdRes.code, 'MALE_NOT_ELIGIBLE');

    // Capacity safety: Re-feed pig pair on day+1, breed them, fill pig plot to maxPerPlot -> waits in `waiting_capacity`
    const pigBreedDay = day + 1;
    const setAdultOnDay = (id: string, targetDay: number) => {
      const a = ctx.livestock.getAnimal(id)!;
      ctx.livestock.replaceAnimalRecord({
        ...a,
        growthStage: 'adult',
        growthProgress: 100,
        ageGameDays: 5,
        isFedToday: true,
        lastFedDay: targetDay,
        hungerLevel: 0,
        healthStatus: 'healthy',
        lastGrowthProcessedDay: targetDay,
      });
    };
    setAdultOnDay(ctx.animals.pigMale.animalId, pigBreedDay);
    setAdultOnDay(ctx.animals.pigFemale.animalId, pigBreedDay);
    const pigMax = LIVESTOCK_ECONOMY_CONFIG.pig.maxPerPlot;
    const pBreed = await ctx.care.startBreedingAtomic({
      actorUid: 'ownerA',
      actorName: 'Alice',
      maleAnimalId: ctx.animals.pigMale.animalId,
      femaleAnimalId: ctx.animals.pigFemale.animalId,
      currentGameDay: pigBreedDay,
      nowMs: 5000,
      farmLedger: ctx.ledger,
      livestockService: ctx.livestock,
      ranchLandService: ctx.land,
    });
    assert.equal(pBreed.ok, true);
    assert.equal(pBreed.job!.dueGameDay, pigBreedDay + 3);

    // Directly fill remaining pig slots to simulate full plot at birth time
    let currentPigs = ctx.livestock.getAnimalsByPlot(ctx.pigPlot.id, 'pig').length;
    const fillerIds: string[] = [];
    while (currentPigs < pigMax) {
      const fid = ctx.livestock.createUniqueAnimalId('pig');
      fillerIds.push(fid);
      ctx.livestock.replaceAnimalRecord({
        ...ctx.animals.pigMale,
        animalId: fid,
        activeBreedingJobId: null,
      });
      currentPigs++;
    }
    const waitBirth = ctx.care.processGameDayAdvance({
      currentGameDay: pigBreedDay + 3,
      nowMs: 6000,
      livestockService: ctx.livestock,
    });
    assert.equal(waitBirth.bornOffspring.length, 0);
    assert.ok(waitBirth.waitingCapacityJobIds.includes(pBreed.job!.jobId));
    assert.equal(ctx.care.serializeBreedingJobs()[pBreed.job!.jobId].status, 'waiting_capacity');

    // Free 1 slot -> Piglet is born safely without exceeding capacity!
    ctx.livestock.removeAnimalById(fillerIds[0]);
    const freedBirth = ctx.care.processGameDayAdvance({
      currentGameDay: pigBreedDay + 4,
      nowMs: 7000,
      livestockService: ctx.livestock,
    });
    assert.equal(freedBirth.bornOffspring.length, 1);
    assert.equal(freedBirth.bornOffspring[0].animalType, 'pig');
    assert.equal(ctx.care.serializeBreedingJobs()[pBreed.job!.jobId].status, 'completed');
    passed++;
    console.log('✅ Test 5: Breeding rules, fees, cooldown, offspring lineage & waiting_capacity');
  }

  // TEST 6: Cloudflare GameRoomDO WebSocket integration & isolated persistence keys
  {
    const storage = new MockStorage();
    const doState = createMockDOState(storage);
    const chickenPlot = RANCH_PLOTS.find((p) => p.plotType === 'chicken_coop')!;
    const room = new GameRoomDO(doState as any, {} as any);
    await doState.drain();

    const sockA = new MockSocket();
    const sockB = new MockSocket();
    (room as any).sockets.set(sockA, 'alice');
    (room as any).sockets.set(sockB, 'bob');
    (room as any).players.set('alice', { playerId: 'alice', playerName: 'Alice', positionX: 10, positionY: 10 });
    (room as any).players.set('bob', { playerId: 'bob', playerName: 'Bob', positionX: 12, positionY: 10 });
    (room as any).farmLedger.hydrateFromStorage(
      {},
      { alice: 10000, bob: 10000 },
      { alice: [], bob: [] },
      {},
      {}
    );

    // Buy plot + male & female chickens via DO handlers
    await (room as any).handleClientMessage(sockA, {
      type: 'c:buy_ranch_plot',
      payload: { txId: 'p1', plotId: chickenPlot.id },
    });
    await (room as any).handleClientMessage(sockA, {
      type: 'c:buy_ranch_animal',
      payload: { txId: 'a1', animalType: 'chicken', ranchPlotId: chickenPlot.id, gender: 'male' },
    });
    await (room as any).handleClientMessage(sockA, {
      type: 'c:buy_ranch_animal',
      payload: { txId: 'a2', animalType: 'chicken', ranchPlotId: chickenPlot.id, gender: 'female' },
    });

    // Buy feed via DO WS handler
    await (room as any).handleClientMessage(sockA, {
      type: 'c:buy_ranch_feed',
      payload: { txId: 'bf1', itemId: 'chicken_feed', quantity: 5 },
    });
    const buyMsg = sockA.sent.find((m) => m.type === 's:ranch_feed_purchase_result');
    assert.equal(buyMsg?.payload?.ok, true);
    assert.equal(totalFeedCount(buyMsg.payload.inventorySlots, 'chicken_feed'), 5);

    // Non-owner Bob cannot feed Alice's plot
    await (room as any).handleClientMessage(sockB, {
      type: 'c:feed_ranch_animals',
      payload: { txId: 'bob_feed', ranchPlotId: chickenPlot.id },
    });
    const bobFeed = sockB.sent.find((m) => m.type === 's:ranch_feed_result');
    assert.equal(bobFeed?.payload?.ok, false);
    assert.equal(bobFeed?.payload?.code, 'NOT_PLOT_OWNER');

    // Alice batch-feeds her plot
    await (room as any).handleClientMessage(sockA, {
      type: 'c:feed_ranch_animals',
      payload: { txId: 'alice_feed', ranchPlotId: chickenPlot.id },
    });
    const aliceFeed = sockA.sent.find((m) => m.type === 's:ranch_feed_result');
    assert.equal(aliceFeed?.payload?.ok, true);
    assert.equal(aliceFeed.payload.fedAnimalIds.length, 2);
    assert.equal(totalFeedCount(aliceFeed.payload.inventorySlots, 'chicken_feed'), 3);

    // Make chickens adults so Alice can breed via DO handler
    const nowDay = computeWorldClockSnapshot(Date.now()).dayNumber;
    const allAnimals = (room as any).livestockService.getAllOwnedAnimals();
    const [m, f] = allAnimals;
    for (const a of [m, f]) {
      (room as any).livestockService.replaceAnimalRecord({
        ...a,
        growthStage: 'adult',
        growthProgress: 100,
        isFedToday: true,
        lastFedDay: nowDay,
        hungerLevel: 0,
        healthStatus: 'healthy',
        lastGrowthProcessedDay: nowDay,
      });
    }
    await (room as any).handleClientMessage(sockA, {
      type: 'c:start_ranch_breeding',
      payload: { txId: 'br1', maleAnimalId: m.animalId, femaleAnimalId: f.animalId },
    });
    const brMsg = sockA.sent.find((m) => m.type === 's:ranch_breeding_result');
    assert.equal(brMsg?.payload?.ok, true);
    assert.ok(storage.map.has(RANCH_BREEDING_STORAGE_KEY), 'Breeding jobs persisted under isolated v1 key');
    assert.ok(storage.map.has(RANCH_CARE_STATE_STORAGE_KEY), 'Care state persisted under isolated v1 key');

    // Restart / Reconnect hydration preserves breeding job & animal care state
    const room2 = new GameRoomDO(createMockDOState(storage) as any, {} as any);
    await new Promise((r) => setTimeout(r, 30));
    const rehydratedJobs = (room2 as any).livestockCareService.serializeBreedingJobs();
    assert.equal(Object.keys(rehydratedJobs).length, 1);
    assert.equal(rehydratedJobs[brMsg.payload.job.jobId].status, 'gestating');
    passed++;
    console.log('✅ Test 6: GameRoomDO WS parity, non-owner rejection & isolated v1 persistence');
  }

  // TEST 7: Express server.ts WS smoke parity (c:buy_ranch_feed)
  {
    const srv = await createServer({
      port: 0,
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
          email: `${token}@example.test`,
          email_verified: true,
          name: 'Tester',
        },
      }),
      economySeedResolver: async () => ({
        ok: true,
        gold: 500,
        inventorySlots: [],
        ownedClothing: [],
        source: 'test_seed' as any,
      }),
    });
    const addr = srv.server.address() as any;
    const client = await connectWs(`ws://127.0.0.1:${addr.port}/ws`);
    try {
      client.ws.send(
        JSON.stringify({
          type: 'c:auth_join',
          payload: {
            idToken: 'step89_tester',
            profile: { name: 'Tester', gender: 'male', positionX: 10, positionY: 10, coins: 500 },
          },
        })
      );
      const roomState = await client.waitFor('s:room_state');
      assert.ok(roomState.payload.ranchBreedingJobs !== undefined);
      assert.ok(roomState.payload.ranchCareState !== undefined);

      client.ws.send(
        JSON.stringify({
          type: 'c:buy_ranch_feed',
          payload: { txId: 'srv_f1', itemId: 'chicken_feed', quantity: 2 },
        })
      );
      const buyRes = await client.waitFor('s:ranch_feed_purchase_result');
      assert.equal(buyRes.payload.ok, true);
      assert.equal(totalFeedCount(buyRes.payload.inventorySlots, 'chicken_feed'), 2);
      passed++;
      console.log('✅ Test 7: Express server.ts WS parity (room_state + buy_ranch_feed)');
    } finally {
      client.ws.close();
      await new Promise<void>((res) => srv.server.close(() => res()));
    }
  }

  console.log(`\n🎉 Step 89 Verification PASSED: ${passed}/7 suites`);
  process.exit(0);
}

runTests().catch((err) => {
  console.error('❌ Step 89 Verification FAILED:', err);
  process.exit(1);
});
