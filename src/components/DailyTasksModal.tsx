/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Check, ClipboardCheck, Loader2, Sparkles, Timer, X } from 'lucide-react';
import { DailyTasksClientState } from '../game/progression/dailyTasks';
import {
  PlayerProgressionSnapshot,
  formatLevelBadgeText,
  getPrestigeTierSpec,
} from '../game/progression/levelProgression';
import { formatMyanmarCountdown } from '../game/rewards/dailyLoginReward';
import { UI_THEME } from './uiTheme';

interface DailyTasksModalProps {
  tasksState: DailyTasksClientState;
  progression: PlayerProgressionSnapshot;
  coins: number;
  claimingTaskId: string | null;
  feedback?: { type: 'success' | 'error'; message: string } | null;
  onClaimTask: (taskId: string) => void;
  onClose: () => void;
}

const DIFFICULTY_LABEL: Record<'easy' | 'medium' | 'hard', { text: string; cls: string }> = {
  easy: {
    text: 'လွယ်ကူ',
    cls: 'bg-emerald-950/55 border-emerald-500/40 text-emerald-300',
  },
  medium: {
    text: 'သင့်တင့်',
    cls: 'bg-amber-950/55 border-amber-500/45 text-amber-300',
  },
  hard: {
    text: 'စိန်ခေါ်မှု',
    cls: 'bg-rose-950/55 border-rose-500/45 text-rose-300',
  },
};

