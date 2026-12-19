/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const MIN_PLAYER_LEVEL = 1;
export const MAX_PLAYER_LEVEL = 100;

/**
 * Authoritative one-time Level 100 pre-granted production accounts confirmed for Step 83.
 * Only these exact Firebase UID <-> Email pairs receive Level 100 initialization.
 * Every other existing or future account starts strictly at Level 1 (0 EXP).
 */
export const PRE_GRANTED_LEVEL_100_ACCOUNTS: Readonly<Record<string, string>> = {
  C1wWm97Fw7WtMjM1K3YLoIGHmZR2: 'ayechanmyae095@gmail.com',
  vASBuI8hZBSJn6zLxOtIfuWg0hr2: 'pikadotoo124@gmail.com',
  RXYEbRf1HoMUEykQf3tLIOuQsop2: 'bolt6616@gmail.com',
} as const;

export function isPreGrantedLevel100Uid(uid: string | null | undefined): boolean {
  if (!uid || typeof uid !== 'string') return false;
  return Object.prototype.hasOwnProperty.call(PRE_GRANTED_LEVEL_100_ACCOUNTS, uid.trim());
}

export function verifyPreGrantedLevel100Identity(
  uid: string | null | undefined,
  email?: string | null
): {
  eligible: boolean;
  emailMismatch: boolean;
  expectedEmail?: string;
} {
  const cleanUid = typeof uid === 'string' ? uid.trim() : '';
  if (!cleanUid || !isPreGrantedLevel100Uid(cleanUid)) {
    return { eligible: false, emailMismatch: false };
  }
  const expectedEmail = PRE_GRANTED_LEVEL_100_ACCOUNTS[cleanUid];
  if (typeof email === 'string' && email.trim().length > 0) {
    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail !== expectedEmail.toLowerCase()) {
      return {
        eligible: false,
        emailMismatch: true,
        expectedEmail,
      };
    }
  }
  return {
    eligible: true,
    emailMismatch: false,
    expectedEmail,
  };
}

export type PrestigeTierId = 'standard' | 'silver' | 'gold' | 'radiant' | 'legendary';

export interface PrestigeTierVisualSpec {
  id: PrestigeTierId;
  minLevel: number;
  labelMy: string;
  labelEn: string;
  badgeTextPrefix: string;
  accentHex: string;
  accentNum: number;
  secondaryHex: string;
  secondaryNum: number;
  textHex: string;
  bgRgba: string;
  borderHex: string;
  hasGlow: boolean;
  hasAuraAnimation: boolean;
}

export const PRESTIGE_TIER_SPECS: Readonly<Record<PrestigeTierId, PrestigeTierVisualSpec>> = {
  standard: {
    id: 'standard',
    minLevel: 1,
    labelMy: 'မြို့သစ်သား',
    labelEn: 'Settler',
    badgeTextPrefix: '',
    accentHex: '#a8a29e',
    accentNum: 0xa8a29e,
    secondaryHex: '#57534e',
    secondaryNum: 0x57534e,
    textHex: '#f5f5f4',
    bgRgba: 'rgba(20, 17, 14, 0.90)',
    borderHex: '#4a4033',
    hasGlow: false,
    hasAuraAnimation: false,
  },
  silver: {
    id: 'silver',
    minLevel: 20,
    labelMy: 'ငွေရောင်ဂုဏ်သိက္ခာ',
    labelEn: 'Silver Prestige',
    badgeTextPrefix: '✦',
    accentHex: '#e2e8f0',
    accentNum: 0xe2e8f0,
    secondaryHex: '#94a3b8',
    secondaryNum: 0x94a3b8,
    textHex: '#f8fafc',
    bgRgba: 'rgba(30, 41, 59, 0.94)',
    borderHex: '#cbd5e1',
    hasGlow: true,
    hasAuraAnimation: false,
  },
  gold: {
    id: 'gold',
    minLevel: 50,
    labelMy: 'ရွှေရောင်ဂုဏ်သိက္ခာ',
    labelEn: 'Gold Prestige',
    badgeTextPrefix: '★',
    accentHex: '#fde047',
    accentNum: 0xfde047,
    secondaryHex: '#d97706',
    secondaryNum: 0xd97706,
    textHex: '#fef9c3',
    bgRgba: 'rgba(42, 29, 10, 0.95)',
    borderHex: '#f59e0b',
    hasGlow: true,
    hasAuraAnimation: true,
  },
  radiant: {
    id: 'radiant',
    minLevel: 80,
    labelMy: 'တောက်ပဂုဏ်သိက္ခာ',
    labelEn: 'Radiant Prestige',
    badgeTextPrefix: '❖',
    accentHex: '#7dd3fc',
    accentNum: 0x7dd3fc,
    secondaryHex: '#a855f7',
    secondaryNum: 0xa855f7,
    textHex: '#e0f2fe',
    bgRgba: 'rgba(20, 24, 52, 0.95)',
    borderHex: '#38bdf8',
    hasGlow: true,
    hasAuraAnimation: true,
  },
  legendary: {
    id: 'legendary',
    minLevel: 100,
    labelMy: 'ဒဏ္ဍာရီဂုဏ်သိက္ခာ',
    labelEn: 'Legendary Prestige',
    badgeTextPrefix: '♛',
    accentHex: '#fbbf24',
    accentNum: 0xfbbf24,
    secondaryHex: '#f43f5e',
    secondaryNum: 0xf43f5e,
    textHex: '#fef08a',
    bgRgba: 'rgba(44, 17, 22, 0.96)',
    borderHex: '#fbbf24',
    hasGlow: true,
    hasAuraAnimation: true,
  },
};

