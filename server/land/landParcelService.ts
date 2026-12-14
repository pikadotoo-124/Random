/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  getLandParcelById,
  HOMESTEAD_PARCEL_BY_ID,
  isLegacyProtectedRecord,
  reconcileLegacyLandParcels,
} from '../../src/game/data/HomesteadParcels';
import {
  LandParcelOwnerRecord,
  LandParcelsMap,
  PlacedBuilding,
} from '../../src/game/types';
import { sanitizeOwnerName } from '../../src/game/systems/FarmPlotOwnershipSystem';
import { FarmPlotServerLedger } from '../farm/farmPlotService';

export interface LandParcelPurchaseResult {
  ok: boolean;
  txId?: string;
  parcelId: string;
  code?:
    | 'INVALID_PLAYER'
    | 'PARCEL_NOT_FOUND'
    | 'PARCEL_ALREADY_OWNED'
    | 'PARCEL_LEGACY_PROTECTED'
    | 'INSUFFICIENT_GOLD'
    | 'PURCHASE_IN_PROGRESS'
    | 'LEDGER_UNVERIFIED'
    | 'PERSIST_FAILED'
    | string;
  message: string;
  owner?: LandParcelOwnerRecord;
  remainingGold?: number;
  landParcels?: LandParcelsMap;
  deduplicated?: boolean;
}

const MAX_TX_CACHE = 400;

export class LandParcelService {
  private parcels = new Map<string, LandParcelOwnerRecord>();
  private inFlightParcels = new Set<string>();
  private processedTx = new Map<string, LandParcelPurchaseResult>();

  public hydrateFromStorage(raw: unknown): void {
    this.parcels.clear();
    if (!raw || typeof raw !== 'object') return;
    for (const [id, rec] of Object.entries(raw as Record<string, any>)) {
      if (!rec || typeof rec !== 'object' || !HOMESTEAD_PARCEL_BY_ID.has(id)) continue;
      if (typeof rec.ownerId !== 'string' || !rec.ownerId.trim()) continue;
      this.parcels.set(id, {
        parcelId: id,
        ownerId: rec.ownerId.trim(),
        ownerName: sanitizeOwnerName(rec.ownerName, 'Settler'),
        purchasedAt:
          typeof rec.purchasedAt === 'number' && Number.isFinite(rec.purchasedAt)
            ? rec.purchasedAt
            : 0,
        pricePaid:
          typeof rec.pricePaid === 'number' && Number.isFinite(rec.pricePaid) ? rec.pricePaid : 0,
        grantedReason: rec.grantedReason === 'legacy_uid' ? 'legacy_uid' : 'purchased',
        ...(rec.legacyProtected ? { legacyProtected: true } : {}),
      });
    }
  }

  public serializeParcels(): LandParcelsMap {
    const out: LandParcelsMap = {};
    for (const [id, rec] of this.parcels.entries()) {
      out[id] = { ...rec };
    }
    return out;
  }

  public reconcileWithBuildings(
    placedBuildings: ReadonlyArray<PlacedBuilding>,
    resolveOwnerName?: (uid: string, b: PlacedBuilding) => string | undefined
  ): { changed: boolean; landParcels: LandParcelsMap } {
    const current = this.serializeParcels();
    const res = reconcileLegacyLandParcels(current, placedBuildings, resolveOwnerName);
    if (res.changed) {
      this.parcels.clear();
      for (const [id, rec] of Object.entries(res.nextParcels)) {
        this.parcels.set(id, { ...rec });
      }
    }
    return {
      changed: res.changed,
      landParcels: this.serializeParcels(),
    };
  }

  public updateOwnerDisplayName(uid: string, nextName: string): boolean {
    const cleanUid = typeof uid === 'string' ? uid.trim() : '';
    const cleanName = sanitizeOwnerName(nextName, 'Settler');
    if (!cleanUid) return false;
    let changed = false;
    for (const [id, rec] of this.parcels.entries()) {
      if (!isLegacyProtectedRecord(rec) && rec.ownerId === cleanUid && rec.ownerName !== cleanName) {
        this.parcels.set(id, { ...rec, ownerName: cleanName });
        changed = true;
      }
    }
    return changed;
  }

  private rememberTx(key: string, result: LandParcelPurchaseResult): void {
    if (this.processedTx.has(key)) this.processedTx.delete(key);
    this.processedTx.set(key, result);
    if (this.processedTx.size > MAX_TX_CACHE) {
      const oldest = this.processedTx.keys().next().value;
      if (oldest !== undefined) this.processedTx.delete(oldest);
    }
  }

