/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Hammer,
  Loader2,
  Lock,
  MapPin,
  ShieldAlert,
  Trees,
  X,
} from 'lucide-react';
import { isLegacyProtectedRecord } from '../game/data/HomesteadParcels';
import { ConnectionStatus } from '../game/multiplayer/types';
import { LandParcelDefinition, LandParcelOwnerRecord } from '../game/types';
import { SoundSynth } from '../game/utils/SoundSynth';
import { UI_THEME } from './uiTheme';

interface LandParcelModalProps {
  parcel: LandParcelDefinition;
  owner?: LandParcelOwnerRecord;
  currentUserId?: string;
  playerCoins: number;
  connectionStatus: ConnectionStatus;
  onPurchase: (parcelId: string) => Promise<{
    ok: boolean;
    message: string;
    remainingGold?: number;
  }>;
  onOpenBuildMenu: () => void;
  onClose: () => void;
}

export const LandParcelModal: React.FC<LandParcelModalProps> = ({
  parcel,
  owner,
  currentUserId,
  playerCoins,
  connectionStatus,
  onPurchase,
  onOpenBuildMenu,
  onClose,
}) => {
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(
    null
  );

  const isLegacy = isLegacyProtectedRecord(owner);
  const isOwned = Boolean(owner);
  const isMine = Boolean(
    owner && !isLegacy && currentUserId && owner.ownerId === currentUserId
  );
  const isOnline = connectionStatus === 'connected';
  const hasEnoughGold = playerCoins >= parcel.purchasePrice;

  const widthTiles = parcel.bounds.maxX - parcel.bounds.minX + 1;
  const heightTiles = parcel.bounds.maxY - parcel.bounds.minY + 1;
  const dimensionsLabel = `${widthTiles} × ${heightTiles} (${parcel.tileCount} tiles)`;

  const handleConfirmPurchase = async () => {
    if (isPurchasing || isOwned || isLegacy || !isOnline || !hasEnoughGold) {
      SoundSynth.playRustle();
      return;
    }

    setIsPurchasing(true);
    setFeedback(null);
    try {
      const res = await onPurchase(parcel.id);
      if (res.ok) {
        SoundSynth.playCoin();
        setFeedback({ type: 'success', message: res.message });
      } else {
        SoundSynth.playRustle();
        setFeedback({ type: 'error', message: res.message });
      }
    } catch {
      SoundSynth.playRustle();
      setFeedback({
        type: 'error',
        message: 'မြေကွက်ဝယ်ယူရာတွင် ဆာဗာချိတ်ဆက်မှု အမှားဖြစ်ပေါ်ခဲ့ပါသည်',
      });
    } finally {
      setIsPurchasing(false);
    }
  };

  return (
    <div className={UI_THEME.backdrop} onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${UI_THEME.panel} max-w-md`}
      >
        {/* Header */}
        <div className={UI_THEME.header}>
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${
                isLegacy
                  ? 'bg-purple-950/75 border-purple-500/55 text-purple-300'
                  : isMine
                  ? 'bg-emerald-950/75 border-emerald-600/55 text-emerald-300'
                  : isOwned
                  ? 'bg-sky-950/75 border-sky-600/55 text-sky-300'
                  : 'bg-amber-950/75 border-amber-700/55 text-amber-300'
              }`}
            >
              <Trees size={20} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white tracking-tight leading-snug line-clamp-2 break-words">
                {parcel.label}
              </h2>
              <p className="text-xs text-[#b7ad9d] leading-snug truncate">
                Homestead Land • {parcel.tierLabel} • {dimensionsLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className={UI_THEME.goldBadge}>
              <span>🪙</span>
              <span className="font-mono">{playerCoins.toLocaleString()}</span>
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
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* Parcel Details Card */}
          <div className={`${UI_THEME.subCard} p-3.5 space-y-2.5`}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#b7ad9d] flex items-center gap-1.5">
                <MapPin size={13} className="text-emerald-400 shrink-0" />
                <span>တည်နေရာ</span>
              </span>
              <span className="font-mono font-bold text-stone-200">
                X: {parcel.bounds.minX}–{parcel.bounds.maxX}, Y: {parcel.bounds.minY}–{parcel.bounds.maxY}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#b7ad9d]">မြေကွက်အကျယ်</span>
              <span className="font-mono font-semibold text-stone-200">{dimensionsLabel}</span>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#b7ad9d] flex items-center gap-1.5">
                <Coins size={13} className="text-amber-400 shrink-0" />
                <span>မြေကွက်တန်ဖိုး</span>
              </span>
              <span className="font-mono font-bold text-amber-300">
                🪙 {parcel.purchasePrice.toLocaleString()} ရွှေ
              </span>
            </div>

            <div className="pt-2 border-t border-[#342d24] flex items-center justify-between gap-2 text-xs flex-wrap">
              <span className="text-[#b7ad9d]">ပိုင်ဆိုင်မှု အခြေအနေ</span>
              {isLegacy ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500/20 border border-purple-500/45 text-purple-200 font-bold">
                  <ShieldAlert size={12} />
                  <span>မူလအဆောက်အဦး ကာကွယ်ထားသည်</span>
                </span>
              ) : isMine ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold">
                  <CheckCircle2 size={12} />
                  <span>သင်ပိုင်ဆိုင်သည် ({owner?.ownerName})</span>
                </span>
              ) : isOwned ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-500/40 text-sky-300 font-bold">
                  <Lock size={12} />
                  <span>{owner?.ownerName}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold">
                  ရွှေဖြင့် ဝယ်ယူနိုင်သည်
                </span>
              )}
            </div>
          </div>

          {/* Ownership Rules Hint */}
          <div className="text-xs text-[#c7beae] bg-[#14110e]/85 border border-[#342d24] rounded-xl p-3.5 leading-relaxed space-y-1">
            {isLegacy ? (
              <>
                <p className="text-purple-300 font-semibold">
                  🛡️ Legacy Protected Parcel
                </p>
                <p>
                  ဤမြေကွက်ပေါ်တွင် ယခင်ကစားသမားများ ဆောက်လုပ်ထားသော မူလအဆောက်အဦး/အလှဆင်ပစ္စည်းများ ရှိနေသဖြင့် ပိုင်ဆိုင်မှုကို လုံခြုံစွာ ကာကွယ်ထားပါသည်။ အသစ်ဝယ်ယူခြင်း သို့မဟုတ် အစားထိုးဆောက်လုပ်ခြင်း မပြုလုပ်နိုင်ပါ။
                </p>
              </>
            ) : isMine ? (
              <>
                <p className="text-emerald-300 font-semibold">
                  🏡 ဤမြေကွက်သည် သင့်ကိုယ်ပိုင်မြေ ဖြစ်ပါသည်။
                </p>
                <p>
                  ဤမြေကွက်အတွင်း၌ အိမ်၊ စာတိုက်ပုံး၊ သေတ္တာ၊ ခြံစည်းရိုး၊ လမ်းနှင့် အလှဆင်ပစ္စည်းများကို လွတ်လပ်စွာ တည်ဆောက်နိုင်ပါသည်။ အခြားမြေကွက်အလွတ်များကိုလည်း ထပ်မံဝယ်ယူနိုင်ပါသည်။
                </p>
              </>
            ) : isOwned ? (
              <>
                <p className="text-sky-300 font-semibold">
                  🔒 ပိုင်ရှင်: {owner?.ownerName}
                </p>
                <p>
                  အခြားကစားသမား ပိုင်ဆိုင်ထားပြီးသား Private Land ဖြစ်သောကြောင့် ဝယ်ယူခြင်းနှင့် အဆောက်အဦး ဆောက်/ရွှေ့/ဖျက်ခြင်း မပြုလုပ်နိုင်ပါ။
                </p>
              </>
            ) : (
              <>
                <p className="text-amber-200 font-semibold">
                  📜 ကိုယ်ပိုင် အခြေချမြေကွက် ဝယ်ယူပါ
                </p>
                <p>
                  ဝယ်ယူပြီးပါက ဤမြေကွက်တစ်ခုလုံးကို သင့်အမည်ဖြင့် မှတ်ပုံတင်ပေးမည်ဖြစ်ပြီး မည်သူမျှ သင့်ခွင့်ပြုချက်မရှိဘဲ ဝင်ရောက်ဆောက်လုပ်နိုင်မည် မဟုတ်ပါ။
                </p>
              </>
            )}
          </div>

          {/* Feedback Banner */}
          {feedback && (
            <div
              className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold leading-relaxed ${
                feedback.type === 'success'
                  ? 'bg-emerald-950/60 border-emerald-500/45 text-emerald-200'
                  : 'bg-rose-950/60 border-rose-500/45 text-rose-200'
              }`}
            >
              {feedback.message}
            </div>
          )}

          {/* Action Buttons (all >=44px touch targets) */}
          {isLegacy || (isOwned && !isMine) ? (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-semibold bg-[#27221b] hover:bg-[#352d24] border border-[#463c2f] text-stone-200 transition cursor-pointer"
            >
              ပိတ်မည်
            </button>
          ) : isMine ? (
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenBuildMenu();
                }}
                className={`flex-1 min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 ${UI_THEME.primaryGreenBtn}`}
              >
                <Hammer size={16} />
                <span>မြေကွက်ပေါ်တွင် ဆောက်လုပ်မည်</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#27221b] hover:bg-[#352d24] border border-[#463c2f] text-stone-200 transition cursor-pointer"
              >
                ပိတ်မည်
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {!isOnline && (
                <div className="text-[11px] text-amber-300 text-center">
                  ⚠️ အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ပြီးမှသာ မြေကွက်ဝယ်ယူနိုင်ပါသည်
                </div>
              )}
              {isOnline && !hasEnoughGold && (
                <div className="text-[11px] text-rose-300 text-center">
                  ရွှေဒင်္ဂါး မလုံလောက်ပါ — နောက်ထပ် 🪙{' '}
                  {(parcel.purchasePrice - playerCoins).toLocaleString()} ရွှေ လိုအပ်ပါသည်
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
                      <span>Gold ဖြင့် ဝယ်ယူမည် (🪙 {parcel.purchasePrice.toLocaleString()})</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#27221b] hover:bg-[#352d24] border border-[#463c2f] text-stone-200 transition cursor-pointer"
                >
                  မဝယ်သေးပါ
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
