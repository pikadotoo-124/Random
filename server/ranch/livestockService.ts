/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'crypto';
import {
  getLivestockConfig,
  isLivestockKind,
  LIVESTOCK_ECONOMY_CONFIG,
} from '../../src/game/data/LivestockEconomy';
import { getRanchPlotById, RANCH_PLOT_BY_ID } from '../../src/game/data/RanchPlots';
import { sanitizeOwnerName } from '../../src/game/systems/FarmPlotOwnershipSystem';
import type {
  LivestockGender,
  LivestockKind,
  RanchAnimalRecord,
  RanchAnimalsMap,
} from '../../src/game/types';
import type { FarmPlotServerLedger } from '../farm/farmPlotService';
import type { RanchLandService } from './ranchLandService';
import type { RanchBuildingService } from './ranchBuildingService';
import { getBuildingTypeForAnimal } from '../../src/game/data/RanchBuildings';

export interface RanchAnimalPurchaseResult {
  ok: boolean;
  txId?: string;
  animalType: string;
  ranchPlotId: string;
  code?:
    | 'INVALID_PLAYER'
    | 'INVALID_ANIMAL_TYPE'
    | 'PLOT_NOT_FOUND'
    | 'PLOT_NOT_OWNED'
    | 'PLOT_TYPE_MISMATCH'
    | 'PLOT_CAPACITY_FULL'
    | 'PLAYER_CAPACITY_FULL'
    | 'INSUFFICIENT_GOLD'
    | 'PURCHASE_IN_PROGRESS'
    | 'LEDGER_UNVERIFIED'
    | 'PERSIST_FAILED'
    | string;
  message: string;
  animal?: RanchAnimalRecord;
  remainingGold?: number;
  ranchAnimals?: RanchAnimalsMap;
  deduplicated?: boolean;
}

const MAX_TX_CACHE = 500;

function generateAnimalId(animalType: LivestockKind): string {
  const rand = crypto.randomBytes(6).toString('hex');
  return `anm_${animalType}_${Date.now().toString(36)}_${rand}`;
}

function normalizeGender(raw: unknown, fallback: LivestockGender): LivestockGender {
  if (raw === 'male' || raw === 'female') return raw;
  return fallback;
}

/**
 * Step 87: Server-authoritative Livestock Ownership & Purchase Service.
 *
 * Security & Integrity Guarantees:
 * - Strictly isolated storage key (`ranchAnimals`) — never mutates `ranchPlotOwners`,
 *   `landParcelOwners`, `farmPlotOwners`, or `player_save:${uid}` V2 save blobs.
 * - Authenticated `buyerUid` comes strictly from verified session socket (never client payload).
 * - Purchase price, growth stage (`'baby'`), age (`0`), unique `animalId`, ownership,
 *   and initial status (`'owned'`) are set strictly server-side from `LIVESTOCK_ECONOMY_CONFIG`.
 * - Enforces target Ranch Plot ownership (from Step 86 `RanchLandService`) and compatible `plotType`.
 * - Enforces configurable `maxPerPlot` and `maxPerPlayer` limits per species.
 * - Atomic Gold verification, debit, animal creation, and storage commit via `FarmPlotServerLedger`.
 * - Full rollback on storage write failure (neither Gold nor animal leaks).
 * - Idempotent via per-buyer `txId` cache AND per-buyer in-flight lock so double-clicks,
 *   retries, or concurrent purchase requests can never double-deduct Gold.
 * - NO live production, NO egg/milk inventory deposits, NO auto-death, NO breeding execution,
 *   NO animal selling/transferring in Step 87 (reserved for Steps 88–90).
 */
export class LivestockService {
  private animals = new Map<string, RanchAnimalRecord>();
  private inFlightBuyers = new Set<string>();
  private processedTx = new Map<string, RanchAnimalPurchaseResult>();

