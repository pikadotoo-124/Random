/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ITEMS, STARTER_TOOLS } from '../constants';
import { InventorySlot, ItemId } from '../types';

export class InventorySystem {
  public slots: InventorySlot[];
  public maxSlots: number;
  public coins: number;
  public onUpdate?: () => void;

  constructor(maxSlots = 48, initialCoins = 20) {
    this.maxSlots = maxSlots;
    this.coins = initialCoins;
    this.slots = [];
    this.initStarterItems();
  }

  /**
   * Initialize starter items: Basic Axe, Basic Pickaxe, Basic Scythe (Fishing Rod must be bought or crafted)
   */
  public initStarterItems(): void {
    this.slots = STARTER_TOOLS.map((toolId) => ({ item: toolId, quantity: 1 }));
  }

  /**
   * Guarantee all starter tools exist in inventory without duplicating existing entries
   */
  public ensureStarterTools(): void {
    for (const toolId of STARTER_TOOLS) {
      if (!this.hasItem(toolId, 1)) {
        this.slots.push({ item: toolId, quantity: 1 });
      }
    }
  }

  /**
   * Authoritatively overwrite local inventory slots from verified server state
   */
  public replaceSlotsFromServer(serverSlots: InventorySlot[]): void {
    if (!Array.isArray(serverSlots)) return;
    const validSlots: InventorySlot[] = [];
    for (const raw of serverSlots) {
      if (
        !raw ||
        typeof raw.item !== 'string' ||
        typeof raw.quantity !== 'number' ||
        !Number.isFinite(raw.quantity)
      ) {
        continue;
      }
      const def = ITEMS[raw.item as ItemId];
      if (!def) continue;
      const qty = Math.floor(raw.quantity);
      if (qty <= 0) continue;
      validSlots.push({
        item: raw.item as ItemId,
        quantity: Math.min(def.maxStack, qty),
      });
      if (validSlots.length >= this.maxSlots) break;
    }
    this.slots = validSlots;
    this.ensureStarterTools();
    this.notifyUpdate();
  }

  /**
   * Add an item to the player's inventory
   * Handles stacking up to maxStack and filling empty slots
   */
  public addItem(itemId: ItemId, amount = 1): boolean {
    const itemDef = ITEMS[itemId];
    if (!itemDef || amount <= 0) return false;

    let remaining = amount;

    // 1. Try stacking in existing slots
    for (const slot of this.slots) {
      if (slot.item === itemId && slot.quantity < itemDef.maxStack) {
        const space = itemDef.maxStack - slot.quantity;
        const toAdd = Math.min(space, remaining);
        slot.quantity += toAdd;
        remaining -= toAdd;
        if (remaining <= 0) break;
      }
    }

    // 2. If still remaining and have open inventory slots
    while (remaining > 0 && this.slots.length < this.maxSlots) {
      const toAdd = Math.min(itemDef.maxStack, remaining);
      this.slots.push({ item: itemId, quantity: toAdd });
      remaining -= toAdd;
    }

    this.notifyUpdate();
    return remaining === 0;
  }

  /**
   * Check if player has the specified amount of an item
   */
  public hasItem(itemId: ItemId, requiredAmount = 1): boolean {
    let total = 0;
    for (const slot of this.slots) {
      if (slot.item === itemId) {
        total += slot.quantity;
        if (total >= requiredAmount) return true;
      }
    }
    return total >= requiredAmount;
  }

  /**
   * Count total quantity of a specific item in inventory
   */
  public getItemCount(itemId: ItemId): number {
    return this.slots
      .filter((s) => s.item === itemId)
      .reduce((sum, s) => sum + s.quantity, 0);
  }

  /**
   * Compute how many more units of `itemId` can fit in existing partial stacks + empty inventory slots.
   */
  public getRemainingCapacity(itemId: ItemId): number {
    const itemDef = ITEMS[itemId];
    if (!itemDef) return 0;

    let capacity = 0;
    for (const slot of this.slots) {
      if (slot.item === itemId && slot.quantity < itemDef.maxStack) {
        capacity += itemDef.maxStack - slot.quantity;
      }
    }
    const emptySlots = Math.max(0, this.maxSlots - this.slots.length);
    capacity += emptySlots * itemDef.maxStack;
    return capacity;
  }

  /**
   * Check whether at least `amount` units of `itemId` can fit without overflowing inventory.
   */
  public canFitItem(itemId: ItemId, amount = 1): boolean {
    if (amount <= 0) return true;
    return this.getRemainingCapacity(itemId) >= amount;
  }

  /**
   * Simulate adding multiple distinct items sequentially to verify full bag capacity (e.g. fence corner post + attached lamp).
   */
  public canFitItems(entries: ReadonlyArray<{ item: ItemId; quantity: number }>): boolean {
    const simSlots = this.slots.map((s) => ({ item: s.item, quantity: s.quantity }));
    for (const entry of entries) {
      if (!entry || entry.quantity <= 0) continue;
      const itemDef = ITEMS[entry.item];
      if (!itemDef) return false;
      let remaining = entry.quantity;
      for (const slot of simSlots) {
        if (slot.item === entry.item && slot.quantity < itemDef.maxStack) {
          const space = itemDef.maxStack - slot.quantity;
          const add = Math.min(space, remaining);
          slot.quantity += add;
          remaining -= add;
          if (remaining <= 0) break;
        }
      }
      while (remaining > 0 && simSlots.length < this.maxSlots) {
        const add = Math.min(itemDef.maxStack, remaining);
        simSlots.push({ item: entry.item, quantity: add });
        remaining -= add;
      }
      if (remaining > 0) return false;
    }
    return true;
  }

  /**
   * Remove specified quantity of an item from inventory
   */
  public removeItem(itemId: ItemId, amount = 1): boolean {
    if (!this.hasItem(itemId, amount)) return false;

    let remaining = amount;
    for (let i = this.slots.length - 1; i >= 0; i--) {
      const slot = this.slots[i];
      if (slot.item === itemId) {
        if (slot.quantity <= remaining) {
          remaining -= slot.quantity;
          this.slots.splice(i, 1);
        } else {
          slot.quantity -= remaining;
          remaining = 0;
        }
        if (remaining <= 0) break;
      }
    }

    this.notifyUpdate();
    return true;
  }

  /**
   * Add or subtract coins
   */
  public addCoins(amount: number): void {
    this.coins = Math.max(0, this.coins + amount);
    this.notifyUpdate();
  }

  public notifyUpdate(): void {
    if (this.onUpdate) {
      this.onUpdate();
    }
  }

  /**
   * Serialize for save game (deep-cloned snapshot so queued saves cannot be mutated)
   */
  public serialize(): { slots: InventorySlot[]; coins: number } {
    return {
      slots: this.slots.map((s) => ({ item: s.item, quantity: s.quantity })),
      coins: this.coins,
    };
  }

  /**
   * Deserialize saved inventory
   */
  public deserialize(data: { slots: InventorySlot[]; coins: number }): void {
    if (data.slots && Array.isArray(data.slots)) {
      this.slots = data.slots
        .filter((s) => s && typeof s.item === 'string' && typeof s.quantity === 'number' && s.quantity > 0)
        .map((s) => ({ item: s.item, quantity: s.quantity }));
    }
    this.ensureStarterTools();
    if (typeof data.coins === 'number' && Number.isFinite(data.coins)) {
      this.coins = Math.max(0, data.coins);
    }
    this.notifyUpdate();
  }
}
