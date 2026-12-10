/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ITEMS } from '../../src/game/constants';
import { validateGiftItemId } from '../../src/game/mailbox/giftCatalog';
import {
  InventorySlot,
  ItemId,
  MailboxGiftItem,
  MailboxInboxSummary,
  MailboxParcel,
  MailboxParcelStatus,
  PlacedBuilding,
} from '../../src/game/types';
import { EconomyPersistPayload, FarmPlotServerLedger } from '../farm/farmPlotService';
import { DOStorageAdapter } from '../save/playerSaveFoundation';

export type {
  MailboxGiftItem,
  MailboxInboxSummary,
  MailboxParcel,
  MailboxParcelStatus,
};

export const MAILBOX_STORAGE_PREFIX = 'mailbox_parcels:';
export const MAX_UNCLAIMED_PARCELS_PER_RECIPIENT = 20;
export const MAX_PARCEL_DISTINCT_ITEMS = 6;
export const MAX_PARCEL_ITEM_QTY = 99;
export const MAX_GIFT_NOTE_CHARS = 200;

const MAX_CLAIM_HISTORY_TO_RETAIN = 20;
const MAX_PROCESSED_TX_CACHE = 400;

export interface MailboxSendGiftResult {
  ok: boolean;
  txId?: string;
  code?:
    | 'INVALID_PLAYER'
    | 'CANNOT_GIFT_SELF'
    | 'MAILBOX_NOT_FOUND'
    | 'GIFT_ITEM_NOT_ALLOWED'
    | 'INVALID_ITEM'
    | 'INVALID_PARCEL'
    | 'NOTE_TOO_LONG'
    | 'MAILBOX_FULL'
    | 'INSUFFICIENT_ITEMS'
    | 'LEDGER_UNVERIFIED'
    | 'TRADE_IN_PROGRESS'
    | 'PERSIST_FAILED'
    | 'INVALID_QUANTITY';
  reason?: string;
  parcel?: MailboxParcel;
  recipientUid: string;
  recipientUnclaimedCount?: number;
  senderInventorySlots?: InventorySlot[];
  deduplicated?: boolean;
}

export interface MailboxClaimParcelResult {
  ok: boolean;
  txId?: string;
  parcelId: string;
  code?:
    | 'INVALID_PLAYER'
    | 'PARCEL_NOT_FOUND'
    | 'UNAUTHORIZED'
    | 'ALREADY_CLAIMED'
    | 'INVENTORY_FULL'
    | 'LEDGER_UNVERIFIED'
    | 'TRADE_IN_PROGRESS'
    | 'PERSIST_FAILED';
  reason?: string;
  slotsNeeded?: number;
  parcel?: MailboxParcel;
  unclaimedCount: number;
  parcels: MailboxParcel[];
  inventorySlots?: InventorySlot[];
  deduplicated?: boolean;
}

function generateParcelId(): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `parcel_${Date.now()}_${rand}`;
}

export function sanitizeGiftNote(rawNote: unknown): { ok: boolean; note: string } {
  if (rawNote === undefined || rawNote === null) {
    return { ok: true, note: '' };
  }
  if (typeof rawNote !== 'string') {
    return { ok: true, note: '' };
  }
  // Strip unsafe control characters (keep spaces and tabs collapsed nicely, preserve single linebreaks/spaces)
  const stripped = rawNote.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (stripped.length > MAX_GIFT_NOTE_CHARS) {
    return { ok: false, note: stripped.slice(0, MAX_GIFT_NOTE_CHARS) };
  }
  return { ok: true, note: stripped };
}

