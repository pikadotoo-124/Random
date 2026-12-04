/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import {
  CRAFTING_RECIPES,
  ITEMS,
  MERCHANT_CATALOG,
  SHOP_CATEGORIES,
} from '../../src/game/constants';
import { buildShopDirectoryEntries } from '../../src/game/data/BuildingCatalog';
import { CraftingSystem } from '../../src/game/systems/CraftingSystem';
import { InventorySystem } from '../../src/game/systems/InventorySystem';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { PartnerSystem } from '../../src/game/systems/PartnerSystem';
import { ResourceSystem } from '../../src/game/systems/ResourceSystem';
import { CURRENT_SAVE_VERSION, SaveSystem } from '../../src/game/systems/SaveSystem';
import { InventorySlot } from '../../src/game/types';
import {
  MAX_INVENTORY_SLOTS,
  MAX_STORAGE_BOX_SLOTS,
  addItemToSlots,
  canFitInSlots,
} from '../economy/inventoryAuthority';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import { validateAndSanitizeClientSaveBody } from '../firebase/firestoreServerSave';
import { WildlifeAuthority } from '../wildlife/wildlifeAuthority';

function testCrocodileWeaponCatalogAndDirectory(): void {
  const spear = ITEMS.hunting_spear;
  assert.ok(spear, 'ITEMS.hunting_spear must exist');
  assert.equal(spear.buyPrice, 400);
  assert.equal(spear.sellPrice, 150);
  assert.equal(spear.maxStack, 1);

  const toolsCat = SHOP_CATEGORIES.find((c) => c.id === 'tools_equipment');
  assert.ok(toolsCat, 'SHOP_CATEGORIES must include tools_equipment');
  assert.ok(
    toolsCat.label.includes('လက်နက်') && toolsCat.label.includes('Weapon'),
    'tools_equipment category label must mention weapons so players find hunting_spear'
  );

  const shopEntry = MERCHANT_CATALOG.find((e) => e.id === 'hunting_spear');
  assert.ok(shopEntry, 'hunting_spear must exist in MERCHANT_CATALOG');
  assert.equal(shopEntry.category, 'tools_equipment');
  assert.equal(shopEntry.price, 400);

  const craftRecipe = CRAFTING_RECIPES.find((r) => r.id === 'craft_hunting_spear');
  assert.ok(craftRecipe, 'craft_hunting_spear recipe must exist');
  assert.equal(craftRecipe.resultItem, 'hunting_spear');
  assert.equal(craftRecipe.resultCount, 1);
  assert.equal(craftRecipe.requiresWorkbench, true);
  const totalResources = craftRecipe.ingredients.reduce((acc, i) => acc + i.quantity, 0);
  assert.equal(totalResources, 50, 'craft_hunting_spear must cost 50 total resources (24+16+10)');

  const dirEntries = buildShopDirectoryEntries();
  const dirSpear = dirEntries.find((e) => e.id === 'hunting_spear');
  assert.ok(dirSpear, 'hunting_spear must appear in Shop Directory');
  assert.equal(dirSpear.group, 'tools_weapons');
  assert.equal(dirSpear.buyPrice, 400);
}

