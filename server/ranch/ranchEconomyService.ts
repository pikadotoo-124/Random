/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'crypto';
import {
  canSellAnimalOnce,
  getLivestockConfig,
  isLivestockKind,
} from '../../src/game/data/LivestockEconomy';
import {
  createEmptyEconomyTotals,
  getLiveAnimalSalePrice,
  getProductSellPrice,
  getProductSpecForBuilding,
  isRanchProductItemId,
  RANCH_ECONOMY_LEDGER_KEY,
  RANCH_ECONOMY_MAX_TX_HISTORY,
  RANCH_ECONOMY_SCHEMA_VERSION,
  RANCH_PRODUCT_STORAGE_CAPACITY,
  RANCH_PRODUCT_STORAGE_KEY,
} from '../../src/game/data/RanchEconomyConfig';
import { RANCH_PLOT_BY_ID } from '../../src/game/data/RanchPlots';
import type {
  InventorySlot,
  LivestockFeedItemId,
  LivestockKind,
  RanchAnimalRecord,
  RanchAnimalsMap,
  RanchBuildingProductStorageRecord,
  RanchBuildingRecord,
  RanchEconomyLedgerMap,
  RanchEconomyPlayerLedger,
  RanchEconomyTransactionRecord,
  RanchEconomyTransactionType,
  RanchProductItemId,
  RanchProductStorageMap,
} from '../../src/game/types';
import type { EconomyPersistPayload, FarmPlotServerLedger } from '../farm/farmPlotService';
import type { LivestockCareService } from './livestockCareService';
import type { LivestockService } from './livestockService';
import type { RanchBuildingService } from './ranchBuildingService';

export { RANCH_ECONOMY_LEDGER_KEY, RANCH_PRODUCT_STORAGE_KEY };

const MAX_TX_CACHE = 500;

export interface RanchCollectProductsResult {
  ok: boolean;
  txId?: string;
  buildingId: string;
  productId?: RanchProductItemId;
  collectedQty: number;
  remainingPending: number;
  partial?: boolean;
  code?: string;
  message: string;
  inventorySlots?: InventorySlot[];
  ranchProductStorage?: RanchProductStorageMap;
  ranchEconomyLedger?: RanchEconomyPlayerLedger;
  deduplicated?: boolean;
}

export interface RanchSellProductsResult {
  ok: boolean;
  txId?: string;
  productId: string;
  source: 'inventory' | 'storage';
  buildingId?: string;
  soldQty: number;
  unitPrice: number;
  goldEarned: number;
  remainingGold?: number;
  code?: string;
  message: string;
  inventorySlots?: InventorySlot[];
  ranchProductStorage?: RanchProductStorageMap;
  ranchEconomyLedger?: RanchEconomyPlayerLedger;
  deduplicated?: boolean;
}

export interface RanchSellLiveAnimalResult {
  ok: boolean;
  txId?: string;
  animalId: string;
  animalType?: LivestockKind;
  saleCategory: 'live_animal_sale';
  goldEarned: number;
  remainingGold?: number;
  code?: string;
  message: string;
  soldAnimal?: RanchAnimalRecord;
  ranchAnimals?: RanchAnimalsMap;
  ranchEconomyLedger?: RanchEconomyPlayerLedger;
  deduplicated?: boolean;
}

function cloneStorageRecord(
  rec: RanchBuildingProductStorageRecord
): RanchBuildingProductStorageRecord {
  return { ...rec };
}

function cloneLedger(ledger: RanchEconomyPlayerLedger): RanchEconomyPlayerLedger {
  return {
    ownerId: ledger.ownerId,
    schemaVersion: RANCH_ECONOMY_SCHEMA_VERSION,
    totals: { ...ledger.totals },
    transactions: ledger.transactions.map((t) => ({ ...t })),
    updatedAt: ledger.updatedAt,
  };
}