export function normalizeStoredParcels(raw: unknown, recipientUid: string): MailboxParcel[] {
  if (!Array.isArray(raw)) return [];
  const out: MailboxParcel[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : '';
    const senderUid = typeof obj.senderUid === 'string' && obj.senderUid.trim() ? obj.senderUid.trim() : '';
    const senderName =
      typeof obj.senderName === 'string' && obj.senderName.trim()
        ? obj.senderName.trim().slice(0, 40)
        : 'ကစားသမား';
    const recUid =
      typeof obj.recipientUid === 'string' && obj.recipientUid.trim()
        ? obj.recipientUid.trim()
        : recipientUid;
    const recipientName =
      typeof obj.recipientName === 'string' && obj.recipientName.trim()
        ? obj.recipientName.trim().slice(0, 40)
        : 'ကစားသမား';

    if (!id || !senderUid || !Array.isArray(obj.items)) continue;

    const cleanItems: MailboxGiftItem[] = [];
    for (const rawItem of obj.items) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const itemId = typeof (rawItem as any).itemId === 'string' ? (rawItem as any).itemId.trim() : '';
      const qty = Number((rawItem as any).quantity);
      const def = (ITEMS as Record<string, (typeof ITEMS)[ItemId] | undefined>)[itemId];
      if (!def || !Number.isFinite(qty) || qty <= 0) continue;
      cleanItems.push({
        itemId: itemId as ItemId,
        quantity: Math.max(1, Math.min(MAX_PARCEL_ITEM_QTY, Math.floor(qty))),
      });
    }

    if (cleanItems.length === 0) continue;

    const status: MailboxParcelStatus = obj.status === 'claimed' ? 'claimed' : 'unclaimed';
    const createdAt =
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
        ? obj.createdAt
        : Date.now();
    const claimedAt =
      status === 'claimed' && typeof obj.claimedAt === 'number' && Number.isFinite(obj.claimedAt)
        ? obj.claimedAt
        : undefined;
    const note =
      typeof obj.note === 'string'
        ? obj.note.slice(0, MAX_GIFT_NOTE_CHARS)
        : '';
    const txId = typeof obj.txId === 'string' && obj.txId.trim() ? obj.txId.trim() : undefined;

    out.push({
      id,
      senderUid,
      senderName,
      recipientUid: recUid,
      recipientName,
      items: cleanItems,
      note,
      createdAt,
      status,
      ...(claimedAt !== undefined ? { claimedAt } : {}),
      ...(txId ? { txId } : {}),
    });
  }

  return out;
}

export class MailboxService {
  private recipientTailByUid = new Map<string, Promise<unknown>>();
  private processedSendTx = new Map<string, MailboxSendGiftResult>();
  private processedClaimTx = new Map<string, MailboxClaimParcelResult>();

  constructor(
    private readonly storage: DOStorageAdapter,
    private readonly farmLedger: FarmPlotServerLedger
  ) {}

  private rememberTx<T>(cache: Map<string, T>, key: string, value: T): void {
    if (cache.has(key)) cache.delete(key);
    cache.set(key, value);
    if (cache.size > MAX_PROCESSED_TX_CACHE) {
      const oldest = cache.keys().next().value;
      if (oldest) cache.delete(oldest);
    }
  }

  private async withRecipientLock<T>(recipientUid: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.recipientTailByUid.get(recipientUid) || Promise.resolve();
    const task = prev.catch(() => undefined).then(fn);
    this.recipientTailByUid.set(recipientUid, task);
    try {
      return await task;
    } finally {
      if (this.recipientTailByUid.get(recipientUid) === task) {
        this.recipientTailByUid.delete(recipientUid);
      }
    }
  }

  private storageKey(uid: string): string {
    return `${MAILBOX_STORAGE_PREFIX}${uid}`;
  }

  private async loadAllParcels(uid: string): Promise<MailboxParcel[]> {
    const raw = await this.storage.get<unknown>(this.storageKey(uid));
    return normalizeStoredParcels(raw, uid);
  }

  private async saveAllParcels(uid: string, parcels: MailboxParcel[]): Promise<void> {
    const unclaimed = parcels
      .filter((p) => p.status === 'unclaimed')
      .sort((a, b) => b.createdAt - a.createdAt);
    const claimed = parcels
      .filter((p) => p.status === 'claimed')
      .sort((a, b) => (b.claimedAt || b.createdAt) - (a.claimedAt || a.createdAt))
      .slice(0, MAX_CLAIM_HISTORY_TO_RETAIN);
    await this.storage.put(this.storageKey(uid), [...unclaimed, ...claimed]);
  }

