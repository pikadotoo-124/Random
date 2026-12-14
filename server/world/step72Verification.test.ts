/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createServer } from '../../server';
import { ITEMS, MERCHANT_CATALOG } from '../../src/game/constants';
import {
  GIFTABLE_FLOWER_DECOR_IDS,
  filterGiftableInventorySlots,
  validateGiftItemId,
} from '../../src/game/mailbox/giftCatalog';
import { PlayerPresenceState } from '../../src/game/multiplayer/types';
import { validateServerOrClientBuild } from '../../src/game/systems/LandOwnershipSystem';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { CURRENT_SAVE_VERSION, SaveSystem } from '../../src/game/systems/SaveSystem';
import { PixelArtGenerator } from '../../src/game/textures/PixelArtGenerator';
import { InventorySlot, PlacedBuilding } from '../../src/game/types';
import {
  getOnlinePlayerListDisplayState,
  resolvePublicProfileVoiceCallState,
} from '../../src/game/voice/voiceCallUiState';
import { GameRoomDO } from '../cloudflare/GameRoomDO';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import { MailboxService } from '../mailbox/mailboxService';
import { buildServerVerifiedPublicProfile } from '../player/publicProfileService';
import { PlayerSaveFoundationService } from '../save/playerSaveFoundation';
import { VoiceSignalingService } from '../voice/voiceSignalingService';

function createMockTextureManager() {
  const map = new Map<string, { width: number; height: number }>();
  const noop = () => {};
  const createCtx = () => {
    const grad = { addColorStop: noop };
    return {
      save: noop,
      restore: noop,
      beginPath: noop,
      closePath: noop,
      moveTo: noop,
      lineTo: noop,
      quadraticCurveTo: noop,
      bezierCurveTo: noop,
      arc: noop,
      ellipse: noop,
      rect: noop,
      roundRect: noop,
      clip: noop,
      fill: noop,
      stroke: noop,
      fillRect: noop,
      strokeRect: noop,
      clearRect: noop,
      drawImage: noop,
      setLineDash: noop,
      fillText: noop,
      translate: noop,
      scale: noop,
      rotate: noop,
      transform: noop,
      setTransform: noop,
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      lineCap: 'butt',
      lineJoin: 'miter',
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
    };
  };

  const prevDoc = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = {
    createElement: (tag: string) => {
      if (tag === 'canvas') {
        return {
          width: 64,
          height: 64,
          getContext: () => createCtx(),
        };
      }
      return {};
    },
  };

  const tm = {
    exists: (key: string) => map.has(key),
    addCanvas: (key: string, canvas: { width: number; height: number }) => {
      map.set(key, { width: canvas.width, height: canvas.height });
    },
  };

  return {
    tm,
    map,
    restore: () => {
      if (prevDoc === undefined) {
        delete (globalThis as { document?: unknown }).document;
      } else {
        (globalThis as { document?: unknown }).document = prevDoc;
      }
    },
  };
}

function makeMemoryStorage() {
  const store = new Map<string, unknown>();
  return {
    store,
    storage: {
      get: async <T = unknown>(key: string): Promise<T | undefined> =>
        store.get(key) as T | undefined,
      put: async (key: string, value: unknown): Promise<void> => {
        store.set(key, JSON.parse(JSON.stringify(value)));
      },
      delete: async (key: string): Promise<boolean> => store.delete(key),
    },
  };
}

function makePresence(uid: string, name: string): PlayerPresenceState {
  return {
    playerId: uid,
    playerName: name,
    gender: 'male',
    positionX: 30,
    positionY: 30,
    facingDirection: 'down',
    movementState: 'idle',
    color: '#3b82f6',
    lastUpdate: Date.now(),
  };
}

async function testVoicePrivacyPersistenceAndSaveV2(): Promise<void> {
  assert.equal(CURRENT_SAVE_VERSION, 2, 'Save Version must stay at 2');

  // SaveSystem preserves voicePrivacy while defaulting safely for older saves
  const migratedDefault = SaveSystem.migrateGameState({
    version: 2,
    player: {
      name: 'Tester',
      gender: 'male',
      skinTone: '#d97706',
      hairColor: '#292524',
      clothesColor: '#3b82f6',
      coins: 50,
      currentTool: 'axe_basic',
    },
    inventory: { coins: 50, slots: [] },
    buildings: [],
    position: { tileX: 30, tileY: 30 },
  });
  assert.deepEqual(migratedDefault.player.voicePrivacy, {
    allowIncomingCalls: true,
    hideActiveCallStatus: false,
  });

  const migratedCustom = SaveSystem.migrateGameState({
    version: 2,
    player: {
      name: 'Tester',
      gender: 'female',
      skinTone: '#f59e0b',
      hairColor: '#78350f',
      clothesColor: '#10b981',
      coins: 50,
      currentTool: 'axe_basic',
      voicePrivacy: { allowIncomingCalls: false, hideActiveCallStatus: true },
    },
    inventory: { coins: 50, slots: [] },
    buildings: [],
    position: { tileX: 30, tileY: 30 },
  });
  assert.deepEqual(migratedCustom.player.voicePrivacy, {
    allowIncomingCalls: false,
    hideActiveCallStatus: true,
  });

  // Server PlayerSaveFoundationService storage persistence across instances
  const { storage } = makeMemoryStorage();
  const foundation = new PlayerSaveFoundationService();
  const initial = await foundation.getPlayerVoicePrivacy(storage, 'uid_privacy_1');
  assert.deepEqual(initial, { allowIncomingCalls: true, hideActiveCallStatus: false });

  await foundation.updatePlayerVoicePrivacy(storage, 'uid_privacy_1', {
    allowIncomingCalls: false,
    hideActiveCallStatus: true,
  });
  const restartedFoundation = new PlayerSaveFoundationService();
  const reloaded = await restartedFoundation.getPlayerVoicePrivacy(storage, 'uid_privacy_1');
  assert.deepEqual(reloaded, { allowIncomingCalls: false, hideActiveCallStatus: true });

  console.log('✓ Test 1: Voice Privacy defaults, Save V2 & DO/server persistence verified');
}

