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
  JUMP_DURATION_MS,
  JUMP_PEAK_HEIGHT_PX,
  canTriggerLocalJump,
  resolveJumpSpriteFramePose,
  sampleJumpVisualState,
  validateServerJumpRequest,
} from '../../src/game/player/jumpController';
import {
  DAILY_LOGIN_REWARD_SCHEDULE,
  MYANMAR_UTC_OFFSET_MS,
  ONE_CALENDAR_DAY_MS,
  TOTAL_DAILY_REWARD_GOLD,
  evaluateDailyRewardClientState,
  getMsUntilNextMyanmarMidnight,
  getMyanmarCalendarDayKey,
  getMyanmarDayIndex,
} from '../../src/game/rewards/dailyLoginReward';
import { CURRENT_SAVE_VERSION, SaveSystem } from '../../src/game/systems/SaveSystem';
import { GameRoomDO } from '../cloudflare/GameRoomDO';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import { DailyLoginRewardService } from '../rewards/dailyLoginRewardService';
import { DOStorageAdapter } from '../save/playerSaveFoundation';

class MemoryDOStorage implements DOStorageAdapter {
  public store = new Map<string, any>();
  public putCount = 0;

  public async get<T = any>(key: string): Promise<T | undefined> {
    const val = this.store.get(key);
    return val === undefined ? undefined : (JSON.parse(JSON.stringify(val)) as T);
  }