export function clampPlayerLevel(level: unknown): number {
  if (typeof level !== 'number' || !Number.isFinite(level)) {
    return MIN_PLAYER_LEVEL;
  }
  return Math.max(MIN_PLAYER_LEVEL, Math.min(MAX_PLAYER_LEVEL, Math.floor(level)));
}

export function getPrestigeTierId(level: number): PrestigeTierId {
  const lv = clampPlayerLevel(level);
  if (lv >= 100) return 'legendary';
  if (lv >= 80) return 'radiant';
  if (lv >= 50) return 'gold';
  if (lv >= 20) return 'silver';
  return 'standard';
}

export function getPrestigeTierSpec(level: number): PrestigeTierVisualSpec {
  return PRESTIGE_TIER_SPECS[getPrestigeTierId(level)];
}

/**
 * Formats player level cleanly.
 * Strictly never renders "MAX" or "MAX LEVEL" — Level 100 renders as "Lv100".
 */
export function formatLevelBadgeText(level: number): string {
  return `Lv${clampPlayerLevel(level)}`;
}

/**
 * EXP required to advance from `level` to `level + 1`.
 * Returns 0 at MAX_PLAYER_LEVEL (100) where progression caps cleanly.
 *
 * Curve calibration:
 * - Lv 1–19: very approachable early curve (~45..153 EXP/level; 3 daily tasks lift a Lv1 player ~2 levels)
 * - Lv 20–49: smooth medium curve (~180..992 EXP/level)
 * - Lv 50–79: veteran progression (~1,100..3,565 EXP/level)
 * - Lv 80–99: long-term endgame climb (~4,000..16,578 EXP/level)
 */
export function getRequiredExpForNextLevel(level: number): number {
  const lv = clampPlayerLevel(level);
  if (lv >= MAX_PLAYER_LEVEL) return 0;
  if (lv < 20) {
    return Math.round(45 + (lv - 1) * 6);
  }
  if (lv < 50) {
    return Math.round(180 + (lv - 20) * 28);
  }
  if (lv < 80) {
    return Math.round(1100 + (lv - 50) * 85);
  }
  const offset = lv - 80;
  return Math.round(4000 + offset * 320 + offset * offset * 18);
}

export function getCumulativeExpAtLevelStart(level: number): number {
  const lv = clampPlayerLevel(level);
  let total = 0;
  for (let i = MIN_PLAYER_LEVEL; i < lv; i++) {
    total += getRequiredExpForNextLevel(i);
  }
  return total;
}

export interface PlayerProgressionSnapshot {
  level: number;
  exp: number;
  nextLevelExp: number;
  progressRatio: number;
  isLevelCap: boolean;
  prestigeTier: PrestigeTierId;
}

export function buildProgressionSnapshot(
  rawLevel: number,
  rawExp: number
): PlayerProgressionSnapshot {
  const level = clampPlayerLevel(rawLevel);
  if (level >= MAX_PLAYER_LEVEL) {
    return {
      level: MAX_PLAYER_LEVEL,
      exp: 0,
      nextLevelExp: 0,
      progressRatio: 1,
      isLevelCap: true,
      prestigeTier: 'legendary',
    };
  }
  const nextLevelExp = getRequiredExpForNextLevel(level);
  const exp =
    typeof rawExp === 'number' && Number.isFinite(rawExp)
      ? Math.max(0, Math.min(Math.max(0, nextLevelExp - 1), Math.floor(rawExp)))
      : 0;
  return {
    level,
    exp,
    nextLevelExp,
    progressRatio: nextLevelExp > 0 ? Math.min(1, exp / nextLevelExp) : 0,
    isLevelCap: false,
    prestigeTier: getPrestigeTierId(level),
  };
}

