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
  Wheat,
  X,
} from 'lucide-react';
import {
  calculateLivestockEconomics,
  getLivestockConfig,
} from '../game/data/LivestockEconomy';
import {
  FEED_LABEL_MY,
  getFeedItemForAnimal,
  LIVESTOCK_BREEDING_RUNTIME_CONFIG,
} from '../game/data/LivestockBreedingConfig';
import { getRanchPlotById, RANCH_PLOTS } from '../game/data/RanchPlots';
import type { ConnectionStatus } from '../game/multiplayer/types';
import type {
  InventorySlot,
  LivestockFeedItemId,
  LivestockGender,
  LivestockKind,
  LivestockMerchantDef,
  RanchAnimalRecord,
  RanchAnimalsMap,
  RanchPlotsMap,
} from '../game/types';
import { SoundSynth } from '../game/utils/SoundSynth';
import { UI_THEME } from './uiTheme';

const FEED_EMOJI: Record<LivestockFeedItemId, string> = {
  chicken_feed: '🌾',
  pig_feed: '🥔',
  cow_feed: '🌿',
};

const FEED_DESC_MY: Record<LivestockFeedItemId, string> = {
  chicken_feed: 'ကြက်များ နေ့စဉ် ကြီးထွားကျန်းမာပြီး ကြက်ဥထွက်ရှိစေရန် အသုံးပြုသည်',
  pig_feed: 'ဝက်များ နေ့စဉ် ကြီးထွားကျန်းမာစေရန် အသုံးပြုသည်',
  cow_feed: 'နွားများ နေ့စဉ် ကြီးထွားကျန်းမာပြီး နွားနို့ထွက်ရှိစေရန် အသုံးပြုသည်',
};

function countFeedInInventory(slots: InventorySlot[], itemId: LivestockFeedItemId): number {
  let total = 0;
  for (const s of slots) {
    if (s && s.item === itemId && s.quantity > 0) total += s.quantity;
  }
  return total;
}

interface LivestockShopModalProps {
  merchant: LivestockMerchantDef;
  ranchPlots: RanchPlotsMap;
  ranchAnimals: RanchAnimalsMap;
  inventorySlots: InventorySlot[];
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
  onBuyFeed: (
    itemId: LivestockFeedItemId,
    quantity: number
  ) => Promise<{ ok: boolean; message: string }>;
  onClose: () => void;
}