function sanitizeNonNegInt(raw: unknown): number {
  const n = Math.floor(Number(raw));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

const VALID_TX_TYPES = new Set<RanchEconomyTransactionType>([
  'product_produced',
  'product_collected',
  'product_sale',
  'live_animal_sale',
  'feed_purchase',
  'animal_purchase',
]);

/**
 * Step 90: Server-authoritative Ranch Product Storage, Collection,
 * Product Selling, Live Adult Animal Selling & Economy Ledger Service.
 *
 * Security & Data Safety:
 * - Isolated versioned storage keys: `ranchProductStorage_v1` & `ranchEconomyLedger_v1`.
 * - Never mutates Save Version 2, `ranchPlotOwners`, `landParcelOwners`, or `farmPlotOwners`.
 * - Server-authoritative prices ONLY (client price/gold amounts are strictly ignored).
 * - Owner UID checks on every building, storage bucket, and animal operation.
 * - Live animal selling ONLY (`live_animal_sale`); NO slaughter or meat sales.
 * - `txId` idempotency caches + per-user in-flight mutex + full rollback on persist error.
 */
export class RanchEconomyService {
  private storage = new Map<string, RanchBuildingProductStorageRecord>();
  private ledgers = new Map<string, RanchEconomyPlayerLedger>();
  private inFlightUsers = new Set<string>();
  private processedCollectTx = new Map<string, RanchCollectProductsResult>();
  private processedProductSaleTx = new Map<string, RanchSellProductsResult>();
  private processedAnimalSaleTx = new Map<string, RanchSellLiveAnimalResult>();

  public hydrateFromStorage(rawStorage: unknown, rawLedgers: unknown): void {
    this.storage.clear();
    if (rawStorage && typeof rawStorage === 'object') {
      for (const [id, rec] of Object.entries(rawStorage as Record<string, any>)) {
        if (!rec || typeof rec !== 'object') continue;
        if (typeof rec.ownerId !== 'string' || !rec.ownerId.trim()) continue;
        if (typeof rec.ranchPlotId !== 'string' || !RANCH_PLOT_BY_ID.has(rec.ranchPlotId)) continue;
        if (rec.buildingType !== 'chicken_coop' && rec.buildingType !== 'cow_barn') continue;
        const spec = getProductSpecForBuilding(rec.buildingType);
        if (!spec || rec.productId !== spec.productId) continue;
        const buildingId =
          typeof rec.buildingId === 'string' && rec.buildingId.trim() ? rec.buildingId.trim() : id;
        const capacity = Math.max(
          spec.storageCapacity,
          sanitizeNonNegInt(rec.capacity) || spec.storageCapacity
        );
        const pendingCount = Math.min(capacity, sanitizeNonNegInt(rec.pendingCount));
        this.storage.set(buildingId, {
          buildingId,
          ownerId: rec.ownerId.trim(),
          ranchPlotId: rec.ranchPlotId,
          buildingType: rec.buildingType,
          productId: spec.productId,
          pendingCount,
          capacity,
          lastProducedDay:
            typeof rec.lastProducedDay === 'number' && Number.isFinite(rec.lastProducedDay)
              ? Math.floor(rec.lastProducedDay)
              : null,
          totalProduced: sanitizeNonNegInt(rec.totalProduced),
          totalCollected: sanitizeNonNegInt(rec.totalCollected),
          updatedAt: sanitizeNonNegInt(rec.updatedAt),
        });
      }
    }

    this.ledgers.clear();
    if (rawLedgers && typeof rawLedgers === 'object') {
      for (const [ownerId, rec] of Object.entries(rawLedgers as Record<string, any>)) {
        if (!rec || typeof rec !== 'object') continue;
        const cleanOwner = typeof ownerId === 'string' ? ownerId.trim() : '';
        if (!cleanOwner) continue;
        const baseTotals = createEmptyEconomyTotals();
        const rawTotals = rec.totals && typeof rec.totals === 'object' ? rec.totals : {};
        baseTotals.eggsProduced = sanitizeNonNegInt(rawTotals.eggsProduced);
        baseTotals.milkProduced = sanitizeNonNegInt(rawTotals.milkProduced);
        baseTotals.eggsCollected = sanitizeNonNegInt(rawTotals.eggsCollected);
        baseTotals.milkCollected = sanitizeNonNegInt(rawTotals.milkCollected);
        baseTotals.productSaleGold = sanitizeNonNegInt(rawTotals.productSaleGold);
        baseTotals.liveAnimalSaleGold = sanitizeNonNegInt(rawTotals.liveAnimalSaleGold);
        baseTotals.feedPurchaseGold = sanitizeNonNegInt(rawTotals.feedPurchaseGold);
        baseTotals.animalPurchaseGold = sanitizeNonNegInt(rawTotals.animalPurchaseGold);

        const transactions: RanchEconomyTransactionRecord[] = [];
        if (Array.isArray(rec.transactions)) {
          for (const rawTx of rec.transactions.slice(-RANCH_ECONOMY_MAX_TX_HISTORY)) {
            if (!rawTx || typeof rawTx !== 'object') continue;
            if (!VALID_TX_TYPES.has(rawTx.type)) continue;
            if (typeof rawTx.txId !== 'string' || !rawTx.txId.trim()) continue;
            const cleanTx: RanchEconomyTransactionRecord = {
              txId: rawTx.txId.trim(),
              type: rawTx.type,
              ownerId: cleanOwner,
              gameDay: Math.max(1, Math.floor(Number(rawTx.gameDay) || 1)),
              timestampMs: sanitizeNonNegInt(rawTx.timestampMs),
              quantity: sanitizeNonNegInt(rawTx.quantity),
              goldAmount: sanitizeNonNegInt(rawTx.goldAmount),
            };
            if (isRanchProductItemId(rawTx.productId)) cleanTx.productId = rawTx.productId;
            if (isLivestockKind(rawTx.animalType)) cleanTx.animalType = rawTx.animalType;
            if (typeof rawTx.animalId === 'string' && rawTx.animalId.trim()) {
              cleanTx.animalId = rawTx.animalId.trim();
            }
            if (
              rawTx.feedItemId === 'chicken_feed' ||
              rawTx.feedItemId === 'pig_feed' ||
              rawTx.feedItemId === 'cow_feed'
            ) {
              cleanTx.feedItemId = rawTx.feedItemId;
            }
            if (typeof rawTx.buildingId === 'string' && rawTx.buildingId.trim()) {
              cleanTx.buildingId = rawTx.buildingId.trim();
            }
            transactions.push(cleanTx);
          }
        }

        this.ledgers.set(cleanOwner, {
          ownerId: cleanOwner,
          schemaVersion: RANCH_ECONOMY_SCHEMA_VERSION,
          totals: baseTotals,
          transactions,
          updatedAt: sanitizeNonNegInt(rec.updatedAt),
        });
      }
    }
  }

  public serializeProductStorage(): RanchProductStorageMap {
    const out: RanchProductStorageMap = {};
    for (const [id, rec] of this.storage.entries()) {
      out[id] = cloneStorageRecord(rec);
    }
    return out;
  }

  public serializeEconomyLedgers(): RanchEconomyLedgerMap {
    const out: RanchEconomyLedgerMap = {};
    for (const [ownerId, ledger] of this.ledgers.entries()) {
      out[ownerId] = cloneLedger(ledger);
    }
    return out;
  }

  public getPlayerLedger(ownerId: string): RanchEconomyPlayerLedger {
    const cleanOwner = typeof ownerId === 'string' ? ownerId.trim() : '';
    const existing = this.ledgers.get(cleanOwner);
    if (existing) return cloneLedger(existing);
    return {
      ownerId: cleanOwner,
      schemaVersion: RANCH_ECONOMY_SCHEMA_VERSION,
      totals: createEmptyEconomyTotals(),
      transactions: [],
      updatedAt: 0,
    };
  }

  public getBuildingStorage(buildingId: string): RanchBuildingProductStorageRecord | undefined {
    const rec = this.storage.get(buildingId);
    return rec ? cloneStorageRecord(rec) : undefined;
  }

  private rememberBounded<T>(map: Map<string, T>, key: string, value: T): void {
    map.set(key, value);
    if (map.size > MAX_TX_CACHE) {
      const oldest = map.keys().next().value;
      if (oldest !== undefined) map.delete(oldest);
    }
  }

  private ensureLedgerMutable(ownerId: string): RanchEconomyPlayerLedger {
    let ledger = this.ledgers.get(ownerId);
    if (!ledger) {
      ledger = {
        ownerId,
        schemaVersion: RANCH_ECONOMY_SCHEMA_VERSION,
        totals: createEmptyEconomyTotals(),
        transactions: [],
        updatedAt: 0,
      };
      this.ledgers.set(ownerId, ledger);
    }
    return ledger;
  }

  private appendTransaction(
    ownerId: string,
    tx: Omit<RanchEconomyTransactionRecord, 'txId' | 'ownerId'>,
    explicitTxId?: string
  ): RanchEconomyTransactionRecord {
    const ledger = this.ensureLedgerMutable(ownerId);
    const fullTx: RanchEconomyTransactionRecord = {
      ...tx,
      txId:
        explicitTxId && explicitTxId.trim()
          ? explicitTxId.trim()
          : `rtx_${tx.type}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
      ownerId,
      gameDay: Math.max(1, Math.floor(tx.gameDay)),
      timestampMs: Math.round(tx.timestampMs),
      quantity: Math.max(0, Math.floor(tx.quantity)),
      goldAmount: Math.max(0, Math.round(tx.goldAmount)),
    };

    if (tx.type === 'product_produced') {
      if (tx.productId === 'egg') ledger.totals.eggsProduced += fullTx.quantity;
      if (tx.productId === 'milk') ledger.totals.milkProduced += fullTx.quantity;
    } else if (tx.type === 'product_collected') {
      if (tx.productId === 'egg') ledger.totals.eggsCollected += fullTx.quantity;
      if (tx.productId === 'milk') ledger.totals.milkCollected += fullTx.quantity;
    } else if (tx.type === 'product_sale') {
      ledger.totals.productSaleGold += fullTx.goldAmount;
    } else if (tx.type === 'live_animal_sale') {
      ledger.totals.liveAnimalSaleGold += fullTx.goldAmount;
    } else if (tx.type === 'feed_purchase') {
      ledger.totals.feedPurchaseGold += fullTx.goldAmount;
    } else if (tx.type === 'animal_purchase') {
      ledger.totals.animalPurchaseGold += fullTx.goldAmount;
    }

    ledger.transactions.push(fullTx);
    if (ledger.transactions.length > RANCH_ECONOMY_MAX_TX_HISTORY) {
      ledger.transactions.splice(0, ledger.transactions.length - RANCH_ECONOMY_MAX_TX_HISTORY);
    }
    ledger.updatedAt = fullTx.timestampMs;
    return fullTx;
  }

  /**
   * Called strictly by server Game-Day processor when an eligible adult female
   * Chicken/Cow produces Eggs/Milk. Never deletes or auto-sells when storage is full.
   */
  public recordProduction(params: {
    building: RanchBuildingRecord;
    animalId: string;
    animalType: 'chicken' | 'cow';
    amount: number;
    gameDay: number;
    nowMs: number;
  }): { stored: number; cappedOverflow: number; pendingCount: number; capacity: number } {
    const spec = getProductSpecForBuilding(params.building.type);
    if (!spec || spec.animalType !== params.animalType) {
      return { stored: 0, cappedOverflow: 0, pendingCount: 0, capacity: 0 };
    }
    const cleanAmount = Math.max(0, Math.floor(params.amount));
    const capacity = RANCH_PRODUCT_STORAGE_CAPACITY[params.building.type] || spec.storageCapacity;
    const existing = this.storage.get(params.building.buildingId);
    const current: RanchBuildingProductStorageRecord = existing
      ? { ...existing }
      : {
          buildingId: params.building.buildingId,
          ownerId: params.building.ownerId,
          ranchPlotId: params.building.ranchPlotId,
          buildingType: spec.buildingType,
          productId: spec.productId,
          pendingCount: 0,
          capacity,
          lastProducedDay: null,
          totalProduced: 0,
          totalCollected: 0,
          updatedAt: Math.round(params.nowMs),
        };

    const space = Math.max(0, current.capacity - current.pendingCount);
    const stored = Math.min(cleanAmount, space);
    const cappedOverflow = Math.max(0, cleanAmount - stored);

    current.pendingCount += stored;
    current.lastProducedDay = Math.max(1, Math.floor(params.gameDay));
    current.totalProduced += stored;
    current.updatedAt = Math.round(params.nowMs);
    this.storage.set(current.buildingId, current);

    if (stored > 0) {
      this.appendTransaction(params.building.ownerId, {
        type: 'product_produced',
        gameDay: params.gameDay,
        timestampMs: params.nowMs,
        productId: spec.productId,
        animalType: params.animalType,
        animalId: params.animalId,
        buildingId: current.buildingId,
        quantity: stored,
        goldAmount: 0,
      });
    }

    return {
      stored,
      cappedOverflow,
      pendingCount: current.pendingCount,
      capacity: current.capacity,
    };
  }

  public recordFeedPurchase(params: {
    ownerId: string;
    feedItemId: LivestockFeedItemId;
    quantity: number;
    goldPaid: number;
    gameDay: number;
    nowMs: number;
    txId?: string;
  }): RanchEconomyPlayerLedger {
    this.appendTransaction(
      params.ownerId,
      {
        type: 'feed_purchase',
        gameDay: params.gameDay,
        timestampMs: params.nowMs,
        feedItemId: params.feedItemId,
        quantity: params.quantity,
        goldAmount: params.goldPaid,
      },
      params.txId ? `feed_${params.txId}` : undefined
    );
    return this.getPlayerLedger(params.ownerId);
  }

  public recordAnimalPurchase(params: {
    ownerId: string;
    animalType: LivestockKind;
    animalId: string;
    goldPaid: number;
    gameDay: number;
    nowMs: number;
    txId?: string;
  }): RanchEconomyPlayerLedger {
    this.appendTransaction(
      params.ownerId,
      {
        type: 'animal_purchase',
        gameDay: params.gameDay,
        timestampMs: params.nowMs,
        animalType: params.animalType,
        animalId: params.animalId,
        quantity: 1,
        goldAmount: params.goldPaid,
      },
      params.txId ? `anmbuy_${params.txId}` : undefined
    );
    return this.getPlayerLedger(params.ownerId);
  }

  /**
   * Whole-building one-tap product collection into Player Inventory.
   * Supports partial collection if Inventory fills up; overflow remains safely in storage.
   */
  public async collectProductsAtomic(params: {
    actorUid: string;
    buildingId: string;
    currentGameDay: number;
    nowMs: number;
    txId?: string;
    ranchBuildingService: RanchBuildingService;
    economyLedger: FarmPlotServerLedger;
    persistAll: (payload: {
      economy: EconomyPersistPayload;
      ranchProductStorage: RanchProductStorageMap;
      ranchEconomyLedgers: RanchEconomyLedgerMap;
    }) => Promise<void>;
  }): Promise<RanchCollectProductsResult> {
    const actorUid = typeof params.actorUid === 'string' ? params.actorUid.trim() : '';
    const buildingId = typeof params.buildingId === 'string' ? params.buildingId.trim() : '';
    const txId = typeof params.txId === 'string' ? params.txId.trim().slice(0, 80) : undefined;

    if (!actorUid) {
      return {
        ok: false,
        txId,
        buildingId,
        collectedQty: 0,
        remainingPending: 0,
        code: 'INVALID_PLAYER',
        message: 'ကစားသမား အထောက်အထား မမှန်ကန်ပါ',
      };
    }

    if (txId) {
      const cached = this.processedCollectTx.get(`${actorUid}:${txId}`);
      if (cached) return { ...cached, deduplicated: true };
    }

    if (this.inFlightUsers.has(actorUid)) {
      return {
        ok: false,
        txId,
        buildingId,
        collectedQty: 0,
        remainingPending: 0,
        code: 'ACTION_IN_PROGRESS',
        message: 'လုပ်ဆောင်နေဆဲ ဖြစ်ပါသည် (ခဏစောင့်ပါ)',
      };
    }

    const building = params.ranchBuildingService.getBuilding(buildingId);
    if (!building) {
      return {
        ok: false,
        txId,
        buildingId,
        collectedQty: 0,
        remainingPending: 0,
        code: 'BUILDING_NOT_FOUND',
        message: 'မွေးမြူရေး အဆောက်အအုံ မတွေ့ရှိပါ',
      };
    }
    if (building.ownerId !== actorUid) {
      return {
        ok: false,
        txId,
        buildingId,
        collectedQty: 0,
        remainingPending: 0,
        code: 'NOT_OWNER',
        message: 'သင့်ပိုင်ဆိုင်သော အဆောက်အအုံမှသာ ထွက်ကုန် သိမ်းယူနိုင်ပါသည်',
      };
    }
    const spec = getProductSpecForBuilding(building.type);
    if (!spec) {
      return {
        ok: false,
        txId,
        buildingId,
        collectedQty: 0,
        remainingPending: 0,
        code: 'NO_PRODUCTION_BUILDING',
        message: 'ဤအဆောက်အအုံတွင် နေ့စဉ်ထွက်ကုန် မရှိပါ',
      };
    }

    const currentStorage = this.storage.get(buildingId);
    const pendingBefore = currentStorage ? Math.max(0, Math.floor(currentStorage.pendingCount)) : 0;
    if (pendingBefore <= 0) {
      return {
        ok: false,
        txId,
        buildingId,
        productId: spec.productId,
        collectedQty: 0,
        remainingPending: 0,
        code: 'NOTHING_TO_COLLECT',
        message: `သိမ်းယူရန် ${spec.labelMy} မရှိသေးပါ`,
      };
    }

    this.inFlightUsers.add(actorUid);
    const prevStorageSnap = currentStorage ? cloneStorageRecord(currentStorage) : null;
    const prevLedgerSnap = this.ledgers.has(actorUid)
      ? cloneLedger(this.ledgers.get(actorUid)!)
      : null;
    let collectedQty = 0;

    try {
      const res = await params.economyLedger.depositAvailableStackableAtomic({
        uid: actorUid,
        itemId: spec.productId,
        maxQuantity: pendingBefore,
        commitState: (depositedQty) => {
          collectedQty = depositedQty;
          const updated: RanchBuildingProductStorageRecord = prevStorageSnap
            ? { ...prevStorageSnap }
            : {
                buildingId,
                ownerId: actorUid,
                ranchPlotId: building.ranchPlotId,
                buildingType: spec.buildingType,
                productId: spec.productId,
                pendingCount: 0,
                capacity: spec.storageCapacity,
                lastProducedDay: null,
                totalProduced: 0,
                totalCollected: 0,
                updatedAt: Math.round(params.nowMs),
              };
          updated.pendingCount = Math.max(0, updated.pendingCount - depositedQty);
          updated.totalCollected += depositedQty;
          updated.updatedAt = Math.round(params.nowMs);
          this.storage.set(buildingId, updated);

          this.appendTransaction(
            actorUid,
            {
              type: 'product_collected',
              gameDay: params.currentGameDay,
              timestampMs: params.nowMs,
              productId: spec.productId,
              animalType: spec.animalType,
              buildingId,
              quantity: depositedQty,
              goldAmount: 0,
            },
            txId ? `col_${txId}` : undefined
          );
        },
        rollbackState: () => {
          if (prevStorageSnap) this.storage.set(buildingId, prevStorageSnap);
          else this.storage.delete(buildingId);
          if (prevLedgerSnap) this.ledgers.set(actorUid, prevLedgerSnap);
          else this.ledgers.delete(actorUid);
          collectedQty = 0;
        },
        persist: async (economy) => {
          await params.persistAll({
            economy,
            ranchProductStorage: this.serializeProductStorage(),
            ranchEconomyLedgers: this.serializeEconomyLedgers(),
          });
        },
      });

      if (!res.ok || collectedQty <= 0) {
        return {
          ok: false,
          txId,
          buildingId,
          productId: spec.productId,
          collectedQty: 0,
          remainingPending: pendingBefore,
          code: res.code || 'COLLECT_FAILED',
          message: res.reason || 'ထွက်ကုန် သိမ်းယူခြင်း မအောင်မြင်ပါ',
          inventorySlots: res.inventorySlots,
          ranchProductStorage: this.serializeProductStorage(),
          ranchEconomyLedger: this.getPlayerLedger(actorUid),
        };
      }

      const remainingPending = this.storage.get(buildingId)?.pendingCount ?? 0;
      const partial = remainingPending > 0;
      const success: RanchCollectProductsResult = {
        ok: true,
        txId,
        buildingId,
        productId: spec.productId,
        collectedQty,
        remainingPending,
        partial,
        message: partial
          ? `${spec.emoji} ${spec.labelMy} ${collectedQty} ${spec.unitLabelMy} သိမ်းယူပြီးပါပြီ (Inventory ပြည့်သွားသဖြင့် ${remainingPending} ${spec.unitLabelMy} ကို အဆောက်အအုံထဲတွင် ကျန်ရှိထားပါသည်)`
          : `${spec.emoji} ${spec.labelMy} ${collectedQty} ${spec.unitLabelMy} အောင်မြင်စွာ သိမ်းယူပြီးပါပြီ!`,
        inventorySlots: res.inventorySlots,
        ranchProductStorage: this.serializeProductStorage(),
        ranchEconomyLedger: this.getPlayerLedger(actorUid),
      };
      if (txId) this.rememberBounded(this.processedCollectTx, `${actorUid}:${txId}`, success);
      return success;
    } finally {
      this.inFlightUsers.delete(actorUid);
    }
  }

  /**
   * Server-authoritative Egg/Milk selling (from Player Inventory or owned Building Storage).
   * Prices come STRICTLY from server `RanchEconomyConfig` — never client payloads.
   */
  public async sellProductsAtomic(params: {
    actorUid: string;
    productId: string;
    source?: 'inventory' | 'storage';
    buildingId?: string;
    quantity?: number;
    sellAll?: boolean;
    currentGameDay: number;
    nowMs: number;
    txId?: string;
    ranchBuildingService: RanchBuildingService;
    economyLedger: FarmPlotServerLedger;
    persistAll: (payload: {
      economy: EconomyPersistPayload;
      ranchProductStorage: RanchProductStorageMap;
      ranchEconomyLedgers: RanchEconomyLedgerMap;
    }) => Promise<void>;
  }): Promise<RanchSellProductsResult> {
    const actorUid = typeof params.actorUid === 'string' ? params.actorUid.trim() : '';
    const source: 'inventory' | 'storage' = params.source === 'storage' ? 'storage' : 'inventory';
    const txId = typeof params.txId === 'string' ? params.txId.trim().slice(0, 80) : undefined;

    if (!actorUid) {
      return {
        ok: false,
        txId,
        productId: params.productId,
        source,
        soldQty: 0,
        unitPrice: 0,
        goldEarned: 0,
        code: 'INVALID_PLAYER',
        message: 'ကစားသမား အထောက်အထား မမှန်ကန်ပါ',
      };
    }

    if (txId) {
      const cached = this.processedProductSaleTx.get(`${actorUid}:${txId}`);
      if (cached) return { ...cached, deduplicated: true };
    }

    if (!isRanchProductItemId(params.productId)) {
      return {
        ok: false,
        txId,
        productId: params.productId,
        source,
        soldQty: 0,
        unitPrice: 0,
        goldEarned: 0,
        code: 'INVALID_PRODUCT',
        message: 'မွေးမြူရေး ထွက်ကုန် အမျိုးအစား မမှန်ကန်ပါ (egg / milk သာ ရောင်းချနိုင်ပါသည်)',
      };
    }

    if (this.inFlightUsers.has(actorUid)) {
      return {
        ok: false,
        txId,
        productId: params.productId,
        source,
        soldQty: 0,
        unitPrice: getProductSellPrice(params.productId),
        goldEarned: 0,
        code: 'TRADE_IN_PROGRESS',
        message: 'အရောင်းအဝယ် လုပ်ဆောင်နေဆဲ ဖြစ်ပါသည် (ခဏစောင့်ပါ)',
      };
    }

    const productId: RanchProductItemId = params.productId;
    const unitPrice = getProductSellPrice(productId);
    const labelMy = productId === 'egg' ? 'ကြက်ဥ' : 'နွားနို့';
    const unitLabelMy = productId === 'egg' ? 'လုံး' : 'ဘူး';
    const emoji = productId === 'egg' ? '🥚' : '🥛';

    this.inFlightUsers.add(actorUid);
    const prevLedgerSnap = this.ledgers.has(actorUid)
      ? cloneLedger(this.ledgers.get(actorUid)!)
      : null;

    try {
      if (source === 'inventory') {
        let soldQty = 0;
        let totalGold = 0;
        const sale = await params.economyLedger.sellStackableItemsAtomic({
          uid: actorUid,
          itemId: productId,
          unitPrice,
          quantity: params.quantity,
          sellAll: params.sellAll,
          commitState: (qty, gold) => {
            soldQty = qty;
            totalGold = gold;
            this.appendTransaction(
              actorUid,
              {
                type: 'product_sale',
                gameDay: params.currentGameDay,
                timestampMs: params.nowMs,
                productId,
                animalType: productId === 'egg' ? 'chicken' : 'cow',
                quantity: qty,
                goldAmount: gold,
              },
              txId ? `psale_${txId}` : undefined
            );
          },
          rollbackState: () => {
            if (prevLedgerSnap) this.ledgers.set(actorUid, prevLedgerSnap);
            else this.ledgers.delete(actorUid);
            soldQty = 0;
            totalGold = 0;
          },
          persist: async (economy) => {
            await params.persistAll({
              economy,
              ranchProductStorage: this.serializeProductStorage(),
              ranchEconomyLedgers: this.serializeEconomyLedgers(),
            });
          },
        });

        if (!sale.ok || soldQty <= 0) {
          return {
            ok: false,
            txId,
            productId,
            source,
            soldQty: 0,
            unitPrice,
            goldEarned: 0,
            remainingGold: sale.balance,
            code: sale.code || 'SALE_FAILED',
            message: sale.reason || `${labelMy} ရောင်းချခြင်း မအောင်မြင်ပါ`,
            inventorySlots: sale.inventorySlots,
            ranchProductStorage: this.serializeProductStorage(),
            ranchEconomyLedger: this.getPlayerLedger(actorUid),
          };
        }

        const success: RanchSellProductsResult = {
          ok: true,
          txId,
          productId,
          source,
          soldQty,
          unitPrice,
          goldEarned: totalGold,
          remainingGold: sale.balance,
          message: `${emoji} ${labelMy} ${soldQty} ${unitLabelMy} ကို ${totalGold.toLocaleString()} Gold ဖြင့် ရောင်းချပြီးပါပြီ!`,
          inventorySlots: sale.inventorySlots,
          ranchProductStorage: this.serializeProductStorage(),
          ranchEconomyLedger: this.getPlayerLedger(actorUid),
        };
        if (txId) this.rememberBounded(this.processedProductSaleTx, `${actorUid}:${txId}`, success);
        return success;
      }

      // Source: owned Building Storage
      const buildingId = typeof params.buildingId === 'string' ? params.buildingId.trim() : '';
      const building = params.ranchBuildingService.getBuilding(buildingId);
      if (!building || building.ownerId !== actorUid) {
        return {
          ok: false,
          txId,
          productId,
          source,
          buildingId,
          soldQty: 0,
          unitPrice,
          goldEarned: 0,
          code: 'NOT_OWNER',
          message: 'သင့်ပိုင်ဆိုင်သော အဆောက်အအုံမှသာ ရောင်းချနိုင်ပါသည်',
        };
      }
      const spec = getProductSpecForBuilding(building.type);
      if (!spec || spec.productId !== productId) {
        return {
          ok: false,
          txId,
          productId,
          source,
          buildingId,
          soldQty: 0,
          unitPrice,
          goldEarned: 0,
          code: 'PRODUCT_BUILDING_MISMATCH',
          message: 'အဆောက်အအုံနှင့် ထွက်ကုန် အမျိုးအစား မကိုက်ညီပါ',
        };
      }

      const existing = this.storage.get(buildingId);
      const available = existing ? existing.pendingCount : 0;
      const targetQty = params.sellAll ? available : Math.floor(Number(params.quantity));
      if (!Number.isFinite(targetQty) || targetQty <= 0 || targetQty > available) {
        return {
          ok: false,
          txId,
          productId,
          source,
          buildingId,
          soldQty: 0,
          unitPrice,
          goldEarned: 0,
          code: 'INSUFFICIENT_STORAGE',
          message: `သိုလှောင်ခန်းထဲတွင် ${labelMy} ${available} ${unitLabelMy} သာ ရှိပါသည်`,
        };
      }

      const totalGold = targetQty * unitPrice;
      const prevStorageSnap = existing ? cloneStorageRecord(existing) : null;
      const updatedStorage: RanchBuildingProductStorageRecord = {
        ...existing!,
        pendingCount: available - targetQty,
        totalCollected: existing!.totalCollected + targetQty,
        updatedAt: Math.round(params.nowMs),
      };
      this.storage.set(buildingId, updatedStorage);
      this.appendTransaction(
        actorUid,
        {
          type: 'product_sale',
          gameDay: params.currentGameDay,
          timestampMs: params.nowMs,
          productId,
          animalType: spec.animalType,
          buildingId,
          quantity: targetQty,
          goldAmount: totalGold,
        },
        txId ? `psale_${txId}` : undefined
      );

      const credit = await params.economyLedger.creditAuthoritativeGoldAtomic({
        uid: actorUid,
        amount: totalGold,
        persist: async (economy) => {
          await params.persistAll({
            economy,
            ranchProductStorage: this.serializeProductStorage(),
            ranchEconomyLedgers: this.serializeEconomyLedgers(),
          });
        },
      });

      if (!credit.ok) {
        if (prevStorageSnap) this.storage.set(buildingId, prevStorageSnap);
        else this.storage.delete(buildingId);
        if (prevLedgerSnap) this.ledgers.set(actorUid, prevLedgerSnap);
        else this.ledgers.delete(actorUid);
        return {
          ok: false,
          txId,
          productId,
          source,
          buildingId,
          soldQty: 0,
          unitPrice,
          goldEarned: 0,
          remainingGold: credit.balance,
          code: credit.code || 'SALE_FAILED',
          message: credit.reason || 'သိုလှောင်ခန်းမှ ရောင်းချခြင်း မအောင်မြင်ပါ',
          ranchProductStorage: this.serializeProductStorage(),
          ranchEconomyLedger: this.getPlayerLedger(actorUid),
        };
      }

      const success: RanchSellProductsResult = {
        ok: true,
        txId,
        productId,
        source,
        buildingId,
        soldQty: targetQty,
        unitPrice,
        goldEarned: totalGold,
        remainingGold: credit.balance,
        message: `${emoji} ${labelMy} ${targetQty} ${unitLabelMy} ကို ${totalGold.toLocaleString()} Gold ဖြင့် ရောင်းချပြီးပါပြီ!`,
        inventorySlots: params.economyLedger.getPlayerInventory(actorUid),
        ranchProductStorage: this.serializeProductStorage(),
        ranchEconomyLedger: this.getPlayerLedger(actorUid),
      };
      if (txId) this.rememberBounded(this.processedProductSaleTx, `${actorUid}:${txId}`, success);
      return success;
    } finally {
      this.inFlightUsers.delete(actorUid);
    }
  }

  /**
   * Step 90: Live Adult Animal Selling ONLY (`live_animal_sale`).
   * - Owner UID verified, adult only, single-sale guarded (`canSellAnimalOnce`).
   * - Blocks animals inside active breeding jobs (`gestating` / `waiting_capacity`).
   * - Server prices strictly from Step 87 `LIVESTOCK_ECONOMY_CONFIG` (Chicken 750G / Pig 6,000G / Cow 9,000G).
   * - NO slaughter, NO meat production, NO `meat_product_sale`.
   */
  public async sellLiveAnimalAtomic(params: {
    actorUid: string;
    animalId: string;
    currentGameDay: number;
    nowMs: number;
    txId?: string;
    livestockService: LivestockService;
    livestockCareService: LivestockCareService;
    economyLedger: FarmPlotServerLedger;
    persistAll: (payload: {
      economy: EconomyPersistPayload;
      ranchAnimals: RanchAnimalsMap;
      ranchEconomyLedgers: RanchEconomyLedgerMap;
    }) => Promise<void>;
  }): Promise<RanchSellLiveAnimalResult> {
    const actorUid = typeof params.actorUid === 'string' ? params.actorUid.trim() : '';
    const animalId = typeof params.animalId === 'string' ? params.animalId.trim() : '';
    const txId = typeof params.txId === 'string' ? params.txId.trim().slice(0, 80) : undefined;

    if (!actorUid || !animalId) {
      return {
        ok: false,
        txId,
        animalId,
        saleCategory: 'live_animal_sale',
        goldEarned: 0,
        code: 'INVALID_REQUEST',
        message: 'တိရစ္ဆာန် ရောင်းချမှု အချက်အလက် မမှန်ကန်ပါ',
      };
    }

    if (txId) {
      const cached = this.processedAnimalSaleTx.get(`${actorUid}:${txId}`);
      if (cached) return { ...cached, deduplicated: true };
    }

    if (this.inFlightUsers.has(actorUid)) {
      return {
        ok: false,
        txId,
        animalId,
        saleCategory: 'live_animal_sale',
        goldEarned: 0,
        code: 'TRADE_IN_PROGRESS',
        message: 'အရောင်းအဝယ် လုပ်ဆောင်နေဆဲ ဖြစ်ပါသည် (ခဏစောင့်ပါ)',
      };
    }

    const animal = params.livestockService.getAnimal(animalId);
    if (!animal) {
      return {
        ok: false,
        txId,
        animalId,
        saleCategory: 'live_animal_sale',
        goldEarned: 0,
        code: 'ANIMAL_NOT_FOUND',
        message: 'တိရစ္ဆာန် မတွေ့ရှိပါ',
      };
    }
    if (animal.ownerId !== actorUid) {
      return {
        ok: false,
        txId,
        animalId,
        animalType: animal.animalType,
        saleCategory: 'live_animal_sale',
        goldEarned: 0,
        code: 'NOT_OWNER',
        message: 'သင့်ပိုင်ဆိုင်သော တိရစ္ဆာန်ကိုသာ ရောင်းချနိုင်ပါသည်',
      };
    }

    const sellGuard = canSellAnimalOnce(animal, 'live_animal_sale');
    if (!sellGuard.ok) {
      return {
        ok: false,
        txId,
        animalId,
        animalType: animal.animalType,
        saleCategory: 'live_animal_sale',
        goldEarned: 0,
        code: animal.sold || animal.status === 'sold' ? 'ALREADY_SOLD' : 'NOT_ADULT',
        message: sellGuard.reason || 'ဤတိရစ္ဆာန်ကို ရောင်းချ၍ မရပါ',
      };
    }

    // Reject if animal participates in any active breeding job
    const activeJob = Object.values(params.livestockCareService.serializeBreedingJobs()).find(
      (j) =>
        j.ownerId === actorUid &&
        (j.status === 'gestating' || j.status === 'waiting_capacity') &&
        (j.maleAnimalId === animalId || j.femaleAnimalId === animalId)
    );
    if (activeJob || animal.activeBreedingJobId) {
      return {
        ok: false,
        txId,
        animalId,
        animalType: animal.animalType,
        saleCategory: 'live_animal_sale',
        goldEarned: 0,
        code: 'ACTIVE_BREEDING_LOCK',
        message: 'မျိုးပွားနေဆဲ (သို့မဟုတ် နေရာလွတ်စောင့်နေဆဲ) တိရစ္ဆာန်ကို ရောင်းချ၍ မရပါ',
      };
    }

    const salePrice = getLiveAnimalSalePrice(animal.animalType);
    const econ = getLivestockConfig(animal.animalType);
    const prevAnimalSnap = params.livestockService.getAnimal(animalId)!;
    const prevLedgerSnap = this.ledgers.has(actorUid)
      ? cloneLedger(this.ledgers.get(actorUid)!)
      : null;

    const soldRecord: RanchAnimalRecord = {
      ...prevAnimalSnap,
      sold: true,
      status: 'sold',
      soldCategory: 'live_animal_sale',
      soldAt: Math.round(params.nowMs),
      assignedBuildingId: null,
      activeBreedingJobId: null,
      breedingStatus: {
        ...prevAnimalSnap.breedingStatus,
        eligible: false,
      },
      productionStatus: {
        ...prevAnimalSnap.productionStatus,
        active: false,
        pausedReason: 'sold',
      },
    };

    this.inFlightUsers.add(actorUid);
    try {
      params.livestockService.replaceAnimalRecord(soldRecord);
      this.appendTransaction(
        actorUid,
        {
          type: 'live_animal_sale',
          gameDay: params.currentGameDay,
          timestampMs: params.nowMs,
          animalType: animal.animalType,
          animalId,
          quantity: 1,
          goldAmount: salePrice,
        },
        txId ? `asale_${txId}` : undefined
      );

      const credit = await params.economyLedger.creditAuthoritativeGoldAtomic({
        uid: actorUid,
        amount: salePrice,
        persist: async (economy) => {
          await params.persistAll({
            economy,
            ranchAnimals: params.livestockService.serializeAnimals(),
            ranchEconomyLedgers: this.serializeEconomyLedgers(),
          });
        },
      });

      if (!credit.ok) {
        params.livestockService.replaceAnimalRecord(prevAnimalSnap);
        if (prevLedgerSnap) this.ledgers.set(actorUid, prevLedgerSnap);
        else this.ledgers.delete(actorUid);
        return {
          ok: false,
          txId,
          animalId,
          animalType: animal.animalType,
          saleCategory: 'live_animal_sale',
          goldEarned: 0,
          remainingGold: credit.balance,
          code: credit.code || 'SALE_FAILED',
          message: credit.reason || 'တိရစ္ဆာန် ရောင်းချမှု သိမ်းဆည်းရာတွင် အမှားဖြစ်ပေါ်ခဲ့ပါသည်',
        };
      }

      const success: RanchSellLiveAnimalResult = {
        ok: true,
        txId,
        animalId,
        animalType: animal.animalType,
        saleCategory: 'live_animal_sale',
        goldEarned: salePrice,
        remainingGold: credit.balance,
        message: `${econ.emoji} အရွယ်ရောက်ပြီးသား ${econ.name} ကို ${salePrice.toLocaleString()} Gold ဖြင့် အောင်မြင်စွာ ရောင်းချပြီးပါပြီ!`,
        soldAnimal: soldRecord,
        ranchAnimals: params.livestockService.serializeAnimals(),
        ranchEconomyLedger: this.getPlayerLedger(actorUid),
      };
      if (txId) this.rememberBounded(this.processedAnimalSaleTx, `${actorUid}:${txId}`, success);
      return success;
    } finally {
      this.inFlightUsers.delete(actorUid);
    }
  }
}
