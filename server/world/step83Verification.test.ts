/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import WebSocket from 'ws';
import { createServer } from '../../server';
import {
  DAILY_TASKS_PER_DAY,
  DAILY_TASK_GOLD_REWARD,
  DAILY_TASK_POOL,
  selectDailyTaskIdsForPlayer,
} from '../../src/game/progression/dailyTasks';
import {
  DIRECT_EXP_RATES,
  LEVEL_UNLOCK_REGISTRY,
  MAX_PLAYER_LEVEL,
  MIN_PLAYER_LEVEL,
  PRE_GRANTED_LEVEL_100_ACCOUNTS,
  applyExpGainToLevelState,
  evaluateLevelUnlockEligibility,
  formatLevelBadgeText,
  getPrestigeTierId,
  getRequiredExpForNextLevel,
  verifyPreGrantedLevel100Identity,
} from '../../src/game/progression/levelProgression';
import {
  MYANMAR_UTC_OFFSET_MS,
  ONE_CALENDAR_DAY_MS,
  getMyanmarCalendarDayKey,
} from '../../src/game/rewards/dailyLoginReward';
import { CURRENT_SAVE_VERSION, SaveSystem } from '../../src/game/systems/SaveSystem';
import { formatPrestigeNameplateText } from '../../src/game/utils/PlayerNameplate';
import { GameRoomDO } from '../cloudflare/GameRoomDO';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import {
  DailyTaskAndLevelService,
  STEP83_LEVEL100_REGISTRY_KEY,
  getPlayerProgressionStorageKey,
} from '../progression/dailyTaskAndLevelService';
import { DailyLoginRewardService } from '../rewards/dailyLoginRewardService';
import { DOStorageAdapter } from '../save/playerSaveFoundation';

class MemoryDOStorage implements DOStorageAdapter {
  public store = new Map<string, any>();
  public putCount = 0;
  public failOnPutKey: string | null = null;

  public async get<T = any>(key: string): Promise<T | undefined> {
    const val = this.store.get(key);
    return val === undefined ? undefined : (JSON.parse(JSON.stringify(val)) as T);
  }

  public async put<T = any>(key: string, value: T): Promise<void> {
    if (this.failOnPutKey && key === this.failOnPutKey) {
      throw new Error('Injected DO put failure');
    }
    this.putCount += 1;
    this.store.set(key, JSON.parse(JSON.stringify(value)));
  }
}

function createMockDOState(storage: MemoryDOStorage) {
  let pending: Promise<any> = Promise.resolve();
  return {
    storage,
    blockConcurrencyWhile: <T>(cb: () => Promise<T>): Promise<T> => {
      const next = pending.then(() => cb());
      pending = next.catch(() => undefined);
      return next;
    },
    waitForReady: () => pending,
  };
}

class MockSocket {
  public sent: Array<{ type: string; payload: any }> = [];
  public readyState = 1;
  public close(): void {}
  public send(raw: string): void {
    try {
      this.sent.push(JSON.parse(raw));
    } catch {
      // ignore
    }
  }
}

const CONFIRMED_THREE_ACCOUNTS: Array<{ uid: string; email: string }> = [
  { uid: 'C1wWm97Fw7WtMjM1K3YLoIGHmZR2', email: 'ayechanmyae095@gmail.com' },
  { uid: 'vASBuI8hZBSJn6zLxOtIfuWg0hr2', email: 'pikadotoo124@gmail.com' },
  { uid: 'RXYEbRf1HoMUEykQf3tLIOuQsop2', email: 'bolt6616@gmail.com' },
];