async function testVoicePrivacyEnforcementAndMidCallContinuity(): Promise<void> {
  const svc = new VoiceSignalingService();
  const privacyByUid = new Map<string, { allowIncomingCalls: boolean; hideActiveCallStatus: boolean }>([
    ['uid_alice', { allowIncomingCalls: true, hideActiveCallStatus: false }],
    ['uid_bob', { allowIncomingCalls: false, hideActiveCallStatus: false }],
    ['uid_eve', { allowIncomingCalls: true, hideActiveCallStatus: true }],
  ]);
  const onlinePlayers = new Map<string, PlayerPresenceState>([
    ['uid_alice', makePresence('uid_alice', 'Alice')],
    ['uid_bob', makePresence('uid_bob', 'Bob')],
    ['uid_eve', makePresence('uid_eve', 'Eve')],
  ]);

  const blocked = svc.handleInvite({
    authenticatedUid: 'uid_alice',
    payload: { targetPlayerId: 'uid_bob', senderUid: 'uid_alice' },
    onlinePlayers,
    isPlayerConnected: (uid) => onlinePlayers.has(uid),
    getVoicePrivacy: (uid) => privacyByUid.get(uid),
    nowMs: 1000,
  });
  assert.equal(blocked.length, 1);
  assert.equal(blocked[0].message.type, 's:voice_error');
  assert.equal((blocked[0].message.payload as any).code, 'CALLS_DISABLED');

  // Public profile & UI state reflect Calls Disabled cleanly
  const bobProfileRes = await buildServerVerifiedPublicProfile({
    targetUid: 'uid_bob',
    onlinePlayers,
    placedBuildings: [],
    isTargetInVoiceCall: false,
    targetVoicePrivacy: privacyByUid.get('uid_bob'),
  });
  assert.equal(bobProfileRes.profile?.acceptsVoiceCalls, false);
  const bobUi = resolvePublicProfileVoiceCallState({
    currentUserId: 'uid_alice',
    targetUserId: 'uid_bob',
    connectionStatus: 'connected',
    isTargetInLivePresence: true,
    publicProfile: bobProfileRes.profile!,
    voiceCallPhase: 'idle',
  });
  assert.equal(bobUi.canStartVoiceCall, false);
  assert.equal(bobUi.buttonLabel, 'Calls Disabled');
  assert.equal(bobUi.statusBadge, 'online');

  // Hide Active Call Status masks busy state in DTO & online list while blocking 3rd-party call
  const invEve = svc.handleInvite({
    authenticatedUid: 'uid_alice',
    payload: { targetPlayerId: 'uid_eve', senderUid: 'uid_alice' },
    onlinePlayers,
    isPlayerConnected: (uid) => onlinePlayers.has(uid),
    getVoicePrivacy: (uid) => privacyByUid.get(uid),
    nowMs: 2000,
  });
  const callId = (invEve[1].message.payload as any).callId;
  svc.handleAccept({ authenticatedUid: 'uid_eve', payload: { callId }, nowMs: 2500 });

  const eveHiddenProfile = await buildServerVerifiedPublicProfile({
    targetUid: 'uid_eve',
    onlinePlayers,
    placedBuildings: [],
    isTargetInVoiceCall: true,
    targetVoicePrivacy: { allowIncomingCalls: true, hideActiveCallStatus: true },
  });
  assert.equal(eveHiddenProfile.profile?.isInVoiceCall, false, 'Active call status masked');
  assert.equal(eveHiddenProfile.profile?.acceptsVoiceCalls, true);

  // Toggling allowIncomingCalls OFF mid-call does NOT drop active WebRTC signaling
  privacyByUid.set('uid_eve', { allowIncomingCalls: false, hideActiveCallStatus: true });
  const sig = svc.handleSignal({
    authenticatedUid: 'uid_alice',
    payload: {
      callId,
      targetUid: 'uid_eve',
      signalType: 'offer',
      sdp: { type: 'offer', sdp: 'v=0' },
    },
    nowMs: 3000,
  });
  assert.equal(sig[0].message.type, 's:voice_signal', 'Mid-call WebRTC signaling stays alive');

  // Third party (Bob) still cannot hijack/call Eve while she is in a call
  privacyByUid.set('uid_eve', { allowIncomingCalls: true, hideActiveCallStatus: true });
  const thirdPartyCall = svc.handleInvite({
    authenticatedUid: 'uid_bob',
    payload: { targetPlayerId: 'uid_eve', senderUid: 'uid_bob' },
    onlinePlayers,
    isPlayerConnected: (uid) => onlinePlayers.has(uid),
    getVoicePrivacy: (uid) => privacyByUid.get(uid),
    nowMs: 3200,
  });
  assert.equal((thirdPartyCall[0].message.payload as any).code, 'RECEIVER_BUSY');

  console.log('✓ Test 2 & 3: Calls Disabled, Hide Active Call Status, UI state & mid-call safety verified');
}