export const DailyTasksModal: React.FC<DailyTasksModalProps> = ({
  tasksState,
  progression,
  coins,
  claimingTaskId,
  feedback = null,
  onClaimTask,
  onClose,
}) => {
  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const tierSpec = getPrestigeTierSpec(progression.level);
  const levelBadge = formatLevelBadgeText(progression.level);
  const expPercent = progression.isLevelCap
    ? 100
    : Math.max(0, Math.min(100, Math.round(progression.progressRatio * 100)));

  return (
    <div
      className={UI_THEME.backdrop}
      onClick={onClose}
      onPointerDown={stopProp}
      onTouchStart={stopProp}
      role="dialog"
      aria-modal="true"
      aria-label="နေ့စဉ် တာဝန်များ"
    >
      <div
        className={`${UI_THEME.panel} max-w-[390px] sm:max-w-[460px]`}
        onClick={stopProp}
        onPointerDown={stopProp}
        onTouchStart={stopProp}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#3a3329] bg-gradient-to-b from-[#2a231b] to-[#1e1a15] gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/35 flex items-center justify-center shrink-0">
              <ClipboardCheck size={16} className="text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-stone-100 truncate">
                နေ့စဉ် တာဝန်များ (Daily Tasks)
              </h2>
              <p className="text-[11px] text-[#b7ad9d] tabular-nums flex items-center gap-1">
                <span>
                  ပြီးစီး {tasksState.completedCount}/{tasksState.tasks.length || 3}
                </span>
                <span aria-hidden="true">·</span>
                <Timer size={11} className="text-amber-400 shrink-0" />
                <span>{formatMyanmarCountdown(tasksState.msUntilReset)}</span>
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

        <div className="p-3.5 sm:p-4 space-y-3 overflow-y-auto">
          {/* Compact Level & EXP Status Bar */}
          <div className="p-3 rounded-xl bg-[#15120f] border border-[#3a3126] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="px-2 py-0.5 rounded-md text-xs font-mono font-extrabold border whitespace-nowrap"
                  style={{
                    color: tierSpec.textHex,
                    backgroundColor: tierSpec.bgRgba,
                    borderColor: tierSpec.borderHex,
                  }}
                >
                  {tierSpec.badgeTextPrefix ? `${tierSpec.badgeTextPrefix} ` : ''}
                  {levelBadge}
                </span>
                <span className="text-xs font-semibold text-stone-200 truncate">
                  {tierSpec.labelMy}
                </span>
              </div>
              <span className="text-[11px] font-mono text-[#c2b8a8] tabular-nums whitespace-nowrap">
                {progression.isLevelCap
                  ? `${levelBadge} • 0 EXP`
                  : `${progression.exp.toLocaleString()} / ${progression.nextLevelExp.toLocaleString()} EXP`}
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-[#251f18] border border-[#3a3126] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${expPercent}%`,
                  background: `linear-gradient(90deg, ${tierSpec.secondaryHex}, ${tierSpec.accentHex})`,
                }}
              />
            </div>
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

          {/* Today's 3 Assigned Tasks */}
          <div className="space-y-2.5">
            {tasksState.tasks.map((task) => {
              const pct =
                task.targetCount > 0
                  ? Math.max(0, Math.min(100, Math.round((task.progress / task.targetCount) * 100)))
                  : 0;
              const diffSpec = DIFFICULTY_LABEL[task.difficulty];
              const isThisClaiming = claimingTaskId === task.taskId;

              return (
                <div
                  key={task.taskId}
                  className={`p-3 rounded-xl border transition ${
                    task.claimed
                      ? 'bg-emerald-950/25 border-emerald-500/35'
                      : task.canClaim
                      ? 'bg-gradient-to-b from-amber-500/14 to-[#1e1812] border-amber-400/70'
                      : 'bg-[#171310] border-[#342c23]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-[#241e18] border border-[#3e3428] flex items-center justify-center text-lg shrink-0">
                        {task.icon}
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-xs sm:text-[13px] font-bold text-stone-100 leading-snug">
                            {task.titleMy}
                          </h3>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold border whitespace-nowrap ${diffSpec.cls}`}
                          >
                            {diffSpec.text}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#a79c8c] leading-snug">
                          {task.subtitleMy}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right font-mono text-[11px] font-bold tabular-nums text-stone-200">
                      {task.progress}/{task.targetCount}
                    </div>
                  </div>

                  {/* Progress Track */}
                  <div className="mt-2.5 w-full h-1.5 rounded-full bg-[#241e18] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        task.claimed || task.completed ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {/* Reward Row + Action Button */}
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold tabular-nums">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/12 border border-amber-500/30 text-amber-300">
                        <span aria-hidden="true">🪙</span>
                        <span>+{task.goldReward}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/12 border border-sky-500/30 text-sky-300">
                        <Sparkles size={11} className="shrink-0" />
                        <span>+{task.expReward} EXP</span>
                      </span>
                    </div>

                    {task.claimed ? (
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-950/55 border border-emerald-500/40 text-[11px] font-bold text-emerald-300 whitespace-nowrap">
                        <Check size={12} strokeWidth={3} />
                        <span>ရယူပြီး</span>
                      </span>
                    ) : task.canClaim ? (
                      <button
                        type="button"
                        disabled={Boolean(claimingTaskId)}
                        onClick={() => onClaimTask(task.taskId)}
                        className={`min-h-[34px] px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                          claimingTaskId ? UI_THEME.disabledBtn : UI_THEME.primaryAmberBtn
                        }`}
                      >
                        {isThisClaiming ? (
                          <>
                            <Loader2 size={12} className="animate-spin shrink-0" />
                            <span>ယူနေသည်...</span>
                          </>
                        ) : (
                          <span>ဆုလာဘ်ယူမည်</span>
                        )}
                      </button>
                    ) : (
                      <span className="px-2.5 py-1.5 rounded-lg bg-[#211c17] border border-[#352d24] text-[10px] font-semibold text-[#8c8273] whitespace-nowrap">
                        လုပ်ဆောင်နေဆဲ
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-center text-[10px] text-[#9e9484] leading-snug pt-0.5">
            နေ့စဉ် မြန်မာစံတော်ချိန် ည ၁၂:၀၀ (UTC+06:30) တွင် တာဝန်အသစ် ၃ ခု ပြန်လည်သတ်မှတ်ပေးပါမည်။
          </p>
        </div>
      </div>
    </div>
  );
};
