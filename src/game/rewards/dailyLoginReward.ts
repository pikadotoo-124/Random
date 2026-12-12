/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const MYANMAR_UTC_OFFSET_MINUTES = 6 * 60 + 30; // +06:30 (Asia/Yangon, fixed offset, no DST)
export const MYANMAR_UTC_OFFSET_MS = MYANMAR_UTC_OFFSET_MINUTES * 60 * 1000;
export const ONE_CALENDAR_DAY_MS = 24 * 60 * 60 * 1000;

export interface DailyLoginRewardTier {
  day: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  gold: number;
}

export const DAILY_LOGIN_REWARD_SCHEDULE: readonly DailyLoginRewardTier[] = [
  { day: 1, gold: 100 },
  { day: 2, gold: 200 },
  { day: 3, gold: 500 },
  { day: 4, gold: 700 },
  { day: 5, gold: 1000 },
  { day: 6, gold: 1500 },
  { day: 7, gold: 2000 },
] as const;

export const TOTAL_DAILY_REWARD_DAYS = 7;
export const TOTAL_DAILY_REWARD_GOLD = DAILY_LOGIN_REWARD_SCHEDULE.reduce((acc, tier) => acc + tier.gold, 0);

export type DailyRewardDayStatus = 'claimed' | 'claimable' | 'locked';

export interface DailyRewardDayEntry {
  day: number;
  gold: number;
  status: DailyRewardDayStatus;
}

export interface DailyLoginRewardSnapshotInput {
  claimedDays: number;
  lastClaimedDayIndex: number | null;
  lastClaimedDayKey: string | null;
  lastClaimedAt: number | null;
  completedAll: boolean;
  completedAt: number | null;
}

export interface DailyRewardClientState {
  claimedDays: number;
  effectiveClaimedDays: number;
  currentClaimableDay: number | null;
  canClaimToday: boolean;
  isCompleted: boolean;
  shouldShowIcon: boolean;
  streakWasReset: boolean;
  currentMyanmarDayKey: string;
  lastClaimedDayKey: string | null;
  msUntilNextReset: number;
  days: DailyRewardDayEntry[];
}

export interface DailyRewardClaimResult {
  ok: boolean;
  txId?: string;
  day?: number;
  goldAwarded?: number;
  goldBalance?: number;
  state: DailyRewardClientState;
  code?:
    | 'INVALID_PLAYER'
    | 'ALREADY_COMPLETED'
    | 'ALREADY_CLAIMED_TODAY'
    | 'CLAIM_IN_PROGRESS'
    | 'LEDGER_UNVERIFIED'
    | 'RATE_LIMITED'
    | 'PERSIST_FAILED';
  reason?: string;
  deduplicated?: boolean;
}

/**
 * Returns the integer Myanmar Calendar Day index (UTC+06:30).
 * Advances strictly at 12:00 AM Myanmar Time (17:30 UTC of the previous UTC date).
 */
export function getMyanmarDayIndex(utcMs: number = Date.now()): number {
  const safeMs = Number.isFinite(utcMs) ? utcMs : Date.now();
  return Math.floor((safeMs + MYANMAR_UTC_OFFSET_MS) / ONE_CALENDAR_DAY_MS);
}

/**
 * Formats the Myanmar Calendar Date key as YYYY-MM-DD in fixed UTC+06:30.
 */