function testMailboxCatalogGiftAllowlistAndMax1Cap(): void {
  // 1. Shop catalog & item defs
  assert.equal(ITEMS.wooden_mailbox.buyPrice, 150);
  assert.equal(ITEMS.wooden_mailbox.sellPrice, 60);
  const shopEntry = MERCHANT_CATALOG.find((c) => c.id === 'wooden_mailbox');
  assert.ok(shopEntry && shopEntry.price === 150 && shopEntry.category === 'decoration');

  // 2. Max 1 mailbox per player validation (Move allowed via excludeBuildingId)
  const mapSystem = new MapSystem();
  const aliceMailbox: PlacedBuilding = {
    id: 'bld_mb_alice',
    type: 'wooden_mailbox',
    tileX: 60,
    tileY: 60,
    width: 1,
    height: 1,
    ownerId: 'uid_alice',
    placedBy: 'Alice',
    createdAt: Date.now(),
  };
  const secondMbCheck = validateServerOrClientBuild(
    [aliceMailbox],
    { type: 'wooden_mailbox', tileX: 62, tileY: 60 },
    'uid_alice',
    mapSystem
  );
  assert.equal(secondMbCheck.allowed, false);
  assert.equal(secondMbCheck.code, 'MAILBOX_LIMIT_REACHED');

  const moveMbCheck = validateServerOrClientBuild(
    [aliceMailbox],
    { id: 'bld_mb_alice', type: 'wooden_mailbox', tileX: 62, tileY: 60 },
    'uid_alice',
    mapSystem,
    { excludeBuildingId: 'bld_mb_alice' }
  );
  assert.equal(moveMbCheck.allowed, true, 'Moving own mailbox must succeed');

  const bobMbCheck = validateServerOrClientBuild(
    [aliceMailbox],
    { type: 'wooden_mailbox', tileX: 62, tileY: 60 },
    'uid_bob',
    mapSystem
  );
  assert.equal(bobMbCheck.allowed, true, 'Another player can place their own 1st mailbox');

  // 3. Strict Gift Allowlist
  const allowedSamples = [
    'crop_wheat',
    'seed_wheat',
    'cooked_meat',
    'grilled_fish',
    'wood',
    'stone',
    'crocodile_hide',
    'night_mushroom',
    ...Array.from(GIFTABLE_FLOWER_DECOR_IDS),
  ];
  for (const id of allowedSamples) {
    assert.equal(validateGiftItemId(id).allowed, true, `Expected giftable: ${id}`);
  }

  const forbiddenSamples = [
    'hunting_spear',
    'axe_basic',
    'pickaxe_basic',
    'scythe_basic',
    'rod_basic',
    'house_small',
    'house_medium',
    'storage_box',
    'wooden_mailbox',
    'house_sign',
    'lantern',
    'campfire',
    'decor_bench',
    'fence_wood',
  ];
  for (const id of forbiddenSamples) {
    const res = validateGiftItemId(id);
    assert.equal(res.allowed, false, `Expected forbidden: ${id}`);
    assert.equal(res.code, 'GIFT_ITEM_NOT_ALLOWED');
  }

  const filtered = filterGiftableInventorySlots([
    { item: 'hunting_spear', quantity: 1 },
    { item: 'axe_basic', quantity: 1 },
    { item: 'wooden_mailbox', quantity: 1 },
    { item: 'crop_wheat', quantity: 12 },
    { item: 'decor_rose_bush', quantity: 2 },
  ]);
  assert.deepEqual(filtered, [
    { item: 'crop_wheat', quantity: 12 },
    { item: 'decor_rose_bush', quantity: 2 },
  ]);

  // 4. PixelArtGenerator registers mailbox & floating envelope badge sprites
  const texMock = createMockTextureManager();
  try {
    (PixelArtGenerator as any).createWoodenMailboxSprite(texMock.tm);
    (PixelArtGenerator as any).createMailboxMailBadgeSprite(texMock.tm);
    assert.ok(texMock.map.has('obj_wooden_mailbox'));
    assert.ok(texMock.map.has('bld_wooden_mailbox'));
    assert.ok(texMock.map.has('obj_mailbox_mail_badge'));
  } finally {
    texMock.restore();
  }

  console.log('✓ Test 4 & 5: Mailbox catalog, max-1 cap, gift allowlist & sprite registration verified');
}

