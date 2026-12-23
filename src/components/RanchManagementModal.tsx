/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BarChart3,
  CheckCircle2,
  Clock,
  Coins,
  Hammer,
  Heart,
  Loader2,
  Lock,
  MapPin,
  Move,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  Wheat,
  X,
} from 'lucide-react';
import {
  ANIMAL_LABEL_MY,
  FEED_LABEL_MY,
  getFeedItemForAnimal,
  isAnimalReadyForBreeding,
  LIVESTOCK_BREEDING_RUNTIME_CONFIG,
  LIVESTOCK_FEED_ITEM_IDS,
  resolveTargetGrowthDays,
} from '../game/data/LivestockBreedingConfig';
import { LIVESTOCK_ECONOMY_CONFIG } from '../game/data/LivestockEconomy';
import {
  computeRanchEconomySummary,
  getLiveAnimalSalePrice,
  getProductSpecForBuilding,
  RANCH_PRODUCT_ITEM_IDS,
  RANCH_PRODUCT_SPECS,
} from '../game/data/RanchEconomyConfig';
import {
  findSuggestedRanchBuildingSpot,
  getBuildingTypeForPlotType,
  isBuildingFootprintInPlot,
  RANCH_BUILDING_CATALOG,
} from '../game/data/RanchBuildings';
import { RANCH_PLOT_TYPE_LABELS_MY } from '../game/data/RanchPlots';
import type { ConnectionStatus } from '../game/multiplayer/types';
import { computeWorldClockSnapshot } from '../game/systems/WorldClockShared';
import type {
  InventorySlot,
  LivestockFeedItemId,
  RanchAnimalRecord,
  RanchAnimalsMap,
  RanchBreedingJobRecord,
  RanchBreedingJobsMap,
  RanchBuildingRecord,
  RanchBuildingsMap,
  RanchBuildingType,
  RanchEconomyPlayerLedger,
  RanchEconomyTimeWindow,
  RanchEconomyTransactionType,
  RanchPlotDefinition,
  RanchPlotsMap,
  RanchProductItemId,
  RanchProductStorageMap,
} from '../game/types';
import { SoundSynth } from '../game/utils/SoundSynth';
import { UI_THEME } from './uiTheme';

interface RanchManagementModalProps {
  plot: RanchPlotDefinition;
  ranchPlots: RanchPlotsMap;
  ranchBuildings: RanchBuildingsMap;
  ranchAnimals: RanchAnimalsMap;
  ranchBreedingJobs: RanchBreedingJobsMap;
  ranchProductStorage: RanchProductStorageMap;
  ranchEconomyLedger: RanchEconomyPlayerLedger | null;
  currentGameDay?: number;
  playerCoins: number;
  inventorySlots: InventorySlot[];
  currentUserId?: string;
  connectionStatus: ConnectionStatus;
  onPlaceBuilding: (
    type: RanchBuildingType,
    ranchPlotId: string,
    tileX: number,
    tileY: number
  ) => Promise<{ ok: boolean; message: string; building?: RanchBuildingRecord }>;
  onMoveBuilding: (
    buildingId: string,
    tileX: number,
    tileY: number
  ) => Promise<{ ok: boolean; message: string; building?: RanchBuildingRecord }>;
  onRemoveBuilding: (buildingId: string) => Promise<{ ok: boolean; message: string }>;
  onAssignAnimal: (
    animalId: string,
    buildingId: string | null
  ) => Promise<{ ok: boolean; message: string; animal?: RanchAnimalRecord }>;
  onBuyFeed: (
    itemId: LivestockFeedItemId,
    quantity: number
  ) => Promise<{ ok: boolean; message: string }>;
  onFeedAnimals: (params: {
    animalIds?: string[];
    ranchPlotId?: string;
    buildingId?: string;
  }) => Promise<{ ok: boolean; message: string; fedAnimalIds: string[]; skippedAnimalIds: string[] }>;
  onStartBreeding: (
    maleAnimalId: string,
    femaleAnimalId: string
  ) => Promise<{ ok: boolean; message: string; job?: RanchBreedingJobRecord }>;
  onCollectProducts: (buildingId: string) => Promise<{
    ok: boolean;
    message: string;
    collectedQty: number;
    remainingPending: number;
    partial?: boolean;
  }>;
  onSellProducts: (params: {
    productId: RanchProductItemId;
    source?: 'inventory' | 'storage';
    buildingId?: string;
    quantity?: number;
    sellAll?: boolean;
  }) => Promise<{ ok: boolean; message: string; goldEarned: number }>;
  onSellLiveAnimal: (animalId: string) => Promise<{
    ok: boolean;
    message: string;
    goldEarned: number;
  }>;
  onClose: () => void;
}

type RanchModalTab = 'shelter' | 'care' | 'feed_shop' | 'breeding' | 'products' | 'economy';

const TX_TYPE_LABEL_MY: Record<RanchEconomyTransactionType, string> = {
  product_produced: 'ထွက်ကုန် ထွက်ရှိ',
  product_collected: 'ထွက်ကုန် သိမ်းယူ',
  product_sale: 'ထွက်ကုန် ရောင်းချ',
  live_animal_sale: 'တိရစ္ဆာန် ရောင်းချ',
  feed_purchase: 'အစာ ဝယ်ယူ',
  animal_purchase: 'တိရစ္ဆာန် ဝယ်ယူ',
};

const STAGE_LABEL_MY: Record<string, string> = {
  baby: 'သားပေါက်',
  juvenile: 'ကြီးထွားဆဲ',
  adult: 'အရွယ်ရောက်',
};

const FEED_EMOJI: Record<LivestockFeedItemId, string> = {
  chicken_feed: '🌾',
  pig_feed: '🥔',
  cow_feed: '🌿',
};

const FEED_DESC_MY: Record<LivestockFeedItemId, string> = {
  chicken_feed: 'ကြက်များ နေ့စဉ် ကြီးထွားကျန်းမာစေရန် အသုံးပြုသည်',
  pig_feed: 'ဝက်များ နေ့စဉ် ကြီးထွားကျန်းမာစေရန် အသုံးပြုသည်',
  cow_feed: 'နွားများ နေ့စဉ် ကြီးထွားကျန်းမာစေရန် အသုံးပြုသည်',
};

const JOB_STATUS_MY: Record<string, { label: string; cls: string }> = {
  gestating: {
    label: 'ကိုယ်ဝန်ဆောင်နေဆဲ',
    cls: 'bg-amber-500/20 border-amber-500/45 text-amber-200',
  },
  waiting_capacity: {
    label: 'ခြံနေရာလွတ် စောင့်ဆိုင်းနေ',
    cls: 'bg-sky-500/20 border-sky-500/45 text-sky-200',
  },
  completed: {
    label: 'မွေးဖွားပြီးစီး',
    cls: 'bg-emerald-500/20 border-emerald-500/45 text-emerald-200',
  },
  cancelled: {
    label: 'ပယ်ဖျက်ပြီး',
    cls: 'bg-rose-500/20 border-rose-500/45 text-rose-200',
  },
};

function countItemInInventory(slots: InventorySlot[], itemId: string): number {
  let total = 0;
  for (const s of slots) {
    if (s && s.item === itemId && s.quantity > 0) total += s.quantity;
  }
  return total;
}

