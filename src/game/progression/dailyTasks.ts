/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getMsUntilNextMyanmarMidnight, getMyanmarCalendarDayKey } from '../rewards/dailyLoginReward';

export const DAILY_TASKS_PER_DAY = 3;
export const DAILY_TASK_GOLD_REWARD = 200;

export type DailyTaskActionKind =
  | 'catch_fish'
  | 'chop_tree'
  | 'mine_rock'
  | 'gather_fiber'
  | 'hunt_crocodile'
  | 'gather_meat'
  | 'harvest_crop'
  | 'sell_crop';

export type DailyTaskDifficulty = 'easy' | 'medium' | 'hard';

export interface DailyTaskDefinition {
  id: string;
  actionKind: DailyTaskActionKind;
  difficulty: DailyTaskDifficulty;
  titleMy: string;
  subtitleMy: string;
  icon: string;
  targetCount: number;
  goldReward: number;
  expReward: number;
}

export const DAILY_TASK_POOL: ReadonlyArray<DailyTaskDefinition> = [
  {
    id: 'task_catch_fish_10',
    actionKind: 'catch_fish',
    difficulty: 'easy',
    titleMy: 'ငါး ၁၀ ကောင် မျှားပါ',
    subtitleMy: 'ရေကန် သို့မဟုတ် တံတားပေါ်မှ ငါးမျှားတံဖြင့် မျှားယူပါ',
    icon: '🐟',
    targetCount: 10,
    goldReward: DAILY_TASK_GOLD_REWARD,
    expReward: 35,
  },
  {
    id: 'task_chop_trees_20',
    actionKind: 'chop_tree',
    difficulty: 'easy',
    titleMy: 'သစ်ပင် ၂၀ ပင် ခုတ်ပါ',
    subtitleMy: 'ပုဆိန်ဖြင့် တောအုပ်နှင့် မြက်ခင်းရှိ သစ်ပင်များ ခုတ်ယူပါ',
    icon: '🪵',
    targetCount: 20,
    goldReward: DAILY_TASK_GOLD_REWARD,
    expReward: 35,
  },
  {
    id: 'task_mine_rocks_20',
    actionKind: 'mine_rock',
    difficulty: 'easy',
    titleMy: 'ကျောက်တုံး ၂၀ တုံး တူးဖော်ပါ',
    subtitleMy: 'ပေါက်တူးဖြင့် ကျောက်ဆောင်များကို ခွဲယူစုဆောင်းပါ',
    icon: '🪨',
    targetCount: 20,
    goldReward: DAILY_TASK_GOLD_REWARD,
    expReward: 35,
  },
  {
    id: 'task_gather_fiber_20',
    actionKind: 'gather_fiber',
    difficulty: 'easy',
    titleMy: 'အပင်မျှင် (Fiber) ၂၀ စုဆောင်းပါ',
    subtitleMy: 'တံစဉ်ဖြင့် ခြုံပုတ်နှင့် မြက်ပင်များကို ရိတ်သိမ်းပါ',
    icon: '🌿',
    targetCount: 20,
    goldReward: DAILY_TASK_GOLD_REWARD,
    expReward: 30,
  },
  {
    id: 'task_hunt_croc_15',
    actionKind: 'hunt_crocodile',
    difficulty: 'hard',
    titleMy: 'မိချောင်း ၁၅ ကောင် အမဲလိုက်ပါ',
    subtitleMy: 'မိချောင်းထိုးလှံဖြင့် ရေကန်တစ်ဝိုက် မိချောင်းများ အမဲလိုက်ပါ',
    icon: '🐊',
    targetCount: 15,
    goldReward: DAILY_TASK_GOLD_REWARD,
    expReward: 60,
  },
  {
    id: 'task_gather_meat_10',
    actionKind: 'gather_meat',
    difficulty: 'medium',
    titleMy: 'အသားစိမ်း ၁၀ ခု စုဆောင်းပါ',
    subtitleMy: 'တောယုန်၊ သမင်၊ တောဝက် သို့မဟုတ် ကျားသစ် အမဲလိုက်ပါ',
    icon: '🥩',
    targetCount: 10,
    goldReward: DAILY_TASK_GOLD_REWARD,
    expReward: 45,
  },
  {
    id: 'task_harvest_crops_10',
    actionKind: 'harvest_crop',
    difficulty: 'medium',
    titleMy: 'သီးနှံ ၁၀ ခု ရိတ်သိမ်းပါ',
    subtitleMy: 'စိုက်ပျိုးမြေကွက်တွင် ကြီးထွားပြီးသော သီးနှံများ ရိတ်သိမ်းပါ',
    icon: '🌾',
    targetCount: 10,
    goldReward: DAILY_TASK_GOLD_REWARD,
    expReward: 45,
  },
  {
    id: 'task_sell_crops_10',
    actionKind: 'sell_crop',
    difficulty: 'hard',
    titleMy: 'စိုက်ပျိုးသီးနှံ ၁၀ ခု ရောင်းချပါ',
    subtitleMy: 'ရိတ်သိမ်းရရှိသော သီးနှံများကို ဈေးဆိုင်တွင် ရောင်းချပါ',
    icon: '🧺',
    targetCount: 10,
    goldReward: DAILY_TASK_GOLD_REWARD,
    expReward: 50,
  },
];

