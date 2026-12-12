/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Check, Gift, Loader2, Lock, X } from 'lucide-react';
import {
  DailyRewardClientState,
  TOTAL_DAILY_REWARD_DAYS,
  formatMyanmarCountdown,
} from '../game/rewards/dailyLoginReward';
import { UI_THEME } from './uiTheme';

interface DailyRewardModalProps {
  state: DailyRewardClientState;
  coins: number;
  isClaiming: boolean;
  feedback?: { type: 'success' | 'error'; message: string } | null;
  onClaim: () => void;
  onClose: () => void;
}

export const DailyRewardModal: React.FC<DailyRewardModalProps> = ({
  state,
  coins,
  isClaiming,
  feedback = null,
  onClaim,
  onClose,
}) => {
  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const activeDay = state.days.find((d) => d.status === 'claimable') || null;
  const completedCount = state.effectiveClaimedDays;

  return (
    <div
      className={UI_THEME.backdrop}
      onClick={onClose}
      onPointerDown={stopProp}
      onTouchStart={stopProp}
      role="dialog"
      aria-modal="true"
      aria-label="၇ ရက်တာ နေ့စဉ်ဝင်ရောက်ဆုလာဘ်"
    >
      <div
        className={`${UI_THEME.panel} max-w-[360px] sm:max-w-[410px]`}
        onClick={stopProp}
        onPointerDown={stopProp}
        onTouchStart={stopProp}
      >
        {/* Compact Wood/Parchment Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#3a3329] bg-gradient-to-b from-[#2a231b] to-[#1e1a15] gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/35 flex items-center justify-center shrink-0">
              <Gift size={16} className="text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-stone-100 truncate">
                နေ့စဉ် ဝင်ရောက်ဆုလာဘ်
              </h2>
              <p className="text-[11px] text-[#b7ad9d] tabular-nums">
                Day {Math.min(TOTAL_DAILY_REWARD_DAYS, completedCount)} / {TOTAL_DAILY_REWARD_DAYS}
                <span aria-hidden="true"> · </span>
                <span>MMT UTC+6:30</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/12 border border-amber-500/30 text-amber-300 font-mono text-xs font-bold tabular-nums">
              <span aria-hidden="true">🪙</span>
              <span>{coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="ပိတ်မည်"
              className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#28221b] border border-[#453b2f] text-[#b7ad9d] hover:text-white hover:bg-[#352d24] transition active:scale-95 cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Compact 7-Day Schedule Grid */}
        <div className="p-3.5 sm:p-4 space-y-3 overflow-y-auto">
          {state.streakWasReset && state.canClaimToday && (
            <div className="px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 leading-snug">
              ရက်ကျော်သွားသဖြင့် ၇ ရက်ဆက်တိုက် ဆုလာဘ်ကို Day 1 မှ ပြန်လည်စတင်ထားပါသည်။
            </div>
          )}

          <div className="grid grid-cols-4 gap-2">
            {state.days.map((entry) => {
              const isDay7 = entry.day === 7;
              const isClaimed = entry.status === 'claimed';
              const isClaimable = entry.status === 'claimable';

              const cardStyle = isClaimed
                ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
                : isClaimable
                ? 'bg-gradient-to-b from-amber-500/20 to-[#282014] border-amber-400/80 text-amber-100 ring-1 ring-amber-400/35'
                : 'bg-[#14110e] border-[#322b22] text-stone-400 opacity-85';

              return (
                <div
                  key={entry.day}
                  className={`relative rounded-xl border p-2 flex flex-col justify-between min-h-[76px] ${cardStyle} ${
                    isDay7 ? 'col-span-2' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold tracking-tight">
                      Day {entry.day}
                    </span>
                    {isClaimed ? (
                      <span
                        aria-label="Claimed"
                        className="w-4 h-4 rounded-full bg-emerald-500/25 border border-emerald-400/50 flex items-center justify-center text-emerald-300"
                      >
                        <Check size={10} strokeWidth={3} />
                      </span>
                    ) : isClaimable ? (
                      <span className="text-[9px] font-bold text-amber-300">
                        ယနေ့
                      </span>
                    ) : (
                      <Lock size={11} className="text-[#786e60]" aria-label="Locked" />
                    )}
                  </div>

                  <div className="mt-1.5">
                    <div
                      className={`font-mono font-bold tabular-nums leading-tight ${
                        isDay7 ? 'text-sm' : 'text-xs'
                      } ${
                        isClaimed
                          ? 'text-emerald-300'
                          : isClaimable
                          ? 'text-amber-300'
                          : 'text-stone-300'
                      }`}
                    >
                      +{entry.gold.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-[#9f9484] leading-tight mt-0.5">
                      {isClaimed ? 'ရပြီး' : isClaimable ? 'Gold' : 'Locked'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {feedback && (
            <div
              className={`px-3 py-2 rounded-lg border text-xs leading-snug ${
                feedback.type === 'success'
                  ? 'bg-emerald-950/50 border-emerald-500/45 text-emerald-200'
                  : 'bg-rose-950/50 border-rose-500/45 text-rose-200'
              }`}
            >
              {feedback.message}
            </div>
          )}

          {/* Compact Claim Footer */}
          <div className="pt-1 space-y-2">
            {state.canClaimToday && activeDay ? (
              <button
                type="button"
                disabled={isClaiming}
                onClick={onClaim}
                className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 ${
                  isClaiming ? UI_THEME.disabledBtn : UI_THEME.primaryAmberBtn
                }`}
              >
                {isClaiming ? (
                  <>
                    <Loader2 size={15} className="animate-spin shrink-0" />
                    <span>ထုတ်ယူနေသည်...</span>
                  </>
                ) : (
                  <>
                    <Gift size={15} className="shrink-0" />
                    <span className="tabular-nums">
                      Day {activeDay.day} ရယူမည် (+{activeDay.gold.toLocaleString()} Gold)
                    </span>
                  </>
                )}
              </button>
            ) : (
              <div className="space-y-1.5">
                <button
                  type="button"
                  disabled
                  className={`w-full min-h-[42px] px-4 py-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 ${UI_THEME.disabledBtn}`}
                >
                  <Check size={14} className="text-emerald-400 shrink-0" />
                  <span>ယနေ့အတွက် ဆုလာဘ် ရယူပြီးပါပြီ</span>
                </button>
                <p className="text-center text-[11px] text-[#a79c8c] tabular-nums">
                  မြန်မာစံတော်ချိန် ည ၁၂:၀၀ (နောက် {formatMyanmarCountdown(state.msUntilNextReset)}) တွင် ထပ်ယူနိုင်ပါသည်
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
