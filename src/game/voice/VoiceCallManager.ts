/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EquippedClothingState } from '../types';
import { NetworkSystem } from '../systems/NetworkSystem';

export const FREE_STUN_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export type VoiceCallPhase =
  | 'idle'
  | 'outgoing_ringing'
  | 'incoming_ringing'
  | 'connecting'
  | 'connected'
  | 'ended';

export type MicPermissionStatus = 'prompt' | 'granted' | 'denied' | 'unavailable';

export interface VoicePeerSummary {
  uid: string;
  name: string;
  gender: 'male' | 'female';
  equippedClothing?: EquippedClothingState;
}

export interface VoiceCallSnapshot {
  phase: VoiceCallPhase;
  callId: string | null;
  role: 'caller' | 'receiver' | null;
  peer: VoicePeerSummary | null;
  isMuted: boolean;
  micPermission: MicPermissionStatus;
  micError: string | null;
  connectionLabel: string;
  statusMessage: string | null;
  isErrorNotice: boolean;
  expiresAt: number | null;
  remainingSeconds: number;
  connectedAt: number | null;
}

export function createIdleVoiceSnapshot(): VoiceCallSnapshot {
  return {
    phase: 'idle',
    callId: null,
    role: null,
    peer: null,
    isMuted: false,
    micPermission: 'prompt',
    micError: null,
    connectionLabel: '',
    statusMessage: null,
    isErrorNotice: false,
    expiresAt: null,
    remainingSeconds: 0,
    connectedAt: null,
  };
}

function classifyMicError(err: any): { status: MicPermissionStatus; message: string } {
  const name = String(err?.name || '');
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return {
      status: 'denied',
      message:
        'မိုက်ခရိုဖုန်း ခွင့်ပြုချက် ပိတ်ထားပါသည် — အသံပို့၍ မရပါ (တစ်ဖက်အသံကို နားထောင်နိုင်ပြီး ဂိမ်းကို ပုံမှန်ဆက်ကစားနိုင်ပါသည်)',
    };
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return {
      status: 'unavailable',
      message: 'မိုက်ခရိုဖုန်း စက်ပစ္စည်း ရှာမတွေ့ပါ — အသံပို့၍ မရပါ',
    };
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return {
      status: 'unavailable',
      message: 'မိုက်ခရိုဖုန်းကို အခြား App တစ်ခုက အသုံးပြုနေပါသည်',
    };
  }
  return {
    status: 'unavailable',
    message: 'မိုက်ခရိုဖုန်း ဖွင့်၍မရပါ (Browser/HTTPS ခွင့်ပြုချက် စစ်ဆေးပါ)',
  };
}

/**
 * Private two-player WebRTC P2P audio controller.
 * - Uses only Free STUN servers (no paid TURN service).
 * - Requests Browser Microphone permission lazily only after Accept.
 * - Never records audio or stores audio on any server.
 */
export class VoiceCallManager {
  private network: NetworkSystem;
  private snapshot: VoiceCallSnapshot = createIdleVoiceSnapshot();
  private listeners = new Set<(snap: VoiceCallSnapshot) => void>();
  private unsubNetwork: (() => void)[] = [];

  private pc: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private remoteAudioEl: HTMLAudioElement | null = null;

  private pendingOffer: { type: 'offer'; sdp: string } | null = null;
  private pendingRemoteIce: Array<{
    candidate: string;
    sdpMid?: string | null;
    sdpMLineIndex?: number | null;
    usernameFragment?: string | null;
  }> = [];
  private isPreparingMedia = false;
  private isCleaningUp = false;

  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private connectingWatchdogTimer: ReturnType<typeof setTimeout> | null = null;
  private iceDisconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private noticeTimer: ReturnType<typeof setTimeout> | null = null;

  private boundPageHide: (() => void) | null = null;

  constructor(network: NetworkSystem) {
    this.network = network;
    this.bindNetworkEvents();
    this.bindUnloadCleanup();
  }

  public getSnapshot(): VoiceCallSnapshot {
    return { ...this.snapshot };
  }

