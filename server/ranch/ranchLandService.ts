/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getRanchPlotById, RANCH_PLOT_BY_ID } from '../../src/game/data/RanchPlots';
import { sanitizeOwnerName } from '../../src/game/systems/FarmPlotOwnershipSystem';
import type { RanchPlotOwnerRecord, RanchPlotsMap } from '../../src/game/types';
import type { FarmPlotServerLedger } from '../farm/farmPlotService';

export interface RanchPlotPurchaseResult {
  ok: boolean;
  txId?: string;
  plotId: string;
  code?:
    | 'INVALID_PLAYER'
    | 'PLOT_NOT_FOUND'
    | 'PLOT_ALREADY_OWNED'
    | 'INSUFFICIENT_GOLD'
    | 'PURCHASE_IN_PROGRESS'
    | 'LEDGER_UNVERIFIED'
    | 'PERSIST_FAILED'
    | string;
  message: string;
  owner?: RanchPlotOwnerRecord;
  remainingGold?: number;
  ranchPlots?: RanchPlotsMap;
  deduplicated?: boolean;
}

const MAX_TX_CACHE = 400;

/**
 * Step 86: Server-authoritative Northern Ranch Zone Land Ownership Service.
 *
 * Security & Integrity Guarantees:
 * - Strictly isolated storage key (`ranchPlotOwners`) — never mutates Homestead `landParcelOwners`,
 *   Farm `farmPlotOwners`, or `player_save:${uid}` V2 save blobs.
 * - Authenticated `buyerUid` comes strictly from the verified server session socket (never client payload).
 * - Price comes strictly from the authoritative server `RANCH_PLOTS` catalog (never client payload).
 * - Atomic Gold verification, debit, ownership claim, and storage commit via `FarmPlotServerLedger`.
 * - Full rollback on storage persistence failure (neither Gold nor ownership leaks).
 * - Idempotent via per-buyer `txId` cache AND per-plot in-flight lock so double-clicks, retries,
 *   and concurrent buyers can never double-deduct Gold or overwrite ownership.
 * - NO sell, transfer, or refund actions in Step 86.
 */
export class RanchLandService {
  private plots = new Map<string, RanchPlotOwnerRecord>();
  private inFlightPlots = new Set<string>();
  private processedTx = new Map<string, RanchPlotPurchaseResult>();

  public hydrateFromStorage(raw: unknown): void {
    this.plots.clear();
    if (!raw || typeof raw !== 'object') return;
    for (const [id, rec] of Object.entries(raw as Record<string, any>)) {
      const def = RANCH_PLOT_BY_ID.get(id);
      if (!rec || typeof rec !== 'object' || !def) continue;
      if (typeof rec.ownerId !== 'string' || !rec.ownerId.trim()) continue;
      this.plots.set(id, {
        plotId: id,
        plotType: def.plotType,
        ownerId: rec.ownerId.trim(),
        ownerName: sanitizeOwnerName(rec.ownerName, 'Settler'),
        purchasedAt:
          typeof rec.purchasedAt === 'number' && Number.isFinite(rec.purchasedAt) && rec.purchasedAt > 0
            ? rec.purchasedAt
            : 0,
        purchasePrice:
          typeof rec.purchasePrice === 'number' && Number.isFinite(rec.purchasePrice) && rec.purchasePrice >= 0
            ? Math.round(rec.purchasePrice)
            : def.purchasePrice,
        status: 'owned',
        ...(Array.isArray(rec.buildingIds)
          ? { buildingIds: rec.buildingIds.filter((v: unknown): v is string => typeof v === 'string') }
          : {}),
        ...(Array.isArray(rec.animalIds)
          ? { animalIds: rec.animalIds.filter((v: unknown): v is string => typeof v === 'string') }
          : {}),
      });
    }
  }

  public serializePlots(): RanchPlotsMap {
    const out: RanchPlotsMap = {};
    for (const [id, rec] of this.plots.entries()) {
      out[id] = {
        ...rec,
        ...(rec.buildingIds ? { buildingIds: [...rec.buildingIds] } : {}),
        ...(rec.animalIds ? { animalIds: [...rec.animalIds] } : {}),
      };
    }
    return out;
  }

  public getOwner(plotId: string): RanchPlotOwnerRecord | undefined {
    const rec = this.plots.get(plotId);
    return rec ? { ...rec } : undefined;
  }

  public updateOwnerDisplayName(uid: string, nextName: string): boolean {
    const cleanUid = typeof uid === 'string' ? uid.trim() : '';
    const cleanName = sanitizeOwnerName(nextName, 'Settler');
    if (!cleanUid) return false;
    let changed = false;
    for (const [id, rec] of this.plots.entries()) {
      if (rec.ownerId === cleanUid && rec.ownerName !== cleanName) {
        this.plots.set(id, { ...rec, ownerName: cleanName });
        changed = true;
      }
    }
    return changed;
  }