async function testShopBuyCraftAndCombatValidation(): Promise<void> {
  const ledger = new FarmPlotServerLedger();
  const uidBuyer = 'uid_spear_buyer';
  const uidCrafter = 'uid_spear_crafter';

  ledger.seedAuthoritativeGold(uidBuyer, 500, true);
  ledger.seedAuthoritativeInventory(uidBuyer, [{ item: 'axe_basic', quantity: 1 }], true);

  // 1. Atomic Shop Buy of hunting_spear (400 Gold)
  const buyRes = await ledger.applyVerifiedShopTradeAtomic({
    uid: uidBuyer,
    payload: {
      action: 'buy_item',
      itemId: 'hunting_spear',
      quantity: 1,
    },
  });
  assert.equal(buyRes.ok, true, 'Player with 500 gold should buy hunting_spear cleanly');
  assert.equal(buyRes.balance, 100);
  assert.ok(buyRes.inventorySlots?.some((s) => s.item === 'hunting_spear' && s.quantity === 1));

  // 2. Client Workbench Gate + Server Atomic Craft of hunting_spear (24 wood + 16 stone + 10 fiber = 50)
  const craftingSys = new CraftingSystem();
  const spearRecipe = craftingSys.recipes.find((r) => r.id === 'craft_hunting_spear')!;
  const crafterClientInv = new InventorySystem(MAX_INVENTORY_SLOTS, 50);
  crafterClientInv.deserialize({
    coins: 50,
    slots: [
      { item: 'axe_basic', quantity: 1 },
      { item: 'wood', quantity: 24 },
      { item: 'stone', quantity: 16 },
      { item: 'fiber', quantity: 10 },
    ],
  });
  const noBenchCheck = craftingSys.canCraft(spearRecipe, crafterClientInv, false, false);
  assert.equal(noBenchCheck.can, false, 'Client canCraft must reject spear away from workbench');
  const nearBenchCheck = craftingSys.canCraft(spearRecipe, crafterClientInv, true, false);
  assert.equal(nearBenchCheck.can, true, 'Client canCraft must allow spear near workbench with 50 materials');

  ledger.seedAuthoritativeGold(uidCrafter, 50, true);
  ledger.seedAuthoritativeInventory(
    uidCrafter,
    [
      { item: 'axe_basic', quantity: 1 },
      { item: 'wood', quantity: 24 },
      { item: 'stone', quantity: 16 },
      { item: 'fiber', quantity: 10 },
    ],
    true
  );

  const craftRes = await ledger.craftRecipeAtomic({
    uid: uidCrafter,
    recipeId: 'craft_hunting_spear',
  });
  assert.equal(craftRes.ok, true, 'Server must craft hunting_spear atomically with 50 materials');
  assert.ok(craftRes.inventorySlots?.some((s) => s.item === 'hunting_spear' && s.quantity === 1));
  assert.equal(craftRes.inventorySlots?.some((s) => s.item === 'wood'), false);
  assert.equal(craftRes.inventorySlots?.some((s) => s.item === 'stone'), false);
  assert.equal(craftRes.inventorySlots?.some((s) => s.item === 'fiber'), false);

  // 3. Server-authoritative Crocodile combat validates real spear ownership
  const mapSystem = new MapSystem();
  const resourceSystem = new ResourceSystem();
  resourceSystem.generateResources(mapSystem);
  const wildlife = new WildlifeAuthority(mapSystem, resourceSystem.nodes);
  const crocs = wildlife.getWildlifeSnapshot().filter((w) => w.kind === 'crocodile');
  assert.ok(crocs.length >= 2, 'Multiple crocodile spawns must exist');

  const crocA = crocs[0];
  const crocB = crocs[1];

  // Spoofing weaponItemId without owning spear in server inventory fails full damage
  const spoofAttempt = wildlife.processAttack({
    uid: 'uid_no_spear',
    wildlifeId: crocA.id,
    weaponItemId: 'hunting_spear',
    playerX: crocA.tileX,
    playerY: crocA.tileY,
    inventorySlots: [{ item: 'axe_basic', quantity: 1 }],
    nowMs: 10_000,
  });
  assert.equal(spoofAttempt.ok, true);
  assert.equal(spoofAttempt.damage, 5);
  assert.equal(spoofAttempt.resisted, true);

  // Bought spear also passes server combat validation
  const buyerInv = ledger.getPlayerInventory(uidBuyer);
  const boughtHit = wildlife.processAttack({
    uid: uidBuyer,
    wildlifeId: crocA.id,
    weaponItemId: 'hunting_spear',
    playerX: crocA.tileX,
    playerY: crocA.tileY,
    inventorySlots: buyerInv,
    nowMs: 11_000,
  });
  assert.equal(boughtHit.damage, 34);

  // Crafted spear kills crocodile in 3 hits (34 dmg each vs 100 maxHp)
  const crafterInv = ledger.getPlayerInventory(uidCrafter);
  const hit1 = wildlife.processAttack({
    uid: uidCrafter,
    wildlifeId: crocB.id,
    weaponItemId: 'hunting_spear',
    playerX: crocB.tileX,
    playerY: crocB.tileY,
    inventorySlots: crafterInv,
    nowMs: 12_000,
  });
  assert.equal(hit1.damage, 34);
  assert.equal(hit1.killed, false);

  const hit2 = wildlife.processAttack({
    uid: uidCrafter,
    wildlifeId: crocB.id,
    weaponItemId: 'hunting_spear',
    playerX: crocB.tileX,
    playerY: crocB.tileY,
    inventorySlots: crafterInv,
    nowMs: 13_000,
  });
  assert.equal(hit2.damage, 34);

  const hit3 = wildlife.processAttack({
    uid: uidCrafter,
    wildlifeId: crocB.id,
    weaponItemId: 'hunting_spear',
    playerX: crocB.tileX,
    playerY: crocB.tileY,
    inventorySlots: crafterInv,
    nowMs: 14_000,
  });
  assert.equal(hit3.damage, 34);
  assert.equal(hit3.killed, true);
  assert.equal(hit3.dropItem, 'crocodile_hide');
}