  public hydrateFromStorage(raw: unknown): void {
    this.animals.clear();
    if (!raw || typeof raw !== 'object') return;
    for (const [id, rec] of Object.entries(raw as Record<string, any>)) {
      if (!rec || typeof rec !== 'object') continue;
      if (!isLivestockKind(rec.animalType)) continue;
      if (typeof rec.ownerId !== 'string' || !rec.ownerId.trim()) continue;
      if (typeof rec.ranchPlotId !== 'string' || !RANCH_PLOT_BY_ID.has(rec.ranchPlotId)) continue;
      const cfg = getLivestockConfig(rec.animalType);
      const cleanId = typeof rec.animalId === 'string' && rec.animalId.trim() ? rec.animalId.trim() : id;
      const gender = normalizeGender(rec.gender, cfg.defaultGender);
      const growthStage =
        rec.growthStage === 'baby' || rec.growthStage === 'juvenile' || rec.growthStage === 'adult'
          ? rec.growthStage
          : 'baby';
      const healthStatus =
        rec.healthStatus === 'healthy' || rec.healthStatus === 'hungry' || rec.healthStatus === 'resting'
          ? rec.healthStatus
          : 'healthy';
      const sold = rec.sold === true || rec.status === 'sold';
      const soldCategory =
        rec.soldCategory === 'live_animal_sale' || rec.soldCategory === 'meat_product_sale'
          ? rec.soldCategory
          : null;

      this.animals.set(cleanId, {
        animalId: cleanId,
        animalType: rec.animalType,
        gender,
        ownerId: rec.ownerId.trim(),
        ownerName: sanitizeOwnerName(rec.ownerName, 'Settler'),
        ranchPlotId: rec.ranchPlotId,
        purchasePrice:
          typeof rec.purchasePrice === 'number' && Number.isFinite(rec.purchasePrice) && rec.purchasePrice >= 0
            ? Math.round(rec.purchasePrice)
            : cfg.purchasePrice,
        purchasedAt:
          typeof rec.purchasedAt === 'number' && Number.isFinite(rec.purchasedAt) && rec.purchasedAt > 0
            ? rec.purchasedAt
            : 0,
        status: sold ? 'sold' : 'owned',
        growthStage,
        ageGameDays:
          typeof rec.ageGameDays === 'number' && Number.isFinite(rec.ageGameDays) && rec.ageGameDays >= 0
            ? rec.ageGameDays
            : 0,
        growthProgress:
          typeof rec.growthProgress === 'number' && Number.isFinite(rec.growthProgress)
            ? Math.max(0, Math.min(100, rec.growthProgress))
            : 0,
        isOffspring: rec.isOffspring === true,
        breedingStatus: {
          eligible: rec.breedingStatus?.eligible === true,
          cooldownUntilDay:
            typeof rec.breedingStatus?.cooldownUntilDay === 'number' &&
            Number.isFinite(rec.breedingStatus.cooldownUntilDay)
              ? Math.max(0, rec.breedingStatus.cooldownUntilDay)
              : 0,
          lastBredDay:
            typeof rec.breedingStatus?.lastBredDay === 'number' && Number.isFinite(rec.breedingStatus.lastBredDay)
              ? rec.breedingStatus.lastBredDay
              : null,
          totalOffspring:
            typeof rec.breedingStatus?.totalOffspring === 'number' &&
            Number.isFinite(rec.breedingStatus.totalOffspring)
              ? Math.max(0, Math.floor(rec.breedingStatus.totalOffspring))
              : 0,
          parentIds: Array.isArray(rec.breedingStatus?.parentIds)
            ? rec.breedingStatus.parentIds.filter((p: unknown): p is string => typeof p === 'string')
            : [],
        },
        productionStatus: {
          active: rec.productionStatus?.active === true,
          pausedReason:
            rec.productionStatus?.pausedReason === 'growing' ||
            rec.productionStatus?.pausedReason === 'no_structure' ||
            rec.productionStatus?.pausedReason === 'unfed' ||
            rec.productionStatus?.pausedReason === 'not_applicable' ||
            rec.productionStatus?.pausedReason === null
              ? rec.productionStatus.pausedReason
              : cfg.dailyProduction.enabled
                ? 'growing'
                : 'not_applicable',
          storedProductCount:
            typeof rec.productionStatus?.storedProductCount === 'number' &&
            Number.isFinite(rec.productionStatus.storedProductCount)
              ? Math.max(0, Math.floor(rec.productionStatus.storedProductCount))
              : 0,
          lastProducedDay:
            typeof rec.productionStatus?.lastProducedDay === 'number' &&
            Number.isFinite(rec.productionStatus.lastProducedDay)
              ? rec.productionStatus.lastProducedDay
              : null,
        },
        healthStatus,
        isFedToday: rec.isFedToday === true,
        sold,
        soldCategory,
        soldAt:
          typeof rec.soldAt === 'number' && Number.isFinite(rec.soldAt) ? rec.soldAt : null,
        assignedBuildingId:
          typeof rec.assignedBuildingId === 'string' && rec.assignedBuildingId.trim()
            ? rec.assignedBuildingId.trim()
            : null,
        lastFedDay:
          typeof rec.lastFedDay === 'number' && Number.isFinite(rec.lastFedDay)
            ? Math.floor(rec.lastFedDay)
            : null,
        lastFedAt:
          typeof rec.lastFedAt === 'number' && Number.isFinite(rec.lastFedAt)
            ? Math.round(rec.lastFedAt)
            : null,
        hungerLevel:
          typeof rec.hungerLevel === 'number' && Number.isFinite(rec.hungerLevel)
            ? Math.max(0, Math.floor(rec.hungerLevel))
            : 0,
        lastGrowthProcessedDay:
          typeof rec.lastGrowthProcessedDay === 'number' && Number.isFinite(rec.lastGrowthProcessedDay)
            ? Math.floor(rec.lastGrowthProcessedDay)
            : null,
        targetGrowthDays:
          typeof rec.targetGrowthDays === 'number' && Number.isFinite(rec.targetGrowthDays) && rec.targetGrowthDays > 0
            ? Math.round(rec.targetGrowthDays)
            : undefined,
        activeBreedingJobId:
          typeof rec.activeBreedingJobId === 'string' && rec.activeBreedingJobId.trim()
            ? rec.activeBreedingJobId.trim()
            : null,
      });
    }
  }

