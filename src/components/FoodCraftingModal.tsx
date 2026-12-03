/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { BookOpen, Flame, UtensilsCrossed, X } from 'lucide-react';
import { getResourceSourceHintMy, ITEMS } from '../game/constants';
import { SHOP_DIRECTORY_MERCHANTS } from '../game/data/BuildingCatalog';
import { CraftingSystem } from '../game/systems/CraftingSystem';
import { InventorySystem } from '../game/systems/InventorySystem';
import { SoundSynth } from '../game/utils/SoundSynth';
import { UI_THEME } from './uiTheme';

interface FoodCraftingModalProps {
  craftingSystem: CraftingSystem;
  inventory: InventorySystem;
  isNearCampfire: boolean;
  onCraftRecipe: (recipeId: string) => Promise<{ ok: boolean; reason?: string }>;
  onPlaceCampfire?: () => void;
  onOpenShopDirectory?: () => void;
  onClose: () => void;
}

export const FoodCraftingModal: React.FC<FoodCraftingModalProps> = ({
  craftingSystem,
  inventory,
  isNearCampfire,
  onCraftRecipe,
  onPlaceCampfire,
  onOpenShopDirectory,
  onClose,
}) => {
  const [pendingRecipeId, setPendingRecipeId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const foodRecipes = useMemo(
    () => craftingSystem.recipes.filter((r) => Boolean(r.requiresCampfire)),
    [craftingSystem.recipes]
  );

  const foodMerchants = useMemo(
    () =>
      SHOP_DIRECTORY_MERCHANTS.filter((m) =>
        ['barnaby_general', 'maya_grocery', 'aria_market'].includes(m.id)
      ),
    []
  );

  const handleCook = async (recipeId: string) => {
    const recipe = foodRecipes.find((r) => r.id === recipeId);
    if (!recipe || pendingRecipeId) return;

    const status = craftingSystem.canCraft(recipe, inventory, false, isNearCampfire);
    const canFit = inventory.canFitItem(recipe.resultItem, recipe.resultCount);
    if (!status.can || !canFit) {
      SoundSynth.playRustle();
      setFeedback({
        ok: false,
        text: !canFit
          ? '🎒 အိတ်ထဲတွင် နေရာလွတ်မရှိပါ'
          : !isNearCampfire
          ? '🔥 မီးဖို (Campfire) အနီးသို့ သွားပြီးမှ ချက်ပြုတ်နိုင်ပါသည်'
          : 'လိုအပ်သော အစားအစာကုန်ကြမ်း မလုံလောက်သေးပါ',
      });
      return;
    }

    setPendingRecipeId(recipe.id);
    setFeedback(null);
    try {
      const res = await onCraftRecipe(recipe.id);
      const def = ITEMS[recipe.resultItem];
      if (res.ok) {
        SoundSynth.playSuccess();
        setFeedback({
          ok: true,
          text: `${def.name} x${recipe.resultCount} ချက်ပြုတ်ပြီးပါပြီ! (ဆိုင်တွင် 🪙 ${def.sellPrice} ရွှေဖြင့် ရောင်းချနိုင်သည်)`,
        });
      } else {
        SoundSynth.playRustle();
        setFeedback({
          ok: false,
          text: res.reason || 'ချက်ပြုတ်မှု မအောင်မြင်ပါ',
        });
      }
    } finally {
      setPendingRecipeId(null);
    }
  };

  return (
    <div className={UI_THEME.backdrop} onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${UI_THEME.panel} max-w-2xl`}
      >
        {/* Header */}
        <div className={UI_THEME.header}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-orange-950/80 border border-orange-600/50 flex items-center justify-center text-orange-300 shrink-0">
              <UtensilsCrossed size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white tracking-tight leading-snug truncate">
                အစားအသောက်နှင့် ချက်ပြုတ်ခြင်း (Food & Cooking)
              </h2>
              <p className="text-xs text-[#b7ad9d] leading-snug truncate">
                အသားနှင့် ငါးများကို မီးဖိုတွင် ကင်ချက်၍ ရွှေပိုရအောင် ရောင်းချပါ
              </p>
            </div>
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

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {/* Campfire status banner */}
          <div
            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3.5 rounded-xl border text-xs leading-relaxed ${
              isNearCampfire
                ? 'bg-emerald-950/45 border-emerald-600/45 text-emerald-200'
                : 'bg-orange-950/45 border-orange-600/45 text-orange-200'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Flame
                size={16}
                className={isNearCampfire ? 'text-emerald-400 shrink-0' : 'text-orange-400 shrink-0'}
              />
              <span>
                {isNearCampfire
                  ? 'မီးဖိုအနီးတွင် ရှိနေပါသည် — အသားကင်နှင့် ငါးကင်များ ချက်ချင်း ချက်ပြုတ်နိုင်ပါပြီ။'
                  : 'မီးလင်းနေသော မီးဖို (Campfire) အနီးတွင်သာ ချက်ပြုတ်နိုင်ပါသည်။ မြို့လယ်ရွာမီးဖို သို့မဟုတ် ကိုယ်ပိုင်မီးဖိုတည်ဆောက်၍ ချက်ပါ။'}
              </span>
            </div>
            {!isNearCampfire && onPlaceCampfire && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onPlaceCampfire();
                }}
                className="px-3 py-1.5 rounded-lg bg-orange-500/25 hover:bg-orange-500/35 border border-orange-400/50 text-orange-100 font-bold text-xs shrink-0 transition cursor-pointer"
              >
                🔥 မီးဖိုတည်ဆောက်မည်
              </button>
            )}
          </div>

          {feedback && (
            <div
              className={`px-3.5 py-2.5 rounded-xl text-xs font-medium border leading-snug ${
                feedback.ok
                  ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Food Recipes Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {foodRecipes.map((recipe) => {
              const resultDef = ITEMS[recipe.resultItem];
              const ownedCooked = inventory.getItemCount(recipe.resultItem);
              const craftCheck = craftingSystem.canCraft(recipe, inventory, false, isNearCampfire);
              const canFit = inventory.canFitItem(recipe.resultItem, recipe.resultCount);
              const canCook = craftCheck.can && canFit && pendingRecipeId === null;
              const primaryRaw = recipe.ingredients[0];
              const rawDef = primaryRaw ? ITEMS[primaryRaw.item] : null;
              const profitGain = rawDef ? Math.max(0, resultDef.sellPrice - rawDef.sellPrice) : 0;

              return (
                <div
                  key={recipe.id}
                  className={`${UI_THEME.subCard} p-4 flex flex-col justify-between gap-3.5 hover:border-[#4b4032] transition`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-xl bg-[#252019] border border-[#463c2f] flex items-center justify-center text-3xl shrink-0">
                          {resultDef.icon}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-white leading-snug truncate">
                            {resultDef.name}
                          </h3>
                          <div className="flex items-center gap-2 mt-0.5 text-[11px] flex-wrap">
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono font-bold">
                              ရောင်းဈေး: 🪙 {resultDef.sellPrice}
                            </span>
                            {ownedCooked > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono">
                                အိတ်ထဲ: {ownedCooked}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-[#bfb5a5] leading-relaxed">
                      {resultDef.description}
                    </p>

                    {rawDef && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-[#1b1712] border border-[#322b22] text-[11px] text-amber-200/95 flex items-center justify-between gap-2">
                        <span>အစိမ်း {rawDef.sellPrice} 🪙 → ကင် {resultDef.sellPrice} 🪙</span>
                        <span className="text-emerald-300 font-bold shrink-0">+{profitGain} 🪙 ပိုရ</span>
                      </div>
                    )}

                    {/* Ingredients */}
                    <div className="space-y-1.5">
                      {recipe.ingredients.map((ing) => {
                        const ingDef = ITEMS[ing.item];
                        const have = inventory.getItemCount(ing.item);
                        const ok = have >= ing.quantity;
                        return (
                          <div
                            key={ing.item}
                            className="p-2 rounded-lg bg-[#1a1612] border border-[#322b22] text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span>{ingDef.icon}</span>
                                <span className="font-semibold text-stone-100 truncate">
                                  {ingDef.name}
                                </span>
                              </div>
                              <span
                                className={`font-mono font-bold shrink-0 ${
                                  ok ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                {have}/{ing.quantity}
                              </span>
                            </div>
                            {!ok && (
                              <div className="text-[11px] text-amber-300/90 pl-6">
                                {getResourceSourceHintMy(ing.item)}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCook(recipe.id)}
                    disabled={!canCook}
                    className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 ${
                      canCook
                        ? 'bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-stone-950 shadow-lg shadow-orange-950/40 border border-amber-300/40 transition active:scale-[0.98] cursor-pointer'
                        : UI_THEME.disabledBtn
                    }`}
                  >
                    <Flame size={15} />
                    <span>
                      {pendingRecipeId === recipe.id
                        ? 'ချက်ပြုတ်နေသည်...'
                        : !isNearCampfire
                        ? 'မီးဖိုအနီးသွားပါ'
                        : `${resultDef.name} ချက်ပြုတ်မည်`}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Food Selling Merchant Directory Hint */}
          <div className={`${UI_THEME.subCard} p-3.5 space-y-2.5`}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-bold text-amber-200">
                🏪 ချက်ပြုတ်ပြီး အစားအစာများ ရောင်းချ/ဝယ်ယူနိုင်သော ဆိုင်များ
              </div>
              {onOpenShopDirectory && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenShopDirectory();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <BookOpen size={13} />
                  <span>ဆိုင်လမ်းညွှန် ကြည့်မည်</span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {foodMerchants.map((merchant) => (
                <div
                  key={merchant.id}
                  className="p-2.5 rounded-lg bg-[#1a1612] border border-[#322b22] text-[11px] space-y-0.5"
                >
                  <div className="font-bold text-stone-100 flex items-center gap-1.5">
                    <span>{merchant.icon}</span>
                    <span className="truncate">{merchant.npcName}</span>
                  </div>
                  <div className="font-mono text-amber-300 text-[10px]">
                    တည်နေရာ: X:{merchant.coords.x}, Y:{merchant.coords.y}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
