/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const NAME_CHANGE_COOLDOWN_DAYS = 30;
export const NAME_CHANGE_COOLDOWN_MS = NAME_CHANGE_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
export const PLAYER_NAME_MIN_LENGTH = 3;
export const PLAYER_NAME_MAX_LENGTH = 16;

// Matches Myanmar script (including extended blocks), Latin letters, digits, space, _, -, .
const ALLOWED_PLAYER_NAME_REGEX =
  /^[\u1000-\u109F\uAA60-\uAA7F\uA9E0-\uA9FFA-Za-z0-9 _.-]+$/;

// Reserved roles / system terms and common inappropriate words (checked case-insensitively)
const RESERVED_OR_BLOCKED_TERMS = [
  'admin',
  'administrator',
  'moderator',
  'server',
  'system',
  'official',
  'support',
  'staff',
  'gm',
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'dick',
  'pussy',
  'cunt',
  'whore',
  'slut',
  'bastard',
  'nigger',
  'faggot',
  'လီး',
  'စောက်',
  'ဖာ',
  'ခွေးမ',
];

export type PlayerNameValidationErrorCode =
  | 'EMPTY_NAME'
  | 'TOO_SHORT'
  | 'TOO_LONG'
  | 'INVALID_CHARS'
  | 'RESERVED_OR_INAPPROPRIATE'
  | 'SAME_NAME';

export interface PlayerNameValidationResult {
  valid: boolean;
  normalizedName: string;
  code?: PlayerNameValidationErrorCode;
  reason?: string;
}

export interface NameChangeCooldownStatus {
  eligible: boolean;
  lastChangedAt: number | null;
  nextEligibleAt: number | null;
  remainingMs: number;
  remainingDays: number;
  remainingHours: number;
}

export function normalizePlayerNameInput(rawName: unknown): string {
  if (typeof rawName !== 'string') return '';
  return rawName.trim().replace(/\s+/g, ' ');
}

export function validatePlayerName(
  rawName: unknown,
  currentName?: string
): PlayerNameValidationResult {
  const normalizedName = normalizePlayerNameInput(rawName);
  if (!normalizedName) {
    return {
      valid: false,
      normalizedName: '',
      code: 'EMPTY_NAME',
      reason: 'ကစားသမားအမည် ထည့်သွင်းပေးပါ။',
    };
  }

  const charCount = Array.from(normalizedName).length;
  if (charCount < PLAYER_NAME_MIN_LENGTH) {
    return {
      valid: false,
      normalizedName,
      code: 'TOO_SHORT',
      reason: `အမည်သည် အနည်းဆုံး စာလုံး ${PLAYER_NAME_MIN_LENGTH} လုံး ရှိရပါမည်။`,
    };
  }

  if (charCount > PLAYER_NAME_MAX_LENGTH || normalizedName.length > 40) {
    return {
      valid: false,
      normalizedName,
      code: 'TOO_LONG',
      reason: `အမည်သည် စာလုံး ${PLAYER_NAME_MAX_LENGTH} လုံးထက် မပိုရပါ။`,
    };
  }

  if (!ALLOWED_PLAYER_NAME_REGEX.test(normalizedName) || /^[\d _.-]+$/.test(normalizedName)) {
    return {
      valid: false,
      normalizedName,
      code: 'INVALID_CHARS',
      reason: 'မြန်မာစာ၊ English စာလုံးနှင့် ဂဏန်းများကိုသာ စနစ်တကျ အသုံးပြုနိုင်ပါသည်။',
    };
  }

  const lower = normalizedName.toLowerCase();
  const compactAlpha = lower.replace(/[^a-z0-9\u1000-\u109F]/g, '');
  for (const term of RESERVED_OR_BLOCKED_TERMS) {
    if (term.length <= 2) {
      if (lower === term || compactAlpha === term) {
        return {
          valid: false,
          normalizedName,
          code: 'RESERVED_OR_INAPPROPRIATE',
          reason: 'ဤအမည်ကို စနစ်အတွင်း အသုံးပြုခွင့်မရှိပါ။ အခြားအမည်တစ်ခု ရွေးချယ်ပါ။',
        };
      }
    } else if (lower.includes(term) || compactAlpha.includes(term)) {
      return {
        valid: false,
        normalizedName,
        code: 'RESERVED_OR_INAPPROPRIATE',
        reason: 'ဤအမည်ကို စနစ်အတွင်း အသုံးပြုခွင့်မရှိပါ။ အခြားအမည်တစ်ခု ရွေးချယ်ပါ။',
      };
    }
  }

  if (typeof currentName === 'string' && normalizePlayerNameInput(currentName) === normalizedName) {
    return {
      valid: false,
      normalizedName,
      code: 'SAME_NAME',
      reason: 'လက်ရှိအသုံးပြုနေသော အမည်နှင့် တူညီနေပါသည်။',
    };
  }

  return {
    valid: true,
    normalizedName,
  };
}

export function getNameChangeCooldownStatus(
  lastNameChangedAt: number | null | undefined,
  nowMs = Date.now()
): NameChangeCooldownStatus {
  if (
    typeof lastNameChangedAt !== 'number' ||
    !Number.isFinite(lastNameChangedAt) ||
    lastNameChangedAt <= 0
  ) {
    return {
      eligible: true,
      lastChangedAt: null,
      nextEligibleAt: null,
      remainingMs: 0,
      remainingDays: 0,
      remainingHours: 0,
    };
  }

  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const nextEligibleAt = lastNameChangedAt + NAME_CHANGE_COOLDOWN_MS;
  const remainingMs = Math.max(0, nextEligibleAt - safeNow);

  if (remainingMs <= 0) {
    return {
      eligible: true,
      lastChangedAt: lastNameChangedAt,
      nextEligibleAt,
      remainingMs: 0,
      remainingDays: 0,
      remainingHours: 0,
    };
  }

  const remainingDays = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
  const remainingHours = Math.ceil(remainingMs / (60 * 60 * 1000));

  return {
    eligible: false,
    lastChangedAt: lastNameChangedAt,
    nextEligibleAt,
    remainingMs,
    remainingDays,
    remainingHours,
  };
}

const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatCooldownDateLabel(timestampMs: number | null | undefined): string {
  if (typeof timestampMs !== 'number' || !Number.isFinite(timestampMs) || timestampMs <= 0) {
    return '—';
  }
  const d = new Date(timestampMs);
  const year = d.getFullYear();
  const month = SHORT_MONTH_NAMES[d.getMonth()] || 'Jan';
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year}, ${hh}:${mm}`;
}
