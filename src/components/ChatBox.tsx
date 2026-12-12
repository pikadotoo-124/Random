/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { MessageSquare, Phone, Send, User, Users, X } from 'lucide-react';
import { ChatMessage, ConnectionStatus, OwnerPlayerActivityRecord } from '../game/multiplayer/types';
import {
  buildOwnerOfflineActivityRecords,
  formatPlayerLastSeenLabel,
} from '../game/multiplayer/playerActivity';
import { RemotePlayer } from '../game/systems/NetworkSystem';
import { EquippedClothingState, TitleDefinition } from '../game/types';
import { getOnlinePlayerListDisplayState } from '../game/voice/voiceCallUiState';
import { CharacterOutfitPreviewCanvas } from './ClothingPreviewCanvas';
import { UI_THEME } from './uiTheme';

interface ChatBoxProps {
  isOpen: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  currentUserId: string;
  onSendMessage: (text: string) => void;
  onlineCount: number;
  maxPlayers: number;
  onlinePlayers?: RemotePlayer[];
  connectionStatus?: ConnectionStatus;
  canInitiateVoiceCall?: boolean;
  isVerifiedOwner?: boolean;
  ownerPlayerActivity?: OwnerPlayerActivityRecord[];
  onOpenPlayerProfile?: (target: {
    targetId: string;
    name: string;
    gender?: 'male' | 'female';
    equippedClothing?: EquippedClothingState;
    equippedTitle?: TitleDefinition | null;
  }) => void;
  onStartVoiceCall?: (peer: RemotePlayer) => void;
}