  public serializeAnimals(): RanchAnimalsMap {
    const out: RanchAnimalsMap = {};
    for (const [id, rec] of this.animals.entries()) {
      out[id] = {
        ...rec,
        breedingStatus: {
          ...rec.breedingStatus,
          parentIds: [...rec.breedingStatus.parentIds],
        },
        productionStatus: { ...rec.productionStatus },
      };
    }
    return out;
  }

  public getAnimal(animalId: string): RanchAnimalRecord | undefined {
    const rec = this.animals.get(animalId);
    if (!rec) return undefined;
    return {
      ...rec,
      breedingStatus: {
        ...rec.breedingStatus,
        parentIds: [...rec.breedingStatus.parentIds],
      },
      productionStatus: { ...rec.productionStatus },
    };
  }

  public getAnimalsByOwner(ownerId: string): RanchAnimalRecord[] {
    const out: RanchAnimalRecord[] = [];
    for (const rec of this.animals.values()) {
      if (rec.ownerId === ownerId && !rec.sold && rec.status === 'owned') {
        out.push({
          ...rec,
          breedingStatus: { ...rec.breedingStatus, parentIds: [...rec.breedingStatus.parentIds] },
          productionStatus: { ...rec.productionStatus },
        });
      }
    }
    return out;
  }

  public getAnimalsByPlot(plotId: string, animalType?: LivestockKind): RanchAnimalRecord[] {
    const out: RanchAnimalRecord[] = [];
    for (const rec of this.animals.values()) {
      if (rec.ranchPlotId === plotId && !rec.sold && rec.status === 'owned') {
        if (!animalType || rec.animalType === animalType) {
          out.push(rec);
        }
      }
    }
    return out;
  }

  public getAllOwnedAnimals(): RanchAnimalRecord[] {
    const out: RanchAnimalRecord[] = [];
    for (const rec of this.animals.values()) {
      if (!rec.sold && rec.status === 'owned') {
        out.push({
          ...rec,
          breedingStatus: { ...rec.breedingStatus, parentIds: [...rec.breedingStatus.parentIds] },
          productionStatus: { ...rec.productionStatus },
        });
      }
    }
    return out;
  }