  private rememberTx(key: string, result: RanchPlotPurchaseResult): void {
    if (this.processedTx.has(key)) this.processedTx.delete(key);
    this.processedTx.set(key, result);
    if (this.processedTx.size > MAX_TX_CACHE) {
      const oldest = this.processedTx.keys().next().value;
      if (oldest !== undefined) this.processedTx.delete(oldest);
    }
  }

  public async purchasePlotAtomic(params: {
    txId?: unknown;
    plotId: unknown;
    buyerUid: string;
    buyerName: unknown;
    farmLedger: FarmPlotServerLedger;
    persist?: (ranchPlots: RanchPlotsMap, goldBalances: Record<string, number>) => Promise<void>;
  }): Promise<RanchPlotPurchaseResult> {
    const rawTxId =
      typeof params.txId === 'string' && params.txId.trim().length > 0
        ? params.txId.trim().slice(0, 80)
        : undefined;
    const plotId = typeof params.plotId === 'string' ? params.plotId.trim() : '';
    const buyerUid = typeof params.buyerUid === 'string' ? params.buyerUid.trim() : '';

    if (!buyerUid) {
      return {
        ok: false,
        txId: rawTxId,
        plotId,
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
          ranchPlots: this.serializePlots(),
          deduplicated: true,
        };
      }
    }

    const plot = getRanchPlotById(plotId);
    if (!plot) {
      return {
        ok: false,
        txId: rawTxId,
        plotId,
        code: 'PLOT_NOT_FOUND',
        message: 'မွေးမြူရေးမြေကွက်ကို ရှာမတွေ့ပါ',
        remainingGold: params.farmLedger.getPlayerGold(buyerUid),
      };
    }

    if (this.inFlightPlots.has(plotId)) {
      return {
        ok: false,
        txId: rawTxId,
        plotId,
        code: 'PURCHASE_IN_PROGRESS',
        message: 'ဝယ်ယူမှု လုပ်ဆောင်နေဆဲ ဖြစ်ပါသည် (ခဏစောင့်ပါ)',
        remainingGold: params.farmLedger.getPlayerGold(buyerUid),
      };
    }

    this.inFlightPlots.add(plotId);
    let createdOwner: RanchPlotOwnerRecord | undefined;

    try {
      const debitRes = await params.farmLedger.debitAuthoritativeGoldWithCommitAtomic({
        uid: buyerUid,
        amount: plot.purchasePrice,
        validateBeforeDebit: () => {
          const existing = this.plots.get(plotId);
          if (!existing) return { ok: true };
          return {
            ok: false,
            code: 'PLOT_ALREADY_OWNED',
            reason:
              existing.ownerId === buyerUid
                ? `${plot.shortLabel} ကို သင်ဝယ်ယူပိုင်ဆိုင်ပြီးသား ဖြစ်ပါသည်`
                : `${plot.shortLabel} ကို ${existing.ownerName} က ပိုင်ဆိုင်ပြီးသား ဖြစ်ပါသည်`,
          };
        },
        commitState: () => {
          createdOwner = {
            plotId: plot.id,
            plotType: plot.plotType,
            ownerId: buyerUid,
            ownerName: sanitizeOwnerName(params.buyerName, 'Settler'),
            purchasedAt: Date.now(),
            purchasePrice: plot.purchasePrice,
            status: 'owned',
          };
          this.plots.set(plot.id, createdOwner);
        },
        rollbackState: () => {
          this.plots.delete(plot.id);
          createdOwner = undefined;
        },
        persist: async (goldBalances) => {
          if (params.persist) {
            await params.persist(this.serializePlots(), goldBalances);
          }
        },
      });

      if (!debitRes.ok) {
        const existingOwner = this.plots.get(plotId);
        return {
          ok: false,
          txId: rawTxId,
          plotId: plot.id,
          code: debitRes.code || 'PURCHASE_FAILED',
          message: debitRes.reason || 'မွေးမြူရေးမြေကွက် ဝယ်ယူမှု မအောင်မြင်ပါ',
          owner: existingOwner ? { ...existingOwner } : undefined,
          remainingGold: debitRes.balance,
        };
      }

      const successRes: RanchPlotPurchaseResult = {
        ok: true,
        txId: rawTxId,
        plotId: plot.id,
        message: `${plot.shortLabel} ကို 🪙 ${plot.purchasePrice.toLocaleString()} Gold ဖြင့် အောင်မြင်စွာ ဝယ်ယူပြီးပါပြီ!`,
        owner: createdOwner ? { ...createdOwner } : undefined,
        remainingGold: debitRes.balance,
        ranchPlots: this.serializePlots(),
      };
      if (rawTxId) {
        this.rememberTx(`${buyerUid}:${rawTxId}`, successRes);
      }
      return successRes;
    } finally {
      this.inFlightPlots.delete(plotId);
    }
  }
}
