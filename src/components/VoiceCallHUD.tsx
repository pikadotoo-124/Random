/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  Mic,
  MicOff,
  Phone,
  PhoneIncoming,
  PhoneOff,
  X,
} from 'lucide-react';
import { VoiceCallSnapshot } from '../game/voice/VoiceCallManager';
import { CharacterOutfitPreviewCanvas } from './ClothingPreviewCanvas';
import { UI_THEME } from './uiTheme';

interface VoiceCallHUDProps {
  snapshot: VoiceCallSnapshot;
  onAccept: () => void;
  onReject: () => void;
  onEndCall: () => void;
  onToggleMute: () => void;
  onDismissNotice: () => void;
}

function formatDuration(startedAt: number | null, nowMs: number): string {
  if (!startedAt) return '00:00';
  const totalSec = Math.max(0, Math.floor((nowMs - startedAt) / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const VoiceCallHUD: React.FC<VoiceCallHUDProps> = ({
  snapshot,
  onAccept,
  onReject,
  onEndCall,
  onToggleMute,
  onDismissNotice,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (snapshot.phase !== 'connected' || !snapshot.connectedAt) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [snapshot.phase, snapshot.connectedAt]);

  // Auto-hide completely when no call or notice is active
  if (snapshot.phase === 'idle') {
    return null;
  }

  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      className="fixed top-[108px] sm:top-[68px] left-1/2 -translate-x-1/2 sm:left-4 sm:translate-x-0 z-40 pointer-events-none w-[calc(100vw-1.25rem)] max-w-[336px] sm:w-auto sm:min-w-[290px] sm:max-w-[348px]"
      style={{
        paddingLeft: 'env(safe-area-inset-left)',
      }}
    >
      {/* 1. Incoming Call Popup */}
      {snapshot.phase === 'incoming_ringing' && snapshot.peer && (
        <div
          onTouchStart={stopProp}
          onPointerDown={stopProp}
          onMouseDown={stopProp}
          role="dialog"
          aria-label="အသံခေါ်ဆိုမှု ဝင်လာသည်"
          className={`pointer-events-auto ${UI_THEME.hudPill} p-3 border-emerald-500/45 shadow-2xl space-y-2.5`}
        >
          <div className="flex items-center gap-2.5">
            <div className="relative w-10 h-10 rounded-xl bg-[#27221b] border border-emerald-500/45 flex items-center justify-center shrink-0 overflow-hidden">
              <CharacterOutfitPreviewCanvas
                gender={snapshot.peer.gender}
                equipped={snapshot.peer.equippedClothing || {}}
                className="w-10 h-14 object-cover object-top scale-125 pointer-events-none"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                <PhoneIncoming size={12} className="shrink-0 animate-pulse" />
                <span>Private Voice Call</span>
                <span className="ml-auto font-mono text-[10px] text-amber-300 tabular-nums">
                  {snapshot.remainingSeconds}s
                </span>
              </div>
              <div className="text-sm font-bold text-white truncate">{snapshot.peer.name}</div>
              <div className="text-[11px] text-[#b7ad9d] truncate">
                သင့်ထံ အသံခေါ်ဆိုနေပါသည်
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onReject}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/45 text-rose-200 text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <PhoneOff size={14} />
              <span>ငြင်းပယ်မည်</span>
            </button>
            <button
              type="button"
              onClick={onAccept}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${UI_THEME.primaryGreenBtn}`}
            >
              <Phone size={14} />
              <span>လက်ခံမည်</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. Outgoing Ringing Panel */}
      {snapshot.phase === 'outgoing_ringing' && snapshot.peer && (
        <div
          onTouchStart={stopProp}
          onPointerDown={stopProp}
          onMouseDown={stopProp}
          className={`pointer-events-auto ${UI_THEME.hudPill} p-2.5 border-amber-500/45 shadow-2xl flex items-center gap-2.5`}
        >
          <div className="w-9 h-9 rounded-lg bg-[#27221b] border border-amber-500/40 flex items-center justify-center shrink-0 overflow-hidden">
            <CharacterOutfitPreviewCanvas
              gender={snapshot.peer.gender}
              equipped={snapshot.peer.equippedClothing || {}}
              className="w-9 h-12 object-cover object-top scale-125 pointer-events-none"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-white truncate">{snapshot.peer.name}</div>
            <div className="flex items-center gap-1.5 text-[11px] text-amber-300 tabular-nums">
              <Loader2 size={11} className="animate-spin shrink-0" />
              <span className="truncate">ခေါ်ဆိုနေသည်... ({snapshot.remainingSeconds}s)</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onEndCall}
            aria-label="ခေါ်ဆိုမှု ပယ်ဖျက်မည်"
            title="ပယ်ဖျက်မည်"
            className="min-w-[40px] min-h-[40px] px-2.5 rounded-xl bg-rose-950/75 hover:bg-rose-900/85 border border-rose-500/45 text-rose-200 text-[11px] font-bold flex items-center justify-center gap-1 transition active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <PhoneOff size={14} />
            <span className="hidden sm:inline">ပယ်ဖျက်</span>
          </button>
        </div>
      )}

      {/* 3. Active Call Panel (Connecting or Connected) */}
      {(snapshot.phase === 'connecting' || snapshot.phase === 'connected') && snapshot.peer && (
        <div
          onTouchStart={stopProp}
          onPointerDown={stopProp}
          onMouseDown={stopProp}
          className="pointer-events-auto space-y-1.5"
        >
          <div
            className={`${UI_THEME.hudPill} px-2.5 py-2 border-emerald-500/45 shadow-2xl flex items-center gap-2.5`}
          >
            <div className="relative w-9 h-9 rounded-lg bg-[#27221b] border border-[#4e4437] flex items-center justify-center shrink-0 overflow-hidden">
              <CharacterOutfitPreviewCanvas
                gender={snapshot.peer.gender}
                equipped={snapshot.peer.equippedClothing || {}}
                className="w-9 h-12 object-cover object-top scale-125 pointer-events-none"
              />
              <span
                className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border border-[#181511] ${
                  snapshot.phase === 'connected' ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
                }`}
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white truncate">{snapshot.peer.name}</div>
              <div className="flex items-center gap-1.5 text-[11px]">
                {snapshot.phase === 'connected' ? (
                  <>
                    <span className="text-emerald-300 font-semibold truncate">
                      {snapshot.isMuted ? 'Mic ပိတ်ထားသည်' : 'ချိတ်ဆက်ပြီး'}
                    </span>
                    <span className="text-[#9e9484] font-mono text-[10px] tabular-nums shrink-0">
                      • {formatDuration(snapshot.connectedAt, nowMs)}
                    </span>
                  </>
                ) : (
                  <span className="flex items-center gap-1 text-amber-300 font-semibold truncate">
                    <Loader2 size={10} className="animate-spin shrink-0" />
                    <span>ချိတ်ဆက်နေသည်...</span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onToggleMute}
                disabled={snapshot.micPermission !== 'granted'}
                aria-label={snapshot.isMuted ? 'Mic ဖွင့်မည်' : 'Mic ပိတ်မည်'}
                title={
                  snapshot.micPermission !== 'granted'
                    ? 'Microphone ခွင့်ပြုချက် မရှိပါ'
                    : snapshot.isMuted
                    ? 'Mic ပြန်ဖွင့်မည်'
                    : 'Mic ပိတ်မည်'
                }
                className={`w-9 h-9 rounded-xl border flex items-center justify-center transition ${
                  snapshot.micPermission !== 'granted'
                    ? 'bg-[#211d18] border-[#362f26] text-[#6d6458] cursor-not-allowed'
                    : snapshot.isMuted
                    ? 'bg-amber-950/75 border-amber-500/50 text-amber-300 hover:bg-amber-900/80 cursor-pointer active:scale-95'
                    : 'bg-[#27221b] border-[#4b4134] text-stone-100 hover:border-emerald-400/50 hover:text-white cursor-pointer active:scale-95'
                }`}
              >
                {snapshot.isMuted || snapshot.micPermission !== 'granted' ? (
                  <MicOff size={15} />
                ) : (
                  <Mic size={15} className="text-emerald-400" />
                )}
              </button>

              <button
                type="button"
                onClick={onEndCall}
                aria-label="ဖုန်းချမည်"
                title="Voice Call ပိတ်မည်"
                className="w-9 h-9 rounded-xl bg-rose-600/90 hover:bg-rose-500 border border-rose-400/40 text-white flex items-center justify-center transition active:scale-95 cursor-pointer"
              >
                <PhoneOff size={15} />
              </button>
            </div>
          </div>

          {snapshot.micError && (
            <div className="px-2.5 py-2 rounded-xl bg-[#241b12]/95 border border-amber-500/45 shadow-lg flex items-start gap-2 text-[11px] text-amber-200 leading-snug">
              <AlertTriangle size={13} className="text-amber-400 shrink-0 mt-0.5" />
              <span className="flex-1">{snapshot.micError}</span>
            </div>
          )}
        </div>
      )}

      {/* 4. Transient End / Rejection / Timeout / STUN Error Notice */}
      {snapshot.phase === 'ended' && snapshot.statusMessage && (
        <div
          onTouchStart={stopProp}
          onPointerDown={stopProp}
          onMouseDown={stopProp}
          className={`pointer-events-auto ${UI_THEME.hudPill} px-3 py-2 shadow-xl flex items-start gap-2 ${
            snapshot.isErrorNotice ? 'border-amber-500/50' : 'border-[#473e32]'
          }`}
        >
          <AlertTriangle
            size={14}
            className={`shrink-0 mt-0.5 ${
              snapshot.isErrorNotice ? 'text-amber-400' : 'text-stone-300'
            }`}
          />
          <div className="flex-1 min-w-0 text-[11px] text-stone-100 leading-snug">
            {snapshot.statusMessage}
          </div>
          <button
            type="button"
            onClick={onDismissNotice}
            aria-label="ပိတ်မည်"
            className="p-0.5 rounded-lg text-[#b7ad9d] hover:text-white cursor-pointer shrink-0"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </div>
  );
};
