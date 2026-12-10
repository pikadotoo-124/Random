/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PlayerPresenceState, ServerMessage } from '../../src/game/multiplayer/types';
import { normalizeVoicePrivacySettings, VoicePrivacySettings } from '../../src/game/types';
import { AdminRateLimiter } from '../admin/adminService';

export const VOICE_INVITE_TIMEOUT_MS = 25_000;
export const VOICE_CONNECTING_TIMEOUT_MS = 35_000;
const MAX_SDP_BYTES = 32_768;
const MAX_CANDIDATE_BYTES = 4_096;
const VALID_UID_REGEX = /^[a-zA-Z0-9_\-:.]{1,128}$/;

export type VoiceCallServerStatus = 'ringing' | 'connecting' | 'connected';

export interface VoiceCallRecord {
  callId: string;
  callerUid: string;
  receiverUid: string;
  status: VoiceCallServerStatus;
  createdAt: number;
  expiresAt: number;
  acceptedAt?: number;
  connectingDeadlineAt?: number;
  connectedAt?: number;
}

export interface VoiceTargetedDelivery {
  targetUid: string;
  message: ServerMessage;
}

function generateSecureCallId(): string {
  const g = globalThis as { crypto?: { randomUUID?: () => string; getRandomValues?: (arr: Uint8Array) => Uint8Array } };
  if (g.crypto?.randomUUID) {
    return `vc_${g.crypto.randomUUID()}`;
  }
  const bytes = new Uint8Array(16);
  if (g.crypto?.getRandomValues) {
    g.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `vc_${hex}`;
}

function checkClaimedSender(authenticatedUid: string, claimedSenderUid: unknown): boolean {
  if (claimedSenderUid === undefined || claimedSenderUid === null || claimedSenderUid === '') {
    return true;
  }
  return typeof claimedSenderUid === 'string' && claimedSenderUid.trim() === authenticatedUid;
}

function voiceError(targetUid: string, code: string, message: string, callId?: string): VoiceTargetedDelivery[] {
  return [
    {
      targetUid,
      message: {
        type: 's:voice_error',
        payload: {
          ...(callId ? { callId } : {}),
          code,
          message,
        },
      },
    },
  ];
}

/**
 * Authoritative two-player WebRTC signaling coordinator shared by Cloudflare GameRoomDO and Express WS server.
 * Never stores or relays audio data — strictly enforces Firebase-authenticated UID pairs and unique Call IDs.
 */
export class VoiceSignalingService {
  private calls = new Map<string, VoiceCallRecord>();
  private playerToCallId = new Map<string, string>();
  private rateLimiter = new AdminRateLimiter();

  public getActiveCallCount(): number {
    return this.calls.size;
  }

  public getCallForPlayer(uid: string): VoiceCallRecord | null {
    const callId = this.playerToCallId.get(uid);
    if (!callId) return null;
    return this.calls.get(callId) || null;
  }

  private removeCall(call: VoiceCallRecord): void {
    this.calls.delete(call.callId);
    if (this.playerToCallId.get(call.callerUid) === call.callId) {
      this.playerToCallId.delete(call.callerUid);
    }
    if (this.playerToCallId.get(call.receiverUid) === call.callId) {
      this.playerToCallId.delete(call.receiverUid);
    }
  }

  public reconcileExpiredCalls(nowMs = Date.now()): VoiceTargetedDelivery[] {
    const deliveries: VoiceTargetedDelivery[] = [];
    for (const call of Array.from(this.calls.values())) {
      if (call.status === 'ringing' && nowMs >= call.expiresAt) {
        this.removeCall(call);
        const expiredMsg: ServerMessage = {
          type: 's:voice_call_ended',
          payload: {
            callId: call.callId,
            callerUid: call.callerUid,
            receiverUid: call.receiverUid,
            state: 'expired',
            reason: 'ဖိတ်ခေါ်ချိန် ကုန်ဆုံးသွားပါသည် (No Answer)',
          },
        };
        deliveries.push({ targetUid: call.callerUid, message: expiredMsg });
        deliveries.push({ targetUid: call.receiverUid, message: expiredMsg });
      } else if (
        call.status === 'connecting' &&
        typeof call.connectingDeadlineAt === 'number' &&
        nowMs >= call.connectingDeadlineAt
      ) {
        this.removeCall(call);
        const failedMsg: ServerMessage = {
          type: 's:voice_call_ended',
          payload: {
            callId: call.callId,
            callerUid: call.callerUid,
            receiverUid: call.receiverUid,
            state: 'failed',
            reason: 'အသံချိတ်ဆက်ချိန် ကျော်လွန်သွားပါသည် (Connection Timeout)',
          },
        };
        deliveries.push({ targetUid: call.callerUid, message: failedMsg });
        deliveries.push({ targetUid: call.receiverUid, message: failedMsg });
      }
    }
    return deliveries;
  }

  public handleInvite(params: {
    authenticatedUid: string;
    payload: unknown;
    onlinePlayers: ReadonlyMap<string, PlayerPresenceState>;
    isPlayerConnected: (uid: string) => boolean;
    getVoicePrivacy?: (uid: string) => VoicePrivacySettings | undefined;
    nowMs?: number;
  }): VoiceTargetedDelivery[] {
    const now = params.nowMs ?? Date.now();
    const expiredDeliveries = this.reconcileExpiredCalls(now);
    const uid = params.authenticatedUid;
    const raw = (params.payload && typeof params.payload === 'object' ? params.payload : {}) as Record<
      string,
      unknown
    >;

    if (!checkClaimedSender(uid, raw.senderUid)) {
      return [...expiredDeliveries, ...voiceError(uid, 'SENDER_MISMATCH', 'Sender UID မကိုက်ညီပါ။')];
    }

    const rate = this.rateLimiter.check(`voice_invite:${uid}`, 12, 60_000);
    if (!rate.allowed) {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'RATE_LIMITED', 'ခဏစောင့်ပြီးမှ ထပ်မံခေါ်ဆိုပါ။'),
      ];
    }

    const targetUid = typeof raw.targetPlayerId === 'string' ? raw.targetPlayerId.trim() : '';
    if (!targetUid || !VALID_UID_REGEX.test(targetUid)) {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'INVALID_TARGET', 'ခေါ်ဆိုမည့် ကစားသမား ID မှားယွင်းနေပါသည်။'),
      ];
    }

    if (targetUid === uid) {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'SELF_CALL_NOT_ALLOWED', 'မိမိကိုယ်ကို Voice Call ခေါ်ဆို၍ မရပါ။'),
      ];
    }

    const caller = params.onlinePlayers.get(uid);
    const receiver = params.onlinePlayers.get(targetUid);
    if (!caller) {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'CALLER_OFFLINE', 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှ ခေါ်ဆိုနိုင်ပါမည်။'),
      ];
    }

    if (!receiver || !params.isPlayerConnected(targetUid)) {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'TARGET_OFFLINE', 'တစ်ဖက်ကစားသမား အွန်လိုင်းတွင် မရှိပါ။'),
      ];
    }

    if (this.playerToCallId.has(uid)) {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'CALLER_BUSY', 'သင်သည် လက်ရှိ Call တစ်ခုတွင် ပါဝင်နေပြီးဖြစ်ပါသည်။'),
      ];
    }

    const receiverPrivacy = normalizeVoicePrivacySettings(
      params.getVoicePrivacy?.(targetUid) ?? {
        allowIncomingCalls: receiver.acceptsVoiceCalls !== false,
      }
    );
    if (!receiverPrivacy.allowIncomingCalls) {
      return [
        ...expiredDeliveries,
        ...voiceError(
          uid,
          'CALLS_DISABLED',
          `${receiver.playerName} သည် Voice Call လက်ခံမှု ပိတ်ထားပါသည် (Calls Disabled)`
        ),
      ];
    }

    if (this.playerToCallId.has(targetUid)) {
      return [
        ...expiredDeliveries,
        ...voiceError(
          uid,
          'RECEIVER_BUSY',
          `${receiver.playerName} သည် အခြား Voice Call တစ်ခုတွင် ရှိနေပါသည်။`
        ),
      ];
    }

    const callId = generateSecureCallId();
    const expiresAt = now + VOICE_INVITE_TIMEOUT_MS;
    const record: VoiceCallRecord = {
      callId,
      callerUid: uid,
      receiverUid: targetUid,
      status: 'ringing',
      createdAt: now,
      expiresAt,
    };

    this.calls.set(callId, record);
    this.playerToCallId.set(uid, callId);
    this.playerToCallId.set(targetUid, callId);

    return [
      ...expiredDeliveries,
      {
        targetUid: uid,
        message: {
          type: 's:voice_invite_sent',
          payload: {
            callId,
            callerUid: uid,
            receiverUid: targetUid,
            receiverName: receiver.playerName,
            receiverGender: receiver.gender,
            receiverClothing: receiver.equippedClothing,
            expiresAt,
          },
        },
      },
      {
        targetUid,
        message: {
          type: 's:voice_incoming_call',
          payload: {
            callId,
            callerUid: uid,
            callerName: caller.playerName,
            callerGender: caller.gender,
            callerClothing: caller.equippedClothing,
            receiverUid: targetUid,
            expiresAt,
          },
        },
      },
    ];
  }

  public handleAccept(params: {
    authenticatedUid: string;
    payload: unknown;
    nowMs?: number;
  }): VoiceTargetedDelivery[] {
    const now = params.nowMs ?? Date.now();
    const expiredDeliveries = this.reconcileExpiredCalls(now);
    const uid = params.authenticatedUid;
    const raw = (params.payload && typeof params.payload === 'object' ? params.payload : {}) as Record<
      string,
      unknown
    >;

    if (!checkClaimedSender(uid, raw.senderUid)) {
      return [...expiredDeliveries, ...voiceError(uid, 'SENDER_MISMATCH', 'Sender UID မကိုက်ညီပါ။')];
    }

    const callId = typeof raw.callId === 'string' ? raw.callId.trim() : '';
    const call = this.calls.get(callId);
    if (!call) {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'CALL_NOT_FOUND', 'ခေါ်ဆိုမှု မရှိတော့ပါ သို့မဟုတ် အချိန်ကုန်သွားပါပြီ။', callId),
      ];
    }

    if (call.receiverUid !== uid) {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'FORBIDDEN', 'ဤခေါ်ဆိုမှုကို လက်ခံခွင့် မရှိပါ။', callId),
      ];
    }

    if (call.status !== 'ringing') {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'INVALID_CALL_STATE', 'ခေါ်ဆိုမှုကို လက်ခံပြီးဖြစ်ပါသည်။', callId),
      ];
    }

    if (now >= call.expiresAt) {
      this.removeCall(call);
      const expiredMsg: ServerMessage = {
        type: 's:voice_call_ended',
        payload: {
          callId: call.callId,
          callerUid: call.callerUid,
          receiverUid: call.receiverUid,
          state: 'expired',
          reason: 'ဖိတ်ခေါ်ချိန် ကုန်ဆုံးသွားပါသည်',
        },
      };
      return [
        ...expiredDeliveries,
        { targetUid: call.callerUid, message: expiredMsg },
        { targetUid: call.receiverUid, message: expiredMsg },
      ];
    }

    call.status = 'connecting';
    call.acceptedAt = now;
    call.connectingDeadlineAt = now + VOICE_CONNECTING_TIMEOUT_MS;

    const acceptedMsg: ServerMessage = {
      type: 's:voice_call_accepted',
      payload: {
        callId: call.callId,
        callerUid: call.callerUid,
        receiverUid: call.receiverUid,
        state: 'connecting',
      },
    };

    return [
      ...expiredDeliveries,
      { targetUid: call.callerUid, message: acceptedMsg },
      { targetUid: call.receiverUid, message: acceptedMsg },
    ];
  }

  public handleReject(params: {
    authenticatedUid: string;
    payload: unknown;
    nowMs?: number;
  }): VoiceTargetedDelivery[] {
    const now = params.nowMs ?? Date.now();
    const expiredDeliveries = this.reconcileExpiredCalls(now);
    const uid = params.authenticatedUid;
    const raw = (params.payload && typeof params.payload === 'object' ? params.payload : {}) as Record<
      string,
      unknown
    >;

    if (!checkClaimedSender(uid, raw.senderUid)) {
      return [...expiredDeliveries, ...voiceError(uid, 'SENDER_MISMATCH', 'Sender UID မကိုက်ညီပါ။')];
    }

    const callId = typeof raw.callId === 'string' ? raw.callId.trim() : '';
    const call = this.calls.get(callId);
    if (!call) {
      return expiredDeliveries;
    }

    if (call.receiverUid !== uid) {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'FORBIDDEN', 'ဤခေါ်ဆိုမှုကို ငြင်းပယ်ခွင့် မရှိပါ။', callId),
      ];
    }

    if (call.status !== 'ringing') {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'INVALID_CALL_STATE', 'ခေါ်ဆိုမှုသည် Ringing အခြေအနေတွင် မရှိတော့ပါ။', callId),
      ];
    }

    this.removeCall(call);
    const rejectMsg: ServerMessage = {
      type: 's:voice_call_rejected',
      payload: {
        callId: call.callId,
        callerUid: call.callerUid,
        receiverUid: call.receiverUid,
        byUid: uid,
        reason: 'တစ်ဖက်က Voice Call ဖိတ်ခေါ်မှုကို ငြင်းပယ်လိုက်ပါသည်',
      },
    };

    return [
      ...expiredDeliveries,
      { targetUid: call.callerUid, message: rejectMsg },
      { targetUid: call.receiverUid, message: rejectMsg },
    ];
  }

  public handleSignal(params: {
    authenticatedUid: string;
    payload: unknown;
    nowMs?: number;
  }): VoiceTargetedDelivery[] {
    const now = params.nowMs ?? Date.now();
    const expiredDeliveries = this.reconcileExpiredCalls(now);
    const uid = params.authenticatedUid;
    const raw = (params.payload && typeof params.payload === 'object' ? params.payload : {}) as Record<
      string,
      unknown
    >;

    if (!checkClaimedSender(uid, raw.senderUid)) {
      return [...expiredDeliveries, ...voiceError(uid, 'SENDER_MISMATCH', 'Sender UID မကိုက်ညီပါ။')];
    }

    const rate = this.rateLimiter.check(`voice_sig:${uid}`, 180, 30_000);
    if (!rate.allowed) {
      return expiredDeliveries;
    }

    const callId = typeof raw.callId === 'string' ? raw.callId.trim() : '';
    const targetUid = typeof raw.targetUid === 'string' ? raw.targetUid.trim() : '';
    const signalType = raw.signalType;

    const call = this.calls.get(callId);
    if (!call) {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'CALL_NOT_FOUND', 'သက်ဆိုင်ရာ Voice Call မရှိတော့ပါ။', callId),
      ];
    }

    // Strict participant verification (nobody outside caller/receiver can inspect or inject signaling)
    if (uid !== call.callerUid && uid !== call.receiverUid) {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'FORBIDDEN', 'အခြားသူ၏ Voice Call Signaling ကို ဝင်ရောက်ခွင့်မရှိပါ။', callId),
      ];
    }

    const expectedPeer = uid === call.callerUid ? call.receiverUid : call.callerUid;
    if (!targetUid || targetUid !== expectedPeer) {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'INVALID_RECEIVER', 'Signaling Receiver UID မမှန်ကန်ပါ။', callId),
      ];
    }

    // Must be accepted before exchanging SDP/ICE
    if (call.status !== 'connecting' && call.status !== 'connected') {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'CALL_NOT_ACCEPTED', 'Accept မလုပ်မီ WebRTC Signaling ပို့၍ မရပါ။', callId),
      ];
    }

    if (signalType !== 'offer' && signalType !== 'answer' && signalType !== 'ice') {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'INVALID_SIGNAL_TYPE', 'Signaling အမျိုးအစား မှားယွင်းနေပါသည်။', callId),
      ];
    }

    // Role enforcement: only Caller sends Offer, only Receiver sends Answer
    if (signalType === 'offer' && uid !== call.callerUid) {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'ROLE_FORBIDDEN', 'Caller သာ Offer ပို့ခွင့်ရှိပါသည်။', callId),
      ];
    }
    if (signalType === 'answer' && uid !== call.receiverUid) {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'ROLE_FORBIDDEN', 'Receiver သာ Answer ပို့ခွင့်ရှိပါသည်။', callId),
      ];
    }

    if (signalType === 'offer' || signalType === 'answer') {
      const sdpObj = raw.sdp as Record<string, unknown> | undefined;
      if (
        !sdpObj ||
        typeof sdpObj !== 'object' ||
        sdpObj.type !== signalType ||
        typeof sdpObj.sdp !== 'string' ||
        sdpObj.sdp.length === 0 ||
        sdpObj.sdp.length > MAX_SDP_BYTES
      ) {
        return [
          ...expiredDeliveries,
          ...voiceError(uid, 'INVALID_SDP', 'WebRTC SDP Data မမှန်ကန်ပါ။', callId),
        ];
      }

      return [
        ...expiredDeliveries,
        {
          targetUid: expectedPeer,
          message: {
            type: 's:voice_signal',
            payload: {
              callId: call.callId,
              fromUid: uid,
              toUid: expectedPeer,
              signalType,
              sdp: {
                type: signalType,
                sdp: sdpObj.sdp,
              },
            },
          },
        },
      ];
    }

    const candObj = raw.candidate as Record<string, unknown> | undefined;
    if (
      !candObj ||
      typeof candObj !== 'object' ||
      typeof candObj.candidate !== 'string' ||
      candObj.candidate.length > MAX_CANDIDATE_BYTES
    ) {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'INVALID_ICE', 'ICE Candidate Data မမှန်ကန်ပါ။', callId),
      ];
    }

    return [
      ...expiredDeliveries,
      {
        targetUid: expectedPeer,
        message: {
          type: 's:voice_signal',
          payload: {
            callId: call.callId,
            fromUid: uid,
            toUid: expectedPeer,
            signalType: 'ice',
            candidate: {
              candidate: candObj.candidate,
              sdpMid: typeof candObj.sdpMid === 'string' || candObj.sdpMid === null ? candObj.sdpMid : null,
              sdpMLineIndex:
                typeof candObj.sdpMLineIndex === 'number' || candObj.sdpMLineIndex === null
                  ? candObj.sdpMLineIndex
                  : null,
              usernameFragment:
                typeof candObj.usernameFragment === 'string' || candObj.usernameFragment === null
                  ? candObj.usernameFragment
                  : null,
            },
          },
        },
      },
    ];
  }

  public handleConnectionState(params: {
    authenticatedUid: string;
    payload: unknown;
    nowMs?: number;
  }): VoiceTargetedDelivery[] {
    const now = params.nowMs ?? Date.now();
    const expiredDeliveries = this.reconcileExpiredCalls(now);
    const uid = params.authenticatedUid;
    const raw = (params.payload && typeof params.payload === 'object' ? params.payload : {}) as Record<
      string,
      unknown
    >;

    if (!checkClaimedSender(uid, raw.senderUid)) {
      return [...expiredDeliveries, ...voiceError(uid, 'SENDER_MISMATCH', 'Sender UID မကိုက်ညီပါ။')];
    }

    const callId = typeof raw.callId === 'string' ? raw.callId.trim() : '';
    const state = raw.state;
    const call = this.calls.get(callId);
    if (!call) {
      return expiredDeliveries;
    }

    if (uid !== call.callerUid && uid !== call.receiverUid) {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'FORBIDDEN', 'ခွင့်ပြုချက်မရှိပါ။', callId),
      ];
    }

    if (call.status === 'ringing') {
      return expiredDeliveries;
    }

    if (state === 'connected') {
      if (call.status !== 'connected') {
        call.status = 'connected';
        call.connectedAt = now;
        call.connectingDeadlineAt = undefined;
        const stateMsg: ServerMessage = {
          type: 's:voice_call_state',
          payload: {
            callId: call.callId,
            callerUid: call.callerUid,
            receiverUid: call.receiverUid,
            state: 'connected',
          },
        };
        return [
          ...expiredDeliveries,
          { targetUid: call.callerUid, message: stateMsg },
          { targetUid: call.receiverUid, message: stateMsg },
        ];
      }
      return expiredDeliveries;
    }

    if (state === 'failed') {
      this.removeCall(call);
      const customReason =
        typeof raw.reason === 'string' && raw.reason.trim()
          ? raw.reason.trim().slice(0, 140)
          : 'STUN / Network ချိတ်ဆက်မှု မအောင်မြင်ပါ';
      const endMsg: ServerMessage = {
        type: 's:voice_call_ended',
        payload: {
          callId: call.callId,
          callerUid: call.callerUid,
          receiverUid: call.receiverUid,
          endedBy: uid,
          state: 'failed',
          reason: customReason,
        },
      };
      return [
        ...expiredDeliveries,
        { targetUid: call.callerUid, message: endMsg },
        { targetUid: call.receiverUid, message: endMsg },
      ];
    }

    return expiredDeliveries;
  }

  public handleEnd(params: {
    authenticatedUid: string;
    payload: unknown;
    nowMs?: number;
  }): VoiceTargetedDelivery[] {
    const now = params.nowMs ?? Date.now();
    const expiredDeliveries = this.reconcileExpiredCalls(now);
    const uid = params.authenticatedUid;
    const raw = (params.payload && typeof params.payload === 'object' ? params.payload : {}) as Record<
      string,
      unknown
    >;

    if (!checkClaimedSender(uid, raw.senderUid)) {
      return [...expiredDeliveries, ...voiceError(uid, 'SENDER_MISMATCH', 'Sender UID မကိုက်ညီပါ။')];
    }

    const callId = typeof raw.callId === 'string' ? raw.callId.trim() : '';
    const call = callId ? this.calls.get(callId) : this.getCallForPlayer(uid);
    if (!call) {
      return expiredDeliveries;
    }

    if (uid !== call.callerUid && uid !== call.receiverUid) {
      return [
        ...expiredDeliveries,
        ...voiceError(uid, 'FORBIDDEN', 'အခြားသူ၏ Call ကို ပိတ်သိမ်းခွင့်မရှိပါ။', call.callId),
      ];
    }

    const wasRinging = call.status === 'ringing';
    this.removeCall(call);

    const endMsg: ServerMessage = {
      type: 's:voice_call_ended',
      payload: {
        callId: call.callId,
        callerUid: call.callerUid,
        receiverUid: call.receiverUid,
        endedBy: uid,
        state: wasRinging ? 'cancelled' : 'ended',
        reason: wasRinging
          ? 'ဖိတ်ခေါ်မှုကို ပယ်ဖျက်လိုက်ပါသည်'
          : 'Voice Call ပြီးဆုံးသွားပါသည်',
      },
    };

    return [
      ...expiredDeliveries,
      { targetUid: call.callerUid, message: endMsg },
      { targetUid: call.receiverUid, message: endMsg },
    ];
  }

  public handlePlayerDisconnect(uid: string): VoiceTargetedDelivery[] {
    const callId = this.playerToCallId.get(uid);
    if (!callId) return [];
    const call = this.calls.get(callId);
    if (!call) {
      this.playerToCallId.delete(uid);
      return [];
    }

    this.removeCall(call);
    const peerUid = call.callerUid === uid ? call.receiverUid : call.callerUid;
    const endMsg: ServerMessage = {
      type: 's:voice_call_ended',
      payload: {
        callId: call.callId,
        callerUid: call.callerUid,
        receiverUid: call.receiverUid,
        endedBy: uid,
        state: 'disconnected',
        reason: 'တစ်ဖက်ကစားသမား ချိတ်ဆက်မှု ပြတ်တောက်သွားသဖြင့် Call ပိတ်လိုက်ပါသည်',
      },
    };

    return [{ targetUid: peerUid, message: endMsg }];
  }
}
