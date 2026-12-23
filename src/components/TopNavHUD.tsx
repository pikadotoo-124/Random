/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Backpack,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Eye,
  EyeOff,
  Gift,
  Hammer,
  Map as MapIcon,
  MessageSquare,
  Minus,
  Plus,
  Settings,
  Shield,
  UtensilsCrossed,
} from 'lucide-react';
import { ConnectionStatus } from '../game/multiplayer/types';
import { DailyTasksClientState } from '../game/progression/dailyTasks';
import {
  PlayerProgressionSnapshot,
  clampPlayerLevel,
  formatLevelBadgeText,
  getPrestigeTierSpec,
} from '../game/progression/levelProgression';
import { DailyRewardClientState } from '../game/rewards/dailyLoginReward';
import { AtmosphereSnapshot } from '../game/systems/WorldAtmosphereSystem';
import { PlayerProfile } from '../game/types';
import { CharacterOutfitPreviewCanvas } from './ClothingPreviewCanvas';
import { UI_THEME } from './uiTheme';

interface TopNavHUDProps {
  playerProfile: PlayerProfile;
  coins: number;
  onOpenModal: (
    modal:
      | 'profile'
      | 'inventory'
      | 'food'
      | 'building'
      | 'map'
      | 'shop'
      | 'shop_info'
      | 'settings'
      | 'admin'
      | 'daily_reward'
      | 'daily_tasks'
  ) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  isBuildMode: boolean;
  onCancelBuildMode: () => void;
  connectionStatus?: ConnectionStatus;
  isChatOpen?: boolean;
  unreadChatCount?: number;
  onToggleChat?: () => void;
  dailyRewardState?: DailyRewardClientState | null;
  dailyTasksState?: DailyTasksClientState | null;
  progression?: PlayerProgressionSnapshot | null;
  atmosphere?: AtmosphereSnapshot | null;
  isVerifiedOwner?: boolean;
  isHudExpanded: boolean;
  onToggleHudExpanded: () => void;
  isContextualHudVisible?: boolean;
  onToggleContextualHud?: () => void;
  isModalOpen?: boolean;
}

function formatCompactServerTime(hour: number, minute: number): string {
  const safeHour = ((Math.floor(hour) % 24) + 24) % 24;
  const safeMin = Math.max(0, Math.min(59, Math.floor(minute)));
  const ampm = safeHour >= 12 ? 'PM' : 'AM';
  const hour12 = safeHour % 12 === 0 ? 12 : safeHour % 12;
  return `${String(hour12).padStart(2, '0')}:${String(safeMin).padStart(2, '0')} ${ampm}`;
}

function getCompactWeatherIcon(atmosphere: AtmosphereSnapshot): string {
  if (atmosphere.weather === 'rain') return '🌧️';
  if (atmosphere.isNight) return '🌙';
  if (atmosphere.phase === 'morning' || atmosphere.phase === 'evening') return '🌤️';
  return '☀️';
}