function testUidAllowlistAndLevelCurve(): void {
  // 1. Verify exact 3 confirmed UID <-> Email mappings and zero extra pre-grants
  assert.equal(Object.keys(PRE_GRANTED_LEVEL_100_ACCOUNTS).length, 3);
  for (const acc of CONFIRMED_THREE_ACCOUNTS) {
    assert.equal(PRE_GRANTED_LEVEL_100_ACCOUNTS[acc.uid], acc.email);
    const ok = verifyPreGrantedLevel100Identity(acc.uid, acc.email);
    assert.equal(ok.eligible, true);
    assert.equal(ok.emailMismatch, false);

    // Mismatch check with wrong email
    const mismatch = verifyPreGrantedLevel100Identity(acc.uid, 'attacker@example.com');
    assert.equal(mismatch.eligible, false);
    assert.equal(mismatch.emailMismatch, true);
    assert.equal(mismatch.expectedEmail, acc.email);
  }

  // Non-allowlisted UIDs start strictly uneligible
  const outsider = verifyPreGrantedLevel100Identity('random_new_player_4', 'player4@gmail.com');
  assert.equal(outsider.eligible, false);
  assert.equal(outsider.emailMismatch, false);

  // 2. Curve calibration: fast early, progressive later, capped cleanly at 100
  const lv1Req = getRequiredExpForNextLevel(1);
  const lv10Req = getRequiredExpForNextLevel(10);
  const lv50Req = getRequiredExpForNextLevel(50);
  const lv90Req = getRequiredExpForNextLevel(90);
  const lv100Req = getRequiredExpForNextLevel(100);
  assert.ok(lv1Req > 0 && lv1Req <= 60, `Lv1 req should be quick (${lv1Req})`);
  assert.ok(lv1Req < lv10Req && lv10Req < lv50Req && lv50Req < lv90Req);
  assert.equal(lv100Req, 0);

  // Completing 3 easy daily tasks (~100 EXP) lifts a Lv1 player ~2 levels
  const fastStart = applyExpGainToLevelState({ level: 1, exp: 0, deltaExp: 100 });
  assert.ok(fastStart.level >= 2 && fastStart.level <= 4);

  // Overshooting Lv100 caps strictly at Lv100 with 0 overflow EXP
  const capRes = applyExpGainToLevelState({ level: 99, exp: 0, deltaExp: 999999 });
  assert.equal(capRes.level, 100);
  assert.equal(capRes.exp, 0);
  assert.equal(capRes.snapshot.isLevelCap, true);
  assert.equal(capRes.snapshot.prestigeTier, 'legendary');

  // Additional EXP at Lv100 does nothing
  const atCap = applyExpGainToLevelState({ level: 100, exp: 0, deltaExp: 500 });
  assert.equal(atCap.expApplied, 0);
  assert.equal(atCap.leveledUp, false);
  assert.equal(atCap.level, 100);

  // Prestige tier boundaries
  assert.equal(getPrestigeTierId(1), 'standard');
  assert.equal(getPrestigeTierId(19), 'standard');
  assert.equal(getPrestigeTierId(20), 'silver');
  assert.equal(getPrestigeTierId(50), 'gold');
  assert.equal(getPrestigeTierId(80), 'radiant');
  assert.equal(getPrestigeTierId(100), 'legendary');

  // Strictly NO "MAX" or "MAX LEVEL" badge formatting
  assert.equal(formatLevelBadgeText(100), 'Lv100');
  assert.equal(formatLevelBadgeText(1), 'Lv1');
  assert.equal(formatPrestigeNameplateText({ name: 'Aung', level: 100 }).includes('MAX'), false);
  assert.ok(formatPrestigeNameplateText({ name: 'Aung', level: 100 }).includes('[Lv100]'));

  // Extensible Level Unlock Framework is present & intentionally empty for Step 83
  assert.equal(LEVEL_UNLOCK_REGISTRY.length, 0);
  assert.equal(
    evaluateLevelUnlockEligibility(
      {
        id: 'future_unlock_demo',
        requiredLevel: 50,
        grantMode: 'free_claim',
        targetType: 'title',
        targetId: 't_demo',
      },
      60
    ).canClaimOrPurchase,
    true
  );

  // Save V2 strictly preserved
  assert.equal(CURRENT_SAVE_VERSION, 2);
  const saveState = SaveSystem.getDefaultState('Test', 'male');
  assert.equal(saveState.version, 2);
  saveState.inventory.coins = 1234;
  saveState.player.level = 100;
  saveState.player.exp = 0;
  assert.equal(saveState.inventory.coins, 1234);

  console.log('✓ Test 1: Confirmed 3 UID allowlist, level curve, Lv100 formatting & Save V2 verified');
}

