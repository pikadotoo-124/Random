/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  Edit3,
  Heart,
  Home,
  Loader2,
  PawPrint,
  ShoppingBag,
  Sparkles,
  Store,
  Trees,
  Utensils,
  X,
} from 'lucide-react';
import {
  CAT_BREEDS,
  DOG_BREEDS,
  MAX_CATS_PER_PLAYER,
  MAX_DOGS_PER_PLAYER,
  PET_FOOD_CATALOG,
  PET_HUNGRY_THRESHOLD,
  PET_SHOP_CONFIG,
  validatePetName,
} from '../game/data/PetCatalog';
import { renderPetPreviewToCanvas, type PetPoseIndex } from '../game/textures/PetTextures';
import type { ConnectionStatus } from '../game/multiplayer/types';
import type {
  InventorySlot,
  PetBehaviorMode,
  PetBreedDef,
  PetCareStateMap,
  PetFoodItemId,
  PetStatesMap,
  PlayerPetRecord,
  PlayerPetsMap,
} from '../game/types';
import { SoundSynth } from '../game/utils/SoundSynth';

type PetShopTab = 'dogs' | 'cats' | 'food' | 'my_pets';

const TIER_META: Record<PetBreedDef['qualityTier'], { label: string; style: string }> = {
  standard: {
    label: 'Basic',
    style: 'bg-[#2b241c] text-[#d6c7ad] border-[#574837]',
  },
  fine: {
    label: 'Improved',
    style: 'bg-emerald-950/80 text-emerald-200 border-emerald-600/50',
  },
  deluxe: {
    label: 'Deluxe',
    style: 'bg-sky-950/80 text-sky-200 border-sky-500/50',
  },
  premium: {
    label: 'Premium',
    style: 'bg-amber-950/80 text-amber-200 border-amber-500/60',
  },
  signature: {
    label: 'Signature ★',
    style: 'bg-purple-950/85 text-purple-200 border-purple-400/60',
  },
};

const POSE_OPTIONS: readonly { pose: PetPoseIndex; label: string }[] = [
  { pose: 0, label: 'Idle' },
  { pose: 1, label: 'Walk' },
  { pose: 2, label: 'Run' },
  { pose: 3, label: 'Sit' },
  { pose: 4, label: 'Sleep' },
  { pose: 5, label: 'Happy' },
];

interface PetPreviewCanvasProps {
  breedId: string;
  size?: number;
  pose?: PetPoseIndex;
  animate?: boolean;
}

