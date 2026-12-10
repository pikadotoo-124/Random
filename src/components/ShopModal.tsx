/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, BookOpen, MapPin, X } from 'lucide-react';
import { ITEMS, MERCHANT_CATALOG, SHOP_CATEGORIES, isStarterTool } from '../game/constants';
import {
  buildShopDirectoryEntries,
  SHOP_DIRECTORY_GROUP_LABELS,
  SHOP_DIRECTORY_MERCHANTS,
  ShopInfoGroupId,
} from '../game/data/BuildingCatalog';
import {
  CROP_CATEGORIES,
  CropCategoryId,
  FARMER_NPC_SEEDS,
  TOWN_CENTER_SEEDS,
} from '../game/farming/cropCatalog';
import { InventorySystem } from '../game/systems/InventorySystem';
import { ItemId, ShopCategoryId } from '../game/types';
import { SoundSynth } from '../game/utils/SoundSynth';
import { UI_THEME } from './uiTheme';

interface ShopModalProps {
  inventory: InventorySystem;
  isOnlineShopAvailable: boolean;
  shopMode?: 'town_center' | 'farmer_npc';
  initialTab?: 'buy' | 'sell' | 'info';
  initialCategory?: ShopCategoryId;
  infoOnly?: boolean;
  onExecuteTrade: (
    action: 'buy_item' | 'sell_item',
    itemId: ItemId,
    quantity: number,
    shopSource?: 'farmer_npc' | 'town_center'
  ) => Promise<{
    ok: boolean;
    balance: number;
    goldDelta: number;
    reason?: string;
    code?: string;
  }>;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  inventory,
  isOnlineShopAvailable,
  shopMode = 'town_center',
  initialTab = 'buy',
  initialCategory = 'seeds',
  infoOnly = false,
  onExecuteTrade,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'buy' | 'sell' | 'info'>(
    infoOnly ? 'info' : initialTab
  );
  const [activeCategory, setActiveCategory] = useState<ShopCategoryId>(
    shopMode === 'farmer_npc' ? 'seeds' : initialCategory
  );
  const [activeCropGroup, setActiveCropGroup] = useState<'all' | CropCategoryId>('all');
  const [activeInfoGroup, setActiveInfoGroup] = useState<ShopInfoGroupId>('food');
  const [isTradePending, setIsTradePending] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const pendingRef = React.useRef(false);

  const tradeShopSource: 'farmer_npc' | 'town_center' =
    shopMode === 'farmer_npc' ? 'farmer_npc' : 'town_center';

  useEffect(() => {
    setActiveCategory(shopMode === 'farmer_npc' ? 'seeds' : initialCategory);
  }, [initialCategory, shopMode]);

  const filteredCatalog = useMemo(
    () =>
      MERCHANT_CATALOG.filter(
        (entry) => entry.category === activeCategory && !isStarterTool(entry.id)
      ),
    [activeCategory]
  );

  const seedPool = shopMode === 'farmer_npc' ? FARMER_NPC_SEEDS : TOWN_CENTER_SEEDS;

  const filteredCrops = useMemo(
    () =>
      activeCropGroup === 'all'
        ? seedPool
        : seedPool.filter((crop) => crop.category === activeCropGroup),
    [activeCropGroup, seedPool]
  );

  const sellableSlots = useMemo(
    () =>
      inventory.slots
        .map((slot, index) => ({ slot, index }))
        .filter(({ slot }) => !isStarterTool(slot.item)),
    [inventory.slots]
  );

  const directoryEntries = useMemo(() => buildShopDirectoryEntries(), []);
  const filteredDirectoryEntries = useMemo(
    () => directoryEntries.filter((entry) => entry.group === activeInfoGroup),
    [directoryEntries, activeInfoGroup]
  );

  const infoGroupKeys: ShopInfoGroupId[] = [
    'food',
    'raw_materials',
    'building_materials',
    'tools_weapons',
    'clothing',
  ];

