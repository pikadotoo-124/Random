/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'crypto';
import {
  computeGrowthStageFromProgress,
  getFeedItemForAnimal,
  getFeedUnitPrice,
  isAnimalReadyForBreeding,
  isLivestockFeedItemId,
  LIVESTOCK_BREEDING_RUNTIME_CONFIG,
  RANCH_CARE_MAX_HUNGER_LEVEL,
  RANCH_CARE_SCHEMA_VERSION,
  resolveTargetGrowthDays,
} from '../../src/game/data/LivestockBreedingConfig';
import { getLivestockConfig } from '../../src/game/data/LivestockEconomy';
import { getBuildingTypeForAnimal } from '../../src/game/data/RanchBuildings';
import { getProductSpecForBuilding } from '../../src/game/data/RanchEconomyConfig';
import type {
  InventorySlot,
  LivestockFeedItemId,
  LivestockGender,
  RanchAnimalRecord,
  RanchAnimalsMap,
  RanchBreedingJobRecord,
  RanchBreedingJobsMap,
  RanchCareStateRecord,
  RanchEconomyLedgerMap,
  RanchProductStorageMap,
} from '../../src/game/types';
import type { EconomyPersistPayload, FarmPlotServerLedger } from '../farm/farmPlotService';
import type { LivestockService } from './livestockService';
import type { RanchBuildingService } from './ranchBuildingService';
import type { RanchEconomyService } from './ranchEconomyService';
import type { RanchLandService } from './ranchLandService';

export interface FeedPurchaseResult {
  ok: boolean;
  txId?: string;
  itemId: string;
  quantity: number;
  code?: string;
  message: string;
  remainingGold?: number;
  inventorySlots?: InventorySlot[];
  deduplicated?: boolean;
}

export interface FeedAnimalsResult {
  ok: boolean;
  txId?: string;
  code?: string;
  message: string;
  fedAnimalIds: string[];
  skippedAnimalIds: string[];
  feedConsumed: Partial<Record<LivestockFeedItemId, number>>;
  inventorySlots?: InventorySlot[];
  ranchAnimals?: RanchAnimalsMap;
  currentGameDay: number;
  deduplicated?: boolean;
}

export interface StartBreedingResult {
  ok: boolean;
  txId?: string;
  code?: string;
  message: string;
  job?: RanchBreedingJobRecord;
  remainingGold?: number;
  ranchAnimals?: RanchAnimalsMap;
  ranchBreedingJobs?: RanchBreedingJobsMap;
  deduplicated?: boolean;
}

export interface GameDayAdvanceResult {
  changed: boolean;
  productionChanged: boolean;
  currentGameDay: number;
  grownCount: number;
  hungryCount: number;
  eggsProducedToday: number;
  milkProducedToday: number;
  bornOffspring: RanchAnimalRecord[];
  waitingCapacityJobIds: string[];
  ranchAnimals: RanchAnimalsMap;
  ranchBreedingJobs: RanchBreedingJobsMap;
  ranchCareState: RanchCareStateRecord;
  ranchProductStorage?: RanchProductStorageMap;
  ranchEconomyLedgers?: RanchEconomyLedgerMap;
}

const MAX_TX_CACHE = 400;

function generateBreedingJobId(): string {
  return `brd_${Date.now().toString(36)}_${crypto.randomBytes(5).toString('hex')}`;
}

/**
 * Step 89: Server-authoritative Animal Feeding, Game-Day Growth Progression & Breeding Service.
 *
 * Security & Integrity Guarantees:
 * - Strict owner UID verification on every animal, plot, and breeding pair.
 * - Feed purchases respect server Gold, `maxStack` (99), and inventory capacity (`MAX_INVENTORY_SLOTS`).
 * - Feeding consumes Inventory feed ONLY — NEVER auto-deducts Gold when out of feed.
 * - Idempotent via `txId` cache + in-flight locks (zero double-feeding or duplicate breeding jobs).
 * - Each Game Day is processed strictly once per animal (`lastGrowthProcessedDay`), surviving
 *   reloads, logout/re-login, server restarts, and multi-day offline catch-up.
 * - NO-DEATH POLICY: Unfed animals NEVER die, get deleted, or get force-sold.
 * - Isolated versioned storage keys: `ranchBreedingJobs_v1`, `ranchCareState_v1`.
 */
export class LivestockCareService {
  private breedingJobs = new Map<string, RanchBreedingJobRecord>();
  private careState: RanchCareStateRecord = {
    schemaVersion: RANCH_CARE_SCHEMA_VERSION,
    lastProcessedGameDay: 0,
    updatedAt: 0,
  };
  private inFlightUsers = new Set<string>();
  private processedFeedBuyTx = new Map<string, FeedPurchaseResult>();
  private processedFeedTx = new Map<string, FeedAnimalsResult>();
  private processedBreedTx = new Map<string, StartBreedingResult>();

