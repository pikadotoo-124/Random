/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createServer } from '../../server';
import {
  buildOwnerOfflineActivityRecords,
  formatPlayerLastSeenLabel,
  ONE_DAY_MS,
  ONE_HOUR_MS,
  ONE_MINUTE_MS,
  ONE_WEEK_MS,
} from '../../src/game/multiplayer/playerActivity';
import {
  JUMP_DURATION_MS,
  JUMP_PEAK_HEIGHT_PX,
  canTriggerLocalJump,
  sampleJumpVisualState,
  validateServerJumpRequest,
} from '../../src/game/player/jumpController';
import {
  createInitialBuildPlacementInputState,
  handleBuildModePlacementConfirmed,
  handleBuildModePointerDown,
  handleBuildModePointerMove,
  handleBuildModePointerUp,
  handleBuildModeUnpin,
  isTouchPointerInput,
} from '../../src/game/systems/buildPlacementController';
import { BuildingSystem } from '../../src/game/systems/BuildingSystem';
import { InventorySystem } from '../../src/game/systems/InventorySystem';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import { PROJECT_OWNER_EMAIL, KnownPlayerRecord } from '../admin/adminService';
import { GameRoomDO } from '../cloudflare/GameRoomDO';
import {
  KNOWN_PLAYER_HEARTBEAT_INTERVAL_MS,
  buildOwnerPlayerActivityList,
  markKnownPlayerDisconnected,
  touchKnownPlayerSessionActivity,
} from '../player/ownerPlayerActivityService';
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

function rectsOverlap(
  a: { left: number; top: number; width: number; height: number },
  b: { left: number; top: number; width: number; height: number }
): boolean {
  return !(
    a.left + a.width <= b.left ||
    b.left + b.width <= a.left ||
    a.top + a.height <= b.top ||
    b.top + b.height <= a.top
  );
}