  /** Step 89 internal mutation helpers used strictly by server-authoritative LivestockCareService */
  public replaceAnimalRecord(record: RanchAnimalRecord): void {
    this.animals.set(record.animalId, {
      ...record,
      breedingStatus: { ...record.breedingStatus, parentIds: [...record.breedingStatus.parentIds] },
      productionStatus: { ...record.productionStatus },
    });
  }

  public removeAnimalById(animalId: string): void {
    this.animals.delete(animalId);
  }

  public createUniqueAnimalId(animalType: LivestockKind): string {
    let candidate = generateAnimalId(animalType);
    while (this.animals.has(candidate)) {
      candidate = generateAnimalId(animalType);
    }
    return candidate;
  }

  public getAnimalsInBuilding(buildingId: string): RanchAnimalRecord[] {
    const out: RanchAnimalRecord[] = [];
    for (const rec of this.animals.values()) {
      if (!rec.sold && rec.status === 'owned' && rec.assignedBuildingId === buildingId) {
        out.push(rec);
      }
    }
    return out;
  }

  public unassignAnimalsFromBuilding(buildingId: string): string[] {
    const affected: string[] = [];
    for (const [id, rec] of this.animals.entries()) {
      if (rec.assignedBuildingId === buildingId) {
        this.animals.set(id, { ...rec, assignedBuildingId: null });
        affected.push(id);
      }
    }
    return affected;
  }

  public rollbackUnassign(animalIds: string[], buildingId: string): void {
    for (const id of animalIds) {
      const rec = this.animals.get(id);
      if (rec) this.animals.set(id, { ...rec, assignedBuildingId: buildingId });
    }
  }

