/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createServer } from '../../server';
import { PlayerPresenceState } from '../../src/game/multiplayer/types';
import { NetworkSystem } from '../../src/game/systems/NetworkSystem';
import {
  FREE_STUN_ICE_SERVERS,
  VoiceCallManager,
} from '../../src/game/voice/VoiceCallManager';
import {
  getOnlinePlayerListDisplayState,
  resolvePublicProfileVoiceCallState,
} from '../../src/game/voice/voiceCallUiState';
import { GameRoomDO } from '../cloudflare/GameRoomDO';
import { buildServerVerifiedPublicProfile } from '../player/publicProfileService';
import {
  VOICE_INVITE_TIMEOUT_MS,
  VoiceSignalingService,
} from '../voice/voiceSignalingService';

function makePresence(uid: string, name: string, gender: 'male' | 'female' = 'male'): PlayerPresenceState {
  return {
    playerId: uid,
    playerName: name,
    gender,
    positionX: 30,
    positionY: 30,
    facingDirection: 'down',
    movementState: 'idle',
    color: gender === 'female' ? '#10b981' : '#3b82f6',
    lastUpdate: Date.now(),
  };
}

function testVoiceSignalingSecurityAndLifecycle(): void {
  const svc = new VoiceSignalingService();
  const players = new Map<string, PlayerPresenceState>([
    ['uid_alice', makePresence('uid_alice', 'Alice', 'female')],
    ['uid_bob', makePresence('uid_bob', 'Bob', 'male')],
    ['uid_eve', makePresence('uid_eve', 'Eve', 'female')],
  ]);
  const isConnected = (uid: string) => players.has(uid);

  // 1. Self-call & spoofed senderUid rejected
  const selfRes = svc.handleInvite({
    authenticatedUid: 'uid_alice',
    payload: { targetPlayerId: 'uid_alice' },
    onlinePlayers: players,
    isPlayerConnected: isConnected,
    nowMs: 1000,
  });
  assert.equal(selfRes[0].message.type, 's:voice_error');
  assert.equal((selfRes[0].message.payload as any).code, 'SELF_CALL_NOT_ALLOWED');

  const spoofRes = svc.handleInvite({
    authenticatedUid: 'uid_eve',
    payload: { targetPlayerId: 'uid_bob', senderUid: 'uid_alice' },
    onlinePlayers: players,
    isPlayerConnected: isConnected,
    nowMs: 1000,
  });
  assert.equal((spoofRes[0].message.payload as any).code, 'SENDER_MISMATCH');

  // 2. Invite Alice -> Bob succeeds and targets ONLY Alice and Bob (never Eve)
  const inviteOut = svc.handleInvite({
    authenticatedUid: 'uid_alice',
    payload: { targetPlayerId: 'uid_bob', senderUid: 'uid_alice' },
    onlinePlayers: players,
    isPlayerConnected: isConnected,
    nowMs: 2000,
  });
  assert.equal(inviteOut.length, 2);
  assert.ok(inviteOut.every((d) => d.targetUid === 'uid_alice' || d.targetUid === 'uid_bob'));
  const incomingMsg = inviteOut.find((d) => d.targetUid === 'uid_bob')!;
  assert.equal(incomingMsg.message.type, 's:voice_incoming_call');
  const callId = (incomingMsg.message.payload as any).callId;
  assert.ok(typeof callId === 'string' && callId.startsWith('vc_'));

  // 3. Duplicate / Busy call blocked for Alice, Bob, and Eve calling Bob
  const busyCaller = svc.handleInvite({
    authenticatedUid: 'uid_alice',
    payload: { targetPlayerId: 'uid_eve' },
    onlinePlayers: players,
    isPlayerConnected: isConnected,
    nowMs: 2500,
  });
  assert.equal((busyCaller[0].message.payload as any).code, 'CALLER_BUSY');

  const busyReceiver = svc.handleInvite({
    authenticatedUid: 'uid_eve',
    payload: { targetPlayerId: 'uid_bob' },
    onlinePlayers: players,
    isPlayerConnected: isConnected,
    nowMs: 2600,
  });
  assert.equal((busyReceiver[0].message.payload as any).code, 'RECEIVER_BUSY');

  // 4. Signaling before Accept blocked; Eve cannot accept/reject/end/signal
  const preAcceptSig = svc.handleSignal({
    authenticatedUid: 'uid_alice',
    payload: {
      callId,
      targetUid: 'uid_bob',
      signalType: 'offer',
      sdp: { type: 'offer', sdp: 'v=0' },
    },
    nowMs: 2700,
  });
  assert.equal((preAcceptSig[0].message.payload as any).code, 'CALL_NOT_ACCEPTED');

  const eveAccept = svc.handleAccept({
    authenticatedUid: 'uid_eve',
    payload: { callId },
    nowMs: 2800,
  });
  assert.equal((eveAccept[0].message.payload as any).code, 'FORBIDDEN');

  const aliceSelfAccept = svc.handleAccept({
    authenticatedUid: 'uid_alice',
    payload: { callId },
    nowMs: 2850,
  });
  assert.equal((aliceSelfAccept[0].message.payload as any).code, 'FORBIDDEN');

  // 5. Reject works and clears state
  const rejectOut = svc.handleReject({
    authenticatedUid: 'uid_bob',
    payload: { callId },
    nowMs: 3000,
  });
  assert.equal(rejectOut.length, 2);
  assert.equal(rejectOut[0].message.type, 's:voice_call_rejected');
  assert.equal(svc.getActiveCallCount(), 0);

  // 6. Invite timeout expires cleanly
  const inv2 = svc.handleInvite({
    authenticatedUid: 'uid_alice',
    payload: { targetPlayerId: 'uid_bob' },
    onlinePlayers: players,
    isPlayerConnected: isConnected,
    nowMs: 10_000,
  });
  const callId2 = (inv2[1].message.payload as any).callId;
  const expiredOut = svc.reconcileExpiredCalls(10_000 + VOICE_INVITE_TIMEOUT_MS + 1);
  assert.equal(expiredOut.length, 2);
  assert.equal(expiredOut[0].message.type, 's:voice_call_ended');
  assert.equal((expiredOut[0].message.payload as any).state, 'expired');
  assert.equal(svc.getActiveCallCount(), 0);

  const lateAccept = svc.handleAccept({
    authenticatedUid: 'uid_bob',
    payload: { callId: callId2 },
    nowMs: 10_000 + VOICE_INVITE_TIMEOUT_MS + 100,
  });
  assert.equal((lateAccept[0].message.payload as any).code, 'CALL_NOT_FOUND');

  // 7. Accept -> Offer/Answer/ICE -> Duplicate Accept Guard -> Connected -> End
  const inv3 = svc.handleInvite({
    authenticatedUid: 'uid_alice',
    payload: { targetPlayerId: 'uid_bob' },
    onlinePlayers: players,
    isPlayerConnected: isConnected,
    nowMs: 50_000,
  });
  const callId3 = (inv3[1].message.payload as any).callId;

  const accOut = svc.handleAccept({
    authenticatedUid: 'uid_bob',
    payload: { callId: callId3 },
    nowMs: 51_000,
  });
  assert.equal(accOut.length, 2);
  assert.equal(accOut[0].message.type, 's:voice_call_accepted');

  // Duplicate accept rejected
  const dupAcc = svc.handleAccept({
    authenticatedUid: 'uid_bob',
    payload: { callId: callId3 },
    nowMs: 51_100,
  });
  assert.equal((dupAcc[0].message.payload as any).code, 'INVALID_CALL_STATE');

  // Eve cannot inject signaling into Alice<->Bob call
  const eveSignal = svc.handleSignal({
    authenticatedUid: 'uid_eve',
    payload: {
      callId: callId3,
      targetUid: 'uid_bob',
      signalType: 'ice',
      candidate: { candidate: 'candidate:fake' },
    },
    nowMs: 51_200,
  });
  assert.equal((eveSignal[0].message.payload as any).code, 'FORBIDDEN');

  // Bob cannot send Offer (Caller only)
  const bobOffer = svc.handleSignal({
    authenticatedUid: 'uid_bob',
    payload: {
      callId: callId3,
      targetUid: 'uid_alice',
      signalType: 'offer',
      sdp: { type: 'offer', sdp: 'v=0' },
    },
    nowMs: 51_300,
  });
  assert.equal((bobOffer[0].message.payload as any).code, 'ROLE_FORBIDDEN');

  // Alice sends Offer -> Bob receives it
  const offerRelay = svc.handleSignal({
    authenticatedUid: 'uid_alice',
    payload: {
      callId: callId3,
      targetUid: 'uid_bob',
      signalType: 'offer',
      sdp: { type: 'offer', sdp: 'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n' },
    },
    nowMs: 51_400,
  });
  assert.equal(offerRelay.length, 1);
  assert.equal(offerRelay[0].targetUid, 'uid_bob');
  assert.equal(offerRelay[0].message.type, 's:voice_signal');

  // Bob sends Answer -> Alice receives it
  const answerRelay = svc.handleSignal({
    authenticatedUid: 'uid_bob',
    payload: {
      callId: callId3,
      targetUid: 'uid_alice',
      signalType: 'answer',
      sdp: { type: 'answer', sdp: 'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n' },
    },
    nowMs: 51_500,
  });
  assert.equal(answerRelay.length, 1);
  assert.equal(answerRelay[0].targetUid, 'uid_alice');

  // Connected state update
  const connOut = svc.handleConnectionState({
    authenticatedUid: 'uid_alice',
    payload: { callId: callId3, state: 'connected' },
    nowMs: 51_600,
  });
  assert.equal(connOut.length, 2);
  assert.equal(connOut[0].message.type, 's:voice_call_state');

  // End call closes for both
  const endOut = svc.handleEnd({
    authenticatedUid: 'uid_bob',
    payload: { callId: callId3 },
    nowMs: 55_000,
  });
  assert.equal(endOut.length, 2);
  assert.equal(endOut[0].message.type, 's:voice_call_ended');
  assert.equal((endOut[0].message.payload as any).state, 'ended');
  assert.equal(svc.getActiveCallCount(), 0);

  console.log('✓ Server VoiceSignalingService (auth, strict 2-player, role checks, reject, timeout, cleanup) verified');
}

