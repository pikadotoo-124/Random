/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ConnectionStatus } from '../multiplayer/types';
import { RemotePlayer } from '../systems/NetworkSystem';
import { PublicPlayerProfile } from '../types';
import { VoiceCallPhase } from './VoiceCallManager';

export interface PublicProfileVoiceCallState {
  shouldShowButton: boolean;
  isTargetOnline: boolean;
  isTargetBusy: boolean;
  isSelfBusy: boolean;
  canStartVoiceCall: boolean;
  buttonLabel: string;
  statusBadge: 'online' | 'busy' | 'offline';
  disabledReason: string | null;
}

export interface OnlinePlayerListDisplayState {
  isConnected: boolean;
  players: RemotePlayer[];
  emptyMessage: string | null;
}

/**
 * Resolves verified Online/Offline/Busy/Self-guard Voice Call button state
 * for PublicPlayerProfileModal without guessing client-only presence.
 */
export function resolvePublicProfileVoiceCallState(params: {
  currentUserId?: string | null;
  targetUserId: string;
  connectionStatus: ConnectionStatus;
  isTargetInLivePresence: boolean;
  publicProfile: PublicPlayerProfile | null;
  voiceCallPhase: VoiceCallPhase;
}): PublicProfileVoiceCallState {
  const cleanSelf = (params.currentUserId || '').trim();
  const cleanTarget = (params.targetUserId || '').trim();
  const isSelfProfile = Boolean(cleanSelf && cleanTarget && cleanSelf === cleanTarget);

  if (isSelfProfile || !cleanTarget) {
    return {
      shouldShowButton: false,
      isTargetOnline: params.connectionStatus === 'connected',
      isTargetBusy: false,
      isSelfBusy: false,
      canStartVoiceCall: false,
      buttonLabel: 'Voice Call',
      statusBadge: params.connectionStatus === 'connected' ? 'online' : 'offline',
      disabledReason: null,
    };
  }

  const isConnected = params.connectionStatus === 'connected';
  // Strictly derive online state from verified WS presence and server PublicPlayerProfile DTO.
  const isTargetOnline = !isConnected
    ? false
    : params.publicProfile
    ? Boolean(params.publicProfile.isOnline && params.isTargetInLivePresence)
    : Boolean(params.isTargetInLivePresence);

  const isTargetBusy = Boolean(isTargetOnline && params.publicProfile?.isInVoiceCall);
  const isTargetCallsDisabled = Boolean(
    isTargetOnline && params.publicProfile?.acceptsVoiceCalls === false
  );
  const isSelfBusy = params.voiceCallPhase !== 'idle' && params.voiceCallPhase !== 'ended';

  let disabledReason: string | null = null;
  if (!isConnected) {
    disabledReason = 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှ ခေါ်ဆိုနိုင်ပါမည်';
  } else if (!isTargetOnline) {
    disabledReason = 'ဤကစားသမား Offline ဖြစ်နေသောကြောင့် Call ခေါ်၍မရပါ';
  } else if (isTargetCallsDisabled) {
    disabledReason = 'Calls Disabled — ဤကစားသမားသည် Voice Call လက်ခံမှု ပိတ်ထားပါသည်';
  } else if (isTargetBusy) {
    disabledReason = 'Busy — ဤကစားသမားသည် အခြား Voice Call တစ်ခုတွင် ရှိနေပါသည်';
  } else if (isSelfBusy) {
    disabledReason = 'Busy — သင်သည် လက်ရှိ Voice Call တစ်ခုတွင် ရှိနေပါသည်';
  }

  const statusBadge: 'online' | 'busy' | 'offline' = !isTargetOnline
    ? 'offline'
    : isTargetBusy
    ? 'busy'
    : 'online';

  return {
    shouldShowButton: true,
    isTargetOnline,
    isTargetBusy,
    isSelfBusy,
    canStartVoiceCall: Boolean(
      isTargetOnline && !isTargetCallsDisabled && !isTargetBusy && !isSelfBusy
    ),
    buttonLabel: isTargetCallsDisabled ? 'Calls Disabled' : 'Voice Call',
    statusBadge,
    disabledReason,
  };
}

/**
 * Resolves the verified Online Players list displayed in UI from NetworkSystem presence.
 */
export function getOnlinePlayerListDisplayState(params: {
  connectionStatus: ConnectionStatus;
  onlinePlayers: readonly RemotePlayer[];
  currentUserId?: string | null;
}): OnlinePlayerListDisplayState {
  const isConnected = params.connectionStatus === 'connected';
  const cleanSelf = (params.currentUserId || '').trim();
  const players = params.onlinePlayers.filter((p) => p && p.id && p.id !== cleanSelf);

  if (!isConnected) {
    return {
      isConnected: false,
      players: [],
      emptyMessage: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားခြင်း မရှိသေးပါ',
    };
  }

  if (players.length === 0) {
    return {
      isConnected: true,
      players: [],
      emptyMessage: 'လက်ရှိ Online Player မရှိသေးပါ',
    };
  }

  return {
    isConnected: true,
    players,
    emptyMessage: null,
  };
}
