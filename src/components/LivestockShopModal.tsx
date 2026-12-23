/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Coins,
  Info,
  Loader2,
  MapPin,
  Store,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  calculateLivestockEconomics,
  getLivestockConfig,
} from '../game/data/LivestockEconomy';
import { getRanchPlotById, RANCH_PLOTS } from '../game/data/RanchPlots';
import type { ConnectionStatus } from '../game/multiplayer/types';
import type {
  LivestockGender,
  LivestockKind,
  LivestockMerchantDef,
  RanchAnimalRecord,
  RanchAnimalsMap,
  RanchPlotsMap,
} from '../game/types';
import { SoundSynth } from '../game/utils/SoundSynth';
import { UI_THEME } from './uiTheme';

interface LivestockShopModalProps {
  merchant: LivestockMerchantDef;
  ranchPlots: RanchPlotsMap;
  ranchAnimals: RanchAnimalsMap;
  currentUserId?: string;
  playerCoins: number;
  connectionStatus: ConnectionStatus;
  onPurchase: (
    animalType: LivestockKind,
    ranchPlotId: string,
    gender: LivestockGender,
    txId: string
  ) => Promise<{
    ok: boolean;
    message: string;
    animal?: RanchAnimalRecord;
    remainingGold?: number;
  }>;
  onClose: () => void;
}