export const ChatBox: React.FC<ChatBoxProps> = ({
  isOpen,
  onClose,
  messages,
  currentUserId,
  onSendMessage,
  onlineCount,
  maxPlayers,
  onlinePlayers = [],
  connectionStatus = 'connected',
  canInitiateVoiceCall = true,
  isVerifiedOwner = false,
  ownerPlayerActivity = [],
  onOpenPlayerProfile,
  onStartVoiceCall,
}) => {
  const [inputText, setInputText] = useState('');
  const [activeTab, setActiveTab] = useState<'chat' | 'online'>('chat');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const onlineListState = useMemo(
    () =>
      getOnlinePlayerListDisplayState({
        connectionStatus,
        onlinePlayers,
        currentUserId,
      }),
    [connectionStatus, onlinePlayers, currentUserId]
  );

  const ownerOfflinePlayers = useMemo(() => {
    if (!isVerifiedOwner) return [];
    return buildOwnerOfflineActivityRecords({
      activityRecords: ownerPlayerActivity,
      onlinePlayers,
      currentUserId,
    });
  }, [isVerifiedOwner, ownerPlayerActivity, onlinePlayers, currentUserId]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'online' || !isVerifiedOwner) return;
    setNowMs(Date.now());
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, [isOpen, activeTab, isVerifiedOwner]);

  useEffect(() => {
    if (isOpen && activeTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [messages, isOpen, activeTab]);

  if (!isOpen) {
    return null;
  }

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputText.trim();
    if (!clean) return;
    onSendMessage(clean);
    setInputText('');
  };

  return (
    <div
      onTouchStart={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed top-16 right-3 sm:right-5 z-40 pointer-events-auto select-none font-sans"
    >
      <div className="rc-panel-enter w-[calc(100vw-1.5rem)] max-w-sm h-80 max-h-[calc(100dvh-5.5rem)] bg-[#1b1814]/96 backdrop-blur-md border border-[#4a4134] rounded-2xl shadow-2xl shadow-black/70 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-3.5 py-2.5 bg-gradient-to-b from-[#27221b] to-[#1e1a15] border-b border-[#3a3329] text-xs shrink-0 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <MessageSquare size={14} />
            </div>
            <span className="font-bold text-white leading-snug truncate">မြို့တွင်းစကားပြောခန်း</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab((prev) => (prev === 'online' ? 'chat' : 'online'))}
              aria-label="အွန်လိုင်းကစားသမားများ ကြည့်မည်"
              title="Online Players နှင့် Voice Call ကြည့်ရှုရန်"
              className={`inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-md border font-mono font-bold transition cursor-pointer whitespace-nowrap ${
                activeTab === 'online'
                  ? 'bg-emerald-600/30 border-emerald-400/60 text-emerald-200'
                  : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25'
              }`}
            >
              <Users size={11} className="shrink-0" />
              <span>{onlineCount}/{maxPlayers}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="စကားပြောခန်း ပိတ်မည်"
              title="ပိတ်မည် [Esc / T]"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#b7ad9d] hover:text-white hover:bg-[#342d24] transition cursor-pointer shrink-0"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Sub-Tabs (Chat vs Online Players) */}
        <div className="grid grid-cols-2 border-b border-[#322b22] bg-[#16130f] text-[11px] font-bold shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`py-2 px-2.5 flex items-center justify-center gap-1.5 border-b-2 transition cursor-pointer ${
              activeTab === 'chat'
                ? 'border-amber-400 text-amber-200 bg-[#1e1a15]'
                : 'border-transparent text-[#9e9484] hover:text-stone-200'
            }`}
          >
            <MessageSquare size={12} />
            <span>စကားပြောခန်း</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('online')}
            className={`py-2 px-2.5 flex items-center justify-center gap-1.5 border-b-2 transition cursor-pointer ${
              activeTab === 'online'
                ? 'border-emerald-400 text-emerald-200 bg-[#1e1a15]'
                : 'border-transparent text-[#9e9484] hover:text-stone-200'
            }`}
          >
            <Phone size={12} />
            <span>Online ({onlineListState.players.length})</span>
          </button>
        </div>

        {activeTab === 'online' ? (
          <div className="flex-1 p-3 overflow-y-auto space-y-2 text-xs">
            {onlineListState.emptyMessage && (!isVerifiedOwner || ownerOfflinePlayers.length === 0) ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-1.5">
                <div className="w-9 h-9 rounded-xl bg-[#241f19] border border-[#3a3126] flex items-center justify-center text-[#9e9484]">
                  <Users size={16} />
                </div>
                <div className="text-xs font-bold text-stone-200">
                  {onlineListState.emptyMessage}
                </div>
                <p className="text-[11px] text-[#8f8576] leading-relaxed">
                  အခြားကစားသမား အွန်လိုင်းဝင်လာသည့်အခါ Profile ဖွင့်၍ Voice Call ခေါ်ဆိုနိုင်ပါမည်။
                </p>
              </div>
            ) : (
              <>
                {onlineListState.players.map((peer) => {
                  const callsDisabled = peer.acceptsVoiceCalls === false;
                  const peerBusy = Boolean(peer.isInVoiceCall);
                  const canCallPeer = canInitiateVoiceCall && !callsDisabled && !peerBusy;

                  return (
                    <div
                      key={peer.id}
                      className="flex items-center gap-2.5 p-2 rounded-xl bg-[#14120f]/85 border border-[#2f2820]"
                    >
                      <div className="relative w-9 h-9 rounded-lg bg-[#27221b] border border-[#4a3f32] flex items-center justify-center shrink-0 overflow-hidden">
                        <CharacterOutfitPreviewCanvas
                          gender={peer.gender}
                          equipped={peer.equippedClothing || {}}
                          className="w-9 h-12 object-cover object-top scale-125 pointer-events-none"
                        />
                        <span
                          className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border border-[#14120f] ${
                            peerBusy ? 'bg-amber-400' : 'bg-emerald-400'
                          }`}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-white truncate">{peer.name}</div>
                        <div
                          className={`text-[10px] font-medium ${
                            peerBusy
                              ? 'text-amber-300'
                              : callsDisabled
                              ? 'text-stone-400'
                              : 'text-emerald-300'
                          }`}
                        >
                          {peerBusy
                            ? isVerifiedOwner
                              ? 'Busy (In Call) · Online now'
                              : 'Busy (In Call)'
                            : callsDisabled
                            ? isVerifiedOwner
                              ? 'Online now · Calls Disabled'
                              : 'Online · Calls Disabled'
                            : isVerifiedOwner
                            ? 'Online now'
                            : 'Online'}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {onOpenPlayerProfile && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPlayerProfile({
                                targetId: peer.id,
                                name: peer.name,
                                gender: peer.gender,
                                equippedClothing: peer.equippedClothing,
                                equippedTitle: peer.equippedTitle ?? null,
                              })
                            }
                            aria-label={`${peer.name} ပရိုဖိုင်`}
                            title="Public Profile ကြည့်မည်"
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#27221b] border border-[#453c30] hover:border-amber-400/50 text-[11px] font-semibold text-stone-200 hover:text-white inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
                          >
                            <User size={12} />
                            <span>Profile</span>
                          </button>
                        )}

                        {onStartVoiceCall && (
                          <button
                            type="button"
                            disabled={!canCallPeer}
                            onClick={() => onStartVoiceCall(peer)}
                            aria-label={`${peer.name} ${callsDisabled ? 'Calls Disabled' : 'Voice Call'}`}
                            title={
                              callsDisabled
                                ? 'ဤကစားသမားသည် Voice Call လက်ခံမှု ပိတ်ထားပါသည်'
                                : peerBusy
                                ? 'ဤကစားသမားသည် အခြား Call တစ်ခုတွင် ရှိနေပါသည်'
                                : canInitiateVoiceCall
                                ? 'Voice Call ခေါ်ဆိုမည်'
                                : 'လက်ရှိ Voice Call တစ်ခု ပြောဆိုနေပါသည်'
                            }
                            className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap ${
                              canCallPeer ? UI_THEME.primaryGreenBtn : UI_THEME.disabledBtn
                            }`}
                          >
                            <Phone size={12} />
                            <span>{callsDisabled ? 'Calls Disabled' : 'Voice Call'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {isVerifiedOwner && ownerOfflinePlayers.length > 0 && (
                  <div className="pt-2 mt-1 border-t border-[#2f2820] space-y-1.5">
                    <div className="px-0.5 text-[10px] font-bold tracking-wide text-[#9e9484]">
                      Offline Players · Last Seen ({ownerOfflinePlayers.length})
                    </div>
                    {ownerOfflinePlayers.map((rec) => (
                      <div
                        key={rec.uid}
                        className="flex items-center gap-2.5 p-2 rounded-xl bg-[#14120f]/55 border border-[#2a241d]"
                      >
                        <div className="relative w-8 h-8 rounded-lg bg-[#221d17] border border-[#3d3429] flex items-center justify-center shrink-0 text-stone-400">
                          <User size={14} />
                          <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full border border-[#14120f] bg-stone-500" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-stone-200 truncate">
                            {rec.playerName}
                          </div>
                          <div className="text-[10px] text-[#9e9484] truncate">
                            Last seen: {formatPlayerLastSeenLabel(false, rec.lastSeenAt, nowMs)}
                          </div>
                        </div>

                        {onOpenPlayerProfile && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPlayerProfile({
                                targetId: rec.uid,
                                name: rec.playerName,
                                gender: rec.gender,
                              })
                            }
                            aria-label={`${rec.playerName} ပရိုဖိုင်`}
                            title="Public Profile ကြည့်မည်"
                            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#231e18] border border-[#3d352a] hover:border-amber-400/45 text-[11px] font-semibold text-stone-300 hover:text-white inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap shrink-0"
                          >
                            <User size={12} />
                            <span>Profile</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <>
            {/* Messages Stream */}
            <div className="flex-1 p-3 overflow-y-auto space-y-2 text-xs">
              {messages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-center text-[#8f8576] text-[11px] px-4 leading-relaxed">
                  စာတိုများ မရှိသေးပါ။ မြို့သူမြို့သားများနှင့် နှုတ်ဆက်စကားပြောဆိုပါ!
                </div>
              ) : (
                messages.map((m) => {
                  const isMe = m.senderId === currentUserId;
                  const timeStr = new Date(m.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={m.id}
                      className="flex flex-col bg-[#14120f]/75 border border-[#2c261f] rounded-lg px-2.5 py-1.5"
                    >
                      <div className="flex items-baseline gap-1.5 leading-snug">
                        {isMe || !onOpenPlayerProfile ? (
                          <span
                            className={`font-bold text-[11px] shrink-0 ${
                              isMe ? 'text-amber-300' : 'text-emerald-300'
                            }`}
                          >
                            {m.senderName}:
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPlayerProfile({
                                targetId: m.senderId,
                                name: m.senderName,
                              })
                            }
                            title={`${m.senderName} ၏ Public Profile ကြည့်ရန်`}
                            className="font-bold text-[11px] shrink-0 text-emerald-300 hover:text-emerald-200 hover:underline cursor-pointer text-left"
                          >
                            {m.senderName}:
                          </button>
                        )}
                        <span className="text-stone-200 text-xs break-words">{m.text}</span>
                        <span className="text-[9px] text-[#7e7466] ml-auto font-mono shrink-0">
                          {timeStr}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Form */}
            <form
              onSubmit={handleSend}
              className="p-2 border-t border-[#3a3329] bg-[#14120f]/80 flex items-center gap-1.5 shrink-0"
            >
              <input
                ref={inputRef}
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                maxLength={120}
                placeholder="စာပို့ရန်... (စာလုံးရေ ၁၂၀ ထိ)"
                className="flex-1 px-3 py-2 rounded-xl bg-[#221e18] border border-[#3e362c] focus:border-amber-400 focus:outline-none text-xs text-white placeholder-[#7d7365]"
              />
              <button
                type="submit"
                disabled={!inputText.trim()}
                aria-label="စာပို့မည်"
                title="စာပို့မည်"
                className={`p-2.5 rounded-xl shrink-0 ${
                  inputText.trim() ? UI_THEME.primaryAmberBtn : UI_THEME.disabledBtn
                }`}
              >
                <Send size={14} />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
