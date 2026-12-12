/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  DailyRewardClaimResult,
  DailyRewardClientState,
  TOTAL_DAILY_REWARD_DAYS,
  evaluateDailyRewardClientState,
  getMyanmarCalendarDayKey,
  getMyanmarDayIndex,
  getRewardGoldForDay,
} from '../../src/game/rewards/dailyLoginReward';
import { EconomyPersistPayload, FarmPlotServerLedger } from '../farm/farmPlotService';
import { DOStorageAdapter } from '../save/playerSaveFoundation';

export const DAILY_LOGIN_REWARD_STORAGE_PREFIX = 'daily_login_reward:';
const MAX_CLAIM_HISTORY_ENTRIES = 28;
const MAX_PROCESSED_CLAIM_TX = 400;

export interface DailyLoginClaimHistoryEntry {
  day: number;
  amount: number;
  dayKey: string;
  claimedAt: number;
  txId?: string;
}

export interface DailyLoginRewardRecord {
  uid: string;
  claimedDays: number;
  lastClaimedDayIndex: number | null;
  lastClaimedDayKey: string | null;
  lastClaimedAt: number | null;
  completedAll: boolean;
  completedAt: number | null;
  claimHistory: DailyLoginClaimHistoryEntry[];
}

export function createDefaultDailyLoginRewardRecord(uid: string): DailyLoginRewardRecord {
  return {
    uid,
    claimedDays: 0,
    lastClaimedDayIndex: null,
    lastClaimedDayKey: null,
    lastClaimedAt: null,
    completedAll: false,
    completedAt: null,
    claimHistory: [],
  };
}

export function normalizeDailyLoginRewardRecord(
  raw: unknown,
  uid: string
): DailyLoginRewardRecord {
  if (!raw || typeof raw !== 'object') {
    return createDefaultDailyLoginRewardRecord(uid);
  }
  const obj = raw as Record<string, unknown>;
  const claimedDays =
    typeof obj.claimedDays === 'number' && Number.isFinite(obj.claimedDays)
      ? Math.max(0, Math.min(TOTAL_DAILY_REWARD_DAYS, Math.floor(obj.claimedDays)))
      : 0;
  const lastClaimedDayIndex =
    typeof obj.lastClaimedDayIndex === 'number' && Number.isFinite(obj.lastClaimedDayIndex)
      ? Math.floor(obj.lastClaimedDayIndex)
      : null;
  const lastClaimedDayKey =
    typeof obj.lastClaimedDayKey === 'string' && obj.lastClaimedDayKey.trim()
      ? obj.lastClaimedDayKey.trim().slice(0, 16)
      : null;
  const lastClaimedAt =
    typeof obj.lastClaimedAt === 'number' && Number.isFinite(obj.lastClaimedAt)
      ? Math.floor(obj.lastClaimedAt)
      : null;
  const completedAll = Boolean(obj.completedAll || claimedDays >= TOTAL_DAILY_REWARD_DAYS);
  const completedAt =
    completedAll && typeof obj.completedAt === 'number' && Number.isFinite(obj.completedAt)
      ? Math.floor(obj.completedAt)
      : null;

  const claimHistory: DailyLoginClaimHistoryEntry[] = [];
  if (Array.isArray(obj.claimHistory)) {
    for (const entry of obj.claimHistory.slice(-MAX_CLAIM_HISTORY_ENTRIES)) {
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, unknown>;
      const day = typeof e.day === 'number' && Number.isFinite(e.day) ? Math.floor(e.day) : 0;
      const amount =
        typeof e.amount === 'number' && Number.isFinite(e.amount) ? Math.floor(e.amount) : 0;
      const dayKey = typeof e.dayKey === 'string' ? e.dayKey.trim().slice(0, 16) : '';
      const claimedAt =
        typeof e.claimedAt === 'number' && Number.isFinite(e.claimedAt)
          ? Math.floor(e.claimedAt)
          : 0;
      const txId =
        typeof e.txId === 'string' && e.txId.trim() ? e.txId.trim().slice(0, 80) : undefined;
      if (day >= 1 && day <= TOTAL_DAILY_REWARD_DAYS && amount > 0 && dayKey) {
        claimHistory.push({
          day,
          amount,
          dayKey,
          claimedAt,
          ...(txId ? { txId } : {}),
        });
      }
    }
  }

  return {
    uid,
    claimedDays: completedAll ? TOTAL_DAILY_REWARD_DAYS : claimedDays,
    lastClaimedDayIndex,
    lastClaimedDayKey,
    lastClaimedAt,
    completedAll,
    completedAt,
    claimHistory,
  };
}