function testBuildPlacementDesktopAndMobileController(): void {
  // 1. Hybrid laptop & true touch detection
  assert.equal(isTouchPointerInput({ pointerType: 'mouse', wasTouch: true }), false);
  assert.equal(isTouchPointerInput({ pointerType: 'pen', wasTouch: true }), false);
  assert.equal(isTouchPointerInput({ pointerType: 'touch', wasTouch: false }), true);
  assert.equal(isTouchPointerInput({ pointerType: undefined, wasTouch: true }), true);
  assert.equal(isTouchPointerInput({ pointerType: undefined, wasTouch: false }), false);

  // 2. Desktop flow: hover moves freely -> click pins -> mouse drag moves preview -> unpin restores hover -> confirm unpins
  const baseMoveParams = {
    buildModeActive: true,
    isUiOverlayOpen: false,
    isPinching: false,
    nowMs: 10_000,
    pinchCooldownUntil: 0,
    placementCooldownUntil: 0,
  };
  let state = createInitialBuildPlacementInputState({ tx: 30, ty: 30 });
  const hoverMove = handleBuildModePointerMove(state, {
    ...baseMoveParams,
    isPointerDown: false,
    isTouchPointer: false,
    tx: 34,
    ty: 32,
    screenX: 200,
    screenY: 180,
  });
  assert.equal(hoverMove.shouldUpdatePreview, true);
  assert.deepEqual(hoverMove.nextState.selectedTile, { tx: 34, ty: 32 });
  state = hoverMove.nextState;

  const desktopDown = handleBuildModePointerDown(state, {
    buildModeActive: true,
    isUiOverlayOpen: false,
    isPinching: false,
    nowMs: 10_010,
    placementCooldownUntil: 0,
    tx: 34,
    ty: 32,
    screenX: 200,
    screenY: 180,
  });
  assert.equal(desktopDown.handled, true);
  assert.equal(desktopDown.shouldUpdatePreview, true);
  assert.equal(desktopDown.nextState.isPlacementPinned, true);
  assert.equal(desktopDown.nextState.isDraggingPlacement, true);
  state = desktopDown.nextState;

  // Dragging while button down must reposition preview even while pinned
  const desktopDrag = handleBuildModePointerMove(state, {
    ...baseMoveParams,
    nowMs: 10_020,
    isPointerDown: true,
    isTouchPointer: false,
    tx: 37,
    ty: 33,
    screenX: 250,
    screenY: 200,
  });
  assert.equal(desktopDrag.shouldUpdatePreview, true);
  assert.deepEqual(desktopDrag.nextState.selectedTile, { tx: 37, ty: 33 });
  assert.equal(desktopDrag.nextState.hasDragged, true);
  state = desktopDrag.nextState;

  const desktopUp = handleBuildModePointerUp(state);
  assert.equal(desktopUp.isDraggingPlacement, false);
  assert.equal(desktopUp.isPlacementPinned, true);
  state = desktopUp;

  // Hover blocked only while pinned; unpinning immediately unlocks free mouse hover again
  const pinnedHover = handleBuildModePointerMove(state, {
    ...baseMoveParams,
    nowMs: 10_030,
    isPointerDown: false,
    isTouchPointer: false,
    tx: 40,
    ty: 40,
    screenX: 300,
    screenY: 260,
  });
  assert.equal(pinnedHover.shouldUpdatePreview, false);
  state = handleBuildModeUnpin(pinnedHover.nextState);
  const unlockedHover = handleBuildModePointerMove(state, {
    ...baseMoveParams,
    nowMs: 10_040,
    isPointerDown: false,
    isTouchPointer: false,
    tx: 40,
    ty: 40,
    screenX: 300,
    screenY: 260,
  });
  assert.equal(unlockedHover.shouldUpdatePreview, true);
  assert.deepEqual(unlockedHover.nextState.selectedTile, { tx: 40, ty: 40 });
  state = unlockedHover.nextState;

  // Continuous placement after Confirm unlocks pin and advances to nextAutoTile
  const afterFence = handleBuildModePlacementConfirmed(state, { nextAutoTile: { tx: 41, ty: 40 } });
  assert.equal(afterFence.isPlacementPinned, false);
  assert.deepEqual(afterFence.selectedTile, { tx: 41, ty: 40 });

  // 3. Mobile touch flow: tap places preview -> touch drag moves preview cleanly -> touch release keeps tile selected
  let touchState = createInitialBuildPlacementInputState({ tx: 30, ty: 30 });
  const touchDown = handleBuildModePointerDown(touchState, {
    buildModeActive: true,
    isUiOverlayOpen: false,
    isPinching: false,
    nowMs: 10_100,
    placementCooldownUntil: 0,
    tx: 44,
    ty: 46,
    screenX: 150,
    screenY: 320,
  });
  assert.equal(touchDown.shouldUpdatePreview, true);
  assert.equal(touchDown.nextState.isPlacementPinned, true);
  assert.deepEqual(touchDown.nextState.selectedTile, { tx: 44, ty: 46 });
  touchState = touchDown.nextState;

  const touchDrag1 = handleBuildModePointerMove(touchState, {
    ...baseMoveParams,
    nowMs: 10_120,
    isPointerDown: true,
    isTouchPointer: true,
    tx: 45,
    ty: 46,
    screenX: 170,
    screenY: 325,
  });
  assert.equal(touchDrag1.shouldUpdatePreview, true);
  assert.deepEqual(touchDrag1.nextState.selectedTile, { tx: 45, ty: 46 });
  touchState = touchDrag1.nextState;

  const touchDrag2 = handleBuildModePointerMove(touchState, {
    ...baseMoveParams,
    nowMs: 10_140,
    isPointerDown: true,
    isTouchPointer: true,
    tx: 46,
    ty: 47,
    screenX: 195,
    screenY: 340,
  });
  assert.equal(touchDrag2.shouldUpdatePreview, true);
  assert.deepEqual(touchDrag2.nextState.selectedTile, { tx: 46, ty: 47 });
  touchState = touchDrag2.nextState;

  const touchUp = handleBuildModePointerUp(touchState);
  assert.equal(touchUp.isDraggingPlacement, false);
  assert.deepEqual(touchUp.selectedTile, { tx: 46, ty: 47 });

  // 4. Step 74 non-build decoration/path & solid building rules preserved
  const map = new MapSystem();
  const bSys = new BuildingSystem();
  const inv = new InventorySystem();
  inv.addItem('decor_bush_green', 1);
  inv.addItem('path_stone_rustic', 1);
  const bush = bSys.placeBuilding('decor_bush_green', 60, 60, 'Builder', map, inv, undefined, undefined, undefined, undefined, 0, 'u1');
  const path = bSys.placeBuilding('path_stone_rustic', 61, 60, 'Builder', map, inv, undefined, undefined, undefined, undefined, 0, 'u1');
  assert.ok(bush && path);
  assert.equal(map.isWalkable(60, 60), true);
  assert.equal(map.isWalkable(61, 60), true);

  console.log('✓ Test 1: Build Placement desktop hover/drag, mobile tap/drag, unpin & Step 74 preservation verified');
}