export function getMyanmarCalendarDayKey(utcMs: number = Date.now()): string {
  const safeMs = Number.isFinite(utcMs) ? utcMs : Date.now();
  const shifted = new Date(safeMs + MYANMAR_UTC_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns milliseconds remaining until the next Myanmar Midnight (00:00:00 UTC+06:30).
 */
export function getMsUntilNextMyanmarMidnight(utcMs: number = Date.now()): number {
  const safeMs = Number.isFinite(utcMs) ? utcMs : Date.now();
  const nextDayIndex = getMyanmarDayIndex(safeMs) + 1;
  const nextMidnightUtcMs = nextDayIndex * ONE_CALENDAR_DAY_MS - MYANMAR_UTC_OFFSET_MS;
  return Math.max(0, nextMidnightUtcMs - safeMs);
}

/**
 * Formats remaining duration until next Myanmar Midnight cleanly.
 */
export function formatMyanmarCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${Math.max(1, minutes)}m`;
}

export function getRewardGoldForDay(day: number): number {
  const found = DAILY_LOGIN_REWARD_SCHEDULE.find((entry) => entry.day === day);
  return found ? found.gold : 0;
}

/**
 * Evaluates a player's 7-Day Daily Reward state strictly against server UTC timestamp
 * converted into Myanmar Time (UTC+06:30).
 */
export function evaluateDailyRewardClientState(
  record?: DailyLoginRewardSnapshotInput | null,
  utcMs: number = Date.now()
): DailyRewardClientState {
  const safeMs = Number.isFinite(utcMs) ? utcMs : Date.now();
  const currentDayIndex = getMyanmarDayIndex(safeMs);
  const currentDayKey = getMyanmarCalendarDayKey(safeMs);
  const msUntilNextReset = getMsUntilNextMyanmarMidnight(safeMs);

  const rawClaimedDays = record
    ? Math.max(0, Math.min(TOTAL_DAILY_REWARD_DAYS, Math.floor(record.claimedDays || 0)))
    : 0;
  const completedAll = Boolean(record?.completedAll || rawClaimedDays >= TOTAL_DAILY_REWARD_DAYS);
  const lastDayIndex =
    typeof record?.lastClaimedDayIndex === 'number' && Number.isFinite(record.lastClaimedDayIndex)
      ? Math.floor(record.lastClaimedDayIndex)
      : null;
  const lastDayKey =
    typeof record?.lastClaimedDayKey === 'string' && record.lastClaimedDayKey.trim()
      ? record.lastClaimedDayKey.trim()
      : null;

  if (completedAll) {
    return {
      claimedDays: TOTAL_DAILY_REWARD_DAYS,
      effectiveClaimedDays: TOTAL_DAILY_REWARD_DAYS,
      currentClaimableDay: null,
      canClaimToday: false,
      isCompleted: true,
      shouldShowIcon: false,
      streakWasReset: false,
      currentMyanmarDayKey: currentDayKey,
      lastClaimedDayKey: lastDayKey,
      msUntilNextReset: 0,
      days: DAILY_LOGIN_REWARD_SCHEDULE.map((tier) => ({
        day: tier.day,
        gold: tier.gold,
        status: 'claimed',
      })),
    };
  }

  let effectiveClaimedDays = 0;
  let canClaimToday = true;
  let currentClaimableDay: number | null = 1;
  let streakWasReset = false;

  if (lastDayIndex === null || rawClaimedDays === 0) {
    // Brand-new OR existing player visiting for the first time since Day 1-7 launch
    effectiveClaimedDays = 0;
    canClaimToday = true;
    currentClaimableDay = 1;
  } else {
    const dayDiff = currentDayIndex - lastDayIndex;
    if (dayDiff <= 0) {
      // Already claimed on this Myanmar Calendar Day -> wait until next 12:00 AM MMT
      effectiveClaimedDays = rawClaimedDays;
      canClaimToday = false;
      currentClaimableDay = null;
    } else if (dayDiff === 1) {
      // Consecutive Myanmar Calendar Day login -> next day unlocks
      effectiveClaimedDays = rawClaimedDays;
      canClaimToday = true;
      currentClaimableDay = rawClaimedDays + 1;
    } else {
      // Missed at least one full Myanmar Calendar Day -> consecutive streak resets to Day 1
      effectiveClaimedDays = 0;
      canClaimToday = true;
      currentClaimableDay = 1;
      streakWasReset = true;
    }
  }

  const days: DailyRewardDayEntry[] = DAILY_LOGIN_REWARD_SCHEDULE.map((tier) => {
    let status: DailyRewardDayStatus = 'locked';
    if (tier.day <= effectiveClaimedDays) {
      status = 'claimed';
    } else if (canClaimToday && currentClaimableDay === tier.day) {
      status = 'claimable';
    }
    return {
      day: tier.day,
      gold: tier.gold,
      status,
    };
  });

  return {
    claimedDays: rawClaimedDays,
    effectiveClaimedDays,
    currentClaimableDay,
    canClaimToday,
    isCompleted: false,
    shouldShowIcon: true,
    streakWasReset,
    currentMyanmarDayKey: currentDayKey,
    lastClaimedDayKey: lastDayKey,
    msUntilNextReset,
    days,
  };
}