  public hydrateFromStorage(rawJobs: unknown, rawCareState: unknown): void {
    this.breedingJobs.clear();
    if (rawJobs && typeof rawJobs === 'object') {
      for (const [id, rec] of Object.entries(rawJobs as Record<string, any>)) {
        if (!rec || typeof rec !== 'object') continue;
        if (typeof rec.ownerId !== 'string' || !rec.ownerId.trim()) continue;
        if (typeof rec.maleAnimalId !== 'string' || typeof rec.femaleAnimalId !== 'string') continue;
        const animalType = rec.animalType;
        if (animalType !== 'chicken' && animalType !== 'pig' && animalType !== 'cow') continue;
        const jobId = typeof rec.jobId === 'string' && rec.jobId.trim() ? rec.jobId.trim() : id;
        const status =
          rec.status === 'gestating' ||
          rec.status === 'waiting_capacity' ||
          rec.status === 'completed' ||
          rec.status === 'cancelled'
            ? rec.status
            : 'gestating';
        const runtimeSpec = LIVESTOCK_BREEDING_RUNTIME_CONFIG[animalType as 'chicken' | 'pig' | 'cow'];
        this.breedingJobs.set(jobId, {
          jobId,
          ownerId: rec.ownerId.trim(),
          ownerName: typeof rec.ownerName === 'string' ? rec.ownerName : 'Settler',
          ranchPlotId: typeof rec.ranchPlotId === 'string' ? rec.ranchPlotId : '',
          animalType,
          offspringKind:
            rec.offspringKind === 'chick' || rec.offspringKind === 'piglet' || rec.offspringKind === 'calf'
              ? rec.offspringKind
              : runtimeSpec.offspringKind,
          offspringLabel:
            typeof rec.offspringLabel === 'string' && rec.offspringLabel.trim()
              ? rec.offspringLabel.trim()
              : runtimeSpec.offspringLabel,
          maleAnimalId: rec.maleAnimalId,
          femaleAnimalId: rec.femaleAnimalId,
          startedAtMs: typeof rec.startedAtMs === 'number' && Number.isFinite(rec.startedAtMs) ? rec.startedAtMs : 0,
          startedGameDay:
            typeof rec.startedGameDay === 'number' && Number.isFinite(rec.startedGameDay)
              ? Math.floor(rec.startedGameDay)
              : 0,
          dueGameDay:
            typeof rec.dueGameDay === 'number' && Number.isFinite(rec.dueGameDay)
              ? Math.floor(rec.dueGameDay)
              : 0,
          breedingCostPaid:
            typeof rec.breedingCostPaid === 'number' && Number.isFinite(rec.breedingCostPaid)
              ? Math.max(0, Math.round(rec.breedingCostPaid))
              : 0,
          status,
          offspringAnimalId: typeof rec.offspringAnimalId === 'string' ? rec.offspringAnimalId : null,
          completedAtMs: typeof rec.completedAtMs === 'number' ? rec.completedAtMs : null,
          completedGameDay: typeof rec.completedGameDay === 'number' ? Math.floor(rec.completedGameDay) : null,
        });
      }
    }

    if (rawCareState && typeof rawCareState === 'object') {
      const s = rawCareState as Record<string, unknown>;
      this.careState = {
        schemaVersion: RANCH_CARE_SCHEMA_VERSION,
        lastProcessedGameDay:
          typeof s.lastProcessedGameDay === 'number' && Number.isFinite(s.lastProcessedGameDay)
            ? Math.max(0, Math.floor(s.lastProcessedGameDay))
            : 0,
        updatedAt: typeof s.updatedAt === 'number' && Number.isFinite(s.updatedAt) ? Math.round(s.updatedAt) : 0,
      };
    }
  }

  public serializeBreedingJobs(): RanchBreedingJobsMap {
    const out: RanchBreedingJobsMap = {};
    for (const [id, rec] of this.breedingJobs.entries()) {
      out[id] = { ...rec };
    }
    return out;
  }

  public serializeCareState(): RanchCareStateRecord {
    return { ...this.careState };
  }

  public getActiveJobs(): RanchBreedingJobRecord[] {
    const out: RanchBreedingJobRecord[] = [];
    for (const job of this.breedingJobs.values()) {
      if (job.status === 'gestating' || job.status === 'waiting_capacity') {
        out.push({ ...job });
      }
    }
    return out;
  }

  private rememberBounded<T>(map: Map<string, T>, key: string, value: T): void {
    if (map.size >= MAX_TX_CACHE) {
      const first = map.keys().next().value;
      if (first !== undefined) map.delete(first);
    }
    map.set(key, value);
  }

  /**
   * 1. Server-authoritative Feed Shop purchase (`chicken_feed`: 10G, `pig_feed`: 60G, `cow_feed`: 85G)
   */
  public async buyFeedAtomic(params: {
    txId?: unknown;
    itemId: unknown;
    quantity: unknown;
    buyerUid: string;
    farmLedger: FarmPlotServerLedger;
    persistEconomy?: (economy: EconomyPersistPayload) => Promise<void>;
  }): Promise<FeedPurchaseResult> {
    const txId = typeof params.txId === 'string' && params.txId.trim() ? params.txId.trim().slice(0, 80) : undefined;
    const buyerUid = typeof params.buyerUid === 'string' ? params.buyerUid.trim() : '';
    const rawItem = typeof params.itemId === 'string' ? params.itemId.trim() : '';
    const quantity = Math.floor(Number(params.quantity));

    if (!buyerUid) {
      return { ok: false, txId, itemId: rawItem, quantity: 0, code: 'INVALID_PLAYER', message: 'အတည်ပြုချက် မမှန်ကန်ပါ' };
    }
    if (txId) {
      const cached = this.processedFeedBuyTx.get(`${buyerUid}:${txId}`);
      if (cached) {
        return {
          ...cached,
          remainingGold: params.farmLedger.getPlayerGold(buyerUid),
          inventorySlots: params.farmLedger.getPlayerInventory(buyerUid),
          deduplicated: true,
        };
      }
    }
    if (!isLivestockFeedItemId(rawItem)) {
      return { ok: false, txId, itemId: rawItem, quantity: 0, code: 'INVALID_FEED_ITEM', message: 'မှန်ကန်သော တိရစ္ဆာန်အစာ မဟုတ်ပါ' };
    }
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 99) {
      return { ok: false, txId, itemId: rawItem, quantity: 0, code: 'INVALID_QUANTITY', message: 'အရေအတွက်သည် 1 မှ 99 အတွင်း ဖြစ်ရပါမည်' };
    }