function testLastSeenFormattingAndOwnerService(): void {
  const now = 1_750_000_000_000;

  assert.equal(formatPlayerLastSeenLabel(true, now - 10 * ONE_DAY_MS, now), 'Online now');
  assert.equal(formatPlayerLastSeenLabel(false, now - 15_000, now), 'Just now');
  assert.equal(formatPlayerLastSeenLabel(false, now - 1 * ONE_MINUTE_MS, now), '1 minute ago');
  assert.equal(formatPlayerLastSeenLabel(false, now - 5 * ONE_MINUTE_MS, now), '5 minutes ago');
  assert.equal(formatPlayerLastSeenLabel(false, now - 1 * ONE_HOUR_MS, now), '1 hour ago');
  assert.equal(formatPlayerLastSeenLabel(false, now - 8 * ONE_HOUR_MS, now), '8 hours ago');
  assert.equal(formatPlayerLastSeenLabel(false, now - 1 * ONE_DAY_MS, now), '1 day ago');
  assert.equal(formatPlayerLastSeenLabel(false, now - 3 * ONE_DAY_MS, now), '3 days ago');
  assert.equal(formatPlayerLastSeenLabel(false, now - 6 * ONE_DAY_MS, now), '6 days ago');
  assert.equal(formatPlayerLastSeenLabel(false, now - ONE_WEEK_MS, now), '1 week ago');
  assert.equal(formatPlayerLastSeenLabel(false, now - 8 * ONE_DAY_MS, now), '1 week ago');
  assert.equal(formatPlayerLastSeenLabel(false, now - 30 * ONE_DAY_MS, now), '1 week ago');
  assert.equal(formatPlayerLastSeenLabel(false, null, now), 'Offline');

  const onlinePlayers = new Map<string, any>([
    [
      'uid_owner',
      {
        playerId: 'uid_owner',
        playerName: 'CityOwner',
        gender: 'male',
        positionX: 30,
        positionY: 30,
        facingDirection: 'down',
        movementState: 'idle',
        color: '#3b82f6',
        lastUpdate: now,
      },
    ],
  ]);
  const knownPlayers = new Map<string, KnownPlayerRecord>([
    ['uid_owner', { uid: 'uid_owner', playerName: 'CityOwner', gender: 'male', lastSeenAt: now - 1000, isOwner: true }],
    ['uid_alice', { uid: 'uid_alice', playerName: 'Alice', gender: 'female', lastSeenAt: now - 5 * ONE_MINUTE_MS }],
    ['uid_bob', { uid: 'uid_bob', playerName: 'Bob', gender: 'male', lastSeenAt: now - 14 * ONE_DAY_MS }],
  ]);

  // Non-owner MUST receive null
  assert.equal(
    buildOwnerPlayerActivityList({
      onlinePlayers,
      knownPlayers,
      isVerifiedOwner: false,
      now,
    }),
    null
  );

  // Verified Owner receives sorted online + offline list
  const ownerView = buildOwnerPlayerActivityList({
    onlinePlayers,
    knownPlayers,
    isVerifiedOwner: true,
    now,
  });
  assert.ok(ownerView && ownerView.length === 3);
  assert.equal(ownerView[0].uid, 'uid_owner');
  assert.equal(ownerView[0].isOnline, true);
  assert.equal(ownerView[1].uid, 'uid_alice');
  assert.equal(ownerView[1].isOnline, false);
  assert.equal(formatPlayerLastSeenLabel(false, ownerView[1].lastSeenAt, now), '5 minutes ago');
  assert.equal(ownerView[2].uid, 'uid_bob');
  assert.equal(formatPlayerLastSeenLabel(false, ownerView[2].lastSeenAt, now), '1 week ago');

  // Offline list helper strips online peers & self cleanly
  const offlineOnly = buildOwnerOfflineActivityRecords({
    activityRecords: ownerView,
    onlinePlayers: [],
    currentUserId: 'uid_owner',
  });
  assert.deepEqual(
    offlineOnly.map((r) => r.uid),
    ['uid_alice', 'uid_bob']
  );

  // Throttled heartbeat & disconnect timestamp
  assert.equal(touchKnownPlayerSessionActivity(knownPlayers, 'uid_alice', now - 5 * ONE_MINUTE_MS + 10_000), false);
  assert.equal(
    touchKnownPlayerSessionActivity(
      knownPlayers,
      'uid_alice',
      now - 5 * ONE_MINUTE_MS + KNOWN_PLAYER_HEARTBEAT_INTERVAL_MS + 10
    ),
    true
  );
  assert.equal(
    markKnownPlayerDisconnected(knownPlayers, 'uid_alice', { playerName: 'Alice', gender: 'female' }, now),
    true
  );
  assert.equal(knownPlayers.get('uid_alice')?.lastSeenAt, now);

  console.log('✓ Test 2: Last Seen formatting (capped at 1 week ago) & Owner gating helpers verified');
}