  const handleBuy = async (itemId: ItemId, unitPrice: number, quantity = 1) => {
    if (!isOnlineShopAvailable || pendingRef.current || isTradePending) {
      SoundSynth.playRustle();
      return;
    }
    const cleanQty = Math.max(1, Math.min(99, Math.floor(quantity)));
    const totalPrice = unitPrice * cleanQty;
    if (
      isStarterTool(itemId) ||
      inventory.coins < totalPrice ||
      !inventory.canFitItem(itemId, cleanQty)
    ) {
      SoundSynth.playRustle();
      setFeedback({
        ok: false,
        text:
          inventory.coins < totalPrice
            ? 'ရွှေဒင်္ဂါး မလုံလောက်ပါ'
            : '🎒 အိတ်ထဲတွင် နေရာလွတ်မရှိပါ',
      });
      return;
    }

    pendingRef.current = true;
    setIsTradePending(true);
    setFeedback(null);
    try {
      const res = await onExecuteTrade('buy_item', itemId, cleanQty, tradeShopSource);
      if (res.ok) {
        SoundSynth.playCoin();
        const def = ITEMS[itemId];
        setFeedback({
          ok: true,
          text: `${def?.name || itemId} x${cleanQty} ဝယ်ယူပြီးပါပြီ (-🪙 ${totalPrice})`,
        });
      } else {
        SoundSynth.playRustle();
        setFeedback({
          ok: false,
          text: res.reason || 'ဝယ်ယူမှု မအောင်မြင်ပါ',
        });
      }
    } finally {
      pendingRef.current = false;
      setIsTradePending(false);
    }
  };

  const handleSell = async (itemId: ItemId, sellPrice: number, quantity = 1) => {
    if (!isOnlineShopAvailable || pendingRef.current || isTradePending) {
      SoundSynth.playRustle();
      return;
    }
    if (isStarterTool(itemId) || sellPrice <= 0 || !inventory.hasItem(itemId, quantity)) {
      SoundSynth.playRustle();
      return;
    }

    pendingRef.current = true;
    setIsTradePending(true);
    setFeedback(null);
    try {
      const res = await onExecuteTrade('sell_item', itemId, quantity, tradeShopSource);
      if (res.ok) {
        SoundSynth.playCoin();
        const def = ITEMS[itemId];
        setFeedback({
          ok: true,
          text: `${def?.name || itemId} x${quantity} ရောင်းချပြီး (+🪙 ${res.goldDelta || sellPrice * quantity} ရွှေ)`,
        });
      } else {
        SoundSynth.playRustle();
        setFeedback({
          ok: false,
          text: res.reason || 'ရောင်းချမှု မအောင်မြင်ပါ',
        });
      }
    } finally {
      pendingRef.current = false;
      setIsTradePending(false);
    }
  };

  const isSeedView = shopMode === 'farmer_npc' || activeCategory === 'seeds';