async function testLiveWebSocketTwoPlayerVoiceSignalingAndDisconnect(): Promise<void> {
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
      gold: 100,
      inventorySlots: [{ item: 'axe_basic', quantity: 1 }],
      ownedClothing: [],
      source: 'test' as any,
    }),
  });

  const addr = srv.server.address();
  assert.ok(addr && typeof addr === 'object');
  const port = addr.port;
  const wsUrl = `ws://127.0.0.1:${port}/ws`;

  const connectClient = (uid: string, name: string) =>
    new Promise<{ ws: WebSocket; msgs: any[] }>((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const msgs: any[] = [];
      ws.on('message', (data) => {
        const parsed = JSON.parse(data.toString());
        msgs.push(parsed);
        if (parsed.type === 's:room_state') {
          resolve({ ws, msgs });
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

  const waitForMsg = (msgs: any[], type: string, fromIndex = 0, timeoutMs = 3000) =>
    new Promise<any>((resolve, reject) => {
      const start = Date.now();
      const timer = setInterval(() => {
        const found = msgs.slice(fromIndex).find((m) => m.type === type);
        if (found) {
          clearInterval(timer);
          resolve(found);
        } else if (Date.now() - start > timeoutMs) {
          clearInterval(timer);
          reject(new Error(`Timed out waiting for ${type}`));
        }
      }, 20);
    });

  const alice = await connectClient('uid_ws_alice', 'WsAlice');
  const bob = await connectClient('uid_ws_bob', 'WsBob');
  const observer = await connectClient('uid_ws_observer', 'WsObserver');

  try {
    // 1. Alice invites Bob over real WebSocket
    alice.ws.send(
      JSON.stringify({
        type: 'c:voice_invite',
        payload: { targetPlayerId: 'uid_ws_bob', senderUid: 'uid_ws_alice' },
      })
    );

    const sent = await waitForMsg(alice.msgs, 's:voice_invite_sent');
    const incoming = await waitForMsg(bob.msgs, 's:voice_incoming_call');
    const callId = incoming.payload.callId;
    assert.equal(sent.payload.callId, callId);

    // 2. Bob accepts
    bob.ws.send(JSON.stringify({ type: 'c:voice_accept', payload: { callId } }));
    await waitForMsg(alice.msgs, 's:voice_call_accepted');
    await waitForMsg(bob.msgs, 's:voice_call_accepted');

    // 2b. Step 70A: Observer queries Bob's public profile during active call -> isInVoiceCall must be true
    const beforeBusyProfileIdx = observer.msgs.length;
    observer.ws.send(
      JSON.stringify({
        type: 'c:get_public_profile',
        payload: { targetPlayerId: 'uid_ws_bob' },
      })
    );
    const busyProfileMsg = await waitForMsg(observer.msgs, 's:public_profile', beforeBusyProfileIdx);
    assert.equal(busyProfileMsg.payload.ok, true);
    assert.equal(busyProfileMsg.payload.profile.isOnline, true);
    assert.equal(busyProfileMsg.payload.profile.isInVoiceCall, true);

    // 3. Alice sends Offer -> Bob receives; Observer receives zero voice messages
    alice.ws.send(
      JSON.stringify({
        type: 'c:voice_signal',
        payload: {
          callId,
          targetUid: 'uid_ws_bob',
          signalType: 'offer',
          sdp: { type: 'offer', sdp: 'v=0\r\ntest-offer\r\n' },
        },
      })
    );
    const bobOffer = await waitForMsg(bob.msgs, 's:voice_signal');
    assert.equal(bobOffer.payload.signalType, 'offer');
    assert.equal(
      observer.msgs.some((m) => String(m.type).startsWith('s:voice_')),
      false,
      'Third player must NEVER receive private voice signaling messages'
    );

    // 4. Alice disconnects abruptly -> Bob automatically receives s:voice_call_ended (disconnected)
    alice.ws.close();
    const endedOnDrop = await waitForMsg(bob.msgs, 's:voice_call_ended');
    assert.equal(endedOnDrop.payload.state, 'disconnected');

    // 4b. Step 70A: After call ends, Observer queries Bob's public profile -> isInVoiceCall must return false
    const afterEndProfileIdx = observer.msgs.length;
    observer.ws.send(
      JSON.stringify({
        type: 'c:get_public_profile',
        payload: { targetPlayerId: 'uid_ws_bob' },
      })
    );
    const freeProfileMsg = await waitForMsg(observer.msgs, 's:public_profile', afterEndProfileIdx);
    assert.equal(freeProfileMsg.payload.ok, true);
    assert.equal(freeProfileMsg.payload.profile.isOnline, true);
    assert.equal(freeProfileMsg.payload.profile.isInVoiceCall, false);

    // 5. Verify existing Chat system still works cleanly alongside Voice Signaling
    bob.ws.send(JSON.stringify({ type: 'c:chat', payload: { text: 'Hello Random City!' } }));
    const chatMsg = await waitForMsg(observer.msgs, 's:chat');
    assert.equal(chatMsg.payload.text, 'Hello Random City!');
  } finally {
    alice.ws.close();
    bob.ws.close();
    observer.ws.close();
    await new Promise<void>((res) => srv.server.close(() => res()));
  }

  console.log('✓ Live WebSocket two-player voice invite, accept, isolated signaling, busy profile status, disconnect cleanup & chat preservation verified');
}

async function testClientVoiceManagerStunAndMicSafety(): Promise<void> {
  // 1. Verify strictly Free STUN only (no paid TURN URLs)
  assert.ok(FREE_STUN_ICE_SERVERS.length >= 1);
  for (const ice of FREE_STUN_ICE_SERVERS) {
    const urls = Array.isArray(ice.urls) ? ice.urls : [ice.urls];
    for (const u of urls) {
      assert.ok(u.startsWith('stun:'), `Only free STUN servers permitted, found: ${u}`);
    }
    assert.equal((ice as any).credential, undefined);
  }

  // 2. Verify VoiceCallManager state transitions & graceful behavior when WebRTC/Mic unavailable (Node / denied)
  const net = new NetworkSystem();
  net.localPlayerId = 'uid_local';
  const mgr = new VoiceCallManager(net);

  assert.equal(mgr.getSnapshot().phase, 'idle');

  net.emit('voice_incoming_call', {
    callId: 'vc_test_1',
    callerUid: 'uid_caller',
    callerName: 'CallerOne',
    callerGender: 'female',
    receiverUid: 'uid_local',
    expiresAt: Date.now() + 20_000,
  });
  assert.equal(mgr.getSnapshot().phase, 'incoming_ringing');
  assert.equal(mgr.getSnapshot().peer?.name, 'CallerOne');

  // Calling acceptIncomingCall when RTCPeerConnection is unavailable in Node must gracefully show ended notice without throwing
  mgr.acceptIncomingCall();
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(mgr.getSnapshot().phase, 'ended');
  assert.ok(mgr.getSnapshot().statusMessage && mgr.getSnapshot().statusMessage!.length > 0);
  mgr.dismissNotice();
  assert.equal(mgr.getSnapshot().phase, 'idle');

  // Verify Microphone Permission Denied path (when RTCPeerConnection exists in browser, getUserMedia rejects with NotAllowedError)
  const prevRTC = (globalThis as any).RTCPeerConnection;
  const prevNav = (globalThis as any).navigator;
  let transceiverAdded = false;
  (globalThis as any).RTCPeerConnection = class MockPC {
    connectionState = 'new';
    iceConnectionState = 'new';
    remoteDescription = null;
    onicecandidate: any = null;
    ontrack: any = null;
    onconnectionstatechange: any = null;
    oniceconnectionstatechange: any = null;
    addTransceiver() {
      transceiverAdded = true;
    }
    addTrack() {}
    async createOffer() {
      return { type: 'offer', sdp: 'v=0' };
    }
    async setLocalDescription() {}
    close() {}
  };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      mediaDevices: {
        getUserMedia: async () => {
          const err = new Error('Permission denied');
          (err as any).name = 'NotAllowedError';
          throw err;
        },
      },
    },
  });

  try {
    net.emit('voice_incoming_call', {
      callId: 'vc_test_mic_denied',
      callerUid: 'uid_caller',
      callerName: 'CallerMicTest',
      callerGender: 'female',
      receiverUid: 'uid_local',
      expiresAt: Date.now() + 20_000,
    });
    mgr.acceptIncomingCall();
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(mgr.getSnapshot().micPermission, 'denied');
    assert.equal(mgr.getSnapshot().isMuted, true);
    assert.ok(mgr.getSnapshot().micError && mgr.getSnapshot().micError!.includes('ခွင့်ပြုချက်'));
    assert.equal(transceiverAdded, true);
    mgr.endCurrentCall();
    assert.equal(mgr.getSnapshot().phase, 'idle');
  } finally {
    if (prevRTC === undefined) delete (globalThis as any).RTCPeerConnection;
    else (globalThis as any).RTCPeerConnection = prevRTC;
    if (prevNav === undefined) delete (globalThis as any).navigator;
    else Object.defineProperty(globalThis, 'navigator', { configurable: true, value: prevNav });
  }

  // Also verify reject flow transitions cleanly
  net.emit('voice_incoming_call', {
    callId: 'vc_test_2',
    callerUid: 'uid_caller',
    callerName: 'CallerTwo',
    callerGender: 'male',
    receiverUid: 'uid_local',
    expiresAt: Date.now() + 20_000,
  });
  net.emit('voice_call_rejected', {
    callId: 'vc_test_2',
    callerUid: 'uid_caller',
    receiverUid: 'uid_local',
    byUid: 'uid_local',
    reason: 'Call rejected',
  });
  assert.equal(mgr.getSnapshot().phase, 'ended');
  mgr.dismissNotice();
  assert.equal(mgr.getSnapshot().phase, 'idle');

  mgr.destroy();
  console.log('✓ Client VoiceCallManager Free STUN config, state machine, mic fallback & safe cleanup verified');
}

function testCloudflareDOInstantiationWithVoiceSignaling(): void {
  const storageMap = new Map<string, unknown>();
  const mockState = {
    storage: {
      get: async (k: string) => storageMap.get(k),
      put: async (k: string, v: unknown) => {
        storageMap.set(k, v);
      },
    },
    blockConcurrencyWhile: async <T>(fn: () => Promise<T>) => fn(),
  };
  const room = new GameRoomDO(mockState as any, {} as any, {
    fetchImpl: async () => new Response('', { status: 404 }),
  });
  assert.ok(room);
  console.log('✓ GameRoomDO instantiation with VoiceSignalingService verified');
}

async function testStep70AVoiceCallButtonVisibilityAndPresence(): Promise<void> {
  const onlineMap = new Map<string, PlayerPresenceState>([
    ['uid_alice', makePresence('uid_alice', 'Alice', 'female')],
    ['uid_bob', makePresence('uid_bob', 'Bob', 'male')],
  ]);
  const knownMap = new Map([
    [
      'uid_offline',
      {
        uid: 'uid_offline',
        playerName: 'OfflineUser',
        gender: 'male' as const,
        lastSeenAt: Date.now() - 60_000,
      },
    ],
  ]);

  // 1. Server DTO verifies isInVoiceCall only when online & in call
  const bobAvailableDto = await buildServerVerifiedPublicProfile({
    targetUid: 'uid_bob',
    onlinePlayers: onlineMap,
    placedBuildings: [],
    knownPlayers: knownMap,
    isTargetInVoiceCall: false,
  });
  assert.equal(bobAvailableDto.ok, true);
  assert.equal(bobAvailableDto.profile?.isOnline, true);
  assert.equal(bobAvailableDto.profile?.isInVoiceCall, false);

  const bobBusyDto = await buildServerVerifiedPublicProfile({
    targetUid: 'uid_bob',
    onlinePlayers: onlineMap,
    placedBuildings: [],
    knownPlayers: knownMap,
    isTargetInVoiceCall: true,
  });
  assert.equal(bobBusyDto.ok, true);
  assert.equal(bobBusyDto.profile?.isOnline, true);
  assert.equal(bobBusyDto.profile?.isInVoiceCall, true);

  const offlineDto = await buildServerVerifiedPublicProfile({
    targetUid: 'uid_offline',
    onlinePlayers: onlineMap,
    placedBuildings: [],
    knownPlayers: knownMap,
    isTargetInVoiceCall: true, // offline player must never report in call
  });
  assert.equal(offlineDto.ok, true);
  assert.equal(offlineDto.profile?.isOnline, false);
  assert.equal(offlineDto.profile?.isInVoiceCall, false);

  // 2. Online player present -> button visible, enabled, exact label "Voice Call"
  const onlineReadyState = resolvePublicProfileVoiceCallState({
    currentUserId: 'uid_alice',
    targetUserId: 'uid_bob',
    connectionStatus: 'connected',
    isTargetInLivePresence: true,
    publicProfile: bobAvailableDto.profile!,
    voiceCallPhase: 'idle',
  });
  assert.equal(onlineReadyState.shouldShowButton, true);
  assert.equal(onlineReadyState.canStartVoiceCall, true);
  assert.equal(onlineReadyState.buttonLabel, 'Voice Call');
  assert.equal(onlineReadyState.statusBadge, 'online');
  assert.equal(onlineReadyState.disabledReason, null);

  // 3. No fake online fallback when WS presence is missing or disconnected
  const fakeFallbackPrevented = resolvePublicProfileVoiceCallState({
    currentUserId: 'uid_alice',
    targetUserId: 'uid_bob',
    connectionStatus: 'connected',
    isTargetInLivePresence: false,
    publicProfile: null,
    voiceCallPhase: 'idle',
  });
  assert.equal(fakeFallbackPrevented.isTargetOnline, false);
  assert.equal(fakeFallbackPrevented.canStartVoiceCall, false);
  assert.equal(fakeFallbackPrevented.statusBadge, 'offline');

  // 4. Own profile -> Voice Call button strictly hidden
  const selfState = resolvePublicProfileVoiceCallState({
    currentUserId: 'uid_alice',
    targetUserId: 'uid_alice',
    connectionStatus: 'connected',
    isTargetInLivePresence: true,
    publicProfile: bobAvailableDto.profile!,
    voiceCallPhase: 'idle',
  });
  assert.equal(selfState.shouldShowButton, false);
  assert.equal(selfState.canStartVoiceCall, false);

  // 5. Offline player -> disabled with clear Offline reason
  const offlineState = resolvePublicProfileVoiceCallState({
    currentUserId: 'uid_alice',
    targetUserId: 'uid_offline',
    connectionStatus: 'connected',
    isTargetInLivePresence: false,
    publicProfile: offlineDto.profile!,
    voiceCallPhase: 'idle',
  });
  assert.equal(offlineState.shouldShowButton, true);
  assert.equal(offlineState.isTargetOnline, false);
  assert.equal(offlineState.canStartVoiceCall, false);
  assert.equal(offlineState.statusBadge, 'offline');
  assert.ok(offlineState.disabledReason && offlineState.disabledReason.includes('Offline'));

  // 6. Target busy -> disabled with Busy reason & busy badge
  const targetBusyState = resolvePublicProfileVoiceCallState({
    currentUserId: 'uid_alice',
    targetUserId: 'uid_bob',
    connectionStatus: 'connected',
    isTargetInLivePresence: true,
    publicProfile: bobBusyDto.profile!,
    voiceCallPhase: 'idle',
  });
  assert.equal(targetBusyState.shouldShowButton, true);
  assert.equal(targetBusyState.isTargetBusy, true);
  assert.equal(targetBusyState.canStartVoiceCall, false);
  assert.equal(targetBusyState.statusBadge, 'busy');
  assert.ok(targetBusyState.disabledReason && targetBusyState.disabledReason.includes('Busy'));

  // 7. Self busy -> disabled with Busy reason
  const selfBusyState = resolvePublicProfileVoiceCallState({
    currentUserId: 'uid_alice',
    targetUserId: 'uid_bob',
    connectionStatus: 'connected',
    isTargetInLivePresence: true,
    publicProfile: bobAvailableDto.profile!,
    voiceCallPhase: 'connected',
  });
  assert.equal(selfBusyState.isSelfBusy, true);
  assert.equal(selfBusyState.canStartVoiceCall, false);
  assert.ok(selfBusyState.disabledReason && selfBusyState.disabledReason.includes('Busy'));

  // 8. Online Player List display states (2+ players, solo empty message, disconnected)
  const bobRemote = {
    id: 'uid_bob',
    name: 'Bob',
    gender: 'male' as const,
    tileX: 30,
    tileY: 30,
    targetTileX: 30,
    targetTileY: 30,
    worldX: 960,
    worldY: 960,
    direction: 'down' as const,
    isMoving: false,
    color: '#3b82f6',
  };
  const twoPlayersList = getOnlinePlayerListDisplayState({
    connectionStatus: 'connected',
    onlinePlayers: [bobRemote],
    currentUserId: 'uid_alice',
  });
  assert.equal(twoPlayersList.isConnected, true);
  assert.equal(twoPlayersList.players.length, 1);
  assert.equal(twoPlayersList.emptyMessage, null);

  const soloList = getOnlinePlayerListDisplayState({
    connectionStatus: 'connected',
    onlinePlayers: [],
    currentUserId: 'uid_alice',
  });
  assert.equal(soloList.players.length, 0);
  assert.equal(soloList.emptyMessage, 'လက်ရှိ Online Player မရှိသေးပါ');

  const disconnectedList = getOnlinePlayerListDisplayState({
    connectionStatus: 'disconnected',
    onlinePlayers: [bobRemote],
    currentUserId: 'uid_alice',
  });
  assert.equal(disconnectedList.isConnected, false);
  assert.equal(disconnectedList.players.length, 0);
  assert.equal(
    disconnectedList.emptyMessage,
    'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားခြင်း မရှိသေးပါ'
  );

  console.log('✓ Step 70A Voice Call UI visibility rules (Online/Solo/Offline/Busy/Self-guard) verified');
}

async function main(): Promise<void> {
  testVoiceSignalingSecurityAndLifecycle();
  await testLiveWebSocketTwoPlayerVoiceSignalingAndDisconnect();
  await testClientVoiceManagerStunAndMicSafety();
  testCloudflareDOInstantiationWithVoiceSignaling();
  await testStep70AVoiceCallButtonVisibilityAndPresence();
  console.log('\nALL STEP 70 & 70A PRIVATE VOICE CALL VERIFICATION CHECKS PASSED!');
  process.exit(0);
}

main().catch((err) => {
  console.error('STEP 70 VERIFICATION FAILED:', err);
  process.exit(1);
});
