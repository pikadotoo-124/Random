/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ITEMS } from '../../src/game/constants';
import {
  DAILY_TASKS_PER_DAY,
  DAILY_TASK_GOLD_REWARD,
  DailyTaskActionKind,
  DailyTaskClaimResult,
  DailyTaskClientItem,
  DailyTasksClientState,
  getDailyTaskById,
  selectDailyTaskIdsForPlayer,
} from '../../src/game/progression/dailyTasks';
import {
  DIRECT_EXP_RATES,
  MAX_PLAYER_LEVEL,
  MIN_PLAYER_LEVEL,
  PRE_GRANTED_LEVEL_100_ACCOUNTS,
  PlayerProgressionSnapshot,
  applyExpGainToLevelState,
  buildProgressionSnapshot,
  clampPlayerLevel,
  verifyPreGrantedLevel100Identity,
} from '../../src/game/progression/levelProgression';
import {
  getMsUntilNextMyanmarMidnight,
  getMyanmarCalendarDayKey,
} from '../../src/game/rewards/dailyLoginReward';
import { EconomyPersistPayload, FarmPlotServerLedger } from '../farm/farmPlotService';
import { DOStorageAdapter } from '../save/playerSaveFoundation';

export const PLAYER_PROGRESSION_STORAGE_PREFIX = 'player_progression:';
export const STEP83_LEVEL100_REGISTRY_KEY = 'step83_level100_grant_registry_v1';
const MAX_RECENT_ACTION_KEYS = 250;
const MAX_PROCESSED_CLAIM_TX = 400;

export interface AssignedDailyTaskRecord {
  taskId: string;
  progress: number;
  completed: boolean;
  claimed: boolean;
  claimedAt?: number | null;
  txId?: string;
}

export interface PlayerProgressionRecord {
  uid: string;
  level: number;
  exp: number;
  assignedDayKey: string;
  tasks: AssignedDailyTaskRecord[];
  step83GrantApplied?: boolean;
  step83GrantAppliedAt?: number | null;
  step83EmailVerifiedAt?: number | null;
  emailMismatchRevoked?: boolean;
  recentActionKeys: string[];
  updatedAt: number;
}

export interface Step83GrantRegistryRecord {
  completedAt: number;
  grantedUids: string[];
}

export type GameplayProgressActionType =
  | 'fish_catch'
  | 'gather_wood'
  | 'gather_stone'
  | 'gather_fiber'
  | 'gather_animal_meat'
  | 'hunt_crocodile'
  | 'hunt_boar'
  | 'hunt_leopard'
  | 'plant_crop'
  | 'harvest_crop'
  | 'sell_crop';

export interface GameplayActionOutcome {
  ok: boolean;
  deduplicated?: boolean;
  expGranted: number;
  leveledUp: boolean;
  previousLevel: number;
  newLevel: number;
  progression: PlayerProgressionSnapshot;
  tasksState: DailyTasksClientState;
  tasksChanged: boolean;
}

