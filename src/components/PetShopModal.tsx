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
  CAT_BED_PRICE_GOLD,
  CAT_BREEDS,
  DOG_BREEDS,
  DOG_HOUSE_PRICE_GOLD,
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
import { UI_THEME } from './uiTheme';

type PetShopTab = 'dogs' | 'cats' | 'food' | 'my_pets';

interface PetPreviewCanvasProps {
  breedId: string;
  size?: number;
  animate?: boolean;
}

const PetPreviewCanvas: React.FC<PetPreviewCanvasProps> = ({
  breedId,
  size = 82,
  animate = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pose, setPose] = useState<PetPoseIndex>(0);

  useEffect(() => {
    if (!animate) return;
    const id = window.setInterval(() => {
      setPose((prev) => (prev === 0 ? 1 : 0));
    }, 650);
    return () => window.clearInterval(id);
  }, [animate]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderPetPreviewToCanvas(canvas, breedId, pose);
  }, [breedId, pose]);

  return (
    <canvas
      ref={canvasRef}
      width={88}
      height={78}
      style={{ width: size, height: Math.round((size * 78) / 88) }}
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

const QUALITY_BADGE_STYLE: Record<PetBreedDef['qualityTier'], string> = {
  standard: 'bg-stone-700/60 text-stone-200 border-stone-500/40',
  fine: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
  deluxe: 'bg-sky-500/15 text-sky-300 border-sky-400/35',
  premium: 'bg-amber-500/15 text-amber-300 border-amber-400/40',
  signature: 'bg-purple-500/18 text-purple-200 border-purple-400/45',
};

interface PetShopModalProps {
  playerPets: PlayerPetsMap;
  petStates: PetStatesMap;
  petCareState: PetCareStateMap;
  inventorySlots: InventorySlot[];
  currentUserId?: string;
  playerCoins: number;
  connectionStatus: ConnectionStatus;
  hasAvailableDogHouse: boolean;
  /** `true` if known present, `false` if known missing, `null` if interior hasn't been inspected yet (server validates strictly) */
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
  const [petNameDraft, setPetNameDraft] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [foodQty, setFoodQty] = useState<1 | 5 | 10>(1);
  const [editingPetId, setEditingPetId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (statusNotice) {
      setBusy(false);
    }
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
    setPetNameDraft(breed.nameEn.split(' ')[0]);
    SoundSynth.playSuccess();
  };

  const handleConfirmPurchase = () => {
    if (!selectedBreed) return;
    if (!isConnected) {
      setLocalError('ဆာဗာသို့ ချိတ်ဆက်ထားခြင်း မရှိသေးပါ။ ခဏစောင့်ပါ။');
      return;
    }
    if (selectedBreed.species === 'dog') {
      if (myDogCount >= MAX_DOGS_PER_PLAYER) {
        setLocalError(`ခွေးအများဆုံး ${MAX_DOGS_PER_PLAYER} ကောင်သာ မွေးမြူနိုင်ပါသည်။`);
        return;
      }
      if (!hasAvailableDogHouse) {
        setLocalError('ခွေးဝယ်ယူရန် Dog House အရင်ဆောက်ပါ။');
        return;
      }
    } else {
      if (myCatCount >= MAX_CATS_PER_PLAYER) {
        setLocalError(`ကြောင်အများဆုံး ${MAX_CATS_PER_PLAYER} ကောင်သာ မွေးမြူနိုင်ပါသည်။`);
        return;
      }
      if (hasAvailableCatBed === false) {
        setLocalError('ကြောင်ဝယ်ယူရန် အိမ်ထဲတွင် Cat Bed အရင်ထားပါ။');
        return;
      }
    }
    if (playerCoins < selectedBreed.priceGold) {
      setLocalError('Gold မလုံလောက်ပါ။');
      return;
    }
    const nameCheck = validatePetName(petNameDraft);
    if (!nameCheck.ok) {
      setLocalError(nameCheck.reason || 'သင့်တော်သော အမည်တစ်ခု ထည့်ပါ');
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
      setLocalError('ဆာဗာသို့ ချိတ်ဆက်ထားခြင်း မရှိသေးပါ။');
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
      setLocalError(check.reason || 'အမည် မမှန်ကန်ပါ');
      return;
    }
    setLocalError(null);
    onRenamePet(petId, check.name);
    setEditingPetId(null);
    SoundSynth.playSuccess();
  };

  return (
    <div className={UI_THEME.backdrop} onClick={onClose}>
      <div
        className={`${UI_THEME.panel} max-w-4xl`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={UI_THEME.header}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/18 border border-amber-400/40 flex items-center justify-center shrink-0">
              <Store size={20} className="text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-amber-100 truncate">
                {PET_SHOP_CONFIG.displayLabel}
              </h2>
              <p className="text-[11px] sm:text-xs text-stone-400 truncate">
                {PET_SHOP_CONFIG.merchant.labelMy}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className={UI_THEME.goldBadge}>
              <Coins size={14} className="text-amber-400" />
              <span>{playerCoins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className={UI_THEME.closeBtn}
              aria-label="ပိတ်ရန်"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* 4 Tabs */}
        <div className="flex items-center gap-1.5 px-3 sm:px-5 py-2.5 border-b border-[#342e25] bg-[#181511] overflow-x-auto shrink-0">
          {(
            [
              { id: 'dogs', label: 'ခွေးများ (Dogs)', icon: '🐕' },
              { id: 'cats', label: 'ကြောင်များ (Cats)', icon: '🐈' },
              { id: 'food', label: 'အစာဆိုင် (Pet Food)', icon: '🦴' },
              {
                id: 'my_pets',
                label: `ကျွန်ုပ်၏အိမ်မွေးတိရစ္ဆာန် (${myPets.length})`,
                icon: '🐾',
              },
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
                className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-amber-500/20 text-amber-200 border-amber-400/50 shadow-sm'
                    : 'bg-[#221d17] text-stone-400 border-[#383127] hover:text-stone-200 hover:bg-[#2a241d]'
                }`}
              >
                <span>{t.icon}</span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Status / Validation Notice */}
        {(localError || statusNotice) && (
          <div
            className={`mx-4 sm:mx-5 mt-3 px-3.5 py-2.5 rounded-xl border text-xs flex items-center gap-2 shrink-0 ${
              localError || statusNotice?.tone === 'error'
                ? 'bg-red-500/12 border-red-400/35 text-red-200'
                : statusNotice?.tone === 'success'
                ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200'
                : 'bg-sky-500/12 border-sky-400/35 text-sky-200'
            }`}
          >
            {localError || statusNotice?.tone === 'error' ? (
              <AlertCircle size={15} className="shrink-0" />
            ) : (
              <CheckCircle2 size={15} className="shrink-0" />
            )}
            <span className="leading-snug">{localError || statusNotice?.text}</span>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {/* Merchant Greeting */}
          {(tab === 'dogs' || tab === 'cats') && (
            <div className={`${UI_THEME.subCard} p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5`}>
              <div className="text-xs text-stone-300 leading-relaxed">
                <span className="text-amber-300 font-semibold">{PET_SHOP_CONFIG.merchant.nameMy}: </span>
                {PET_SHOP_CONFIG.merchant.greetingMy}
                <div className="text-[11px] text-stone-400 mt-1">
                  ဈေးနှုန်းကွာခြားမှုသည် အသွင်အပြင်နှင့် အလှအပအဆင့်အတွက်သာ ဖြစ်ပါသည် (Gameplay အားသာချက် မရှိပါ)။
                </div>
              </div>
              <div className="text-[11px] px-2.5 py-1.5 rounded-lg border shrink-0 bg-[#1e1a15] border-[#3d352a] text-stone-200">
                {tab === 'dogs' ? (
                  <span>
                    ပိုင်ဆိုင်မှု: <strong className="text-amber-300">{myDogCount}/{MAX_DOGS_PER_PLAYER}</strong>
                  </span>
                ) : (
                  <span>
                    ပိုင်ဆိုင်မှု: <strong className="text-amber-300">{myCatCount}/{MAX_CATS_PER_PLAYER}</strong>
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Requirement Gate Banners */}
          {tab === 'dogs' && !hasAvailableDogHouse && (
            <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/12 border border-amber-400/40 text-amber-200 text-xs flex items-start gap-2">
              <Home size={16} className="shrink-0 mt-0.5 text-amber-300" />
              <div>
                <div className="font-bold">ခွေးဝယ်ယူရန် Dog House အရင်ဆောက်ပါ။</div>
                <div className="text-[11px] text-amber-100/80 mt-0.5">
                  Build Menu သို့မဟုတ် Crafting မှ <strong>ခွေးအိမ် (Dog House — {DOG_HOUSE_PRICE_GOLD.toLocaleString()} Gold)</strong> ကို မိမိခြံထဲတွင် အရင်ဆောက်ထားပါ။
                </div>
              </div>
            </div>
          )}

          {tab === 'cats' && hasAvailableCatBed !== true && (
            <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/12 border border-amber-400/40 text-amber-200 text-xs flex items-start gap-2">
              <Home size={16} className="shrink-0 mt-0.5 text-amber-300" />
              <div>
                <div className="font-bold">
                  {hasAvailableCatBed === false
                    ? 'ကြောင်ဝယ်ယူရန် အိမ်ထဲတွင် Cat Bed အရင်ထားပါ။'
                    : 'ကြောင်ဝယ်ယူရန် အိမ်ထဲတွင် Cat Bed (ကြောင်အိပ်ယာ) ထားရှိရပါမည်။'}
                </div>
                <div className="text-[11px] text-amber-100/80 mt-0.5">
                  အိမ်အတွင်း ပရိဘောဂဆိုင်မှ <strong>Cat Bed ({CAT_BED_PRICE_GOLD.toLocaleString()} Gold)</strong> ဝယ်ယူ၍ အိမ်ထဲတွင် ချထားပါ။
                </div>
              </div>
            </div>
          )}

          {/* Dogs / Cats Grid */}
          {(tab === 'dogs' || tab === 'cats') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {breedsToShow.map((breed) => {
                const limitReached =
                  breed.species === 'dog'
                    ? myDogCount >= MAX_DOGS_PER_PLAYER
                    : myCatCount >= MAX_CATS_PER_PLAYER;
                const reqMissing =
                  breed.species === 'dog' ? !hasAvailableDogHouse : hasAvailableCatBed === false;
                const cantAfford = playerCoins < breed.priceGold;
                const disabled = limitReached || reqMissing || busy;

                return (
                  <div
                    key={breed.id}
                    className={`${UI_THEME.subCard} p-3.5 flex flex-col gap-2.5 border transition hover:border-amber-400/40`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${QUALITY_BADGE_STYLE[breed.qualityTier]}`}
                      >
                        {breed.qualityLabelMy}
                      </span>
                      <div className="flex items-center gap-1 text-amber-300 font-bold text-xs">
                        <Coins size={13} />
                        <span>{breed.priceGold.toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-center rounded-xl bg-gradient-to-b from-[#231e18] to-[#17130f] border border-[#322b22] py-2">
                      <PetPreviewCanvas breedId={breed.id} size={96} animate />
                    </div>

                    <div className="space-y-1 flex-1">
                      <div className="font-bold text-sm text-stone-100">{breed.nameMy}</div>
                      <p className="text-[11px] text-stone-400 leading-snug">{breed.descriptionMy}</p>
                    </div>

                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => handleOpenBuyPanel(breed)}
                      className={`w-full py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                        disabled || cantAfford
                          ? UI_THEME.disabledBtn
                          : UI_THEME.primaryAmberBtn
                      }`}
                    >
                      <ShoppingBag size={14} />
                      <span>
                        {limitReached
                          ? 'ပိုင်ဆိုင်မှု ပြည့်ပြီး'
                          : reqMissing
                          ? breed.species === 'dog'
                            ? 'Dog House လိုအပ်'
                            : 'Cat Bed လိုအပ်'
                          : cantAfford
                          ? 'Gold မလုံလောက်'
                          : 'ရွေးချယ်ဝယ်ယူမည်'}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Naming Confirmation Drawer inside Modal */}
          {selectedBreed && (
            <div className="p-4 rounded-2xl bg-[#241f18] border border-amber-400/50 shadow-xl space-y-3">
              <div className="flex items-center gap-3">
                <PetPreviewCanvas breedId={selectedBreed.id} size={64} animate />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-amber-200">{selectedBreed.nameMy}</div>
                  <div className="text-xs text-stone-300">
                    စုစုပေါင်း ကျသင့်ငွေ:{' '}
                    <span className="text-amber-300 font-bold">
                      {selectedBreed.priceGold.toLocaleString()} Gold
                    </span>
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-stone-300 block">
                  အိမ်မွေးတိရစ္ဆာန်အမည် ပေးပါ (၁–၁၈ လုံး)
                </label>
                <input
                  type="text"
                  maxLength={18}
                  value={petNameDraft}
                  onChange={(e) => setPetNameDraft(e.target.value)}
                  placeholder="ဥပမာ - ရွှေဝါ / Milo"
                  className="w-full px-3 py-2 rounded-xl bg-[#13110e] border border-[#4a4033] text-stone-100 text-sm focus:outline-none focus:border-amber-400"
                />
              </div>
              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedBreedId(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#2e2820] border border-[#453c30] text-stone-300 hover:text-white cursor-pointer"
                >
                  ပယ်ဖျက်ရန်
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleConfirmPurchase}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                    busy ? UI_THEME.disabledBtn : UI_THEME.primaryGreenBtn
                  }`}
                >
                  {busy && <Loader2 size={14} className="animate-spin" />}
                  <span>အတည်ပြုဝယ်ယူမည်</span>
                </button>
              </div>
            </div>
          )}

          {/* Pet Food Shop Tab */}
          {tab === 'food' && (
            <div className="space-y-3.5">
              <div className={`${UI_THEME.subCard} p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5`}>
                <div className="text-xs text-stone-300 leading-relaxed">
                  ဝယ်ယူသမျှ အစာများသည် <strong>Inventory</strong> ထဲသို့သာ ရောက်ရှိမည်ဖြစ်ပြီး အလိုအလျောက် ကျွေးမွေးခြင်း မရှိပါ။
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[11px] text-stone-400 mr-1">အရေအတွက်:</span>
                  {([1, 5, 10] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => {
                        setFoodQty(q);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer transition ${
                        foodQty === q
                          ? 'bg-amber-500/25 border-amber-400/50 text-amber-200'
                          : 'bg-[#1e1a15] border-[#383127] text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      ×{q}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {PET_FOOD_CATALOG.map((food) => {
                  const totalCost = food.priceGold * foodQty;
                  const owned = countItemInSlots(inventorySlots, food.id);
                  const cantAfford = playerCoins < totalCost;
                  return (
                    <div
                      key={food.id}
                      className={`${UI_THEME.subCard} p-3.5 flex flex-col gap-2.5 border ${
                        food.tier === 'luxury' ? 'border-amber-400/35' : 'border-[#322c23]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-2xl leading-none">{food.icon}</span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                            food.species === 'dog'
                              ? 'bg-orange-500/15 text-orange-200 border-orange-400/30'
                              : 'bg-sky-500/15 text-sky-200 border-sky-400/30'
                          }`}
                        >
                          {food.species === 'dog' ? '🐕 ခွေးအတွက်သာ' : '🐈 ကြောင်အတွက်သာ'}
                        </span>
                      </div>
                      <div className="space-y-1 flex-1">
                        <div className="font-bold text-sm text-stone-100 flex items-center gap-1.5">
                          <span>{food.nameMy}</span>
                          {food.sparkleBurst && <Sparkles size={13} className="text-amber-300" />}
                        </div>
                        <p className="text-[11px] text-stone-400 leading-snug">{food.descriptionMy}</p>
                        <div className="text-[11px] text-stone-300 pt-0.5">
                          အိတ်ထဲရှိပြီးသား: <strong className="text-emerald-300">{owned}</strong>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={cantAfford || busy}
                        onClick={() => handleBuyFood(food.id)}
                        className={`w-full py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                          cantAfford || busy ? UI_THEME.disabledBtn : UI_THEME.primaryAmberBtn
                        }`}
                      >
                        <Coins size={13} />
                        <span>
                          ×{foodQty} ဝယ်မည် ({totalCost.toLocaleString()})
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* My Pets Tab */}
          {tab === 'my_pets' && (
            <div className="space-y-3">
              {myPets.length === 0 ? (
                <div className={`${UI_THEME.subCard} p-8 text-center space-y-2`}>
                  <PawPrint size={34} className="mx-auto text-stone-500" />
                  <div className="text-sm font-bold text-stone-200">
                    အိမ်မွေးတိရစ္ဆာန် မရှိသေးပါ
                  </div>
                  <p className="text-xs text-stone-400">
                    ခွေးများ သို့မဟုတ် ကြောင်များ Tab မှ နှစ်သက်ရာ တိရစ္ဆာန်လေးတစ်ကောင် ဝယ်ယူမွေးမြူနိုင်ပါသည်။
                  </p>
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
                      className={`${UI_THEME.subCard} p-4 flex flex-col md:flex-row gap-4 border border-[#3c342a]`}
                    >
                      <div className="flex items-center gap-3 md:w-56 shrink-0">
                        <div className="rounded-xl bg-[#201b15] border border-[#352e25] p-1.5 shrink-0">
                          <PetPreviewCanvas breedId={pet.breedId} size={74} animate />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          {editingPetId === pet.petId ? (
                            <div className="space-y-1">
                              <input
                                type="text"
                                maxLength={18}
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                className="w-full px-2 py-1 rounded-lg bg-[#13110e] border border-amber-400/60 text-xs text-white"
                              />
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleSaveRename(pet.petId)}
                                  className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  သိမ်းမည်
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingPetId(null)}
                                  className="px-2 py-0.5 rounded bg-stone-700 text-stone-200 text-[10px] cursor-pointer"
                                >
                                  ပယ်ဖျက်
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-sm text-amber-100 truncate">
                                {pet.name}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPetId(pet.petId);
                                  setRenameDraft(pet.name);
                                }}
                                className="text-stone-400 hover:text-amber-300 cursor-pointer shrink-0"
                                title="အမည်ပြောင်းရန်"
                              >
                                <Edit3 size={12} />
                              </button>
                            </div>
                          )}
                          <div className="text-[11px] text-stone-400">
                            {pet.species === 'dog' ? '🐕 ခွေး' : '🐈 ကြောင်'} •{' '}
                            {isCarried
                              ? 'ချီထားသည်'
                              : state?.mode === 'follow'
                              ? 'နောက်ကလိုက်နေသည်'
                              : state?.mode === 'roam_outdoor'
                              ? 'ခြံထဲလျှောက်သွားနေ'
                              : state?.mode === 'roam_indoor'
                              ? 'အိမ်ထဲတွင်ရှိနေ'
                              : 'အိမ်/အိပ်ယာတွင်ရှိ'}
                          </div>
                          {isHungry && (
                            <div className="text-[10px] text-amber-300 font-semibold">
                              {pet.species === 'cat' ? '😿 Meow! ဆာနေပါပြီ' : '🥺 ဆာနေပါပြီ'}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex-1 space-y-2.5">
                        {/* Meters */}
                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <div className="flex justify-between text-[10px] text-stone-300 mb-0.5">
                              <span className="flex items-center gap-1">
                                <Utensils size={10} className="text-amber-300" />
                                အစာပြည့်ဝမှု
                              </span>
                              <span className="font-bold">{Math.round(hunger)}%</span>
                            </div>
                            <div className="h-2 rounded-full bg-stone-800 overflow-hidden">
                              <div
                                className={`h-full transition-all ${
                                  hunger <= 35 ? 'bg-amber-400' : 'bg-emerald-500'
                                }`}
                                style={{ width: `${Math.max(4, Math.min(100, hunger))}%` }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-[10px] text-stone-300 mb-0.5">
                              <span className="flex items-center gap-1">
                                <Heart size={10} className="text-pink-400" />
                                ပျော်ရွှင်မှု
                              </span>
                              <span className="font-bold">{Math.round(happiness)}%</span>
                            </div>
                            <div className="h-2 rounded-full bg-stone-800 overflow-hidden">
                              <div
                                className="h-full bg-pink-400 transition-all"
                                style={{ width: `${Math.max(4, Math.min(100, happiness))}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap gap-1.5">
                          {pet.species === 'dog' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onSetPetMode(pet.petId, 'follow')}
                                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#29231b] border border-[#453a2e] text-stone-200 hover:border-amber-400/50 cursor-pointer"
                              >
                                အနောက်ကလိုက်ရန်
                              </button>
                              <button
                                type="button"
                                onClick={() => onSetPetMode(pet.petId, 'home')}
                                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#29231b] border border-[#453a2e] text-stone-200 hover:border-amber-400/50 cursor-pointer"
                              >
                                ခွေးအိမ်သို့ ပြန်ပို့
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => onSetPetMode(pet.petId, 'roam_indoor')}
                                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#29231b] border border-[#453a2e] text-stone-200 hover:border-amber-400/50 cursor-pointer flex items-center gap-1"
                              >
                                <Home size={11} /> အိမ်ထဲသို့ ပြန်ပို့
                              </button>
                              <button
                                type="button"
                                onClick={() => onSetPetMode(pet.petId, 'roam_outdoor')}
                                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#29231b] border border-[#453a2e] text-stone-200 hover:border-amber-400/50 cursor-pointer flex items-center gap-1"
                              >
                                <Trees size={11} /> ခြံထဲထွက်ရန်
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => onSetPetCarry(pet.petId, !isCarried)}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#29231b] border border-[#453a2e] text-stone-200 hover:border-sky-400/50 cursor-pointer"
                          >
                            {isCarried ? 'ပြန်ချရန်' : 'ချီယူရန်'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onPlayPet(pet.petId)}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-pink-500/15 border border-pink-400/35 text-pink-200 hover:bg-pink-500/25 cursor-pointer flex items-center gap-1"
                          >
                            <Heart size={11} /> ချစ်ခင်ကစားရန်
                          </button>
                        </div>

                        {/* Feed from Inventory */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#2d271f]">
                          <span className="text-[10px] text-stone-400 mr-1">အစာကျွေးရန်:</span>
                          {compatibleFoods.map((f) => {
                            const count = countItemInSlots(inventorySlots, f.id);
                            return (
                              <button
                                key={f.id}
                                type="button"
                                disabled={count <= 0}
                                onClick={() => onFeedPet(pet.petId, f.id)}
                                className={`px-2 py-1 rounded-lg text-[10px] font-semibold border flex items-center gap-1 ${
                                  count > 0
                                    ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/25 cursor-pointer'
                                    : 'bg-[#1c1915] border-[#2e2820] text-stone-500 cursor-not-allowed'
                                }`}
                              >
                                <span>{f.icon}</span>
                                <span>{f.nameMy.replace(/^.*\((.*)\)$/, '$1')}</span>
                                <span className="font-bold">({count})</span>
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

        {/* Sticky Footer */}
        <div className="px-4 sm:px-5 py-2.5 border-t border-[#342e25] bg-[#181511] flex items-center justify-between gap-2 text-[11px] text-stone-400 shrink-0">
          <span>Town Center Pet Shop • ({PET_SHOP_CONFIG.merchant.tileX}, {PET_SHOP_CONFIG.merchant.tileY})</span>
          <span className="text-emerald-300">
            {isConnected ? 'အွန်လိုင်း ချိတ်ဆက်ပြီး' : 'ချိတ်ဆက်နေသည်...'}
          </span>
        </div>
      </div>
    </div>
  );
};
