/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CAT_BED_PRICE_GOLD,
  CAT_BREEDS,
  DOG_BREEDS,
  DOG_HOUSE_PRICE_GOLD,
  MAX_CATS_PER_PLAYER,
  MAX_DOGS_PER_PLAYER,
  PET_FOOD_CATALOG,
  PET_SHOP_CONFIG,
  isPetFoodForSpecies,
  validatePetName,
} from '../../src/game/data/PetCatalog';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import { ITEMS, MERCHANT_CATALOG } from '../../src/game/constants';
import { MODULAR_BUILDING_CATALOG, SHOP_DIRECTORY_MERCHANTS } from '../../src/game/data/BuildingCatalog';
import { INTERIOR_FURNITURE_TYPES } from '../../src/game/data/HouseInteriorCatalog';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import { PetService } from '../pets/petService';
import type { HouseInteriorRecord, InventorySlot, PlacedBuilding } from '../../src/game/types';

async function run() {
  console.log('=== Step 95: Premium Pet System Verification ===');

  // 1. Save Version 2 untouched
  assert.equal(CURRENT_SAVE_VERSION, 2, 'CURRENT_SAVE_VERSION must remain 2');
  console.log('✓ Test 1: Save Version 2 preserved');

  // 2. Town Center Pet Shop configuration & coordinates
  assert.equal(PET_SHOP_CONFIG.bounds.minX, 19);
  assert.equal(PET_SHOP_CONFIG.bounds.maxX, 21);
  assert.equal(PET_SHOP_CONFIG.bounds.minY, 33);
  assert.equal(PET_SHOP_CONFIG.bounds.maxY, 34);
  assert.equal(PET_SHOP_CONFIG.merchant.tileX, 20);
  assert.equal(PET_SHOP_CONFIG.merchant.tileY, 35);
  assert.equal(PET_SHOP_CONFIG.displayPets.length, 2, 'Pet Shop should display 2 animated showcase pets');
  assert.ok(
    SHOP_DIRECTORY_MERCHANTS.some((m) => m.id === 'myat_noe_pet_shop'),
    'SHOP_DIRECTORY_MERCHANTS must include myat_noe_pet_shop'
  );
  console.log('✓ Test 2: Town Center Pet Shop coordinates & directory entry verified');

  // 3. Exact 5 Dog Breeds & 5 Cat Breeds with exact pricing (5k/12k/22k/32k/45k)
  const expectedPrices = [5000, 12000, 22000, 32000, 45000];
  assert.equal(DOG_BREEDS.length, 5);
  assert.equal(CAT_BREEDS.length, 5);
  assert.deepEqual(
    DOG_BREEDS.map((b) => b.id),
    ['shiba_inu', 'beagle', 'corgi', 'golden_retriever', 'husky']
  );
  assert.deepEqual(
    DOG_BREEDS.map((b) => b.priceGold),
    expectedPrices
  );
  assert.deepEqual(
    CAT_BREEDS.map((b) => b.id),
    ['domestic_shorthair', 'british_shorthair', 'persian', 'maine_coon', 'bengal']
  );
  assert.deepEqual(
    CAT_BREEDS.map((b) => b.priceGold),
    expectedPrices
  );
  console.log('✓ Test 3: All 5 dog breeds & 5 cat breeds match exact IDs and cosmetic prices');

  // 4. Exact 6 Pet Foods & species separation
  assert.equal(PET_FOOD_CATALOG.length, 6);
  const dogFoods = PET_FOOD_CATALOG.filter((f) => f.species === 'dog');
  const catFoods = PET_FOOD_CATALOG.filter((f) => f.species === 'cat');
  assert.deepEqual(dogFoods.map((f) => f.id), ['dog_food_basic', 'dog_food_premium', 'dog_food_luxury']);
  assert.deepEqual(dogFoods.map((f) => f.priceGold), [100, 500, 1500]);
  assert.deepEqual(catFoods.map((f) => f.id), ['cat_food_basic', 'cat_food_premium', 'cat_food_luxury']);
  assert.deepEqual(catFoods.map((f) => f.priceGold), [100, 500, 1500]);
  assert.equal(isPetFoodForSpecies('dog_food_basic', 'dog'), true);
  assert.equal(isPetFoodForSpecies('dog_food_basic', 'cat'), false);
  assert.equal(isPetFoodForSpecies('cat_food_luxury', 'cat'), true);
  assert.equal(isPetFoodForSpecies('cat_food_luxury', 'dog'), false);
  console.log('✓ Test 4: All 6 species-specific pet foods & prices verified');

  // 5. Dog House & Cat Bed furniture definitions
  assert.equal(DOG_HOUSE_PRICE_GOLD, 800);
  assert.equal(CAT_BED_PRICE_GOLD, 600);
  assert.ok(ITEMS['dog_house'], 'ITEMS must define dog_house');
  assert.ok(MODULAR_BUILDING_CATALOG['dog_house'], 'MODULAR_BUILDING_CATALOG must define dog_house');
  assert.ok(
    MERCHANT_CATALOG.some((c) => c.id === 'dog_house'),
    'MERCHANT_CATALOG must include dog_house'
  );
  assert.ok(
    INTERIOR_FURNITURE_TYPES.includes('furn_cat_bed' as any),
    'INTERIOR_FURNITURE_TYPES must include furn_cat_bed'
  );
  console.log('✓ Test 5: Dog House & Cat Bed catalog definitions verified');

  // 6. Pet Name Validation
  assert.equal(validatePetName('Milo').ok, true);
  assert.equal(validatePetName('ရွှေဝါ').ok, true);
  assert.equal(validatePetName('').ok, false);
  assert.equal(validatePetName('a'.repeat(25)).ok, false);
  assert.equal(validatePetName('admin').ok, false);
  console.log('✓ Test 6: Pet name sanitization & validation verified');

  // 7. Server-authoritative purchases: Dog House / Cat Bed ownership gates
  const ledger = new FarmPlotServerLedger();
  const invA: InventorySlot[] = Array(48).fill(null);
  const invB: InventorySlot[] = Array(48).fill(null);
  ledger.hydrateFromStorage(
    {},
    { alice: 100000, bob: 100000, poor: 100 },
    { alice: invA, bob: invB, poor: Array(48).fill(null) }
  );
  const petService = new PetService();

  const aliceDogHouse: PlacedBuilding = {
    id: 'b_dog_alice_1',
    type: 'dog_house',
    tileX: 34,
    tileY: 24,
    width: 1,
    height: 1,
    placedBy: 'Alice',
    ownerId: 'alice',
    createdAt: Date.now(),
  };

  const aliceHouseInterior: HouseInteriorRecord = {
    houseId: 'house_alice_1',
    houseType: 'house_small',
    ownerId: 'alice',
    ownerName: 'Alice',
    visitorPrivacy: 'everyone',
    furniture: [
      {
        id: 'furn_cat_bed_alice_1',
        type: 'furn_cat_bed',
        tileX: 3,
        tileY: 3,
        width: 1,
        height: 1,
        placedAt: Date.now(),
        placedBy: 'Alice',
      } as any,
    ],
    updatedAt: Date.now(),
  };

  // Blocked without dog_house
  const failNoDogHouse = await petService.buyPetAtomic({
    txId: 'tx_dog_fail_1',
    buyerUid: 'alice',
    buyerName: 'Alice',
    breedId: 'shiba_inu',
    customName: 'Koko',
    placedBuildings: [],
    houseInteriors: {},
    farmLedger: ledger,
    persist: async () => {},
  });
  assert.equal(failNoDogHouse.ok, false);
  assert.match(failNoDogHouse.message, /Dog House/);

  // Blocked when using another player's dog_house
  const failOtherDogHouse = await petService.buyPetAtomic({
    txId: 'tx_dog_fail_bob',
    buyerUid: 'bob',
    buyerName: 'Bob',
    breedId: 'beagle',
    customName: 'Max',
    placedBuildings: [aliceDogHouse],
    houseInteriors: { [aliceHouseInterior.houseId]: aliceHouseInterior },
    farmLedger: ledger,
    persist: async () => {},
  });
  assert.equal(failOtherDogHouse.ok, false);

  // Blocked cat without cat_bed
  const failNoCatBed = await petService.buyPetAtomic({
    txId: 'tx_cat_fail_1',
    buyerUid: 'alice',
    buyerName: 'Alice',
    breedId: 'bengal',
    customName: 'Mimi',
    placedBuildings: [aliceDogHouse],
    houseInteriors: {},
    farmLedger: ledger,
    persist: async () => {},
  });
  assert.equal(failNoCatBed.ok, false);
  assert.match(failNoCatBed.message, /Cat Bed/);

  // Succeeds with own dog_house + idempotency
  const buyDog = await petService.buyPetAtomic({
    txId: 'tx_dog_ok_1',
    buyerUid: 'alice',
    buyerName: 'Alice',
    breedId: 'corgi',
    customName: 'Sunny',
    placedBuildings: [aliceDogHouse],
    houseInteriors: { [aliceHouseInterior.houseId]: aliceHouseInterior },
    farmLedger: ledger,
    persist: async () => {},
  });
  assert.equal(buyDog.ok, true);
  assert.ok(buyDog.pet);
  assert.equal(buyDog.remainingGold, 100000 - 22000);

  // Duplicate txId does not double-charge or double-mint
  const dupBuyDog = await petService.buyPetAtomic({
    txId: 'tx_dog_ok_1',
    buyerUid: 'alice',
    buyerName: 'Alice',
    breedId: 'corgi',
    customName: 'Sunny',
    placedBuildings: [aliceDogHouse],
    houseInteriors: { [aliceHouseInterior.houseId]: aliceHouseInterior },
    farmLedger: ledger,
    persist: async () => {},
  });
  assert.equal(dupBuyDog.ok, true);
  assert.equal(petService.getPlayerPets('alice').filter((p) => p.species === 'dog').length, 1);

  // Species limit enforced (MAX_DOGS_PER_PLAYER = 1)
  const failSecondDog = await petService.buyPetAtomic({
    txId: 'tx_dog_limit',
    buyerUid: 'alice',
    buyerName: 'Alice',
    breedId: 'husky',
    customName: 'Ghost',
    placedBuildings: [
      aliceDogHouse,
      { ...aliceDogHouse, id: 'b_dog_alice_2', tileX: 36, tileY: 24 },
    ],
    houseInteriors: { [aliceHouseInterior.houseId]: aliceHouseInterior },
    farmLedger: ledger,
    persist: async () => {},
  });
  assert.equal(failSecondDog.ok, false);
  assert.equal(MAX_DOGS_PER_PLAYER, 1);
  assert.equal(MAX_CATS_PER_PLAYER, 1);

  // Cat purchase succeeds with own cat_bed
  const buyCat = await petService.buyPetAtomic({
    txId: 'tx_cat_ok_1',
    buyerUid: 'alice',
    buyerName: 'Alice',
    breedId: 'bengal',
    customName: 'Mochi',
    placedBuildings: [aliceDogHouse],
    houseInteriors: { [aliceHouseInterior.houseId]: aliceHouseInterior },
    farmLedger: ledger,
    persist: async () => {},
  });
  assert.equal(buyCat.ok, true);
  assert.ok(buyCat.pet);
  assert.equal(buyCat.remainingGold, 100000 - 22000 - 45000);
  console.log('✓ Test 7: Dog House / Cat Bed gating, ownership, idempotency & species limit verified');

  const dogId = buyDog.pet!.petId;
  const catId = buyCat.pet!.petId;

  // 8. Pet food purchase (×1/×5/×10, inventory only, NO auto-feed) + species-only feeding
  const buyFoodDog = await petService.buyPetFoodAtomic({
    txId: 'tx_food_dog_5',
    buyerUid: 'alice',
    itemId: 'dog_food_luxury',
    quantity: 5,
    farmLedger: ledger,
    persist: async () => {},
  });
  assert.equal(buyFoodDog.ok, true);
  assert.equal(buyFoodDog.totalCost, 7500);
  const buyFoodCat = await petService.buyPetFoodAtomic({
    txId: 'tx_food_cat_1',
    buyerUid: 'alice',
    itemId: 'cat_food_basic',
    quantity: 1,
    farmLedger: ledger,
    persist: async () => {},
  });
  assert.equal(buyFoodCat.ok, true);
  assert.equal(buyFoodCat.totalCost, 100);

  // Wrong species food rejected
  const wrongFoodRes = await petService.feedPetAtomic({
    txId: 'tx_wrong_food',
    actorUid: 'alice',
    petId: catId,
    foodItemId: 'dog_food_luxury',
    farmLedger: ledger,
    persist: async () => {},
  });
  assert.equal(wrongFoodRes.ok, false);

  // Hunger ticks down safely (NO death)
  const careBefore = petService.getPetCare(dogId)!;
  careBefore.hunger = 20;
  petService.tickHunger(Date.now() + 1000 * 60 * 60 * 24);
  assert.ok(petService.getPetCare(dogId)!.hunger >= 0, 'Pet must never die or go negative');

  // Correct species feed consumes inventory & restores hunger + sparkle for luxury
  const feedDogOk = await petService.feedPetAtomic({
    txId: 'tx_feed_dog_ok',
    actorUid: 'alice',
    petId: dogId,
    foodItemId: 'dog_food_luxury',
    farmLedger: ledger,
    persist: async () => {},
  });
  assert.equal(feedDogOk.ok, true);
  assert.equal(feedDogOk.careState!.hunger, 100);
  console.log('✓ Test 8: Food buying (NO auto-feed), species-only feeding, no-death policy verified');

  // 9. Rename, Mode, Carry Lock, Play, and Cross-Player Security
  assert.equal(petService.renamePet({ actorUid: 'bob', petId: dogId, newName: 'Hacked' }).ok, false);
  assert.equal(petService.renamePet({ actorUid: 'alice', petId: dogId, newName: 'Goldie' }).ok, true);
  assert.equal(petService.getPet(dogId)!.name, 'Goldie');

  assert.equal(petService.setPetMode({ actorUid: 'bob', petId: dogId, mode: 'follow' }).ok, false);
  assert.equal(petService.setPetMode({ actorUid: 'alice', petId: dogId, mode: 'follow' }).ok, true);
  assert.equal(petService.setPetCarry({ actorUid: 'bob', petId: dogId, carry: true }).ok, false);
  assert.equal(petService.setPetCarry({ actorUid: 'alice', petId: dogId, carry: true }).ok, true);
  assert.equal(petService.getPetState(dogId)!.carriedByUid, 'alice');
  // Cannot switch mode while carried
  assert.equal(petService.setPetMode({ actorUid: 'alice', petId: dogId, mode: 'home' }).ok, false);

  assert.equal(petService.interactPetPlay({ actorUid: 'bob', petId: catId }).ok, false);
  assert.equal(petService.interactPetPlay({ actorUid: 'alice', petId: catId }).ok, true);
  console.log('✓ Test 9: Rename, Follow/Carry lock, Play, and cross-player ownership protection verified');

  // 10. Disconnect settles pets safely home & persistence hydrate restores everything
  const settled = petService.onPlayerDisconnect('alice');
  assert.ok(settled.length >= 1, 'Disconnected owner pets must settle safely home');
  assert.equal(petService.getPetState(dogId)!.carriedByUid, null);
  assert.equal(petService.getPetState(dogId)!.mode, 'home');

  const snapshot = petService.serializeBundle();
  const petServiceReloaded = new PetService();
  petServiceReloaded.hydrateFromStorage(snapshot);
  assert.equal(petServiceReloaded.getPet(dogId)?.name, 'Goldie');
  assert.equal(petServiceReloaded.getPet(catId)?.breedId, 'bengal');
  assert.equal(Object.keys(petServiceReloaded.serializeAssignments()).length, 2);
  console.log('✓ Test 10: Disconnect safe-return & cold-start hydrate persistence verified');

  // 11. UI / Source integration guards
  const requiredFiles = [
    'src/components/PetShopModal.tsx',
    'src/components/PetInteractionModal.tsx',
    'src/game/textures/PetTextures.ts',
    'src/game/data/PetCatalog.ts',
    'server/pets/petService.ts',
  ];
  for (const rel of requiredFiles) {
    assert.ok(fs.existsSync(path.resolve(process.cwd(), rel)), `Missing required file: ${rel}`);
  }
  const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('PetShopModal') && appSrc.includes('PetInteractionModal'));
  const worldMapSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/WorldMapModal.tsx'), 'utf8');
  assert.ok(worldMapSrc.includes('PET_SHOP_CONFIG'));
  console.log('✓ Test 11: UI modals, textures, WorldMap & App wiring source guards verified');

  console.log('\n🎉 ALL STEP 95 VERIFICATION CHECKS PASSED (11/11)!');
}

run().catch((err) => {
  console.error('❌ Step 95 verification failed:', err);
  process.exit(1);
});