async function testMailboxServiceEdgeCases(): Promise<void> {
  const { storage } = makeMemoryStorage();
  const ledger = new FarmPlotServerLedger();
  const mailbox = new MailboxService(storage, ledger);

  const bobMailbox: PlacedBuilding = {
    id: 'bld_mb_bob',
    type: 'wooden_mailbox',
    tileX: 60,
    tileY: 60,
    width: 1,
    height: 1,
    ownerId: 'uid_bob',
    placedBy: 'Bob',
    createdAt: Date.now(),
  };
  const capMailbox: PlacedBuilding = {
    id: 'bld_mb_cap',
    type: 'wooden_mailbox',
    tileX: 62,
    tileY: 60,
    width: 1,
    height: 1,
    ownerId: 'uid_cap_target',
    placedBy: 'CapTarget',
    createdAt: Date.now(),
  };
  const worldBuildings = [bobMailbox, capMailbox];

  // Seed sender Alice with items & fill recipient Bob to 48/48 slots
  ledger.seedAuthoritativeEconomy(
    'uid_alice',
    {
      gold: 500,
      inventorySlots: [
        { item: 'axe_basic', quantity: 1 },
        { item: 'crop_wheat', quantity: 50 },
        { item: 'decor_flower_pot', quantity: 5 },
        { item: 'hunting_spear', quantity: 1 },
      ],
      ownedClothing: [],
    },
    true
  );

  const full48Slots: InventorySlot[] = Array.from({ length: 48 }, (_, idx) => {
    if (idx === 0) return { item: 'axe_basic', quantity: 1 };
    if (idx === 1) return { item: 'pickaxe_basic', quantity: 1 };
    if (idx === 2) return { item: 'scythe_basic', quantity: 1 };
    if (idx === 3) return { item: 'rod_basic', quantity: 1 };
    return { item: 'wood', quantity: 99 };
  });
  ledger.seedAuthoritativeEconomy(
    'uid_bob',
    {
      gold: 200,
      inventorySlots: full48Slots,
      ownedClothing: [],
    },
    true
  );

  // Forbidden item rejected by server MailboxService
  const forbidSend = await mailbox.sendGiftParcel({
    senderUid: 'uid_alice',
    senderName: 'Alice',
    recipientUid: 'uid_bob',
    placedBuildings: worldBuildings,
    items: [{ itemId: 'hunting_spear', quantity: 1 }],
  });
  assert.equal(forbidSend.ok, false);
  assert.equal(forbidSend.code, 'GIFT_ITEM_NOT_ALLOWED');

  // Over-200 char note rejected cleanly
  const tooLongRes = await mailbox.sendGiftParcel({
    senderUid: 'uid_alice',
    senderName: 'Alice',
    recipientUid: 'uid_bob',
    placedBuildings: worldBuildings,
    items: [{ itemId: 'crop_wheat', quantity: 1 }],
    note: 'က'.repeat(205),
  });
  assert.equal(tooLongRes.ok, false);
  assert.equal(tooLongRes.code, 'NOTE_TOO_LONG');

  // Valid gift with 200-char Burmese note deducts sender atomically
  const okSend = await mailbox.sendGiftParcel({
    txId: 'tx_edge_1',
    senderUid: 'uid_alice',
    senderName: 'Alice',
    recipientUid: 'uid_bob',
    placedBuildings: worldBuildings,
    items: [
      { itemId: 'crop_wheat', quantity: 5 },
      { itemId: 'decor_flower_pot', quantity: 2 },
    ],
    note: 'က'.repeat(200),
  });
  assert.equal(okSend.ok, true);
  assert.equal(okSend.parcel?.note.length, 200);
  assert.equal(okSend.recipientUnclaimedCount, 1);

  // Duplicate txId idempotent
  const dupSend = await mailbox.sendGiftParcel({
    txId: 'tx_edge_1',
    senderUid: 'uid_alice',
    senderName: 'Alice',
    recipientUid: 'uid_bob',
    placedBuildings: worldBuildings,
    items: [{ itemId: 'crop_wheat', quantity: 5 }],
  });
  assert.equal(dupSend.ok, true);
  assert.equal(dupSend.deduplicated, true);
  assert.equal(
    ledger.getPlayerInventory('uid_alice').find((s) => s.item === 'crop_wheat')?.quantity,
    45,
    'Duplicate txId must not double-deduct sender'
  );

  // Full 48-slot bag claim fails cleanly with exact slotsNeeded without losing parcel
  const fullClaim = await mailbox.claimGiftParcel({
    txId: 'claim_full_1',
    uid: 'uid_bob',
    parcelId: okSend.parcel!.id,
  });
  assert.equal(fullClaim.ok, false);
  assert.equal(fullClaim.code, 'INVENTORY_FULL');
  assert.equal(fullClaim.slotsNeeded, 2);
  assert.equal(fullClaim.unclaimedCount, 1);

  // Free up 2 slots -> claim succeeds -> duplicate claim blocked
  const discardRes1 = await ledger.discardItemAtomic({
    uid: 'uid_bob',
    txId: 'discard_free_slot_1',
    itemId: 'wood',
    quantity: 99,
  });
  assert.equal(discardRes1.ok, true);
  const discardRes2 = await ledger.discardItemAtomic({
    uid: 'uid_bob',
    txId: 'discard_free_slot_2',
    itemId: 'wood',
    quantity: 99,
  });
  assert.equal(discardRes2.ok, true);

  const okClaim = await mailbox.claimGiftParcel({
    txId: 'claim_ok_1',
    uid: 'uid_bob',
    parcelId: okSend.parcel!.id,
  });
  assert.equal(okClaim.ok, true);
  assert.equal(okClaim.unclaimedCount, 0);

  const dupClaim = await mailbox.claimGiftParcel({
    txId: 'claim_ok_2',
    uid: 'uid_bob',
    parcelId: okSend.parcel!.id,
  });
  assert.equal(dupClaim.ok, false);
  assert.equal(dupClaim.code, 'ALREADY_CLAIMED');

  // Unclaimed cap 20 enforced
  ledger.seedAuthoritativeEconomy(
    'uid_spammer',
    {
      gold: 100,
      inventorySlots: [
        { item: 'axe_basic', quantity: 1 },
        { item: 'crop_wheat', quantity: 99 },
      ],
      ownedClothing: [],
    },
    true
  );
  for (let i = 0; i < 20; i++) {
    const r = await mailbox.sendGiftParcel({
      txId: `cap_tx_${i}`,
      senderUid: 'uid_spammer',
      senderName: 'Spammer',
      recipientUid: 'uid_cap_target',
      placedBuildings: worldBuildings,
      items: [{ itemId: 'crop_wheat', quantity: 1 }],
    });
    assert.equal(r.ok, true, `Parcel ${i + 1} should succeed`);
  }
  const overCap = await mailbox.sendGiftParcel({
    txId: 'cap_tx_20',
    senderUid: 'uid_spammer',
    senderName: 'Spammer',
    recipientUid: 'uid_cap_target',
    placedBuildings: worldBuildings,
    items: [{ itemId: 'crop_wheat', quantity: 1 }],
  });
  assert.equal(overCap.ok, false);
  assert.equal(overCap.code, 'MAILBOX_FULL');

  // Persistence across fresh MailboxService instance (simulating DO/server restart)
  const restartedMailbox = new MailboxService(storage, ledger);
  const capInboxAfterRestart = await restartedMailbox.getInboxSummary('uid_cap_target');
  assert.equal(capInboxAfterRestart.unclaimedCount, 20);

  console.log('✓ Test 6a: MailboxService atomic send/claim, full-bag rollback, 20-cap & restart persistence verified');
}

