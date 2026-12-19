/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RotateCcw,
  Shirt,
  Trash2,
  X,
} from 'lucide-react';
import {
  CLOTHING_CATEGORIES,
  CLOTHING_SLOT_INFO,
  ITEMS,
  getClothingItemById,
  isStarterTool,
} from '../game/constants';
import {
  CropSeedItemId,
  getCropByHarvestItemId,
  getCropBySeedItemId,
} from '../game/farming/cropCatalog';
import { ClothingEquipResult, ClothingSystem } from '../game/systems/ClothingSystem';
import { InventorySystem } from '../game/systems/InventorySystem';
import {
  ClothingCategory,
  ClothingEquipmentSlot,
  EquippedClothingState,
  InventorySlot,
  ItemId,
} from '../game/types';
import { SoundSynth } from '../game/utils/SoundSynth';
import {
  CharacterOutfitPreviewCanvas,
  ClothingItemPreviewCanvas,
} from './ClothingPreviewCanvas';
import { UI_THEME, getCategoryLabelMy } from './uiTheme';

interface InventoryModalProps {
  inventory: InventorySystem;
  onClose: () => void;
  onSelectBuilding?: (type: any) => void;
  onSelectSeed?: (seedItemId: CropSeedItemId) => void;
  isOnlineInventoryAvailable?: boolean;
  onDiscardItem?: (
    itemId: ItemId,
    quantity?: number
  ) => Promise<{ ok: boolean; inventorySlots?: InventorySlot[]; reason?: string }>;
  playerGender?: 'male' | 'female';
  faceShape?: string;
  hairStyle?: string;
  hairColor?: string;
  skinTone?: string;
  ownedClothing?: string[];
  equippedClothing?: EquippedClothingState;
  onEquipClothing?: (itemId: string) => ClothingEquipResult;
  onUnequipClothing?: (slot: ClothingEquipmentSlot) => ClothingEquipResult;
  onUnequipAllClothing?: () => ClothingEquipResult;
}

const WARDROBE_SLOTS: readonly ClothingEquipmentSlot[] = [
  'hat',
  'tshirt',
  'suit',
  'pants',
  'shoes',
  'accessory',
];

const DIRECTION_LABELS: Record<0 | 1 | 2 | 3, string> = {
  0: 'အရှေ့ (Front)',
  1: 'ဘယ်ဘက် (Left)',
  2: 'ညာဘက် (Right)',
  3: 'အနောက် (Back)',
};

