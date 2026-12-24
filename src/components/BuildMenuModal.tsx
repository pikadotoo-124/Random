/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Compass, Hammer, Home, X } from 'lucide-react';
import { getResourceSourceHintMy, ITEMS } from '../game/constants';
import {
  BUILD_MENU_CATEGORIES,
  BuildMenuCategoryId,
  getVisibleBuildMenuSpecs,
} from '../game/data/BuildingCatalog';
import { BuildingSystem } from '../game/systems/BuildingSystem';
import { CraftingSystem } from '../game/systems/CraftingSystem';
import { isFenceBuildingType } from '../game/systems/FenceTopology';
import { InventorySystem } from '../game/systems/InventorySystem';
import { BuildingType, ItemId } from '../game/types';
import { SoundSynth } from '../game/utils/SoundSynth';
import { UI_THEME } from './uiTheme';

interface BuildMenuModalProps {
  buildingSystem: BuildingSystem;
  craftingSystem: CraftingSystem;
  inventory: InventorySystem;
  isNearWorkbench: boolean;
  initialCategory?: BuildMenuCategoryId;
  onSelectPiece: (type: BuildingType) => void;
  onCraftRecipe: (recipeId: string) => Promise<{ ok: boolean; reason?: string }>;
  onGuideToCraftStation?: () => void;
  onOpenShopDirectory?: () => void;
  onClose: () => void;
}