export function applyExpGainToLevelState(params: {
  level: number;
  exp: number;
  deltaExp: number;
}): {
  level: number;
  exp: number;
  expApplied: number;
  leveledUp: boolean;
  previousLevel: number;
  snapshot: PlayerProgressionSnapshot;
} {
  const previousLevel = clampPlayerLevel(params.level);
  let level = previousLevel;
  const cleanDelta =
    typeof params.deltaExp === 'number' && Number.isFinite(params.deltaExp)
      ? Math.max(0, Math.floor(params.deltaExp))
      : 0;

  if (level >= MAX_PLAYER_LEVEL || cleanDelta <= 0) {
    const snap = buildProgressionSnapshot(level, level >= MAX_PLAYER_LEVEL ? 0 : params.exp);
    return {
      level: snap.level,
      exp: snap.exp,
      expApplied: 0,
      leveledUp: false,
      previousLevel,
      snapshot: snap,
    };
  }

  let exp =
    typeof params.exp === 'number' && Number.isFinite(params.exp)
      ? Math.max(0, Math.floor(params.exp))
      : 0;
  let remaining = cleanDelta;
  let expApplied = 0;

  while (remaining > 0 && level < MAX_PLAYER_LEVEL) {
    const needed = getRequiredExpForNextLevel(level);
    if (needed <= 0) break;
    if (exp + remaining >= needed) {
      const used = Math.max(0, needed - exp);
      expApplied += used;
      remaining -= used;
      level += 1;
      exp = 0;
    } else {
      exp += remaining;
      expApplied += remaining;
      remaining = 0;
    }
  }

  if (level >= MAX_PLAYER_LEVEL) {
    level = MAX_PLAYER_LEVEL;
    exp = 0;
  }

  const snapshot = buildProgressionSnapshot(level, exp);
  return {
    level: snapshot.level,
    exp: snapshot.exp,
    expApplied,
    leveledUp: snapshot.level > previousLevel,
    previousLevel,
    snapshot,
  };
}

/**
 * Direct gameplay EXP rewards (server-authoritative only).
 * Woodcutting, rock mining, and plant fiber gathering strictly grant 0 direct EXP.
 */
export const DIRECT_EXP_RATES = {
  FISHING_CATCH: 14,
  FARM_PLANT_CROP: 6,
  FARM_HARVEST_CROP: 16,
  HUNT_ANIMAL_MEAT: 10,
  HUNT_WILD_BOAR: 18,
  HUNT_LEOPARD: 24,
  HUNT_CROCODILE: 28,
  SELL_CROP_PER_UNIT: 4,
  SELL_CROP_MAX_PER_TRADE: 40,
} as const;

// ==================== EXTENSIBLE LEVEL UNLOCK FRAMEWORK ONLY ====================
// Architectural foundation for future level-based rewards/unlocks.
// Step 83 intentionally registers NO unlock items, prices, preview lists, or shop gates.

export type LevelUnlockGrantMode = 'free_claim' | 'gold_purchase';

export interface LevelUnlockDefinition {
  id: string;
  requiredLevel: number;
  grantMode: LevelUnlockGrantMode;
  targetType: 'item' | 'clothing' | 'title' | 'feature';
  targetId: string;
  goldPrice?: number;
}

export interface PlayerLevelUnlockRecord {
  unlockedIds: string[];
  claimedIds: string[];
}

export const LEVEL_UNLOCK_REGISTRY: ReadonlyArray<LevelUnlockDefinition> = [];

export function evaluateLevelUnlockEligibility(
  definition: LevelUnlockDefinition,
  playerLevel: number,
  unlockState?: PlayerLevelUnlockRecord | null
): {
  meetsLevel: boolean;
  alreadyClaimed: boolean;
  canClaimOrPurchase: boolean;
} {
  const meetsLevel = clampPlayerLevel(playerLevel) >= clampPlayerLevel(definition.requiredLevel);
  const claimedSet = new Set(unlockState?.claimedIds || []);
  const alreadyClaimed = claimedSet.has(definition.id);
  return {
    meetsLevel,
    alreadyClaimed,
    canClaimOrPurchase: meetsLevel && !alreadyClaimed,
  };
}