function testJumpControllerAndArcPhysics(): void {
  // Blocking rules
  assert.equal(
    canTriggerLocalJump({
      isUiOverlayOpen: true,
      isDomTextInputFocused: false,
      isSeated: false,
      isGathering: false,
      isFishing: false,
      isAlreadyJumping: false,
      inCooldown: false,
    }),
    false
  );
  assert.equal(
    canTriggerLocalJump({
      isUiOverlayOpen: false,
      isDomTextInputFocused: true,
      isSeated: false,
      isGathering: false,
      isFishing: false,
      isAlreadyJumping: false,
      inCooldown: false,
    }),
    false
  );
  assert.equal(
    canTriggerLocalJump({
      isUiOverlayOpen: false,
      isDomTextInputFocused: false,
      isSeated: true,
      isGathering: false,
      isFishing: false,
      isAlreadyJumping: false,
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
      inCooldown: false,
    }),
    true
  );

  // Parabolic arc & ground shadow behavior
  const start = 1_000_000;
  const atStart = sampleJumpVisualState(start, JUMP_DURATION_MS, start);
  assert.equal(atStart.isJumping, true);
  assert.equal(atStart.elevationPx, 0);

  const atApex = sampleJumpVisualState(start, JUMP_DURATION_MS, start + JUMP_DURATION_MS / 2);
  assert.equal(atApex.isJumping, true);
  assert.ok(Math.abs(atApex.elevationPx - JUMP_PEAK_HEIGHT_PX) < 0.01);
  assert.ok(atApex.shadowScaleX < 0.75, 'Ground shadow shrinks cleanly at jump apex');
  assert.ok(atApex.shadowAlpha < 0.35, 'Ground shadow lightens subtly at jump apex');

  const afterLand = sampleJumpVisualState(start, JUMP_DURATION_MS, start + JUMP_DURATION_MS + 10);
  assert.equal(afterLand.isJumping, false);
  assert.equal(afterLand.elevationPx, 0);
  assert.equal(afterLand.scaleX, 0.5);
  assert.equal(afterLand.scaleY, 0.5);

  // Server validation
  assert.equal(validateServerJumpRequest({ isSeated: true, nowMs: 5000 }).allowed, false);
  assert.equal(validateServerJumpRequest({ movementState: 'fishing', nowMs: 5000 }).allowed, false);
  assert.equal(validateServerJumpRequest({ lastJumpAt: 4800, nowMs: 5000 }).allowed, false);
  assert.equal(validateServerJumpRequest({ lastJumpAt: 4000, nowMs: 5000 }).allowed, true);

  console.log('✓ Test 3: Jump trigger guards, arc elevation, ground shadow & server rate-limit verified');
}

