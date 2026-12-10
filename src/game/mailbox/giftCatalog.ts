/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ITEMS, isStarterTool } from '../constants';
import { InventorySlot, ItemId } from '../types';

export type GiftRejectionCode = 'GIFT_ITEM_NOT_ALLOWED' | 'INVALID_ITEM';

export interface GiftItemValidationResult {
  allowed: boolean;
  code?: GiftRejectionCode;
  reason?: string;
}

/**
 * Explicit allowlist of non-seed, non-crop, flower/garden decoration Building ItemIds
 * permitted to be wrapped and sent as a gift parcel via a player's Wooden Mailbox.
 * Houses, fences, storage chests, mailboxes, signs, lamps, campfires, trees, and furniture are excluded.
 */
export const GIFTABLE_FLOWER_DECOR_IDS: ReadonlySet<string> = new Set<string>([
  'decor_flower_pot',
  'decor_flowerbed',
  'decor_flower_stand',
  'decor_wildflower_patch',
  'decor_colorful_flowers',
  'decor_rose_bush',
  'decor_sunflower_cluster',
  'decor_lavender_patch',
  'decor_white_blossom',
  'decor_dense_flowers',
  'decor_wood_flower_pot',
  'decor_stone_flower_pot',
  'decor_ground_flower',
  'decor_wood_planter',
  'decor_stone_planter',
  'decor_flower_basket',
]);

export const GIFTABLE_CATEGORY_SET: ReadonlySet<string> = new Set<string>([
  'crop',
  'seed',
  'food',
  'resource',
]);

export function validateGiftItemId(itemId: string): GiftItemValidationResult {
  const cleanId = typeof itemId === 'string' ? itemId.trim() : '';
  if (!cleanId) {
    return {
      allowed: false,
      code: 'INVALID_ITEM',
      reason: 'ပစ္စည်းအမည် မမှန်ကန်ပါ',
    };
  }

  const def = (ITEMS as Record<string, (typeof ITEMS)[ItemId] | undefined>)[cleanId];
  if (!def) {
    return {
      allowed: false,
      code: 'INVALID_ITEM',
      reason: 'မသိရှိသော ပစ္စည်းဖြစ်ပါသည်',
    };
  }

  if (def.category === 'tool' || isStarterTool(cleanId)) {
    return {
      allowed: false,
      code: 'GIFT_ITEM_NOT_ALLOWED',
      reason: 'လက်နက်နှင့် ကိရိယာများ (Weapons & Tools) ကို လက်ဆောင်အဖြစ် ပေးပို့ခွင့်မရှိပါ',
    };
  }

  if (GIFTABLE_CATEGORY_SET.has(def.category)) {
    return { allowed: true };
  }

  if (def.category === 'building' && GIFTABLE_FLOWER_DECOR_IDS.has(cleanId)) {
    return { allowed: true };
  }

  return {
    allowed: false,
    code: 'GIFT_ITEM_NOT_ALLOWED',
    reason: 'အိမ်၊ သေတ္တာ၊ စာတိုက်ပုံး၊ ဆိုင်းဘုတ်နှင့် ပရိဘောဂများကို လက်ဆောင်ပေးပို့ခွင့်မရှိပါ',
  };
}

export function isItemAllowedForGift(itemId: string): boolean {
  return validateGiftItemId(itemId).allowed;
}

export function getGiftRejectionReason(itemId: string): string {
  const res = validateGiftItemId(itemId);
  return res.reason || 'ဤပစ္စည်းကို လက်ဆောင်ပေးပို့ခွင့်မရှိပါ';
}

/**
 * Aggregates and filters a player's inventory into unique giftable item totals,
 * strictly excluding tools/weapons, buildings, mailboxes, signs, chests, and clothing.
 */
export function filterGiftableInventorySlots(slots: readonly InventorySlot[]): InventorySlot[] {
  const totals = new Map<ItemId, number>();
  for (const slot of slots) {
    if (!slot || !slot.item || !Number.isFinite(slot.quantity) || slot.quantity <= 0) continue;
    if (!isItemAllowedForGift(slot.item)) continue;
    const prev = totals.get(slot.item) ?? 0;
    totals.set(slot.item, prev + Math.floor(slot.quantity));
  }
  const out: InventorySlot[] = [];
  for (const [item, quantity] of totals.entries()) {
    if (quantity > 0) {
      out.push({ item, quantity });
    }
  }
  return out;
}