export const LivestockShopModal: React.FC<LivestockShopModalProps> = ({
  merchant,
  ranchPlots,
  ranchAnimals,
  inventorySlots,
  currentUserId,
  playerCoins,
  connectionStatus,
  onPurchase,
  onBuyFeed,
  onClose,
}) => {
  const cfg = getLivestockConfig(merchant.animalType);
  const feedItemId = getFeedItemForAnimal(merchant.animalType);
  const feedUnitPrice = LIVESTOCK_BREEDING_RUNTIME_CONFIG[merchant.animalType].feedPrice;
  const ownedFeedQty = useMemo(
    () => countFeedInInventory(inventorySlots, feedItemId),
    [inventorySlots, feedItemId]
  );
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

  const [shopTab, setShopTab] = useState<'animals' | 'feed'>('animals');
  const [feedQty, setFeedQty] = useState<number>(5);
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

  const totalFeedCost = feedUnitPrice * feedQty;
  const canAffordFeed = playerCoins >= totalFeedCost;
  const missingFeedGold = Math.max(0, totalFeedCost - playerCoins);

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

  const handleBuyFeed = async () => {
    if (submittingRef.current || isPurchasing) return;
    if (!isOnline) {
      SoundSynth.playRustle();
      setFeedback({
        type: 'error',
        message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ပြီးမှသာ အစာဝယ်ယူနိုင်ပါသည်',
      });
      return;
    }
    if (!canAffordFeed) {
      SoundSynth.playRustle();
      setFeedback({
        type: 'error',
        message: `ရွှေဒင်္ဂါး မလုံလောက်ပါ — နောက်ထပ် 🪙 ${missingFeedGold.toLocaleString()} ရွှေ လိုအပ်ပါသည်`,
      });
      return;
    }
    submittingRef.current = true;
    setIsPurchasing(true);
    setFeedback(null);
    try {
      const res = await onBuyFeed(feedItemId, feedQty);
      if (res.ok) {
        SoundSynth.playCoin();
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
        className={`${UI_THEME.panel} max-w-lg max-h-[90dvh] flex flex-col border-[#8c6842]/80 bg-gradient-to-b from-[#2a1f15] via-[#20170f] to-[#17110b]`}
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
                  {merchant.nameMy && merchant.shortLabelMy
                    ? `${merchant.nameMy} • ${merchant.shortLabelMy}`
                    : `${merchant.shortName} — ${merchant.name}`}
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

        {/* Step 93: Clean Merchant Mode Tabs — Buy Animals vs Buy Matching Feed */}
        <div className="px-3.5 sm:px-5 pt-2.5 pb-2 border-b border-[#6e5032]/50 bg-[#22180f]/95 flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isPurchasing}
            onClick={() => {
              setShopTab('animals');
              setStep('shop');
              setFeedback(null);
            }}
            className={`flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              shopTab === 'animals'
                ? 'bg-amber-600/85 border-amber-400/80 text-[#fffbeb]'
                : 'bg-[#1a130d] border-[#6e5032]/65 text-[#d6be9c] hover:bg-[#312316]'
            }`}
          >
            <span>{cfg.emoji}</span>
            <span>တိရစ္ဆာန်ဝယ်ရန်</span>
          </button>
          <button
            type="button"
            disabled={isPurchasing}
            onClick={() => {
              setShopTab('feed');
              setStep('shop');
              setFeedback(null);
            }}
            className={`flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              shopTab === 'feed'
                ? 'bg-emerald-700/85 border-emerald-400/75 text-[#fefce8]'
                : 'bg-[#1a130d] border-[#6e5032]/65 text-[#d6be9c] hover:bg-[#312316]'
            }`}
          >
            <Wheat size={14} className="shrink-0" />
            <span>{FEED_LABEL_MY[feedItemId]}</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-3 space-y-2.5 overscroll-contain">
          {/* Compact Merchant Greeting */}
          <p className="text-[11px] leading-snug text-[#d6be9c] px-0.5 line-clamp-2">
            {merchant.greeting}
          </p>

          {shopTab === 'feed' ? (
            <div className="space-y-2.5">
              <div className="rounded-xl border border-[#735434]/65 bg-[#261c13]/90 p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-base font-bold text-[#fef3c7] flex items-center gap-1.5 flex-wrap">
                      <span className="text-lg">{FEED_EMOJI[feedItemId]}</span>
                      <span>{FEED_LABEL_MY[feedItemId]}</span>
                    </div>
                    <p className="text-xs text-[#d6be9c] mt-0.5 leading-snug">
                      {FEED_DESC_MY[feedItemId]}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] uppercase tracking-wide text-[#c5a983] font-semibold">
                      တစ်ထုပ်ဈေး
                    </div>
                    <div className="text-base font-extrabold text-amber-300 tabular-nums flex items-center justify-end gap-1">
                      <span>🪙</span>
                      <span>{feedUnitPrice.toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {/* Inventory Stock & Quantity Picker */}
                <div className="rounded-lg border border-[#6e5032]/55 bg-[#1a130d]/85 p-2.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#d6be9c] font-semibold">အိတ်ထဲရှိ လက်ရှိအရေအတွက်</span>
                    <span className="px-2 py-0.5 rounded bg-[#2f2217] border border-[#6e5032]/60 font-mono font-bold text-[#fef3c7]">
                      {ownedFeedQty} ထုပ်
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[#f5e7cf] font-semibold">ဝယ်ယူမည့် အရေအတွက်</span>
                    <div className="flex items-center gap-1.5">
                      {[1, 5, 10].map((n) => (
                        <button
                          key={n}
                          type="button"
                          disabled={isPurchasing}
                          onClick={() => {
                            setFeedQty(n);
                            setFeedback(null);
                          }}
                          className={`min-h-[38px] min-w-[46px] px-2.5 py-1 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                            feedQty === n
                              ? 'bg-amber-600/90 border-amber-400 text-[#fffbeb]'
                              : 'bg-[#251a11] border-[#6e5032]/70 text-[#d6be9c] hover:bg-[#362618]'
                          }`}
                        >
                          ×{n}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#5e4429]/50 space-y-1 text-xs">
                    <div className="flex justify-between text-[#f5e7cf]">
                      <span>စုစုပေါင်း ကျသင့်ငွေ</span>
                      <span className="font-extrabold text-amber-300 font-mono tabular-nums">
                        🪙 {totalFeedCost.toLocaleString()} Gold
                      </span>
                    </div>
                    <div className="flex justify-between text-[#cbb495] text-[11px]">
                      <span>ဝယ်ပြီးကျန်မည့် ရွှေ</span>
                      <span className="font-mono tabular-nums">
                        🪙 {Math.max(0, playerCoins - totalFeedCost).toLocaleString()} Gold
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2 rounded-lg border border-sky-500/35 bg-sky-950/35 px-2.5 py-2 text-[11px] text-sky-100/95">
                  <Info size={14} className="text-sky-300 shrink-0 mt-0.5" />
                  <span>
                    ဝယ်ယူထားသော အစာသည် Inventory ထဲသို့ (Slot 48 / Stack 99 အထိ) တိုက်ရိုက်ရောက်ရှိပါမည်။ အလိုအလျောက် အစာမကျွေး၊ Gold မဖြတ်ပါ — Ranch Management မှ ကိုယ်တိုင်ကျွေးနိုင်ပါသည်။
                  </span>
                </div>
              </div>
            </div>
          ) : step === 'shop' ? (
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

                {/* Collapsible Detailed Economics & Breeding Guide (keeps modal crisp on mobile) */}
                <details className="rounded-lg border border-[#6e5032]/55 bg-[#1a130d]/70 px-2.5 py-2 text-[11px] group">
                  <summary className="cursor-pointer font-bold text-[#fde68a] flex items-center gap-1.5 select-none list-none">
                    <TrendingUp size={13} className="text-emerald-400 shrink-0" />
                    <span>စီးပွားရေး ခန့်မှန်းချက်နှင့် အသေးစိတ် (နှိပ်၍ ဖွင့်ကြည့်ရန်)</span>
                  </summary>
                  <div className="pt-2 mt-2 border-t border-[#5e4429]/50 space-y-2">
                    {cfg.dailyProduction.enabled ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-emerald-100/90">
                        <div>
                          · <strong>Gross/Day:</strong> {econSingle.grossDailyRevenueMin}–
                          {econSingle.grossDailyRevenueMax}G (avg {econSingle.grossDailyRevenueAvg})
                        </div>
                        <div>
                          · <strong>Net/Day:</strong> {econSingle.netDailyRevenueMin}–
                          {econSingle.netDailyRevenueMax}G (avg {econSingle.netDailyRevenueAvg})
                        </div>
                        <div>
                          · <strong>{sampleBatchCount} ကောင် ရင်းနှီးမှု:</strong> 🪙{' '}
                          {econBatch.totalInvestment.toLocaleString()}
                        </div>
                        <div>
                          · <strong>Break-even:</strong> ~{econSingle.breakEvenProductionDaysGross}d Gross / ~
                          {econSingle.breakEvenProductionDaysNet}d Net
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1 text-emerald-100/90">
                        <div>
                          · <strong>Live Sale:</strong> {cfg.purchasePrice.toLocaleString()} →{' '}
                          {cfg.adultSalePrice.toLocaleString()} (+
                          {econSingle.adultSaleGrossProfit.toLocaleString()} Gross / +
                          {econSingle.adultSaleNetProfitAfterGrowthFeed.toLocaleString()} Net)
                        </div>
                        <div className="text-[10.5px] text-amber-200/90">
                          · တိရစ္ဆာန်တစ်ကောင်ကို တစ်ကြိမ်သာ အရှင်ရောင်းချနိုင်ပါသည်။
                        </div>
                      </div>
                    )}
                    <div className="flex items-start gap-1.5 text-[10.5px] text-sky-200/90 pt-1">
                      <Info size={13} className="text-sky-300 shrink-0 mt-0.5" />
                      <span>
                        {cfg.requiredStructureLabel}၊ အစာကျွေး၊ ကြီးထွားမှု၊ သားဖောက် ({cfg.breeding.offspringLabel}, cooldown{' '}
                        {cfg.breeding.cooldownDays}d) နှင့် ထွက်ကုန်သိမ်းယူမှုတို့ကို Ranch Management မှ စီမံနိုင်သည်။ အစာမကျွေးမိပါက အလိုအလျောက် မသေဆုံးပါ။
                      </span>
                    </div>
                  </div>
                </details>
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

        {/* Sticky Footer Actions */}
        <div className="flex items-center justify-end gap-2 px-4 sm:px-5 py-3 border-t border-[#6e5032]/65 bg-[#241910]/95 shrink-0">
          <button
            type="button"
            disabled={isPurchasing}
            onClick={step === 'confirm' ? () => setStep('shop') : onClose}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-[#8c6842]/70 bg-[#3a2a1b] text-xs font-bold text-[#f5e7cf] hover:bg-[#493420] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {step === 'confirm' ? 'နောက်သို့' : 'ပိတ်ရန်'}
          </button>

          {shopTab === 'feed' ? (
            <button
              type="button"
              disabled={!isOnline || !canAffordFeed || isPurchasing}
              onClick={handleBuyFeed}
              className="min-h-[42px] flex-1 sm:flex-none justify-center px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-45 disabled:cursor-not-allowed bg-emerald-700 hover:bg-emerald-600 border-emerald-500/70 text-[#fefce8] whitespace-nowrap cursor-pointer"
            >
              {isPurchasing ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>လုပ်ဆောင်နေသည်...</span>
                </>
              ) : (
                <>
                  <Coins size={14} className="shrink-0" />
                  <span className="truncate">
                    {!isOnline
                      ? 'ဆာဗာ ချိတ်ဆက်ရန်လိုသည်'
                      : !canAffordFeed
                      ? `ရွှေ ${missingFeedGold.toLocaleString()} လိုသေးသည်`
                      : `${FEED_LABEL_MY[feedItemId]} ×${feedQty} ဝယ်မည် (${totalFeedCost.toLocaleString()}G)`}
                  </span>
                </>
              )}
            </button>
          ) : step === 'shop' ? (
            <button
              type="button"
              disabled={!canStartPurchase}
              onClick={handleEnterConfirm}
              className="min-h-[42px] flex-1 sm:flex-none justify-center px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-45 disabled:cursor-not-allowed bg-emerald-700 hover:bg-emerald-600 border-emerald-500/70 text-[#fefce8] whitespace-nowrap cursor-pointer"
            >
              <Coins size={14} className="shrink-0" />
              <span className="truncate">
                {!hasCompatiblePlot
                  ? `${recommendedPlot?.shortLabel || 'Ranch Plot'} လိုအပ်သည်`
                  : !hasEnoughGold
                  ? `ရွှေ ${missingGold.toLocaleString()} လိုသေးသည်`
                  : plotIsFull
                  ? 'မြေကွက် ပြည့်နေပြီ'
                  : playerSpeciesFull
                  ? 'အများဆုံး ပြည့်နေပြီ'
                  : `ဝယ်ယူရန် (🪙 ${cfg.purchasePrice.toLocaleString()})`}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isPurchasing}
              onClick={handleConfirmPurchase}
              className="min-h-[42px] flex-1 sm:flex-none justify-center px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-55 bg-emerald-700 hover:bg-emerald-600 border-emerald-500/70 text-[#fefce8] whitespace-nowrap cursor-pointer"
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