export class DailyLoginRewardService {
  private inFlightClaimUids = new Set<string>();
  private processedClaimTx = new Map<string, DailyRewardClaimResult>();

  constructor(
    private readonly storage: DOStorageAdapter,
    private readonly farmLedger: FarmPlotServerLedger
  ) {}

  private storageKey(uid: string): string {
    return `${DAILY_LOGIN_REWARD_STORAGE_PREFIX}${uid}`;
  }

  private rememberTx(cacheKey: string, result: DailyRewardClaimResult): void {
    this.processedClaimTx.set(cacheKey, result);
    if (this.processedClaimTx.size > MAX_PROCESSED_CLAIM_TX) {
      const oldestKey = this.processedClaimTx.keys().next().value;
      if (oldestKey) this.processedClaimTx.delete(oldestKey);
    }
  }

  public async getRecord(uid: string): Promise<DailyLoginRewardRecord> {
    const cleanUid = typeof uid === 'string' ? uid.trim() : '';
    if (!cleanUid) {
      return createDefaultDailyLoginRewardRecord('');
    }
    const raw = await this.storage.get(this.storageKey(cleanUid));
    return normalizeDailyLoginRewardRecord(raw, cleanUid);
  }

  public async getClientState(
    uid: string,
    nowMs: number = Date.now()
  ): Promise<DailyRewardClientState> {
    const record = await this.getRecord(uid);
    return evaluateDailyRewardClientState(record, nowMs);
  }