export const RanchManagementModal: React.FC<RanchManagementModalProps> = ({
  plot,
  ranchPlots,
  ranchBuildings,
  ranchAnimals,
  ranchBreedingJobs,
  ranchProductStorage,
  ranchEconomyLedger,
  currentGameDay,
  playerCoins,
  inventorySlots,
  currentUserId,
  connectionStatus,
  onPlaceBuilding,
  onMoveBuilding,
  onRemoveBuilding,
  onAssignAnimal,
  onBuyFeed,
  onFeedAnimals,
  onStartBreeding,
  onCollectProducts,
  onSellProducts,
  onSellLiveAnimal,
  onClose,
}) => {
  const clockSnap = computeWorldClockSnapshot(Date.now());
  const gameDay = currentGameDay && currentGameDay > 0 ? currentGameDay : clockSnap.dayNumber;
  const nextFeedInMinutes = Math.max(
    1,
    Math.ceil(((24 - clockSnap.hourFloat) / 24) * (clockSnap.dayDurationMs / 60000))
  );

  const owner = ranchPlots[plot.id];
  const isOwned = Boolean(owner && owner.status === 'owned');
  const isMine = Boolean(isOwned && currentUserId && owner?.ownerId === currentUserId);
  const isOnline = connectionStatus === 'connected';
  const buildingType = getBuildingTypeForPlotType(plot.plotType);
  const spec = buildingType ? RANCH_BUILDING_CATALOG[buildingType] : null;
  const animalConfig = spec ? LIVESTOCK_ECONOMY_CONFIG[spec.animalType] : null;
  const breedingConfig = spec ? LIVESTOCK_BREEDING_RUNTIME_CONFIG[spec.animalType] : null;
  const plotTypeLabel = RANCH_PLOT_TYPE_LABELS_MY[plot.plotType] || plot.plotTypeLabel;

  const [activeTab, setActiveTab] = useState<RanchModalTab>('shelter');
  const [placeSpot, setPlaceSpot] = useState<{ tileX: number; tileY: number } | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(
    null
  );
  const [shopQty, setShopQty] = useState<Record<LivestockFeedItemId, number>>({
    chicken_feed: 5,
    pig_feed: 5,
    cow_feed: 5,
  });
  const [selectedMaleId, setSelectedMaleId] = useState<string>('');
  const [selectedFemaleId, setSelectedFemaleId] = useState<string>('');
  const [sellProductQty, setSellProductQty] = useState<Record<RanchProductItemId, number>>({
    egg: 1,
    milk: 1,
  });
  const [confirmSellAnimalId, setConfirmSellAnimalId] = useState<string | null>(null);
  const [economyWindow, setEconomyWindow] = useState<RanchEconomyTimeWindow>('today');

  const plotBuildings = useMemo(
    () =>
      Object.values(ranchBuildings)
        .filter((b) => b.ranchPlotId === plot.id)
        .sort((a, b) => a.placedAt - b.placedAt),
    [ranchBuildings, plot.id]
  );

  const plotAnimals = useMemo(
    () =>
      Object.values(ranchAnimals)
        .filter((a) => a.ranchPlotId === plot.id && !a.sold && a.status === 'owned')
        .sort((a, b) => a.purchasedAt - b.purchasedAt),
    [ranchAnimals, plot.id]
  );

  const plotJobs = useMemo(
    () =>
      Object.values(ranchBreedingJobs || {})
        .filter((j) => j.ranchPlotId === plot.id)
        .sort((a, b) => b.startedAtMs - a.startedAtMs),
    [ranchBreedingJobs, plot.id]
  );

  const activePlotJobs = useMemo(
    () => plotJobs.filter((j) => j.status === 'gestating' || j.status === 'waiting_capacity'),
    [plotJobs]
  );

  const feedCounts = useMemo(
    () => ({
      chicken_feed: countItemInInventory(inventorySlots, 'chicken_feed'),
      pig_feed: countItemInInventory(inventorySlots, 'pig_feed'),
      cow_feed: countItemInInventory(inventorySlots, 'cow_feed'),
    }),
    [inventorySlots]
  );

  const productInvCounts = useMemo(
    () => ({
      egg: countItemInInventory(inventorySlots, 'egg'),
      milk: countItemInInventory(inventorySlots, 'milk'),
    }),
    [inventorySlots]
  );

  const totalPendingInPlot = useMemo(() => {
    let total = 0;
    for (const b of plotBuildings) {
      const s = ranchProductStorage?.[b.buildingId];
      if (s && s.pendingCount > 0) total += s.pendingCount;
    }
    return total;
  }, [plotBuildings, ranchProductStorage]);

  const economySummary = useMemo(
    () =>
      computeRanchEconomySummary({
        ledger: ranchEconomyLedger,
        productStorage: ranchProductStorage || {},
        ownerId: currentUserId || '',
        currentGameDay: gameDay,
        window: economyWindow,
      }),
    [ranchEconomyLedger, ranchProductStorage, currentUserId, gameDay, economyWindow]
  );

  const unfedPlotAnimals = useMemo(
    () => plotAnimals.filter((a) => !(a.isFedToday && a.lastFedDay === gameDay)),
    [plotAnimals, gameDay]
  );

  const adultMales = useMemo(
    () => plotAnimals.filter((a) => a.gender === 'male'),
    [plotAnimals]
  );
  const adultFemales = useMemo(
    () => plotAnimals.filter((a) => a.gender === 'female'),
    [plotAnimals]
  );

  const suggestedSpot = useMemo(() => {
    if (!buildingType) return null;
    return findSuggestedRanchBuildingSpot(plot, buildingType, plotBuildings);
  }, [plot, buildingType, plotBuildings]);

  const effectivePlaceSpot = placeSpot || suggestedSpot;
  const canPlaceMore = Boolean(spec && plotBuildings.length < spec.maxPerPlot);
  const placeFootprintValid = Boolean(
    spec &&
      effectivePlaceSpot &&
      isBuildingFootprintInPlot(
        plot,
        effectivePlaceSpot.tileX,
        effectivePlaceSpot.tileY,
        spec.width,
        spec.height
      )
  );

  const countInBuilding = (buildingId: string) =>
    plotAnimals.filter((a) => a.assignedBuildingId === buildingId).length;

  const runAction = async (key: string, fn: () => Promise<{ ok: boolean; message: string }>) => {
    if (busyKey) return;
    if (!isOnline) {
      SoundSynth.playRustle();
      setFeedback({ type: 'error', message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ပြီးမှသာ လုပ်ဆောင်နိုင်ပါသည်' });
      return;
    }
    setBusyKey(key);
    setFeedback(null);
    try {
      const res = await fn();
      if (res.ok) {
        SoundSynth.playCoin();
        setFeedback({ type: 'success', message: res.message });
      } else {
        SoundSynth.playRustle();
        setFeedback({ type: 'error', message: res.message });
      }
    } catch {
      SoundSynth.playRustle();
      setFeedback({ type: 'error', message: 'ဆာဗာချိတ်ဆက်မှု အမှားဖြစ်ပေါ်ခဲ့ပါသည်' });
    } finally {
      setBusyKey(null);
    }
  };

  const nudgePlaceSpot = (dx: number, dy: number) => {
    if (!spec || !effectivePlaceSpot) return;
    const nextX = effectivePlaceSpot.tileX + dx;
    const nextY = effectivePlaceSpot.tileY + dy;
    if (!isBuildingFootprintInPlot(plot, nextX, nextY, spec.width, spec.height)) {
      SoundSynth.playRustle();
      return;
    }
    setPlaceSpot({ tileX: nextX, tileY: nextY });
  };

  const handlePlace = async () => {
    if (!buildingType || !effectivePlaceSpot) return;
    await runAction('place', async () => {
      const res = await onPlaceBuilding(
        buildingType,
        plot.id,
        effectivePlaceSpot.tileX,
        effectivePlaceSpot.tileY
      );
      if (res.ok) setPlaceSpot(null);
      return res;
    });
  };

  const handleNudgeBuilding = async (b: RanchBuildingRecord, dx: number, dy: number) => {
    const nextX = b.tileX + dx;
    const nextY = b.tileY + dy;
    if (!isBuildingFootprintInPlot(plot, nextX, nextY, b.width, b.height)) {
      SoundSynth.playRustle();
      setFeedback({ type: 'error', message: 'ခြံမြေကွက် နယ်နိမိတ်အပြင်သို့ ရွှေ့၍မရပါ' });
      return;
    }
    await runAction(`move_${b.buildingId}`, () => onMoveBuilding(b.buildingId, nextX, nextY));
  };

  const handleRemove = async (buildingId: string) => {
    await runAction(`remove_${buildingId}`, async () => {
      const res = await onRemoveBuilding(buildingId);
      if (res.ok) {
        setConfirmRemoveId(null);
        setMovingId(null);
      }
      return res;
    });
  };

  const handleAssign = async (animalId: string, targetBuildingId: string | null) => {
    await runAction(`assign_${animalId}`, () => onAssignAnimal(animalId, targetBuildingId));
  };

  const handleStartBreeding = async () => {
    if (!selectedMaleId || !selectedFemaleId) return;
    await runAction('start_breeding', async () => {
      const res = await onStartBreeding(selectedMaleId, selectedFemaleId);
      if (res.ok) {
        setSelectedMaleId('');
        setSelectedFemaleId('');
      }
      return res;
    });
  };

  const chosenMale = adultMales.find((a) => a.animalId === selectedMaleId);
  const chosenFemale = adultFemales.find((a) => a.animalId === selectedFemaleId);
  const maleCheck = chosenMale
    ? isAnimalReadyForBreeding(chosenMale, gameDay, activePlotJobs)
    : null;
  const femaleCheck = chosenFemale
    ? isAnimalReadyForBreeding(chosenFemale, gameDay, activePlotJobs)
    : null;
  const maxPerPlot = animalConfig?.maxPerPlot ?? 0;
  const usedPlusPending = plotAnimals.length + activePlotJobs.length;
  const capacityOk = maxPerPlot === 0 || usedPlusPending < maxPerPlot;
  const canSubmitBreeding = Boolean(
    isMine &&
      isOnline &&
      chosenMale &&
      chosenFemale &&
      maleCheck?.eligible &&
      femaleCheck?.eligible &&
      capacityOk &&
      breedingConfig &&
      playerCoins >= breedingConfig.breedingCost &&
      !busyKey
  );

  const tabs: Array<{ id: RanchModalTab; label: string; icon: React.ReactNode }> = [
    { id: 'shelter', label: 'ခြံ', icon: <Hammer size={13} /> },
    { id: 'care', label: 'အစာ & ကြီးထွား', icon: <Wheat size={13} /> },
    { id: 'feed_shop', label: 'အစာဆိုင်', icon: <ShoppingBag size={13} /> },
    { id: 'breeding', label: 'မျိုးပွား', icon: <Heart size={13} /> },
    { id: 'products', label: 'ထွက်ကုန် & ရောင်း', icon: <Package size={13} /> },
    { id: 'economy', label: 'စီးပွားရေး', icon: <BarChart3 size={13} /> },
  ];

  return (
    <div className={UI_THEME.backdrop} onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${UI_THEME.panel} max-w-xl border-[#8c6842]/80 bg-gradient-to-b from-[#2a1f15] via-[#20170f] to-[#17110b] max-h-[90dvh] flex flex-col`}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-[#6e5032]/65 bg-gradient-to-b from-[#3b2a1a]/90 to-[#291d12]/90 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 shadow-inner ${
                isMine
                  ? 'bg-emerald-950/80 border-emerald-500/55 text-emerald-300'
                  : 'bg-[#46301b]/90 border-[#d69f5c]/60 text-[#fde68a]'
              }`}
            >
              <span className="text-lg">{spec?.emoji || '🏡'}</span>
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[#fef3c7] tracking-tight truncate">
                {spec ? `${spec.labelMy}` : plot.shortLabel} — စီမံခန့်ခွဲမှု
              </h2>
              <p className="text-[11px] text-[#d6be9c] truncate flex items-center gap-1.5">
                <span>{plot.shortLabel}</span>
                <span>•</span>
                <span>{plotTypeLabel}</span>
                <span>•</span>
                <span className="text-amber-300 font-mono">Day {gameDay}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`${UI_THEME.goldBadge} hidden sm:inline-flex text-[11px]`}>
              <Coins size={12} />
              <span>{playerCoins.toLocaleString()}</span>
            </span>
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

        {/* Navigation Tabs */}
        <div className="px-3 sm:px-4 pt-2 pb-2 border-b border-[#6e5032]/50 bg-[#231910]/90 flex items-center gap-1.5 overflow-x-auto shrink-0 overscroll-x-contain">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  SoundSynth.playRustle();
                  setActiveTab(tab.id);
                  setFeedback(null);
                }}
                className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold border whitespace-nowrap flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                  active
                    ? 'bg-amber-600/30 border-amber-400/70 text-[#fef3c7] shadow-sm'
                    : 'bg-[#1a120b]/80 hover:bg-[#2c1f14] border-[#5e4429]/60 text-[#cbb495]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.id === 'care' && unfedPlotAnimals.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded bg-amber-500/30 text-amber-200 text-[10px] font-mono">
                    {unfedPlotAnimals.length}
                  </span>
                )}
                {tab.id === 'products' && totalPendingInPlot > 0 && (
                  <span className="px-1.5 py-0.2 rounded bg-emerald-500/30 text-emerald-200 text-[10px] font-mono">
                    {totalPendingInPlot}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="p-3.5 sm:p-5 space-y-3 overflow-y-auto flex-1 overscroll-contain">
          {!isMine && (
            <div className="rounded-xl border border-sky-500/40 bg-sky-950/35 px-3 py-2 text-[11px] text-sky-200 leading-relaxed flex items-start gap-2">
              <Lock size={14} className="shrink-0 mt-0.5 text-sky-300" />
              <span>
                {isOwned && owner
                  ? `ဤမွေးမြူရေးမြေကွက်ကို ${owner.ownerName} က ပိုင်ဆိုင်ထားပါသည်။ ပြင်ဆင်ခြင်း၊ အစာကျွေးခြင်းနှင့် မျိုးပွားခြင်းတို့ကို ပိုင်ရှင်သာ ပြုလုပ်နိုင်ပါသည်။`
                  : 'ဤမြေကွက်ကို မဝယ်ယူရသေးပါ။'}
              </span>
            </div>
          )}

          {!isOnline && isMine && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/35 px-3 py-2 text-xs text-amber-200 text-center">
              ⚠️ အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ပြီးမှသာ လုပ်ဆောင်နိုင်ပါသည်
            </div>
          )}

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

          {/* TAB 1: SHELTER & ASSIGNMENT (Step 88 preserved intact + Step 90 quick collect banner) */}
          {activeTab === 'shelter' && (
            <>
              {isMine && totalPendingInPlot > 0 && (
                <div className="rounded-xl border border-emerald-500/50 bg-emerald-950/45 px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs font-bold text-emerald-200 flex items-center gap-1.5">
                    <Package size={14} className="text-emerald-300" />
                    <span>သိမ်းယူရန် ထွက်ကုန် {totalPendingInPlot} ခု အဆင်သင့်ရှိပါသည်</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('products')}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                  >
                    သိမ်းယူရန် သွားမည်
                  </button>
                </div>
              )}
              <div className="rounded-xl border border-[#8c6842]/50 bg-[#140e09]/85 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#fde68a]">
                    <Hammer size={14} className="text-amber-400" />
                    <span>{spec ? `${spec.labelMy} (${spec.shortLabel})` : 'ခြံအဆောက်အဦးများ'}</span>
                  </div>
                  {spec && (
                    <span className="text-[11px] font-mono text-[#d6be9c]">
                      {plotBuildings.length} / {spec.maxPerPlot} လုံး • ဆံ့ဝင်မှု {spec.capacity}
                    </span>
                  )}
                </div>

                {spec && (
                  <p className="text-[11px] text-[#c7b398] leading-relaxed">
                    {spec.description} (အရွယ်အစား {spec.width}×{spec.height} • တစ်ကွက်လျှင် အများဆုံး {spec.maxPerPlot} လုံး)
                  </p>
                )}

                {plotBuildings.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[#6e5032]/60 bg-[#1e150e]/60 px-3 py-3 text-center text-xs text-[#b8a286]">
                    ဤမြေကွက်တွင် {spec?.labelMy || 'ခြံအဆောက်အဦး'} မတည်ဆောက်ရသေးပါ။
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {plotBuildings.map((b, idx) => {
                      const occupied = countInBuilding(b.buildingId);
                      const bSpec = RANCH_BUILDING_CATALOG[b.type];
                      const isMoving = movingId === b.buildingId;
                      const isConfirmingRemove = confirmRemoveId === b.buildingId;
                      const isBusy =
                        busyKey === `move_${b.buildingId}` || busyKey === `remove_${b.buildingId}`;

                      return (
                        <div
                          key={b.buildingId}
                          className="rounded-lg border border-[#6e5032]/65 bg-[#241911]/90 p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#fef3c7] flex items-center gap-1.5">
                                <span>{bSpec.emoji}</span>
                                <span>
                                  {bSpec.labelMy} #{idx + 1}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#c7b398] flex items-center gap-1 mt-0.5 font-mono">
                                <MapPin size={11} className="text-lime-400" />
                                <span>
                                  ({b.tileX}, {b.tileY}) • {b.width}×{b.height}
                                </span>
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[11px] font-mono font-bold ${
                                occupied >= bSpec.capacity
                                  ? 'bg-rose-500/20 border-rose-500/45 text-rose-300'
                                  : 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300'
                              }`}
                            >
                              {occupied} / {bSpec.capacity}
                            </span>
                          </div>

                          {isMine && (
                            <div className="flex items-center gap-2 flex-wrap pt-1">
                              <button
                                type="button"
                                disabled={!isOnline || isBusy}
                                onClick={() => {
                                  setConfirmRemoveId(null);
                                  setMovingId(isMoving ? null : b.buildingId);
                                }}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer flex items-center gap-1 ${
                                  isMoving
                                    ? 'bg-amber-500/25 border-amber-400/60 text-amber-200'
                                    : 'bg-[#332418] hover:bg-[#432f20] border-[#6e5032]/70 text-[#f3e3c6]'
                                } disabled:opacity-50`}
                              >
                                <Move size={12} />
                                <span>နေရာရွှေ့မည်</span>
                              </button>
                              <button
                                type="button"
                                disabled={!isOnline || isBusy}
                                onClick={() => {
                                  setMovingId(null);
                                  setConfirmRemoveId(isConfirmingRemove ? null : b.buildingId);
                                }}
                                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border bg-rose-950/50 hover:bg-rose-900/60 border-rose-500/45 text-rose-200 transition cursor-pointer flex items-center gap-1 disabled:opacity-50"
                              >
                                <Trash2 size={12} />
                                <span>ဖယ်ရှားမည်</span>
                              </button>
                            </div>
                          )}

                          {isMine && isMoving && (
                            <div className="rounded-lg border border-amber-500/35 bg-[#19120c] p-2.5 flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-[11px] text-[#e6d2b5]">မြေကွက်အတွင်း နေရာရွှေ့ပါ:</span>
                              <div className="flex items-center gap-1">
                                {[
                                  { icon: <ArrowLeft size={13} />, dx: -1, dy: 0, label: 'ဘယ်' },
                                  { icon: <ArrowUp size={13} />, dx: 0, dy: -1, label: 'အပေါ်' },
                                  { icon: <ArrowDown size={13} />, dx: 0, dy: 1, label: 'အောက်' },
                                  { icon: <ArrowRight size={13} />, dx: 1, dy: 0, label: 'ညာ' },
                                ].map((dir) => (
                                  <button
                                    key={dir.label}
                                    type="button"
                                    aria-label={dir.label}
                                    disabled={!isOnline || isBusy}
                                    onClick={() => void handleNudgeBuilding(b, dir.dx, dir.dy)}
                                    className="p-1.5 rounded-md bg-[#332418] hover:bg-[#493422] border border-[#7c5c3a]/70 text-[#fef3c7] cursor-pointer disabled:opacity-40"
                                  >
                                    {dir.icon}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {isMine && isConfirmingRemove && (
                            <div className="rounded-lg border border-rose-500/45 bg-rose-950/35 p-2.5 space-y-2">
                              <p className="text-[11px] text-rose-200 leading-relaxed">
                                ဖယ်ရှားပါက ဤခြံထဲရှိ တိရစ္ဆာန် {occupied} ကောင်သည် <strong>ပျောက်ပျက်မသွားဘဲ</strong> မြေကွက်ထဲသို့ ပြန်လည်နေရာချပေးပါမည်။
                              </p>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={!isOnline || isBusy}
                                  onClick={() => void handleRemove(b.buildingId)}
                                  className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-50 flex items-center gap-1"
                                >
                                  {busyKey === `remove_${b.buildingId}` && (
                                    <Loader2 size={12} className="animate-spin" />
                                  )}
                                  <span>အတည်ပြု ဖယ်ရှားမည်</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRemoveId(null)}
                                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#2e2217] border border-[#6e5032]/70 text-[#f3e3c6] cursor-pointer"
                                >
                                  ပယ်ဖျက်
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {isMine && spec && canPlaceMore && (
                  <div className="rounded-lg border border-[#b08350]/50 bg-[#2d1f13]/75 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-bold text-[#fde68a]">
                        {spec.labelMy} အသစ်တည်ဆောက်ရန်
                      </span>
                      {effectivePlaceSpot ? (
                        <span className="text-[11px] font-mono text-emerald-300">
                          ({effectivePlaceSpot.tileX}, {effectivePlaceSpot.tileY})
                        </span>
                      ) : (
                        <span className="text-[11px] text-rose-300">နေရာလွတ် မရှိပါ</span>
                      )}
                    </div>

                    {effectivePlaceSpot && (
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1">
                          {[
                            { icon: <ArrowLeft size={13} />, dx: -1, dy: 0, label: 'ဘယ်' },
                            { icon: <ArrowUp size={13} />, dx: 0, dy: -1, label: 'အပေါ်' },
                            { icon: <ArrowDown size={13} />, dx: 0, dy: 1, label: 'အောက်' },
                            { icon: <ArrowRight size={13} />, dx: 1, dy: 0, label: 'ညာ' },
                          ].map((dir) => (
                            <button
                              key={dir.label}
                              type="button"
                              aria-label={dir.label}
                              disabled={busyKey === 'place'}
                              onClick={() => nudgePlaceSpot(dir.dx, dir.dy)}
                              className="p-1.5 rounded-md bg-[#1f160f] hover:bg-[#382719] border border-[#7c5c3a]/70 text-[#fef3c7] cursor-pointer disabled:opacity-40"
                            >
                              {dir.icon}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          disabled={!isOnline || !placeFootprintValid || busyKey === 'place'}
                          onClick={() => void handlePlace()}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                            isOnline && placeFootprintValid && busyKey !== 'place'
                              ? UI_THEME.primaryAmberBtn
                              : UI_THEME.disabledBtn
                          }`}
                        >
                          {busyKey === 'place' ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Plus size={14} />
                          )}
                          <span>{spec.labelMy} တည်ဆောက်မည်</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#8c6842]/50 bg-[#140e09]/85 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#fde68a]">
                    <Users size={14} className="text-emerald-400" />
                    <span>
                      {animalConfig
                        ? `${animalConfig.emoji} ${ANIMAL_LABEL_MY[animalConfig.animalType]}`
                        : 'တိရစ္ဆာန်များ'}{' '}
                      နေရာချထားမှု
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-[#d6be9c]">
                    {plotAnimals.length} / {maxPerPlot || (spec?.capacity ?? 0)} ကောင်
                  </span>
                </div>

                {plotAnimals.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[#6e5032]/60 bg-[#1e150e]/60 px-3 py-3 text-center text-xs text-[#b8a286]">
                    ဤမြေကွက်တွင် တိရစ္ဆာန် မရှိသေးပါ။
                  </div>
                ) : (
                  <div className="space-y-2">
                    {plotAnimals.map((animal) => {
                      const cfg = LIVESTOCK_ECONOMY_CONFIG[animal.animalType];
                      const isBusy = busyKey === `assign_${animal.animalId}`;
                      const currentIdx = animal.assignedBuildingId
                        ? plotBuildings.findIndex((b) => b.buildingId === animal.assignedBuildingId)
                        : -1;

                      return (
                        <div
                          key={animal.animalId}
                          className="rounded-lg border border-[#5e4429]/70 bg-[#20160f] p-2.5 flex items-center justify-between gap-2 flex-wrap"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#fef3c7] flex items-center gap-1.5">
                              <span>{cfg.emoji}</span>
                              <span>
                                {ANIMAL_LABEL_MY[animal.animalType]} •{' '}
                                {animal.gender === 'male' ? 'ထီး' : 'မ'}
                              </span>
                              <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-[#382719] text-[#e6d2b5]">
                                {STAGE_LABEL_MY[animal.growthStage] || animal.growthStage}
                              </span>
                            </div>
                            <div className="text-[10px] text-[#b8a286] mt-0.5">
                              {currentIdx >= 0 && spec
                                ? `လက်ရှိနေရာ: ${spec.labelMy} #${currentIdx + 1}`
                                : 'လက်ရှိနေရာ: မြေကွက်ထဲတွင် လွတ်လပ်စွာ နေထိုင်'}
                            </div>
                          </div>

                          {isMine && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {plotBuildings.map((b, idx) => {
                                const bSpec = RANCH_BUILDING_CATALOG[b.type];
                                const assignedHere = animal.assignedBuildingId === b.buildingId;
                                const isFull =
                                  !assignedHere && countInBuilding(b.buildingId) >= bSpec.capacity;
                                return (
                                  <button
                                    key={b.buildingId}
                                    type="button"
                                    disabled={!isOnline || isBusy || assignedHere || isFull}
                                    onClick={() => void handleAssign(animal.animalId, b.buildingId)}
                                    className={`px-2 py-1 rounded-md text-[10px] font-bold border transition cursor-pointer ${
                                      assignedHere
                                        ? 'bg-emerald-500/25 border-emerald-500/55 text-emerald-200 cursor-default'
                                        : isFull
                                        ? 'bg-[#2a2018] border-[#4d3823] text-[#7c6a55] cursor-not-allowed'
                                        : 'bg-[#382719] hover:bg-[#4b3421] border-[#8c6842]/70 text-[#fde68a]'
                                    }`}
                                  >
                                    {assignedHere ? `✓ #${idx + 1}` : `#${idx + 1} သို့ထည့်`}
                                  </button>
                                );
                              })}
                              {animal.assignedBuildingId && (
                                <button
                                  type="button"
                                  disabled={!isOnline || isBusy}
                                  onClick={() => void handleAssign(animal.animalId, null)}
                                  className="px-2 py-1 rounded-md text-[10px] font-semibold border bg-[#2c2117] hover:bg-[#3c2d1f] border-[#6e5032]/70 text-[#d6be9c] cursor-pointer disabled:opacity-50"
                                >
                                  ခြံအပြင်ထုတ်
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {/* TAB 2: FEEDING & GROWTH PROGRESSION */}
          {activeTab === 'care' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#8c6842]/50 bg-[#140e09]/85 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs font-bold text-[#fde68a] flex items-center gap-1.5">
                    <Clock size={14} className="text-amber-400" />
                    <span>Game Day {gameDay} • နောက်တစ်ရက် အစာကျွေးချိန် ≈ {nextFeedInMinutes} မိနစ်</span>
                  </div>
                  {isMine && unfedPlotAnimals.length > 0 && (
                    <button
                      type="button"
                      disabled={!isOnline || busyKey === 'feed_batch'}
                      onClick={() =>
                        void runAction('feed_batch', () =>
                          onFeedAnimals({ ranchPlotId: plot.id })
                        )
                      }
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 ${
                        isOnline && busyKey !== 'feed_batch'
                          ? UI_THEME.primaryAmberBtn
                          : UI_THEME.disabledBtn
                      }`}
                    >
                      {busyKey === 'feed_batch' ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Wheat size={12} />
                      )}
                      <span>အစာမကျွေးရသေးသည့် {unfedPlotAnimals.length} ကောင် ကျွေးမည်</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap text-[11px] text-[#d6be9c]">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#2a1f15] border border-[#6e5032]/50">
                    🌾 ကြက်စာ: <strong className="text-[#fef3c7]">{feedCounts.chicken_feed}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#2a1f15] border border-[#6e5032]/50">
                    🥔 ဝက်စာ: <strong className="text-[#fef3c7]">{feedCounts.pig_feed}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#2a1f15] border border-[#6e5032]/50">
                    🌿 နွားစာ: <strong className="text-[#fef3c7]">{feedCounts.cow_feed}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-[10px] text-emerald-300/90">
                  <ShieldCheck size={12} className="shrink-0" />
                  <span>
                    Inventory ထဲရှိ အစာကိုသာ သုံးပါသည်။ (Gold အလိုအလျောက် မဖြတ်ပါ • အစာမကျွေးလျှင်လည်း တိရစ္ဆာန် မသေဆုံးပါ)
                  </span>
                </div>
              </div>

              {plotAnimals.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#6e5032]/60 bg-[#1e150e]/60 px-4 py-5 text-center text-xs text-[#b8a286]">
                  ဤမြေကွက်တွင် စောင့်ရှောက်ရန် တိရစ္ဆာန် မရှိသေးပါ။
                </div>
              ) : (
                <div className="space-y-2.5">
                  {plotAnimals.map((animal) => {
                    const cfg = LIVESTOCK_ECONOMY_CONFIG[animal.animalType];
                    const feedId = getFeedItemForAnimal(animal.animalType);
                    const haveFeed = feedCounts[feedId];
                    const isFedToday = Boolean(animal.isFedToday && animal.lastFedDay === gameDay);
                    const isHungry = animal.healthStatus === 'hungry' || (animal.hungerLevel ?? 0) > 0;
                    const targetDays =
                      animal.targetGrowthDays && animal.targetGrowthDays > 0
                        ? animal.targetGrowthDays
                        : resolveTargetGrowthDays(animal.animalType, animal.animalId);
                    const pct = Math.max(0, Math.min(100, Math.round(animal.growthProgress || 0)));
                    const breedCheck = isAnimalReadyForBreeding(animal, gameDay, activePlotJobs);
                    const isBusy = busyKey === `feed_${animal.animalId}`;

                    return (
                      <div
                        key={animal.animalId}
                        className="rounded-xl border border-[#6e5032]/70 bg-[#20160f] p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#fef3c7] flex items-center gap-1.5 flex-wrap">
                              <span>{cfg.emoji}</span>
                              <span>
                                {ANIMAL_LABEL_MY[animal.animalType]} •{' '}
                                {animal.gender === 'male' ? 'ထီး' : 'မ'}
                              </span>
                              {animal.isOffspring && (
                                <span className="px-1.5 py-0.5 rounded bg-pink-500/20 border border-pink-400/40 text-pink-200 text-[10px]">
                                  သားပေါက်လေး
                                </span>
                              )}
                              <span className="px-1.5 py-0.5 rounded bg-[#382719] text-[#e6d2b5] text-[10px]">
                                {STAGE_LABEL_MY[animal.growthStage] || animal.growthStage}
                              </span>
                            </div>
                            <div className="text-[10px] text-[#c7b398] mt-1 flex items-center gap-2 flex-wrap">
                              <span>အသက်: {animal.ageGameDays} ရက်</span>
                              <span>•</span>
                              <span>
                                နောက်ဆုံးကျွေး:{' '}
                                {animal.lastFedDay ? `Day ${animal.lastFedDay}` : 'မကျွေးရသေး'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {isFedToday ? (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/45 text-emerald-300 text-[10px] font-bold flex items-center gap-1">
                                <CheckCircle2 size={11} />
                                <span>ကျွေးပြီး</span>
                              </span>
                            ) : isHungry ? (
                              <span className="px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-500/45 text-rose-200 text-[10px] font-bold">
                                ဆာလောင် (ကြီးထွားရပ်)
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-500/45 text-amber-200 text-[10px] font-bold">
                                အစာလိုအပ်
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Growth progress bar */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] text-[#d6be9c]">
                            <span>ကြီးထွားမှု ({pct}%)</span>
                            <span>
                              {animal.growthStage === 'adult'
                                ? 'အရွယ်ရောက်ပြီး ✓'
                                : `ရည်မှန်းချက် ${targetDays} Game Days`}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[#120c08] border border-[#5e4429]/50 overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${
                                animal.growthStage === 'adult'
                                  ? 'bg-emerald-400'
                                  : isHungry
                                  ? 'bg-amber-600/70'
                                  : 'bg-amber-400'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
                            <span
                              className={`px-1.5 py-0.5 rounded border ${
                                isHungry
                                  ? 'bg-amber-950/60 border-amber-500/40 text-amber-200'
                                  : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                              }`}
                            >
                              ကျန်းမာရေး: {isHungry ? `ဆာလောင် (${animal.hungerLevel ?? 1}/3)` : 'ကောင်းမွန်'}
                            </span>
                            {animal.growthStage === 'adult' && (
                              <span
                                className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${
                                  breedCheck.eligible
                                    ? 'bg-pink-500/20 border-pink-400/45 text-pink-200'
                                    : 'bg-[#2a1f15] border-[#5e4429]/60 text-[#b8a286]'
                                }`}
                              >
                                <Sparkles size={10} />
                                <span>
                                  {breedCheck.eligible
                                    ? 'မျိုးပွားနိုင်ပြီ'
                                    : breedCheck.reasonMy || 'အသင့်မဖြစ်သေး'}
                                </span>
                              </span>
                            )}
                          </div>

                          {isMine && (
                            <button
                              type="button"
                              disabled={!isOnline || isFedToday || isBusy || haveFeed <= 0}
                              onClick={() =>
                                void runAction(`feed_${animal.animalId}`, () =>
                                  onFeedAnimals({ animalIds: [animal.animalId] })
                                )
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition ${
                                isFedToday
                                  ? 'bg-emerald-950/40 border border-emerald-500/35 text-emerald-300 cursor-default'
                                  : haveFeed > 0 && isOnline && !isBusy
                                  ? UI_THEME.primaryAmberBtn
                                  : UI_THEME.disabledBtn
                              }`}
                            >
                              {isBusy ? (
                                <Loader2 size={11} className="animate-spin" />
                              ) : (
                                <span>{FEED_EMOJI[feedId]}</span>
                              )}
                              <span>
                                {isFedToday
                                  ? 'ကျွေးပြီး'
                                  : haveFeed <= 0
                                  ? 'အစာကုန်နေ'
                                  : 'အစာကျွေးမည်'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: FEED SHOP */}
          {activeTab === 'feed_shop' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#8c6842]/50 bg-[#140e09]/85 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#fde68a] flex items-center gap-1.5">
                  <ShoppingBag size={14} className="text-amber-400" />
                  <span>တိရစ္ဆာန်အစာဆိုင်</span>
                </div>
                <span className={`${UI_THEME.goldBadge} text-[11px]`}>
                  <Coins size={12} />
                  <span>{playerCoins.toLocaleString()} Gold</span>
                </span>
              </div>

              <div className="space-y-2.5">
                {LIVESTOCK_FEED_ITEM_IDS.map((feedId) => {
                  const qty = shopQty[feedId] ?? 1;
                  const kind =
                    feedId === 'chicken_feed' ? 'chicken' : feedId === 'pig_feed' ? 'pig' : 'cow';
                  const unitPrice = LIVESTOCK_BREEDING_RUNTIME_CONFIG[kind].feedPrice;
                  const totalCost = unitPrice * qty;
                  const ownedQty = feedCounts[feedId];
                  const affordable = playerCoins >= totalCost;
                  const isBusy = busyKey === `buy_${feedId}`;

                  return (
                    <div
                      key={feedId}
                      className="rounded-xl border border-[#6e5032]/70 bg-[#20160f] p-3 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-[#fef3c7] flex items-center gap-1.5">
                            <span className="text-base">{FEED_EMOJI[feedId]}</span>
                            <span>{FEED_LABEL_MY[feedId]}</span>
                            <span className="text-[11px] font-mono text-amber-300">
                              🪙 {unitPrice} / ထုပ်
                            </span>
                          </div>
                          <p className="text-[11px] text-[#c7b398] mt-0.5">{FEED_DESC_MY[feedId]}</p>
                        </div>
                        <span className="px-2 py-0.5 rounded-md bg-[#2f2217] border border-[#6e5032]/60 text-[11px] font-mono text-[#fef3c7] shrink-0">
                          လက်ရှိ {ownedQty}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1">
                          {[1, 5, 10].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() =>
                                setShopQty((prev) => ({ ...prev, [feedId]: n }))
                              }
                              className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                                qty === n
                                  ? 'bg-amber-500/30 border-amber-400/70 text-[#fef3c7]'
                                  : 'bg-[#1a120b] hover:bg-[#2c1f14] border-[#5e4429]/60 text-[#cbb495]'
                              }`}
                            >
                              ×{n}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          disabled={!isOnline || !affordable || isBusy}
                          onClick={() =>
                            void runAction(`buy_${feedId}`, () => onBuyFeed(feedId, qty))
                          }
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                            isOnline && affordable && !isBusy
                              ? UI_THEME.primaryAmberBtn
                              : UI_THEME.disabledBtn
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <Coins size={12} />
                          )}
                          <span>ဝယ်မည် ({totalCost.toLocaleString()}G)</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: BREEDING */}
          {activeTab === 'breeding' && (
            <div className="space-y-3">
              {breedingConfig && animalConfig && (
                <div className="rounded-xl border border-[#8c6842]/50 bg-[#140e09]/85 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-xs font-bold text-[#fde68a] flex items-center gap-1.5">
                      <Heart size={14} className="text-pink-400" />
                      <span>
                        {animalConfig.emoji} {ANIMAL_LABEL_MY[animalConfig.animalType]} မျိုးပွားစနစ် →{' '}
                        {breedingConfig.offspringLabelMy} ({breedingConfig.offspringLabel})
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-[#d6be9c]">
                      ဆံ့ဝင်မှု {usedPlusPending} / {maxPerPlot}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[10px] text-[#e6d2b5]">
                    <div className="rounded-lg bg-[#21170e] border border-[#5e4429]/60 px-2 py-1.5 text-center">
                      <div className="text-[#b8a286]">မျိုးပွားခ</div>
                      <div className="font-bold text-amber-300 font-mono">
                        {breedingConfig.breedingCost}G
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#21170e] border border-[#5e4429]/60 px-2 py-1.5 text-center">
                      <div className="text-[#b8a286]">မွေးဖွားချိန်</div>
                      <div className="font-bold text-[#fef3c7] font-mono">
                        {breedingConfig.gestationGameDays} ရက်
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#21170e] border border-[#5e4429]/60 px-2 py-1.5 text-center">
                      <div className="text-[#b8a286]">အနားယူချိန်</div>
                      <div className="font-bold text-[#fef3c7] font-mono">
                        {breedingConfig.cooldownDays} ရက်
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {isMine && (
                <div className="rounded-xl border border-[#6e5032]/70 bg-[#20160f] p-3 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="space-y-1">
                      <span className="text-[11px] font-bold text-[#fde68a]">အထီး ရွေးချယ်ရန်</span>
                      <select
                        value={selectedMaleId}
                        onChange={(e) => setSelectedMaleId(e.target.value)}
                        className="w-full rounded-lg bg-[#140e09] border border-[#6e5032]/80 px-2.5 py-2 text-xs text-[#fef3c7]"
                      >
                        <option value="">-- အထီး ရွေးပါ --</option>
                        {adultMales.map((a) => {
                          const chk = isAnimalReadyForBreeding(a, gameDay, activePlotJobs);
                          return (
                            <option key={a.animalId} value={a.animalId}>
                              {ANIMAL_LABEL_MY[a.animalType]} (ထီး) #{a.animalId.slice(-4)} —{' '}
                              {chk.eligible ? 'အသင့်' : chk.reasonMy}
                            </option>
                          );
                        })}
                      </select>
                      {maleCheck && !maleCheck.eligible && (
                        <div className="text-[10px] text-amber-300">{maleCheck.reasonMy}</div>
                      )}
                    </label>

                    <label className="space-y-1">
                      <span className="text-[11px] font-bold text-[#fde68a]">အမ ရွေးချယ်ရန်</span>
                      <select
                        value={selectedFemaleId}
                        onChange={(e) => setSelectedFemaleId(e.target.value)}
                        className="w-full rounded-lg bg-[#140e09] border border-[#6e5032]/80 px-2.5 py-2 text-xs text-[#fef3c7]"
                      >
                        <option value="">-- အမ ရွေးပါ --</option>
                        {adultFemales.map((a) => {
                          const chk = isAnimalReadyForBreeding(a, gameDay, activePlotJobs);
                          return (
                            <option key={a.animalId} value={a.animalId}>
                              {ANIMAL_LABEL_MY[a.animalType]} (မ) #{a.animalId.slice(-4)} —{' '}
                              {chk.eligible ? 'အသင့်' : chk.reasonMy}
                            </option>
                          );
                        })}
                      </select>
                      {femaleCheck && !femaleCheck.eligible && (
                        <div className="text-[10px] text-amber-300">{femaleCheck.reasonMy}</div>
                      )}
                    </label>
                  </div>

                  {!capacityOk && (
                    <div className="text-[11px] text-rose-300">
                      ⚠️ မြေကွက်ဆံ့ဝင်မှု ပြည့်နေပါသည် ({usedPlusPending}/{maxPerPlot})
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={!canSubmitBreeding}
                    onClick={() => void handleStartBreeding()}
                    className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                      canSubmitBreeding ? UI_THEME.primaryAmberBtn : UI_THEME.disabledBtn
                    }`}
                  >
                    {busyKey === 'start_breeding' ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Heart size={14} />
                    )}
                    <span>
                      မျိုးပွားခြင်း စတင်မည် ({breedingConfig?.breedingCost ?? 0} Gold)
                    </span>
                  </button>
                </div>
              )}

              {/* Active / Recent Breeding Jobs */}
              <div className="rounded-xl border border-[#8c6842]/50 bg-[#140e09]/85 p-3 space-y-2">
                <div className="text-xs font-bold text-[#fde68a]">မျိုးပွားမှု မှတ်တမ်း</div>
                {plotJobs.length === 0 ? (
                  <div className="text-center text-xs text-[#b8a286] py-3">
                    မျိုးပွားမှု မရှိသေးပါ။ (အရွယ်ရောက်ပြီး အစာကျွေးထားသော အထီး ၁ ကောင် + အမ ၁ ကောင် လိုအပ်ပါသည်)
                  </div>
                ) : (
                  <div className="space-y-2">
                    {plotJobs.slice(0, 12).map((job) => {
                      const badge = JOB_STATUS_MY[job.status] || JOB_STATUS_MY.gestating;
                      const daysLeft = Math.max(0, job.dueGameDay - gameDay);
                      return (
                        <div
                          key={job.jobId}
                          className="rounded-lg border border-[#5e4429]/65 bg-[#20160f] p-2.5 flex items-center justify-between gap-2 flex-wrap"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#fef3c7]">
                              {LIVESTOCK_ECONOMY_CONFIG[job.animalType].emoji}{' '}
                              {LIVESTOCK_BREEDING_RUNTIME_CONFIG[job.animalType].offspringLabelMy} ({job.offspringLabel})
                            </div>
                            <div className="text-[10px] text-[#c7b398] mt-0.5 font-mono">
                              Day {job.startedGameDay} → Day {job.dueGameDay}
                              {job.status === 'gestating' && ` (${daysLeft} ရက်ကျန်)`}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: PRODUCTS, COLLECTION & SELLING (Step 90) */}
          {activeTab === 'products' && (
            <div className="space-y-3.5">
              {/* Building Pending Storage & Whole-Building One-Tap Collection */}
              <div className="rounded-xl border border-[#8c6842]/50 bg-[#140e09]/85 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#fde68a] flex items-center gap-1.5">
                    <Package size={14} className="text-emerald-400" />
                    <span>ခြံထွက်ကုန် သိုလှောင်ခန်း</span>
                  </div>
                  <span className="text-[11px] text-[#c7b398]">တစ်ချက်နှိပ် သိမ်းယူနိုင်သည်</span>
                </div>

                {plot.plotType === 'pig_pen' ? (
                  <div className="rounded-lg border border-amber-500/35 bg-amber-950/25 p-3 text-xs text-amber-200 leading-relaxed">
                    🐷 ဝက်များသည် နေ့စဉ် ဥ/နို့ ထုတ်ကုန် မထွက်ပါ။ အရွယ်ရောက်ပြီးသား ဝက်များကို အောက်ပါ <strong>တိရစ္ဆာန် အရှင်ရောင်းချမှု</strong> တွင်သာ Gold ဖြင့် ရောင်းချနိုင်ပါသည်။
                  </div>
                ) : plotBuildings.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[#6e5032]/60 bg-[#1e150e]/60 px-3 py-3 text-center text-xs text-[#b8a286]">
                    ထွက်ကုန် သိုလှောင်ရန် {spec?.labelMy || 'အဆောက်အဦး'} အရင်တည်ဆောက်ပါ။
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {plotBuildings.map((b, idx) => {
                      const bSpec = getProductSpecForBuilding(b.type);
                      if (!bSpec) return null;
                      const store = ranchProductStorage?.[b.buildingId];
                      const pending = store ? Math.max(0, store.pendingCount) : 0;
                      const cap = store?.capacity || bSpec.storageCapacity;
                      const pct = Math.min(100, Math.round((pending / Math.max(1, cap)) * 100));
                      const isColBusy = busyKey === `collect_${b.buildingId}`;
                      const isSellStoreBusy = busyKey === `sell_store_${b.buildingId}`;
                      return (
                        <div
                          key={b.buildingId}
                          className="rounded-lg border border-[#6e5032]/65 bg-[#20160f] p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="text-xs font-bold text-[#fef3c7] flex items-center gap-1.5">
                              <span>{bSpec.emoji}</span>
                              <span>
                                {RANCH_BUILDING_CATALOG[b.type].labelMy} #{idx + 1} — {bSpec.labelMy}
                              </span>
                            </div>
                            <span
                              className={`text-[11px] font-mono font-bold ${
                                pending >= cap ? 'text-amber-300' : 'text-emerald-300'
                              }`}
                            >
                              {pending} / {cap} {bSpec.unitLabelMy}
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[#120c07] overflow-hidden border border-[#5e4429]/50">
                            <div
                              className={`h-full transition-all ${
                                pending >= cap ? 'bg-amber-400' : 'bg-emerald-500'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          {pending >= cap && (
                            <p className="text-[10px] text-amber-200">
                              ⚠️ သိုလှောင်ခန်း ပြည့်နေပါသည် — ထွက်ကုန်များ ပျောက်ပျက်မသွားပါ (အမြန်သိမ်းယူပါ)
                            </p>
                          )}
                          {isMine && (
                            <div className="flex items-center gap-2 flex-wrap pt-0.5">
                              <button
                                type="button"
                                disabled={!isOnline || pending <= 0 || Boolean(busyKey)}
                                onClick={() =>
                                  void runAction(`collect_${b.buildingId}`, () =>
                                    onCollectProducts(b.buildingId)
                                  )
                                }
                                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 ${
                                  isOnline && pending > 0 && !busyKey
                                    ? UI_THEME.primaryAmberBtn
                                    : UI_THEME.disabledBtn
                                }`}
                              >
                                {isColBusy && <Loader2 size={12} className="animate-spin" />}
                                <span>
                                  {bSpec.labelMy} {pending > 0 ? `${pending} ` : ''}သိမ်းယူမည်
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={!isOnline || pending <= 0 || Boolean(busyKey)}
                                onClick={() =>
                                  void runAction(`sell_store_${b.buildingId}`, () =>
                                    onSellProducts({
                                      productId: bSpec.productId,
                                      source: 'storage',
                                      buildingId: b.buildingId,
                                      sellAll: true,
                                    })
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border bg-emerald-950/60 hover:bg-emerald-900/70 border-emerald-500/45 text-emerald-200 cursor-pointer disabled:opacity-45 flex items-center gap-1"
                              >
                                {isSellStoreBusy && <Loader2 size={12} className="animate-spin" />}
                                <span>တိုက်ရိုက်ရောင်း ({(pending * bSpec.sellPrice).toLocaleString()}G)</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Inventory Product Selling (Eggs & Milk) */}
              <div className="rounded-xl border border-[#8c6842]/50 bg-[#140e09]/85 p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-[#fde68a] flex items-center gap-1.5">
                  <Coins size={14} className="text-amber-400" />
                  <span>Inventory ထွက်ကုန် ရောင်းချရန်</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {RANCH_PRODUCT_ITEM_IDS.map((pid) => {
                    const pSpec = RANCH_PRODUCT_SPECS[pid];
                    const have = productInvCounts[pid];
                    const qty = Math.max(1, Math.min(Math.max(1, have), sellProductQty[pid] || 1));
                    const isBusyQty = busyKey === `sell_inv_${pid}`;
                    const isBusyAll = busyKey === `sell_all_${pid}`;
                    return (
                      <div
                        key={pid}
                        className="rounded-lg border border-[#6e5032]/65 bg-[#20160f] p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-bold text-[#fef3c7]">
                            {pSpec.emoji} {pSpec.labelMy}
                          </div>
                          <span className="text-[11px] font-mono text-amber-300">
                            {pSpec.sellPrice}G / {pSpec.unitLabelMy}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#c7b398]">
                          လက်ရှိ Inventory: <strong className="text-[#fef3c7]">{have}</strong> {pSpec.unitLabelMy}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={have <= 0 || qty <= 1}
                            onClick={() =>
                              setSellProductQty((prev) => ({
                                ...prev,
                                [pid]: Math.max(1, qty - 1),
                              }))
                            }
                            className="px-2 py-1 rounded bg-[#2e2217] border border-[#6e5032]/60 text-xs text-[#fef3c7] cursor-pointer disabled:opacity-40"
                          >
                            -
                          </button>
                          <span className="text-xs font-mono text-[#fef3c7] min-w-[26px] text-center">
                            {have > 0 ? qty : 0}
                          </span>
                          <button
                            type="button"
                            disabled={have <= 0 || qty >= have}
                            onClick={() =>
                              setSellProductQty((prev) => ({
                                ...prev,
                                [pid]: Math.min(have, qty + 1),
                              }))
                            }
                            className="px-2 py-1 rounded bg-[#2e2217] border border-[#6e5032]/60 text-xs text-[#fef3c7] cursor-pointer disabled:opacity-40"
                          >
                            +
                          </button>
                          <button
                            type="button"
                            disabled={!isOnline || have <= 0 || Boolean(busyKey)}
                            onClick={() =>
                              void runAction(`sell_inv_${pid}`, () =>
                                onSellProducts({
                                  productId: pid,
                                  source: 'inventory',
                                  quantity: qty,
                                })
                              )
                            }
                            className="flex-1 px-2 py-1.5 rounded-lg text-[11px] font-bold bg-amber-600/80 hover:bg-amber-500 text-white cursor-pointer disabled:opacity-40 flex items-center justify-center gap-1"
                          >
                            {isBusyQty && <Loader2 size={11} className="animate-spin" />}
                            <span>ရောင်း ({(qty * pSpec.sellPrice).toLocaleString()}G)</span>
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={!isOnline || have <= 0 || Boolean(busyKey)}
                          onClick={() =>
                            void runAction(`sell_all_${pid}`, () =>
                              onSellProducts({
                                productId: pid,
                                source: 'inventory',
                                sellAll: true,
                              })
                            )
                          }
                          className="w-full px-2 py-1.5 rounded-lg text-[11px] font-semibold border bg-emerald-950/60 hover:bg-emerald-900/70 border-emerald-500/45 text-emerald-200 cursor-pointer disabled:opacity-40 flex items-center justify-center gap-1"
                        >
                          {isBusyAll && <Loader2 size={11} className="animate-spin" />}
                          <span>အားလုံးရောင်း ({(have * pSpec.sellPrice).toLocaleString()}G)</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Live Adult Animal Selling ONLY (NO slaughter, NO meat sales) */}
              <div className="rounded-xl border border-[#8c6842]/50 bg-[#140e09]/85 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs font-bold text-[#fde68a] flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-emerald-400" />
                    <span>အရွယ်ရောက် တိရစ္ဆာန် အရှင်ရောင်းချမှု</span>
                  </div>
                  <span className="text-[10px] text-[#c7b398]">တစ်ကောင်လျှင် တစ်ကြိမ်သာ ရောင်းနိုင်</span>
                </div>

                {plotAnimals.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[#6e5032]/60 bg-[#1e150e]/60 px-3 py-3 text-center text-xs text-[#b8a286]">
                    ရောင်းချရန် တိရစ္ဆာန် မရှိသေးပါ။
                  </div>
                ) : (
                  <div className="space-y-2">
                    {plotAnimals.map((animal) => {
                      const cfg = LIVESTOCK_ECONOMY_CONFIG[animal.animalType];
                      const salePrice = getLiveAnimalSalePrice(animal.animalType);
                      const isAdult = animal.growthStage === 'adult';
                      const isBreedingLocked = Boolean(
                        animal.activeBreedingJobId ||
                          activePlotJobs.some(
                            (j) =>
                              j.maleAnimalId === animal.animalId ||
                              j.femaleAnimalId === animal.animalId
                          )
                      );
                      const canSell = isMine && isAdult && !isBreedingLocked && !animal.sold;
                      const confirming = confirmSellAnimalId === animal.animalId;
                      const isBusy = busyKey === `sell_animal_${animal.animalId}`;

                      return (
                        <div
                          key={animal.animalId}
                          className="rounded-lg border border-[#5e4429]/70 bg-[#20160f] p-2.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#fef3c7] flex items-center gap-1.5 flex-wrap">
                                <span>{cfg.emoji}</span>
                                <span>
                                  {ANIMAL_LABEL_MY[animal.animalType]} •{' '}
                                  {animal.gender === 'male' ? 'ထီး' : 'မ'}
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#382719] text-[#e6d2b5]">
                                  {STAGE_LABEL_MY[animal.growthStage] || animal.growthStage}
                                </span>
                              </div>
                              <div className="text-[10px] text-[#c7b398] mt-0.5 font-mono">
                                ရောင်းဈေး: {salePrice.toLocaleString()} Gold
                                {!isAdult && ' • အရွယ်မရောက်သေးပါ'}
                                {isBreedingLocked && ' • မျိုးပွားနေဆဲ (Lock)'}
                              </div>
                            </div>

                            {canSell && !confirming && (
                              <button
                                type="button"
                                disabled={!isOnline || Boolean(busyKey)}
                                onClick={() => setConfirmSellAnimalId(animal.animalId)}
                                className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border bg-amber-600/25 hover:bg-amber-600/40 border-amber-400/60 text-amber-200 cursor-pointer disabled:opacity-45"
                              >
                                အရှင်ရောင်း ({salePrice.toLocaleString()}G)
                              </button>
                            )}
                          </div>

                          {canSell && confirming && (
                            <div className="rounded-lg border border-amber-500/45 bg-amber-950/30 p-2 flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-[11px] text-amber-200">
                                ဤ{ANIMAL_LABEL_MY[animal.animalType]}ကို {salePrice.toLocaleString()} Gold ဖြင့် ရောင်းချမည်လား?
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={!isOnline || isBusy}
                                  onClick={() =>
                                    void runAction(`sell_animal_${animal.animalId}`, async () => {
                                      const res = await onSellLiveAnimal(animal.animalId);
                                      if (res.ok) setConfirmSellAnimalId(null);
                                      return res;
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-amber-600 hover:bg-amber-500 text-white cursor-pointer flex items-center gap-1"
                                >
                                  {isBusy && <Loader2 size={11} className="animate-spin" />}
                                  <span>အတည်ပြု ရောင်းမည်</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmSellAnimalId(null)}
                                  className="px-2 py-1 rounded-md text-[11px] bg-[#2e2217] border border-[#6e5032]/70 text-[#f3e3c6] cursor-pointer"
                                >
                                  ပယ်ဖျက်
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: RANCH ECONOMY DASHBOARD (Step 90) */}
          {activeTab === 'economy' && (
            <div className="space-y-3">
              {/* Time Window Selector */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs font-bold text-[#fde68a] flex items-center gap-1.5">
                  <TrendingUp size={14} className="text-emerald-400" />
                  <span>မွေးမြူရေး စီးပွားရေး စာရင်း</span>
                </div>
                <div className="flex items-center gap-1 bg-[#140e09] p-1 rounded-lg border border-[#6e5032]/60">
                  {(
                    [
                      { id: 'today', label: 'ယနေ့' },
                      { id: 'last7', label: '7 ရက်' },
                      { id: 'all', label: 'စုစုပေါင်း' },
                    ] as Array<{ id: RanchEconomyTimeWindow; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setEconomyWindow(opt.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                        economyWindow === opt.id
                          ? 'bg-amber-600/35 text-[#fef3c7] border border-amber-400/60'
                          : 'text-[#cbb495] hover:text-[#fef3c7]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Net Profit Hero Card */}
              <div className="rounded-xl border border-emerald-500/45 bg-gradient-to-br from-emerald-950/60 to-[#18120c] p-3.5 flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <div className="text-[11px] text-emerald-200/90">
                    အသားတင်အမြတ် (Net Profit = စုစုပေါင်းဝင်ငွေ − အစာဝယ်စရိတ်)
                  </div>
                  <div
                    className={`text-xl font-bold font-mono mt-0.5 ${
                      economySummary.netProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {economySummary.netProfit >= 0 ? '+' : ''}
                    {economySummary.netProfit.toLocaleString()} Gold
                  </div>
                </div>
                <div className="text-right text-[11px] text-[#d6be9c]">
                  <div>တိရစ္ဆာန် ဝယ်ယူရင်းနှီးငွေ</div>
                  <div className="font-mono font-bold text-amber-300">
                    {economySummary.animalPurchaseGold.toLocaleString()} Gold
                  </div>
                </div>
              </div>

              {/* Revenue & Cost Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="rounded-lg border border-[#6e5032]/60 bg-[#20160f] p-2.5">
                  <div className="text-[10px] text-[#c7b398]">ထွက်ရှိ (ဥ / နို့)</div>
                  <div className="text-xs font-mono font-bold text-[#fef3c7] mt-1">
                    🥚 {economySummary.eggsProduced} • 🥛 {economySummary.milkProduced}
                  </div>
                </div>
                <div className="rounded-lg border border-[#6e5032]/60 bg-[#20160f] p-2.5">
                  <div className="text-[10px] text-[#c7b398]">သိမ်းရန်ကျန် (ဥ / နို့)</div>
                  <div className="text-xs font-mono font-bold text-emerald-300 mt-1">
                    🥚 {economySummary.pendingEggs} • 🥛 {economySummary.pendingMilk}
                  </div>
                </div>
                <div className="rounded-lg border border-[#6e5032]/60 bg-[#20160f] p-2.5">
                  <div className="text-[10px] text-[#c7b398]">သိမ်းယူပြီး</div>
                  <div className="text-xs font-mono font-bold text-sky-300 mt-1">
                    🥚 {economySummary.eggsCollected} • 🥛 {economySummary.milkCollected}
                  </div>
                </div>
                <div className="rounded-lg border border-[#6e5032]/60 bg-[#20160f] p-2.5">
                  <div className="text-[10px] text-[#c7b398]">စုစုပေါင်း ဝင်ငွေ</div>
                  <div className="text-xs font-mono font-bold text-amber-300 mt-1">
                    {economySummary.totalRevenue.toLocaleString()} G
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg border border-[#6e5032]/60 bg-[#20160f] p-2.5">
                  <div className="text-[10px] text-[#c7b398]">ထွက်ကုန် ရောင်းငွေ</div>
                  <div className="text-xs font-mono font-bold text-emerald-300 mt-0.5">
                    +{economySummary.productSaleGold.toLocaleString()} G
                  </div>
                </div>
                <div className="rounded-lg border border-[#6e5032]/60 bg-[#20160f] p-2.5">
                  <div className="text-[10px] text-[#c7b398]">တိရစ္ဆာန် ရောင်းငွေ</div>
                  <div className="text-xs font-mono font-bold text-emerald-300 mt-0.5">
                    +{economySummary.liveAnimalSaleGold.toLocaleString()} G
                  </div>
                </div>
                <div className="rounded-lg border border-[#6e5032]/60 bg-[#20160f] p-2.5">
                  <div className="text-[10px] text-[#c7b398]">အစာ ဝယ်စရိတ်</div>
                  <div className="text-xs font-mono font-bold text-rose-300 mt-0.5">
                    -{economySummary.feedPurchaseGold.toLocaleString()} G
                  </div>
                </div>
              </div>

              <p className="text-[10px] text-[#b8a286] leading-relaxed">
                * တိရစ္ဆာန် ဝယ်ယူရင်းနှီးငွေကို သီးခြား ဖော်ပြထားပြီး Net Profit မှ ထပ်မံမနှုတ်ပါ။ အစာစားသုံးမှုကိုလည်း နှစ်ခါမနှုတ်ပါ (အစာဝယ်ချိန်တွင်သာ တစ်ကြိမ်သာ စာရင်းသွင်းပါသည်)။
              </p>

              {/* Recent Transactions */}
              <div className="rounded-xl border border-[#8c6842]/50 bg-[#140e09]/85 p-3 space-y-2">
                <div className="text-xs font-bold text-[#fde68a]">နောက်ဆုံး ငွေစာရင်း မှတ်တမ်း</div>
                {!ranchEconomyLedger || ranchEconomyLedger.transactions.length === 0 ? (
                  <div className="text-center text-xs text-[#b8a286] py-3">မှတ်တမ်း မရှိသေးပါ။</div>
                ) : (
                  <div className="space-y-1.5">
                    {ranchEconomyLedger.transactions
                      .slice()
                      .reverse()
                      .slice(0, 12)
                      .map((tx) => (
                        <div
                          key={tx.txId}
                          className="rounded-lg border border-[#5e4429]/60 bg-[#20160f] px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[#fef3c7] truncate">
                              {TX_TYPE_LABEL_MY[tx.type]}
                            </div>
                            <div className="text-[10px] text-[#b8a286] font-mono">
                              Day {tx.gameDay} • Qty {tx.quantity}
                            </div>
                          </div>
                          {tx.goldAmount > 0 && (
                            <span
                              className={`font-mono font-bold shrink-0 ${
                                tx.type === 'product_sale' || tx.type === 'live_animal_sale'
                                  ? 'text-emerald-300'
                                  : 'text-rose-300'
                              }`}
                            >
                              {tx.type === 'product_sale' || tx.type === 'live_animal_sale'
                                ? '+'
                                : '-'}
                              {tx.goldAmount.toLocaleString()}G
                            </span>
                          )}
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

        </div>

        {/* Sticky Footer — Primary Actions & Close Always Accessible */}
        <div className="shrink-0 px-4 sm:px-5 py-3 border-t border-[#6e5032]/65 bg-[#241910]/95 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-[11px] text-[#d6be9c] min-w-0">
            <span className="inline-flex sm:hidden items-center gap-1 font-mono font-bold text-amber-300 shrink-0">
              🪙 {playerCoins.toLocaleString()}
            </span>
            <span className="hidden sm:inline truncate">
              {totalPendingInPlot > 0
                ? `သိမ်းရန် ထွက်ကုန် ${totalPendingInPlot} ခု`
                : unfedPlotAnimals.length > 0
                ? `အစာကျွေးရန် ${unfedPlotAnimals.length} ကောင်`
                : `Day ${gameDay} · ${plot.shortLabel}`}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isMine && totalPendingInPlot > 0 && activeTab !== 'products' && (
              <button
                type="button"
                onClick={() => {
                  SoundSynth.playRustle();
                  setActiveTab('products');
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-600 border border-emerald-500/60 text-white transition cursor-pointer whitespace-nowrap"
              >
                ထွက်ကုန် ({totalPendingInPlot})
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-5 py-2 rounded-xl text-xs font-bold bg-[#332418] hover:bg-[#432f20] border border-[#8c6842]/70 text-[#fef3c7] transition cursor-pointer whitespace-nowrap"
            >
              ပိတ်မည်
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