export const InventoryModal: React.FC<InventoryModalProps> = ({
  inventory,
  onClose,
  onSelectBuilding,
  onSelectSeed,
  isOnlineInventoryAvailable = true,
  onDiscardItem,
  playerGender = 'male',
  faceShape,
  hairStyle,
  hairColor,
  skinTone,
  ownedClothing = [],
  equippedClothing = {},
  onEquipClothing,
  onUnequipClothing,
  onUnequipAllClothing,
}) => {
  const [activeTab, setActiveTab] = useState<'backpack' | 'wardrobe'>('backpack');
  const [backpackFilter, setBackpackFilter] = useState<'all' | 'seeds' | 'crops' | 'other'>('all');
  const [selectedSlotIndex, setSelectedSlotIndex] = useState<number | null>(
    inventory.slots.length > 0 ? 0 : null
  );
  const [isDiscarding, setIsDiscarding] = useState(false);
  const [backpackFeedback, setBackpackFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [selectedClothingId, setSelectedClothingId] = useState<string | null>(
    ownedClothing[0] ?? null
  );
  const [wardrobeCategory, setWardrobeCategory] = useState<'all' | ClothingCategory>('all');
  const [wardrobeTryOn, setWardrobeTryOn] = useState<boolean>(true);
  const [previewDir, setPreviewDir] = useState<0 | 1 | 2 | 3>(0);
  const [wardrobeFeedback, setWardrobeFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const equippedCount = useMemo(
    () => Object.values(equippedClothing).filter((val) => typeof val === 'string' && val.length > 0).length,
    [equippedClothing]
  );
  const suitHidesTshirtActive = Boolean(equippedClothing.suit && equippedClothing.tshirt);

  const slots = inventory.slots;
  const totalSlots = inventory.maxSlots;

  const seedCount = useMemo(
    () => slots.filter((s) => ITEMS[s.item]?.category === 'seed').length,
    [slots]
  );
  const cropCount = useMemo(
    () => slots.filter((s) => ITEMS[s.item]?.category === 'crop').length,
    [slots]
  );

  const filteredIndexedSlots = useMemo(
    () =>
      slots
        .map((slot, index) => ({ slot, index }))
        .filter(({ slot }) => {
          const cat = ITEMS[slot.item]?.category;
          if (backpackFilter === 'seeds') return cat === 'seed';
          if (backpackFilter === 'crops') return cat === 'crop';
          if (backpackFilter === 'other') return cat !== 'seed' && cat !== 'crop';
          return true;
        }),
    [slots, backpackFilter]
  );

  useEffect(() => {
    if (slots.length === 0) {
      if (selectedSlotIndex !== null) setSelectedSlotIndex(null);
    } else if (selectedSlotIndex !== null && selectedSlotIndex >= slots.length) {
      setSelectedSlotIndex(slots.length - 1);
    }
  }, [slots.length, selectedSlotIndex]);

  const selectedSlot = selectedSlotIndex !== null ? slots[selectedSlotIndex] : null;
  const selectedDef = selectedSlot ? ITEMS[selectedSlot.item] : null;
  const isSelectedStarter = selectedDef ? isStarterTool(selectedDef.id) : false;
  const selectedSeedCrop = selectedDef ? getCropBySeedItemId(selectedDef.id) : undefined;
  const selectedHarvestCrop = selectedDef ? getCropByHarvestItemId(selectedDef.id) : undefined;

  const ownedItems = useMemo(
    () =>
      ownedClothing
        .map((id) => getClothingItemById(id))
        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [ownedClothing]
  );

  const filteredOwnedItems = useMemo(() => {
    if (wardrobeCategory === 'all') return ownedItems;
    return ownedItems.filter((item) => item.category === wardrobeCategory);
  }, [ownedItems, wardrobeCategory]);

  const selectedGarment = useMemo(() => {
    if (selectedClothingId) {
      const found = filteredOwnedItems.find((i) => i.itemId === selectedClothingId);
      if (found) return found;
      const anyOwned = ownedItems.find((i) => i.itemId === selectedClothingId);
      if (anyOwned) return anyOwned;
    }
    return filteredOwnedItems[0] || ownedItems[0] || null;
  }, [selectedClothingId, filteredOwnedItems, ownedItems]);

  const wardrobePreviewOutfit = useMemo<EquippedClothingState>(() => {
    if (!wardrobeTryOn || !selectedGarment) return equippedClothing;
    if (!ClothingSystem.isGenderCompatible(selectedGarment, playerGender)) return equippedClothing;
    const next: EquippedClothingState = {
      ...equippedClothing,
      [selectedGarment.equipmentSlot]: selectedGarment.itemId,
    };
    if (selectedGarment.equipmentSlot === 'tshirt') {
      delete next.suit;
    }
    return next;
  }, [wardrobeTryOn, selectedGarment, equippedClothing, playerGender]);

  const handleSelectWardrobeItem = (itemId: string) => {
    setSelectedClothingId(itemId);
    setWardrobeFeedback(null);
    if (itemId === 'acc_amber_backpack') {
      setPreviewDir(3);
    } else if (previewDir === 3) {
      setPreviewDir(0);
    }
  };

  const handleDiscard = async () => {
    if (
      isDiscarding ||
      selectedSlotIndex === null ||
      !selectedSlot ||
      isStarterTool(selectedSlot.item)
    ) {
      return;
    }

    if (onDiscardItem) {
      if (!isOnlineInventoryAvailable) {
        SoundSynth.playRustle();
        setBackpackFeedback({
          ok: false,
          text: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်အတည်ပြုပြီးမှသာ ပစ္စည်းစွန့်ပစ်နိုင်ပါသည်',
        });
        return;
      }

      setIsDiscarding(true);
      setBackpackFeedback(null);
      try {
        const res = await onDiscardItem(selectedSlot.item, 1);
        if (res.ok) {
          SoundSynth.playRustle();
          setBackpackFeedback({
            ok: true,
            text: `${ITEMS[selectedSlot.item]?.name || selectedSlot.item} ၁ ခု စွန့်ပစ်ပြီးပါပြီ`,
          });
        } else {
          SoundSynth.playRustle();
          setBackpackFeedback({
            ok: false,
            text: res.reason || 'ပစ္စည်းစွန့်ပစ်၍မရပါ',
          });
        }
      } catch {
        SoundSynth.playRustle();
        setBackpackFeedback({
          ok: false,
          text: 'ဆာဗာချိတ်ဆက်မှု အမှားဖြစ်ပေါ်ခဲ့ပါသည်',
        });
      } finally {
        setIsDiscarding(false);
      }
      return;
    }

    inventory.removeItem(selectedSlot.item, 1);
    if (inventory.slots.length === 0) {
      setSelectedSlotIndex(null);
    } else if (selectedSlotIndex >= inventory.slots.length) {
      setSelectedSlotIndex(inventory.slots.length - 1);
    }
  };

  return (
    <div className={UI_THEME.backdrop} onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${UI_THEME.panel} max-w-2xl sm:max-w-3xl`}
      >
        {/* Header */}
        <div className={UI_THEME.header}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-950/60 border border-amber-700/50 flex items-center justify-center text-xl shrink-0">
              {activeTab === 'wardrobe' ? '👗' : '🎒'}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white tracking-tight leading-snug truncate">
                {activeTab === 'wardrobe' ? 'အဝတ်အစားဗီရို' : 'ခရီးသွားလွယ်အိတ်'}
              </h2>
              <p className="text-xs text-[#b7ad9d] leading-snug truncate">
                {activeTab === 'wardrobe'
                  ? `ပိုင်ဆိုင်ပြီး ဝတ်စုံ ${ownedItems.length} မျိုး`
                  : `${slots.length} / ${totalSlots} နေရာ အသုံးပြုထားသည်`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className={UI_THEME.goldBadge}>
              <span>🪙</span>
              <span className="font-mono">{inventory.coins}</span>
              <span>ရွှေ</span>
            </div>

            <button
              onClick={onClose}
              aria-label="ပိတ်မည်"
              className={UI_THEME.closeBtn}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Backpack vs Wardrobe Switcher */}
        <div className="px-4 sm:px-6 pt-3 pb-2.5 border-b border-[#322c23] bg-[#16130f] flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('backpack')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeTab === 'backpack'
                ? 'bg-amber-500 text-stone-950'
                : 'bg-[#221d17] text-[#b7ad9d] hover:text-white border border-[#383026]'
            }`}
          >
            🎒 လွယ်အိတ် ({slots.length}/{totalSlots})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('wardrobe')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'wardrobe'
                ? 'bg-rose-600 text-white'
                : 'bg-[#221d17] text-[#b7ad9d] hover:text-white border border-[#383026]'
            }`}
          >
            <Shirt size={14} />
            <span>အဝတ်အစားဗီရို ({ownedItems.length})</span>
          </button>
        </div>

        {/* Content Body */}
        {activeTab === 'backpack' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 p-4 sm:p-6 gap-4 sm:gap-5 overflow-y-auto">
            {/* Inventory Grid */}
            <div className="md:col-span-2 space-y-3">
              {/* Backpack Category Separation Filter */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {[
                  { id: 'all' as const, label: `အားလုံး (${slots.length})` },
                  { id: 'seeds' as const, label: `🌱 မျိုးစေ့ (${seedCount})` },
                  { id: 'crops' as const, label: `🌾 သီးနှံ (${cropCount})` },
                  { id: 'other' as const, label: '🛠️ ကိရိယာ/အခြား' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setBackpackFilter(tab.id);
                      if (tab.id !== 'all') {
                        const first = slots.findIndex((s) => {
                          const cat = ITEMS[s.item]?.category;
                          if (tab.id === 'seeds') return cat === 'seed';
                          if (tab.id === 'crops') return cat === 'crop';
                          return cat !== 'seed' && cat !== 'crop';
                        });
                        setSelectedSlotIndex(first >= 0 ? first : null);
                      }
                    }}
                    className={`px-2.5 py-1.5 min-h-[36px] rounded-lg text-[11px] font-bold whitespace-nowrap border transition cursor-pointer shrink-0 ${
                      backpackFilter === tab.id
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-[#171410] border-[#332c23] text-[#b7ad9d] hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {backpackFilter === 'all' ? (
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 sm:gap-2 max-h-[42vh] sm:max-h-[46vh] overflow-y-auto pr-1">
                  {Array.from({ length: totalSlots }).map((_, index) => {
                    const slot = slots[index];
                    const def = slot ? ITEMS[slot.item] : null;
                    const isSelected = selectedSlotIndex === index;

                    return (
                      <button
                        key={index}
                        type="button"
                        onClick={() => {
                          setSelectedSlotIndex(slot ? index : null);
                          setBackpackFeedback(null);
                        }}
                        aria-label={def ? `${def.name} (${slot.quantity})` : `အကွက် ${index + 1}`}
                        className={`relative aspect-square min-h-[44px] rounded-xl border flex flex-col items-center justify-center p-1 transition cursor-pointer select-none ${
                          isSelected
                            ? 'border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/30 shadow-inner'
                            : slot
                            ? 'border-[#453c30] bg-[#241f19] hover:border-[#6c5e4b] hover:bg-[#2c261f]'
                            : 'border-[#2f2921] bg-[#13100d]/70 hover:border-[#3e362b]'
                        }`}
                      >
                        {slot && def ? (
                          <>
                            <span className="text-xl sm:text-2xl -translate-y-1.5 drop-shadow-sm">
                              {def.icon}
                            </span>
                            <span className="pointer-events-none absolute bottom-1 right-1 px-1.5 py-0.5 rounded-md font-mono text-[11px] font-extrabold tabular-nums text-amber-100 bg-[#0d0b08]/95 border border-amber-500/45 shadow-md leading-none">
                              {slot.quantity}
                            </span>
                          </>
                        ) : (
                          <span className="text-[10px] text-[#564c3f] font-mono tabular-nums">
                            {index + 1}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : filteredIndexedSlots.length === 0 ? (
                <div className={`${UI_THEME.subCard} p-6 text-center text-xs text-[#9e9484]`}>
                  ဤအမျိုးအစားထဲတွင် ပစ္စည်းမရှိသေးပါ။
                </div>
              ) : (
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 sm:gap-2 max-h-[42vh] sm:max-h-[46vh] overflow-y-auto pr-1">
                  {filteredIndexedSlots.map(({ slot, index }) => {
                    const def = ITEMS[slot.item];
                    const isSelected = selectedSlotIndex === index;
                    return (
                      <button
                        key={index}
                        type="button"
                        onClick={() => {
                          setSelectedSlotIndex(index);
                          setBackpackFeedback(null);
                        }}
                        aria-label={`${def.name} (${slot.quantity})`}
                        className={`relative aspect-square min-h-[44px] rounded-xl border flex flex-col items-center justify-center p-1 transition cursor-pointer select-none ${
                          isSelected
                            ? 'border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/30 shadow-inner'
                            : 'border-[#453c30] bg-[#241f19] hover:border-[#6c5e4b] hover:bg-[#2c261f]'
                        }`}
                      >
                        <span className="text-xl sm:text-2xl -translate-y-1.5 drop-shadow-sm">
                          {def.icon}
                        </span>
                        <span className="pointer-events-none absolute bottom-1 right-1 px-1.5 py-0.5 rounded-md font-mono text-[11px] font-extrabold tabular-nums text-amber-100 bg-[#0d0b08]/95 border border-amber-500/45 shadow-md leading-none">
                          {slot.quantity}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Item Details Panel */}
            <div className={`${UI_THEME.subCard} p-4 flex flex-col justify-between`}>
              {selectedSlot && selectedDef ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 border-b border-[#322c23] pb-3">
                    <div className="w-12 h-12 rounded-xl bg-[#252019] border border-[#463c2f] flex items-center justify-center text-3xl shrink-0">
                      {selectedDef.icon}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-white text-sm leading-snug">
                        {selectedDef.name}
                      </h3>
                      <div className="flex items-center flex-wrap gap-1.5 mt-1">
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#26211a] border border-[#3f362b] text-[#d3c9b9]">
                          {getCategoryLabelMy(selectedDef.category)}
                        </span>
                        {isSelectedStarter ? (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
                            အခြေခံကိရိယာ
                          </span>
                        ) : (
                          <span className="text-xs text-amber-300 font-mono">
                            🪙 {selectedDef.sellPrice} ရွှေ
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[#c7beae] leading-relaxed">
                    {selectedDef.description}
                  </p>
                  {selectedDef.id === 'house_sign' && (
                    <div className="px-2.5 py-2 rounded-xl bg-amber-950/35 border border-amber-500/35 text-[11px] text-amber-200 leading-snug">
                      🏡 ၁x၁ အိမ်ပိုင်ရှင်ဆိုင်းဘုတ် — မိမိပိုင်ဆိုင်သော အိမ်ဘေး ၂ ကွက်အတွင်း ၁ အိမ်လျှင် ၁ ခု စိုက်ထူနိုင်ပြီး ပိုင်ရှင်အမည်ကို ပြသပေးပါသည်။
                    </div>
                  )}

                  <div className="text-xs text-[#b7ad9d] space-y-1.5 bg-[#1b1713] p-3 rounded-xl border border-[#332c23]">
                    <div className="flex justify-between gap-2">
                      <span>အိတ်ထဲရှိ အရေအတွက်:</span>
                      <span className="font-mono text-white font-bold">{selectedSlot.quantity}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>အများဆုံးထည့်နိုင်မှု:</span>
                      <span className="font-mono text-stone-200">{selectedDef.maxStack}</span>
                    </div>
                    {selectedSeedCrop && (
                      <>
                        <div className="flex justify-between gap-2">
                          <span>ကြီးထွားချိန်:</span>
                          <span className="font-mono text-emerald-300">{selectedSeedCrop.growthDays} ရက်</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span>ရိတ်သိမ်းထွက်နှုန်း:</span>
                          <span className="font-mono text-amber-300">
                            x{selectedSeedCrop.harvestYield} ({selectedSeedCrop.sellPrice}🪙/ခု)
                          </span>
                        </div>
                      </>
                    )}
                    {selectedHarvestCrop && (
                      <div className="flex justify-between gap-2">
                        <span>သီးနှံအမျိုးအစား:</span>
                        <span className="font-semibold text-emerald-300">{selectedHarvestCrop.nameEn}</span>
                      </div>
                    )}
                    {!isSelectedStarter && (
                      <div className="flex justify-between gap-2">
                        <span>စုစုပေါင်းတန်ဖိုး:</span>
                        <span className="font-mono text-amber-300 font-bold">
                          {selectedSlot.quantity * selectedDef.sellPrice} ရွှေ
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    {selectedSeedCrop && onSelectSeed && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSeed(selectedSeedCrop.seedItemId);
                          onClose();
                        }}
                        className={`w-full py-2.5 min-h-[44px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${UI_THEME.primaryGreenBtn}`}
                      >
                        <span>🌱 မြေကွက်တွင် စိုက်ပျိုးမည်</span>
                        <ArrowRight size={14} />
                      </button>
                    )}
                    {selectedDef.category === 'building' && onSelectBuilding && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectBuilding(selectedDef.id);
                          onClose();
                        }}
                        className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${UI_THEME.primaryGreenBtn}`}
                      >
                        <span>မြေပုံပေါ်တွင် တည်ဆောက်မည်</span>
                        <ArrowRight size={14} />
                      </button>
                    )}

                    {backpackFeedback && (
                      <div
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] border leading-snug ${
                          backpackFeedback.ok
                            ? 'bg-emerald-950/45 border-emerald-500/35 text-emerald-200'
                            : 'bg-rose-950/45 border-rose-500/35 text-rose-200'
                        }`}
                      >
                        {backpackFeedback.text}
                      </div>
                    )}

                    {isSelectedStarter ? (
                      <div className="w-full py-2 px-3 rounded-xl border border-emerald-700/40 bg-emerald-950/30 text-emerald-200 text-[11px] font-medium text-center leading-snug">
                        🛡️ အခြေခံကိရိယာ ဖြစ်၍ စွန့်ပစ် / ရောင်းချ၍ မရပါ
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={handleDiscard}
                        disabled={isDiscarding || (Boolean(onDiscardItem) && !isOnlineInventoryAvailable)}
                        className={`w-full py-2 px-3 rounded-xl border text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
                          isDiscarding || (Boolean(onDiscardItem) && !isOnlineInventoryAvailable)
                            ? 'border-[#3a3228] bg-[#1b1713] text-[#7a6f5f] cursor-not-allowed'
                            : 'border-rose-500/35 bg-rose-950/20 text-rose-300 hover:bg-rose-500/15 cursor-pointer'
                        }`}
                      >
                        {isDiscarding ? (
                          <>
                            <Loader2 size={13} className="animate-spin" />
                            <span>စွန့်ပစ်နေသည်...</span>
                          </>
                        ) : (
                          <>
                            <Trash2 size={13} />
                            <span>၁ ခု စွန့်ပစ်မည်</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="h-full min-h-[160px] flex flex-col items-center justify-center text-center p-4 text-[#8c8171]">
                  <span className="text-3xl mb-2">📦</span>
                  <span className="text-xs font-medium leading-relaxed">
                    ပစ္စည်းအချက်အလက်များ ကြည့်ရှုရန် အကွက်တစ်ခုကို ရွေးချယ်ပါ
                  </span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col md:grid md:grid-cols-12 p-3 sm:p-5 gap-3 sm:gap-4 overflow-hidden">
            {/* Left (Bottom on narrow mobile): Equipped Slots + Owned Clothing List */}
            <div className="md:col-span-7 flex-1 min-h-0 overflow-y-auto space-y-3 order-last md:order-first pr-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#b7ad9d]">
                  လက်ရှိ ဝတ်ဆင်ထားသော အကွက်များ ({equippedCount}/6)
                </span>
                {equippedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (onUnequipAllClothing) {
                        const res = onUnequipAllClothing();
                        setWardrobeFeedback({ ok: res.ok, text: res.messageMy });
                      } else if (onUnequipClothing) {
                        for (const s of WARDROBE_SLOTS) {
                          if (equippedClothing[s]) onUnequipClothing(s);
                        }
                        setWardrobeFeedback({
                          ok: true,
                          text: 'ဝတ်စုံအားလုံးကို ချွတ်၍ မူလပုံစံသို့ ပြန်လည်ပြောင်းလဲပြီးပါပြီ',
                        });
                      }
                      SoundSynth.playRustle();
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#251f19] hover:bg-rose-950/50 border border-[#44392d] hover:border-rose-500/40 text-rose-200 flex items-center gap-1 transition cursor-pointer"
                  >
                    <RotateCcw size={12} />
                    <span>အားလုံးချွတ်</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {WARDROBE_SLOTS.map((slot) => {
                  const eqId = equippedClothing[slot];
                  const eqItem = eqId ? getClothingItemById(eqId) : null;
                  const meta = CLOTHING_SLOT_INFO[slot];
                  return (
                    <div
                      key={slot}
                      className={`p-2 rounded-xl border flex items-center justify-between gap-1.5 ${
                        eqItem
                          ? 'bg-emerald-950/25 border-emerald-500/35'
                          : 'bg-[#171410] border-[#2e2820]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] text-[#a99e8e] truncate">
                          {meta.icon} {meta.labelMy}
                        </div>
                        <div className="text-[11px] font-bold text-stone-100 truncate">
                          {eqItem ? eqItem.displayNameMy || eqItem.displayName : '—'}
                        </div>
                      </div>
                      {eqItem && onUnequipClothing && (
                        <button
                          type="button"
                          onClick={() => {
                            const res = onUnequipClothing(slot);
                            setWardrobeFeedback({ ok: res.ok, text: res.messageMy });
                            SoundSynth.playRustle();
                          }}
                          className="text-[10px] px-2 py-1 rounded bg-rose-500/15 border border-rose-500/35 text-rose-200 hover:bg-rose-500/25 shrink-0 cursor-pointer"
                        >
                          ချွတ်
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {suitHidesTshirtActive && (
                <div className="px-3 py-1.5 rounded-lg bg-amber-950/35 border border-amber-500/25 text-[11px] text-amber-200 leading-snug">
                  ℹ️ ဝတ်စုံအပြည့် (Suit) ဝတ်ဆင်ထားချိန်တွင် တီရှပ်အလွှာကို ဖုံးအုပ်ပြသပါမည်။ Suit ချွတ်ပါက တီရှပ်ပြန်ပေါ်လာပါမည်။
                </div>
              )}

              {ownedItems.length === 0 ? (
                <div className={`${UI_THEME.subCard} p-6 text-center space-y-2`}>
                  <div className="text-3xl">🛍️</div>
                  <div className="text-sm font-bold text-stone-200">
                    ဝယ်ယူထားသော ဝတ်စုံ မရှိသေးပါ
                  </div>
                  <p className="text-xs text-[#a99e8e] leading-relaxed">
                    Town Center ရှိ Aunty Gyi အထည်ဆိုင် (27, 25) တွင် ဝတ်စုံအသစ်များ သွားရောက်ဝယ်ယူနိုင်ပါသည်။
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {/* Category filter chips */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setWardrobeCategory('all')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border shrink-0 transition cursor-pointer ${
                        wardrobeCategory === 'all'
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-[#1a1612] border-[#342d24] text-[#b7ad9d] hover:text-white'
                      }`}
                    >
                      အားလုံး ({ownedItems.length})
                    </button>
                    {CLOTHING_CATEGORIES.map((cat) => {
                      const count = ownedItems.filter((i) => i.category === cat.id).length;
                      if (count === 0) return null;
                      const active = wardrobeCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setWardrobeCategory(cat.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border shrink-0 transition cursor-pointer ${
                            active
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                              : 'bg-[#1a1612] border-[#342d24] text-[#b7ad9d] hover:text-white'
                          }`}
                        >
                          {cat.icon} {cat.labelMy} ({count})
                        </button>
                      );
                    })}
                  </div>

                  {filteredOwnedItems.length === 0 ? (
                    <div className={`${UI_THEME.subCard} p-4 text-center text-xs text-[#a99e8e]`}>
                      ဤအမျိုးအစားတွင် ဝယ်ယူထားသော ဝတ်စုံ မရှိသေးပါ။
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 pb-1">
                      {filteredOwnedItems.map((item) => {
                        const isEquipped = equippedClothing[item.equipmentSlot] === item.itemId;
                        const isSelected = selectedGarment?.itemId === item.itemId;
                        const compatible = ClothingSystem.isGenderCompatible(item, playerGender);
                        return (
                          <button
                            key={item.itemId}
                            type="button"
                            onClick={() => handleSelectWardrobeItem(item.itemId)}
                            className={`p-2 rounded-xl border flex flex-col items-center gap-1 transition cursor-pointer ${
                              isSelected
                                ? 'border-rose-400 bg-rose-500/15 ring-2 ring-rose-400/25'
                                : isEquipped
                                ? 'border-emerald-500/45 bg-emerald-950/18 hover:border-emerald-400/70'
                                : 'border-[#3d3428] bg-[#211c16] hover:border-[#5e5140]'
                            }`}
                          >
                            <ClothingItemPreviewCanvas
                              itemId={item.itemId}
                              gender={playerGender}
                              className="w-11 h-11"
                            />
                            <span className="text-[10px] font-bold text-stone-100 truncate w-full text-center">
                              {item.displayNameMy || item.displayName}
                            </span>
                            {isEquipped ? (
                              <span className="text-[9px] font-bold px-1.5 rounded bg-emerald-500/20 text-emerald-300">
                                ဝတ်ထား
                              </span>
                            ) : !compatible ? (
                              <span className="text-[9px] font-semibold px-1.5 rounded bg-stone-800 text-stone-300">
                                {item.applicableGender === 'female' ? 'Female' : 'Male'}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right (Top on narrow mobile): Live Character Outfit Preview & Equip Controls */}
            <div className={`${UI_THEME.subCard} md:col-span-5 p-3 sm:p-4 flex flex-col justify-between gap-2.5 sm:gap-3 shrink-0 order-first md:order-last`}>
              <div className="flex md:flex-col items-center gap-3 md:gap-2">
                <div className="w-16 h-22 sm:w-24 sm:h-32 rounded-xl bg-gradient-to-b from-[#28221b] to-[#17130f] border border-[#443a2e] flex items-center justify-center shrink-0 overflow-hidden">
                  <CharacterOutfitPreviewCanvas
                    gender={playerGender}
                    equipped={wardrobePreviewOutfit}
                    direction={previewDir}
                    faceShape={faceShape}
                    hairStyle={hairStyle}
                    hairColor={hairColor}
                    skinTone={skinTone}
                    animateIdle
                    className="w-16 h-22 sm:w-24 sm:h-32"
                  />
                </div>
                <div className="flex-1 md:w-full space-y-1.5">
                  <div className="flex md:flex-col items-center justify-between gap-1">
                    <div className="text-center text-[11px] font-semibold text-stone-300">
                      {playerGender === 'female' ? '👩 Female Outfit' : '👨 Male Outfit'}
                    </div>
                    <button
                      type="button"
                      data-testid="wardrobe-tryon-toggle"
                      onClick={() => setWardrobeTryOn((v) => !v)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition cursor-pointer ${
                        wardrobeTryOn
                          ? 'bg-emerald-500/18 border-emerald-400/50 text-emerald-200'
                          : 'bg-[#1a1612] border-[#342d24] text-[#9e9484]'
                      }`}
                    >
                      {wardrobeTryOn ? '✨ စမ်းဝတ်ကြည့်: ဖွင့်' : 'စမ်းဝတ်ကြည့်: ပိတ်'}
                    </button>
                  </div>
                  <div className="flex items-center justify-between bg-[#1b1713] border border-[#342d24] rounded-lg px-1 py-0.5">
                    <button
                      type="button"
                      aria-label="ဘယ်ဘက်လှည့်မည်"
                      onClick={() => setPreviewDir((d) => (((d + 3) % 4) as 0 | 1 | 2 | 3))}
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-stone-300 hover:text-white cursor-pointer"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <span className="text-[11px] font-medium text-stone-200 truncate px-1">
                      {DIRECTION_LABELS[previewDir]}
                    </span>
                    <button
                      type="button"
                      aria-label="ညာဘက်လှည့်မည်"
                      onClick={() => setPreviewDir((d) => (((d + 1) % 4) as 0 | 1 | 2 | 3))}
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-stone-300 hover:text-white cursor-pointer"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </div>
              </div>

              {selectedGarment && (
                <div className="space-y-2 border-t border-[#322c23] pt-2.5 sm:pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-white truncate">
                      {selectedGarment.displayNameMy || selectedGarment.displayName}
                    </div>
                    <div className="text-[11px] text-[#b7ad9d] shrink-0">
                      {CLOTHING_SLOT_INFO[selectedGarment.equipmentSlot].icon}{' '}
                      {CLOTHING_SLOT_INFO[selectedGarment.equipmentSlot].labelMy}
                    </div>
                  </div>

                  {wardrobeFeedback && (
                    <div
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] border ${
                        wardrobeFeedback.ok
                          ? 'bg-emerald-950/45 border-emerald-500/35 text-emerald-200'
                          : 'bg-rose-950/45 border-rose-500/35 text-rose-200'
                      }`}
                    >
                      {wardrobeFeedback.text}
                    </div>
                  )}

                  {!ClothingSystem.isGenderCompatible(selectedGarment, playerGender) ? (
                    <div className="py-2.5 px-3 min-h-[44px] flex items-center justify-center rounded-xl text-[11px] text-center bg-[#231e18] border border-[#3d3428] text-stone-400">
                      Character Gender နှင့် မကိုက်ညီပါ
                    </div>
                  ) : equippedClothing[selectedGarment.equipmentSlot] === selectedGarment.itemId ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (!onUnequipClothing) return;
                        const res = onUnequipClothing(selectedGarment.equipmentSlot);
                        setWardrobeFeedback({ ok: res.ok, text: res.messageMy });
                        SoundSynth.playRustle();
                      }}
                      className="w-full py-2.5 px-3 min-h-[44px] rounded-xl text-xs font-bold bg-[#2b241d] hover:bg-[#382e25] text-rose-200 border border-rose-500/40 transition cursor-pointer"
                    >
                      ချွတ်မည် (Unequip)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (!onEquipClothing) return;
                        const res = onEquipClothing(selectedGarment.itemId);
                        setWardrobeFeedback({ ok: res.ok, text: res.messageMy });
                        if (res.ok) SoundSynth.playSuccess();
                        else SoundSynth.playRustle();
                      }}
                      className={`w-full py-2.5 px-3 min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${UI_THEME.primaryGreenBtn}`}
                    >
                      <Check size={14} />
                      <span>ဝတ်ဆင်မည် (Equip)</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