  public async getUnclaimedCount(uid: string): Promise<number> {
    const cleanUid = typeof uid === 'string' ? uid.trim() : '';
    if (!cleanUid) return 0;
    const all = await this.loadAllParcels(cleanUid);
    return all.filter((p) => p.status === 'unclaimed').length;
  }

  public async getInboxSummary(uid: string): Promise<MailboxInboxSummary> {
    const cleanUid = typeof uid === 'string' ? uid.trim() : '';
    if (!cleanUid) {
      return {
        unclaimedCount: 0,
        maxCapacity: MAX_UNCLAIMED_PARCELS_PER_RECIPIENT,
        parcels: [],
      };
    }
    const all = await this.loadAllParcels(cleanUid);
    const unclaimed = all
      .filter((p) => p.status === 'unclaimed')
      .sort((a, b) => b.createdAt - a.createdAt);
    return {
      unclaimedCount: unclaimed.length,
      maxCapacity: MAX_UNCLAIMED_PARCELS_PER_RECIPIENT,
      parcels: unclaimed,
    };
  }

  public async sendGiftParcel(params: {
    senderUid: string;
    senderName: string;
    recipientUid: string;
    recipientName?: string;
    placedBuildings: ReadonlyArray<PlacedBuilding>;
    items: unknown;
    note?: unknown;
    txId?: unknown;
    persistEconomy?: (economy: EconomyPersistPayload) => Promise<void>;
  }): Promise<MailboxSendGiftResult> {
    const senderUid = typeof params.senderUid === 'string' ? params.senderUid.trim() : '';
    const recipientUid = typeof params.recipientUid === 'string' ? params.recipientUid.trim() : '';
    const rawTxId =
      typeof params.txId === 'string' && params.txId.trim().length > 0
        ? params.txId.trim().slice(0, 80)
        : undefined;

    if (!senderUid || !recipientUid) {
      return {
        ok: false,
        txId: rawTxId,
        recipientUid,
        code: 'INVALID_PLAYER',
        reason: 'ပေးပို့သူ သို့မဟုတ် လက်ခံသူ အချက်အလက် မမှန်ကန်ပါ',
      };
    }

    if (senderUid === recipientUid) {
      return {
        ok: false,
        txId: rawTxId,
        recipientUid,
        code: 'CANNOT_GIFT_SELF',
        reason: 'မိမိကိုယ်တိုင်ထံ လက်ဆောင်ပါဆယ် ပေးပို့၍မရပါ',
      };
    }

    if (rawTxId) {
      const cached = this.processedSendTx.get(`${senderUid}:${rawTxId}`);
      if (cached) {
        return {
          ...cached,
          senderInventorySlots: this.farmLedger.getPlayerInventory(senderUid),
          deduplicated: true,
        };
      }
    }

    // Check recipient owns a placed wooden_mailbox on the map
    const recipientMailbox = params.placedBuildings.find(
      (b) => b.type === 'wooden_mailbox' && (b.ownerId === recipientUid || b.placedBy === recipientUid)
    );
    if (!recipientMailbox) {
      return {
        ok: false,
        txId: rawTxId,
        recipientUid,
        code: 'MAILBOX_NOT_FOUND',
        reason: 'လက်ခံသူ၏ စာတိုက်ပုံးကို ရှာမတွေ့ပါ',
      };
    }

    const noteCheck = sanitizeGiftNote(params.note);
    if (!noteCheck.ok) {
      return {
        ok: false,
        txId: rawTxId,
        recipientUid,
        code: 'NOTE_TOO_LONG',
        reason: `မှတ်စုစာသားသည် စာလုံးရေ ${MAX_GIFT_NOTE_CHARS} ထက် မကျော်လွန်ရပါ`,
      };
    }

    if (!Array.isArray(params.items) || params.items.length === 0) {
      return {
        ok: false,
        txId: rawTxId,
        recipientUid,
        code: 'INVALID_PARCEL',
        reason: 'လက်ဆောင်ပစ္စည်း အနည်းဆုံး ၁ မျိုး ရွေးချယ်ပေးပါ',
      };
    }

    const merged = new Map<ItemId, number>();
    for (const rawEntry of params.items) {
      if (!rawEntry || typeof rawEntry !== 'object') {
        return {
          ok: false,
          txId: rawTxId,
          recipientUid,
          code: 'INVALID_PARCEL',
          reason: 'လက်ဆောင်ပါဆယ် ပစ္စည်းအချက်အလက် မမှန်ကန်ပါ',
        };
      }
      const rawId = typeof (rawEntry as any).itemId === 'string' ? (rawEntry as any).itemId.trim() : '';
      const rawQty = Number((rawEntry as any).quantity);
      const itemCheck = validateGiftItemId(rawId);
      if (!itemCheck.allowed) {
        return {
          ok: false,
          txId: rawTxId,
          recipientUid,
          code: itemCheck.code === 'INVALID_ITEM' ? 'INVALID_ITEM' : 'GIFT_ITEM_NOT_ALLOWED',
          reason: itemCheck.reason || 'ဤပစ္စည်းကို လက်ဆောင်ပေးပို့ခွင့်မရှိပါ',
        };
      }
      if (!Number.isFinite(rawQty) || !Number.isInteger(rawQty) || rawQty < 1 || rawQty > MAX_PARCEL_ITEM_QTY) {
        return {
          ok: false,
          txId: rawTxId,
          recipientUid,
          code: 'INVALID_QUANTITY',
          reason: `ပစ္စည်း ၁ မျိုးလျှင် ၁ ခုမှ ${MAX_PARCEL_ITEM_QTY} ခုအတွင်းသာ ထည့်သွင်းနိုင်ပါသည်`,
        };
      }
      const id = rawId as ItemId;
      const nextQty = (merged.get(id) ?? 0) + rawQty;
      if (nextQty > MAX_PARCEL_ITEM_QTY) {
        return {
          ok: false,
          txId: rawTxId,
          recipientUid,
          code: 'INVALID_QUANTITY',
          reason: `ပစ္စည်း ၁ မျိုးလျှင် အများဆုံး ${MAX_PARCEL_ITEM_QTY} ခုသာ ထည့်သွင်းနိုင်ပါသည်`,
        };
      }
      merged.set(id, nextQty);
    }

    if (merged.size === 0 || merged.size > MAX_PARCEL_DISTINCT_ITEMS) {
      return {
        ok: false,
        txId: rawTxId,
        recipientUid,
        code: 'INVALID_PARCEL',
        reason: `ပါဆယ် ၁ ထုပ်လျှင် ပစ္စည်းအမျိုးအစား ၁ မျိုးမှ ${MAX_PARCEL_DISTINCT_ITEMS} မျိုးအထိသာ ပေးပို့နိုင်ပါသည်`,
      };
    }

    const cleanItems: MailboxGiftItem[] = Array.from(merged.entries()).map(([itemId, quantity]) => ({
      itemId,
      quantity,
    }));

    const cleanSenderName =
      typeof params.senderName === 'string' && params.senderName.trim()
        ? params.senderName.trim().slice(0, 40)
        : 'ကစားသမား';
    const cleanRecipientName =
      typeof params.recipientName === 'string' && params.recipientName.trim()
        ? params.recipientName.trim().slice(0, 40)
        : recipientMailbox.placedBy || 'ပိုင်ရှင်';

    return this.withRecipientLock(recipientUid, async () => {
      const existingParcels = await this.loadAllParcels(recipientUid);

      if (rawTxId) {
        const persistedReplay = existingParcels.find(
          (p) => p.txId === rawTxId && p.senderUid === senderUid
        );
        if (persistedReplay) {
          const unclaimedCount = existingParcels.filter((p) => p.status === 'unclaimed').length;
          const replayRes: MailboxSendGiftResult = {
            ok: true,
            txId: rawTxId,
            recipientUid,
            parcel: persistedReplay,
            recipientUnclaimedCount: unclaimedCount,
            senderInventorySlots: this.farmLedger.getPlayerInventory(senderUid),
            deduplicated: true,
          };
          this.rememberTx(this.processedSendTx, `${senderUid}:${rawTxId}`, replayRes);
          return replayRes;
        }
      }

      const currentUnclaimedCount = existingParcels.filter((p) => p.status === 'unclaimed').length;
      if (currentUnclaimedCount >= MAX_UNCLAIMED_PARCELS_PER_RECIPIENT) {
        return {
          ok: false,
          txId: rawTxId,
          recipientUid,
          recipientUnclaimedCount: currentUnclaimedCount,
          code: 'MAILBOX_FULL',
          reason: `${cleanRecipientName} ၏ စာတိုက်ပုံး ပြည့်နေပါပြီ (အများဆုံး ပါဆယ် ${MAX_UNCLAIMED_PARCELS_PER_RECIPIENT} ခု)`,
          senderInventorySlots: this.farmLedger.getPlayerInventory(senderUid),
        };
      }

      const parcel: MailboxParcel = {
        id: generateParcelId(),
        senderUid,
        senderName: cleanSenderName,
        recipientUid,
        recipientName: cleanRecipientName,
        items: cleanItems,
        note: noteCheck.note,
        createdAt: Date.now(),
        status: 'unclaimed',
        ...(rawTxId ? { txId: rawTxId } : {}),
      };

      const nextParcels = [parcel, ...existingParcels];

      const deductRes = await this.farmLedger.applyGiftDeductAtomic({
        uid: senderUid,
        items: cleanItems,
        persist: params.persistEconomy,
        commitParcel: async () => {
          await this.saveAllParcels(recipientUid, nextParcels);
        },
      });

      if (!deductRes.ok) {
        return {
          ok: false,
          txId: rawTxId,
          recipientUid,
          code: (deductRes.code as MailboxSendGiftResult['code']) || 'INSUFFICIENT_ITEMS',
          reason: deductRes.reason || 'လက်ဆောင်ပေးပို့၍ မရပါ',
          senderInventorySlots: deductRes.inventorySlots,
        };
      }

      const nextUnclaimedCount = nextParcels.filter((p) => p.status === 'unclaimed').length;
      const successRes: MailboxSendGiftResult = {
        ok: true,
        txId: rawTxId,
        recipientUid,
        parcel,
        recipientUnclaimedCount: nextUnclaimedCount,
        senderInventorySlots: deductRes.inventorySlots,
      };
      if (rawTxId) {
        this.rememberTx(this.processedSendTx, `${senderUid}:${rawTxId}`, successRes);
      }
      return successRes;
    });
  }