function generateEntropySalt(): string {
  try {
    const g = globalThis as { crypto?: { getRandomValues?: (arr: Uint32Array) => Uint32Array } };
    if (g.crypto?.getRandomValues) {
      const buf = new Uint32Array(2);
      g.crypto.getRandomValues(buf);
      return `${buf[0].toString(36)}_${buf[1].toString(36)}`;
    }
  } catch {
    // Fallback below
  }
  return `${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;
}

function createFreshDailyTasks(
  uid: string,
  dayKey: string,
  salt?: string
): AssignedDailyTaskRecord[] {
  const picked = selectDailyTaskIdsForPlayer({
    uid,
    dayKey,
    salt: salt ?? generateEntropySalt(),
    count: DAILY_TASKS_PER_DAY,
  });
  return picked.map((taskId) => ({
    taskId,
    progress: 0,
    completed: false,
    claimed: false,
    claimedAt: null,
  }));
}

export function getPlayerProgressionStorageKey(uid: string): string {
  return `${PLAYER_PROGRESSION_STORAGE_PREFIX}${uid}`;
}

export function createDefaultProgressionRecord(
  uid: string,
  nowMs: number = Date.now(),
  grantLevel100 = false
): PlayerProgressionRecord {
  const dayKey = getMyanmarCalendarDayKey(nowMs);
  return {
    uid,
    level: grantLevel100 ? MAX_PLAYER_LEVEL : MIN_PLAYER_LEVEL,
    exp: 0,
    assignedDayKey: dayKey,
    tasks: createFreshDailyTasks(uid, dayKey),
    step83GrantApplied: grantLevel100,
    step83GrantAppliedAt: grantLevel100 ? nowMs : null,
    step83EmailVerifiedAt: null,
    emailMismatchRevoked: false,
    recentActionKeys: [],
    updatedAt: nowMs,
  };
}

export function normalizePlayerProgressionRecord(
  raw: unknown,
  uid: string,
  nowMs: number = Date.now()
): { record: PlayerProgressionRecord; changed: boolean } {
  const currentDayKey = getMyanmarCalendarDayKey(nowMs);
  if (!raw || typeof raw !== 'object') {
    return {
      record: createDefaultProgressionRecord(uid, nowMs, false),
      changed: true,
    };
  }

  const obj = raw as Record<string, unknown>;
  let changed = false;

  const rawLevel = clampPlayerLevel(obj.level);
  const rawExp =
    typeof obj.exp === 'number' && Number.isFinite(obj.exp) ? Math.max(0, Math.floor(obj.exp)) : 0;
  const snap = buildProgressionSnapshot(rawLevel, rawExp);

  const assignedDayKey =
    typeof obj.assignedDayKey === 'string' && obj.assignedDayKey.trim()
      ? obj.assignedDayKey.trim().slice(0, 16)
      : '';

  let tasks: AssignedDailyTaskRecord[] = [];
  if (assignedDayKey === currentDayKey && Array.isArray(obj.tasks)) {
    const seenIds = new Set<string>();
    for (const entry of obj.tasks) {
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, unknown>;
      const taskId = typeof e.taskId === 'string' ? e.taskId.trim() : '';
      const def = getDailyTaskById(taskId);
      if (!def || seenIds.has(taskId)) continue;
      seenIds.add(taskId);

      const rawProg =
        typeof e.progress === 'number' && Number.isFinite(e.progress)
          ? Math.max(0, Math.min(def.targetCount, Math.floor(e.progress)))
          : 0;
      const completed = Boolean(e.completed || rawProg >= def.targetCount);
      const claimed = completed && Boolean(e.claimed);
      const claimedAt =
        claimed && typeof e.claimedAt === 'number' && Number.isFinite(e.claimedAt)
          ? Math.floor(e.claimedAt)
          : null;
      const txId =
        claimed && typeof e.txId === 'string' && e.txId.trim()
          ? e.txId.trim().slice(0, 80)
          : undefined;
      tasks.push({
        taskId,
        progress: completed ? def.targetCount : rawProg,
        completed,
        claimed,
        claimedAt,
        ...(txId ? { txId } : {}),
      });
    }
  }

  if (assignedDayKey !== currentDayKey || tasks.length !== DAILY_TASKS_PER_DAY) {
    tasks = createFreshDailyTasks(uid, currentDayKey);
    changed = true;
  }

  const recentActionKeys: string[] = Array.isArray(obj.recentActionKeys)
    ? obj.recentActionKeys
        .filter((k): k is string => typeof k === 'string' && k.length > 0 && k.length <= 128)
        .slice(-MAX_RECENT_ACTION_KEYS)
    : [];

  return {
    record: {
      uid,
      level: snap.level,
      exp: snap.exp,
      assignedDayKey: currentDayKey,
      tasks,
      step83GrantApplied: Boolean(obj.step83GrantApplied),
      step83GrantAppliedAt:
        typeof obj.step83GrantAppliedAt === 'number' && Number.isFinite(obj.step83GrantAppliedAt)
          ? Math.floor(obj.step83GrantAppliedAt)
          : null,
      step83EmailVerifiedAt:
        typeof obj.step83EmailVerifiedAt === 'number' && Number.isFinite(obj.step83EmailVerifiedAt)
          ? Math.floor(obj.step83EmailVerifiedAt)
          : null,
      emailMismatchRevoked: Boolean(obj.emailMismatchRevoked),
      recentActionKeys,
      updatedAt:
        typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
          ? Math.floor(obj.updatedAt)
          : nowMs,
    },
    changed,
  };
}

export function toDailyTasksClientState(
  record: PlayerProgressionRecord,
  nowMs: number = Date.now()
): DailyTasksClientState {
  const isLevelCap = clampPlayerLevel(record.level) >= MAX_PLAYER_LEVEL;
  const tasks: DailyTaskClientItem[] = [];
  let completedCount = 0;
  let claimedCount = 0;
  let claimableCount = 0;

  for (const assigned of record.tasks) {
    const def = getDailyTaskById(assigned.taskId);
    if (!def) continue;
    const progress = Math.max(0, Math.min(def.targetCount, assigned.progress));
    const completed = assigned.completed || progress >= def.targetCount;
    const claimed = completed && Boolean(assigned.claimed);
    const canClaim = completed && !claimed;

    if (completed) completedCount++;
    if (claimed) claimedCount++;
    if (canClaim) claimableCount++;

    tasks.push({
      taskId: def.id,
      actionKind: def.actionKind,
      difficulty: def.difficulty,
      titleMy: def.titleMy,
      subtitleMy: def.subtitleMy,
      icon: def.icon,
      targetCount: def.targetCount,
      progress: completed ? def.targetCount : progress,
      completed,
      claimed,
      canClaim,
      goldReward: DAILY_TASK_GOLD_REWARD,
      expReward: isLevelCap ? 0 : def.expReward,
    });
  }

  return {
    dayKey: record.assignedDayKey,
    msUntilReset: getMsUntilNextMyanmarMidnight(nowMs),
    tasks,
    completedCount,
    claimedCount,
    claimableCount,
    isLevelCap,
  };
}

export class DailyTaskAndLevelService {
  private uidLocks = new Map<string, Promise<unknown>>();
  private inFlightClaimUids = new Set<string>();
  private processedClaimTx = new Map<string, DailyTaskClaimResult & { progression?: PlayerProgressionSnapshot }>();

  constructor(
    private readonly storage: DOStorageAdapter,
    private readonly farmLedger: FarmPlotServerLedger
  ) {}

  private withUidLock<T>(uid: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.uidLocks.get(uid) || Promise.resolve();
    const run = prev.then(fn, fn);
    const tracked = run.catch(() => undefined);
    this.uidLocks.set(uid, tracked);
    tracked.finally(() => {
      if (this.uidLocks.get(uid) === tracked) {
        this.uidLocks.delete(uid);
      }
    });
    return run;
  }

  private rememberTx(
    cacheKey: string,
    result: DailyTaskClaimResult & { progression?: PlayerProgressionSnapshot }
  ): void {
    this.processedClaimTx.set(cacheKey, result);
    if (this.processedClaimTx.size > MAX_PROCESSED_CLAIM_TX) {
      const oldestKey = this.processedClaimTx.keys().next().value;
      if (oldestKey) this.processedClaimTx.delete(oldestKey);
    }
  }

  /**
   * Idempotent one-time initialization for ONLY the 3 authorized existing production UIDs.
   * Never scans or mutates arbitrary knownPlayers, Gold, Inventory, Houses, Farms, or Save V2.
   */
  public async applyOneTimeLevel100Grants(nowMs: number = Date.now()): Promise<{
    grantedUids: string[];
    alreadyInitialized: boolean;
  }> {
    const registry = await this.storage.get<Step83GrantRegistryRecord | undefined>(
      STEP83_LEVEL100_REGISTRY_KEY
    );
    const targetUids = Object.keys(PRE_GRANTED_LEVEL_100_ACCOUNTS);
    if (
      registry &&
      targetUids.every((uid) => Array.isArray(registry.grantedUids) && registry.grantedUids.includes(uid))
    ) {
      return {
        grantedUids: [...registry.grantedUids],
        alreadyInitialized: true,
      };
    }

    const grantedUids: string[] = [];
    for (const uid of targetUids) {
      await this.withUidLock(uid, async () => {
        const key = getPlayerProgressionStorageKey(uid);
        const existingRaw = await this.storage.get<unknown>(key);
        if (!existingRaw) {
          const rec = createDefaultProgressionRecord(uid, nowMs, true);
          await this.storage.put(key, rec);
          grantedUids.push(uid);
          return;
        }
        const normalized = normalizePlayerProgressionRecord(existingRaw, uid, nowMs);
        const rec = normalized.record;
        if (rec.emailMismatchRevoked) {
          return;
        }
        if (!rec.step83GrantApplied) {
          rec.level = MAX_PLAYER_LEVEL;
          rec.exp = 0;
          rec.step83GrantApplied = true;
          rec.step83GrantAppliedAt = nowMs;
          rec.updatedAt = nowMs;
          await this.storage.put(key, rec);
        }
        grantedUids.push(uid);
      });
    }

    await this.storage.put(STEP83_LEVEL100_REGISTRY_KEY, {
      completedAt: nowMs,
      grantedUids,
    } satisfies Step83GrantRegistryRecord);

    return {
      grantedUids,
      alreadyInitialized: false,
    };
  }

  private async loadNormalizedRecord(
    uid: string,
    nowMs: number,
    verifiedEmail?: string | null
  ): Promise<{
    record: PlayerProgressionRecord;
    needsSave: boolean;
    emailMismatch: boolean;
  }> {
    const key = getPlayerProgressionStorageKey(uid);
    const raw = await this.storage.get<unknown>(key);
    const identity = verifyPreGrantedLevel100Identity(uid, verifiedEmail);

    if (!raw) {
      if (identity.emailMismatch) {
        console.error(
          `[Step83 Security] Refused Level 100 grant for UID ${uid}: expected email ${identity.expectedEmail}, received ${verifiedEmail}`
        );
        const blocked = createDefaultProgressionRecord(uid, nowMs, false);
        blocked.emailMismatchRevoked = true;
        return { record: blocked, needsSave: true, emailMismatch: true };
      }
      const created = createDefaultProgressionRecord(uid, nowMs, identity.eligible);
      if (identity.eligible && verifiedEmail) {
        created.step83EmailVerifiedAt = nowMs;
      }
      return { record: created, needsSave: true, emailMismatch: false };
    }

    const normalized = normalizePlayerProgressionRecord(raw, uid, nowMs);
    const rec = normalized.record;
    let needsSave = normalized.changed;

    if (identity.emailMismatch) {
      console.error(
        `[Step83 Security] UID/Email mismatch detected for ${uid}: expected ${identity.expectedEmail}, received ${verifiedEmail}. Revoking Level 100 grant.`
      );
      if (rec.step83GrantApplied || rec.level >= MAX_PLAYER_LEVEL || !rec.emailMismatchRevoked) {
        rec.level = MIN_PLAYER_LEVEL;
        rec.exp = 0;
        rec.step83GrantApplied = false;
        rec.emailMismatchRevoked = true;
        rec.updatedAt = nowMs;
        needsSave = true;
      }
      return { record: rec, needsSave, emailMismatch: true };
    }

    if (identity.eligible && !rec.step83GrantApplied && !rec.emailMismatchRevoked) {
      rec.level = MAX_PLAYER_LEVEL;
      rec.exp = 0;
      rec.step83GrantApplied = true;
      rec.step83GrantAppliedAt = nowMs;
      if (verifiedEmail) {
        rec.step83EmailVerifiedAt = nowMs;
      }
      rec.updatedAt = nowMs;
      needsSave = true;
    } else if (identity.eligible && verifiedEmail && !rec.step83EmailVerifiedAt) {
      rec.step83EmailVerifiedAt = nowMs;
      needsSave = true;
    }

    return { record: rec, needsSave, emailMismatch: false };
  }

  public async ensurePlayerProgression(params: {
    uid: string;
    email?: string | null;
    nowMs?: number;
  }): Promise<{
    progression: PlayerProgressionSnapshot;
    tasksState: DailyTasksClientState;
    emailMismatch: boolean;
  }> {
    const uid = typeof params.uid === 'string' ? params.uid.trim() : '';
    const nowMs =
      typeof params.nowMs === 'number' && Number.isFinite(params.nowMs) ? params.nowMs : Date.now();
    if (!uid) {
      const snap = buildProgressionSnapshot(MIN_PLAYER_LEVEL, 0);
      return {
        progression: snap,
        tasksState: {
          dayKey: getMyanmarCalendarDayKey(nowMs),
          msUntilReset: getMsUntilNextMyanmarMidnight(nowMs),
          tasks: [],
          completedCount: 0,
          claimedCount: 0,
          claimableCount: 0,
          isLevelCap: false,
        },
        emailMismatch: false,
      };
    }

    return this.withUidLock(uid, async () => {
      const { record, needsSave, emailMismatch } = await this.loadNormalizedRecord(
        uid,
        nowMs,
        params.email
      );
      if (needsSave) {
        await this.storage.put(getPlayerProgressionStorageKey(uid), record);
      }
      return {
        progression: buildProgressionSnapshot(record.level, record.exp),
        tasksState: toDailyTasksClientState(record, nowMs),
        emailMismatch,
      };
    });
  }

  public async getPlayerLevelSafe(uid: string): Promise<number> {
    const cleanUid = typeof uid === 'string' ? uid.trim() : '';
    if (!cleanUid) return MIN_PLAYER_LEVEL;
    const raw = await this.storage.get<unknown>(getPlayerProgressionStorageKey(cleanUid));
    if (raw && typeof raw === 'object') {
      const obj = raw as Record<string, unknown>;
      if (typeof obj.level === 'number' && Number.isFinite(obj.level)) {
        return clampPlayerLevel(obj.level);
      }
    }
    return PRE_GRANTED_LEVEL_100_ACCOUNTS[cleanUid] ? MAX_PLAYER_LEVEL : MIN_PLAYER_LEVEL;
  }

  /**
   * Server-authoritative gameplay EXP + Daily Task progress tracker.
   * Must ONLY be called AFTER the underlying server action has succeeded & committed.
   * Woodcutting, rock mining, and fiber gathering grant STRICTLY 0 direct EXP.
   */
  public async recordGameplayAction(params: {
    uid: string;
    action: GameplayProgressActionType;
    amount?: number;
    itemId?: string;
    dedupKey?: string;
    nowMs?: number;
  }): Promise<GameplayActionOutcome> {
    const uid = typeof params.uid === 'string' ? params.uid.trim() : '';
    const nowMs =
      typeof params.nowMs === 'number' && Number.isFinite(params.nowMs) ? params.nowMs : Date.now();
    const cleanAmount =
      typeof params.amount === 'number' && Number.isFinite(params.amount) && params.amount > 0
        ? Math.floor(params.amount)
        : 1;

    if (!uid) {
      const snap = buildProgressionSnapshot(MIN_PLAYER_LEVEL, 0);
      return {
        ok: false,
        expGranted: 0,
        leveledUp: false,
        previousLevel: MIN_PLAYER_LEVEL,
        newLevel: MIN_PLAYER_LEVEL,
        progression: snap,
        tasksState: {
          dayKey: getMyanmarCalendarDayKey(nowMs),
          msUntilReset: getMsUntilNextMyanmarMidnight(nowMs),
          tasks: [],
          completedCount: 0,
          claimedCount: 0,
          claimableCount: 0,
          isLevelCap: false,
        },
        tasksChanged: false,
      };
    }

    return this.withUidLock(uid, async () => {
      const { record, needsSave } = await this.loadNormalizedRecord(uid, nowMs);
      let dirty = needsSave;

      const dedupKey =
        typeof params.dedupKey === 'string' && params.dedupKey.trim()
          ? params.dedupKey.trim().slice(0, 120)
          : undefined;
      if (dedupKey && record.recentActionKeys.includes(dedupKey)) {
        if (dirty) {
          await this.storage.put(getPlayerProgressionStorageKey(uid), record);
        }
        return {
          ok: true,
          deduplicated: true,
          expGranted: 0,
          leveledUp: false,
          previousLevel: record.level,
          newLevel: record.level,
          progression: buildProgressionSnapshot(record.level, record.exp),
          tasksState: toDailyTasksClientState(record, nowMs),
          tasksChanged: false,
        };
      }

      let rawExpGain = 0;
      let taskActionKind: DailyTaskActionKind | null = null;
      let taskDelta = 0;

      switch (params.action) {
        case 'fish_catch':
          rawExpGain = DIRECT_EXP_RATES.FISHING_CATCH;
          taskActionKind = 'catch_fish';
          taskDelta = 1;
          break;
        case 'gather_wood':
          // Strict rule: Woodcutting yields 0 direct EXP
          rawExpGain = 0;
          taskActionKind = 'chop_tree';
          taskDelta = 1;
          break;
        case 'gather_stone':
          // Strict rule: Mining rocks yields 0 direct EXP
          rawExpGain = 0;
          taskActionKind = 'mine_rock';
          taskDelta = 1;
          break;
        case 'gather_fiber':
          // Strict rule: Fiber/bush gathering yields 0 direct EXP
          rawExpGain = 0;
          taskActionKind = 'gather_fiber';
          taskDelta = cleanAmount;
          break;
        case 'gather_animal_meat':
          rawExpGain = DIRECT_EXP_RATES.HUNT_ANIMAL_MEAT;
          taskActionKind = 'gather_meat';
          taskDelta = cleanAmount;
          break;
        case 'hunt_crocodile':
          rawExpGain = DIRECT_EXP_RATES.HUNT_CROCODILE;
          taskActionKind = 'hunt_crocodile';
          taskDelta = 1;
          break;
        case 'hunt_boar':
          rawExpGain = DIRECT_EXP_RATES.HUNT_WILD_BOAR;
          taskActionKind = 'gather_meat';
          taskDelta = cleanAmount;
          break;
        case 'hunt_leopard':
          rawExpGain = DIRECT_EXP_RATES.HUNT_LEOPARD;
          taskActionKind = 'gather_meat';
          taskDelta = cleanAmount;
          break;
        case 'plant_crop':
          rawExpGain = DIRECT_EXP_RATES.FARM_PLANT_CROP;
          break;
        case 'harvest_crop':
          rawExpGain = DIRECT_EXP_RATES.FARM_HARVEST_CROP;
          taskActionKind = 'harvest_crop';
          taskDelta = cleanAmount;
          break;
        case 'sell_crop': {
          const itemDef = params.itemId ? (ITEMS as Record<string, (typeof ITEMS)[keyof typeof ITEMS]>)[params.itemId] : undefined;
          // Anti-exploit guard: ONLY harvested farm crops (`category === 'crop'` and not shop-buyable) grant EXP/sell task credit
          if (itemDef && itemDef.category === 'crop' && !itemDef.buyPrice) {
            rawExpGain = Math.min(
              DIRECT_EXP_RATES.SELL_CROP_MAX_PER_TRADE,
              cleanAmount * DIRECT_EXP_RATES.SELL_CROP_PER_UNIT
            );
            taskActionKind = 'sell_crop';
            taskDelta = cleanAmount;
          }
          break;
        }
      }

      const expOutcome = applyExpGainToLevelState({
        level: record.level,
        exp: record.exp,
        deltaExp: rawExpGain,
      });

      if (expOutcome.expApplied > 0 || expOutcome.leveledUp) {
        record.level = expOutcome.level;
        record.exp = expOutcome.exp;
        record.updatedAt = nowMs;
        dirty = true;
      }

      let tasksChanged = false;
      if (taskActionKind && taskDelta > 0) {
        for (const assigned of record.tasks) {
          const def = getDailyTaskById(assigned.taskId);
          if (!def || def.actionKind !== taskActionKind) continue;
          if (assigned.completed) continue;
          const nextProg = Math.min(def.targetCount, assigned.progress + taskDelta);
          if (nextProg !== assigned.progress) {
            assigned.progress = nextProg;
            if (nextProg >= def.targetCount) {
              assigned.completed = true;
            }
            tasksChanged = true;
            dirty = true;
          }
        }
      }

      if (dedupKey) {
        record.recentActionKeys = [...record.recentActionKeys, dedupKey].slice(-MAX_RECENT_ACTION_KEYS);
        dirty = true;
      }

      if (dirty) {
        record.updatedAt = nowMs;
        await this.storage.put(getPlayerProgressionStorageKey(uid), record);
      }

      return {
        ok: true,
        expGranted: expOutcome.expApplied,
        leveledUp: expOutcome.leveledUp,
        previousLevel: expOutcome.previousLevel,
        newLevel: expOutcome.level,
        progression: expOutcome.snapshot,
        tasksState: toDailyTasksClientState(record, nowMs),
        tasksChanged,
      };
    });
  }

  /**
   * Server-authoritative Daily Task reward claim.
   * Pays strictly 200 Gold + task's difficulty-scaled EXP (0 EXP at Level 100).
   */
  public async claimDailyTask(params: {
    uid: string;
    taskId: unknown;
    txId?: unknown;
    nowMs?: number;
    persistEconomy?: (economy: EconomyPersistPayload) => Promise<void>;
  }): Promise<DailyTaskClaimResult & { progression: PlayerProgressionSnapshot }> {
    const uid = typeof params.uid === 'string' ? params.uid.trim() : '';
    const taskId = typeof params.taskId === 'string' ? params.taskId.trim() : '';
    const nowMs =
      typeof params.nowMs === 'number' && Number.isFinite(params.nowMs) ? params.nowMs : Date.now();
    const rawTxId =
      typeof params.txId === 'string' && params.txId.trim().length > 0
        ? params.txId.trim().slice(0, 80)
        : undefined;

    if (!uid) {
      const snap = buildProgressionSnapshot(MIN_PLAYER_LEVEL, 0);
      return {
        ok: false,
        txId: rawTxId,
        taskId,
        code: 'INVALID_PLAYER',
        reason: 'ကစားသမား အထောက်အထား မမှန်ကန်ပါ',
        tasksState: {
          dayKey: getMyanmarCalendarDayKey(nowMs),
          msUntilReset: getMsUntilNextMyanmarMidnight(nowMs),
          tasks: [],
          completedCount: 0,
          claimedCount: 0,
          claimableCount: 0,
          isLevelCap: false,
        },
        progression: snap,
      };
    }

    if (rawTxId) {
      const cached = this.processedClaimTx.get(`${uid}:${rawTxId}`);
      if (cached) {
        const fresh = await this.ensurePlayerProgression({ uid, nowMs });
        return {
          ...cached,
          goldBalance: this.farmLedger.getPlayerGold(uid),
          tasksState: fresh.tasksState,
          progression: fresh.progression,
          deduplicated: true,
        };
      }
    }

    if (this.inFlightClaimUids.has(uid)) {
      const current = await this.ensurePlayerProgression({ uid, nowMs });
      return {
        ok: false,
        txId: rawTxId,
        taskId,
        code: 'CLAIM_IN_PROGRESS',
        reason: 'တာဝန်ဆုလာဘ် ထုတ်ယူနေဆဲ ဖြစ်ပါသည် (ခဏစောင့်ပါ)',
        goldBalance: this.farmLedger.getPlayerGold(uid),
        tasksState: current.tasksState,
        progression: current.progression,
      };
    }

    this.inFlightClaimUids.add(uid);
    try {
      return await this.withUidLock(uid, async () => {
        const key = getPlayerProgressionStorageKey(uid);
        const { record } = await this.loadNormalizedRecord(uid, nowMs);
        const prevRecord: PlayerProgressionRecord = JSON.parse(JSON.stringify(record));
        const currentTasksState = toDailyTasksClientState(record, nowMs);
        const currentProgression = buildProgressionSnapshot(record.level, record.exp);

        const assigned = record.tasks.find((t) => t.taskId === taskId);
        const def = getDailyTaskById(taskId);
        if (!assigned || !def) {
          return {
            ok: false,
            txId: rawTxId,
            taskId,
            code: 'TASK_NOT_ASSIGNED',
            reason: 'ယနေ့အတွက် ဤတာဝန် မရှိပါ (Reset ဖြစ်သွားနိုင်သည်)',
            goldBalance: this.farmLedger.getPlayerGold(uid),
            tasksState: currentTasksState,
            progression: currentProgression,
          };
        }

        if (!assigned.completed && assigned.progress < def.targetCount) {
          return {
            ok: false,
            txId: rawTxId,
            taskId,
            code: 'TASK_NOT_COMPLETED',
            reason: 'တာဝန် မပြီးမြောက်သေးပါ',
            goldBalance: this.farmLedger.getPlayerGold(uid),
            tasksState: currentTasksState,
            progression: currentProgression,
          };
        }

        if (assigned.claimed) {
          return {
            ok: false,
            txId: rawTxId,
            taskId,
            code: 'ALREADY_CLAIMED',
            reason: 'ဤတာဝန်၏ ဆုလာဘ်ကို ထုတ်ယူပြီးဖြစ်ပါသည်',
            goldBalance: this.farmLedger.getPlayerGold(uid),
            tasksState: currentTasksState,
            progression: currentProgression,
          };
        }

        const expRes = applyExpGainToLevelState({
          level: record.level,
          exp: record.exp,
          deltaExp: def.expReward,
        });

        assigned.completed = true;
        assigned.progress = def.targetCount;
        assigned.claimed = true;
        assigned.claimedAt = nowMs;
        if (rawTxId) assigned.txId = rawTxId;
        record.level = expRes.level;
        record.exp = expRes.exp;
        record.updatedAt = nowMs;

        // Step 1: Persist progression/claim first so crashes cannot double-claim
        try {
          await this.storage.put(key, record);
        } catch {
          return {
            ok: false,
            txId: rawTxId,
            taskId,
            code: 'PERSIST_FAILED',
            reason: 'တာဝန်မှတ်တမ်း သိမ်းဆည်းရာတွင် အမှားဖြစ်ပေါ်ခဲ့ပါသည်',
            goldBalance: this.farmLedger.getPlayerGold(uid),
            tasksState: currentTasksState,
            progression: currentProgression,
          };
        }

        // Step 2: Credit strictly 200 Gold atomically; roll back claim if Gold credit fails
        const creditRes = await this.farmLedger.creditAuthoritativeGoldAtomic({
          uid,
          amount: DAILY_TASK_GOLD_REWARD,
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
            taskId,
            code:
              creditRes.code === 'LEDGER_UNVERIFIED'
                ? 'LEDGER_UNVERIFIED'
                : creditRes.code === 'TRADE_IN_PROGRESS'
                ? 'CLAIM_IN_PROGRESS'
                : 'PERSIST_FAILED',
            reason: creditRes.reason || 'Gold ထည့်သွင်းရာတွင် အမှားဖြစ်ပေါ်ခဲ့ပါသည်',
            goldBalance: this.farmLedger.getPlayerGold(uid),
            tasksState: currentTasksState,
            progression: currentProgression,
          };
        }

        const nextTasksState = toDailyTasksClientState(record, nowMs);
        const successResult: DailyTaskClaimResult & { progression: PlayerProgressionSnapshot } = {
          ok: true,
          txId: rawTxId,
          taskId,
          goldAwarded: DAILY_TASK_GOLD_REWARD,
          goldBalance: creditRes.balance,
          expAwarded: expRes.expApplied,
          leveledUp: expRes.leveledUp,
          previousLevel: expRes.previousLevel,
          newLevel: expRes.level,
          tasksState: nextTasksState,
          progression: expRes.snapshot,
        };
        if (rawTxId) {
          this.rememberTx(`${uid}:${rawTxId}`, successResult);
        }
        return successResult;
      });
    } finally {
      this.inFlightClaimUids.delete(uid);
    }
  }
}