function testDailyTaskSelectionAndNoMaxUiStrings(): void {
  // 3 unique tasks per player per day
  assert.equal(DAILY_TASK_POOL.length, 8);
  const tA = selectDailyTaskIdsForPlayer({ uid: 'uidA', dayKey: '2026-08-01', salt: 's1' });
  const tB = selectDailyTaskIdsForPlayer({ uid: 'uidB', dayKey: '2026-08-01', salt: 's2' });
  assert.equal(tA.length, DAILY_TASKS_PER_DAY);
  assert.equal(new Set(tA).size, DAILY_TASKS_PER_DAY);
  assert.equal(tB.length, DAILY_TASKS_PER_DAY);
  assert.equal(new Set(tB).size, DAILY_TASKS_PER_DAY);

  // Static audit: NO Step 83 UI file renders "MAX" or "MAX LEVEL", and NO unlock list/shop gate was added
  const uiFiles = [
    'src/components/DailyTasksModal.tsx',
    'src/components/PlayerProfileModal.tsx',
    'src/components/TopNavHUD.tsx',
    'src/game/utils/PlayerNameplate.ts',
  ];
  for (const rel of uiFiles) {
    const content = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.equal(/\bMAX LEVEL\b/i.test(content), false, `${rel} must not contain MAX LEVEL`);
    assert.equal(/['"`]\s*MAX\s*['"`]/i.test(content), false, `${rel} must not render MAX`);
  }

  console.log('✓ Test 2: Daily Task pool uniqueness & zero MAX/MAX LEVEL UI audit passed');
}

async function testServerProgressionIsolationGameplayExpAndSecurity(): Promise<void> {
  const storage = new MemoryDOStorage();
  const farmLedger = new FarmPlotServerLedger();
  const dailyRewardService = new DailyLoginRewardService(storage, farmLedger);
  const progService = new DailyTaskAndLevelService(storage, farmLedger);

  // Seed existing Gold, Inventory & Daily Login Reward for one confirmed account and an arbitrary legacy player
  const targetUid = CONFIRMED_THREE_ACCOUNTS[1].uid;
  const legacy4thUid = 'arbitrary_4th_player_xyz';
  farmLedger.seedAuthoritativeEconomy(
    targetUid,
    {
      gold: 7777,
      inventorySlots: [{ item: 'axe_basic', quantity: 1 }],
      ownedClothing: ['suit_noble_coat'],
    },
    true
  );
  farmLedger.seedAuthoritativeEconomy(
    legacy4thUid,
    {
      gold: 500,
      inventorySlots: [{ item: 'pickaxe_basic', quantity: 1 }],
      ownedClothing: [],
    },
    true
  );
  await dailyRewardService.claimDailyReward({ uid: targetUid, txId: 'dr_1', nowMs: 1_700_000_000_000 });
  const preRewardState = await dailyRewardService.getClientState(targetUid, 1_700_000_000_000);
  assert.equal(preRewardState.effectiveClaimedDays, 1);

  // Pre-grant idempotent migration applies ONLY to the 3 confirmed UIDs
  const grantRes = await progService.applyOneTimeLevel100Grants(1_700_000_000_000);
  assert.equal(grantRes.alreadyInitialized, false);
  assert.deepEqual(
    [...grantRes.grantedUids].sort(),
    CONFIRMED_THREE_ACCOUNTS.map((a) => a.uid).sort()
  );
  assert.ok(storage.store.has(STEP83_LEVEL100_REGISTRY_KEY));
  for (const acc of CONFIRMED_THREE_ACCOUNTS) {
    assert.equal(await progService.getPlayerLevelSafe(acc.uid), MAX_PLAYER_LEVEL);
  }
  assert.equal(await progService.getPlayerLevelSafe(legacy4thUid), MIN_PLAYER_LEVEL);

  // Verify existing Gold (7777 + 100 from Day1 = 7877), inventory, clothing & DailyLoginReward untouched!
  const targetSnap = farmLedger.getAuthoritativeEconomySnapshot(targetUid);
  assert.equal(targetSnap.gold, 7877);
  assert.equal(targetSnap.inventorySlots[0]?.item, 'axe_basic');
  assert.deepEqual(targetSnap.ownedClothing, ['suit_noble_coat']);
  const postRewardState = await dailyRewardService.getClientState(targetUid, 1_700_000_000_000);
  assert.equal(postRewardState.effectiveClaimedDays, 1);

  // Email/UID mismatch safety guard revokes Level 100 grant immediately
  const mismatchCheck = await progService.ensurePlayerProgression({
    uid: CONFIRMED_THREE_ACCOUNTS[0].uid,
    email: 'wrong-person@example.com',
    nowMs: 1_700_000_000_000,
  });
  assert.equal(mismatchCheck.emailMismatch, true);
  assert.equal(mismatchCheck.progression.level, MIN_PLAYER_LEVEL);
  assert.equal(await progService.getPlayerLevelSafe(CONFIRMED_THREE_ACCOUNTS[0].uid), MIN_PLAYER_LEVEL);

  // Gameplay EXP rules: wood, stone, fiber = 0 direct EXP; fishing/hunting/farming/crop sell > 0 EXP
  const gamerUid = 'gamer_exp_verify_uid';
  farmLedger.seedAuthoritativeEconomy(gamerUid, { gold: 100, inventorySlots: [], ownedClothing: [] }, true);
  await progService.ensurePlayerProgression({ uid: gamerUid, email: 'gamer@example.com' });

  const woodRes = await progService.recordGameplayAction({ uid: gamerUid, action: 'gather_wood' });
  const stoneRes = await progService.recordGameplayAction({ uid: gamerUid, action: 'gather_stone' });
  const fiberRes = await progService.recordGameplayAction({ uid: gamerUid, action: 'gather_fiber', amount: 2 });
  assert.equal(woodRes.expGranted, 0);
  assert.equal(stoneRes.expGranted, 0);
  assert.equal(fiberRes.expGranted, 0);
  assert.equal(fiberRes.progression.level, 1);
  assert.equal(fiberRes.progression.exp, 0);

  // Selling non-crop items (`wood`, `seed_wheat`) gives 0 crop EXP & 0 crop sell task credit
  const sellWoodRes = await progService.recordGameplayAction({
    uid: gamerUid,
    action: 'sell_crop',
    itemId: 'wood',
    amount: 5,
  });
  assert.equal(sellWoodRes.expGranted, 0);

  const fishRes = await progService.recordGameplayAction({ uid: gamerUid, action: 'fish_catch' });
  assert.equal(fishRes.expGranted, DIRECT_EXP_RATES.FISHING_CATCH);
  const crocRes = await progService.recordGameplayAction({ uid: gamerUid, action: 'hunt_crocodile' });
  assert.equal(crocRes.expGranted, DIRECT_EXP_RATES.HUNT_CROCODILE);
  const cropRes = await progService.recordGameplayAction({
    uid: gamerUid,
    action: 'sell_crop',
    itemId: 'crop_rice',
    amount: 3,
  });
  assert.equal(cropRes.expGranted, 3 * DIRECT_EXP_RATES.SELL_CROP_PER_UNIT);

  // Daily Task completion, 200 Gold + EXP claim, double-claim rejection, and Gold rollback on storage failure
  const dayStartMs = Date.UTC(2026, 7, 10, 0, 0, 0) - MYANMAR_UTC_OFFSET_MS + 60_000;
  const taskUid = 'task_claim_security_uid';
  farmLedger.seedAuthoritativeEconomy(taskUid, { gold: 300, inventorySlots: [], ownedClothing: [] }, true);
  const initialTasks = await progService.ensurePlayerProgression({ uid: taskUid, nowMs: dayStartMs });
  assert.equal(initialTasks.tasksState.tasks.length, 3);

  const firstTask = initialTasks.tasksState.tasks[0];
  // Claiming before completion must fail cleanly
  const premature = await progService.claimDailyTask({
    uid: taskUid,
    taskId: firstTask.taskId,
    txId: 'premature_1',
    nowMs: dayStartMs,
  });
  assert.equal(premature.ok, false);
  assert.equal(premature.code, 'TASK_NOT_COMPLETED');

  // Complete all 3 tasks cleanly via gameplay actions (woodcutting updates chop_tree task even with 0 direct EXP)
  const actionMap: Record<string, Parameters<DailyTaskAndLevelService['recordGameplayAction']>[0]['action']> = {
    catch_fish: 'fish_catch',
    chop_tree: 'gather_wood',
    mine_rock: 'gather_stone',
    gather_fiber: 'gather_fiber',
    hunt_crocodile: 'hunt_crocodile',
    gather_meat: 'gather_animal_meat',
    harvest_crop: 'harvest_crop',
    sell_crop: 'sell_crop',
  };
  for (let i = 0; i < firstTask.targetCount; i++) {
    await progService.recordGameplayAction({
      uid: taskUid,
      action: actionMap[firstTask.actionKind],
      itemId: firstTask.actionKind === 'sell_crop' ? 'crop_rice' : undefined,
      amount: 1,
      nowMs: dayStartMs + i * 10,
    });
  }

  // Test Gold rollback if storage put fails mid-claim
  const progKey = getPlayerProgressionStorageKey(taskUid);
  storage.failOnPutKey = progKey;
  const rollbackRes = await progService.claimDailyTask({
    uid: taskUid,
    taskId: firstTask.taskId,
    txId: 'claim_rollback_1',
    nowMs: dayStartMs + 5000,
  });
  assert.equal(rollbackRes.ok, false);
  assert.equal(rollbackRes.code, 'PERSIST_FAILED');
  assert.equal(farmLedger.getAuthoritativeEconomySnapshot(taskUid).gold, 300, 'Gold must roll back on storage error');
  storage.failOnPutKey = null;

  // Concurrent claims for same taskId -> strictly ONE succeeds, second gets CLAIM_IN_PROGRESS or ALREADY_CLAIMED
  const [c1, c2] = await Promise.all([
    progService.claimDailyTask({ uid: taskUid, taskId: firstTask.taskId, txId: 'conc_1', nowMs: dayStartMs + 6000 }),
    progService.claimDailyTask({ uid: taskUid, taskId: firstTask.taskId, txId: 'conc_2', nowMs: dayStartMs + 6001 }),
  ]);
  const okClaims = [c1, c2].filter((r) => r.ok);
  assert.equal(okClaims.length, 1);
  assert.equal(okClaims[0].goldAwarded, DAILY_TASK_GOLD_REWARD);
  assert.equal(farmLedger.getAuthoritativeEconomySnapshot(taskUid).gold, 500);

  // Midnight Myanmar reset rotates to a fresh set of 3 tasks
  const nextMyanmarDayMs = dayStartMs + ONE_CALENDAR_DAY_MS;
  const nextDayState = await progService.ensurePlayerProgression({ uid: taskUid, nowMs: nextMyanmarDayMs });
  assert.equal(nextDayState.tasksState.dayKey, getMyanmarCalendarDayKey(nextMyanmarDayMs));
  assert.notEqual(nextDayState.tasksState.dayKey, initialTasks.tasksState.dayKey);
  assert.equal(nextDayState.tasksState.claimedCount, 0);

  console.log('✓ Test 3: Server data isolation, email/UID guard, EXP rules, concurrency rollback & midnight reset verified');
}

async function testLiveExpressAndGameRoomDOE2E(): Promise<void> {
  // 1. Live Express Server WebSocket + HTTP E2E
  const srv = await createServer({
    port: 0,
    skipVite: true,
    tokenVerifier: async (idToken: string, projectId = 'intrepid-cyclist-mbvhw') => {
      const nowSec = Math.floor(Date.now() / 1000);
      const email =
        PRE_GRANTED_LEVEL_100_ACCOUNTS[idToken] || `${idToken}@example.com`;
      return {
        valid: true,
        claims: {
          uid: idToken,
          email,
          email_verified: true,
          name: idToken,
          iss: `https://securetoken.google.com/${projectId}`,
          aud: projectId,
          sub: idToken,
          auth_time: nowSec - 60,
          iat: nowSec - 60,
          exp: nowSec + 3600,
        },
      };
    },
    economySeedResolver: async () => ({
      ok: true,
      gold: 600,
      inventorySlots: [
        { item: 'axe_basic', quantity: 1 },
        { item: 'rod_basic', quantity: 1 },
        { item: 'crop_rice', quantity: 10 },
      ],
      ownedClothing: [],
      source: 'test' as any,
    }),
  });

  const addr = srv.server.address();
  assert.ok(addr && typeof addr === 'object');
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;
  const httpBase = `http://127.0.0.1:${addr.port}`;

  const connectClient = (uid: string, name: string) =>
    new Promise<{ ws: WebSocket; msgs: any[]; roomState: any }>((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const msgs: any[] = [];
      ws.on('message', (data) => {
        const parsed = JSON.parse(data.toString());
        msgs.push(parsed);
        if (parsed.type === 's:room_state') {
          resolve({ ws, msgs, roomState: parsed.payload });
        }
      });
      ws.on('open', () => {
        ws.send(
          JSON.stringify({
            type: 'c:auth_join',
            payload: {
              idToken: uid,
              profile: { name, gender: 'male', positionX: 30, positionY: 30 },
            },
          })
        );
      });
      ws.on('error', reject);
    });

  // Connect Owner (Level 100 confirmed UID) + New Player (Level 1)
  const ownerUid = CONFIRMED_THREE_ACCOUNTS[1].uid;
  const newbieUid = 'new_player_step83_ws';
  const owner = await connectClient(ownerUid, 'OwnerPika');
  const newbie = await connectClient(newbieUid, 'Newbie');
  const waitTick = (ms = 90) => new Promise((r) => setTimeout(r, ms));
  await waitTick();

  assert.equal(owner.roomState.progression.level, 100);
  assert.equal(owner.roomState.progression.exp, 0);
  assert.equal(owner.roomState.progression.isLevelCap, true);
  assert.equal(owner.roomState.dailyTasks.tasks.length, 3);

  assert.equal(newbie.roomState.progression.level, 1);
  assert.equal(newbie.roomState.progression.exp, 0);

  // Public profile HTTP returns verified `level` WITHOUT leaking EXP/Gold
  const pubResp = await fetch(
    `${httpBase}/api/player/public-profile?targetId=${encodeURIComponent(ownerUid)}`,
    { headers: { Authorization: `Bearer ${newbieUid}` } }
  );
  assert.equal(pubResp.status, 200);
  const pubJson = (await pubResp.json()) as { ok: boolean; profile?: any };
  assert.equal(pubJson.ok, true);
  assert.equal(pubJson.profile.level, 100);
  assert.equal(pubJson.profile.exp, undefined);
  assert.equal(pubJson.profile.gold, undefined);

  // Server gameplay action (selling crop_rice near shop) pushes `s:progression_sync`
  const beforeGetTasks = newbie.msgs.length;
  newbie.ws.send(JSON.stringify({ type: 'c:daily_tasks_get', payload: {} }));
  await waitTick();
  const tasksStateMsg = newbie.msgs.slice(beforeGetTasks).find((m) => m.type === 's:daily_tasks_state');
  assert.ok(tasksStateMsg);
  assert.equal(tasksStateMsg.payload.tasks.length, 3);

  // Selling crop_rice at Town Center shop grants direct crop EXP + updates sell_crop task via s:progression_sync
  const beforeTrade = newbie.msgs.length;
  newbie.ws.send(
    JSON.stringify({
      type: 'c:shop_trade',
      payload: { txId: 'trade_crop_1', action: 'sell_item', itemId: 'crop_rice', quantity: 10 },
    })
  );
  await waitTick();
  const progSyncMsg = newbie.msgs.slice(beforeTrade).find((m) => m.type === 's:progression_sync');
  assert.ok(progSyncMsg, 'Selling crop should push s:progression_sync');
  assert.ok(progSyncMsg.payload.expGained > 0);
  assert.ok(progSyncMsg.payload.progression.exp > 0 || progSyncMsg.payload.progression.level >= 2);

  // Owner at Lv100 claims a completed daily task? First check premature claim rejection over WS
  const ownerBeforeClaim = owner.msgs.length;
  owner.ws.send(
    JSON.stringify({
      type: 'c:daily_task_claim',
      payload: { taskId: owner.roomState.dailyTasks.tasks[0].taskId, txId: 'ws_premature' },
    })
  );
  await waitTick();
  const claimFail = owner.msgs
    .slice(ownerBeforeClaim)
    .find((m) => m.type === 's:daily_task_claim_result');
  assert.ok(claimFail);
  assert.equal(claimFail.payload.ok, false);
  assert.equal(claimFail.payload.code, 'TASK_NOT_COMPLETED');

  owner.ws.close();
  newbie.ws.close();
  await new Promise<void>((resolve) => srv.server.close(() => resolve()));

  // 2. Cloudflare GameRoomDO Boot Migration & Restart Persistence Parity
  const storage = new MemoryDOStorage();
  const env: any = {
    FIREBASE_PROJECT_ID: 'intrepid-cyclist-mbvhw',
    FIREBASE_DATABASE_ID: 'ai-studio-randomcity-5937d77e-b2d8-41e1-a0e0-e3c9da9af426',
  };

  const state1 = createMockDOState(storage);
  const room1 = new GameRoomDO(state1 as any, env, {
    fetchImpl: async () => new Response('', { status: 404 }),
  });
  await state1.waitForReady();
  const room1Any = room1 as any;

  // All 3 confirmed UIDs were pre-granted Level 100 in DO storage automatically on boot!
  for (const acc of CONFIRMED_THREE_ACCOUNTS) {
    assert.equal(await room1Any.progressionService.getPlayerLevelSafe(acc.uid), 100);
  }

  // Simulate non-allowlisted DO player gaining level progress & surviving DO restart
  const doPlayerUid = 'uid_do_83_tester';
  const ws1 = new MockSocket();
  room1Any.sockets.set(ws1, doPlayerUid);
  room1Any.farmLedger.seedAuthoritativeEconomy(
    doPlayerUid,
    { gold: 400, inventorySlots: [{ item: 'axe_basic', quantity: 1 }], ownedClothing: [] },
    true
  );
  room1Any.players.set(doPlayerUid, {
    playerId: doPlayerUid,
    playerName: 'DOTester',
    gender: 'male',
    positionX: 30,
    positionY: 30,
    facingDirection: 'down',
    movementState: 'idle',
    lastUpdate: Date.now(),
    level: 1,
  });

  // Grant EXP via server gameplay helper in DO -> advances level & broadcasts s:player_level_updated
  await room1Any.applyServerGameplayProgress({ playerId: doPlayerUid, action: 'hunt_crocodile', amount: 1 });
  await room1Any.applyServerGameplayProgress({ playerId: doPlayerUid, action: 'hunt_crocodile', amount: 1 });
  const lvAfterHunt = await room1Any.progressionService.getPlayerLevelSafe(doPlayerUid);
  assert.equal(lvAfterHunt, 2, '2 crocodile hunts (56 EXP) should lift Lv1 -> Lv2');
  const levelBroadcast = ws1.sent.find((m) => m.type === 's:player_level_updated');
  assert.ok(levelBroadcast);
  assert.equal(levelBroadcast.payload.level, 2);

  // Restart GameRoomDO from durable storage -> Lv2 persists, 3 UIDs remain Lv100
  const state2 = createMockDOState(storage);
  const room2 = new GameRoomDO(state2 as any, env, {
    fetchImpl: async () => new Response('', { status: 404 }),
  });
  await state2.waitForReady();
  const room2Any = room2 as any;

  assert.equal(await room2Any.progressionService.getPlayerLevelSafe(doPlayerUid), 2);
  for (const acc of CONFIRMED_THREE_ACCOUNTS) {
    assert.equal(await room2Any.progressionService.getPlayerLevelSafe(acc.uid), 100);
  }

  console.log('✓ Test 4: Live Express WS + Cloudflare GameRoomDO E2E parity & restart persistence verified');
}

async function run(): Promise<void> {
  testUidAllowlistAndLevelCurve();
  testDailyTaskSelectionAndNoMaxUiStrings();
  await testServerProgressionIsolationGameplayExpAndSecurity();
  await testLiveExpressAndGameRoomDOE2E();
  console.log('\nALL STEP 83 VERIFICATION CHECKS PASSED!');
  process.exit(0);
}

run().catch((err) => {
  console.error('Step 83 verification failed:', err);
  process.exit(1);
});