  public async claimGiftParcel(params: {
    uid: string;
    parcelId: string;
    txId?: unknown;
    persistEconomy?: (economy: EconomyPersistPayload) => Promise<void>;
  }): Promise<MailboxClaimParcelResult> {
    const uid = typeof params.uid === 'string' ? params.uid.trim() : '';
    const parcelId = typeof params.parcelId === 'string' ? params.parcelId.trim() : '';
    const rawTxId =
      typeof params.txId === 'string' && params.txId.trim().length > 0
        ? params.txId.trim().slice(0, 80)
        : undefined;

    if (!uid || !parcelId) {
      return {
        ok: false,
        txId: rawTxId,
        parcelId,
        code: 'INVALID_PLAYER',
        reason: 'ကစားသမား သို့မဟုတ် ပါဆယ်အချက်အလက် မမှန်ကန်ပါ',
        unclaimedCount: 0,
        parcels: [],
      };
    }

    if (rawTxId) {
      const cached = this.processedClaimTx.get(`${uid}:${rawTxId}`);
      if (cached) {
        const inbox = await this.getInboxSummary(uid);
        return {
          ...cached,
          unclaimedCount: inbox.unclaimedCount,
          parcels: inbox.parcels,
          inventorySlots: this.farmLedger.getPlayerInventory(uid),
          deduplicated: true,
        };
      }
    }

    return this.withRecipientLock(uid, async () => {
      const existingParcels = await this.loadAllParcels(uid);
      const targetIndex = existingParcels.findIndex((p) => p.id === parcelId);
      const currentUnclaimed = existingParcels
        .filter((p) => p.status === 'unclaimed')
        .sort((a, b) => b.createdAt - a.createdAt);

      if (targetIndex < 0) {
        return {
          ok: false,
          txId: rawTxId,
          parcelId,
          code: 'PARCEL_NOT_FOUND',
          reason: 'လက်ဆောင်ပါဆယ်ကို ရှာမတွေ့ပါ',
          unclaimedCount: currentUnclaimed.length,
          parcels: currentUnclaimed,
          inventorySlots: this.farmLedger.getPlayerInventory(uid),
        };
      }

      const target = existingParcels[targetIndex];
      if (target.recipientUid !== uid) {
        return {
          ok: false,
          txId: rawTxId,
          parcelId,
          code: 'UNAUTHORIZED',
          reason: 'ဤလက်ဆောင်ပါဆယ်ကို ထုတ်ယူခွင့်မရှိပါ',
          unclaimedCount: currentUnclaimed.length,
          parcels: currentUnclaimed,
          inventorySlots: this.farmLedger.getPlayerInventory(uid),
        };
      }

      if (target.status === 'claimed') {
        return {
          ok: false,
          txId: rawTxId,
          parcelId,
          code: 'ALREADY_CLAIMED',
          reason: 'ဤလက်ဆောင်ပါဆယ်ကို ထုတ်ယူပြီးသား ဖြစ်ပါသည်',
          parcel: target,
          unclaimedCount: currentUnclaimed.length,
          parcels: currentUnclaimed,
          inventorySlots: this.farmLedger.getPlayerInventory(uid),
        };
      }

      const snapshotBeforeClaim = existingParcels.map((p) => ({
        ...p,
        items: p.items.map((it) => ({ ...it })),
      }));

      const claimedParcel: MailboxParcel = {
        ...target,
        status: 'claimed',
        claimedAt: Date.now(),
      };
      const updatedParcels = existingParcels.map((p, idx) =>
        idx === targetIndex ? claimedParcel : p
      );

      const claimRes = await this.farmLedger.applyGiftClaimAtomic({
        uid,
        items: target.items,
        persist: params.persistEconomy,
        commitParcelClaim: async () => {
          await this.saveAllParcels(uid, updatedParcels);
        },
        rollbackParcelClaim: async () => {
          await this.saveAllParcels(uid, snapshotBeforeClaim);
        },
      });

      if (!claimRes.ok) {
        return {
          ok: false,
          txId: rawTxId,
          parcelId,
          code: (claimRes.code as MailboxClaimParcelResult['code']) || 'INVENTORY_FULL',
          reason: claimRes.reason || '🎒 အိတ်ထဲတွင် နေရာလွတ်မရှိပါ',
          slotsNeeded: claimRes.slotsNeeded,
          unclaimedCount: currentUnclaimed.length,
          parcels: currentUnclaimed,
          inventorySlots: claimRes.inventorySlots,
        };
      }

      const remainingUnclaimed = updatedParcels
        .filter((p) => p.status === 'unclaimed')
        .sort((a, b) => b.createdAt - a.createdAt);

      const successRes: MailboxClaimParcelResult = {
        ok: true,
        txId: rawTxId,
        parcelId,
        parcel: claimedParcel,
        unclaimedCount: remainingUnclaimed.length,
        parcels: remainingUnclaimed,
        inventorySlots: claimRes.inventorySlots,
      };
      if (rawTxId) {
        this.rememberTx(this.processedClaimTx, `${uid}:${rawTxId}`, successRes);
      }
      return successRes;
    });
  }
}
