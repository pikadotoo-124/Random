/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { Heart, Home, Trees, Utensils, X } from 'lucide-react';
import {
  getPetBreedDef,
  PET_FOOD_CATALOG,
  PET_HUNGRY_THRESHOLD,
} from '../game/data/PetCatalog';
import { renderPetPreviewToCanvas } from '../game/textures/PetTextures';
import type {
  InventorySlot,
  PetBehaviorMode,
  PetCareState,
  PetFoodItemId,
  PetMotionState,
  PlayerPetRecord,
} from '../game/types';
import { SoundSynth } from '../game/utils/SoundSynth';
import { UI_THEME } from './uiTheme';

function countItem(slots: InventorySlot[], itemId: string): number {
  let total = 0;
  for (const s of slots) {
    if (s && s.item === itemId && s.quantity > 0) total += s.quantity;
  }
  return total;
}

interface PetInteractionModalProps {
  pet: PlayerPetRecord;
  petState?: PetMotionState;
  careState?: PetCareState;
  inventorySlots: InventorySlot[];
  currentUserId?: string;
  onSetMode: (petId: string, mode: PetBehaviorMode) => void;
  onSetCarry: (petId: string, carry: boolean) => void;
  onFeed: (petId: string, foodItemId: PetFoodItemId) => void;
  onPlay: (petId: string) => void;
  onOpenPetShop: () => void;
  onClose: () => void;
}