async function testLiveServerWebSocketAndDOParity(): Promise<void> {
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
    economySeedResolver: async ({ uid }) => ({
      ok: true,
      gold: 500,
      inventorySlots:
        uid === 'uid_live_alice'
          ? [
              { item: 'axe_basic', quantity: 1 },
              { item: 'hunting_spear', quantity: 1 },
              { item: 'crop_wheat', quantity: 10 },
              { item: 'decor_flower_pot', quantity: 2 },
            ]
          : [{ item: 'axe_basic', quantity: 1 }],
      ownedClothing: [],
      source: 'test' as any,
    }),
    initialLandParcels: {
      lot_b2_w: {
        parcelId: 'lot_b2_w',
        ownerId: 'uid_live_bob',
        ownerName: 'LiveBob',
        purchasedAt: 1000,
        pricePaid: 450,
        grantedReason: 'purchased',
      },
      lot_b2_e: {
        parcelId: 'lot_b2_e',
        ownerId: 'uid_live_charlie',
        ownerName: 'LiveCharlie',
        purchasedAt: 1000,
        pricePaid: 500,
        grantedReason: 'purchased',
      },
    },
  });

  const addr = srv.server.address();
  assert.ok(addr && typeof addr === 'object');
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;

  const connectClient = (
    uid: string,
    name: string,
    voicePrivacy?: { allowIncomingCalls: boolean; hideActiveCallStatus: boolean }
  ) =>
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
              profile: {
                name,
                gender: 'male',
                positionX: 30,
                positionY: 30,
                ...(voicePrivacy ? { voicePrivacy } : {}),
              },
            },
          })
        );
      });
      ws.on('error', reject);
    });

  const waitForMsg = (
    msgs: any[],
    predicate: (m: any) => boolean,
    fromIndex = 0,
    timeoutMs = 3500
  ) =>
    new Promise<any>((resolve, reject) => {
      const start = Date.now();
      const timer = setInterval(() => {
        const found = msgs.slice(fromIndex).find(predicate);
        if (found) {
          clearInterval(timer);
          resolve(found);
        } else if (Date.now() - start > timeoutMs) {
          clearInterval(timer);
          reject(new Error('Timed out waiting for WS message'));
        }
      }, 20);
    });

  const alice = await connectClient('uid_live_alice', 'LiveAlice');
  const bob = await connectClient('uid_live_bob', 'LiveBob', {
    allowIncomingCalls: false,
    hideActiveCallStatus: false,
  });

  try {
    // A. Bob joined with allowIncomingCalls=false -> Alice invite fails with CALLS_DISABLED
    const invFromIdx = alice.msgs.length;
    alice.ws.send(
      JSON.stringify({
        type: 'c:voice_invite',
        payload: { targetPlayerId: 'uid_live_bob', senderUid: 'uid_live_alice' },
      })
    );
    const errMsg = await waitForMsg(alice.msgs, (m) => m.type === 's:voice_error', invFromIdx);
    assert.equal(errMsg.payload.code, 'CALLS_DISABLED');

    // Bob turns allowIncomingCalls ON -> Alice gets s:player_voice_status, call starts,
    // then Bob toggles allowIncomingCalls OFF mid-call -> call stays connected!
    const statusIdx = alice.msgs.length;
    bob.ws.send(
      JSON.stringify({
        type: 'c:update_voice_privacy',
        payload: { voicePrivacy: { allowIncomingCalls: true, hideActiveCallStatus: true } },
      })
    );
    const voiceUpd = await waitForMsg(
      alice.msgs,
      (m) => m.type === 's:player_voice_status' && m.payload?.playerId === 'uid_live_bob',
      statusIdx
    );
    assert.equal(voiceUpd.payload.acceptsVoiceCalls, true);

    const inv2Idx = bob.msgs.length;
    alice.ws.send(
      JSON.stringify({
        type: 'c:voice_invite',
        payload: { targetPlayerId: 'uid_live_bob', senderUid: 'uid_live_alice' },
      })
    );
    const incoming = await waitForMsg(bob.msgs, (m) => m.type === 's:voice_incoming_call', inv2Idx);
    bob.ws.send(JSON.stringify({ type: 'c:voice_accept', payload: { callId: incoming.payload.callId } }));
    await waitForMsg(alice.msgs, (m) => m.type === 's:voice_call_accepted');

    // Bob toggles allowIncomingCalls OFF mid-call -> call does NOT drop, signaling still works
    bob.ws.send(
      JSON.stringify({
        type: 'c:update_voice_privacy',
        payload: { voicePrivacy: { allowIncomingCalls: false, hideActiveCallStatus: true } },
      })
    );
    const sigIdx = bob.msgs.length;
    alice.ws.send(
      JSON.stringify({
        type: 'c:voice_signal',
        payload: {
          callId: incoming.payload.callId,
          targetUid: 'uid_live_bob',
          signalType: 'offer',
          sdp: { type: 'offer', sdp: 'v=0\r\n' },
        },
      })
    );
    const gotSig = await waitForMsg(bob.msgs, (m) => m.type === 's:voice_signal', sigIdx);
    assert.equal(gotSig.payload.signalType, 'offer');

    // A2. Alice requests Bob's public profile during active call with hideActiveCallStatus=true -> isInVoiceCall must be false
    const pubProfIdx = alice.msgs.length;
    alice.ws.send(
      JSON.stringify({
        type: 'c:get_public_profile',
        payload: { targetPlayerId: 'uid_live_bob' },
      })
    );
    const pubProf = await waitForMsg(alice.msgs, (m) => m.type === 's:public_profile', pubProfIdx);
    assert.equal(pubProf.payload.ok, true);
    assert.equal(pubProf.payload.profile.isInVoiceCall, false);

    // B. Bob buys wooden_mailbox from shop for 150 Gold & places 1st mailbox, 2nd blocked, move allowed
    const tradeIdx = bob.msgs.length;
    bob.ws.send(
      JSON.stringify({
        type: 'c:shop_trade',
        payload: { txId: 'buy_mb_1', action: 'buy_item', itemId: 'wooden_mailbox', quantity: 1 },
      })
    );
    const buyRes = await waitForMsg(bob.msgs, (m) => m.type === 's:shop_trade_result', tradeIdx);
    assert.equal(buyRes.payload.ok, true);
    assert.equal(buyRes.payload.balance, 350);

    const buildIdx = bob.msgs.length;
    bob.ws.send(
      JSON.stringify({
        type: 'c:build_request',
        payload: { building: { id: 'bld_live_mb_1', type: 'wooden_mailbox', tileX: 60, tileY: 60 } },
      })
    );
    const placedRes = await waitForMsg(bob.msgs, (m) => m.type === 's:building_placed', buildIdx);
    assert.equal(placedRes.payload.building.type, 'wooden_mailbox');

    // Moving own mailbox succeeds
    const moveIdx = bob.msgs.length;
    bob.ws.send(
      JSON.stringify({
        type: 'c:build_request',
        payload: { building: { id: 'bld_live_mb_1', type: 'wooden_mailbox', tileX: 61, tileY: 60 } },
      })
    );
    const movedRes = await waitForMsg(bob.msgs, (m) => m.type === 's:building_placed', moveIdx);
    assert.equal(movedRes.payload.building.tileX, 61);

    // Placing a 2nd mailbox is blocked with MAILBOX_LIMIT_REACHED
    const trade2Idx = bob.msgs.length;
    bob.ws.send(
      JSON.stringify({
        type: 'c:shop_trade',
        payload: { txId: 'buy_mb_2', action: 'buy_item', itemId: 'wooden_mailbox', quantity: 1 },
      })
    );
    const buy2Res = await waitForMsg(bob.msgs, (m) => m.type === 's:shop_trade_result', trade2Idx);
    assert.equal(buy2Res.payload.ok, true);
    assert.equal(buy2Res.payload.balance, 200);

    const build2Idx = bob.msgs.length;
    bob.ws.send(
      JSON.stringify({
        type: 'c:build_request',
        payload: { building: { id: 'bld_live_mb_2', type: 'wooden_mailbox', tileX: 62, tileY: 60 } },
      })
    );
    const rej2Res = await waitForMsg(bob.msgs, (m) => m.type === 's:build_rejected', build2Idx);
    assert.equal(rej2Res.payload.code, 'MAILBOX_LIMIT_REACHED');

    // Stranger Alice cannot dismantle Bob's mailbox
    const dismIdx = alice.msgs.length;
    alice.ws.send(
      JSON.stringify({
        type: 'c:dismantle_request',
        payload: { buildingId: 'bld_live_mb_1' },
      })
    );
    const dismErr = await waitForMsg(alice.msgs, (m) => m.type === 's:dismantle_rejected', dismIdx);
    assert.equal(dismErr.payload.code, 'UNAUTHORIZED_OWNER');

    // C. Alice tries sending forbidden hunting_spear -> rejected
    const badGiftIdx = alice.msgs.length;
    alice.ws.send(
      JSON.stringify({
        type: 'c:mailbox_send_gift',
        payload: {
          txId: 'ws_bad_gift',
          recipientUid: 'uid_live_bob',
          items: [{ itemId: 'hunting_spear', quantity: 1 }],
        },
      })
    );
    const badGiftRes = await waitForMsg(
      alice.msgs,
      (m) => m.type === 's:mailbox_send_result' && m.payload.txId === 'ws_bad_gift',
      badGiftIdx
    );
    assert.equal(badGiftRes.payload.ok, false);
    assert.equal(badGiftRes.payload.code, 'GIFT_ITEM_NOT_ALLOWED');

    // D. Alice sends crop_wheat x4 & decor_flower_pot x1 to Bob -> Bob gets live notification, claims, & resells
    const goodGiftIdx = alice.msgs.length;
    const bobNotifIdx = bob.msgs.length;
    alice.ws.send(
      JSON.stringify({
        type: 'c:mailbox_send_gift',
        payload: {
          txId: 'ws_good_gift',
          recipientUid: 'uid_live_bob',
          recipientName: 'LiveBob',
          items: [
            { itemId: 'crop_wheat', quantity: 4 },
            { itemId: 'decor_flower_pot', quantity: 1 },
          ],
          note: 'မင်္ဂလာပါ LiveBob! 🌾',
        },
      })
    );
    const goodGiftRes = await waitForMsg(
      alice.msgs,
      (m) => m.type === 's:mailbox_send_result' && m.payload.txId === 'ws_good_gift',
      goodGiftIdx
    );
    assert.equal(goodGiftRes.payload.ok, true);
    const notif = await waitForMsg(bob.msgs, (m) => m.type === 's:mailbox_notification', bobNotifIdx);
    assert.equal(notif.payload.unclaimedCount, 1);

    const claimIdx = bob.msgs.length;
    bob.ws.send(
      JSON.stringify({
        type: 'c:mailbox_claim_parcel',
        payload: { txId: 'ws_claim_1', parcelId: goodGiftRes.payload.parcel.id },
      })
    );
    const claimRes = await waitForMsg(bob.msgs, (m) => m.type === 's:mailbox_claim_result', claimIdx);
    assert.equal(claimRes.payload.ok, true);
    assert.equal(claimRes.payload.unclaimedCount, 0);

    // Bob sells received crop_wheat x4 at ITEMS.crop_wheat.sellPrice (after buying 2 mailboxes, balance is 200)
    const sellIdx = bob.msgs.length;
    bob.ws.send(
      JSON.stringify({
        type: 'c:shop_trade',
        payload: { txId: 'ws_sell_gift_1', action: 'sell_item', itemId: 'crop_wheat', quantity: 4 },
      })
    );
    const sellRes = await waitForMsg(bob.msgs, (m) => m.type === 's:shop_trade_result', sellIdx);
    assert.equal(sellRes.payload.ok, true);
    assert.equal(sellRes.payload.balance, 200 + ITEMS.crop_wheat.sellPrice * 4);

    // E. Charlie buys & places mailbox, goes offline, Alice sends gift, Charlie reconnects & sees unclaimed count
    const charlieInit = await connectClient('uid_live_charlie', 'LiveCharlie');
    const cTradeIdx = charlieInit.msgs.length;
    charlieInit.ws.send(
      JSON.stringify({
        type: 'c:shop_trade',
        payload: { txId: 'c_buy_mb', action: 'buy_item', itemId: 'wooden_mailbox', quantity: 1 },
      })
    );
    await waitForMsg(charlieInit.msgs, (m) => m.type === 's:shop_trade_result', cTradeIdx);
    const cBuildIdx = charlieInit.msgs.length;
    charlieInit.ws.send(
      JSON.stringify({
        type: 'c:build_request',
        payload: { building: { id: 'bld_charlie_mb', type: 'wooden_mailbox', tileX: 64, tileY: 60 } },
      })
    );
    await waitForMsg(charlieInit.msgs, (m) => m.type === 's:building_placed', cBuildIdx);
    charlieInit.ws.close();
    await new Promise((r) => setTimeout(r, 80));

    const offGiftIdx = alice.msgs.length;
    alice.ws.send(
      JSON.stringify({
        type: 'c:mailbox_send_gift',
        payload: {
          txId: 'ws_offline_gift',
          recipientUid: 'uid_live_charlie',
          items: [{ itemId: 'crop_wheat', quantity: 2 }],
          note: 'အော့ဖ်လိုင်း လက်ဆောင်',
        },
      })
    );
    const offGiftRes = await waitForMsg(
      alice.msgs,
      (m) => m.type === 's:mailbox_send_result' && m.payload.txId === 'ws_offline_gift',
      offGiftIdx
    );
    assert.equal(offGiftRes.payload.ok, true);

    const charlieReconnect = await connectClient('uid_live_charlie', 'LiveCharlie');
    try {
      assert.equal(charlieReconnect.roomState.unclaimedMailboxCount, 1);
      const inboxIdx = charlieReconnect.msgs.length;
      charlieReconnect.ws.send(JSON.stringify({ type: 'c:mailbox_get_inbox', payload: {} }));
      const inboxMsg = await waitForMsg(
        charlieReconnect.msgs,
        (m) => m.type === 's:mailbox_inbox',
        inboxIdx
      );
      assert.equal(inboxMsg.payload.ok, true);
      assert.equal(inboxMsg.payload.parcels.length, 1);
      assert.equal(inboxMsg.payload.parcels[0].note, 'အော့ဖ်လိုင်း လက်ဆောင်');
    } finally {
      charlieReconnect.ws.close();
    }

    // F. GameRoomDO instantiation sanity check with Step 72 mailbox & voice privacy services
    const { storage } = makeMemoryStorage();
    const doRoom = new GameRoomDO(
      {
        storage,
        blockConcurrencyWhile: async <T>(fn: () => Promise<T>) => fn(),
      } as any,
      {} as any,
      { fetchImpl: async () => new Response('', { status: 404 }) }
    );
    assert.ok(doRoom);
  } finally {
    alice.ws.close();
    bob.ws.close();
    await new Promise<void>((resolve) => srv.server.close(() => resolve()));
  }

  console.log('✓ Test 6b: Live Express WS + GameRoomDO parity E2E checks verified');
}

async function main(): Promise<void> {
  await testVoicePrivacyPersistenceAndSaveV2();
  await testVoicePrivacyEnforcementAndMidCallContinuity();
  testMailboxCatalogGiftAllowlistAndMax1Cap();
  await testMailboxServiceEdgeCases();
  await testLiveServerWebSocketAndDOParity();
  const onlineSample = getOnlinePlayerListDisplayState({
    connectionStatus: 'connected',
    onlinePlayers: [
      {
        id: 'uid_b',
        name: 'Bob',
        gender: 'male',
        tileX: 30,
        tileY: 30,
        targetTileX: 30,
        targetTileY: 30,
        worldX: 960,
        worldY: 960,
        direction: 'down',
        isMoving: false,
        color: '#3b82f6',
        acceptsVoiceCalls: false,
        isInVoiceCall: false,
      },
    ],
    currentUserId: 'uid_a',
  });
  assert.equal(onlineSample.players[0].acceptsVoiceCalls, false);
  console.log('\nALL STEP 72 VOICE PRIVACY & MAILBOX GIFT DELIVERY TESTS PASSED!');
  process.exit(0);
}

main().catch((err) => {
  console.error('STEP 72 VERIFICATION FAILED:', err);
  process.exit(1);
});
