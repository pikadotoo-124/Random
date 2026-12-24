/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getVisibleBuildMenuSpecs,
  MODULAR_BUILDING_CATALOG,
} from '../../src/game/data/BuildingCatalog';
import { CRAFTING_RECIPES, ITEMS, MERCHANT_CATALOG } from '../../src/game/constants';
import {
  getAuthoritativeFootprint,
  VALID_BUILDING_TYPES,
  validateServerOrClientBuild,
} from '../../src/game/systems/LandOwnershipSystem';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { HOMESTEAD_PARCELS } from '../../src/game/data/HomesteadParcels';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import {
  CAT_BREEDS,
  DOG_BREEDS,
  PET_FOOD_CATALOG,
} from '../../src/game/data/PetCatalog';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import { PetService } from '../pets/petService';
import type { HouseInteriorRecord, InventorySlot, PlacedBuilding } from '../../src/game/types';

async function run() {
  console.log('=== Step 95.1: Pet System Bug Fix & Premium Visual Quality Verification ===');

  // 1. Save Version 2 untouched
  assert.equal(CURRENT_SAVE_VERSION, 2);
  console.log('✓ Test 1: Save Version 2 intact');

  // 2. Dog House & Cat House inside Build Menu -> houses (Buildings / Homes) with craft recipes
  const housesSpecs = getVisibleBuildMenuSpecs('houses');
  assert.ok(housesSpecs.some((s) => s.type === 'dog_house'), 'dog_house must be in houses category');
  assert.ok(housesSpecs.some((s) => s.type === 'cat_house'), 'cat_house must be in houses category');
  assert.equal(MODULAR_BUILDING_CATALOG.dog_house.recipeId, 'craft_dog_house');
  assert.equal(MODULAR_BUILDING_CATALOG.cat_house.recipeId, 'craft_cat_house');
  assert.ok(CRAFTING_RECIPES.some((r) => r.id === 'craft_dog_house' && r.resultItem === 'dog_house'));
  assert.ok(CRAFTING_RECIPES.some((r) => r.id === 'craft_cat_house' && r.resultItem === 'cat_house'));
  assert.ok(ITEMS.dog_house && ITEMS.cat_house);
  assert.ok(
    MERCHANT_CATALOG.some((c) => c.id === 'dog_house' && c.category === 'building_materials' && c.price === 800)
  );
  assert.ok(
    MERCHANT_CATALOG.some((c) => c.id === 'cat_house' && c.category === 'building_materials' && c.price === 800)
  );
  console.log('✓ Test 2: Dog House & Cat House properly registered in Build Menu (houses), Recipes & Shop');

  // 3. Root-cause fix verified: VALID_BUILDING_TYPES includes dog_house & cat_house
  assert.ok(VALID_BUILDING_TYPES.has('dog_house'), 'dog_house MUST be in VALID_BUILDING_TYPES');
  assert.ok(VALID_BUILDING_TYPES.has('cat_house'), 'cat_house MUST be in VALID_BUILDING_TYPES');
  assert.deepEqual(getAuthoritativeFootprint('dog_house'), { width: 1, height: 1 });
  assert.deepEqual(getAuthoritativeFootprint('cat_house'), { width: 1, height: 1 });

  const mapSys = new MapSystem();
  const sampleParcel = HOMESTEAD_PARCELS[0];
  let testTx = sampleParcel.bounds.minX + 2;
  let testTy = sampleParcel.bounds.minY + 2;
  for (let y = sampleParcel.bounds.minY + 1; y <= sampleParcel.bounds.maxY - 1; y++) {
    let found = false;
    for (let x = sampleParcel.bounds.minX + 1; x <= sampleParcel.bounds.maxX - 3; x++) {
      if (mapSys.isWalkable(x, y) && mapSys.isWalkable(x + 2, y)) {
        testTx = x;
        testTy = y;
        found = true;
        break;
      }
    }
    if (found) break;
  }
  const landParcelsMock = {
    [sampleParcel.id]: {
      parcelId: sampleParcel.id,
      ownerId: 'alice',
      ownerName: 'Alice',
      purchasedAt: Date.now(),
      pricePaid: 500,
      grantedReason: 'purchased' as const,
    },
  };

  const placementDog = validateServerOrClientBuild(
    [],
    { id: 'b_dog_1', type: 'dog_house', tileX: testTx, tileY: testTy },
    'alice',
    mapSys,
    { landParcels: landParcelsMock }
  );
  assert.equal(placementDog.allowed, true, `dog_house placement must pass server validation (got ${placementDog.reason})`);

  const placementCat = validateServerOrClientBuild(
    [],
    { id: 'b_cat_1', type: 'cat_house', tileX: testTx + 2, tileY: testTy },
    'alice',
    mapSys,
    { landParcels: landParcelsMock }
  );
  assert.equal(placementCat.allowed, true, `cat_house placement must pass server validation (got ${placementCat.reason})`);
  console.log('✓ Test 3: Server/Save V2 VALID_BUILDING_TYPES & validateServerOrClientBuild pass for dog_house & cat_house');

  // 4. Exterior cat_house purchase + safe world-scope disconnect return (AND backward compat with furn_cat_bed)
  const ledger = new FarmPlotServerLedger();
  const invAlice: InventorySlot[] = Array(48).fill(null);
  const invBob: InventorySlot[] = Array(48).fill(null);
  ledger.hydrateFromStorage(
    {},
    { alice: 120000, bob: 120000 },
    { alice: invAlice, bob: invBob }
  );
  const petService = new PetService();

  const aliceCatHouse: PlacedBuilding = {
    id: 'b_cat_alice_1',
    type: 'cat_house',
    tileX: 50,
    tileY: 48,
    width: 1,
    height: 1,
    placedBy: 'Alice',
    ownerId: 'alice',
    createdAt: Date.now(),
  };

  // Alice buys a Bengal using exterior cat_house (NO interior furn_cat_bed needed!)
  const buyCatExterior = await petService.buyPetAtomic({
    txId: 'tx_cat_ext_1',
    buyerUid: 'alice',
    buyerName: 'Alice',
    breedId: 'bengal',
    customName: 'Leopard',
    placedBuildings: [aliceCatHouse],
    houseInteriors: {},
    farmLedger: ledger,
    persist: async () => {},
  });
  assert.equal(buyCatExterior.ok, true, `buy cat with exterior cat_house failed: ${buyCatExterior.message}`);
  assert.equal(buyCatExterior.petState!.locationScope, 'world');
  assert.equal(buyCatExterior.assignment!.furnitureType, 'cat_house');
  assert.equal(buyCatExterior.petState!.mode, 'roam_outdoor');

  // Carry & disconnect -> must safely settle to 'world' right at cat_house door!
  const catId = buyCatExterior.pet!.petId;
  assert.equal(petService.setPetCarry({ actorUid: 'alice', petId: catId, carry: true }).ok, true);
  petService.onPlayerDisconnect('alice');
  assert.equal(petService.getPetState(catId)!.locationScope, 'world');
  assert.equal(petService.getPetState(catId)!.mode, 'roam_outdoor');
  assert.equal(petService.getPetState(catId)!.tileX, 50);
  assert.equal(petService.getPetState(catId)!.tileY, 49);

  // Bob buys a Persian using interior furn_cat_bed (backward compatibility!)
  const bobInterior: HouseInteriorRecord = {
    houseId: 'house_bob_1',
    houseType: 'house_small',
    ownerId: 'bob',
    ownerName: 'Bob',
    visitorPrivacy: 'everyone',
    furniture: [
      {
        id: 'furn_cat_bed_bob_1',
        type: 'furn_cat_bed',
        tileX: 2,
        tileY: 3,
        width: 1,
        height: 1,
        placedAt: Date.now(),
        placedBy: 'Bob',
      } as any,
    ],
    updatedAt: Date.now(),
  };
  const buyCatInterior = await petService.buyPetAtomic({
    txId: 'tx_cat_int_bob',
    buyerUid: 'bob',
    buyerName: 'Bob',
    breedId: 'persian',
    customName: 'Cloud',
    placedBuildings: [],
    houseInteriors: { [bobInterior.houseId]: bobInterior },
    farmLedger: ledger,
    persist: async () => {},
  });
  assert.equal(buyCatInterior.ok, true);
  assert.equal(buyCatInterior.petState!.locationScope, 'interior');
  assert.equal(buyCatInterior.assignment!.furnitureType, 'furn_cat_bed');
  console.log('✓ Test 4: Exterior cat_house & interior furn_cat_bed both work with safe world/interior scoping');

  // 5. Price & Catalog preservation check
  assert.deepEqual(DOG_BREEDS.map((b) => b.priceGold), [5000, 12000, 22000, 32000, 45000]);
  assert.deepEqual(CAT_BREEDS.map((b) => b.priceGold), [5000, 12000, 22000, 32000, 45000]);
  assert.equal(PET_FOOD_CATALOG.length, 6);
  console.log('✓ Test 5: Existing Pet & Food prices preserved verbatim');

  // 6. Source verification: 6-frame distinct artwork, obj_cat_house, BuildMenuModal feedback guard & compact UI
  const petTexSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/game/textures/PetTextures.ts'), 'utf8');
  assert.ok(petTexSrc.includes('obj_cat_house'), 'PetTextures must generate obj_cat_house');
  assert.ok(petTexSrc.includes('const frames = 6'), 'PetTextures must register 6 distinct frames per breed');
  assert.ok(petTexSrc.includes('drawUniqueEars') && petTexSrc.includes('drawBreedTail') && petTexSrc.includes('drawBreedHead'));
  assert.ok(petTexSrc.includes('drawTierEffects'), 'PetTextures must include subtle tier visual effects');

  const worldSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/game/scenes/WorldScene.ts'), 'utf8');
  assert.ok(worldSrc.includes("case 'cat_house'"), 'WorldScene must resolve obj_cat_house');

  const buildMenuSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/BuildMenuModal.tsx'), 'utf8');
  assert.ok(buildMenuSrc.includes('ပစ္စည်းမလုံလောက်သေးပါ'), 'BuildMenuModal must show explicit feedback instead of silent fail');

  const shopModalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/PetShopModal.tsx'), 'utf8');
  assert.ok(shopModalSrc.includes('POSE_OPTIONS') && shopModalSrc.includes('TIER_META'));
  console.log('✓ Test 6: 6-frame unique breed artwork, obj_cat_house, BuildMenu guard & compact UI verified');

  console.log('\n🎉 ALL STEP 95.1 VERIFICATION CHECKS PASSED (6/6)!');
}

run().catch((err) => {
  console.error('❌ Step 95.1 verification failed:', err);
  process.exit(1);
});