  return (
    <div className={UI_THEME.backdrop} onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${UI_THEME.panel} max-w-2xl`}
      >
        {/* Header */}
        <div className={UI_THEME.header}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-950/75 border border-amber-700/55 flex items-center justify-center text-amber-300 text-xl shrink-0">
              {infoOnly || activeTab === 'info' ? '📖' : shopMode === 'farmer_npc' ? '🌾' : '🏪'}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white tracking-tight leading-snug truncate">
                {infoOnly
                  ? 'Random City ဆိုင်လမ်းညွှန်နှင့် ဈေးနှုန်းစာရင်း'
                  : shopMode === 'farmer_npc'
                  ? 'လယ်သမားကြီး သောမတ်စ် — မျိုးစေ့ဆိုင်'
                  : 'ဘားနဘီ၏ အထွေထွေကုန်စုံဆိုင်'}
              </h2>
              <p className="text-xs text-[#b7ad9d] leading-snug truncate">
                {infoOnly
                  ? 'မည်သည့်ဆိုင်တွင် မည်သည့်ပစ္စည်းများ ဝယ်/ရောင်းနိုင်ကြောင်း လမ်းညွှန်'
                  : shopMode === 'farmer_npc'
                  ? 'စပါး၊ ဟင်းသီးဟင်းရွက်၊ သစ်သီးနှင့် ပန်းမျိုးစေ့ ၁၀ မျိုး (39, 90)'
                  : 'မြို့လယ်ပလာဇာရှိ ကုန်စည်နှင့် အလှဆင်ပစ္စည်း အရောင်းအဝယ်ဆိုင်'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className={UI_THEME.goldBadge}>
              <span>🪙</span>
              <span className="font-mono tabular-nums">{inventory.coins}</span>
              <span>ရွှေ</span>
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

        {/* Tab Switcher */}
        <div className="flex border-b border-[#3a3329] bg-[#171410] px-4 sm:px-6 pt-2.5 gap-2 overflow-x-auto shrink-0">
          {!infoOnly && (
            <>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('buy');
                  setFeedback(null);
                }}
                className={`flex items-center gap-2 px-4 py-2.5 border-b-2 font-bold text-xs whitespace-nowrap transition cursor-pointer shrink-0 ${
                  activeTab === 'buy'
                    ? 'border-amber-400 text-amber-300'
                    : 'border-transparent text-[#9e9484] hover:text-stone-200'
                }`}
              >
                <ArrowDownLeft size={15} />
                <span>{shopMode === 'farmer_npc' ? 'မျိုးစေ့များ ဝယ်ယူရန်' : 'ပစ္စည်းများ ဝယ်ယူရန်'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('sell');
                  setFeedback(null);
                }}
                className={`flex items-center gap-2 px-4 py-2.5 border-b-2 font-bold text-xs whitespace-nowrap transition cursor-pointer shrink-0 ${
                  activeTab === 'sell'
                    ? 'border-amber-400 text-amber-300'
                    : 'border-transparent text-[#9e9484] hover:text-stone-200'
                }`}
              >
                <ArrowUpRight size={15} />
                <span>ပစ္စည်းများ ရောင်းချရန်</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setActiveTab('info');
              setFeedback(null);
            }}
            className={`flex items-center gap-2 px-4 py-2.5 border-b-2 font-bold text-xs whitespace-nowrap transition cursor-pointer shrink-0 ${
              activeTab === 'info'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-[#9e9484] hover:text-stone-200'
            }`}
          >
            <BookOpen size={15} />
            <span>ဆိုင်လမ်းညွှန် (Shop Info)</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-3.5">
          {!infoOnly && activeTab !== 'info' && !isOnlineShopAvailable && (
            <div className="px-3.5 py-2.5 rounded-xl bg-amber-950/50 border border-amber-500/40 text-xs text-amber-200 leading-relaxed">
              ⚠️ အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်အတည်ပြုနေဆဲ ဖြစ်သောကြောင့် ဈေးဝယ်/ရောင်းချခြင်းကို ခေတ္တပိတ်ထားပါသည်။
            </div>
          )}

          {feedback && (
            <div
              className={`px-3.5 py-2 rounded-xl text-xs font-medium border leading-snug ${
                feedback.ok
                  ? 'bg-emerald-950/45 border-emerald-500/35 text-emerald-200'
                  : 'bg-rose-950/45 border-rose-500/35 text-rose-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {activeTab === 'info' ? (
            <div className="space-y-4">
              {/* Merchant Overview Cards */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-amber-200">
                  📍 မြို့လယ်ဆိုင်ခန်းများနှင့် တည်နေရာ
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SHOP_DIRECTORY_MERCHANTS.map((merchant) => (
                    <div
                      key={merchant.id}
                      className={`${UI_THEME.subCard} p-3 space-y-1`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-lg shrink-0">{merchant.icon}</span>
                          <span className="text-xs font-bold text-white truncate">
                            {merchant.name}
                          </span>
                        </div>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#252019] border border-[#3e352a] text-amber-300 font-mono flex items-center gap-1 shrink-0">
                          <MapPin size={10} />
                          {merchant.coords.x},{merchant.coords.y}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#b7ad9d] leading-relaxed">
                        {merchant.specialty}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 5 Organized Category Filters */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-stone-200">
                  🗂️ ပစ္စည်းအမျိုးအစားအလိုက် ဈေးနှုန်းနှင့် ဆိုင်လမ်းညွှန်
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {infoGroupKeys.map((key) => {
                    const meta = SHOP_DIRECTORY_GROUP_LABELS[key];
                    const isActive = activeInfoGroup === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setActiveInfoGroup(key)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap transition cursor-pointer shrink-0 ${
                          isActive
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-[#14110e]/85 border-[#342d24] text-[#b7ad9d] hover:text-white'
                        }`}
                      >
                        <span>{meta.icon}</span>
                        <span>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {filteredDirectoryEntries.map((entry) => (
                    <div
                      key={`${entry.group}-${entry.id}`}
                      className="p-3 rounded-xl bg-[#14110e]/85 border border-[#342d24] flex items-start gap-3"
                    >
                      <span className="text-2xl shrink-0">{entry.icon}</span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-xs font-bold text-white truncate">{entry.name}</div>
                        <div className="flex items-center flex-wrap gap-1.5 text-[11px] font-mono">
                          {typeof entry.buyPrice === 'number' && entry.buyPrice > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold">
                              ဝယ်: 🪙 {entry.buyPrice}
                            </span>
                          )}
                          {typeof entry.sellPrice === 'number' && entry.sellPrice > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
                              ရောင်း: +🪙 {entry.sellPrice}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#b7ad9d] leading-snug">
                          🏪 {entry.shopLabel}
                        </div>
                        {entry.note && (
                          <div className="text-[10px] text-amber-200/85 leading-snug">
                            {entry.note}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : activeTab === 'buy' ? (
            <div className="space-y-3">
              {/* Town Center 5 Clean Category Tabs (Hidden in Farmer NPC dedicated Seed Shop) */}
              {shopMode !== 'farmer_npc' && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {SHOP_CATEGORIES.map((cat) => {
                    const isActive = cat.id === activeCategory;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveCategory(cat.id)}
                        className={`flex items-center justify-center gap-1.5 px-2.5 py-2.5 min-h-[42px] rounded-xl border text-xs font-bold transition cursor-pointer min-w-0 ${
                          isActive
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-sm'
                            : 'bg-[#14110e]/85 border-[#342d24] text-[#b7ad9d] hover:border-[#4e4336] hover:text-white'
                        }`}
                      >
                        <span className="shrink-0">{cat.icon}</span>
                        <span className="truncate">{cat.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {isSeedView ? (
                <div className="space-y-3">
                  <div className="px-3 py-2 rounded-xl bg-emerald-950/35 border border-emerald-500/30 text-[11px] text-emerald-200 leading-relaxed">
                    {shopMode === 'farmer_npc'
                      ? '🌾 ဤနေရာတွင် အခြေခံမျိုးစေ့ ၁၀ မျိုး ဝယ်ယူနိုင်ပါသည်။ အထူးမျိုးစေ့ ၁၀ မျိုးကို မြို့လယ် ဘားနဘီဆိုင် (24, 28) တွင် ဝယ်ယူနိုင်ပါသည်။'
                      : '🌱 ဤဆိုင်တွင် အထူးမျိုးစေ့ ၁၀ မျိုး ရောင်းချပါသည်။ စပါး၊ ဂျုံ၊ ပြောင်း အစရှိသော အခြေခံမျိုးစေ့ ၁၀ မျိုးကို မှန်ကြည်ရေကန်တောင်ဘက် လယ်သမား NPC သောမတ်စ် (39, 90) ထံတွင် ဝယ်ယူနိုင်ပါသည်။'}
                  </div>

                  {/* 4 Crop Group Sub-filters */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setActiveCropGroup('all')}
                      className={`px-3 py-1.5 min-h-[38px] rounded-xl border text-xs font-bold whitespace-nowrap transition cursor-pointer shrink-0 ${
                        activeCropGroup === 'all'
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-[#14110e]/85 border-[#342d24] text-[#b7ad9d] hover:text-white'
                      }`}
                    >
                      {shopMode === 'farmer_npc' ? '🌱 အားလုံး (၁၀)' : '🌱 အထူးမျိုးစေ့ (၁၀)'}
                    </button>
                    {CROP_CATEGORIES.map((group) => {
                      const isActive = activeCropGroup === group.id;
                      return (
                        <button
                          key={group.id}
                          type="button"
                          onClick={() => setActiveCropGroup(group.id)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl border text-xs font-bold whitespace-nowrap transition cursor-pointer shrink-0 ${
                            isActive
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                              : 'bg-[#14110e]/85 border-[#342d24] text-[#b7ad9d] hover:text-white'
                          }`}
                        >
                          <span>{group.icon}</span>
                          <span>{group.name}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* 10 Shop-Scoped Seed Cards with x1 / x5 / x10 Quick Purchase */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filteredCrops.map((crop) => {
                      const ownedQty = inventory.getItemCount(crop.seedItemId);
                      const canAfford1 = inventory.coins >= crop.seedPrice;
                      const canFit1 = inventory.canFitItem(crop.seedItemId, 1);

                      return (
                        <div
                          key={crop.id}
                          className="p-3 rounded-xl bg-[#14110e]/85 border border-[#342d24] hover:border-[#4e4336] transition space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-[#221d17] border border-[#3f362a] flex items-center justify-center text-2xl shrink-0">
                                {crop.cropIcon}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate leading-snug">
                                  {crop.seedNameMy} ({crop.nameEn})
                                </div>
                                <div className="text-[11px] text-[#b7ad9d] font-mono leading-snug tabular-nums">
                                  ⏱️ {crop.growthDays} ရက် · 📦 x{crop.harvestYield} · 💰 +{crop.sellPrice}🪙
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                                🪙 {crop.seedPrice}
                              </div>
                              {ownedQty > 0 && (
                                <div className="text-[10px] font-mono text-emerald-300 tabular-nums">
                                  အိတ်: {ownedQty}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-1.5">
                            <button
                              type="button"
                              disabled={!isOnlineShopAvailable || isTradePending || !canAfford1 || !canFit1}
                              onClick={() => void handleBuy(crop.seedItemId, crop.seedPrice, 1)}
                              className={`flex-1 py-2 min-h-[38px] px-2.5 rounded-lg text-xs font-bold ${
                                isOnlineShopAvailable && !isTradePending && canAfford1 && canFit1
                                  ? UI_THEME.primaryAmberBtn
                                  : UI_THEME.disabledBtn
                              }`}
                            >
                              {!canFit1 ? 'အိတ်ပြည့်နေ' : `ဝယ် x1 (${crop.seedPrice}🪙)`}
                            </button>
                            {[5, 10].map((qty) => {
                              const cost = crop.seedPrice * qty;
                              const okQty =
                                isOnlineShopAvailable &&
                                !isTradePending &&
                                inventory.coins >= cost &&
                                inventory.canFitItem(crop.seedItemId, qty);
                              return (
                                <button
                                  key={qty}
                                  type="button"
                                  disabled={!okQty}
                                  onClick={() => void handleBuy(crop.seedItemId, crop.seedPrice, qty)}
                                  className={`py-2 min-h-[38px] px-2.5 rounded-lg text-xs font-mono font-bold tabular-nums transition shrink-0 ${
                                    okQty
                                      ? 'bg-[#2a241d] hover:bg-[#3a3127] border border-[#4d4133] text-amber-200 cursor-pointer active:scale-95'
                                      : UI_THEME.disabledBtn
                                  }`}
                                >
                                  x{qty} ({cost}🪙)
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredCatalog.map((item) => {
                    const def = ITEMS[item.id];
                    const ownedCount = inventory.getItemCount(item.id);
                    const isHuntingSpear = item.id === 'hunting_spear';
                    const isHouseSign = item.id === 'house_sign';
                    const isWoodenMailbox = item.id === 'wooden_mailbox';
                    const canAfford = inventory.coins >= item.price;
                    const canFit = inventory.canFitItem(item.id, 1);
                    const canBuy = isOnlineShopAvailable && !isTradePending && canAfford && canFit;

                    if (isHuntingSpear || isHouseSign || isWoodenMailbox) {
                      return (
                        <div
                          key={item.id}
                          className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-xl bg-[#181410] border border-amber-500/45 hover:border-amber-400/70 transition gap-3"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-xl bg-amber-950/50 border border-amber-500/35 flex items-center justify-center text-2xl shrink-0">
                              {def.icon}
                            </div>
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center flex-wrap gap-2">
                                <span className="text-xs sm:text-sm font-bold text-white leading-snug">
                                  {def.name}
                                </span>
                                {ownedCount > 0 && (
                                  <span className="text-[10px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/35 px-1.5 py-0.5 rounded-md tabular-nums">
                                    အိတ်ထဲရှိပြီး (x{ownedCount})
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#c7beae] leading-snug">
                                {isHuntingSpear
                                  ? '🐊 မိချောင်း အထူးလက်နက် (34 DMG · ၃ ချက်) · လက်မှုခုံ [33,25] တွင်လည်း ဖန်တီးနိုင်'
                                  : isHouseSign
                                  ? '🏡 ၁x၁ အိမ်ပိုင်ရှင်ဆိုင်းဘုတ် — မိမိပိုင်ဆိုင်သော အိမ်ဘေး ၂ ကွက်အတွင်း ၁ အိမ် ၁ ခု စိုက်ထူနိုင်'
                                  : '📬 ၁x၁ ကိုယ်ပိုင်စာတိုက်ပုံး — တစ်ဦးလျှင် အများဆုံး ၁ လုံးသာ စိုက်ထူနိုင်ပြီး အခြားကစားသမားများထံမှ လက်ဆောင်လက်ခံနိုင်'}
                              </div>
                              <div className="text-xs text-amber-300 font-mono font-bold tabular-nums">
                                🪙 {item.price} ရွှေ
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => void handleBuy(item.id, item.price, 1)}
                            disabled={!canBuy}
                            className={`px-4 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 whitespace-nowrap ${
                              canBuy ? UI_THEME.primaryAmberBtn : UI_THEME.disabledBtn
                            }`}
                          >
                            {!canFit ? 'အိတ်ပြည့်နေ' : !canAfford ? `🪙 ${item.price} လိုအပ်` : 'ဝယ်ယူမည်'}
                          </button>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-[#14110e]/85 border border-[#342d24] hover:border-[#4e4336] transition gap-2"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-2xl shrink-0">{def.icon}</span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate leading-snug">
                              {def.name}
                            </div>
                            <div className="text-[11px] text-amber-300 font-mono font-bold tabular-nums">
                              🪙 {item.price} ရွှေ
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleBuy(item.id, item.price, 1)}
                          disabled={!canBuy}
                          className={`px-3 py-2 min-h-[38px] rounded-lg text-xs font-bold shrink-0 whitespace-nowrap ${
                            canBuy ? UI_THEME.primaryAmberBtn : UI_THEME.disabledBtn
                          }`}
                        >
                          {!canFit ? 'အိတ်ပြည့်နေ' : 'ဝယ်ယူမည်'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div>
              <div className="text-xs text-[#b7ad9d] mb-3 flex items-center justify-between gap-2 flex-wrap">
                <span>ရွှေဒင်္ဂါးရရှိရန် မိမိအိတ်ထဲမှ ပစ္စည်းများကို ရောင်းချပါ:</span>
                <span className="font-mono text-[#d4cbbd]">{sellableSlots.length} မျိုး ရောင်းချနိုင်သည်</span>
              </div>

              {sellableSlots.length === 0 ? (
                <div className={`${UI_THEME.subCard} p-8 text-center text-[#968c7c] text-xs sm:text-sm leading-relaxed`}>
                  သင့်အိတ်ထဲတွင် ရောင်းချရန် ပစ္စည်းမရှိသေးပါ (အခြေခံကိရိယာများကို ရောင်းချ၍မရပါ)။ မြို့ပြင်တွင် သစ်ခုတ်၊ ကျောက်ခွဲ၊ ငါးမျှားနိုင်ပါသည်။
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {sellableSlots.map(({ slot, index }) => {
                    const def = ITEMS[slot.item];
                    const canSell = isOnlineShopAvailable && !isTradePending && def.sellPrice > 0;

                    return (
                      <div
                        key={index}
                        className="flex items-center justify-between p-3 rounded-xl bg-[#14110e]/85 border border-[#342d24] hover:border-[#4e4336] transition gap-2"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-2xl shrink-0">{def.icon}</span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white flex items-center gap-1.5 leading-snug">
                              <span className="truncate">{def.name}</span>
                              <span className="font-mono text-[#a99f8e] text-[11px] shrink-0">
                                (x{slot.quantity})
                              </span>
                            </div>
                            <div className="text-[11px] text-amber-300 font-mono">
                              +{def.sellPrice} ရွှေ
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={!canSell}
                            onClick={() => void handleSell(slot.item, def.sellPrice)}
                            className={`px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs font-bold transition ${
                              canSell
                                ? 'bg-amber-500/18 hover:bg-amber-500/28 text-amber-200 border border-amber-500/40 active:scale-95 cursor-pointer'
                                : UI_THEME.disabledBtn
                            }`}
                          >
                            ၁ ခုရောင်း
                          </button>
                          {slot.quantity >= 5 && (
                            <button
                              type="button"
                              disabled={!canSell}
                              onClick={() => void handleSell(slot.item, def.sellPrice, 5)}
                              className={`px-2 py-1.5 min-h-[36px] rounded-lg text-xs font-mono transition ${
                                canSell
                                  ? 'bg-[#2a241d] hover:bg-[#383027] border border-[#463c2f] text-stone-200 cursor-pointer'
                                  : UI_THEME.disabledBtn
                              }`}
                            >
                              x5
                            </button>
                          )}
                          {slot.quantity >= 10 && (
                            <button
                              type="button"
                              disabled={!canSell}
                              onClick={() => void handleSell(slot.item, def.sellPrice, 10)}
                              className={`px-2 py-1.5 min-h-[36px] rounded-lg text-xs font-mono transition ${
                                canSell
                                  ? 'bg-[#2a241d] hover:bg-[#383027] border border-[#463c2f] text-stone-200 cursor-pointer'
                                  : UI_THEME.disabledBtn
                              }`}
                            >
                              x10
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
        </div>
      </div>
    </div>
  );
};