  public subscribe(listener: (snap: VoiceCallSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitSnapshot(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private updateSnapshot(patch: Partial<VoiceCallSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    this.emitSnapshot();
  }

  private bindUnloadCleanup(): void {
    if (typeof window === 'undefined') return;
    this.boundPageHide = () => {
      const activeCallId = this.snapshot.callId;
      if (
        activeCallId &&
        this.snapshot.phase !== 'idle' &&
        this.snapshot.phase !== 'ended'
      ) {
        this.network.endVoiceCall(activeCallId, 'Browser tab closed');
      }
      this.cleanupCallResources();
    };
    window.addEventListener('pagehide', this.boundPageHide);
    window.addEventListener('beforeunload', this.boundPageHide);
  }

  private bindNetworkEvents(): void {
    this.unsubNetwork.push(
      this.network.on('voice_invite_sent', (evt) => {
        const p = evt.payload;
        if (!p || !p.callId) return;
        this.clearNoticeTimer();
        this.updateSnapshot({
          phase: 'outgoing_ringing',
          callId: p.callId,
          role: 'caller',
          peer: {
            uid: p.receiverUid,
            name: p.receiverName || 'ကစားသမား',
            gender: p.receiverGender === 'female' ? 'female' : 'male',
            equippedClothing: p.receiverClothing,
          },
          isMuted: false,
          micPermission: 'prompt',
          micError: null,
          connectionLabel: 'ခေါ်ဆိုနေသည်...',
          statusMessage: null,
          isErrorNotice: false,
          expiresAt: p.expiresAt,
          remainingSeconds: Math.max(0, Math.ceil((p.expiresAt - Date.now()) / 1000)),
          connectedAt: null,
        });
        this.startCountdown(p.expiresAt);
      }),

      this.network.on('voice_incoming_call', (evt) => {
        const p = evt.payload;
        if (!p || !p.callId) return;
        // Guard against stray duplicate incoming events if already in an active call
        if (
          this.snapshot.phase !== 'idle' &&
          this.snapshot.phase !== 'ended' &&
          this.snapshot.callId !== p.callId
        ) {
          return;
        }
        this.clearNoticeTimer();
        this.updateSnapshot({
          phase: 'incoming_ringing',
          callId: p.callId,
          role: 'receiver',
          peer: {
            uid: p.callerUid,
            name: p.callerName || 'ကစားသမား',
            gender: p.callerGender === 'female' ? 'female' : 'male',
            equippedClothing: p.callerClothing,
          },
          isMuted: false,
          micPermission: 'prompt',
          micError: null,
          connectionLabel: 'အသံခေါ်ဆိုမှု ဝင်လာသည်',
          statusMessage: null,
          isErrorNotice: false,
          expiresAt: p.expiresAt,
          remainingSeconds: Math.max(0, Math.ceil((p.expiresAt - Date.now()) / 1000)),
          connectedAt: null,
        });
        this.startCountdown(p.expiresAt);
      }),

      this.network.on('voice_call_accepted', (evt) => {
        const p = evt.payload;
        if (!p || !p.callId || p.callId !== this.snapshot.callId) return;
        this.stopCountdown();
        this.updateSnapshot({
          phase: 'connecting',
          connectionLabel: 'အသံချိတ်ဆက်နေသည်...',
          expiresAt: null,
          remainingSeconds: 0,
        });
        if (this.snapshot.role === 'caller') {
          void this.startCallerWebRTC(p.callId, p.receiverUid);
        } else if (this.snapshot.role === 'receiver' && !this.pc && !this.isPreparingMedia) {
          void this.startReceiverWebRTC(p.callId, p.callerUid);
        }
      }),

      this.network.on('voice_call_rejected', (evt) => {
        const p = evt.payload;
        if (!p || (this.snapshot.callId && p.callId !== this.snapshot.callId)) return;
        this.finishWithNotice(
          p.reason || 'တစ်ဖက်က Voice Call ကို ငြင်းပယ်လိုက်ပါသည်',
          true
        );
      }),

      this.network.on('voice_signal', (evt) => {
        const p = evt.payload;
        if (!p || !p.callId || p.callId !== this.snapshot.callId) return;
        if (!this.snapshot.peer || p.fromUid !== this.snapshot.peer.uid) return;
        void this.handleIncomingSignal(p);
      }),

      this.network.on('voice_call_state', (evt) => {
        const p = evt.payload;
        if (!p || p.callId !== this.snapshot.callId) return;
        if (p.state === 'connected' && this.snapshot.phase === 'connecting') {
          this.clearConnectingWatchdog();
          this.updateSnapshot({
            phase: 'connected',
            connectionLabel: 'ချိတ်ဆက်ပြီး (အသံပြောနိုင်ပါပြီ)',
            connectedAt: this.snapshot.connectedAt || Date.now(),
          });
        }
      }),

      this.network.on('voice_call_ended', (evt) => {
        const p = evt.payload;
        if (!p || (this.snapshot.callId && p.callId !== this.snapshot.callId)) return;
        const isErr = p.state === 'failed' || p.state === 'expired' || p.state === 'disconnected';
        this.finishWithNotice(p.reason || 'Voice Call ပြီးဆုံးသွားပါသည်', isErr);
      }),

      this.network.on('voice_error', (evt) => {
        const p = evt.payload;
        if (!p) return;
        if (p.callId && this.snapshot.callId && p.callId !== this.snapshot.callId) return;
        const msg = p.message || 'Voice Call လုပ်ဆောင်၍ မရပါ';
        if (
          this.snapshot.phase === 'outgoing_ringing' ||
          this.snapshot.phase === 'incoming_ringing' ||
          this.snapshot.phase === 'connecting'
        ) {
          this.finishWithNotice(msg, true);
        } else if (this.snapshot.phase === 'idle' || this.snapshot.phase === 'ended') {
          this.showTransientNotice(msg, true);
        } else {
          this.updateSnapshot({ statusMessage: msg, isErrorNotice: true });
        }
      }),

      this.network.on('status_changed', (evt) => {
        const st = evt.payload?.status || evt.payload;
        if (
          st !== 'connected' &&
          this.snapshot.phase !== 'idle' &&
          this.snapshot.phase !== 'ended'
        ) {
          this.finishWithNotice('ဆာဗာ ချိတ်ဆက်မှု ပြတ်တောက်သွားသဖြင့် Voice Call ပိတ်လိုက်ပါသည်', true);
        }
      })
    );
  }

  public invitePlayer(peer: VoicePeerSummary): boolean {
    if (this.snapshot.phase !== 'idle' && this.snapshot.phase !== 'ended') {
      return false;
    }
    this.unlockAudioPlaybackElement();
    this.clearNoticeTimer();
    return this.network.sendVoiceInvite(peer.uid);
  }

  public acceptIncomingCall(): void {
    if (this.snapshot.phase !== 'incoming_ringing' || !this.snapshot.callId || !this.snapshot.peer) {
      return;
    }
    const callId = this.snapshot.callId;
    const callerUid = this.snapshot.peer.uid;
    this.unlockAudioPlaybackElement();
    this.stopCountdown();
    this.updateSnapshot({
      phase: 'connecting',
      connectionLabel: 'အသံချိတ်ဆက်နေသည်...',
      expiresAt: null,
      remainingSeconds: 0,
    });
    this.network.acceptVoiceCall(callId);
    void this.startReceiverWebRTC(callId, callerUid);
  }

  public rejectIncomingCall(): void {
    if (this.snapshot.phase !== 'incoming_ringing' || !this.snapshot.callId) return;
    const callId = this.snapshot.callId;
    this.network.rejectVoiceCall(callId);
    this.cleanupCallResources();
    this.snapshot = createIdleVoiceSnapshot();
    this.emitSnapshot();
  }

  public endCurrentCall(): void {
    const callId = this.snapshot.callId;
    if (callId && this.snapshot.phase !== 'idle' && this.snapshot.phase !== 'ended') {
      this.network.endVoiceCall(callId);
    }
    this.cleanupCallResources();
    this.snapshot = createIdleVoiceSnapshot();
    this.emitSnapshot();
  }

  public toggleMute(): void {
    if (this.snapshot.phase !== 'connecting' && this.snapshot.phase !== 'connected') return;
    if (!this.localStream || this.localStream.getAudioTracks().length === 0) {
      return;
    }
    const nextMuted = !this.snapshot.isMuted;
    for (const track of this.localStream.getAudioTracks()) {
      track.enabled = !nextMuted;
    }
    this.updateSnapshot({ isMuted: nextMuted });
  }

  public dismissNotice(): void {
    this.clearNoticeTimer();
    if (this.snapshot.phase === 'ended') {
      this.snapshot = createIdleVoiceSnapshot();
      this.emitSnapshot();
    } else if (this.snapshot.statusMessage) {
      this.updateSnapshot({ statusMessage: null, isErrorNotice: false });
    }
  }

  private unlockAudioPlaybackElement(): void {
    if (typeof document === 'undefined') return;
    try {
      const el = this.ensureRemoteAudioElement();
      if (el) {
        el.muted = false;
        el.volume = 1.0;
      }
    } catch {
      // Ignore audio element unlock quirks
    }
  }

  private ensureRemoteAudioElement(): HTMLAudioElement | null {
    if (typeof document === 'undefined') return null;
    if (!this.remoteAudioEl) {
      const audio = document.createElement('audio');
      audio.autoplay = true;
      audio.setAttribute('playsinline', 'true');
      audio.style.display = 'none';
      document.body.appendChild(audio);
      this.remoteAudioEl = audio;
    }
    return this.remoteAudioEl;
  }

  private async acquireMicrophone(): Promise<MediaStream | null> {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      this.updateSnapshot({
        micPermission: 'unavailable',
        micError: 'ဤ Browser တွင် Microphone API အသုံးပြု၍မရပါ (HTTPS လိုအပ်နိုင်သည်)',
        isMuted: true,
      });
      return null;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      this.updateSnapshot({
        micPermission: 'granted',
        micError: null,
        isMuted: false,
      });
      return stream;
    } catch (err) {
      const classified = classifyMicError(err);
      this.updateSnapshot({
        micPermission: classified.status,
        micError: classified.message,
        isMuted: true,
      });
      return null;
    }
  }

  private createPeerConnection(callId: string, targetUid: string): RTCPeerConnection | null {
    if (typeof RTCPeerConnection === 'undefined') {
      this.network.sendVoiceConnectionState(
        callId,
        'failed',
        'ဤ Browser သည် WebRTC Voice Call ကို မထောက်ပံ့ပါ'
      );
      this.finishWithNotice('ဤ Browser သည် WebRTC Voice Call ကို မထောက်ပံ့ပါ', true);
      return null;
    }

    const pc = new RTCPeerConnection({
      iceServers: FREE_STUN_ICE_SERVERS,
    });
    this.pc = pc;

    pc.onicecandidate = (event) => {
      if (!event.candidate || this.snapshot.callId !== callId) return;
      const serialized =
        typeof event.candidate.toJSON === 'function'
          ? event.candidate.toJSON()
          : {
              candidate: event.candidate.candidate,
              sdpMid: event.candidate.sdpMid,
              sdpMLineIndex: event.candidate.sdpMLineIndex,
              usernameFragment: event.candidate.usernameFragment,
            };
      if (!serialized.candidate) return;
      this.network.sendVoiceSignal({
        callId,
        targetUid,
        signalType: 'ice',
        candidate: {
          candidate: serialized.candidate,
          sdpMid: serialized.sdpMid ?? null,
          sdpMLineIndex: serialized.sdpMLineIndex ?? null,
          usernameFragment: serialized.usernameFragment ?? null,
        },
      });
    };

    pc.ontrack = (event) => {
      if (this.snapshot.callId !== callId) return;
      const stream =
        event.streams && event.streams[0] ? event.streams[0] : new MediaStream([event.track]);
      this.remoteStream = stream;
      const audioEl = this.ensureRemoteAudioElement();
      if (audioEl) {
        audioEl.srcObject = stream;
        void audioEl.play().catch(() => {
          // Autoplay block fallback — audio element remains attached
        });
      }
    };

    const handleStateCheck = () => {
      if (this.isCleaningUp || this.snapshot.callId !== callId || !this.pc) return;
      const connState = this.pc.connectionState;
      const iceState = this.pc.iceConnectionState;

      if (connState === 'connected' || iceState === 'connected' || iceState === 'completed') {
        this.clearIceDisconnectTimer();
        this.clearConnectingWatchdog();
        if (this.snapshot.phase !== 'connected') {
          this.updateSnapshot({
            phase: 'connected',
            connectionLabel: 'ချိတ်ဆက်ပြီး (အသံပြောနိုင်ပါပြီ)',
            connectedAt: this.snapshot.connectedAt || Date.now(),
          });
          this.network.sendVoiceConnectionState(callId, 'connected');
        }
        return;
      }

      if (connState === 'failed' || iceState === 'failed') {
        this.clearIceDisconnectTimer();
        this.clearConnectingWatchdog();
        const stunFailMsg =
          'STUN ဖြင့် တိုက်ရိုက်ချိတ်ဆက်၍ မရပါ — Network / Firewall ကန့်သတ်ချက်ကြောင့် ဖြစ်နိုင်ပါသည် (TURN Server မပါဝင်သေးပါ)';
        this.network.sendVoiceConnectionState(callId, 'failed', stunFailMsg);
        this.finishWithNotice(stunFailMsg, true);
        return;
      }

      if (connState === 'disconnected' || iceState === 'disconnected') {
        if (!this.iceDisconnectTimer) {
          this.iceDisconnectTimer = setTimeout(() => {
            this.iceDisconnectTimer = null;
            if (!this.pc || this.snapshot.callId !== callId) return;
            const cState = this.pc.connectionState;
            const iState = this.pc.iceConnectionState;
            if (cState === 'disconnected' || cState === 'failed' || iState === 'disconnected' || iState === 'failed') {
              const dropMsg = 'အသံချိတ်ဆက်မှု ပြတ်တောက်သွားပါသည်';
              this.network.sendVoiceConnectionState(callId, 'failed', dropMsg);
              this.finishWithNotice(dropMsg, true);
            }
          }, 5000);
        }
      }
    };

    pc.onconnectionstatechange = handleStateCheck;
    pc.oniceconnectionstatechange = handleStateCheck;

    this.startConnectingWatchdog(callId);
    return pc;
  }

  private async startCallerWebRTC(callId: string, receiverUid: string): Promise<void> {
    if (this.isPreparingMedia || this.snapshot.callId !== callId) return;
    this.isPreparingMedia = true;
    try {
      const stream = await this.acquireMicrophone();
      if (this.snapshot.callId !== callId || this.snapshot.phase !== 'connecting') {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }
      this.localStream = stream;

      const pc = this.createPeerConnection(callId, receiverUid);
      if (!pc) return;

      if (stream && stream.getAudioTracks().length > 0) {
        for (const track of stream.getAudioTracks()) {
          pc.addTrack(track, stream);
        }
      } else {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }

      const offer = await pc.createOffer();
      if (this.snapshot.callId !== callId || !this.pc) return;
      await pc.setLocalDescription(offer);
      if (!offer.sdp) return;

      this.network.sendVoiceSignal({
        callId,
        targetUid: receiverUid,
        signalType: 'offer',
        sdp: {
          type: 'offer',
          sdp: offer.sdp,
        },
      });
    } catch (err) {
      console.warn('[VoiceCallManager] Caller setup failed:', err);
      this.network.sendVoiceConnectionState(callId, 'failed', 'WebRTC Offer စတင်၍ မရပါ');
      this.finishWithNotice('WebRTC ချိတ်ဆက်မှု စတင်၍ မရပါ', true);
    } finally {
      this.isPreparingMedia = false;
    }
  }

  private async startReceiverWebRTC(callId: string, callerUid: string): Promise<void> {
    if (this.isPreparingMedia || this.snapshot.callId !== callId) return;
    this.isPreparingMedia = true;
    try {
      const stream = await this.acquireMicrophone();
      if (this.snapshot.callId !== callId || this.snapshot.phase !== 'connecting') {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }
      this.localStream = stream;

      const pc = this.createPeerConnection(callId, callerUid);
      if (!pc) return;

      if (stream && stream.getAudioTracks().length > 0) {
        for (const track of stream.getAudioTracks()) {
          pc.addTrack(track, stream);
        }
      } else {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }

      if (this.pendingOffer) {
        const queuedOffer = this.pendingOffer;
        this.pendingOffer = null;
        await this.applyOfferAndReply(callId, callerUid, queuedOffer);
      }
    } catch (err) {
      console.warn('[VoiceCallManager] Receiver setup failed:', err);
      this.network.sendVoiceConnectionState(callId, 'failed', 'WebRTC Answer ချိတ်ဆက်၍ မရပါ');
      this.finishWithNotice('WebRTC ချိတ်ဆက်မှု စတင်၍ မရပါ', true);
    } finally {
      this.isPreparingMedia = false;
    }
  }

  private async applyOfferAndReply(
    callId: string,
    callerUid: string,
    offer: { type: 'offer'; sdp: string }
  ): Promise<void> {
    if (!this.pc || this.snapshot.callId !== callId) return;
    await this.pc.setRemoteDescription(offer);
    await this.flushPendingRemoteIce();
    const answer = await this.pc.createAnswer();
    if (!this.pc || this.snapshot.callId !== callId || !answer.sdp) return;
    await this.pc.setLocalDescription(answer);
    this.network.sendVoiceSignal({
      callId,
      targetUid: callerUid,
      signalType: 'answer',
      sdp: {
        type: 'answer',
        sdp: answer.sdp,
      },
    });
  }

  private async handleIncomingSignal(payload: any): Promise<void> {
    const { callId, fromUid, signalType, sdp, candidate } = payload;
    if (signalType === 'offer' && sdp?.type === 'offer' && typeof sdp.sdp === 'string') {
      if (!this.pc) {
        this.pendingOffer = { type: 'offer', sdp: sdp.sdp };
        return;
      }
      await this.applyOfferAndReply(callId, fromUid, { type: 'offer', sdp: sdp.sdp });
      return;
    }

    if (signalType === 'answer' && sdp?.type === 'answer' && typeof sdp.sdp === 'string') {
      if (!this.pc) return;
      await this.pc.setRemoteDescription({ type: 'answer', sdp: sdp.sdp });
      await this.flushPendingRemoteIce();
      return;
    }

    if (signalType === 'ice' && candidate && typeof candidate.candidate === 'string') {
      if (!this.pc || !this.pc.remoteDescription) {
        this.pendingRemoteIce.push(candidate);
        return;
      }
      try {
        await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale ICE candidates
      }
    }
  }

  private async flushPendingRemoteIce(): Promise<void> {
    if (!this.pc || !this.pc.remoteDescription || this.pendingRemoteIce.length === 0) return;
    const queued = [...this.pendingRemoteIce];
    this.pendingRemoteIce = [];
    for (const c of queued) {
      try {
        await this.pc.addIceCandidate(new RTCIceCandidate(c));
      } catch {
        // Ignore invalid ICE candidate
      }
    }
  }

  private startCountdown(expiresAt: number): void {
    this.stopCountdown();
    this.countdownTimer = setInterval(() => {
      const rem = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      if (rem !== this.snapshot.remainingSeconds) {
        this.updateSnapshot({ remainingSeconds: rem });
      }
      if (rem <= 0) {
        this.stopCountdown();
      }
    }, 400);
  }

  private stopCountdown(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
  }

  private startConnectingWatchdog(callId: string): void {
    this.clearConnectingWatchdog();
    this.connectingWatchdogTimer = setTimeout(() => {
      this.connectingWatchdogTimer = null;
      if (this.snapshot.callId === callId && this.snapshot.phase === 'connecting') {
        const msg =
          'STUN ဖြင့် ချိတ်ဆက်ချိန် ကျော်လွန်သွားပါသည် — Network / Firewall ကြောင့် P2P မအောင်မြင်ပါ';
        this.network.sendVoiceConnectionState(callId, 'failed', msg);
        this.finishWithNotice(msg, true);
      }
    }, 22_000);
  }

  private clearConnectingWatchdog(): void {
    if (this.connectingWatchdogTimer) {
      clearTimeout(this.connectingWatchdogTimer);
      this.connectingWatchdogTimer = null;
    }
  }

  private clearIceDisconnectTimer(): void {
    if (this.iceDisconnectTimer) {
      clearTimeout(this.iceDisconnectTimer);
      this.iceDisconnectTimer = null;
    }
  }

  private clearNoticeTimer(): void {
    if (this.noticeTimer) {
      clearTimeout(this.noticeTimer);
      this.noticeTimer = null;
    }
  }

  private showTransientNotice(message: string, isError: boolean): void {
    this.clearNoticeTimer();
    this.snapshot = {
      ...createIdleVoiceSnapshot(),
      phase: 'ended',
      statusMessage: message,
      isErrorNotice: isError,
    };
    this.emitSnapshot();
    this.noticeTimer = setTimeout(() => {
      this.noticeTimer = null;
      if (this.snapshot.phase === 'ended') {
        this.snapshot = createIdleVoiceSnapshot();
        this.emitSnapshot();
      }
    }, 5000);
  }

  private finishWithNotice(message: string, isError: boolean): void {
    const prevPeer = this.snapshot.peer;
    this.cleanupCallResources();
    this.clearNoticeTimer();
    this.snapshot = {
      ...createIdleVoiceSnapshot(),
      phase: 'ended',
      peer: prevPeer,
      statusMessage: message,
      isErrorNotice: isError,
    };
    this.emitSnapshot();
    this.noticeTimer = setTimeout(() => {
      this.noticeTimer = null;
      if (this.snapshot.phase === 'ended') {
        this.snapshot = createIdleVoiceSnapshot();
        this.emitSnapshot();
      }
    }, 5000);
  }

  public cleanupCallResources(): void {
    this.isCleaningUp = true;
    try {
      this.stopCountdown();
      this.clearConnectingWatchdog();
      this.clearIceDisconnectTimer();
      this.pendingOffer = null;
      this.pendingRemoteIce = [];

      if (this.localStream) {
        for (const track of this.localStream.getTracks()) {
          try {
            track.stop();
          } catch {}
        }
        this.localStream = null;
      }

      if (this.remoteStream) {
        for (const track of this.remoteStream.getTracks()) {
          try {
            track.stop();
          } catch {}
        }
        this.remoteStream = null;
      }

      if (this.pc) {
        this.pc.onicecandidate = null;
        this.pc.ontrack = null;
        this.pc.onconnectionstatechange = null;
        this.pc.oniceconnectionstatechange = null;
        try {
          this.pc.close();
        } catch {}
        this.pc = null;
      }

      if (this.remoteAudioEl) {
        try {
          this.remoteAudioEl.pause();
          this.remoteAudioEl.srcObject = null;
          this.remoteAudioEl.remove();
        } catch {}
        this.remoteAudioEl = null;
      }
    } finally {
      this.isCleaningUp = false;
    }
  }

  public destroy(): void {
    const activeCallId = this.snapshot.callId;
    if (activeCallId && this.snapshot.phase !== 'idle' && this.snapshot.phase !== 'ended') {
      this.network.endVoiceCall(activeCallId, 'Session closed');
    }
    this.clearNoticeTimer();
    this.cleanupCallResources();
    for (const unsub of this.unsubNetwork) {
      unsub();
    }
    this.unsubNetwork = [];
    if (this.boundPageHide && typeof window !== 'undefined') {
      window.removeEventListener('pagehide', this.boundPageHide);
      window.removeEventListener('beforeunload', this.boundPageHide);
      this.boundPageHide = null;
    }
    this.listeners.clear();
    this.snapshot = createIdleVoiceSnapshot();
  }
}