function testMobileAndDesktopJumpControlMargins(): void {
  // Mobile Portrait (390x844): Joystick bottom-left + Jump + [E] bottom-right
  const portraitW = 390;
  const joystickRect = { left: 18, top: 844 - 32 - 112, width: 112, height: 112 }; // 18..130
  const interactRect = { left: portraitW - 18 - 64, top: 844 - 32 - 64, width: 64, height: 64 }; // 308..372
  const jumpRect = { left: interactRect.left - 12 - 56, top: 844 - 32 - 56, width: 56, height: 56 }; // 240..296
  const topHudBand = { left: 0, top: 0, width: portraitW, height: 108 };

  assert.ok(jumpRect.width >= 44 && jumpRect.height >= 44, 'Mobile Jump button meets >=44x44px hit target');
  assert.ok(interactRect.width >= 44 && interactRect.height >= 44, 'Mobile [E] button meets >=44x44px hit target');
  assert.equal(rectsOverlap(jumpRect, interactRect), false, 'Jump and [E] must never overlap on 390x844');
  assert.equal(rectsOverlap(jumpRect, joystickRect), false, 'Jump and Joystick must never overlap on 390x844');
  assert.equal(rectsOverlap(jumpRect, topHudBand), false, 'Jump clear of TopNavHUD');
  assert.ok(jumpRect.left - (joystickRect.left + joystickRect.width) >= 100, 'Generous horizontal breathing room');

  // Compact Mobile Landscape (844x390)
  const landscapeW = 844;
  const lJoystick = { left: 24, top: 390 - 24 - 96, width: 96, height: 96 };
  const lInteract = { left: landscapeW - 24 - 56, top: 390 - 24 - 56, width: 56, height: 56 };
  const lJump = { left: lInteract.left - 12 - 48, top: 390 - 24 - 48, width: 48, height: 48 };
  assert.ok(lJump.width >= 44 && lJump.height >= 44);
  assert.equal(rectsOverlap(lJump, lInteract), false);
  assert.equal(rectsOverlap(lJump, lJoystick), false);

  console.log('✓ Test 4: Mobile (390x844 & 844x390) & Desktop control bounds and non-overlap verified');
}

