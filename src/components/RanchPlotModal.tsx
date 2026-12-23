/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Coins,
  Loader2,
  Lock,
  MapPin,
  Signpost,
  X,
} from 'lucide-react';
import { getBuildingTypeForPlotType } from '../game/data/RanchBuildings';
import { getRanchPlotDimensionsLabel, RANCH_PLOT_TYPE_LABELS_MY } from '../game/data/RanchPlots';
import type { ConnectionStatus } from '../game/multiplayer/types';
import type { RanchPlotDefinition, RanchPlotOwnerRecord } from '../game/types';
import { SoundSynth } from '../game/utils/SoundSynth';
import { UI_THEME } from './uiTheme';

interface RanchPlotModalProps {
  plot: RanchPlotDefinition;
  owner?: RanchPlotOwnerRecord;
  currentUserId?: string;
  playerCoins: number;
  connectionStatus: ConnectionStatus;
  onPurchase: (plotId: string, txId: string) => Promise<{
    ok: boolean;
    message: string;
    remainingGold?: number;
  }>;
  onManageRanch?: (plot: RanchPlotDefinition) => void;
  onClose: () => void;
}

export const RanchPlotModal: React.FC<RanchPlotModalProps> = ({
  plot,
  owner,
  currentUserId,
  playerCoins,
  connectionStatus,
  onPurchase,
  onManageRanch,
  onClose,
}) => {
  const [step, setStep] = useState<'details' | 'confirm'>('details');
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(
    null
  );
  const activeTxIdRef = useRef<string | null>(null);
  const submittingRef = useRef(false);

  const isOwned = Boolean(owner && owner.status === 'owned');
  const isMine = Boolean(isOwned && currentUserId && owner?.ownerId === currentUserId);
  const isOnline = connectionStatus === 'connected';
  const hasEnoughGold = playerCoins >= plot.purchasePrice;
  const missingGold = Math.max(0, plot.purchasePrice - playerCoins);
  const goldAfter = Math.max(0, playerCoins - plot.purchasePrice);
  const dimensionsLabel = getRanchPlotDimensionsLabel(plot);
  const typeLabel = RANCH_PLOT_TYPE_LABELS_MY[plot.plotType] || plot.plotTypeLabel;

  const purchasedDateLabel =
    owner && owner.purchasedAt > 0
      ? new Date(owner.purchasedAt).toLocaleDateString('en-GB', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        })
      : null;

  const handleEnterConfirm = () => {
    if (isOwned || isPurchasing) return;
    if (!isOnline) {
      SoundSynth.playRustle();
      setFeedback({
        type: 'error',
        message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ပြီးမှသာ မွေးမြူရေးမြေကွက် ဝယ်ယူနိုင်ပါသည်',
      });
      return;
    }
    if (!hasEnoughGold) {
      SoundSynth.playRustle();
      setFeedback({
        type: 'error',
        message: `ရွှေဒင်္ဂါး မလုံလောက်ပါ — နောက်ထပ် 🪙 ${missingGold.toLocaleString()} ရွှေ လိုအပ်ပါသည်`,
      });
      return;
    }
    SoundSynth.playRustle();
    setFeedback(null);
    activeTxIdRef.current = `ranch_${plot.id}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setStep('confirm');
  };

  const handleConfirmPurchase = async () => {
    if (submittingRef.current || isPurchasing || isOwned || !isOnline || !hasEnoughGold) {
      SoundSynth.playRustle();
      return;
    }

    const txId =
      activeTxIdRef.current ||
      `ranch_${plot.id}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    activeTxIdRef.current = txId;

    submittingRef.current = true;
    setIsPurchasing(true);
    setFeedback(null);
    try {
      const res = await onPurchase(plot.id, txId);
      if (res.ok) {
        SoundSynth.playCoin();
        setStep('details');
        setFeedback({ type: 'success', message: res.message });
      } else {
        SoundSynth.playRustle();
        setFeedback({ type: 'error', message: res.message });
      }
    } catch {
      SoundSynth.playRustle();
      setFeedback({
        type: 'error',
        message: 'မွေးမြူရေးမြေကွက် ဝယ်ယူရာတွင် ဆာဗာချိတ်ဆက်မှု အမှားဖြစ်ပေါ်ခဲ့ပါသည်',
      });
    } finally {
      submittingRef.current = false;
      setIsPurchasing(false);
    }
  };

  return (
    <div className={UI_THEME.backdrop} onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${UI_THEME.panel} max-w-md border-[#8c6842]/80 bg-gradient-to-b from-[#2a1f15] via-[#20170f] to-[#17110b]`}
      >
        {/* Cozy Wood/Parchment Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#6e5032]/65 bg-gradient-to-b from-[#3b2a1a]/90 to-[#291d12]/90 flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 shadow-inner ${
                isMine
                  ? 'bg-emerald-950/80 border-emerald-500/55 text-emerald-300'
                  : isOwned
                  ? 'bg-sky-950/80 border-sky-500/55 text-sky-300'
                  : 'bg-[#46301b]/90 border-[#d69f5c]/60 text-[#fde68a]'
              }`}
            >
              <Signpost size={19} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[#fef3c7] tracking-tight leading-snug line-clamp-2 break-words">
                {step === 'confirm' ? 'မြေကွက်ဝယ်ယူမှု အတည်ပြုပါ' : plot.shortLabel}
              </h2>
              <p className="text-[11px] text-[#d6be9c] leading-snug truncate">
                Northern Ranch Zone • {typeLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className={UI_THEME.goldBadge}>
              <span>🪙</span>
              <span className="font-mono tabular-nums">{playerCoins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="ပိတ်မည်"
              className={UI_THEME.closeBtn}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
          {step === 'confirm' && !isOwned ? (
            <>
              <div className="rounded-xl border border-[#b08350]/55 bg-[#f4e4c1]/10 p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-[#fde68a]">
                  📜 {plot.name}
                </p>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#d6be9c]">မြေကွက်အမျိုးအစား</span>
                  <span className="font-semibold text-[#fef3c7]">{typeLabel}</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#d6be9c]">အကျယ်အဝန်း</span>
                  <span className="font-mono font-semibold text-[#fef3c7]">{dimensionsLabel}</span>
                </div>
                <div className="pt-2 border-t border-[#6e5032]/50 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#d6be9c]">လက်ရှိ Gold</span>
                    <span className="font-mono font-semibold text-stone-200 tabular-nums">
                      🪙 {playerCoins.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#d6be9c]">မြေကွက်တန်ဖိုး</span>
                    <span className="font-mono font-bold text-amber-300 tabular-nums">
                      - 🪙 {plot.purchasePrice.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#6e5032]/40">
                    <span className="text-[#fde68a] font-semibold">ကျန်ရှိမည့် Gold</span>
                    <span className="font-mono font-bold text-emerald-300 tabular-nums">
                      🪙 {goldAfter.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-[#e6d2b5]/95 bg-[#150f0a]/85 border border-[#5e4429]/60 rounded-xl p-3 leading-relaxed">
                အတည်ပြုပြီးပါက ဆာဗာမှ Gold ကို လုံခြုံစွာ နှုတ်ယူ၍ သင့်အမည်ဖြင့် ပိုင်ဆိုင်မှု မှတ်ပုံတင်ပေးပါမည်။ ဤအဆင့်တွင် ပြန်ရောင်းချခြင်း သို့မဟုတ် ပြန်အမ်းခြင်း (Refund) မပါဝင်ပါ။
              </div>

              {feedback && (
                <div
                  className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold leading-relaxed ${
                    feedback.type === 'success'
                      ? 'bg-emerald-950/65 border-emerald-500/45 text-emerald-200'
                      : 'bg-rose-950/65 border-rose-500/45 text-rose-200'
                  }`}
                >
                  {feedback.message}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => void handleConfirmPurchase()}
                  disabled={isPurchasing || !isOnline || !hasEnoughGold}
                  className={`flex-1 min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 ${
                    !isPurchasing && isOnline && hasEnoughGold
                      ? UI_THEME.primaryAmberBtn
                      : UI_THEME.disabledBtn
                  }`}
                >
                  {isPurchasing ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>ဝယ်ယူနေသည်...</span>
                    </>
                  ) : (
                    <>
                      <Coins size={15} />
                      <span>အတည်ပြုပြီး ဝယ်ယူမည်</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={isPurchasing}
                  onClick={() => {
                    setFeedback(null);
                    setStep('details');
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#2e2217] hover:bg-[#3d2d1e] disabled:opacity-50 border border-[#6e5032]/70 text-[#f3e3c6] transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <ArrowLeft size={14} />
                  <span>နောက်သို့</span>
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Compact Parchment Details Card */}
              <div className="rounded-xl border border-[#8c6842]/50 bg-[#140e09]/85 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#d6be9c]">မြေကွက်အမည်</span>
                  <span className="font-bold text-[#fef3c7] text-right truncate max-w-[60%]">
                    {plot.shortLabel}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#d6be9c]">အမျိုးအစား</span>
                  <span className="font-semibold text-stone-200">{typeLabel}</span>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#d6be9c] flex items-center gap-1.5">
                    <MapPin size={13} className="text-lime-400 shrink-0" />
                    <span>တည်နေရာ</span>
                  </span>
                  <span className="font-mono font-semibold text-stone-200">
                    X: {plot.bounds.minX}–{plot.bounds.maxX}, Y: {plot.bounds.minY}–{plot.bounds.maxY}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#d6be9c]">မြေကွက်အကျယ်</span>
                  <span className="font-mono font-semibold text-stone-200">{dimensionsLabel}</span>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#d6be9c] flex items-center gap-1.5">
                    <Coins size={13} className="text-amber-400 shrink-0" />
                    <span>ဝယ်ယူခ</span>
                  </span>
                  <span className="font-mono font-bold text-amber-300 tabular-nums">
                    🪙 {plot.purchasePrice.toLocaleString()} Gold
                  </span>
                </div>

                <div className="pt-2 border-t border-[#4d3823]/70 flex items-center justify-between gap-2 text-xs flex-wrap">
                  <span className="text-[#d6be9c]">အခြေအနေ</span>
                  {isMine ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/45 text-emerald-300 font-bold">
                      <CheckCircle2 size={12} />
                      <span>သင်ပိုင်ဆိုင်သည် ({owner?.ownerName})</span>
                    </span>
                  ) : isOwned ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-500/45 text-sky-300 font-bold">
                      <Lock size={12} />
                      <span>ပိုင်ဆိုင်ပြီး • {owner?.ownerName}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-500/45 text-amber-300 font-bold">
                      ဝယ်ယူနိုင်သည်
                    </span>
                  )}
                </div>

                {isOwned && purchasedDateLabel && (
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#b8a286]">
                    <span className="flex items-center gap-1.5">
                      <Calendar size={12} />
                      <span>ဝယ်ယူသည့်နေ့</span>
                    </span>
                    <span className="font-mono">{purchasedDateLabel}</span>
                  </div>
                )}
              </div>

              {/* Description / Ownership Notice */}
              <div className="text-xs text-[#e6d2b5]/95 bg-[#150f0a]/85 border border-[#5e4429]/55 rounded-xl p-3 leading-relaxed">
                {isMine ? (
                  <p>
                    ဤမွေးမြူရေးမြေကွက်ကို သင့်အမည်ဖြင့် မှတ်ပုံတင်ပိုင်ဆိုင်ထားပြီး ဖြစ်ပါသည်။ အနာဂတ် Update များတွင် ဤမြေကွက်ပေါ်၌ မွေးမြူရေးဆိုင်ရာ အဆောက်အဦးများနှင့် တိရစ္ဆာန်များကို ဆက်လက်ချိတ်ဆက်နိုင်ပါမည်။
                  </p>
                ) : isOwned ? (
                  <p>
                    ဤမြေကွက်ကို <strong className="text-sky-200">{owner?.ownerName}</strong> က ပိုင်ဆိုင်ထားပြီး ဖြစ်သောကြောင့် ထပ်မံဝယ်ယူ၍ မရပါ။
                  </p>
                ) : (
                  <p>{plot.description}</p>
                )}
              </div>

              {feedback && (
                <div
                  className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold leading-relaxed ${
                    feedback.type === 'success'
                      ? 'bg-emerald-950/65 border-emerald-500/45 text-emerald-200'
                      : 'bg-rose-950/65 border-rose-500/45 text-rose-200'
                  }`}
                >
                  {feedback.message}
                </div>
              )}

              {/* Actions */}
              {isOwned ? (
                <div className="space-y-2">
                  {isMine && onManageRanch && getBuildingTypeForPlotType(plot.plotType) !== null && (
                    <button
                      type="button"
                      onClick={() => onManageRanch(plot)}
                      className={`w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-bold ${UI_THEME.primaryAmberBtn}`}
                    >
                      ခြံနှင့် တိရစ္ဆာန်များ စီမံရန်
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-semibold bg-[#2e2217] hover:bg-[#3d2d1e] border border-[#6e5032]/70 text-[#fef3c7] transition cursor-pointer"
                  >
                    ပိတ်မည်
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {!isOnline && (
                    <div className="text-[11px] text-amber-300 text-center">
                      ⚠️ အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ပြီးမှသာ ဝယ်ယူနိုင်ပါသည်
                    </div>
                  )}
                  {isOnline && !hasEnoughGold && (
                    <div className="text-[11px] text-rose-300 text-center">
                      ရွှေဒင်္ဂါး မလုံလောက်ပါ — နောက်ထပ် 🪙 {missingGold.toLocaleString()} ရွှေ လိုအပ်ပါသည်
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={handleEnterConfirm}
                      disabled={!isOnline || !hasEnoughGold}
                      className={`flex-1 min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 ${
                        isOnline && hasEnoughGold ? UI_THEME.primaryAmberBtn : UI_THEME.disabledBtn
                      }`}
                    >
                      <Coins size={15} />
                      <span>Gold ဖြင့် ဝယ်ယူမည် (🪙 {plot.purchasePrice.toLocaleString()})</span>
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#2e2217] hover:bg-[#3d2d1e] border border-[#6e5032]/70 text-[#f3e3c6] transition cursor-pointer"
                    >
                      ပယ်ဖျက်မည်
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