export const TopNavHUD: React.FC<TopNavHUDProps> = ({
  playerProfile,
  coins,
  onOpenModal,
  onZoomIn,
  onZoomOut,
  isBuildMode,
  onCancelBuildMode,
  connectionStatus = 'connected',
  isChatOpen = false,
  unreadChatCount = 0,
  onToggleChat,
  dailyRewardState = null,
  dailyTasksState = null,
  progression = null,
  atmosphere = null,
  isVerifiedOwner = false,
  isHudExpanded,
  onToggleHudExpanded,
  isContextualHudVisible = true,
  onToggleContextualHud,
  isModalOpen = false,
}) => {
  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };
  const displayLevel = clampPlayerLevel(progression?.level ?? playerProfile.level ?? 1);
  const tierSpec = getPrestigeTierSpec(displayLevel);
  const levelBadgeText = formatLevelBadgeText(displayLevel);
  const claimableTasksCount = dailyTasksState?.claimableCount ?? 0;

  const statusDotClass =
    connectionStatus === 'connected'
      ? 'bg-emerald-400'
      : connectionStatus === 'connecting' || connectionStatus === 'reconnecting'
      ? 'bg-amber-400'
      : 'bg-stone-500';

  return (
    <>
      <header
        className="fixed top-0 left-0 right-0 z-30 pointer-events-none flex items-start justify-between gap-2"
        style={{
          paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
          paddingLeft: 'max(0.65rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.65rem, env(safe-area-inset-right))',
        }}
      >
        {/* Left: Clean Player Profile Trigger & Server Time + Weather Icon */}
        <div
          onTouchStart={stopProp}
          onPointerDown={stopProp}
          className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto min-w-0"
        >
          <button
            type="button"
            onClick={() => onOpenModal('profile')}
            aria-label="ကစားသမား ပရိုဖိုင်ဖွင့်မည်"
            title="ပရိုဖိုင်ကြည့်ရှုရန် (Player Profile)"
            className={`flex items-center gap-2 ${UI_THEME.hudPill} px-2 sm:px-2.5 py-1.5 min-h-[40px] hover:border-amber-400/60 transition cursor-pointer min-w-0`}
          >
            <div className="relative w-8 h-8 rounded-lg bg-[#27221b] border border-[#4e4437] flex items-center justify-center shrink-0 overflow-hidden">
              <CharacterOutfitPreviewCanvas
                gender={playerProfile.gender}
                equipped={playerProfile.equippedClothing || {}}
                faceShape={playerProfile.faceShape}
                hairStyle={playerProfile.hairStyle}
                hairColor={playerProfile.hairColor}
                skinTone={playerProfile.skinTone}
                className="w-8 h-11 object-cover object-top scale-125 pointer-events-none"
              />
              <span
                className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border border-[#181511] ${statusDotClass}`}
                aria-hidden="true"
              />
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-extrabold border shrink-0 whitespace-nowrap leading-none"
                style={{
                  color: tierSpec.textHex,
                  backgroundColor: tierSpec.bgRgba,
                  borderColor: tierSpec.borderHex,
                }}
              >
                {levelBadgeText}
              </span>
              <span className="font-bold text-stone-100 text-xs sm:text-sm truncate max-w-[56px] sm:max-w-[138px] whitespace-nowrap">
                {playerProfile.name}
              </span>
            </div>
          </button>

          {atmosphere && (
            <div
              aria-label="ဆာဗာအချိန်နှင့် ရာသီဥတု"
              title={`${formatCompactServerTime(atmosphere.hour, atmosphere.minute)}`}
              className={`hidden sm:flex items-center gap-1.5 ${UI_THEME.hudPill} px-2.5 py-1.5 min-h-[40px] shrink-0 whitespace-nowrap`}
            >
              <span className="font-mono text-xs font-bold text-stone-100 tabular-nums">
                {formatCompactServerTime(atmosphere.hour, atmosphere.minute)}
              </span>
              <span className="text-sm leading-none" aria-hidden="true">
                {getCompactWeatherIcon(atmosphere)}
              </span>
            </div>
          )}
        </div>

        {/* Center: Active Build Mode Banner */}
        {isBuildMode && (
          <div
            onTouchStart={stopProp}
            onPointerDown={stopProp}
            className="hidden md:flex pointer-events-auto items-center gap-3 bg-[#242019]/95 border border-emerald-500/60 text-emerald-200 px-3.5 py-1.5 rounded-xl font-bold text-xs shadow-lg"
          >
            <span>🔨 ဆောက်လုပ်မှုပုံစံ</span>
            <button
              type="button"
              onClick={onCancelBuildMode}
              className="px-2.5 py-1 bg-[#161310] border border-[#453b2f] text-stone-200 rounded-lg text-[11px] hover:bg-[#2c251d] transition cursor-pointer whitespace-nowrap"
            >
              ပယ်ဖျက်မည်
            </button>
          </div>
        )}

        {/* Right: Standalone Gold Display, Standalone Zoom Controls, and Compact Utilities */}
        <div
          onTouchStart={stopProp}
          onPointerDown={stopProp}
          className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0"
        >
          {/* Standalone Gold Balance */}
          <div
            aria-label="ရွှေလက်ကျန်"
            className={`flex items-center gap-1.5 ${UI_THEME.hudPill} px-2.5 sm:px-3 py-1.5 min-h-[40px] text-amber-300 font-bold text-xs shrink-0 whitespace-nowrap`}
          >
            <span className="text-sm leading-none" aria-hidden="true">
              🪙
            </span>
            <span className="font-mono text-xs sm:text-sm leading-none tabular-nums">
              {coins}
            </span>
          </div>

          {/* Standalone Camera Zoom Controls */}
          <div className={`hidden sm:flex items-center ${UI_THEME.hudPill} p-1 gap-0.5 min-h-[40px] shrink-0`}>
            <button
              type="button"
              onClick={onZoomOut}
              aria-label="မြင်ကွင်း ချုံ့မည်"
              title="မြင်ကွင်း ချုံ့မည် [-]"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-[#b7ad9d] hover:text-white hover:bg-[#2a241c] transition active:scale-95 cursor-pointer"
            >
              <Minus size={14} />
            </button>
            <button
              type="button"
              onClick={onZoomIn}
              aria-label="မြင်ကွင်း ချဲ့မည်"
              title="မြင်ကွင်း ချဲ့မည် [+]"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-[#b7ad9d] hover:text-white hover:bg-[#2a241c] transition active:scale-95 cursor-pointer"
            >
              <Plus size={14} />
            </button>
          </div>

          {/* Compact Utility Controls (Chat, Owner Admin, Settings) */}
          <div className={`flex items-center gap-0.5 ${UI_THEME.hudPill} p-1 min-h-[40px] shrink-0`}>
            {onToggleChat && (
              <button
                type="button"
                onClick={onToggleChat}
                aria-label="မြို့တွင်းစကားပြောခန်း"
                title="စကားပြောခန်း ဖွင့်/ပိတ် [T]"
                className={`relative w-8 h-8 flex items-center justify-center rounded-lg text-xs font-semibold transition cursor-pointer ${
                  isChatOpen
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'text-stone-200 hover:text-white hover:bg-[#2a241c]'
                }`}
              >
                <MessageSquare size={15} className="text-amber-400 shrink-0" />
                {unreadChatCount > 0 && !isChatOpen && (
                  <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-1 bg-rose-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center tabular-nums">
                    {unreadChatCount > 9 ? '9+' : unreadChatCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenModal('daily_tasks')}
              aria-label="နေ့စဉ် တာဝန်များ"
              title="နေ့စဉ် တာဝန်များ (Daily Tasks)"
              data-testid="daily-tasks-hud-btn"
              className={`relative w-8 h-8 flex items-center justify-center rounded-lg text-xs font-semibold transition cursor-pointer ${
                claimableTasksCount > 0
                  ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/28'
                  : 'text-stone-200 hover:text-white hover:bg-[#2a241c]'
              }`}
            >
              <ClipboardCheck size={15} className="shrink-0" />
              {claimableTasksCount > 0 && (
                <span
                  data-testid="daily-tasks-red-dot"
                  aria-hidden="true"
                  className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500 ring-1 ring-[#181511]"
                />
              )}
            </button>

            {dailyRewardState && !dailyRewardState.isCompleted && dailyRewardState.shouldShowIcon && (
              <button
                type="button"
                onClick={() => onOpenModal('daily_reward')}
                aria-label="၇ ရက်တာ နေ့စဉ်ဆုလာဘ်"
                title="နေ့စဉ် ဝင်ရောက်ဆုလာဘ် (Daily Rewards)"
                data-testid="daily-reward-hud-btn"
                className={`relative w-8 h-8 flex items-center justify-center rounded-lg text-xs font-semibold transition cursor-pointer ${
                  dailyRewardState.canClaimToday
                    ? 'bg-amber-500/18 text-amber-300 border border-amber-500/40 hover:bg-amber-500/28'
                    : 'text-amber-300/85 hover:text-amber-200 hover:bg-[#2a241c]'
                }`}
              >
                <Gift size={15} className="shrink-0" />
                {dailyRewardState.canClaimToday && (
                  <span
                    data-testid="daily-reward-red-dot"
                    aria-hidden="true"
                    className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500 ring-1 ring-[#181511]"
                  />
                )}
              </button>
            )}

            {isVerifiedOwner && (
              <button
                type="button"
                onClick={() => onOpenModal('admin')}
                aria-label="Admin Panel"
                title="Owner Admin Panel"
                className="w-8 h-8 flex items-center justify-center rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/35 hover:bg-amber-500/25 transition cursor-pointer"
              >
                <Shield size={14} className="shrink-0" />
              </button>
            )}

            {onToggleContextualHud && (
              <button
                type="button"
                onClick={onToggleContextualHud}
                aria-pressed={isContextualHudVisible}
                aria-label={isContextualHudVisible ? 'Contextual HUD ပိတ်မည်' : 'Contextual HUD ဖွင့်မည်'}
                title={
                  isContextualHudVisible
                    ? 'HUD ဖျောက်မည် (Screenshot Mode)'
                    : 'HUD ပြန်ဖော်မည်'
                }
                data-testid="contextual-hud-toggle-btn"
                className={`w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg text-xs font-semibold transition active:scale-95 cursor-pointer ${
                  isContextualHudVisible
                    ? 'text-[#d6be9c] hover:text-white hover:bg-[#2a241c]'
                    : 'bg-amber-500/25 text-amber-200 border border-amber-400/60 hover:bg-amber-500/35'
                }`}
              >
                {isContextualHudVisible ? (
                  <Eye size={15} className="shrink-0" />
                ) : (
                  <EyeOff size={15} className="shrink-0" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenModal('settings')}
              aria-label="ဂိမ်းဆက်တင်များ"
              title="ဂိမ်းဆက်တင်များ"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-[#b7ad9d] hover:text-white hover:bg-[#2a241c] transition cursor-pointer"
            >
              <Settings size={15} />
            </button>
          </div>
        </div>
      </header>

      {/* Unified Expandable Main HUD Group (Desktop & Mobile consistent, strictly 4 primary icons + Expand/Collapse arrow) */}
      {!isBuildMode && !isModalOpen && (
        <nav
          aria-label="အဓိက ဂိမ်းမီနူး"
          onTouchStart={stopProp}
          onPointerDown={stopProp}
          className="fixed top-[56px] sm:top-[64px] right-2.5 sm:right-3 z-30 pointer-events-auto flex items-center"
          style={{
            paddingRight: 'env(safe-area-inset-right)',
          }}
        >
          <div className={`flex items-center gap-1 ${UI_THEME.hudPill} p-1 backdrop-blur-md shadow-xl`}>
            {isHudExpanded && (
              <div className="flex items-center gap-1 pr-0.5 border-r border-[#3d352a]">
                <button
                  type="button"
                  onClick={() => onOpenModal('map')}
                  aria-label="ကမ္ဘာ့မြေပုံ"
                  title="မြေပုံ (Map) [M]"
                  className="min-w-[44px] min-h-[44px] sm:min-h-[38px] sm:px-2.5 flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-stone-200 hover:text-white hover:bg-[#2a241c] active:scale-95 transition cursor-pointer whitespace-nowrap"
                >
                  <MapIcon size={17} className="text-indigo-400 shrink-0" />
                  <span className="hidden md:inline">မြေပုံ</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenModal('food')}
                  aria-label="အစားအသောက်နှင့် ချက်ပြုတ်ခြင်း"
                  title="အစားအသောက် (Food) [F]"
                  className="min-w-[44px] min-h-[44px] sm:min-h-[38px] sm:px-2.5 flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-stone-200 hover:text-white hover:bg-[#2a241c] active:scale-95 transition cursor-pointer whitespace-nowrap"
                >
                  <UtensilsCrossed size={17} className="text-orange-400 shrink-0" />
                  <span className="hidden md:inline">အစား</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenModal('building')}
                  aria-label="ဆောက်လုပ်နှင့် ဖန်တီးခြင်း"
                  title="ဆောက်လုပ် & ဖန်တီး (Build & Craft) [B]"
                  className="min-w-[44px] min-h-[44px] sm:min-h-[38px] sm:px-2.5 flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-stone-200 hover:text-white hover:bg-[#2a241c] active:scale-95 transition cursor-pointer whitespace-nowrap"
                >
                  <Hammer size={17} className="text-emerald-400 shrink-0" />
                  <span className="hidden md:inline">ဆောက်&amp;ဖန်တီး</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenModal('inventory')}
                  aria-label="ပစ္စည်းအိတ်"
                  title="ပစ္စည်းအိတ် (Bag) [I]"
                  className="min-w-[44px] min-h-[44px] sm:min-h-[38px] sm:px-2.5 flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-stone-200 hover:text-white hover:bg-[#2a241c] active:scale-95 transition cursor-pointer whitespace-nowrap"
                >
                  <Backpack size={17} className="text-amber-400 shrink-0" />
                  <span className="hidden md:inline">အိတ်</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onToggleHudExpanded}
              aria-expanded={isHudExpanded}
              aria-label={isHudExpanded ? 'HUD မီနူး ခေါက်သိမ်းမည်' : 'HUD မီနူး ဖွင့်မည်'}
              title={isHudExpanded ? 'ခေါက်သိမ်းမည်' : 'မီနူး ၄ ခု ဖွင့်မည်'}
              className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] px-2 flex items-center justify-center gap-1 rounded-lg text-amber-300 hover:text-amber-200 hover:bg-[#2a241c] active:scale-95 transition cursor-pointer"
            >
              {isHudExpanded ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
              {!isHudExpanded && (
                <span className="hidden sm:inline text-[11px] font-bold whitespace-nowrap">
                  မီနူး
                </span>
              )}
            </button>
          </div>
        </nav>
      )}
    </>
  );
};