  /**
   * Server-authoritative 7-Day Daily Login Reward claim.
   * Ignores any client-supplied day or gold amount; computes eligible day and gold
   * strictly from stored per-account progress and server UTC timestamp in UTC+06:30.
   */
  public async claimDailyReward(params: {
    uid: string;
    txId?: unknown;
    nowMs?: number;
    persistEconomy?: (economy: EconomyPersistPayload) => Promise<void>;
  }): Promise<DailyRewardClaimResult> {
    const uid = typeof params.uid === 'string' ? params.uid.trim() : '';
    const nowMs =
      typeof params.nowMs === 'number' && Number.isFinite(params.nowMs) ? params.nowMs : Date.now();
    const rawTxId =
      typeof params.txId === 'string' && params.txId.trim().length > 0
        ? params.txId.trim().slice(0, 80)
        : undefined;

    if (!uid) {
      return {
        ok: false,
        txId: rawTxId,
        code: 'INVALID_PLAYER',
        reason: 'ကစားသမား အထောက်အထား မမှန်ကန်ပါ',
        state: evaluateDailyRewardClientState(null, nowMs),
      };
    }

    if (rawTxId) {
      const cached = this.processedClaimTx.get(`${uid}:${rawTxId}`);
      if (cached) {
        const freshState = await this.getClientState(uid, nowMs);
        return {
          ...cached,
          goldBalance: this.farmLedger.getPlayerGold(uid),
          state: freshState,
          deduplicated: true,
        };
      }
    }

    if (this.inFlightClaimUids.has(uid)) {
      const currentState = await this.getClientState(uid, nowMs);
      return {
        ok: false,
        txId: rawTxId,
        code: 'CLAIM_IN_PROGRESS',
        reason: 'ဆုလာဘ် ထုတ်ယူနေဆဲ ဖြစ်ပါသည် (ခဏစောင့်ပါ)',
        goldBalance: this.farmLedger.getPlayerGold(uid),
        state: currentState,
      };
    }

    this.inFlightClaimUids.add(uid);

    try {
      const key = this.storageKey(uid);
      const rawExisting = await this.storage.get(key);
      const prevRecord = normalizeDailyLoginRewardRecord(rawExisting, uid);
      const currentState = evaluateDailyRewardClientState(prevRecord, nowMs);

      if (currentState.isCompleted) {
        return {
          ok: false,
          txId: rawTxId,
          code: 'ALREADY_COMPLETED',
          reason: '၇ ရက်တာ နေ့စဉ်ဆုလာဘ်အားလုံး ထုတ်ယူပြီးဖြစ်ပါသည်',
          goldBalance: this.farmLedger.getPlayerGold(uid),
          state: currentState,
        };
      }

      if (!currentState.canClaimToday || !currentState.currentClaimableDay) {
        return {
          ok: false,
          txId: rawTxId,
          code: 'ALREADY_CLAIMED_TODAY',
          reason: 'ယနေ့အတွက် ဆုလာဘ် ထုတ်ယူပြီးဖြစ်ပါသည် (မြန်မာစံတော်ချိန် ည ၁၂:၀၀ နောက်ပိုင်း ထပ်ယူနိုင်ပါသည်)',
          goldBalance: this.farmLedger.getPlayerGold(uid),
          state: currentState,
        };
      }

      const claimDay = currentState.currentClaimableDay;
      const goldAwarded = getRewardGoldForDay(claimDay);
      if (goldAwarded <= 0) {
        return {
          ok: false,
          txId: rawTxId,
          code: 'ALREADY_COMPLETED',
          reason: 'ဆုလာဘ် အချက်အလက် မမှန်ကန်ပါ',
          goldBalance: this.farmLedger.getPlayerGold(uid),
          state: currentState,
        };
      }

      const dayIndex = getMyanmarDayIndex(nowMs);
      const dayKey = getMyanmarCalendarDayKey(nowMs);
      const isFinalDay = claimDay >= TOTAL_DAILY_REWARD_DAYS;

      const nextRecord: DailyLoginRewardRecord = {
        uid,
        claimedDays: claimDay,
        lastClaimedDayIndex: dayIndex,
        lastClaimedDayKey: dayKey,
        lastClaimedAt: nowMs,
        completedAll: isFinalDay,
        completedAt: isFinalDay ? nowMs : null,
        claimHistory: [
          ...prevRecord.claimHistory.slice(-(MAX_CLAIM_HISTORY_ENTRIES - 1)),
          {
            day: claimDay,
            amount: goldAwarded,
            dayKey,
            claimedAt: nowMs,
            ...(rawTxId ? { txId: rawTxId } : {}),
          },
        ],
      };

      // Step 1: Persist updated claim day marker first so concurrent restarts cannot double-claim
      try {
        await this.storage.put(key, nextRecord);
      } catch {
        return {
          ok: false,
          txId: rawTxId,
          code: 'PERSIST_FAILED',
          reason: 'ဆုလာဘ် မှတ်တမ်း သိမ်းဆည်းရာတွင် အမှားဖြစ်ပေါ်ခဲ့ပါသည်',
          goldBalance: this.farmLedger.getPlayerGold(uid),
          state: currentState,
        };
      }

      // Step 2: Atomically credit Gold and persist economy; rollback claim marker if credit fails
      const creditRes = await this.farmLedger.creditAuthoritativeGoldAtomic({
        uid,
        amount: goldAwarded,
        persist: params.persistEconomy,
      });

      if (!creditRes.ok) {
        try {
          await this.storage.put(key, prevRecord);
        } catch {
          // Best-effort rollback
        }
        return {
          ok: false,
          txId: rawTxId,
          code:
            creditRes.code === 'LEDGER_UNVERIFIED'
              ? 'LEDGER_UNVERIFIED'
              : creditRes.code === 'TRADE_IN_PROGRESS'
              ? 'CLAIM_IN_PROGRESS'
              : 'PERSIST_FAILED',
          reason: creditRes.reason || 'Gold ထည့်သွင်းရာတွင် အမှားဖြစ်ပေါ်ခဲ့ပါသည်',
          goldBalance: this.farmLedger.getPlayerGold(uid),
          state: currentState,
        };
      }

      const nextClientState = evaluateDailyRewardClientState(nextRecord, nowMs);
      const successResult: DailyRewardClaimResult = {
        ok: true,
        txId: rawTxId,
        day: claimDay,
        goldAwarded,
        goldBalance: creditRes.balance,
        state: nextClientState,
      };
      if (rawTxId) {
        this.rememberTx(`${uid}:${rawTxId}`, successResult);
      }
      return successResult;
    } finally {
      this.inFlightClaimUids.delete(uid);
    }
  }
}