  /**
   * Step 88: Owner-authoritative single-location animal assignment into a Ranch Building.
   * - Enforces owner UID match on BOTH animal and building.
   * - Enforces matching building type & Ranch Plot ID.
   * - Enforces Step 87 `maxPerPlot` / building capacity limit.
   * - Single-location guarantee: assigning to Building B moves the animal out of Building A atomically.
   */
  public async assignAnimalToBuildingAtomic(params: {
    txId?: unknown;
    animalId: unknown;
    buildingId: unknown;
    actorUid: string;
    ranchBuildingService: RanchBuildingService;
    persist?: (ranchAnimals: RanchAnimalsMap) => Promise<void>;
  }): Promise<{
    ok: boolean;
    txId?: string;
    animalId: string;
    buildingId: string | null;
    code?: string;
    message: string;
    animal?: RanchAnimalRecord;
    ranchAnimals?: RanchAnimalsMap;
  }> {
    const txId = typeof params.txId === 'string' ? params.txId.trim().slice(0, 80) : undefined;
    const animalId = typeof params.animalId === 'string' ? params.animalId.trim() : '';
    const buildingId =
      params.buildingId === null || params.buildingId === undefined || params.buildingId === ''
        ? null
        : typeof params.buildingId === 'string'
          ? params.buildingId.trim()
          : '';
    const actorUid = typeof params.actorUid === 'string' ? params.actorUid.trim() : '';

    if (!actorUid) {
      return { ok: false, txId, animalId, buildingId, code: 'INVALID_PLAYER', message: 'အတည်ပြုချက် မမှန်ကန်ပါ' };
    }
    const animal = this.animals.get(animalId);
    if (!animal || animal.sold || animal.status !== 'owned') {
      return { ok: false, txId, animalId, buildingId, code: 'ANIMAL_NOT_FOUND', message: 'တိရစ္ဆာန်ကို ရှာမတွေ့ပါ' };
    }
    if (animal.ownerId !== actorUid) {
      return {
        ok: false,
        txId,
        animalId,
        buildingId,
        code: 'NOT_ANIMAL_OWNER',
        message: 'ပိုင်ရှင်ကသာ ဤတိရစ္ဆာန်ကို ရွှေ့ပြောင်း/ထည့်သွင်းနိုင်ပါသည်',
      };
    }

    const prevBuildingId = animal.assignedBuildingId ?? null;
    const cfg = getLivestockConfig(animal.animalType);

    if (buildingId !== null) {
      const building = params.ranchBuildingService.getBuilding(buildingId);
      if (!building) {
        return {
          ok: false,
          txId,
          animalId,
          buildingId,
          code: 'BUILDING_NOT_FOUND',
          message: 'မွေးမြူရေးအဆောက်အအုံကို ရှာမတွေ့ပါ',
        };
      }
      if (building.ownerId !== actorUid) {
        return {
          ok: false,
          txId,
          animalId,
          buildingId,
          code: 'NOT_BUILDING_OWNER',
          message: 'အခြားကစားသမား၏ ခြံထဲသို့ တိရစ္ဆာန်ထည့်သွင်း၍ မရပါ',
        };
      }
      const requiredBuildingType = getBuildingTypeForAnimal(animal.animalType);
      if (building.type !== requiredBuildingType) {
        return {
          ok: false,
          txId,
          animalId,
          buildingId,
          code: 'BUILDING_TYPE_MISMATCH',
          message: `${cfg.name} ကို ${cfg.requiredStructureLabel} ထဲသို့သာ ထည့်သွင်းနိုင်ပါသည်`,
        };
      }
      if (building.ranchPlotId !== animal.ranchPlotId) {
        return {
          ok: false,
          txId,
          animalId,
          buildingId,
          code: 'PLOT_MISMATCH',
          message: 'တိရစ္ဆာန်သည် သက်ဆိုင်ရာ Ranch Plot အတွင်းရှိ အဆောက်အအုံတွင်သာ နေထိုင်နိုင်ပါသည်',
        };
      }
      const cap = Math.min(building.capacity, cfg.maxPerPlot);
      const currentCount = this.getAnimalsInBuilding(building.buildingId).filter(
        (a) => a.animalId !== animalId
      ).length;
      if (currentCount >= cap) {
        return {
          ok: false,
          txId,
          animalId,
          buildingId,
          code: 'BUILDING_CAPACITY_FULL',
          message: `ဤခြံတွင် ${cfg.name} အများဆုံး (${cap} ကောင်) ပြည့်နေပါပြီ`,
        };
      }
    }

    const updated: RanchAnimalRecord = { ...animal, assignedBuildingId: buildingId };
    this.animals.set(animalId, updated);
    try {
      if (params.persist) await params.persist(this.serializeAnimals());
    } catch {
      this.animals.set(animalId, { ...animal, assignedBuildingId: prevBuildingId });
      return {
        ok: false,
        txId,
        animalId,
        buildingId,
        code: 'PERSIST_FAILED',
        message: 'တိရစ္ဆာန်နေရာ သိမ်းဆည်းမှု မအောင်မြင်ပါ',
      };
    }

    return {
      ok: true,
      txId,
      animalId,
      buildingId,
      message:
        buildingId !== null
          ? `${cfg.emoji} ${cfg.name} ကို ${cfg.requiredStructureLabel} ထဲသို့ အောင်မြင်စွာ ထည့်သွင်းပြီးပါပြီ!`
          : `${cfg.emoji} ${cfg.name} ကို ခြံထဲမှ ပြန်လည်ထုတ်ယူပြီးပါပြီ`,
      animal: { ...updated },
      ranchAnimals: this.serializeAnimals(),
    };
  }

  public updateOwnerDisplayName(uid: string, nextName: string): boolean {
    const cleanUid = typeof uid === 'string' ? uid.trim() : '';
    const cleanName = sanitizeOwnerName(nextName, 'Settler');
    if (!cleanUid) return false;
    let changed = false;
    for (const [id, rec] of this.animals.entries()) {
      if (rec.ownerId === cleanUid && rec.ownerName !== cleanName) {
        this.animals.set(id, { ...rec, ownerName: cleanName });
        changed = true;
      }
    }
    return changed;
  }

  private rememberTx(key: string, result: RanchAnimalPurchaseResult): void {
    if (this.processedTx.has(key)) this.processedTx.delete(key);
    this.processedTx.set(key, result);
    if (this.processedTx.size > MAX_TX_CACHE) {
      const oldest = this.processedTx.keys().next().value;
      if (oldest !== undefined) this.processedTx.delete(oldest);
    }
  }