export const PetInteractionModal: React.FC<PetInteractionModalProps> = ({
  pet,
  petState,
  careState,
  inventorySlots,
  currentUserId,
  onSetMode,
  onSetCarry,
  onFeed,
  onPlay,
  onOpenPetShop,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const breed = getPetBreedDef(pet.breedId);
  const isOwner = Boolean(currentUserId && pet.ownerId === currentUserId);
  const hunger = careState?.hunger ?? 100;
  const happiness = careState?.happiness ?? 100;
  const isHungry = hunger <= PET_HUNGRY_THRESHOLD;
  const isCarried = petState?.mode === 'carried' && petState?.carriedByUid === currentUserId;
  const compatibleFoods = PET_FOOD_CATALOG.filter((f) => f.species === pet.species);
  const hasAnyFood = compatibleFoods.some((f) => countItem(inventorySlots, f.id) > 0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderPetPreviewToCanvas(canvas, pet.breedId, 0);
  }, [pet.breedId]);

  return (
    <div className={UI_THEME.backdrop} onClick={onClose}>
      <div
        className={`${UI_THEME.panel} max-w-sm`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={UI_THEME.header}>
          <div className="flex items-center gap-2.5 min-w-0">
            <canvas
              ref={canvasRef}
              width={88}
              height={78}
              className="w-12 h-11 rounded-xl bg-[#181410] border border-[#3c3429] shrink-0"
            />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-amber-100 truncate">
                {pet.name}
              </h3>
              <p className="text-[11px] text-stone-400 truncate">
                {breed?.nameMy || pet.breedId} • {pet.ownerName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={UI_THEME.closeBtn}
            aria-label="ပိတ်ရန်"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto">
          {/* Status bars */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className={`${UI_THEME.subCard} p-2.5`}>
              <div className="flex items-center justify-between text-[10px] text-stone-300 mb-1">
                <span className="flex items-center gap-1">
                  <Utensils size={10} className="text-amber-300" />
                  အစာပြည့်ဝ
                </span>
                <span className="font-bold">{Math.round(hunger)}%</span>
              </div>
              <div className="h-2 rounded-full bg-stone-800 overflow-hidden">
                <div
                  className={`h-full transition-all ${isHungry ? 'bg-amber-400' : 'bg-emerald-500'}`}
                  style={{ width: `${Math.max(4, Math.min(100, hunger))}%` }}
                />
              </div>
            </div>
            <div className={`${UI_THEME.subCard} p-2.5`}>
              <div className="flex items-center justify-between text-[10px] text-stone-300 mb-1">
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

          {isHungry && (
            <div className="px-3 py-2 rounded-xl bg-amber-500/12 border border-amber-400/35 text-[11px] text-amber-200">
              {pet.species === 'cat' ? '😿 Meow! ဆာနေပါပြီ — ကြောင်စာကျွေးပေးပါ။' : '🥺 ဆာနေပါပြီ — ခွေးစာကျွေးပေးပါ။'}
            </div>
          )}

          {!isOwner ? (
            <div className={`${UI_THEME.subCard} p-3 text-xs text-stone-300 text-center`}>
              ဤအိမ်မွေးတိရစ္ဆာန်သည် <strong>{pet.ownerName}</strong> ၏ ပိုင်ဆိုင်မှုဖြစ်ပါသည်။ ပိုင်ရှင်သာ ထိန်းချုပ်နိုင်ပါသည်။
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                {pet.species === 'dog' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onSetMode(pet.petId, 'follow');
                        onClose();
                      }}
                      className="py-2.5 px-3 rounded-xl text-xs font-bold bg-[#29231b] border border-[#493e31] text-stone-100 hover:border-amber-400/60 cursor-pointer"
                    >
                      🐾 အနောက်ကလိုက်ရန်
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSetMode(pet.petId, 'home');
                        onClose();
                      }}
                      className="py-2.5 px-3 rounded-xl text-xs font-bold bg-[#29231b] border border-[#493e31] text-stone-100 hover:border-amber-400/60 cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Home size={13} /> ခွေးအိမ်ပြန်ပို့
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onSetMode(pet.petId, 'roam_indoor');
                        onClose();
                      }}
                      className="py-2.5 px-3 rounded-xl text-xs font-bold bg-[#29231b] border border-[#493e31] text-stone-100 hover:border-amber-400/60 cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Home size={13} /> အိမ်ထဲပြန်ပို့
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSetMode(pet.petId, 'roam_outdoor');
                        onClose();
                      }}
                      className="py-2.5 px-3 rounded-xl text-xs font-bold bg-[#29231b] border border-[#493e31] text-stone-100 hover:border-amber-400/60 cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Trees size={13} /> ခြံထဲထွက်ရန်
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onSetCarry(pet.petId, !isCarried);
                    onClose();
                  }}
                  className="py-2.5 px-3 rounded-xl text-xs font-bold bg-[#29231b] border border-[#493e31] text-sky-200 hover:border-sky-400/60 cursor-pointer"
                >
                  {isCarried ? 'ပြန်ချရန်' : 'ချီယူရန်'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    SoundSynth.playSuccess();
                    onPlay(pet.petId);
                  }}
                  className="py-2.5 px-3 rounded-xl text-xs font-bold bg-pink-500/18 border border-pink-400/40 text-pink-100 hover:bg-pink-500/28 cursor-pointer flex items-center justify-center gap-1"
                >
                  <Heart size={13} /> ချစ်ခင်ကစားရန်
                </button>
              </div>

              {/* Feed Section */}
              <div className={`${UI_THEME.subCard} p-3 space-y-2`}>
                <div className="text-[11px] font-bold text-stone-200">
                  အစာကျွေးရန် ({pet.species === 'dog' ? 'ခွေးစာသာ' : 'ကြောင်စာသာ'})
                </div>
                {hasAnyFood ? (
                  <div className="grid grid-cols-1 gap-1.5">
                    {compatibleFoods.map((f) => {
                      const count = countItem(inventorySlots, f.id);
                      return (
                        <button
                          key={f.id}
                          type="button"
                          disabled={count <= 0}
                          onClick={() => {
                            SoundSynth.playSuccess();
                            onFeed(pet.petId, f.id);
                          }}
                          className={`px-3 py-2 rounded-xl text-xs font-semibold border flex items-center justify-between ${
                            count > 0
                              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100 hover:bg-emerald-500/25 cursor-pointer'
                              : 'bg-[#1a1612] border-[#2d2720] text-stone-500 cursor-not-allowed'
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            <span>{f.icon}</span>
                            <span>{f.nameMy}</span>
                          </span>
                          <span className="font-bold">×{count}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2 text-[11px] text-stone-400">
                    <div>Inventory ထဲတွင် {pet.species === 'dog' ? 'ခွေးစာ' : 'ကြောင်စာ'} မရှိသေးပါ။</div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPetShop();
                      }}
                      className={`w-full py-2 rounded-xl text-xs font-bold ${UI_THEME.primaryAmberBtn}`}
                    >
                      Pet Shop တွင် အစာဝယ်ယူရန်
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