const PetPreviewCanvas: React.FC<PetPreviewCanvasProps> = ({
  breedId,
  size = 78,
  pose = 0,
  animate = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderPetPreviewToCanvas(canvas, breedId, pose, phaseRef.current);
    if (!animate) return;

    let rafId = 0;
    let lastDraw = 0;
    const tick = (now: number) => {
      if (now - lastDraw >= 85) {
        // Light ~12fps preview loop — crisp motion, tiny CPU footprint
        phaseRef.current = now * 0.0022;
        renderPetPreviewToCanvas(canvas, breedId, pose, phaseRef.current);
        lastDraw = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [breedId, pose, animate]);

  return (
    <canvas
      ref={canvasRef}
      width={92}
      height={80}
      style={{ width: size, height: Math.round((size * 80) / 92) }}
      className="pointer-events-none select-none shrink-0"
    />
  );
};

function countItemInSlots(slots: InventorySlot[], itemId: string): number {
  let total = 0;
  for (const s of slots) {
    if (s && s.item === itemId && s.quantity > 0) total += s.quantity;
  }
  return total;
}

interface PetShopModalProps {
  playerPets: PlayerPetsMap;
  petStates: PetStatesMap;
  petCareState: PetCareStateMap;
  inventorySlots: InventorySlot[];
  currentUserId?: string;
  playerCoins: number;
  connectionStatus: ConnectionStatus;
  hasAvailableDogHouse: boolean;
  hasAvailableCatBed: boolean | null;
  statusNotice?: { text: string; tone: 'success' | 'error' | 'info' } | null;
  onBuyPet: (breedId: string, customName?: string) => void;
  onBuyFood: (itemId: PetFoodItemId, quantity: 1 | 5 | 10) => void;
  onFeedPet: (petId: string, foodItemId: PetFoodItemId) => void;
  onRenamePet: (petId: string, name: string) => void;
  onSetPetMode: (petId: string, mode: PetBehaviorMode) => void;
  onSetPetCarry: (petId: string, carry: boolean) => void;
  onPlayPet: (petId: string) => void;
  onClose: () => void;
}

export const PetShopModal: React.FC<PetShopModalProps> = ({
  playerPets,
  petStates,
  petCareState,
  inventorySlots,
  currentUserId,
  playerCoins,
  connectionStatus,
  hasAvailableDogHouse,
  hasAvailableCatBed,
  statusNotice,
  onBuyPet,
  onBuyFood,
  onFeedPet,
  onRenamePet,
  onSetPetMode,
  onSetPetCarry,
  onPlayPet,
  onClose,
}) => {
  const [tab, setTab] = useState<PetShopTab>('dogs');
  const [selectedBreedId, setSelectedBreedId] = useState<string | null>(null);
  const [previewPose, setPreviewPose] = useState<PetPoseIndex>(0);
  const [petNameDraft, setPetNameDraft] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [foodQty, setFoodQty] = useState<1 | 5 | 10>(1);
  const [editingPetId, setEditingPetId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (statusNotice) setBusy(false);
  }, [statusNotice]);

  const myPets = useMemo(() => {
    if (!currentUserId) return [] as PlayerPetRecord[];
    return Object.values(playerPets)
      .filter((p) => p.ownerId === currentUserId)
      .sort((a, b) => a.purchasedAt - b.purchasedAt);
  }, [playerPets, currentUserId]);

  const myDogCount = useMemo(() => myPets.filter((p) => p.species === 'dog').length, [myPets]);
  const myCatCount = useMemo(() => myPets.filter((p) => p.species === 'cat').length, [myPets]);

  const breedsToShow = tab === 'dogs' ? DOG_BREEDS : CAT_BREEDS;
  const isConnected = connectionStatus === 'connected';

  const selectedBreed = useMemo(() => {
    if (!selectedBreedId) return null;
    return [...DOG_BREEDS, ...CAT_BREEDS].find((b) => b.id === selectedBreedId) || null;
  }, [selectedBreedId]);

  const handleOpenBuyPanel = (breed: PetBreedDef) => {
    setLocalError(null);
    setSelectedBreedId(breed.id);
    setPreviewPose(5);
    setPetNameDraft(breed.nameEn.split(' ')[0]);
    SoundSynth.playSuccess();
  };

  const handleConfirmPurchase = () => {
    if (!selectedBreed) return;
    if (!isConnected) {
      setLocalError('ဆာဗာသို့ မချိတ်ဆက်ရသေးပါ။');
      return;
    }
    if (selectedBreed.species === 'dog') {
      if (myDogCount >= MAX_DOGS_PER_PLAYER) {
        setLocalError(`ခွေး ${MAX_DOGS_PER_PLAYER} ကောင်သာ မွေးနိုင်သည်`);
        return;
      }
      if (!hasAvailableDogHouse) {
        setLocalError('Build Menu → Homes မှ Dog House အရင်ဆောက်ပါ');
        return;
      }
    } else {
      if (myCatCount >= MAX_CATS_PER_PLAYER) {
        setLocalError(`ကြောင် ${MAX_CATS_PER_PLAYER} ကောင်သာ မွေးနိုင်သည်`);
        return;
      }
      if (hasAvailableCatBed === false) {
        setLocalError('Build Menu → Homes မှ Cat House (သို့) Cat Bed အရင်ထားပါ');
        return;
      }
    }
    if (playerCoins < selectedBreed.priceGold) {
      setLocalError('Gold မလုံလောက်ပါ');
      return;
    }
    const nameCheck = validatePetName(petNameDraft);
    if (!nameCheck.ok) {
      setLocalError(nameCheck.reason || 'အမည် မမှန်ပါ');
      return;
    }
    setLocalError(null);
    setBusy(true);
    SoundSynth.playCoin();
    onBuyPet(selectedBreed.id, nameCheck.name);
    setSelectedBreedId(null);
  };

  const handleBuyFood = (itemId: PetFoodItemId) => {
    if (!isConnected) {
      setLocalError('ဆာဗာသို့ မချိတ်ဆက်ရသေးပါ။');
      return;
    }
    setLocalError(null);
    setBusy(true);
    SoundSynth.playCoin();
    onBuyFood(itemId, foodQty);
  };

  const handleSaveRename = (petId: string) => {
    const check = validatePetName(renameDraft);
    if (!check.ok || !check.name) {
      setLocalError(check.reason || 'အမည် မမှန်ပါ');
      return;
    }
    setLocalError(null);
    onRenamePet(petId, check.name);
    setEditingPetId(null);
    SoundSynth.playSuccess();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#120d08]/75 backdrop-blur-sm p-2 sm:p-3 select-none"
      onClick={onClose}
    >
      {/* Compact Wood & Parchment RPG Panel */}
      <div
        className="w-full max-w-3xl max-h-[86dvh] flex flex-col rounded-2xl bg-[#221a13] border-2 border-[#6e5234] shadow-2xl shadow-black/80 ring-1 ring-[#eab308]/20 overflow-hidden text-[#f3e6cf]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Compact Header */}
        <div className="flex items-center justify-between px-3.5 py-2.5 bg-gradient-to-b from-[#3b2c1e] to-[#281e15] border-b border-[#5b432b] gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#d97706]/20 border border-[#eab308]/45 flex items-center justify-center shrink-0">
              <Store size={16} className="text-[#fbbf24]" />
            </div>
            <div className="min-w-0 leading-tight">
              <h2 className="text-sm sm:text-[15px] font-bold text-[#fef3c7] truncate">
                🐾 Pet Shop • အိမ်မွေးတိရစ္ဆာန်ဆိုင်
              </h2>
              <p className="text-[10px] text-[#cbb694] truncate">
                {PET_SHOP_CONFIG.merchant.nameMy}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#16100b] border border-[#eab308]/40 text-[#fcd34d] font-bold text-xs tabular-nums">
              <Coins size={12} />
              <span>{playerCoins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-lg flex items-center justify-center bg-[#32261b] border border-[#60472e] text-[#d6c2a0] hover:text-white cursor-pointer"
              aria-label="ပိတ်ရန်"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Compact Tabs */}
        <div className="flex items-center gap-1 px-2.5 py-1.5 bg-[#1b140e] border-b border-[#4a3724] overflow-x-auto shrink-0">
          {(
            [
              { id: 'dogs', label: `ခွေး (${myDogCount}/${MAX_DOGS_PER_PLAYER})`, icon: '🐕' },
              { id: 'cats', label: `ကြောင် (${myCatCount}/${MAX_CATS_PER_PLAYER})`, icon: '🐈' },
              { id: 'food', label: 'အစာဆိုင်', icon: '🦴' },
              { id: 'my_pets', label: `My Pets (${myPets.length})`, icon: '🐾' },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setSelectedBreedId(null);
                  setLocalError(null);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap border flex items-center gap-1 transition cursor-pointer ${
                  active
                    ? 'bg-[#b45309]/35 border-[#f59e0b]/70 text-[#fef3c7]'
                    : 'bg-[#2a2017] border-[#493725] text-[#bfa986] hover:text-[#f5e7ce]'
                }`}
              >
                <span>{t.icon}</span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Inline Notice */}
        {(localError || statusNotice) && (
          <div
            className={`mx-3 mt-2 px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center gap-1.5 shrink-0 ${
              localError || statusNotice?.tone === 'error'
                ? 'bg-red-950/70 border-red-500/45 text-red-200'
                : statusNotice?.tone === 'success'
                ? 'bg-emerald-950/70 border-emerald-500/45 text-emerald-200'
                : 'bg-sky-950/70 border-sky-500/45 text-sky-200'
            }`}
          >
            {localError || statusNotice?.tone === 'error' ? (
              <AlertCircle size={13} className="shrink-0" />
            ) : (
              <CheckCircle2 size={13} className="shrink-0" />
            )}
            <span className="truncate">{localError || statusNotice?.text}</span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {/* Compact Gate Alert */}
          {tab === 'dogs' && !hasAvailableDogHouse && (
            <div className="px-2.5 py-1.5 rounded-lg bg-[#3b2912] border border-[#d97706]/55 text-[#fde68a] text-[11px] flex items-center gap-2">
              <Home size={14} className="shrink-0" />
              <span>ခွေးဝယ်ရန် <strong>Build Menu → Homes → Dog House</strong> အရင်ဆောက်ပါ။</span>
            </div>
          )}
          {tab === 'cats' && hasAvailableCatBed !== true && (
            <div className="px-2.5 py-1.5 rounded-lg bg-[#3b2912] border border-[#d97706]/55 text-[#fde68a] text-[11px] flex items-center gap-2">
              <Home size={14} className="shrink-0" />
              <span>ကြောင်ဝယ်ရန် <strong>Build Menu → Homes → Cat House</strong> (သို့) အိမ်တွင်း Cat Bed ထားပါ။</span>
            </div>
          )}

          {/* Compact Breed Grid with Live Quality & Pose Inspection */}
          {(tab === 'dogs' || tab === 'cats') && (
            <div className="space-y-2.5">
              {/* Pose preview selector */}
              <div className="flex items-center justify-between gap-2 flex-wrap px-1">
                <span className="text-[10px] text-[#c8b28d]">
                  ဈေးနှုန်းအလိုက် Body Design & Animation ကွာခြားသည်
                </span>
                <div className="flex items-center gap-1 overflow-x-auto">
                  {POSE_OPTIONS.map((opt) => (
                    <button
                      key={opt.pose}
                      type="button"
                      onClick={() => setPreviewPose(opt.pose)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                        previewPose === opt.pose
                          ? 'bg-[#d97706]/35 border-[#fbbf24]/70 text-[#fef3c7]'
                          : 'bg-[#1a140e] border-[#423222] text-[#a99372] hover:text-[#f3e6cf]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {breedsToShow.map((breed) => {
                  const tier = TIER_META[breed.qualityTier];
                  const limitReached =
                    breed.species === 'dog'
                      ? myDogCount >= MAX_DOGS_PER_PLAYER
                      : myCatCount >= MAX_CATS_PER_PLAYER;
                  const reqMissing =
                    breed.species === 'dog' ? !hasAvailableDogHouse : hasAvailableCatBed === false;
                  const cantAfford = playerCoins < breed.priceGold;
                  const disabled = limitReached || reqMissing || busy;
                  const selected = selectedBreedId === breed.id;

                  return (
                    <div
                      key={breed.id}
                      onClick={() => handleOpenBuyPanel(breed)}
                      className={`p-2 rounded-xl border flex flex-col gap-1.5 transition cursor-pointer ${
                        selected
                          ? 'bg-[#36281a] border-[#f59e0b] ring-1 ring-[#fbbf24]/45'
                          : 'bg-[#1a140e] border-[#483624] hover:border-[#8a6842]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded border leading-none ${tier.style}`}
                        >
                          {tier.label}
                        </span>
                        <span className="text-[10px] font-bold text-[#fcd34d] tabular-nums">
                          {breed.priceGold.toLocaleString()}
                        </span>
                      </div>

                      <div className="flex items-center justify-center rounded-lg bg-gradient-to-b from-[#2f2419] to-[#1a130d] border border-[#3e2f20] py-1">
                        <PetPreviewCanvas breedId={breed.id} size={74} pose={previewPose} animate />
                      </div>

                      <div className="text-center leading-tight min-h-[26px] flex flex-col justify-center">
                        <div className="text-[11px] font-bold text-[#fef3c7] truncate">
                          {breed.nameEn}
                        </div>
                        <div className="text-[9px] text-[#baa27c] truncate">
                          {breed.qualityLabelMy}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={disabled}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenBuyPanel(breed);
                        }}
                        className={`w-full py-1 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 ${
                          disabled || cantAfford
                            ? 'bg-[#2a2118] text-[#7a6850] border border-[#3b2e20] cursor-not-allowed'
                            : 'bg-[#d97706] hover:bg-[#f59e0b] text-[#1a1107] border border-[#fde68a]/40 cursor-pointer'
                        }`}
                      >
                        <ShoppingBag size={11} />
                        <span>
                          {limitReached
                            ? 'ပြည့်ပြီး'
                            : reqMissing
                            ? breed.species === 'dog'
                              ? 'Dog House လို'
                              : 'Cat House လို'
                            : cantAfford
                            ? 'Gold မလောက်'
                            : 'ရွေးမည်'}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Compact Confirm Purchase Bar */}
              {selectedBreed && (
                <div className="p-2.5 rounded-xl bg-[#312418] border border-[#d97706]/65 flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="rounded-lg bg-[#1d1610] border border-[#4c3926] p-0.5 shrink-0">
                      <PetPreviewCanvas breedId={selectedBreed.id} size={56} pose={previewPose} animate />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-[#fef3c7]">
                          {selectedBreed.nameMy}
                        </span>
                        <span className="text-[10px] font-bold text-[#fcd34d]">
                          • {selectedBreed.priceGold.toLocaleString()} G
                        </span>
                      </div>
                      <input
                        type="text"
                        maxLength={18}
                        value={petNameDraft}
                        onChange={(e) => setPetNameDraft(e.target.value)}
                        placeholder="အမည် (1–18)"
                        className="w-full sm:w-52 px-2.5 py-1 rounded-lg bg-[#15100b] border border-[#614830] text-xs text-[#fef3c7] focus:outline-none focus:border-[#fbbf24]"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 justify-end">
                    <button
                      type="button"
                      onClick={() => setSelectedBreedId(null)}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#241b13] border border-[#523d28] text-[#cfb997] cursor-pointer"
                    >
                      ပယ်ဖျက်
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleConfirmPurchase}
                      className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/40 flex items-center gap-1 cursor-pointer"
                    >
                      {busy && <Loader2 size={12} className="animate-spin" />}
                      <span>ဝယ်ယူမည်</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Compact Pet Food Tab */}
          {tab === 'food' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-[10px] text-[#c8b28d]">
                  Inventory ထဲသို့သာ ဝင်မည် (Auto-Feed မရှိပါ)
                </span>
                <div className="flex items-center gap-1">
                  {([1, 5, 10] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setFoodQty(q)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold border cursor-pointer ${
                        foodQty === q
                          ? 'bg-[#d97706]/35 border-[#fbbf24]/70 text-[#fef3c7]'
                          : 'bg-[#1a140e] border-[#423222] text-[#a99372]'
                      }`}
                    >
                      ×{q}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PET_FOOD_CATALOG.map((food) => {
                  const totalCost = food.priceGold * foodQty;
                  const owned = countItemInSlots(inventorySlots, food.id);
                  const cantAfford = playerCoins < totalCost;
                  return (
                    <div
                      key={food.id}
                      className={`p-2.5 rounded-xl bg-[#1a140e] border flex flex-col gap-1.5 ${
                        food.tier === 'luxury' ? 'border-[#eab308]/55' : 'border-[#483624]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xl leading-none">{food.icon}</span>
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#2a2017] border border-[#4e3a27] text-[#d6c2a0]">
                          {food.species === 'dog' ? '🐕 Dog' : '🐈 Cat'} • +{food.hungerRestore}
                        </span>
                      </div>
                      <div className="text-[11px] font-bold text-[#fef3c7] flex items-center gap-1 truncate">
                        <span>{food.nameMy}</span>
                        {food.sparkleBurst && <Sparkles size={11} className="text-[#fbbf24] shrink-0" />}
                      </div>
                      <div className="text-[10px] text-[#baa27c]">
                        အိတ်ထဲရှိ: <strong className="text-emerald-300">{owned}</strong>
                      </div>
                      <button
                        type="button"
                        disabled={cantAfford || busy}
                        onClick={() => handleBuyFood(food.id)}
                        className={`w-full py-1.5 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 ${
                          cantAfford || busy
                            ? 'bg-[#2a2118] text-[#7a6850] border border-[#3b2e20] cursor-not-allowed'
                            : 'bg-[#d97706] hover:bg-[#f59e0b] text-[#1a1107] cursor-pointer'
                        }`}
                      >
                        <Coins size={11} />
                        <span>×{foodQty} ({totalCost.toLocaleString()})</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Compact My Pets Tab */}
          {tab === 'my_pets' && (
            <div className="space-y-2">
              {myPets.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#1a140e] border border-[#483624] text-center space-y-1.5">
                  <PawPrint size={26} className="mx-auto text-[#8a7254]" />
                  <div className="text-xs font-bold text-[#e6d5b8]">Pet မရှိသေးပါ</div>
                </div>
              ) : (
                myPets.map((pet) => {
                  const state = petStates[pet.petId];
                  const care = petCareState[pet.petId];
                  const hunger = care?.hunger ?? 100;
                  const happiness = care?.happiness ?? 100;
                  const isHungry = hunger <= PET_HUNGRY_THRESHOLD;
                  const isCarried = state?.mode === 'carried' && state?.carriedByUid === currentUserId;
                  const compatibleFoods = PET_FOOD_CATALOG.filter((f) => f.species === pet.species);

                  return (
                    <div
                      key={pet.petId}
                      className="p-2.5 rounded-xl bg-[#1a140e] border border-[#523d28] flex flex-col sm:flex-row gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 sm:w-44 shrink-0">
                        <div className="rounded-lg bg-[#281e15] border border-[#4b3826] p-0.5 shrink-0">
                          <PetPreviewCanvas breedId={pet.breedId} size={62} pose={isHungry ? 3 : 0} animate />
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          {editingPetId === pet.petId ? (
                            <div className="space-y-1">
                              <input
                                type="text"
                                maxLength={18}
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                className="w-full px-1.5 py-0.5 rounded bg-[#140f0b] border border-[#fbbf24] text-[11px] text-white"
                              />
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleSaveRename(pet.petId)}
                                  className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingPetId(null)}
                                  className="px-1.5 py-0.5 rounded bg-[#3b2e21] text-[#d6c2a0] text-[9px] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1">
                              <span className="font-bold text-xs text-[#fef3c7] truncate">{pet.name}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPetId(pet.petId);
                                  setRenameDraft(pet.name);
                                }}
                                className="text-[#a99372] hover:text-[#fbbf24] cursor-pointer"
                              >
                                <Edit3 size={11} />
                              </button>
                            </div>
                          )}
                          <div className="text-[10px] text-[#baa27c]">
                            {pet.species === 'dog' ? '🐕' : '🐈'}{' '}
                            {isCarried
                              ? 'ချီထား'
                              : state?.mode === 'follow'
                              ? 'လိုက်နေ'
                              : state?.mode === 'roam_outdoor'
                              ? 'ခြံထဲ'
                              : state?.mode === 'roam_indoor'
                              ? 'အိမ်ထဲ'
                              : 'အိမ်တွင်'}
                          </div>
                        </div>
                      </div>

                      <div className="flex-1 space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <div className="flex justify-between text-[9px] text-[#cbb694] mb-0.5">
                              <span className="flex items-center gap-0.5">
                                <Utensils size={9} /> Hunger
                              </span>
                              <span>{Math.round(hunger)}%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#31251a] overflow-hidden">
                              <div
                                className={hunger <= 35 ? 'h-full bg-amber-400' : 'h-full bg-emerald-500'}
                                style={{ width: `${Math.max(4, Math.min(100, hunger))}%` }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-[9px] text-[#cbb694] mb-0.5">
                              <span className="flex items-center gap-0.5">
                                <Heart size={9} /> Happy
                              </span>
                              <span>{Math.round(happiness)}%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#31251a] overflow-hidden">
                              <div
                                className="h-full bg-pink-400"
                                style={{ width: `${Math.max(4, Math.min(100, happiness))}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {pet.species === 'dog' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onSetPetMode(pet.petId, 'follow')}
                                className="px-2 py-1 rounded-md text-[10px] font-bold bg-[#2c2118] border border-[#523d28] text-[#f3e6cf] cursor-pointer"
                              >
                                လိုက်ခဲ့
                              </button>
                              <button
                                type="button"
                                onClick={() => onSetPetMode(pet.petId, 'home')}
                                className="px-2 py-1 rounded-md text-[10px] font-bold bg-[#2c2118] border border-[#523d28] text-[#f3e6cf] cursor-pointer"
                              >
                                အိမ်ပြန်
                              </button>
                            </>
                          ) : (
                            <>
                              {pet.homeHouseId && (
                                <button
                                  type="button"
                                  onClick={() => onSetPetMode(pet.petId, 'roam_indoor')}
                                  className="px-2 py-1 rounded-md text-[10px] font-bold bg-[#2c2118] border border-[#523d28] text-[#f3e6cf] cursor-pointer flex items-center gap-0.5"
                                >
                                  <Home size={10} /> အိမ်ထဲ
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onSetPetMode(pet.petId, 'roam_outdoor')}
                                className="px-2 py-1 rounded-md text-[10px] font-bold bg-[#2c2118] border border-[#523d28] text-[#f3e6cf] cursor-pointer flex items-center gap-0.5"
                              >
                                <Trees size={10} /> ခြံထဲ
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => onSetPetCarry(pet.petId, !isCarried)}
                            className="px-2 py-1 rounded-md text-[10px] font-bold bg-[#2c2118] border border-[#523d28] text-sky-200 cursor-pointer"
                          >
                            {isCarried ? 'ပြန်ချ' : 'ချီမည်'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onPlayPet(pet.petId)}
                            className="px-2 py-1 rounded-md text-[10px] font-bold bg-pink-950/60 border border-pink-500/40 text-pink-200 cursor-pointer flex items-center gap-0.5"
                          >
                            <Heart size={10} /> ကစား
                          </button>
                          {compatibleFoods.map((f) => {
                            const count = countItemInSlots(inventorySlots, f.id);
                            return (
                              <button
                                key={f.id}
                                type="button"
                                disabled={count <= 0}
                                onClick={() => onFeedPet(pet.petId, f.id)}
                                className={`px-1.5 py-1 rounded-md text-[10px] font-bold border ${
                                  count > 0
                                    ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200 cursor-pointer'
                                    : 'bg-[#1c1610] border-[#33271c] text-[#6d5c46] cursor-not-allowed'
                                }`}
                              >
                                {f.icon}×{count}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
