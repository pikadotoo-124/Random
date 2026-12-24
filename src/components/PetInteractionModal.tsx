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
    renderPetPreviewToCanvas(canvas, pet.breedId, isHungry ? 3 : 5, 0.6);
  }, [pet.breedId, isHungry]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#120d08]/70 backdrop-blur-[2px] p-3 select-none"
      onClick={onClose}
    >
      {/* Compact Wood & Parchment Contextual Pet Card */}
      <div
        className="w-full max-w-[300px] rounded-2xl bg-[#221a13] border-2 border-[#6e5234] shadow-2xl shadow-black/80 overflow-hidden text-[#f3e6cf]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-3 py-2 bg-gradient-to-b from-[#3b2c1e] to-[#281e15] border-b border-[#5b432b] gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <canvas
              ref={canvasRef}
              width={92}
              height={80}
              className="w-11 h-10 rounded-lg bg-[#1a140e] border border-[#523d28] shrink-0"
            />
            <div className="min-w-0 leading-tight">
              <div className="text-sm font-bold text-[#fef3c7] truncate">{pet.name}</div>
              <div className="text-[10px] text-[#cbb694] truncate">
                {breed?.nameEn || pet.breedId}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center bg-[#32261b] border border-[#60472e] text-[#d6c2a0] hover:text-white cursor-pointer shrink-0"
            aria-label="ပိတ်ရန်"
          >
            <X size={14} />
          </button>
        </div>

        <div className="p-3 space-y-2.5">
          {/* Compact Meters */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex items-center justify-between text-[9px] text-[#cbb694] mb-0.5">
                <span className="flex items-center gap-0.5">
                  <Utensils size={9} /> Hunger
                </span>
                <span className="font-bold">{Math.round(hunger)}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#33261a] overflow-hidden">
                <div
                  className={isHungry ? 'h-full bg-amber-400' : 'h-full bg-emerald-500'}
                  style={{ width: `${Math.max(4, Math.min(100, hunger))}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-[9px] text-[#cbb694] mb-0.5">
                <span className="flex items-center gap-0.5">
                  <Heart size={9} /> Happy
                </span>
                <span className="font-bold">{Math.round(happiness)}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#33261a] overflow-hidden">
                <div
                  className="h-full bg-pink-400"
                  style={{ width: `${Math.max(4, Math.min(100, happiness))}%` }}
                />
              </div>
            </div>
          </div>

          {!isOwner ? (
            <div className="p-2 rounded-lg bg-[#1a140e] border border-[#483624] text-[11px] text-[#d6c2a0] text-center">
              ပိုင်ရှင်: <strong>{pet.ownerName}</strong>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-1.5">
                {pet.species === 'dog' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onSetMode(pet.petId, 'follow');
                        onClose();
                      }}
                      className="py-1.5 px-2 rounded-lg text-[11px] font-bold bg-[#2c2118] border border-[#56402b] text-[#fef3c7] hover:border-[#fbbf24] cursor-pointer"
                    >
                      🐾 လိုက်ခဲ့
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSetMode(pet.petId, 'home');
                        onClose();
                      }}
                      className="py-1.5 px-2 rounded-lg text-[11px] font-bold bg-[#2c2118] border border-[#56402b] text-[#fef3c7] hover:border-[#fbbf24] cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Home size={11} /> အိမ်ပြန်
                    </button>
                  </>
                ) : (
                  <>
                    {pet.homeHouseId && (
                      <button
                        type="button"
                        onClick={() => {
                          onSetMode(pet.petId, 'roam_indoor');
                          onClose();
                        }}
                        className="py-1.5 px-2 rounded-lg text-[11px] font-bold bg-[#2c2118] border border-[#56402b] text-[#fef3c7] hover:border-[#fbbf24] cursor-pointer flex items-center justify-center gap-1"
                      >
                        <Home size={11} /> အိမ်ထဲ
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onSetMode(pet.petId, 'roam_outdoor');
                        onClose();
                      }}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-bold bg-[#2c2118] border border-[#56402b] text-[#fef3c7] hover:border-[#fbbf24] cursor-pointer flex items-center justify-center gap-1 ${
                        pet.homeHouseId ? '' : 'col-span-1'
                      }`}
                    >
                      <Trees size={11} /> ခြံထဲ
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onSetCarry(pet.petId, !isCarried);
                    onClose();
                  }}
                  className="py-1.5 px-2 rounded-lg text-[11px] font-bold bg-[#2c2118] border border-[#56402b] text-sky-200 hover:border-sky-400 cursor-pointer"
                >
                  {isCarried ? 'ပြန်ချ' : 'ချီမည်'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    SoundSynth.playSuccess();
                    onPlay(pet.petId);
                  }}
                  className="py-1.5 px-2 rounded-lg text-[11px] font-bold bg-pink-950/60 border border-pink-500/45 text-pink-100 hover:bg-pink-900/70 cursor-pointer flex items-center justify-center gap-1"
                >
                  <Heart size={11} /> ကစား
                </button>
              </div>

              {/* Compact Feed Row */}
              <div className="pt-1.5 border-t border-[#3f2f21]">
                {hasAnyFood ? (
                  <div className="grid grid-cols-3 gap-1">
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
                          className={`py-1.5 px-1 rounded-lg text-[10px] font-bold border flex flex-col items-center leading-tight ${
                            count > 0
                              ? 'bg-emerald-950/70 border-emerald-500/45 text-emerald-100 cursor-pointer'
                              : 'bg-[#1a140e] border-[#33271c] text-[#6d5c46] cursor-not-allowed'
                          }`}
                        >
                          <span className="text-sm leading-none">{f.icon}</span>
                          <span>×{count}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPetShop();
                    }}
                    className="w-full py-1.5 rounded-lg text-[11px] font-bold bg-[#d97706] hover:bg-[#f59e0b] text-[#1a1107] cursor-pointer"
                  >
                    အစာမရှိပါ — Pet Shop သွားမည်
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