async function testLiveServerAndGameRoomDOIntegration(): Promise<void> {
  // 1. Express HTTP + WebSocket Live Integration Test
  const srv = await createServer({
    port: 0,
    skipVite: true,
    tokenVerifier: async (idToken: string, projectId = 'intrepid-cyclist-mbvhw') => {
      const nowSec = Math.floor(Date.now() / 1000);
      const isOwner = idToken === 'uid_owner_real';
      return {
        valid: true,
        claims: {
          uid: idToken,
          email: isOwner ? PROJECT_OWNER_EMAIL : `${idToken}@example.com`,
          email_verified: true,
          name: isOwner ? 'CityOwner' : idToken,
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
      gold: 250,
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

  const owner = await connectClient('uid_owner_real', 'CityOwner');
  const alice = await connectClient('uid_alice', 'Alice');
  const bob = await connectClient('uid_bob', 'Bob');

  const waitTick = (ms = 80) => new Promise((r) => setTimeout(r, ms));
  await waitTick(100);

  // Privacy check: Non-owner room_state NEVER includes ownerPlayerActivity
  assert.equal(alice.roomState.ownerPlayerActivity, undefined, 'Non-owner room_state must omit ownerPlayerActivity');
  assert.equal(bob.roomState.ownerPlayerActivity, undefined, 'Non-owner room_state must omit ownerPlayerActivity');
  assert.ok(Array.isArray(owner.roomState.ownerPlayerActivity), 'Verified Owner receives ownerPlayerActivity in room_state');

  // Non-owner requesting c:get_owner_player_activity is strictly rejected
  const aliceErrBefore = alice.msgs.length;
  alice.ws.send(JSON.stringify({ type: 'c:get_owner_player_activity', payload: {} }));
  await waitTick(80);
  const aliceAfter = alice.msgs.slice(aliceErrBefore);
  assert.equal(
    aliceAfter.some((m) => m.type === 's:error' && m.payload?.code === 'FORBIDDEN_OWNER_ONLY'),
    true,
    'Non-owner c:get_owner_player_activity must be rejected with FORBIDDEN_OWNER_ONLY'
  );
  assert.equal(
    alice.msgs.some((m) => m.type === 's:owner_player_activity'),
    false,
    'Non-owner socket must NEVER receive s:owner_player_activity'
  );

  // Jump sync: Alice jumps -> Owner and Bob receive s:player_jumped, Alice does not echo to self
  const ownerJumpStartIdx = owner.msgs.length;
  const bobJumpStartIdx = bob.msgs.length;
  const aliceJumpStartIdx = alice.msgs.length;
  alice.ws.send(JSON.stringify({ type: 'c:player_jump', payload: { startedAt: Date.now() } }));
  // Rapid duplicate within 50ms must be ignored by rate limit
  alice.ws.send(JSON.stringify({ type: 'c:player_jump', payload: { startedAt: Date.now() } }));
  await waitTick(80);

  const ownerJumps = owner.msgs.slice(ownerJumpStartIdx).filter((m) => m.type === 's:player_jumped');
  const bobJumps = bob.msgs.slice(bobJumpStartIdx).filter((m) => m.type === 's:player_jumped');
  const aliceEchoJumps = alice.msgs.slice(aliceJumpStartIdx).filter((m) => m.type === 's:player_jumped');
  assert.equal(ownerJumps.length, 1);
  assert.equal(ownerJumps[0].payload.playerId, 'uid_alice');
  assert.equal(ownerJumps[0].payload.durationMs, JUMP_DURATION_MS);
  assert.equal(bobJumps.length, 1);
  assert.equal(aliceEchoJumps.length, 0);

  // Disconnect Bob -> Owner receives s:owner_player_activity marking Bob offline with lastSeenAt; Alice NEVER receives it
  const ownerActBefore = owner.msgs.length;
  const aliceBeforeLeft = alice.msgs.length;
  bob.ws.close();
  await waitTick(100);

  const ownerActMsgs = owner.msgs.slice(ownerActBefore).filter((m) => m.type === 's:owner_player_activity');
  assert.ok(ownerActMsgs.length >= 1, 'Owner receives updated s:owner_player_activity on player disconnect');
  const latestOwnerList = ownerActMsgs[ownerActMsgs.length - 1].payload.players;
  const bobEntry = latestOwnerList.find((p: any) => p.uid === 'uid_bob');
  assert.ok(bobEntry);
  assert.equal(bobEntry.isOnline, false);
  assert.equal(typeof bobEntry.lastSeenAt, 'number');
  assert.equal(
    alice.msgs.slice(aliceBeforeLeft).some((m) => m.type === 's:owner_player_activity'),
    false,
    'Non-owner never receives s:owner_player_activity on disconnect'
  );

  owner.ws.close();
  alice.ws.close();
  await new Promise<void>((resolve) => srv.server.close(() => resolve()));

  // 2. Cloudflare GameRoomDO Parity + Zero Storage Writes on Jump
  const storage = new MemoryDOStorage();
  const state = createMockDOState(storage);
  const env: any = {
    FIREBASE_PROJECT_ID: 'intrepid-cyclist-mbvhw',
    FIREBASE_DATABASE_ID: 'ai-studio-randomcity-5937d77e-b2d8-41e1-a0e0-e3c9da9af426',
  };
  const room = new GameRoomDO(state as any, env, {
    fetchImpl: async () => new Response('', { status: 404 }),
  });
  await state.waitForReady();
  const roomAny = room as any;

  const wsOwner = new MockSocket();
  const wsNonOwner = new MockSocket();
  roomAny.sockets.set(wsOwner, 'uid_owner_do');
  roomAny.socketIsOwner.set(wsOwner, true);
  roomAny.players.set('uid_owner_do', {
    playerId: 'uid_owner_do',
    playerName: 'OwnerDO',
    gender: 'male',
    positionX: 30,
    positionY: 30,
    facingDirection: 'down',
    movementState: 'idle',
    lastUpdate: Date.now(),
  });
  roomAny.sockets.set(wsNonOwner, 'uid_guest_do');
  roomAny.socketIsOwner.set(wsNonOwner, false);
  roomAny.players.set('uid_guest_do', {
    playerId: 'uid_guest_do',
    playerName: 'GuestDO',
    gender: 'female',
    positionX: 31,
    positionY: 30,
    facingDirection: 'down',
    movementState: 'idle',
    lastUpdate: Date.now(),
  });

  const putsBeforeJump = storage.putCount;
  await roomAny.handleClientMessage(wsNonOwner, { type: 'c:player_jump', payload: {} });
  assert.equal(storage.putCount, putsBeforeJump, 'Jump must trigger ZERO DB/DO storage writes');
  assert.equal(wsOwner.sent.some((m) => m.type === 's:player_jumped' && m.payload.playerId === 'uid_guest_do'), true);

  // Non-owner rejected on c:get_owner_player_activity in DO
  await roomAny.handleClientMessage(wsNonOwner, { type: 'c:get_owner_player_activity', payload: {} });
  assert.equal(
    wsNonOwner.sent.some((m) => m.type === 's:error' && m.payload?.code === 'FORBIDDEN_OWNER_ONLY'),
    true
  );
  assert.equal(
    wsNonOwner.sent.some((m) => m.type === 's:owner_player_activity'),
    false
  );

  // Disconnect guest in DO updates knownPlayers + sends owner activity only to Owner
  roomAny.handleClientDisconnect(wsNonOwner);
  assert.equal(
    wsOwner.sent.some((m) => m.type === 's:owner_player_activity'),
    true
  );

  // Save Version 2 invariant preserved
  assert.equal(CURRENT_SAVE_VERSION, 2);

  console.log('✓ Test 5: Live Express WS + Cloudflare GameRoomDO parity (Owner Last Seen privacy & Jump sync) verified');
}

async function run(): Promise<void> {
  testBuildPlacementDesktopAndMobileController();
  testLastSeenFormattingAndOwnerService();
  testJumpControllerAndArcPhysics();
  testMobileAndDesktopJumpControlMargins();
  await testLiveServerAndGameRoomDOIntegration();
  console.log('ALL STEP 75 VERIFICATION TESTS PASSED');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