    const unitPrice = getFeedUnitPrice(rawItem);
    const res = await params.farmLedger.purchaseStackableItemAtomic({
      uid: buyerUid,
      itemId: rawItem,
      quantity,
      unitPrice,
      persist: params.persistEconomy,
    });

    if (!res.ok) {
      return {
        ok: false,
        txId,
        itemId: rawItem,
        quantity,
        code: res.code,
        message: res.reason || 'အစာဝယ်ယူမှု မအောင်မြင်ပါ',
        remainingGold: res.balance,
        inventorySlots: res.inventorySlots,
      };
    }

    const success: FeedPurchaseResult = {
      ok: true,
      txId,
      itemId: rawItem,
      quantity,
      message: `${rawItem === 'chicken_feed' ? 'ကြက်စာ' : rawItem === 'pig_feed' ? 'ဝက်စာ' : 'နွားစာ'} ×${quantity} ကို 🪙 ${(unitPrice * quantity).toLocaleString()} ဖြင့် ဝယ်ယူပြီးပါပြီ!`,
      remainingGold: res.balance,
      inventorySlots: res.inventorySlots,
    };
    if (txId) this.rememberBounded(this.processedFeedBuyTx, `${buyerUid}:${txId}`, success);
    return success;
  }

  /**
   * 2. Feed single animal or batch-feed all unfed owned animals in a plot/building.
   * - NEVER auto-deducts Gold! Consumes exact inventory feed items atomically.
   * - Skips animals already fed on `currentGameDay`.
   */
  public async feedAnimalsAtomic(params: {
    txId?: unknown;
    actorUid: string;
    animalIds?: unknown;
    ranchPlotId?: unknown;
    buildingId?: unknown;
    currentGameDay: number;
    nowMs: number;
    farmLedger: FarmPlotServerLedger;
    livestockService: LivestockService;
    ranchLandService: RanchLandService;
    persist?: (payload: {
      economy: EconomyPersistPayload;
      ranchAnimals: RanchAnimalsMap;
    }) => Promise<void>;
  }): Promise<FeedAnimalsResult> {
    const txId = typeof params.txId === 'string' && params.txId.trim() ? params.txId.trim().slice(0, 80) : undefined;
    const actorUid = typeof params.actorUid === 'string' ? params.actorUid.trim() : '';
    const currentGameDay = Math.max(1, Math.floor(params.currentGameDay));

    if (!actorUid) {
      return {
        ok: false,
        txId,
        code: 'INVALID_PLAYER',
        message: 'အတည်ပြုချက် မမှန်ကန်ပါ',
        fedAnimalIds: [],
        skippedAnimalIds: [],
        feedConsumed: {},
        currentGameDay,
      };
    }

    if (txId) {
      const cached = this.processedFeedTx.get(`${actorUid}:${txId}`);
      if (cached) {
        return {
          ...cached,
          inventorySlots: params.farmLedger.getPlayerInventory(actorUid),
          ranchAnimals: params.livestockService.serializeAnimals(),
          deduplicated: true,
        };
      }
    }

    if (this.inFlightUsers.has(actorUid)) {
      return {
        ok: false,
        txId,
        code: 'ACTION_IN_PROGRESS',
        message: 'အစာကျွေးခြင်း လုပ်ဆောင်နေဆဲ ဖြစ်ပါသည် (ခဏစောင့်ပါ)',
        fedAnimalIds: [],
        skippedAnimalIds: [],
        feedConsumed: {},
        currentGameDay,
      };
    }

    // Gather target animals strictly owned by actorUid
    let targets: RanchAnimalRecord[] = [];
    if (Array.isArray(params.animalIds) && params.animalIds.length > 0) {
      for (const rawId of params.animalIds) {
        if (typeof rawId !== 'string') continue;
        const rec = params.livestockService.getAnimal(rawId.trim());
        if (!rec || rec.sold || rec.status !== 'owned') continue;
        if (rec.ownerId !== actorUid) {
          return {
            ok: false,
            txId,
            code: 'NOT_ANIMAL_OWNER',
            message: 'အခြားကစားသမား၏ တိရစ္ဆာန်ကို အစာကျွေး၍မရပါ',
            fedAnimalIds: [],
            skippedAnimalIds: [],
            feedConsumed: {},
            currentGameDay,
          };
        }
        targets.push(rec);
      }
    } else if (typeof params.buildingId === 'string' && params.buildingId.trim()) {
      const bid = params.buildingId.trim();
      targets = params.livestockService
        .getAnimalsInBuilding(bid)
        .filter((a) => a.ownerId === actorUid);
      if (
        targets.length === 0 &&
        params.livestockService.getAnimalsInBuilding(bid).some((a) => a.ownerId !== actorUid)
      ) {
        return {
          ok: false,
          txId,
          code: 'NOT_ANIMAL_OWNER',
          message: 'အခြားကစားသမား၏ ခြံထဲရှိ တိရစ္ဆာန်ကို အစာကျွေး၍မရပါ',
          fedAnimalIds: [],
          skippedAnimalIds: [],
          feedConsumed: {},
          currentGameDay,
        };
      }
    } else if (typeof params.ranchPlotId === 'string' && params.ranchPlotId.trim()) {
      const plotId = params.ranchPlotId.trim();
      const plotOwner = params.ranchLandService.getOwner(plotId);
      if (!plotOwner || plotOwner.ownerId !== actorUid) {
        return {
          ok: false,
          txId,
          code: 'NOT_PLOT_OWNER',
          message: 'မိမိပိုင်ဆိုင်သော မြေကွက်ရှိ တိရစ္ဆာန်များကိုသာ အစာကျွေးနိုင်ပါသည်',
          fedAnimalIds: [],
          skippedAnimalIds: [],
          feedConsumed: {},
          currentGameDay,
        };
      }
      targets = params.livestockService
        .getAnimalsByPlot(plotId)
        .filter((a) => a.ownerId === actorUid);
    }

    // Deduplicate targets
    const seenIds = new Set<string>();
    targets = targets.filter((a) => {
      if (seenIds.has(a.animalId)) return false;
      seenIds.add(a.animalId);
      return true;
    });

    if (targets.length === 0) {
      return {
        ok: false,
        txId,
        code: 'NO_ANIMALS_FOUND',
        message: 'အစာကျွေးရန် တိရစ္ဆာန် မတွေ့ရှိပါ',
        fedAnimalIds: [],
        skippedAnimalIds: [],
        feedConsumed: {},
        currentGameDay,
      };
    }

    const toFeed: RanchAnimalRecord[] = [];
    const skippedAnimalIds: string[] = [];
    const requiredFeed: Partial<Record<LivestockFeedItemId, number>> = {};

    for (const animal of targets) {
      const alreadyFedThisDay = animal.lastFedDay === currentGameDay && animal.isFedToday;
      if (alreadyFedThisDay) {
        skippedAnimalIds.push(animal.animalId);
        continue;
      }
      toFeed.push(animal);
      const spec = LIVESTOCK_BREEDING_RUNTIME_CONFIG[animal.animalType];
      const feedId = spec.feedItemId;
      requiredFeed[feedId] = (requiredFeed[feedId] || 0) + spec.dailyFeedUnits;
    }

    if (toFeed.length === 0) {
      return {
        ok: false,
        txId,
        code: 'ALREADY_FED_TODAY',
        message: 'ယနေ့အတွက် ဤတိရစ္ဆာန်များကို အစာကျွေးပြီးသား ဖြစ်ပါသည်',
        fedAnimalIds: [],
        skippedAnimalIds,
        feedConsumed: {},
        inventorySlots: params.farmLedger.getPlayerInventory(actorUid),
        ranchAnimals: params.livestockService.serializeAnimals(),
        currentGameDay,
      };
    }

    this.inFlightUsers.add(actorUid);
    const backups: RanchAnimalRecord[] = toFeed.map((a) => ({
      ...a,
      breedingStatus: { ...a.breedingStatus, parentIds: [...a.breedingStatus.parentIds] },
      productionStatus: { ...a.productionStatus },
    }));
    try {
      const consumeList = (Object.entries(requiredFeed) as Array<[LivestockFeedItemId, number]>).map(
        ([itemId, quantity]) => ({ itemId, quantity })
      );

      const consumeRes = await params.farmLedger.consumeInventoryItemsAtomic({
        uid: actorUid,
        items: consumeList,
        commitState: () => {
          for (const animal of toFeed) {
            const targetDays =
              animal.targetGrowthDays && animal.targetGrowthDays > 0
                ? animal.targetGrowthDays
                : resolveTargetGrowthDays(animal.animalType, animal.animalId);
            const updated: RanchAnimalRecord = {
              ...animal,
              isFedToday: true,
              lastFedDay: currentGameDay,
              lastFedAt: Math.round(params.nowMs),
              hungerLevel: 0,
              healthStatus: 'healthy',
              targetGrowthDays: targetDays,
              lastGrowthProcessedDay:
                animal.lastGrowthProcessedDay !== null && animal.lastGrowthProcessedDay !== undefined
                  ? Math.max(animal.lastGrowthProcessedDay, currentGameDay)
                  : currentGameDay,
              breedingStatus: {
                ...animal.breedingStatus,
                eligible:
                  animal.growthStage === 'adult' &&
                  animal.breedingStatus.cooldownUntilDay <= currentGameDay &&
                  !animal.activeBreedingJobId,
              },
            };
            params.livestockService.replaceAnimalRecord(updated);
          }
        },
        rollbackState: () => {
          for (const prev of backups) {
            params.livestockService.replaceAnimalRecord(prev);
          }
        },
        persist: async (economy) => {
          if (params.persist) {
            await params.persist({
              economy,
              ranchAnimals: params.livestockService.serializeAnimals(),
            });
          }
        },
      });

      if (!consumeRes.ok) {
        return {
          ok: false,
          txId,
          code: consumeRes.code,
          message: consumeRes.reason || 'အစာကျွေးမှု မအောင်မြင်ပါ',
          fedAnimalIds: [],
          skippedAnimalIds,
          feedConsumed: {},
          inventorySlots: consumeRes.inventorySlots,
          ranchAnimals: params.livestockService.serializeAnimals(),
          currentGameDay,
        };
      }

      const success: FeedAnimalsResult = {
        ok: true,
        txId,
        message: `တိရစ္ဆာန် ${toFeed.length} ကောင်ကို အောင်မြင်စွာ အစာကျွေးပြီးပါပြီ!`,
        fedAnimalIds: toFeed.map((a) => a.animalId),
        skippedAnimalIds,
        feedConsumed: requiredFeed,
        inventorySlots: consumeRes.inventorySlots,
        ranchAnimals: params.livestockService.serializeAnimals(),
        currentGameDay,
      };
      if (txId) this.rememberBounded(this.processedFeedTx, `${actorUid}:${txId}`, success);
      return success;
    } finally {
      this.inFlightUsers.delete(actorUid);
    }
  }

  /**
   * 3. Server-authoritative Breeding Start
   * - Requires opposite gender, same species, same owned plot, BOTH adult & fed today,
   *   neither on cooldown nor already inside an active breeding job.
   * - Enforces plot & player capacity INCLUDING pending gestating breeding jobs.
   */
  public async startBreedingAtomic(params: {
    txId?: unknown;
    actorUid: string;
    actorName: string;
    maleAnimalId: unknown;
    femaleAnimalId: unknown;
    currentGameDay: number;
    nowMs: number;
    farmLedger: FarmPlotServerLedger;
    livestockService: LivestockService;
    ranchLandService: RanchLandService;
    persist?: (payload: {
      goldBalances: Record<string, number>;
      ranchAnimals: RanchAnimalsMap;
      ranchBreedingJobs: RanchBreedingJobsMap;
    }) => Promise<void>;
  }): Promise<StartBreedingResult> {
    const txId = typeof params.txId === 'string' && params.txId.trim() ? params.txId.trim().slice(0, 80) : undefined;
    const actorUid = typeof params.actorUid === 'string' ? params.actorUid.trim() : '';
    const maleId = typeof params.maleAnimalId === 'string' ? params.maleAnimalId.trim() : '';
    const femaleId = typeof params.femaleAnimalId === 'string' ? params.femaleAnimalId.trim() : '';
    const currentGameDay = Math.max(1, Math.floor(params.currentGameDay));

    if (!actorUid) {
      return { ok: false, txId, code: 'INVALID_PLAYER', message: 'အတည်ပြုချက် မမှန်ကန်ပါ' };
    }
    if (txId) {
      const cached = this.processedBreedTx.get(`${actorUid}:${txId}`);
      if (cached) {
        return {
          ...cached,
          remainingGold: params.farmLedger.getPlayerGold(actorUid),
          ranchAnimals: params.livestockService.serializeAnimals(),
          ranchBreedingJobs: this.serializeBreedingJobs(),
          deduplicated: true,
        };
      }
    }
    if (!maleId || !femaleId || maleId === femaleId) {
      return { ok: false, txId, code: 'INVALID_PAIR', message: 'မျိုးပွားရန် မတူညီသော အထီးနှင့် အမ ၂ ကောင်ကို ရွေးချယ်ပါ' };
    }
    if (this.inFlightUsers.has(actorUid)) {
      return { ok: false, txId, code: 'ACTION_IN_PROGRESS', message: 'မျိုးပွားခြင်း လုပ်ဆောင်နေဆဲ ဖြစ်ပါသည် (ခဏစောင့်ပါ)' };
    }

    const male = params.livestockService.getAnimal(maleId);
    const female = params.livestockService.getAnimal(femaleId);
    if (!male || !female || male.sold || female.sold || male.status !== 'owned' || female.status !== 'owned') {
      return { ok: false, txId, code: 'ANIMAL_NOT_FOUND', message: 'ရွေးချယ်ထားသော တိရစ္ဆာန်ကို ရှာမတွေ့ပါ' };
    }
    if (male.ownerId !== actorUid || female.ownerId !== actorUid) {
      return { ok: false, txId, code: 'NOT_ANIMAL_OWNER', message: 'မိမိပိုင်ဆိုင်သော တိရစ္ဆာန်များကိုသာ မျိုးပွားနိုင်ပါသည်' };
    }
    if (male.animalType !== female.animalType) {
      return { ok: false, txId, code: 'SPECIES_MISMATCH', message: 'မျိုးစိတ်တူ တိရစ္ဆာန်များကိုသာ မျိုးပွားနိုင်ပါသည်' };
    }
    if (male.ranchPlotId !== female.ranchPlotId) {
      return { ok: false, txId, code: 'PLOT_MISMATCH', message: 'မြေကွက်တစ်ခုတည်းရှိ တိရစ္ဆာန်များကိုသာ မျိုးပွားနိုင်ပါသည်' };
    }
    const plotOwner = params.ranchLandService.getOwner(male.ranchPlotId);
    if (!plotOwner || plotOwner.ownerId !== actorUid) {
      return { ok: false, txId, code: 'NOT_PLOT_OWNER', message: 'မိမိပိုင်ဆိုင်သော မြေကွက်ဖြစ်မှသာ မျိုးပွားနိုင်ပါသည်' };
    }
    if (male.gender !== 'male' || female.gender !== 'female') {
      return { ok: false, txId, code: 'GENDER_MISMATCH', message: 'အထီး ၁ ကောင်နှင့် အမ ၁ ကောင် ဖြစ်ရပါမည်' };
    }

    const activeJobs = this.getActiveJobs();
    const maleReady = isAnimalReadyForBreeding(male, currentGameDay, activeJobs);
    if (!maleReady.eligible) {
      return { ok: false, txId, code: 'MALE_NOT_ELIGIBLE', message: `အထီး: ${maleReady.reasonMy}` };
    }
    const femaleReady = isAnimalReadyForBreeding(female, currentGameDay, activeJobs);
    if (!femaleReady.eligible) {
      return { ok: false, txId, code: 'FEMALE_NOT_ELIGIBLE', message: `အမ: ${femaleReady.reasonMy}` };
    }

    const econ = getLivestockConfig(male.animalType);
    const runtime = LIVESTOCK_BREEDING_RUNTIME_CONFIG[male.animalType];
    const plotCount = params.livestockService.getAnimalsByPlot(male.ranchPlotId, male.animalType).length;
    const pendingPlotCount = activeJobs.filter(
      (j) => j.ranchPlotId === male.ranchPlotId && j.animalType === male.animalType
    ).length;
    if (plotCount + pendingPlotCount + 1 > econ.maxPerPlot) {
      return {
        ok: false,
        txId,
        code: 'PLOT_CAPACITY_FULL',
        message: `မြေကွက်ဆံ့ဝင်မှု ပြည့်နေပါသည် (${plotCount + pendingPlotCount}/${econ.maxPerPlot})`,
      };
    }

    const playerSpeciesCount = params.livestockService
      .getAnimalsByOwner(actorUid)
      .filter((a) => a.animalType === male.animalType).length;
    const pendingPlayerCount = activeJobs.filter(
      (j) => j.ownerId === actorUid && j.animalType === male.animalType
    ).length;
    if (playerSpeciesCount + pendingPlayerCount + 1 > econ.maxPerPlayer) {
      return {
        ok: false,
        txId,
        code: 'PLAYER_CAPACITY_FULL',
        message: `စုစုပေါင်း ပိုင်ဆိုင်နိုင်မှု အကန့်အသတ် ပြည့်နေပါသည် (${econ.maxPerPlayer})`,
      };
    }

    this.inFlightUsers.add(actorUid);
    const prevMale = { ...male, breedingStatus: { ...male.breedingStatus, parentIds: [...male.breedingStatus.parentIds] }, productionStatus: { ...male.productionStatus } };
    const prevFemale = { ...female, breedingStatus: { ...female.breedingStatus, parentIds: [...female.breedingStatus.parentIds] }, productionStatus: { ...female.productionStatus } };
    let createdJob: RanchBreedingJobRecord | null = null;

    try {
      const debit = await params.farmLedger.debitAuthoritativeGoldWithCommitAtomic({
        uid: actorUid,
        amount: runtime.breedingCost,
        commitState: () => {
          const jobId = generateBreedingJobId();
          createdJob = {
            jobId,
            ownerId: actorUid,
            ownerName: params.actorName,
            ranchPlotId: male.ranchPlotId,
            animalType: male.animalType,
            offspringKind: runtime.offspringKind,
            offspringLabel: runtime.offspringLabel,
            maleAnimalId: male.animalId,
            femaleAnimalId: female.animalId,
            startedAtMs: Math.round(params.nowMs),
            startedGameDay: currentGameDay,
            dueGameDay: currentGameDay + runtime.gestationGameDays,
            breedingCostPaid: runtime.breedingCost,
            status: 'gestating',
            offspringAnimalId: null,
            completedAtMs: null,
            completedGameDay: null,
          };
          this.breedingJobs.set(jobId, createdJob);
          params.livestockService.replaceAnimalRecord({
            ...male,
            activeBreedingJobId: jobId,
            breedingStatus: { ...male.breedingStatus, eligible: false },
          });
          params.livestockService.replaceAnimalRecord({
            ...female,
            activeBreedingJobId: jobId,
            breedingStatus: { ...female.breedingStatus, eligible: false },
          });
        },
        rollbackState: () => {
          if (createdJob) {
            this.breedingJobs.delete(createdJob.jobId);
            createdJob = null;
          }
          params.livestockService.replaceAnimalRecord(prevMale);
          params.livestockService.replaceAnimalRecord(prevFemale);
        },
        persist: async (goldBalances) => {
          if (params.persist) {
            await params.persist({
              goldBalances,
              ranchAnimals: params.livestockService.serializeAnimals(),
              ranchBreedingJobs: this.serializeBreedingJobs(),
            });
          }
        },
      });

      if (!debit.ok || !createdJob) {
        return {
          ok: false,
          txId,
          code: debit.code || 'BREEDING_FAILED',
          message: debit.reason || 'မျိုးပွားခြင်း မအောင်မြင်ပါ',
          remainingGold: debit.balance,
        };
      }

      const finalJob: RanchBreedingJobRecord = createdJob;
      const success: StartBreedingResult = {
        ok: true,
        txId,
        message: `${runtime.offspringLabelMy} (${runtime.offspringLabel}) မွေးဖွားရန် မျိုးပွားခြင်း စတင်ပြီးပါပြီ! (Game Day ${finalJob.dueGameDay} တွင် မွေးဖွားမည်)`,
        job: { ...finalJob },
        remainingGold: debit.balance,
        ranchAnimals: params.livestockService.serializeAnimals(),
        ranchBreedingJobs: this.serializeBreedingJobs(),
      };
      if (txId) this.rememberBounded(this.processedBreedTx, `${actorUid}:${txId}`, success);
      return success;
    } finally {
      this.inFlightUsers.delete(actorUid);
    }
  }

  /**
   * 4. Idempotent Game-Day Growth Progression, Hunger Update & Offspring Birth Processor
   * - Processes each Game Day strictly once per animal (handles offline multi-day catch-up).
   * - NO-DEATH POLICY: Unfed animals pause growth & breeding; NEVER deleted/killed/sold.
   * - Capacity-safe birth: sets job to `waiting_capacity` if plot/player cap is full.
   */
  public processGameDayAdvance(params: {
    currentGameDay: number;
    nowMs: number;
    livestockService: LivestockService;
    ranchBuildingService?: RanchBuildingService;
    ranchEconomyService?: RanchEconomyService;
  }): GameDayAdvanceResult {
    const currentGameDay = Math.max(1, Math.floor(params.currentGameDay));
    let changed = false;
    let productionChanged = false;
    let grownCount = 0;
    let hungryCount = 0;
    let eggsProducedToday = 0;
    let milkProducedToday = 0;
    const bornOffspring: RanchAnimalRecord[] = [];
    const waitingCapacityJobIds: string[] = [];

    const allAnimals = params.livestockService.getAllOwnedAnimals();
    for (const animal of allAnimals) {
      const econ = getLivestockConfig(animal.animalType);
      const targetDays =
        animal.targetGrowthDays && animal.targetGrowthDays > 0
          ? animal.targetGrowthDays
          : resolveTargetGrowthDays(animal.animalType, animal.animalId);
      const lastProcessed =
        animal.lastGrowthProcessedDay !== null && animal.lastGrowthProcessedDay !== undefined
          ? animal.lastGrowthProcessedDay
          : null;

      // First initialization for existing Step 87/88 animals (backward-compatible migration)
      if (lastProcessed === null) {
        const initFedToday = animal.isFedToday && animal.lastFedDay === currentGameDay;
        params.livestockService.replaceAnimalRecord({
          ...animal,
          targetGrowthDays: targetDays,
          lastGrowthProcessedDay: currentGameDay,
          hungerLevel: animal.hungerLevel ?? 0,
          isFedToday: initFedToday,
        });
        changed = true;
        continue;
      }

      if (lastProcessed >= currentGameDay) {
        continue; // Already processed this exact Game Day
      }

      let nextAge = animal.ageGameDays;
      let nextProgress = animal.growthProgress;
      let nextStage = animal.growthStage;
      let nextHunger = animal.hungerLevel ?? 0;
      let nextHealth = animal.healthStatus;
      let nextIsFedToday = animal.isFedToday;
      let nextLastProducedDay = animal.productionStatus.lastProducedDay;
      let nextStoredProductCount = animal.productionStatus.storedProductCount;
      let producedAny = false;

      const assignedBuilding = animal.assignedBuildingId
        ? params.ranchBuildingService?.getBuilding(animal.assignedBuildingId)
        : undefined;
      const expectedBuildingType = getBuildingTypeForAnimal(animal.animalType);
      const hasValidOwnedBuilding = Boolean(
        assignedBuilding &&
          assignedBuilding.ownerId === animal.ownerId &&
          assignedBuilding.ranchPlotId === animal.ranchPlotId &&
          assignedBuilding.type === expectedBuildingType
      );
      const prodSpec =
        hasValidOwnedBuilding && assignedBuilding
          ? getProductSpecForBuilding(assignedBuilding.type)
          : null;

      // Step through each elapsed Game Day strictly once (bounded catch-up max 60 days safety cap)
      const daysElapsed = Math.min(60, currentGameDay - lastProcessed);
      for (let i = 1; i <= daysElapsed; i++) {
        const processingDay = lastProcessed + i;
        const wasFedPreviousDay = animal.lastFedDay === processingDay - 1 || (i === 1 && nextIsFedToday);

        if (wasFedPreviousDay) {
          // Step 90: Check production BEFORE advancing nextStage or after?
          // Animal must ALREADY be adult, female, Chicken/Cow (Pig excluded),
          // valid owned building, fed for that day, and not already produced for processingDay.
          const eligibleToProduce =
            econ.dailyProduction.enabled &&
            (animal.animalType === 'chicken' || animal.animalType === 'cow') &&
            animal.gender === 'female' &&
            nextStage === 'adult' &&
            !animal.sold &&
            animal.status === 'owned' &&
            nextHealth !== 'hungry' &&
            hasValidOwnedBuilding &&
            Boolean(assignedBuilding && prodSpec) &&
            Boolean(params.ranchEconomyService) &&
            (nextLastProducedDay === null || nextLastProducedDay < processingDay);

          if (eligibleToProduce && assignedBuilding && prodSpec && params.ranchEconomyService) {
            const yieldQty = crypto.randomInt(
              prodSpec.minUnitsPerGameDay,
              prodSpec.maxUnitsPerGameDay + 1
            );
            const recRes = params.ranchEconomyService.recordProduction({
              building: assignedBuilding,
              animalId: animal.animalId,
              animalType: prodSpec.animalType,
              amount: yieldQty,
              gameDay: processingDay,
              nowMs: params.nowMs,
            });
            nextLastProducedDay = processingDay;
            nextStoredProductCount = recRes.pendingCount;
            producedAny = true;
            productionChanged = true;
            if (prodSpec.productId === 'egg') eggsProducedToday += recRes.stored;
            if (prodSpec.productId === 'milk') milkProducedToday += recRes.stored;
          }

          nextAge += 1;
          nextHunger = 0;
          nextHealth = 'healthy';
          if (nextStage !== 'adult') {
            nextProgress = Math.min(100, Number(((nextProgress + 100 / targetDays)).toFixed(2)));
            if (nextProgress >= 99.9) {
              nextProgress = 100;
            }
            nextStage = computeGrowthStageFromProgress(nextProgress);
            grownCount += 1;
          }
        } else {
          // Unfed: pause growth, production & breeding (NO-DEATH POLICY! No retroactive catch-up.)
          nextHunger = Math.min(RANCH_CARE_MAX_HUNGER_LEVEL, nextHunger + 1);
          nextHealth = 'hungry';
          hungryCount += 1;
        }
        nextIsFedToday = false;
      }

      // If animal was already fed directly on currentGameDay, keep it fed
      if (animal.lastFedDay === currentGameDay) {
        nextIsFedToday = true;
        nextHunger = 0;
        nextHealth = 'healthy';
      }

      const eligibleForBreeding =
        nextStage === 'adult' &&
        nextIsFedToday &&
        nextHealth !== 'hungry' &&
        animal.breedingStatus.cooldownUntilDay <= currentGameDay &&
        !animal.activeBreedingJobId;

      const productionPausedReason = !econ.dailyProduction.enabled
        ? 'not_applicable'
        : nextStage !== 'adult'
          ? 'growing'
          : animal.gender !== 'female'
            ? 'not_applicable'
            : !hasValidOwnedBuilding
              ? 'no_structure'
              : !nextIsFedToday
                ? 'unfed'
                : null;

      params.livestockService.replaceAnimalRecord({
        ...animal,
        ageGameDays: nextAge,
        growthProgress: nextProgress,
        growthStage: nextStage,
        hungerLevel: nextHunger,
        healthStatus: nextHealth,
        isFedToday: nextIsFedToday,
        targetGrowthDays: targetDays,
        lastGrowthProcessedDay: currentGameDay,
        breedingStatus: {
          ...animal.breedingStatus,
          eligible: eligibleForBreeding,
        },
        productionStatus: {
          ...animal.productionStatus,
          active: producedAny || (econ.dailyProduction.enabled && animal.gender === 'female' && nextStage === 'adult' && hasValidOwnedBuilding && nextIsFedToday),
          pausedReason: productionPausedReason,
          storedProductCount:
            assignedBuilding && params.ranchEconomyService
              ? (params.ranchEconomyService.getBuildingStorage(assignedBuilding.buildingId)?.pendingCount ?? nextStoredProductCount)
              : nextStoredProductCount,
          lastProducedDay: nextLastProducedDay,
        },
      });
      changed = true;
    }

    // Check active breeding jobs for birth readiness
    for (const job of this.breedingJobs.values()) {
      if (job.status !== 'gestating' && job.status !== 'waiting_capacity') continue;
      if (job.dueGameDay > currentGameDay) continue;

      const econ = getLivestockConfig(job.animalType);
      const runtime = LIVESTOCK_BREEDING_RUNTIME_CONFIG[job.animalType];
      const plotCount = params.livestockService.getAnimalsByPlot(job.ranchPlotId, job.animalType).length;
      const playerCount = params.livestockService
        .getAnimalsByOwner(job.ownerId)
        .filter((a) => a.animalType === job.animalType).length;

      if (plotCount + 1 > econ.maxPerPlot || playerCount + 1 > econ.maxPerPlayer) {
        if (job.status !== 'waiting_capacity') {
          this.breedingJobs.set(job.jobId, { ...job, status: 'waiting_capacity' });
          changed = true;
        }
        waitingCapacityJobIds.push(job.jobId);
        continue;
      }

      const male = params.livestockService.getAnimal(job.maleAnimalId);
      const female = params.livestockService.getAnimal(job.femaleAnimalId);
      const offspringId = params.livestockService.createUniqueAnimalId(job.animalType);
      const genderSeed = crypto.randomBytes(1)[0] % 2;
      const offspringGender: LivestockGender = genderSeed === 0 ? 'female' : 'male';
      const parentBuildingId =
        female?.assignedBuildingId || male?.assignedBuildingId || null;

      const offspring: RanchAnimalRecord = {
        animalId: offspringId,
        animalType: job.animalType,
        gender: offspringGender,
        ownerId: job.ownerId,
        ownerName: job.ownerName,
        ranchPlotId: job.ranchPlotId,
        purchasePrice: 0,
        purchasedAt: Math.round(params.nowMs),
        status: 'owned',
        growthStage: 'baby',
        ageGameDays: 0,
        growthProgress: 0,
        isOffspring: true,
        breedingStatus: {
          eligible: false,
          cooldownUntilDay: 0,
          lastBredDay: null,
          totalOffspring: 0,
          parentIds: [job.maleAnimalId, job.femaleAnimalId],
        },
        productionStatus: {
          active: false,
          pausedReason: econ.dailyProduction.enabled ? 'growing' : 'not_applicable',
          storedProductCount: 0,
          lastProducedDay: null,
        },
        healthStatus: 'healthy',
        isFedToday: false,
        lastFedDay: null,
        lastFedAt: null,
        hungerLevel: 0,
        lastGrowthProcessedDay: currentGameDay,
        targetGrowthDays: resolveTargetGrowthDays(job.animalType, offspringId),
        activeBreedingJobId: null,
        assignedBuildingId: parentBuildingId,
        sold: false,
        soldCategory: null,
        soldAt: null,
      };

      params.livestockService.replaceAnimalRecord(offspring);
      bornOffspring.push(offspring);

      const cooldownUntil = currentGameDay + runtime.cooldownDays;
      if (male) {
        params.livestockService.replaceAnimalRecord({
          ...male,
          activeBreedingJobId: null,
          breedingStatus: {
            ...male.breedingStatus,
            eligible: false,
            lastBredDay: currentGameDay,
            cooldownUntilDay: cooldownUntil,
            totalOffspring: male.breedingStatus.totalOffspring + 1,
          },
        });
      }
      if (female) {
        params.livestockService.replaceAnimalRecord({
          ...female,
          activeBreedingJobId: null,
          breedingStatus: {
            ...female.breedingStatus,
            eligible: false,
            lastBredDay: currentGameDay,
            cooldownUntilDay: cooldownUntil,
            totalOffspring: female.breedingStatus.totalOffspring + 1,
          },
        });
      }

      this.breedingJobs.set(job.jobId, {
        ...job,
        status: 'completed',
        offspringAnimalId: offspringId,
        completedAtMs: Math.round(params.nowMs),
        completedGameDay: currentGameDay,
      });
      changed = true;
    }

    if (this.careState.lastProcessedGameDay < currentGameDay) {
      this.careState = {
        schemaVersion: RANCH_CARE_SCHEMA_VERSION,
        lastProcessedGameDay: currentGameDay,
        updatedAt: Math.round(params.nowMs),
      };
      changed = true;
    }

    return {
      changed,
      productionChanged,
      currentGameDay,
      grownCount,
      hungryCount,
      eggsProducedToday,
      milkProducedToday,
      bornOffspring,
      waitingCapacityJobIds,
      ranchAnimals: params.livestockService.serializeAnimals(),
      ranchBreedingJobs: this.serializeBreedingJobs(),
      ranchCareState: this.serializeCareState(),
      ranchProductStorage: params.ranchEconomyService?.serializeProductStorage(),
      ranchEconomyLedgers: params.ranchEconomyService?.serializeEconomyLedgers(),
    };
  }
}