  public async purchaseParcelAtomic(params: {
    txId?: unknown;
    parcelId: unknown;
    buyerUid: string;
    buyerName: unknown;
    farmLedger: FarmPlotServerLedger;
    persist?: (landParcels: LandParcelsMap, goldBalances: Record<string, number>) => Promise<void>;
  }): Promise<LandParcelPurchaseResult> {
    const rawTxId =
      typeof params.txId === 'string' && params.txId.trim().length > 0
        ? params.txId.trim().slice(0, 80)
        : undefined;
    const parcelId = typeof params.parcelId === 'string' ? params.parcelId.trim() : '';
    const buyerUid = typeof params.buyerUid === 'string' ? params.buyerUid.trim() : '';

    if (!buyerUid) {
      return {
        ok: false,
        txId: rawTxId,
        parcelId,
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
          landParcels: this.serializeParcels(),
          deduplicated: true,
        };
      }
    }

    const parcel = getLandParcelById(parcelId);
    if (!parcel) {
      return {
        ok: false,
        txId: rawTxId,
        parcelId,
        code: 'PARCEL_NOT_FOUND',
        message: 'မြေကွက်ကို ရှာမတွေ့ပါ',
        remainingGold: params.farmLedger.getPlayerGold(buyerUid),
      };
    }

    if (this.inFlightParcels.has(parcelId)) {
      return {
        ok: false,
        txId: rawTxId,
        parcelId,
        code: 'PURCHASE_IN_PROGRESS',
        message: 'ဝယ်ယူမှု လုပ်ဆောင်နေဆဲ ဖြစ်ပါသည် (ခဏစောင့်ပါ)',
        remainingGold: params.farmLedger.getPlayerGold(buyerUid),
      };
    }

    this.inFlightParcels.add(parcelId);
    let createdOwner: LandParcelOwnerRecord | undefined;

    try {
      const debitRes = await params.farmLedger.debitAuthoritativeGoldWithCommitAtomic({
        uid: buyerUid,
        amount: parcel.purchasePrice,
        validateBeforeDebit: () => {
          const existing = this.parcels.get(parcelId);
          if (!existing) return { ok: true };
          if (isLegacyProtectedRecord(existing)) {
            return {
              ok: false,
              code: 'PARCEL_LEGACY_PROTECTED',
              reason: `${parcel.label} သည် မူလကစားသမားပိုင် အဆောက်အအုံရှိနေသော မြေကွက် (Legacy Protected) ဖြစ်သောကြောင့် ဝယ်ယူ၍မရပါ`,
            };
          }
          return {
            ok: false,
            code: 'PARCEL_ALREADY_OWNED',
            reason:
              existing.ownerId === buyerUid
                ? `${parcel.label} ကို သင်ဝယ်ယူပိုင်ဆိုင်ပြီးသား ဖြစ်ပါသည်`
                : `${parcel.label} ကို ${existing.ownerName} က ပိုင်ဆိုင်ပြီးသား ဖြစ်ပါသည်`,
          };
        },
        commitState: () => {
          createdOwner = {
            parcelId: parcel.id,
            ownerId: buyerUid,
            ownerName: sanitizeOwnerName(params.buyerName, 'Settler'),
            purchasedAt: Date.now(),
            pricePaid: parcel.purchasePrice,
            grantedReason: 'purchased',
          };
          this.parcels.set(parcel.id, createdOwner);
        },
        rollbackState: () => {
          this.parcels.delete(parcel.id);
          createdOwner = undefined;
        },
        persist: async (goldBalances) => {
          if (params.persist) {
            await params.persist(this.serializeParcels(), goldBalances);
          }
        },
      });

      if (!debitRes.ok) {
        const existingOwner = this.parcels.get(parcelId);
        return {
          ok: false,
          txId: rawTxId,
          parcelId: parcel.id,
          code: debitRes.code || 'PURCHASE_FAILED',
          message: debitRes.reason || 'မြေကွက်ဝယ်ယူမှု မအောင်မြင်ပါ',
          owner: existingOwner,
          remainingGold: debitRes.balance,
        };
      }

      const successRes: LandParcelPurchaseResult = {
        ok: true,
        txId: rawTxId,
        parcelId: parcel.id,
        message: `${parcel.label} ကို 🪙 ${parcel.purchasePrice.toLocaleString()} Gold ဖြင့် အောင်မြင်စွာ ဝယ်ယူပြီးပါပြီ!`,
        owner: createdOwner,
        remainingGold: debitRes.balance,
        landParcels: this.serializeParcels(),
      };
      if (rawTxId) {
        this.rememberTx(`${buyerUid}:${rawTxId}`, successRes);
      }
      return successRes;
    } finally {
      this.inFlightParcels.delete(parcelId);
    }
  }
}