export const BuildMenuModal: React.FC<BuildMenuModalProps> = ({
  buildingSystem: _buildingSystem,
  craftingSystem,
  inventory,
  isNearWorkbench,
  initialCategory = 'houses',
  onSelectPiece,
  onCraftRecipe,
  onGuideToCraftStation,
  onOpenShopDirectory,
  onClose,
}) => {
  const [activeCategory, setActiveCategory] = useState<BuildMenuCategoryId>(initialCategory);
  const [busyRecipeId, setBusyRecipeId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const visibleSpecs = useMemo(
    () => getVisibleBuildMenuSpecs(activeCategory),
    [activeCategory]
  );

  const activeCategoryDef = useMemo(
    () => BUILD_MENU_CATEGORIES.find((c) => c.id === activeCategory) || BUILD_MENU_CATEGORIES[0],
    [activeCategory]
  );

  const spearRecipe = useMemo(
    () => craftingSystem.recipes.find((r) => r.id === 'craft_hunting_spear'),
    [craftingSystem.recipes]
  );

  const rodRecipe = useMemo(
    () => craftingSystem.recipes.find((r) => r.id === 'craft_rod'),
    [craftingSystem.recipes]
  );

  const handleCraftIntoBag = async (recipeId: string, label: string) => {
    if (busyRecipeId) return;
    setBusyRecipeId(recipeId);
    setFeedback(null);
    try {
      const res = await onCraftRecipe(recipeId);
      if (res.ok) {
        SoundSynth.playSuccess();
        setFeedback({ ok: true, text: `${label} ကို ဖန်တီးပြီး အိတ်ထဲသို့ ထည့်သွင်းပြီးပါပြီ!` });
      } else {
        SoundSynth.playRustle();
        setFeedback({ ok: false, text: res.reason || 'ဖန်တီးမှု မအောင်မြင်ပါ' });
      }
    } finally {
      setBusyRecipeId(null);
    }
  };

  const handlePlacePiece = async (
    type: BuildingType,
    recipeId: string | undefined,
    inBagCount: number,
    canAffordRaw: boolean,
    title: string
  ) => {
    if (busyRecipeId) return;

    // Fencing handles both in-bag stock & continuous single-unit raw deduction cleanly inside WorldScene
    if (isFenceBuildingType(type) || inBagCount > 0) {
      onSelectPiece(type);
      onClose();
      return;
    }

    if (recipeId && canAffordRaw) {
      setBusyRecipeId(recipeId);
      setFeedback(null);
      try {
        const res = await onCraftRecipe(recipeId);
        if (res.ok) {
          SoundSynth.playSuccess();
          onSelectPiece(type);
          onClose();
        } else {
          SoundSynth.playRustle();
          setFeedback({
            ok: false,
            text: res.reason || `${title} ဖန်တီးမှု မအောင်မြင်ပါ`,
          });
        }
      } finally {
        setBusyRecipeId(null);
      }
      return;
    }

    SoundSynth.playRustle();
    setFeedback({
      ok: false,
      text: `${title} ကို နေရာချရန် ပစ္စည်းမလုံလောက်သေးပါ သို့မဟုတ် ဘားနဘီဆိုင်မှ ဝယ်ယူပါ။`,
    });
  };

  const starterTools: ItemId[] = ['axe_basic', 'pickaxe_basic', 'scythe_basic'];

  return (
    <div className={UI_THEME.backdrop} onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${UI_THEME.panel} max-w-3xl`}
      >
        {/* Header */}
        <div className={UI_THEME.header}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-950/75 border border-emerald-700/50 flex items-center justify-center text-emerald-300 shrink-0">
              <Home size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white tracking-tight leading-snug truncate">
                ဆောက်လုပ်ခြင်းနှင့် ပစ္စည်းဖန်တီးခြင်း (Build & Craft)
              </h2>
              <p className="text-xs text-[#b7ad9d] leading-snug truncate">
                အိမ်များ၊ ခြံစည်းရိုး/တံခါး၊ မီးဖို/မီးအိမ်၊ ကိရိယာနှင့် အလှဆင်ပစ္စည်းများ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenShopDirectory && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenShopDirectory();
                }}
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 text-xs font-bold transition cursor-pointer"
              >
                <BookOpen size={14} />
                <span>ဆိုင်လမ်းညွှန်</span>
              </button>
            )}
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

        {/* 9 Modular Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#3a3329] bg-[#171410] px-4 sm:px-6 py-2.5 shrink-0">
          {BUILD_MENU_CATEGORIES.map((cat) => {
            const isActive = cat.id === activeCategory;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveCategory(cat.id);
                  setFeedback(null);
                }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold whitespace-nowrap transition cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 shadow-sm'
                    : 'bg-[#1f1b16] border-[#352e24] text-[#b7ad9d] hover:text-white hover:border-[#534838]'
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-3.5">
          {/* Category Context Banner */}
          <div className="text-xs text-emerald-200/95 bg-emerald-950/40 border border-emerald-700/40 rounded-xl px-3.5 py-2.5 leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-bold text-white">
                {activeCategoryDef.icon} {activeCategoryDef.label}:
              </span>{' '}
              <span>{activeCategoryDef.description}</span>
              {activeCategory === 'fencing' && (
                <span className="block text-[11px] text-amber-200/95 mt-1">
                  💡 အိမ်ရာဇုန် (X: 40–114, Y: 40–114) နှင့် မိမိပိုင် စိုက်ပျိုးမြေကွက်များတွင် ဆောက်လုပ်နိုင်ပြီး [R] ဖြင့် လှည့်နိုင်သည်။ တံခါး (Gate) ၅ မျိုးစလုံးကို [E] ဖြင့် ဖွင့်/ပိတ်နိုင်သည်။
                </span>
              )}
              {activeCategory === 'lighting' && (
                <span className="block text-[11px] text-amber-200/95 mt-1">
                  🏮 မီးအိမ်များကို မြေပြင်တွင် သီးသန့်စိုက်ထူနိုင်သလို မိမိပိုင် ခြံထောင့်တိုင် (Corner Post) ပေါ်တွင်လည်း တစ်ကွက်တည်း ပေါင်းစပ်တပ်ဆင်နိုင်ပါသည်။
                </span>
              )}
              {activeCategory === 'houses' && (
                <span className="block text-[11px] text-amber-200/95 mt-1">
                  🏡 Homestead District (X: 40–114, Y: 40–114) အတွင်း မြေလွတ်နေရာများတွင်သာ ဆောက်လုပ်နိုင်ပါသည်။
                </span>
              )}
              {activeCategory === 'garden_decor' && (
                <span className="block text-[11px] text-amber-200/95 mt-1">
                  🛤️ သဘာဝမြေလမ်း၊ ကျောက်ပြားလမ်းနှင့် သစ်သားလျှောက်လမ်းများသည် ဘေးချင်းကပ်လမ်းများနှင့် အလိုအလျောက် ချိတ်ဆက်ကာ ဖြတ်လျှောက်နိုင်ပြီး [R] ဖြင့် လှည့်နိုင်သည်။ (ပြင်/ဖျက်ရန် Right-Click သို့မဟုတ် လမ်းပေါ်ရပ်၍ နှိပ်ပါ)
                </span>
              )}
            </div>

            {!isNearWorkbench && onGuideToCraftStation && activeCategory === 'tools_weapons' && (
              <button
                type="button"
                onClick={() => {
                  onGuideToCraftStation();
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 font-bold text-[11px] flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Compass size={13} />
                <span>Crafting Station [33,25]</span>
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

          {/* Tools & Weapons Tab */}
          {activeCategory === 'tools_weapons' ? (
            <div className="space-y-3.5">
              {spearRecipe && (
                <div className={`${UI_THEME.subCard} p-4 space-y-3 border-amber-500/35`}>
                  {(() => {
                    const spearDef = ITEMS.hunting_spear;
                    const hasSpear = inventory.hasItem('hunting_spear', 1);
                    const craftCheck = craftingSystem.canCraft(
                      spearRecipe,
                      inventory,
                      isNearWorkbench,
                      false
                    );
                    const canFit = inventory.canFitItem('hunting_spear', 1);
                    const canCraftSpear = !hasSpear && craftCheck.can && canFit && !busyRecipeId;
                    const totalNeeded = spearRecipe.ingredients.reduce(
                      (sum, ing) => sum + ing.quantity,
                      0
                    );

                    return (
                      <>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-13 h-13 rounded-xl bg-amber-950/45 border border-amber-500/40 flex items-center justify-center text-3xl shrink-0">
                              {spearDef.icon}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="text-sm font-bold text-white leading-snug">
                                  {spearDef.name}
                                </h3>
                                {hasSpear ? (
                                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold">
                                    အိတ်ထဲတွင် ရှိပြီး
                                  </span>
                                ) : (
                                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono">
                                    ဆိုင်ဈေး: 400 🪙
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#b7ad9d] mt-1 leading-relaxed">
                                🐊 မိချောင်း အထူးလက်နက် (34 DMG · ၃ ချက်) — စုစုပေါင်း သယံဇာတ {totalNeeded} ခုဖြင့် လက်မှုခုံ [33,25] တွင် ဖန်တီးနိုင်သည်
                              </p>
                              {!hasSpear && !craftCheck.can && craftCheck.reason && (
                                <div className="text-[11px] text-amber-300 mt-1">
                                  ⚠️ {craftCheck.reason}
                                </div>
                              )}
                              {!hasSpear && craftCheck.can && !canFit && (
                                <div className="text-[11px] text-rose-300 mt-1">
                                  ⚠️ အိတ်ထဲတွင် နေရာလွတ်မရှိပါ
                                </div>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!canCraftSpear}
                            onClick={() => void handleCraftIntoBag(spearRecipe.id, spearDef.name)}
                            className={`py-2.5 px-4 min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-2 shrink-0 whitespace-nowrap ${
                              canCraftSpear
                                ? UI_THEME.primaryAmberBtn
                                : UI_THEME.disabledBtn
                            }`}
                          >
                            <Hammer size={14} />
                            <span>
                              {hasSpear
                                ? 'ပိုင်ဆိုင်ပြီး'
                                : busyRecipeId === spearRecipe.id
                                ? 'ဖန်တီးနေသည်...'
                                : !isNearWorkbench
                                ? 'လက်မှုခုံ [33,25] လိုအပ်'
                                : 'လှံ ဖန်တီးမည်'}
                            </span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {spearRecipe.ingredients.map((ing) => {
                            const ingDef = ITEMS[ing.item];
                            const have = inventory.getItemCount(ing.item);
                            const ok = have >= ing.quantity;
                            return (
                              <div
                                key={ing.item}
                                className="p-2.5 rounded-lg bg-[#1a1612] border border-[#322b22] text-xs space-y-0.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="flex items-center gap-1.5 text-stone-100 font-semibold min-w-0 truncate">
                                    <span>{ingDef.icon}</span>
                                    <span className="truncate">{ingDef.name}</span>
                                  </span>
                                  <span
                                    className={`font-mono font-bold tabular-nums shrink-0 ${
                                      ok ? 'text-emerald-400' : 'text-rose-400'
                                    }`}
                                  >
                                    {have}/{ing.quantity}
                                  </span>
                                </div>
                                {!ok && (
                                  <div className="text-[11px] text-amber-300/90 pl-5">
                                    {getResourceSourceHintMy(ing.item)}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}

              {rodRecipe && (
                <div className={`${UI_THEME.subCard} p-4 space-y-3`}>
                  {(() => {
                    const rodDef = ITEMS.rod_basic;
                    const hasRod = inventory.hasItem('rod_basic', 1);
                    const craftCheck = craftingSystem.canCraft(
                      rodRecipe,
                      inventory,
                      isNearWorkbench,
                      false
                    );
                    const canFit = inventory.canFitItem('rod_basic', 1);
                    const canCraftRod = !hasRod && craftCheck.can && canFit && !busyRecipeId;

                    return (
                      <>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-13 h-13 rounded-xl bg-[#252019] border border-[#463c2f] flex items-center justify-center text-3xl shrink-0">
                              {rodDef.icon}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="text-sm font-bold text-white leading-snug">
                                  {rodDef.name}
                                </h3>
                                {hasRod ? (
                                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/40 text-sky-200 font-bold">
                                    အိတ်ထဲတွင် ရှိပြီး
                                  </span>
                                ) : (
                                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono">
                                    ဆိုင်ဈေး: 25 🪙
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#b7ad9d] mt-1 leading-relaxed">
                                {rodDef.description}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!canCraftRod}
                            onClick={() => void handleCraftIntoBag(rodRecipe.id, rodDef.name)}
                            className={`py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 shrink-0 whitespace-nowrap ${
                              canCraftRod
                                ? 'bg-gradient-to-r from-sky-600 to-sky-500 hover:from-sky-500 hover:to-sky-400 text-white border border-sky-400/35 cursor-pointer'
                                : UI_THEME.disabledBtn
                            }`}
                          >
                            <Hammer size={14} />
                            <span>
                              {hasRod
                                ? 'ပိုင်ဆိုင်ပြီး'
                                : busyRecipeId === rodRecipe.id
                                ? 'ဖန်တီးနေသည်...'
                                : 'ငါးမျှားတံ ဖန်တီးမည်'}
                            </span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {rodRecipe.ingredients.map((ing) => {
                            const ingDef = ITEMS[ing.item];
                            const have = inventory.getItemCount(ing.item);
                            const ok = have >= ing.quantity;
                            return (
                              <div
                                key={ing.item}
                                className="p-2.5 rounded-lg bg-[#1a1612] border border-[#322b22] text-xs space-y-0.5"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="flex items-center gap-2 text-stone-100 font-semibold">
                                    <span>{ingDef.icon}</span>
                                    <span>{ingDef.name}</span>
                                  </span>
                                  <span
                                    className={`font-mono font-bold tabular-nums ${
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
                      </>
                    );
                  })()}
                </div>
              )}

              {/* Starter Tools Reference */}
              <div className={`${UI_THEME.subCard} p-4 space-y-2.5`}>
                <div className="text-xs font-bold text-[#d4cbbd]">
                  🛡️ မွေးရာပါ အခြေခံကိရိယာများ (အလိုအလျောက် ပိုင်ဆိုင်ပြီး)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {starterTools.map((toolId) => {
                    const def = ITEMS[toolId];
                    return (
                      <div
                        key={toolId}
                        className="p-2.5 rounded-xl bg-[#1a1612] border border-[#322b22] flex items-center gap-2.5"
                      >
                        <span className="text-2xl shrink-0">{def.icon}</span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{def.name}</div>
                          <div className="text-[10px] text-emerald-300 font-semibold">
                            အသင့်သုံးနိုင်သည်
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* Building / Fencing / Lighting / Decoration Cards (strictly excludes storage_box) */
            <div className="grid grid-cols-1 gap-3">
              {visibleSpecs.map((spec) => {
                const inBagCount = inventory.getItemCount(spec.type);
                const hasCraftIngredients = spec.craftIngredients.length > 0;
                const canAffordRaw = hasCraftIngredients
                  ? spec.craftIngredients.every((m) => inventory.getItemCount(m.itemId) >= m.count)
                  : false;
                const isFence = isFenceBuildingType(spec.type);
                const isReadyToPlace = isFence
                  ? inBagCount > 0 || canAffordRaw
                  : hasCraftIngredients
                  ? inBagCount > 0 || canAffordRaw
                  : inBagCount > 0;

                const recipe = spec.recipeId
                  ? craftingSystem.recipes.find((r) => r.id === spec.recipeId)
                  : undefined;
                const canCraftExtra =
                  Boolean(recipe) &&
                  canAffordRaw &&
                  inventory.canFitItem(spec.type, recipe!.resultCount) &&
                  busyRecipeId === null;

                return (
                  <div
                    key={spec.type}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl bg-[#14110e]/88 border border-[#342d24] hover:border-[#524638] gap-4 transition"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-13 h-13 rounded-xl bg-[#252019] border border-[#463c2f] flex items-center justify-center text-3xl shrink-0">
                        {spec.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center flex-wrap gap-1.5">
                          <h3 className="font-bold text-white text-sm leading-snug">{spec.title}</h3>
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#26211a] border border-[#3d3429] text-[#d3c9b9] font-mono">
                            {spec.sizeLabel}
                          </span>
                          {spec.supportsRotation && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold">
                              [R] လှည့်နိုင်
                            </span>
                          )}
                          {spec.farmPlotAllowed && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-lime-500/15 border border-lime-500/30 text-lime-300 font-semibold">
                              🌾 စိုက်ခင်းသုံး
                            </span>
                          )}
                          {spec.isNonSolid && !spec.isInteractive && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-teal-500/15 border border-teal-500/30 text-teal-300 font-semibold">
                              🌿 ဖြတ်လျှောက်နိုင်
                            </span>
                          )}
                          {spec.canCombineWithFenceCorner && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-200 font-semibold">
                              🏮 ထောင့်တိုင်တွဲနိုင်
                            </span>
                          )}
                          {typeof spec.priceCoins === 'number' && spec.priceCoins > 0 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-500/12 border border-amber-500/30 text-amber-300 font-mono tabular-nums">
                              🪙 {spec.priceCoins}
                            </span>
                          )}
                          {inBagCount > 0 && (
                            <span className="text-[11px] px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/35 text-emerald-300 font-bold">
                              အိတ်ထဲ: {inBagCount}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-[#b7ad9d] mt-1 leading-relaxed">
                          {spec.description}
                        </p>

                        {hasCraftIngredients ? (
                          <div className="flex items-center flex-wrap gap-3 mt-2">
                            {spec.craftIngredients.map((m) => {
                              const have = inventory.getItemCount(m.itemId);
                              const ok = have >= m.count;
                              return (
                                <span
                                  key={m.itemId}
                                  className={`text-[11px] font-mono flex items-center gap-1 ${
                                    ok ? 'text-stone-200' : 'text-rose-400'
                                  }`}
                                >
                                  <span>{m.icon}</span>
                                  <span>{m.name}:</span>
                                  <span className="font-bold">
                                    {have}/{m.count}
                                  </span>
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          spec.shopHint && (
                            <div className="text-[11px] text-amber-300/90 mt-2">
                              🏪 {spec.shopHint}
                            </div>
                          )
                        )}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-stretch sm:items-end gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void handlePlacePiece(
                            spec.type,
                            spec.recipeId,
                            inBagCount,
                            canAffordRaw,
                            spec.title
                          )
                        }
                        disabled={!isReadyToPlace || busyRecipeId !== null}
                        className={`py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 shrink-0 ${
                          isReadyToPlace && busyRecipeId === null
                            ? UI_THEME.primaryGreenBtn
                            : UI_THEME.disabledBtn
                        }`}
                      >
                        <span>
                          {busyRecipeId === spec.recipeId
                            ? 'ဖန်တီးနေသည်...'
                            : isFence
                            ? 'ဆက်တိုက် နေရာချမည်'
                            : inBagCount > 0
                            ? 'အိတ်ထဲမှ နေရာချမည်'
                            : hasCraftIngredients
                            ? 'ဖန်တီး၍ နေရာချမည်'
                            : 'ဆိုင်မှဝယ်ပြီး ချပါ'}
                        </span>
                        <ArrowRight size={14} />
                      </button>

                      {recipe && isFence && (
                        <button
                          type="button"
                          disabled={!canCraftExtra}
                          onClick={() => void handleCraftIntoBag(recipe.id, spec.title)}
                          className={`py-1.5 px-3 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 ${
                            canCraftExtra
                              ? 'bg-[#252019] hover:bg-[#322b22] border border-[#4a3f32] text-amber-200 cursor-pointer transition'
                              : UI_THEME.disabledBtn
                          }`}
                        >
                          <Hammer size={12} />
                          <span>
                            အိတ်ထဲဖန်တီး (x{recipe.resultCount})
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
      </div>
    </div>
  );
};