export const LivestockShopModal: React.FC<LivestockShopModalProps> = ({
  merchant,
  ranchPlots,
  ranchAnimals,
  currentUserId,
  playerCoins,
  connectionStatus,
  onPurchase,
  onClose,
}) => {
  const cfg = getLivestockConfig(merchant.animalType);
  const econSingle = useMemo(() => calculateLivestockEconomics(merchant.animalType, 1), [merchant.animalType]);
  const sampleBatchCount = merchant.animalType === 'chicken' ? 5 : merchant.animalType === 'cow' ? 3 : 2;
  const econBatch = useMemo(
    () => calculateLivestockEconomics(merchant.animalType, sampleBatchCount),
    [merchant.animalType, sampleBatchCount]
  );

  // Owned compatible Ranch Plots for this species
  const compatibleOwnedPlots = useMemo(() => {
    if (!currentUserId) return [];
    return RANCH_PLOTS.filter((plot) => {
      if (plot.plotType !== cfg.requiredPlotType) return false;
      const owner = ranchPlots[plot.id];
      return Boolean(owner && owner.status === 'owned' && owner.ownerId === currentUserId);
    });
  }, [cfg.requiredPlotType, currentUserId, ranchPlots]);

  const recommendedPlot = useMemo(
    () => getRanchPlotById(cfg.recommendedPlotId),
    [cfg.recommendedPlotId]
  );

  const [selectedPlotId, setSelectedPlotId] = useState<string>(
    compatibleOwnedPlots[0]?.id || ''
  );
  const [selectedGender, setSelectedGender] = useState<LivestockGender>(cfg.defaultGender);
  const [step, setStep] = useState<'shop' | 'confirm'>('shop');
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(
    null
  );
  const activeTxIdRef = useRef<string | null>(null);
  const submittingRef = useRef(false);

  const effectivePlotId = useMemo(() => {
    if (compatibleOwnedPlots.some((p) => p.id === selectedPlotId)) {
      return selectedPlotId;
    }
    return compatibleOwnedPlots[0]?.id || '';
  }, [compatibleOwnedPlots, selectedPlotId]);

  const effectivePlot = effectivePlotId ? getRanchPlotById(effectivePlotId) : undefined;

  const ownedAnimalsOfSpecies = useMemo(() => {
    if (!currentUserId) return [];
    return Object.values(ranchAnimals).filter(
      (a) =>
        a.ownerId === currentUserId &&
        a.animalType === merchant.animalType &&
        !a.sold &&
        a.status === 'owned'
    );
  }, [currentUserId, merchant.animalType, ranchAnimals]);

  const animalsInSelectedPlotCount = useMemo(() => {
    if (!effectivePlotId) return 0;
    return Object.values(ranchAnimals).filter(
      (a) =>
        a.ranchPlotId === effectivePlotId &&
        a.animalType === merchant.animalType &&
        !a.sold &&
        a.status === 'owned'
    ).length;
  }, [effectivePlotId, merchant.animalType, ranchAnimals]);

  const isOnline = connectionStatus === 'connected';
  const hasCompatiblePlot = compatibleOwnedPlots.length > 0 && Boolean(effectivePlot);
  const plotIsFull = hasCompatiblePlot && animalsInSelectedPlotCount >= cfg.maxPerPlot;
  const playerSpeciesFull = ownedAnimalsOfSpecies.length >= cfg.maxPerPlayer;
  const hasEnoughGold = playerCoins >= cfg.purchasePrice;
  const missingGold = Math.max(0, cfg.purchasePrice - playerCoins);
  const goldAfter = Math.max(0, playerCoins - cfg.purchasePrice);

  const canStartPurchase =
    isOnline && hasCompatiblePlot && !plotIsFull && !playerSpeciesFull && hasEnoughGold;

  const handleEnterConfirm = () => {
    if (isPurchasing) return;
    if (!isOnline) {
      SoundSynth.playRustle();
      setFeedback({
        type: 'error',
        message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ပြီးမှသာ တိရစ္ဆာန်ဝယ်ယူနိုင်ပါသည်',
      });
      return;
    }
    if (!hasCompatiblePlot) {
      SoundSynth.playRustle();
      setFeedback({
        type: 'error',
        message: `${cfg.name} ဝယ်ယူရန် ${recommendedPlot?.shortLabel || cfg.requiredPlotType} မြေကွက်ကို အရင်ဝယ်ယူရပါမည်`,
      });
      return;
    }
    if (plotIsFull) {
      SoundSynth.playRustle();
      setFeedback({
        type: 'error',
        message: `${effectivePlot?.shortLabel} တွင် ${cfg.name} အများဆုံး (${cfg.maxPerPlot} ကောင်) ပြည့်နေပါပြီ`,
      });
      return;
    }
    if (playerSpeciesFull) {
      SoundSynth.playRustle();
      setFeedback({
        type: 'error',
        message: `သင်၏ ${cfg.name} အရေအတွက် အများဆုံး (${cfg.maxPerPlayer} ကောင်) ပြည့်နေပါပြီ`,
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
    activeTxIdRef.current = `anm_${cfg.animalType}_${effectivePlotId}_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 8)}`;
    setStep('confirm');
  };

  const handleConfirmPurchase = async () => {
    if (submittingRef.current || isPurchasing || !canStartPurchase || !effectivePlotId) {
      SoundSynth.playRustle();
      return;
    }
    const txId =
      activeTxIdRef.current ||
      `anm_${cfg.animalType}_${effectivePlotId}_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 8)}`;
    activeTxIdRef.current = txId;

    submittingRef.current = true;
    setIsPurchasing(true);
    setFeedback(null);
    try {
      const res = await onPurchase(merchant.animalType, effectivePlotId, selectedGender, txId);
      if (res.ok) {
        SoundSynth.playCoin();
        setStep('shop');
        setFeedback({ type: 'success', message: res.message });
      } else {
        SoundSynth.playRustle();
        setFeedback({ type: 'error', message: res.message });
      }
    } finally {
      submittingRef.current = false;
      setIsPurchasing(false);
    }
  };

  return (
    <div
      className={UI_THEME.backdrop}
      onClick={() => {
        if (!isPurchasing) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${UI_THEME.panel} max-w-lg border-[#8c6842]/80 bg-gradient-to-b from-[#2a1f15] via-[#20170f] to-[#17110b]`}
      >
        {/* Cozy Wood/Parchment Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#6e5032]/65 bg-gradient-to-b from-[#3b2a1a]/90 to-[#291d12]/90 flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl border-2 flex items-center justify-center text-xl shrink-0 bg-[#46301b]/90 shadow-inner"
              style={{ borderColor: merchant.accentColor }}
            >
              {cfg.emoji}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Store size={14} className="text-amber-300 shrink-0" />
                <h2 className="text-sm sm:text-base font-bold text-[#fef3c7] tracking-tight truncate">
                  {merchant.shortName} — {merchant.name}
                </h2>
              </div>
              <p className="text-[11px] text-[#d6be9c] truncate">
                {merchant.title} • {merchant.categoryLabel}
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
              onClick={() => {
                if (!isPurchasing) onClose();
              }}
              className={UI_THEME.closeBtn}
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3.5 space-y-3">
          {/* Merchant Greeting */}
          <div className="rounded-xl border border-[#6e5032]/50 bg-[#322417]/70 px-3 py-2 text-xs leading-relaxed text-[#f5e7cf]">
            {merchant.greeting}
          </div>

          {step === 'shop' ? (
            <>
              {/* Main Animal Offer Card */}
              <div className="rounded-xl border border-[#735434]/65 bg-[#261c13]/90 p-3 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-base font-bold text-[#fef3c7] flex items-center gap-1.5 flex-wrap">
                      <span>{cfg.emoji}</span>
                      <span>{cfg.name}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-amber-200">
                        Baby (Age 0)
                      </span>
                    </div>
                    <p className="text-xs text-[#d6be9c] mt-0.5 leading-snug">{cfg.description}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] uppercase tracking-wide text-[#c5a983] font-semibold">
                      ဝယ်ယူဈေး
                    </div>
                    <div className="text-base font-extrabold text-amber-300 tabular-nums flex items-center justify-end gap-1">
                      <span>🪙</span>
                      <span>{cfg.purchasePrice.toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {/* Economy Metrics Grid — Clearly Separating Gross Revenue vs Feed Cost vs Net Profit */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
                  <div className="rounded-lg border border-[#6e5032]/50 bg-[#1a130d]/85 p-2">
                    <div className="text-[10px] text-[#c5a983] font-semibold">ကြီးထွားချိန်</div>
                    <div className="font-bold text-[#fef3c7]">
                      {cfg.growthDurationDays.min}–{cfg.growthDurationDays.max} Days
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#6e5032]/50 bg-[#1a130d]/85 p-2">
                    <div className="text-[10px] text-[#c5a983] font-semibold">အရွယ်ရောက် ရောင်းဈေး</div>
                    <div className="font-bold text-emerald-300">
                      🪙 {cfg.adultSalePrice.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#6e5032]/50 bg-[#1a130d]/85 p-2">
                    <div className="text-[10px] text-[#c5a983] font-semibold">အစာစရိတ် / ရက်</div>
                    <div className="font-bold text-rose-300">
                      -🪙 {cfg.feedRequirement.feedCostPerDay} / Day
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#6e5032]/50 bg-[#1a130d]/85 p-2">
                    <div className="text-[10px] text-[#c5a983] font-semibold">နေ့စဉ် ထုတ်ကုန်</div>
                    <div className="font-bold text-[#fef3c7]">
                      {cfg.dailyProduction.enabled
                        ? `${cfg.dailyProduction.minUnitsPerGameDay}–${cfg.dailyProduction.maxUnitsPerGameDay} ${cfg.dailyProduction.unitLabel}`
                        : 'မရှိ (ရင်းနှီးမြှုပ်နှံမှု)'}
                    </div>
                  </div>
                </div>

                {/* Transparent Gross vs Net Economics Breakdown */}
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/35 p-2.5 space-y-1.5 text-[11px]">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-200">
                    <TrendingUp size={13} className="text-emerald-400" />
                    <span>စီးပွားရေး ခန့်မှန်းချက် (Gross vs Net — Feed Cost ခွဲခြားဖော်ပြချက်)</span>
                  </div>
                  {cfg.dailyProduction.enabled ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-emerald-100/90">
                      <div>
                        • <strong>1 ကောင် Gross / Day:</strong>{' '}
                        {econSingle.grossDailyRevenueMin}–{econSingle.grossDailyRevenueMax} Gold (avg{' '}
                        {econSingle.grossDailyRevenueAvg})
                      </div>
                      <div>
                        • <strong>1 ကောင် Net / Day:</strong>{' '}
                        {econSingle.netDailyRevenueMin}–{econSingle.netDailyRevenueMax} Gold (avg{' '}
                        {econSingle.netDailyRevenueAvg})
                      </div>
                      <div>
                        • <strong>{sampleBatchCount} ကောင် ရင်းနှီးမှု:</strong>{' '}
                        🪙 {econBatch.totalInvestment.toLocaleString()} ({econBatch.grossDailyRevenueMin}–
                        {econBatch.grossDailyRevenueMax} Gross / Day)
                      </div>
                      <div>
                        • <strong>အရင်းကျေချိန် (Break-even):</strong> ~
                        {econSingle.breakEvenProductionDaysGross}d Gross / ~
                        {econSingle.breakEvenProductionDaysNet}d Net
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1 text-emerald-100/90">
                      <div>
                        • <strong>ရောင်းချမှုအကျိုး (Live Animal Resale):</strong> ဝယ်ဈေး{' '}
                        {cfg.purchasePrice.toLocaleString()} → အရွယ်ရောက်{' '}
                        {cfg.adultSalePrice.toLocaleString()} (+
                        {econSingle.adultSaleGrossProfit.toLocaleString()} Gross / +
                        {econSingle.adultSaleNetProfitAfterGrowthFeed.toLocaleString()} Net after avg{' '}
                        {cfg.growthDurationDays.avg}d feed)
                      </div>
                      <div className="text-[10.5px] text-amber-200/90">
                        • Live Animal Sale နှင့် Future Meat Product Sale ကို ခွဲခြားထားပြီး တိရစ္ဆာန်တစ်ကောင်ကို
                        တစ်ကြိမ်သာ ရောင်းချနိုင်ပါမည် (Step 90)။
                      </div>
                    </div>
                  )}
                </div>

                {/* Future Step 88–89 Notice (No fake live controls) */}
                <div className="flex items-start gap-2 rounded-lg border border-sky-500/30 bg-sky-950/35 px-2.5 py-2 text-[11px] text-sky-100/90">
                  <Info size={14} className="text-sky-300 shrink-0 mt-0.5" />
                  <div>
                    <strong>Step 88–89 ကြိုတင်အချက်အလက်:</strong> {cfg.requiredStructureLabel} ဆောက်လုပ်မှု၊
                    အစာကျွေးမှု၊ ကြီးထွားမှု၊ သားဖောက်မှု ({cfg.breeding.offspringLabel}, cooldown{' '}
                    {cfg.breeding.cooldownDays}d) နှင့် ထုတ်ကုန်စုဆောင်းမှုတို့သည် လာမည့် Step 88–90 တွင်
                    ပါဝင်လာပါမည်။ အစာမကျွေးမိပါက ထုတ်လုပ်မှုသာ ရပ်နားမည်ဖြစ်ပြီး အလိုအလျောက် မသေဆုံးပါ။
                  </div>
                </div>
              </div>

              {/* Ranch Plot Assignment & Gender Selection */}
              <div className="rounded-xl border border-[#735434]/65 bg-[#261c13]/90 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#fef3c7] flex items-center gap-1.5">
                    <MapPin size={13} className="text-amber-300" />
                    <span>ထားရှိမည့် Ranch မြေကွက် ရွေးချယ်ရန်</span>
                  </div>
                  <span className="text-[11px] text-[#d6be9c] font-semibold">
                    ပိုင်ဆိုင်မှု: {ownedAnimalsOfSpecies.length}/{cfg.maxPerPlayer}
                  </span>
                </div>

                {hasCompatiblePlot ? (
                  <div className="space-y-2">
                    <select
                      value={effectivePlotId}
                      onChange={(e) => setSelectedPlotId(e.target.value)}
                      className="w-full rounded-lg border border-[#8c6842]/70 bg-[#1a130d] px-2.5 py-2 text-xs font-semibold text-[#fef3c7]"
                    >
                      {compatibleOwnedPlots.map((p) => {
                        const cnt = Object.values(ranchAnimals).filter(
                          (a) =>
                            a.ranchPlotId === p.id &&
                            a.animalType === merchant.animalType &&
                            !a.sold &&
                            a.status === 'owned'
                        ).length;
                        return (
                          <option key={p.id} value={p.id}>
                            {p.shortLabel} ({cnt}/{cfg.maxPerPlot} {cfg.pluralName})
                          </option>
                        );
                      })}
                    </select>

                    {/* Optional Gender Selection for future breeding */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[#f5e7cf] font-semibold">
                        ကျား/မ ရွေးချယ်မှု (သားဖောက်ရန်)
                      </span>
                      <div className="flex items-center gap-1.5">
                        {(['female', 'male'] as LivestockGender[]).map((g) => {
                          const active = selectedGender === g;
                          return (
                            <button
                              key={g}
                              type="button"
                              onClick={() => setSelectedGender(g)}
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
                                active
                                  ? 'bg-amber-600/90 text-[#fffbeb] border-amber-400'
                                  : 'bg-[#1a130d] text-[#d6be9c] border-[#6e5032]/70 hover:bg-[#322417]'
                              }`}
                            >
                              {g === 'female' ? '♀ Female' : '♂ Male'}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-950/45 px-2.5 py-2 text-xs text-amber-100">
                    <AlertCircle size={15} className="text-amber-300 shrink-0 mt-0.5" />
                    <div>
                      <strong>Browse Mode:</strong> {cfg.name} ဝယ်ယူရန်{' '}
                      <strong>{recommendedPlot?.shortLabel || cfg.requiredPlotType}</strong> (🪙{' '}
                      {(recommendedPlot?.purchasePrice ?? 0).toLocaleString()} Gold) မြေကွက်ကို Step 86
                      ဆိုင်းဘုတ်တွင် အရင်ဝယ်ယူပိုင်ဆိုင်ရန် လိုအပ်ပါသည်။
                    </div>
                  </div>
                )}
              </div>

              {/* Owned Animals Summary (Read-Only) */}
              {ownedAnimalsOfSpecies.length > 0 && (
                <div className="rounded-xl border border-[#6e5032]/55 bg-[#221911]/85 p-2.5 space-y-1.5">
                  <div className="text-[11px] font-bold text-[#fef3c7]">
                    သင့် Ranch ပေါ်ရှိ {cfg.name} များ ({ownedAnimalsOfSpecies.length} ကောင်)
                  </div>
                  <div className="max-h-24 overflow-y-auto space-y-1">
                    {ownedAnimalsOfSpecies.map((a) => {
                      const pDef = getRanchPlotById(a.ranchPlotId);
                      return (
                        <div
                          key={a.animalId}
                          className="flex items-center justify-between text-[11px] px-2 py-1 rounded bg-[#1a130d]/85 border border-[#6e5032]/40"
                        >
                          <span className="font-semibold text-[#fef3c7]">
                            {cfg.emoji} {a.gender === 'female' ? '♀' : '♂'} {cfg.name}{' '}
                            <span className="text-[#c5a983]/80">#{a.animalId.slice(-5)}</span>
                          </span>
                          <span className="text-[#d6be9c]">
                            {pDef?.shortLabel || a.ranchPlotId} • {a.growthStage.toUpperCase()}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Confirmation Step */
            <div className="rounded-xl border border-amber-500/45 bg-[#281d13]/95 p-4 space-y-3">
              <div className="flex items-center gap-2 text-[#fef3c7] font-bold text-sm">
                <button
                  type="button"
                  disabled={isPurchasing}
                  onClick={() => setStep('shop')}
                  className="p-1 rounded-lg border border-[#8c6842]/70 hover:bg-[#3a2a1b]"
                  aria-label="Back"
                >
                  <ArrowLeft size={14} />
                </button>
                <span>ဝယ်ယူမှု အတည်ပြုချက်</span>
              </div>

              <div className="space-y-1.5 text-xs text-[#f5e7cf] border-y border-[#6e5032]/55 py-2.5">
                <div className="flex justify-between">
                  <span>တိရစ္ဆာန်</span>
                  <span className="font-bold text-[#fef3c7]">
                    {cfg.emoji} {cfg.name} ({selectedGender === 'female' ? '♀ Female' : '♂ Male'}, Baby)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>ထားရှိမည့်မြေကွက်</span>
                  <span className="font-bold text-[#fef3c7]">{effectivePlot?.shortLabel || effectivePlotId}</span>
                </div>
                <div className="flex justify-between">
                  <span>လက်ရှိရွှေ</span>
                  <span className="font-bold tabular-nums">🪙 {playerCoins.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-rose-300">
                  <span>ကျသင့်ငွေ</span>
                  <span className="font-bold tabular-nums">-🪙 {cfg.purchasePrice.toLocaleString()}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-[#6e5032]/45 text-emerald-300">
                  <span className="font-bold">ကျန်ရှိမည့်ရွှေ</span>
                  <span className="font-extrabold tabular-nums">🪙 {goldAfter.toLocaleString()}</span>
                </div>
              </div>

              <p className="text-[11px] text-[#d6be9c] leading-snug">
                ဝယ်ယူမှုကို ဆာဗာမှ အတည်ပြုမှတ်တမ်းတင်မည်ဖြစ်ပြီး တိရစ္ဆာန်သည် သင်၏ {effectivePlot?.shortLabel}{' '}
                မြေကွက်အောက်တွင် Baby (Age 0) အဖြစ် စတင်ပိုင်ဆိုင်မည်ဖြစ်ပါသည်။
              </p>
            </div>
          )}

          {/* Feedback Banner */}
          {feedback && (
            <div
              className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                feedback.type === 'success'
                  ? 'bg-emerald-950/75 border-emerald-500/45 text-emerald-200'
                  : 'bg-rose-950/75 border-rose-500/45 text-rose-200'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-300" />
              ) : (
                <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-300" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2 px-4 sm:px-5 py-3 border-t border-[#6e5032]/65 bg-[#291d12]/90 shrink-0">
          <button
            type="button"
            disabled={isPurchasing}
            onClick={step === 'confirm' ? () => setStep('shop') : onClose}
            className="px-3.5 py-2 rounded-lg border border-[#8c6842]/70 bg-[#3a2a1b] text-xs font-bold text-[#f5e7cf] hover:bg-[#493420] disabled:opacity-50"
          >
            {step === 'confirm' ? 'နောက်သို့' : 'ပိတ်ရန်'}
          </button>

          {step === 'shop' ? (
            <button
              type="button"
              disabled={!canStartPurchase}
              onClick={handleEnterConfirm}
              className="px-4 py-2 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-45 disabled:cursor-not-allowed bg-emerald-700 hover:bg-emerald-600 border-emerald-500/70 text-[#fefce8]"
            >
              <Coins size={14} />
              <span>
                {!hasCompatiblePlot
                  ? `${recommendedPlot?.shortLabel || 'Ranch Plot'} လိုအပ်သည်`
                  : !hasEnoughGold
                  ? `ရွှေ ${missingGold.toLocaleString()} လိုသေးသည်`
                  : plotIsFull
                  ? 'မြေကွက် ပြည့်နေပြီ'
                  : playerSpeciesFull
                  ? 'အများဆုံး ပြည့်နေပြီ'
                  : `${cfg.name} ဝယ်ယူရန် (🪙 ${cfg.purchasePrice.toLocaleString()})`}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isPurchasing}
              onClick={handleConfirmPurchase}
              className="px-4 py-2 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-55 bg-emerald-700 hover:bg-emerald-600 border-emerald-500/70 text-[#fefce8]"
            >
              {isPurchasing ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>လုပ်ဆောင်နေသည်...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={14} />
                  <span>အတည်ပြုဝယ်ယူမည်</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