export const DAILY_TASK_MAP: Readonly<Record<string, DailyTaskDefinition>> = Object.fromEntries(
  DAILY_TASK_POOL.map((t) => [t.id, t])
);

export function getDailyTaskById(taskId: string | null | undefined): DailyTaskDefinition | undefined {
  if (!taskId || typeof taskId !== 'string') return undefined;
  return DAILY_TASK_MAP[taskId];
}

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Selects 3 unique daily tasks per player per Myanmar calendar day (UTC+06:30).
 * Accepts optional entropy salt so tasks vary naturally across players and resets.
 */
export function selectDailyTaskIdsForPlayer(params: {
  uid: string;
  dayKey: string;
  salt?: string;
  pool?: ReadonlyArray<DailyTaskDefinition>;
  count?: number;
}): string[] {
  const pool = params.pool || DAILY_TASK_POOL;
  const desiredCount = Math.min(pool.length, Math.max(1, params.count ?? DAILY_TASKS_PER_DAY));
  const ids = pool.map((t) => t.id);

  let state = hashSeed(`${params.uid}|${params.dayKey}|${params.salt || ''}`);
  const nextRand = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = ids[i];
    ids[i] = ids[j];
    ids[j] = tmp;
  }

  return ids.slice(0, desiredCount);
}

export interface DailyTaskClientItem {
  taskId: string;
  actionKind: DailyTaskActionKind;
  difficulty: DailyTaskDifficulty;
  titleMy: string;
  subtitleMy: string;
  icon: string;
  targetCount: number;
  progress: number;
  completed: boolean;
  claimed: boolean;
  canClaim: boolean;
  goldReward: number;
  expReward: number;
}

export interface DailyTasksClientState {
  dayKey: string;
  msUntilReset: number;
  tasks: DailyTaskClientItem[];
  completedCount: number;
  claimedCount: number;
  claimableCount: number;
  isLevelCap: boolean;
}

export interface DailyTaskClaimResult {
  ok: boolean;
  txId?: string;
  taskId: string;
  goldAwarded?: number;
  goldBalance?: number;
  expAwarded?: number;
  leveledUp?: boolean;
  previousLevel?: number;
  newLevel?: number;
  code?:
    | 'INVALID_PLAYER'
    | 'TASK_NOT_ASSIGNED'
    | 'TASK_NOT_COMPLETED'
    | 'ALREADY_CLAIMED'
    | 'CLAIM_IN_PROGRESS'
    | 'LEDGER_UNVERIFIED'
    | 'PERSIST_FAILED'
    | 'RATE_LIMITED';
  reason?: string;
  deduplicated?: boolean;
  tasksState: DailyTasksClientState;
}

export function buildEmptyDailyTasksClientState(
  nowMs: number = Date.now(),
  isLevelCap = false
): DailyTasksClientState {
  return {
    dayKey: getMyanmarCalendarDayKey(nowMs),
    msUntilReset: getMsUntilNextMyanmarMidnight(nowMs),
    tasks: [],
    completedCount: 0,
    claimedCount: 0,
    claimableCount: 0,
    isLevelCap,
  };
}