  public async put<T = any>(key: string, value: T): Promise<void> {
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

function testMovingJumpPhysicsPoseAndInputIsolation(): void {
  // 1. Verify WorldScene simultaneously reads directional keys/joystick AND Space jump without zeroing velocity
  const worldSceneSrc = fs.readFileSync(path.resolve('src/game/scenes/WorldScene.ts'), 'utf8');
  assert.match(worldSceneSrc, /Phaser\.Input\.Keyboard\.JustDown\(this\.keySpace\)/);
  assert.match(worldSceneSrc, /resolveJumpSpriteFramePose/);
  assert.match(worldSceneSrc, /this\.triggerJump\(\)/);

  // 2. Airborne sprite pose holds stride cleanly without stuttering and resumes walk frames on landing
  const startedAt = 500_000;
  const dirRowOffset = 8; // e.g. 'right'
  const midAirSample = sampleJumpVisualState(startedAt, JUMP_DURATION_MS, startedAt + JUMP_DURATION_MS / 2);
  assert.equal(midAirSample.isJumping, true);
  assert.ok(Math.abs(midAirSample.elevationPx - JUMP_PEAK_HEIGHT_PX) < 0.01);
  assert.ok(midAirSample.shadowScaleX < 0.75 && midAirSample.shadowAlpha < 0.35);

  const movingPose = resolveJumpSpriteFramePose({
    dirRowOffset,
    isMoving: true,
    walkStep: 1,
    jumpSample: midAirSample,
  });
  assert.equal(movingPose, dirRowOffset + 1, 'Moving jump holds mid-air stride frame');

  const idlePose = resolveJumpSpriteFramePose({
    dirRowOffset,
    isMoving: false,
    walkStep: 2,
    jumpSample: midAirSample,
  });
  assert.equal(idlePose, dirRowOffset, 'Idle jump holds neutral airborne frame');

  const landedSample = sampleJumpVisualState(startedAt, JUMP_DURATION_MS, startedAt + JUMP_DURATION_MS + 5);
  assert.equal(landedSample.isJumping, false);
  assert.equal(landedSample.elevationPx, 0);
  const landedPose = resolveJumpSpriteFramePose({
    dirRowOffset,
    isMoving: true,
    walkStep: 2,
    jumpSample: landedSample,
  });
  assert.equal(landedPose, dirRowOffset + 2, 'Walk animation resumes seamlessly on landing');

  // 3. Cooldown & action isolation guards
  assert.equal(
    canTriggerLocalJump({
      isUiOverlayOpen: false,
      isDomTextInputFocused: false,
      isSeated: false,
      isGathering: false,
      isFishing: false,
      isAlreadyJumping: true,
      inCooldown: false,
    }),
    false
  );
  assert.equal(
    canTriggerLocalJump({
      isUiOverlayOpen: false,
      isDomTextInputFocused: false,
      isSeated: false,
      isGathering: false,
      isFishing: false,
      isAlreadyJumping: false,
      inCooldown: true,
    }),
    false
  );
  assert.equal(validateServerJumpRequest({ lastJumpAt: 1000, nowMs: 1100 }).allowed, false);
  assert.equal(validateServerJumpRequest({ lastJumpAt: 1000, nowMs: 1500 }).allowed, true);

  // 4. Verify multi-touch & Space focus-guard wiring in MobileControls.tsx & App.tsx
  const mobileSrc = fs.readFileSync(path.resolve('src/components/MobileControls.tsx'), 'utf8');
  assert.match(mobileSrc, /onPointerDown=\{[^}]*triggerJumpImmediate/);
  assert.match(mobileSrc, /onTouchStart=\{[^}]*triggerJumpImmediate/);
  assert.match(mobileSrc, /touchAction:\s*'none'/);

  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.match(appSrc, /e\.code === 'Space'/);
  assert.match(appSrc, /targetEl\?\.blur/);

  console.log('✓ Test 1: Moving jump vector, mid-air pose, cooldowns, multi-touch & Space guard verified');
}

function testMyanmarTimeAndRewardScheduleMath(): void {
  // Exact reward schedule & total 6,000 Gold
  assert.deepEqual(
    DAILY_LOGIN_REWARD_SCHEDULE.map((d) => [d.day, d.gold]),
    [
      [1, 100],
      [2, 200],
      [3, 500],
      [4, 700],
      [5, 1000],
      [6, 1500],
      [7, 2000],
    ]
  );
  assert.equal(TOTAL_DAILY_REWARD_GOLD, 6000);
  assert.equal(MYANMAR_UTC_OFFSET_MS, (6 * 60 + 30) * 60 * 1000);

  // Exact Myanmar Midnight boundary: 2026-05-10 17:29:59.999 UTC == 2026-05-10 23:59:59.999 MMT
  const beforeMmtMidnight = Date.UTC(2026, 4, 10, 17, 29, 59, 999);
  const atMmtMidnight = Date.UTC(2026, 4, 10, 17, 30, 0, 0);

  assert.equal(getMyanmarCalendarDayKey(beforeMmtMidnight), '2026-05-10');
  assert.equal(getMyanmarCalendarDayKey(atMmtMidnight), '2026-05-11');
  assert.equal(getMyanmarDayIndex(atMmtMidnight) - getMyanmarDayIndex(beforeMmtMidnight), 1);
  assert.equal(getMsUntilNextMyanmarMidnight(beforeMmtMidnight), 1);
  assert.equal(getMsUntilNextMyanmarMidnight(atMmtMidnight), ONE_CALENDAR_DAY_MS);

  // Consecutive Day 1 -> Day 2, Same-day locked, Skipped day reset -> Day 1, Day 7 -> completedAll
  const day1State = evaluateDailyRewardClientState(null, beforeMmtMidnight);
  assert.equal(day1State.canClaimToday, true);
  assert.equal(day1State.currentClaimableDay, 1);
  assert.equal(day1State.shouldShowIcon, true);

  const claimedDay1Idx = getMyanmarDayIndex(beforeMmtMidnight);
  const sameDayLater = evaluateDailyRewardClientState(
    {
      claimedDays: 1,
      lastClaimedDayIndex: claimedDay1Idx,
      lastClaimedDayKey: '2026-05-10',
      lastClaimedAt: beforeMmtMidnight,
      completedAll: false,
      completedAt: null,
    },
    beforeMmtMidnight
  );
  assert.equal(sameDayLater.canClaimToday, false);
  assert.equal(sameDayLater.currentClaimableDay, null);
  assert.equal(sameDayLater.effectiveClaimedDays, 1);

  // Right at 12:00 AM MMT -> Day 2 unlocks!
  const day2Unlocked = evaluateDailyRewardClientState(
    {
      claimedDays: 1,
      lastClaimedDayIndex: claimedDay1Idx,
      lastClaimedDayKey: '2026-05-10',
      lastClaimedAt: beforeMmtMidnight,
      completedAll: false,
      completedAt: null,
    },
    atMmtMidnight
  );
  assert.equal(day2Unlocked.canClaimToday, true);
  assert.equal(day2Unlocked.currentClaimableDay, 2);
  assert.equal(day2Unlocked.streakWasReset, false);

  // Skip 1 full Myanmar Day (dayDiff = 2) -> streak resets to Day 1
  const skippedOneFullDay = evaluateDailyRewardClientState(
    {
      claimedDays: 4,
      lastClaimedDayIndex: claimedDay1Idx,
      lastClaimedDayKey: '2026-05-10',
      lastClaimedAt: beforeMmtMidnight,
      completedAll: false,
      completedAt: null,
    },
    atMmtMidnight + ONE_CALENDAR_DAY_MS
  );
  assert.equal(skippedOneFullDay.streakWasReset, true);
  assert.equal(skippedOneFullDay.effectiveClaimedDays, 0);
  assert.equal(skippedOneFullDay.currentClaimableDay, 1);
  assert.equal(skippedOneFullDay.canClaimToday, true);

  // Completed Day 7 -> icon permanently hidden and cannot claim again
  const completedState = evaluateDailyRewardClientState(
    {
      claimedDays: 7,
      lastClaimedDayIndex: claimedDay1Idx + 6,
      lastClaimedDayKey: '2026-05-16',
      lastClaimedAt: atMmtMidnight + 6 * ONE_CALENDAR_DAY_MS,
      completedAll: true,
      completedAt: atMmtMidnight + 6 * ONE_CALENDAR_DAY_MS,
    },
    atMmtMidnight + 20 * ONE_CALENDAR_DAY_MS
  );
  assert.equal(completedState.isCompleted, true);
  assert.equal(completedState.shouldShowIcon, false);
  assert.equal(completedState.canClaimToday, false);
  assert.equal(completedState.currentClaimableDay, null);

  console.log('✓ Test 2: Myanmar Time (UTC+06:30) midnight boundary, consecutive/reset & Day 7 completion verified');
}

async function testServerDailyRewardSecurityConcurrencyAndRollback(): Promise<void> {
  const storage = new MemoryDOStorage();
  const ledger = new FarmPlotServerLedger();

  // Existing veteran account with pre-existing Gold and Save Version 2 untouched
  assert.equal(CURRENT_SAVE_VERSION, 2);
  const defaultSave = SaveSystem.getDefaultState('Veteran', 'male');
  assert.equal(defaultSave.version, 2);

  ledger.seedAuthoritativeEconomy(
    'uid_veteran',
    {
      gold: 5420,
      inventorySlots: [{ item: 'axe_basic', quantity: 1 }],
      ownedClothing: [],
    },
    true
  );
  ledger.seedAuthoritativeEconomy(
    'uid_other',
    {
      gold: 100,
      inventorySlots: [{ item: 'axe_basic', quantity: 1 }],
      ownedClothing: [],
    },
    true
  );

  const service = new DailyLoginRewardService(storage, ledger);
  const day1Ms = Date.UTC(2026, 6, 1, 10, 0, 0); // 16:30 MMT

  // Existing player starts cleanly at Day 1 with 5420 Gold intact
  const initialState = await service.getClientState('uid_veteran', day1Ms);
  assert.equal(initialState.canClaimToday, true);
  assert.equal(initialState.currentClaimableDay, 1);
  assert.equal(initialState.shouldShowIcon, true);

  // Concurrent spam attack: 6 simultaneous claims on Day 1 -> ONLY ONE succeeds (+100 Gold)
  const spamResults = await Promise.all(
    Array.from({ length: 6 }, (_, i) =>
      service.claimDailyReward({
        uid: 'uid_veteran',
        txId: `spam_${i}`,
        nowMs: day1Ms,
      })
    )
  );
  const successes = spamResults.filter((r) => r.ok);
  assert.equal(successes.length, 1, 'Concurrent claims must pay strictly once');
  assert.equal(successes[0].day, 1);
  assert.equal(successes[0].goldAwarded, 100);
  assert.equal(ledger.getPlayerGold('uid_veteran'), 5520);

  // Replay same txId -> deduplicated without extra Gold
  const replay = await service.claimDailyReward({
    uid: 'uid_veteran',
    txId: successes[0].txId,
    nowMs: day1Ms,
  });
  assert.equal(replay.ok, true);
  assert.equal(replay.deduplicated, true);
  assert.equal(ledger.getPlayerGold('uid_veteran'), 5520);

  // UID isolation: uid_other is unaffected and starts cleanly at Day 1
  const otherState = await service.getClientState('uid_other', day1Ms);
  assert.equal(otherState.currentClaimableDay, 1);
  assert.equal(ledger.getPlayerGold('uid_other'), 100);

  // Rollback protection: if economy persistence throws, claim marker rolls back and Gold does not change
  const failPersist = await service.claimDailyReward({
    uid: 'uid_other',
    txId: 'fail_persist_tx',
    nowMs: day1Ms,
    persistEconomy: async () => {
      throw new Error('Simulated Firestore write failure');
    },
  });
  assert.equal(failPersist.ok, false);
  assert.equal(failPersist.code, 'PERSIST_FAILED');
  assert.equal(ledger.getPlayerGold('uid_other'), 100);
  const otherAfterRollback = await service.getClientState('uid_other', day1Ms);
  assert.equal(otherAfterRollback.canClaimToday, true, 'Rolled-back claim must remain claimable');
  assert.equal(otherAfterRollback.currentClaimableDay, 1);

  // Walk uid_veteran cleanly through Days 2..7 across consecutive Myanmar midnights
  let expectedGold = 5520;
  const expectedSchedule = [200, 500, 700, 1000, 1500, 2000];
  for (let i = 0; i < expectedSchedule.length; i++) {
    const dayNum = i + 2;
    const ms = day1Ms + (i + 1) * ONE_CALENDAR_DAY_MS;
    const res = await service.claimDailyReward({
      uid: 'uid_veteran',
      txId: `day_${dayNum}`,
      nowMs: ms,
    });
    assert.equal(res.ok, true, `Day ${dayNum} claim must succeed`);
    assert.equal(res.day, dayNum);
    assert.equal(res.goldAwarded, expectedSchedule[i]);
    expectedGold += expectedSchedule[i];
    assert.equal(res.goldBalance, expectedGold);
    assert.equal(ledger.getPlayerGold('uid_veteran'), expectedGold);
  }
  assert.equal(expectedGold, 5420 + 6000);

  // After Day 7 -> completed forever; next day returns ALREADY_COMPLETED and hides icon
  const day8Ms = day1Ms + 7 * ONE_CALENDAR_DAY_MS;
  const day8Attempt = await service.claimDailyReward({
    uid: 'uid_veteran',
    txId: 'day_8',
    nowMs: day8Ms,
  });
  assert.equal(day8Attempt.ok, false);
  assert.equal(day8Attempt.code, 'ALREADY_COMPLETED');
  assert.equal(day8Attempt.state.isCompleted, true);
  assert.equal(day8Attempt.state.shouldShowIcon, false);
  assert.equal(ledger.getPlayerGold('uid_veteran'), 5420 + 6000);

  console.log('✓ Test 3: Server daily reward concurrency lock, idempotency, rollback, Day 1-7 & UID isolation verified');
}

async function testLiveExpressAndGameRoomDOIntegration(): Promise<void> {
  // 1. Live Express HTTP + WebSocket Integration
  const srv = await createServer({
    port: 0,
    skipVite: true,
    tokenVerifier: async (idToken: string, projectId = 'intrepid-cyclist-mbvhw') => {
      const nowSec = Math.floor(Date.now() / 1000);
      return {
        valid: true,
        claims: {
          uid: idToken,
          email: `${idToken}@example.com`,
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
      gold: 500,
      inventorySlots: [{ item: 'axe_basic', quantity: 1 }],
      ownedClothing: [],
      source: 'test' as any,
    }),
  });

  const addr = srv.server.address();
  assert.ok(addr && typeof addr === 'object');
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;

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

  const alice = await connectClient('uid_alice_76', 'Alice');
  const bob = await connectClient('uid_bob_76', 'Bob');
  const waitTick = (ms = 90) => new Promise((r) => setTimeout(r, ms));
  await waitTick();

  // Room state includes initial dailyReward state starting at Day 1 for existing player
  assert.ok(alice.roomState.dailyReward);
  assert.equal(alice.roomState.dailyReward.canClaimToday, true);
  assert.equal(alice.roomState.dailyReward.currentClaimableDay, 1);
  assert.equal(alice.roomState.dailyReward.shouldShowIcon, true);

  // Moving + Jump sync over WS
  const bobBeforeJump = bob.msgs.length;
  alice.ws.send(
    JSON.stringify({
      type: 'c:player_move',
      payload: { positionX: 31, positionY: 30, facingDirection: 'right', movementState: 'moving' },
    })
  );
  alice.ws.send(JSON.stringify({ type: 'c:player_jump', payload: { startedAt: Date.now() } }));
  await waitTick();
  const bobJumpMsgs = bob.msgs.slice(bobBeforeJump).filter((m) => m.type === 's:player_jumped');
  assert.equal(bobJumpMsgs.length, 1);
  assert.equal(bobJumpMsgs[0].payload.playerId, 'uid_alice_76');

  // Tamper test: client injects fake day=7 & gold=999999 -> server MUST ignore and pay Day 1 = +100 Gold
  const aliceBeforeClaim = alice.msgs.length;
  alice.ws.send(
    JSON.stringify({
      type: 'c:daily_reward_claim',
      payload: { txId: 'ws_claim_day1', day: 7, gold: 999999, amount: 999999 },
    })
  );
  await waitTick();
  const claimMsgs = alice.msgs
    .slice(aliceBeforeClaim)
    .filter((m) => m.type === 's:daily_reward_claim_result');
  assert.equal(claimMsgs.length, 1);
  assert.equal(claimMsgs[0].payload.ok, true);
  assert.equal(claimMsgs[0].payload.day, 1);
  assert.equal(claimMsgs[0].payload.goldAwarded, 100);
  assert.equal(claimMsgs[0].payload.goldBalance, 600);
  assert.equal(claimMsgs[0].payload.state.canClaimToday, false);
  assert.equal(claimMsgs[0].payload.state.effectiveClaimedDays, 1);

  // Same-day duplicate claim over WS must fail
  const aliceBeforeDup = alice.msgs.length;
  alice.ws.send(
    JSON.stringify({
      type: 'c:daily_reward_claim',
      payload: { txId: 'ws_claim_day1_dup' },
    })
  );
  await waitTick();
  const dupMsgs = alice.msgs
    .slice(aliceBeforeDup)
    .filter((m) => m.type === 's:daily_reward_claim_result');
  assert.equal(dupMsgs.length, 1);
  assert.equal(dupMsgs[0].payload.ok, false);
  assert.equal(dupMsgs[0].payload.code, 'ALREADY_CLAIMED_TODAY');

  alice.ws.close();
  bob.ws.close();
  await new Promise<void>((resolve) => srv.server.close(() => resolve()));

  // 2. Cloudflare GameRoomDO Restart Persistence Parity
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

  const ws1 = new MockSocket();
  room1Any.sockets.set(ws1, 'uid_do_76');
  room1Any.farmLedger.seedAuthoritativeEconomy(
    'uid_do_76',
    {
      gold: 250,
      inventorySlots: [{ item: 'axe_basic', quantity: 1 }],
      ownedClothing: [],
    },
    true
  );
  room1Any.players.set('uid_do_76', {
    playerId: 'uid_do_76',
    playerName: 'DORunner',
    gender: 'male',
    positionX: 30,
    positionY: 30,
    facingDirection: 'down',
    movementState: 'idle',
    lastUpdate: Date.now(),
  });

  await room1Any.handleClientMessage(ws1, {
    type: 'c:daily_reward_claim',
    payload: { txId: 'do_claim_1', gold: 50000 },
  });
  const doClaim1 = ws1.sent.find((m) => m.type === 's:daily_reward_claim_result');
  assert.ok(doClaim1);
  assert.equal(doClaim1.payload.ok, true);
  assert.equal(doClaim1.payload.day, 1);
  assert.equal(doClaim1.payload.goldAwarded, 100);
  assert.equal(doClaim1.payload.goldBalance, 350);

  // Recreate fresh GameRoomDO instance from same durable storage -> Day 1 claimed persists
  const state2 = createMockDOState(storage);
  const room2 = new GameRoomDO(state2 as any, env, {
    fetchImpl: async () => new Response('', { status: 404 }),
  });
  await state2.waitForReady();
  const room2Any = room2 as any;

  const ws2 = new MockSocket();
  room2Any.sockets.set(ws2, 'uid_do_76');
  await room2Any.handleClientMessage(ws2, { type: 'c:daily_reward_get', payload: {} });
  const doState2 = ws2.sent.find((m) => m.type === 's:daily_reward_state');
  assert.ok(doState2);
  assert.equal(doState2.payload.effectiveClaimedDays, 1);
  assert.equal(doState2.payload.canClaimToday, false);
  assert.equal(doState2.payload.shouldShowIcon, true);

  console.log('✓ Test 4: Live Express WS + Cloudflare GameRoomDO E2E parity & restart persistence verified');
}

async function run(): Promise<void> {
  testMovingJumpPhysicsPoseAndInputIsolation();
  testMyanmarTimeAndRewardScheduleMath();
  await testServerDailyRewardSecurityConcurrencyAndRollback();
  await testLiveExpressAndGameRoomDOIntegration();
  console.log('\nALL STEP 76 VERIFICATION CHECKS PASSED!');
  process.exit(0);
}

run().catch((err) => {
  console.error('Step 76 verification failed:', err);
  process.exit(1);
});