function testDoubledBagCapacityAndSaveCompatibility(): void {
  assert.equal(MAX_INVENTORY_SLOTS, 48, 'Server MAX_INVENTORY_SLOTS must be doubled to 48');
  assert.equal(MAX_STORAGE_BOX_SLOTS, 40, 'Storage chest capacity must stay untouched at 40');
  assert.equal(CURRENT_SAVE_VERSION, 2, 'CURRENT_SAVE_VERSION must remain 2');

  const clientInv = new InventorySystem();
  assert.equal(clientInv.maxSlots, 48, 'Client InventorySystem default maxSlots must be 48');

  // Fill 48 non-stackable slots (3 starter + 45 hunting_spear maxStack:1) -> 48 slots full
  const slots: InventorySlot[] = [
    { item: 'axe_basic', quantity: 1 },
    { item: 'pickaxe_basic', quantity: 1 },
    { item: 'scythe_basic', quantity: 1 },
  ];
  for (let i = 0; i < 45; i++) {
    assert.equal(addItemToSlots(slots, 'hunting_spear', 1, MAX_INVENTORY_SLOTS), true);
  }
  assert.equal(slots.length, 48);
  assert.equal(canFitInSlots(slots, 'hunting_spear', 1, MAX_INVENTORY_SLOTS), false);
  assert.equal(addItemToSlots(slots, 'rod_basic', 1, MAX_INVENTORY_SLOTS), false);

  // Backward-compatible hydration of existing 24-slot save keeps all items intact
  const legacy24: InventorySlot[] = [
    { item: 'axe_basic', quantity: 1 },
    { item: 'pickaxe_basic', quantity: 1 },
    { item: 'scythe_basic', quantity: 1 },
    { item: 'wood', quantity: 42 },
    { item: 'hunting_spear', quantity: 1 },
  ];
  clientInv.deserialize({ slots: legacy24, coins: 777 });
  assert.equal(clientInv.coins, 777);
  assert.equal(clientInv.getItemCount('wood'), 42);
  assert.equal(clientInv.getItemCount('hunting_spear'), 1);

  // Firestore save payload preserves hunting_spear currentTool cleanly
  const sanitized = validateAndSanitizeClientSaveBody({
    rawBody: {
      positionX: 30,
      positionY: 30,
      currentZone: 'Central Plaza (Main City)',
      gender: 'male',
      playerName: 'AungAung',
      equipment: {
        currentTool: 'hunting_spear',
        facingDirection: 'down',
      },
      placedBuildings: [],
      tutorialCompleted: true,
      discoveredZones: ['main_city'],
    },
    verifiedUid: 'uid_save_check',
    authoritativeEconomy: {
      gold: 777,
      inventorySlots: legacy24,
      ownedClothing: [],
    },
    farmPlotOwners: {},
  });
  assert.equal(sanitized.ok, true);
  if (sanitized.ok) {
    assert.equal(sanitized.sanitized.equipment.currentTool, 'hunting_spear');
  }

  // SaveSystem migration keeps partner optional & null-safe
  const migrated = SaveSystem.migrateGameState({
    version: 2,
    lastSaved: Date.now(),
    player: {
      name: 'MyaMya',
      gender: 'female',
      skinTone: '#f59e0b',
      hairColor: '#78350f',
      clothesColor: '#10b981',
      coins: 120,
      currentTool: 'hunting_spear',
    },
    position: { tileX: 30, tileY: 30 },
    inventory: { slots: legacy24, coins: 120 },
    buildings: [],
  });
  assert.equal(migrated.player.partner ?? null, null, 'Existing players must never be auto-paired');
  assert.equal(migrated.inventory.coins, 120);
}

function testPartnerSystemFoundation(): void {
  const empty = PartnerSystem.createEmptyState();
  assert.equal(empty.status, 'none');
  assert.equal(empty.partner, null);
  assert.equal(PartnerSystem.normalizePartnerState(undefined), null);

  // Reject unauthenticated, unverified, and self-invite
  const noAuth = PartnerSystem.validatePartnerAction({
    actorUid: '',
    targetUid: 'uid_b',
    action: 'invite',
    currentState: empty,
    serverVerified: true,
  });
  assert.equal(noAuth.ok, false);

  const clientOnly = PartnerSystem.validatePartnerAction({
    actorUid: 'uid_a',
    targetUid: 'uid_b',
    action: 'invite',
    currentState: empty,
    serverVerified: false,
  });
  assert.equal(clientOnly.ok, false);

  const selfInvite = PartnerSystem.validatePartnerAction({
    actorUid: 'uid_a',
    targetUid: 'uid_a',
    action: 'invite',
    currentState: empty,
    serverVerified: true,
  });
  assert.equal(selfInvite.ok, false);

  const validInvite = PartnerSystem.validatePartnerAction({
    actorUid: 'uid_a',
    targetUid: 'uid_b',
    action: 'invite',
    currentState: empty,
    serverVerified: true,
  });
  assert.equal(validInvite.ok, true);
}

async function run(): Promise<void> {
  testCrocodileWeaponCatalogAndDirectory();
  await testShopBuyCraftAndCombatValidation();
  testDoubledBagCapacityAndSaveCompatibility();
  testPartnerSystemFoundation();
  console.log('ALL STEP 62 VERIFICATION TESTS PASSED');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