  public async purchaseAnimalAtomic(params: {
    txId?: unknown;
    animalType: unknown;
    ranchPlotId: unknown;
    requestedGender?: unknown;
    buyerUid: string;
    buyerName: unknown;
    farmLedger: FarmPlotServerLedger;
    ranchLandService: RanchLandService;
    persist?: (ranchAnimals: RanchAnimalsMap, goldBalances: Record<string, number>) => Promise<void>;
  }): Promise<RanchAnimalPurchaseResult> {
    const rawTxId =
      typeof params.txId === 'string' && params.txId.trim().length > 0
        ? params.txId.trim().slice(0, 80)
        : undefined;
    const rawAnimalType = typeof params.animalType === 'string' ? params.animalType.trim() : '';
    const ranchPlotId = typeof params.ranchPlotId === 'string' ? params.ranchPlotId.trim() : '';
    const buyerUid = typeof params.buyerUid === 'string' ? params.buyerUid.trim() : '';

    if (!buyerUid) {
      return {
        ok: false,
        txId: rawTxId,
        animalType: rawAnimalType,
        ranchPlotId,
        code: 'INVALID_PLAYER',
        message: 'ကစားသမားအတည်ပြုချက် မမှန်ကန်ပါ',
      };
    }

    if (rawTxId) {
      const cached = this.processedTx.get(`${buyerUid}:${rawTxId}`);
      if (cached) {
        return {
          ...cached,
          remainingGold: params.farmLedger.getPlayerGold(buyerUid),
          ranchAnimals: this.serializeAnimals(),
          deduplicated: true,
        };
      }
    }

    if (!isLivestockKind(rawAnimalType)) {
      return {
        ok: false,
        txId: rawTxId,
        animalType: rawAnimalType,
        ranchPlotId,
        code: 'INVALID_ANIMAL_TYPE',
        message: 'တိရစ္ဆာန်အမျိုးအစား မမှန်ကန်ပါ',
        remainingGold: params.farmLedger.getPlayerGold(buyerUid),
      };
    }

    const cfg = LIVESTOCK_ECONOMY_CONFIG[rawAnimalType];
    const plotDef = getRanchPlotById(ranchPlotId);
    if (!plotDef) {
      return {
        ok: false,
        txId: rawTxId,
        animalType: rawAnimalType,
        ranchPlotId,
        code: 'PLOT_NOT_FOUND',
        message: 'မွေးမြူရေးမြေကွက်ကို ရှာမတွေ့ပါ',
        remainingGold: params.farmLedger.getPlayerGold(buyerUid),
      };
    }

    if (plotDef.plotType !== cfg.requiredPlotType) {
      const recommendedPlot = getRanchPlotById(cfg.recommendedPlotId);
      const plotLabel = recommendedPlot?.shortLabel || cfg.requiredPlotType;
      return {
        ok: false,
        txId: rawTxId,
        animalType: rawAnimalType,
        ranchPlotId,
        code: 'PLOT_TYPE_MISMATCH',
        message: `${cfg.name} ဝယ်ယူရန် ${plotLabel} မြေကွက်အမျိုးအစား လိုအပ်ပါသည်`,
        remainingGold: params.farmLedger.getPlayerGold(buyerUid),
      };
    }

    if (this.inFlightBuyers.has(buyerUid)) {
      return {
        ok: false,
        txId: rawTxId,
        animalType: rawAnimalType,
        ranchPlotId,
        code: 'PURCHASE_IN_PROGRESS',
        message: 'တိရစ္ဆာန်ဝယ်ယူမှု လုပ်ဆောင်နေဆဲ ဖြစ်ပါသည် (ခဏစောင့်ပါ)',
        remainingGold: params.farmLedger.getPlayerGold(buyerUid),
      };
    }

    this.inFlightBuyers.add(buyerUid);
    let createdAnimal: RanchAnimalRecord | undefined;

    try {
      const debitRes = await params.farmLedger.debitAuthoritativeGoldWithCommitAtomic({
        uid: buyerUid,
        amount: cfg.purchasePrice,
        validateBeforeDebit: () => {
          const ownerRec = params.ranchLandService.getOwner(ranchPlotId);
          if (!ownerRec || ownerRec.ownerId !== buyerUid) {
            return {
              ok: false,
              code: 'PLOT_NOT_OWNED',
              reason: `${plotDef.shortLabel} ကို အရင်ဝယ်ယူပိုင်ဆိုင်မှသာ ${cfg.name} ဝယ်ယူနိုင်ပါသည်`,
            };
          }

          const plotCount = this.getAnimalsByPlot(ranchPlotId, rawAnimalType).length;
          if (plotCount >= cfg.maxPerPlot) {
            return {
              ok: false,
              code: 'PLOT_CAPACITY_FULL',
              reason: `${plotDef.shortLabel} တွင် ${cfg.name} အများဆုံး (${cfg.maxPerPlot} ကောင်) ပြည့်နေပါပြီ`,
            };
          }

          const playerSpeciesCount = this.getAnimalsByOwner(buyerUid).filter(
            (a) => a.animalType === rawAnimalType
          ).length;
          if (playerSpeciesCount >= cfg.maxPerPlayer) {
            return {
              ok: false,
              code: 'PLAYER_CAPACITY_FULL',
              reason: `သင်၏ ${cfg.name} အရေအတွက် အများဆုံး (${cfg.maxPerPlayer} ကောင်) ပြည့်နေပါပြီ`,
            };
          }

          return { ok: true };
        },
        commitState: () => {
          const newId = generateAnimalId(rawAnimalType);
          const gender = normalizeGender(params.requestedGender, cfg.defaultGender);
          createdAnimal = {
            animalId: newId,
            animalType: rawAnimalType,
            gender,
            ownerId: buyerUid,
            ownerName: sanitizeOwnerName(params.buyerName, 'Settler'),
            ranchPlotId: plotDef.id,
            purchasePrice: cfg.purchasePrice,
            purchasedAt: Date.now(),
            status: 'owned',
            growthStage: 'baby',
            ageGameDays: 0,
            growthProgress: 0,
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
              pausedReason: cfg.dailyProduction.enabled ? 'growing' : 'not_applicable',
              storedProductCount: 0,
              lastProducedDay: null,
            },
            healthStatus: 'healthy',
            isFedToday: false,
            sold: false,
            soldCategory: null,
            soldAt: null,
          };
          this.animals.set(newId, createdAnimal);
        },
        rollbackState: () => {
          if (createdAnimal) {
            this.animals.delete(createdAnimal.animalId);
            createdAnimal = undefined;
          }
        },
        persist: async (goldBalances) => {
          if (params.persist) {
            await params.persist(this.serializeAnimals(), goldBalances);
          }
        },
      });

      if (!debitRes.ok) {
        return {
          ok: false,
          txId: rawTxId,
          animalType: rawAnimalType,
          ranchPlotId,
          code: debitRes.code || 'PURCHASE_FAILED',
          message: debitRes.reason || `${cfg.name} ဝယ်ယူမှု မအောင်မြင်ပါ`,
          remainingGold: debitRes.balance,
        };
      }

      const successRes: RanchAnimalPurchaseResult = {
        ok: true,
        txId: rawTxId,
        animalType: rawAnimalType,
        ranchPlotId: plotDef.id,
        message: `${cfg.emoji} ${cfg.name} ၁ ကောင်ကို 🪙 ${cfg.purchasePrice.toLocaleString()} Gold ဖြင့် ${plotDef.shortLabel} အတွက် အောင်မြင်စွာ ဝယ်ယူပြီးပါပြီ!`,
        animal: createdAnimal ? { ...createdAnimal } : undefined,
        remainingGold: debitRes.balance,
        ranchAnimals: this.serializeAnimals(),
      };
      if (rawTxId) {
        this.rememberTx(`${buyerUid}:${rawTxId}`, successRes);
      }
      return successRes;
    } finally {
      this.inFlightBuyers.delete(buyerUid);
    }
  }
}
