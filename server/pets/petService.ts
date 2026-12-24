/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'node:crypto';
import {
  getPetBreedDef,
  getPetFoodDef,
  isPetFoodForSpecies,
  MAX_CATS_PER_PLAYER,
  MAX_DOGS_PER_PLAYER,
  PET_HUNGRY_THRESHOLD,
  validatePetName,
} from '../../src/game/data/PetCatalog';
import type {
  HouseInteriorRecord,
  InventorySlot,
  ItemId,
  PetBehaviorMode,
  PetCareState,
  PetCareStateMap,
  PetFoodItemId,
  PetFurnitureAssignment,
  PetFurnitureAssignmentsMap,
  PetMotionState,
  PetSpecies,
  PetStatesMap,
  PlacedBuilding,
  PlayerPetRecord,
  PlayerPetsMap,
} from '../../src/game/types';
import type { EconomyPersistPayload, FarmPlotServerLedger } from '../farm/farmPlotService';

export interface PetBundleSnapshot {
  playerPets: PlayerPetsMap;
  petStates: PetStatesMap;
  petCareState: PetCareStateMap;
  petFurnitureAssignments: PetFurnitureAssignmentsMap;
}

export interface PetPurchaseResult {
  ok: boolean;
  txId?: string;
  code?: string;
  message: string;
  pet?: PlayerPetRecord;
  petState?: PetMotionState;
  careState?: PetCareState;
  assignment?: PetFurnitureAssignment;
  remainingGold?: number;
  deduplicated?: boolean;
}

export interface PetFoodPurchaseResult {
  ok: boolean;
  txId?: string;
  code?: string;
  message: string;
  itemId?: PetFoodItemId;
  quantity?: number;
  totalCost?: number;
  remainingGold?: number;
  inventorySlots?: InventorySlot[];
  deduplicated?: boolean;
}

export interface PetActionResult {
  ok: boolean;
  txId?: string;
  code?: string;
  message: string;
  pet?: PlayerPetRecord;
  petState?: PetMotionState;
  careState?: PetCareState;
  inventorySlots?: InventorySlot[];
  deduplicated?: boolean;
}

const MAX_TX_CACHE = 400;
const HUNGER_DECAY_PER_HOUR = 4; // gentle cozy pace; pets NEVER die
const PET_PLAY_COOLDOWN_MS = 2500;

function makePetId(species: PetSpecies): string {
  return `pet_${species}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

export class PetService {
  private pets = new Map<string, PlayerPetRecord>();
  private states = new Map<string, PetMotionState>();
  private care = new Map<string, PetCareState>();
  private assignments = new Map<string, PetFurnitureAssignment>();
  private inFlightUsers = new Set<string>();
  private processedTx = new Map<string, unknown>();

  private rememberTx(txId: string, result: unknown): void {
    if (!txId) return;
    if (this.processedTx.size >= MAX_TX_CACHE) {
      const oldestKey = this.processedTx.keys().next().value;
      if (oldestKey) this.processedTx.delete(oldestKey);
    }
    this.processedTx.set(txId, result);
  }

  public hydrateFromStorage(raw: {
    playerPets?: unknown;
    petStates?: unknown;
    petCareState?: unknown;
    petFurnitureAssignments?: unknown;
  }): void {
    this.pets.clear();
    this.states.clear();
    this.care.clear();
    this.assignments.clear();

    if (raw.playerPets && typeof raw.playerPets === 'object' && !Array.isArray(raw.playerPets)) {
      for (const [id, val] of Object.entries(raw.playerPets as Record<string, unknown>)) {
        if (!val || typeof val !== 'object') continue;
        const r = val as PlayerPetRecord;
        if (!r.petId || !r.ownerId || !getPetBreedDef(r.breedId)) continue;
        this.pets.set(id, { ...r });
      }
    }
    if (raw.petStates && typeof raw.petStates === 'object' && !Array.isArray(raw.petStates)) {
      for (const [id, val] of Object.entries(raw.petStates as Record<string, unknown>)) {
        if (!val || typeof val !== 'object') continue;
        const s = val as PetMotionState;
        if (!this.pets.has(id)) continue;
        // On reboot, never leave a pet stuck in carried state
        this.states.set(id, {
          ...s,
          mode: s.mode === 'carried' ? 'home' : s.mode,
          carriedByUid: null,
          tileX: s.mode === 'carried' ? s.homeTileX : s.tileX,
          tileY: s.mode === 'carried' ? s.homeTileY : s.tileY,
        });
      }
    }
    if (raw.petCareState && typeof raw.petCareState === 'object' && !Array.isArray(raw.petCareState)) {
      for (const [id, val] of Object.entries(raw.petCareState as Record<string, unknown>)) {
        if (!val || typeof val !== 'object' || !this.pets.has(id)) continue;
        const c = val as PetCareState;
        this.care.set(id, {
          ...c,
          hunger: Math.max(0, Math.min(100, Number.isFinite(c.hunger) ? c.hunger : 80)),
          happiness: Math.max(0, Math.min(100, Number.isFinite(c.happiness) ? c.happiness : 80)),
        });
      }
    }
    if (
      raw.petFurnitureAssignments &&
      typeof raw.petFurnitureAssignments === 'object' &&
      !Array.isArray(raw.petFurnitureAssignments)
    ) {
      for (const [fId, val] of Object.entries(raw.petFurnitureAssignments as Record<string, unknown>)) {
        if (!val || typeof val !== 'object') continue;
        const a = val as PetFurnitureAssignment;
        if (!a.furnitureId || !a.petId || !this.pets.has(a.petId)) continue;
        this.assignments.set(fId, { ...a });
      }
    }
  }

  public serializePets(): PlayerPetsMap {
    const out: PlayerPetsMap = {};
    for (const [k, v] of this.pets.entries()) out[k] = { ...v };
    return out;
  }

  public serializeStates(): PetStatesMap {
    const out: PetStatesMap = {};
    for (const [k, v] of this.states.entries()) out[k] = { ...v };
    return out;
  }

  public serializeCare(): PetCareStateMap {
    const out: PetCareStateMap = {};
    for (const [k, v] of this.care.entries()) out[k] = { ...v };
    return out;
  }

  public serializeAssignments(): PetFurnitureAssignmentsMap {
    const out: PetFurnitureAssignmentsMap = {};
    for (const [k, v] of this.assignments.entries()) out[k] = { ...v };
    return out;
  }

  public serializeBundle(): PetBundleSnapshot {
    return {
      playerPets: this.serializePets(),
      petStates: this.serializeStates(),
      petCareState: this.serializeCare(),
      petFurnitureAssignments: this.serializeAssignments(),
    };
  }

  public getPet(petId: string): PlayerPetRecord | undefined {
    const p = this.pets.get(petId);
    return p ? { ...p } : undefined;
  }

  public getPetState(petId: string): PetMotionState | undefined {
    const s = this.states.get(petId);
    return s ? { ...s } : undefined;
  }

  public getPetCare(petId: string): PetCareState | undefined {
    const c = this.care.get(petId);
    return c ? { ...c } : undefined;
  }

  public getPlayerPets(ownerId: string): PlayerPetRecord[] {
    const list: PlayerPetRecord[] = [];
    for (const p of this.pets.values()) {
      if (p.ownerId === ownerId) list.push({ ...p });
    }
    return list;
  }

  /**
   * Finds an unassigned Dog House owned by `ownerId` inside `placedBuildings`.
   */
  public findAvailableDogHouse(
    ownerId: string,
    placedBuildings: ReadonlyArray<PlacedBuilding>
  ): PlacedBuilding | null {
    for (const b of placedBuildings) {
      if (b.type !== 'dog_house') continue;
      if (b.ownerId !== ownerId) continue;
      if (this.assignments.has(b.id)) continue;
      return b;
    }
    return null;
  }

  /**
   * Finds an unassigned Cat Home — either an exterior `cat_house` building in `placedBuildings`
   * OR an interior `furn_cat_bed` owned by `ownerId` inside `houseInteriors`.
   */
  public findAvailableCatBed(
    ownerId: string,
    houseInteriors: Record<string, HouseInteriorRecord>,
    placedBuildings: ReadonlyArray<PlacedBuilding>
  ): {
    houseId?: string;
    furnitureId: string;
    furnitureType: 'cat_house' | 'furn_cat_bed';
    locationScope: 'world' | 'interior';
    tileX: number;
    tileY: number;
  } | null {
    // 1. Exterior buildable Cat House (`cat_house`)
    for (const b of placedBuildings) {
      if (b.type !== 'cat_house') continue;
      if (b.ownerId !== ownerId) continue;
      if (this.assignments.has(b.id)) continue;
      return {
        furnitureId: b.id,
        furnitureType: 'cat_house',
        locationScope: 'world',
        tileX: b.tileX,
        tileY: b.tileY + 1,
      };
    }

    // 2. Interior Cat Bed (`furn_cat_bed`) — backward compatible with Step 95
    const ownedHouseIds = new Set<string>();
    for (const b of placedBuildings) {
      if (b.ownerId === ownerId && (b.type === 'house_small' || b.type === 'house_medium' || b.type === 'house_large')) {
        ownedHouseIds.add(b.id);
      }
    }
    for (const [houseId, interior] of Object.entries(houseInteriors)) {
      if (interior.ownerId !== ownerId && !ownedHouseIds.has(houseId)) continue;
      for (const f of interior.furniture || []) {
        if (f.type !== 'furn_cat_bed') continue;
        if (this.assignments.has(f.id)) continue;
        return {
          houseId,
          furnitureId: f.id,
          furnitureType: 'furn_cat_bed',
          locationScope: 'interior',
          tileX: f.tileX,
          tileY: f.tileY,
        };
      }
    }
    return null;
  }

  /**
   * Atomic server-authoritative pet purchase with strict Dog House / Cat Bed ownership checks.
   */
  public async buyPetAtomic(params: {
    txId?: string;
    buyerUid: string;
    buyerName: string;
    breedId: string;
    customName?: string;
    placedBuildings: ReadonlyArray<PlacedBuilding>;
    houseInteriors: Record<string, HouseInteriorRecord>;
    farmLedger: FarmPlotServerLedger;
    persist?: (bundle: PetBundleSnapshot, goldBalances: Record<string, number>) => Promise<void>;
  }): Promise<PetPurchaseResult> {
    const buyerUid = typeof params.buyerUid === 'string' ? params.buyerUid.trim() : '';
    const txId = typeof params.txId === 'string' ? params.txId.trim() : '';
    if (!buyerUid) {
      return { ok: false, code: 'INVALID_PLAYER', message: 'ကစားသမားအတည်ပြုချက် မမှန်ကန်ပါ' };
    }
    if (txId && this.processedTx.has(txId)) {
      const prev = this.processedTx.get(txId) as PetPurchaseResult;
      return { ...prev, deduplicated: true };
    }
    if (this.inFlightUsers.has(buyerUid)) {
      return { ok: false, code: 'PURCHASE_IN_PROGRESS', message: 'ဝယ်ယူမှု လုပ်ဆောင်နေဆဲ ဖြစ်ပါသည်' };
    }

    const breed = getPetBreedDef(params.breedId);
    if (!breed) {
      return { ok: false, code: 'INVALID_BREED', message: 'မမှန်ကန်သော အိမ်မွေးတိရစ္ဆာန် အမျိုးအစား ဖြစ်ပါသည်' };
    }

    const rawName = (params.customName || breed.nameEn).trim();
    const nameCheck = validatePetName(rawName);
    if (!nameCheck.ok || !nameCheck.name) {
      return { ok: false, code: 'INVALID_NAME', message: nameCheck.reason || 'အမည် မမှန်ကန်ပါ' };
    }

    const ownedSameSpecies = this.getPlayerPets(buyerUid).filter((p) => p.species === breed.species);
    const limit = breed.species === 'dog' ? MAX_DOGS_PER_PLAYER : MAX_CATS_PER_PLAYER;
    if (ownedSameSpecies.length >= limit) {
      return {
        ok: false,
        code: 'PET_LIMIT_REACHED',
        message:
          breed.species === 'dog'
            ? `ယခုအဆင့်တွင် ခွေးအများဆုံး ${MAX_DOGS_PER_PLAYER} ကောင်သာ မွေးမြူနိုင်ပါသေးသည်`
            : `ယခုအဆင့်တွင် ကြောင်အများဆုံး ${MAX_CATS_PER_PLAYER} ကောင်သာ မွေးမြူနိုင်ပါသေးသည်`,
        remainingGold: params.farmLedger.getPlayerGold(buyerUid),
      };
    }

    let homeFurnitureId = '';
    let homeHouseId: string | undefined;
    let homeTileX = 0;
    let homeTileY = 0;

    if (breed.species === 'dog') {
      const dogHouse = this.findAvailableDogHouse(buyerUid, params.placedBuildings);
      if (!dogHouse) {
        return {
          ok: false,
          code: 'DOG_HOUSE_REQUIRED',
          message: 'ခွေးဝယ်ယူရန် Dog House အရင်ဆောက်ပါ။',
          remainingGold: params.farmLedger.getPlayerGold(buyerUid),
        };
      }
      homeFurnitureId = dogHouse.id;
      homeTileX = dogHouse.tileX;
      homeTileY = dogHouse.tileY + 1; // right in front of the Dog House door
    } else {
      const catHome = this.findAvailableCatBed(buyerUid, params.houseInteriors, params.placedBuildings);
      if (!catHome) {
        return {
          ok: false,
          code: 'CAT_BED_REQUIRED',
          message: 'ကြောင်ဝယ်ယူရန် ခြံထဲတွင် Cat House သို့မဟုတ် အိမ်ထဲတွင် Cat Bed အရင်ထားပါ။',
          remainingGold: params.farmLedger.getPlayerGold(buyerUid),
        };
      }
      homeFurnitureId = catHome.furnitureId;
      homeHouseId = catHome.houseId;
      homeTileX = catHome.tileX;
      homeTileY = catHome.tileY;
    }

    const catAssignment =
      breed.species === 'cat'
        ? this.findAvailableCatBed(buyerUid, params.houseInteriors, params.placedBuildings)
        : null;
    const resolvedLocationScope: 'world' | 'interior' =
      breed.species === 'dog' ? 'world' : catAssignment?.locationScope || 'interior';
    const resolvedFurnitureType: 'dog_house' | 'cat_house' | 'furn_cat_bed' =
      breed.species === 'dog' ? 'dog_house' : catAssignment?.furnitureType || 'furn_cat_bed';

    this.inFlightUsers.add(buyerUid);
    const now = Date.now();
    const petId = makePetId(breed.species);
    const pet: PlayerPetRecord = {
      petId,
      ownerId: buyerUid,
      ownerName: params.buyerName || 'Settler',
      species: breed.species,
      breedId: breed.id,
      name: nameCheck.name,
      coatVariant: Math.floor(Math.random() * 3),
      homeFurnitureId,
      ...(homeHouseId ? { homeHouseId } : {}),
      purchasedAt: now,
      purchasePriceGold: breed.priceGold,
    };
    const petState: PetMotionState = {
      petId,
      ownerId: buyerUid,
      locationScope: resolvedLocationScope,
      ...(homeHouseId ? { houseId: homeHouseId } : {}),
      tileX: homeTileX,
      tileY: homeTileY,
      homeTileX,
      homeTileY,
      facing: 'down',
      mode:
        breed.species === 'dog'
          ? 'home'
          : resolvedLocationScope === 'world'
          ? 'roam_outdoor'
          : 'roam_indoor',
      animation: 'happy',
      carriedByUid: null,
      updatedAt: now,
    };
    const careState: PetCareState = {
      petId,
      ownerId: buyerUid,
      hunger: 90,
      happiness: 90,
      lastFedAt: now,
      lastFedTier: null,
      lastPettedAt: 0,
      lastSparkleAt: now,
      updatedAt: now,
    };
    const assignment: PetFurnitureAssignment = {
      furnitureId: homeFurnitureId,
      furnitureType: resolvedFurnitureType,
      ...(homeHouseId ? { houseId: homeHouseId } : {}),
      ownerId: buyerUid,
      petId,
      assignedAt: now,
    };

    try {
      const txRes = await params.farmLedger.debitAuthoritativeGoldWithCommitAtomic({
        uid: buyerUid,
        amount: breed.priceGold,
        commitState: () => {
          this.pets.set(petId, pet);
          this.states.set(petId, petState);
          this.care.set(petId, careState);
          this.assignments.set(homeFurnitureId, assignment);
        },
        rollbackState: () => {
          this.pets.delete(petId);
          this.states.delete(petId);
          this.care.delete(petId);
          this.assignments.delete(homeFurnitureId);
        },
        persist: async (goldBalances) => {
          if (params.persist) {
            await params.persist(this.serializeBundle(), goldBalances);
          }
        },
      });

      if (!txRes.ok) {
        return {
          ok: false,
          txId,
          code: txRes.code || 'PURCHASE_FAILED',
          message: txRes.reason || 'ဝယ်ယူမှု မအောင်မြင်ပါ',
          remainingGold: txRes.balance,
        };
      }

      const okRes: PetPurchaseResult = {
        ok: true,
        txId,
        message: `${pet.name} (${breed.nameEn}) ကို အောင်မြင်စွာ ဝယ်ယူပြီးပါပြီ!`,
        pet: { ...pet },
        petState: { ...petState },
        careState: { ...careState },
        assignment: { ...assignment },
        remainingGold: txRes.balance,
      };
      this.rememberTx(txId, okRes);
      return okRes;
    } finally {
      this.inFlightUsers.delete(buyerUid);
    }
  }

  /**
   * Atomic server-authoritative Pet Food purchase (×1 / ×5 / ×10).
   * Strictly NEVER auto-feeds any pet.
   */
  public async buyPetFoodAtomic(params: {
    txId?: string;
    buyerUid: string;
    itemId: string;
    quantity: number;
    farmLedger: FarmPlotServerLedger;
    persist?: (economy: EconomyPersistPayload) => Promise<void>;
  }): Promise<PetFoodPurchaseResult> {
    const buyerUid = typeof params.buyerUid === 'string' ? params.buyerUid.trim() : '';
    const txId = typeof params.txId === 'string' ? params.txId.trim() : '';
    if (!buyerUid) {
      return { ok: false, code: 'INVALID_PLAYER', message: 'ကစားသမားအတည်ပြုချက် မမှန်ကန်ပါ' };
    }
    if (txId && this.processedTx.has(txId)) {
      const prev = this.processedTx.get(txId) as PetFoodPurchaseResult;
      return { ...prev, deduplicated: true };
    }
    const foodDef = getPetFoodDef(params.itemId);
    if (!foodDef) {
      return { ok: false, code: 'INVALID_FOOD', message: 'မမှန်ကန်သော အိမ်မွေးတိရစ္ဆာန်အစာ ဖြစ်ပါသည်' };
    }
    const allowedQty = [1, 5, 10];
    const qty = Math.floor(Number(params.quantity));
    if (!allowedQty.includes(qty)) {
      return { ok: false, code: 'INVALID_QUANTITY', message: '×1 / ×5 / ×10 သာ ရွေးချယ်ဝယ်ယူနိုင်ပါသည်' };
    }

    const res = await params.farmLedger.purchaseStackableItemAtomic({
      uid: buyerUid,
      itemId: foodDef.id as ItemId,
      quantity: qty,
      unitPrice: foodDef.priceGold,
      persist: params.persist,
    });

    if (!res.ok) {
      return {
        ok: false,
        txId,
        code: res.code,
        message: res.reason || 'အစာဝယ်ယူမှု မအောင်မြင်ပါ',
        remainingGold: res.balance,
        inventorySlots: res.inventorySlots,
      };
    }

    const okRes: PetFoodPurchaseResult = {
      ok: true,
      txId,
      message: `${foodDef.nameMy} ×${qty} ဝယ်ယူပြီးပါပြီ (Inventory ထဲသို့ ထည့်သွင်းပြီး)`,
      itemId: foodDef.id,
      quantity: qty,
      totalCost: foodDef.priceGold * qty,
      remainingGold: res.balance,
      inventorySlots: res.inventorySlots,
    };
    this.rememberTx(txId, okRes);
    return okRes;
  }

  /**
   * Owner-only, species-checked Pet Feeding (Inventory only, never deducts Gold).
   */
  public async feedPetAtomic(params: {
    txId?: string;
    actorUid: string;
    petId: string;
    foodItemId: string;
    farmLedger: FarmPlotServerLedger;
    persist?: (economy: EconomyPersistPayload, bundle: PetBundleSnapshot) => Promise<void>;
  }): Promise<PetActionResult> {
    const actorUid = params.actorUid?.trim() || '';
    const txId = params.txId?.trim() || '';
    if (txId && this.processedTx.has(txId)) {
      return { ...(this.processedTx.get(txId) as PetActionResult), deduplicated: true };
    }
    const pet = this.pets.get(params.petId);
    if (!pet) return { ok: false, code: 'PET_NOT_FOUND', message: 'အိမ်မွေးတိရစ္ဆာန် ရှာမတွေ့ပါ' };
    if (pet.ownerId !== actorUid) {
      return { ok: false, code: 'NOT_OWNER', message: 'အခြားကစားသမား၏ Pet ကို အစာကျွေးခွင့်မရှိပါ' };
    }
    const foodDef = getPetFoodDef(params.foodItemId);
    if (!foodDef || !isPetFoodForSpecies(foodDef.id, pet.species)) {
      return {
        ok: false,
        code: 'WRONG_SPECIES_FOOD',
        message:
          pet.species === 'dog'
            ? 'ခွေးလေးအတွက် ခွေးစာ (Dog Food) ကိုသာ ကျွေးနိုင်ပါသည်'
            : 'ကြောင်လေးအတွက် ကြောင်စာ (Cat Food) ကိုသာ ကျွေးနိုင်ပါသည်',
      };
    }

    const prevCare = this.care.get(pet.petId)!;
    const prevState = this.states.get(pet.petId)!;
    const now = Date.now();

    const txRes = await params.farmLedger.consumeInventoryItemsAtomic({
      uid: actorUid,
      items: [{ itemId: foodDef.id as ItemId, quantity: 1 }],
      commitState: () => {
        this.care.set(pet.petId, {
          ...prevCare,
          hunger: Math.min(100, prevCare.hunger + foodDef.hungerRestore),
          happiness: Math.min(100, prevCare.happiness + foodDef.happinessBonus),
          lastFedAt: now,
          lastFedTier: foodDef.tier,
          lastSparkleAt: foodDef.sparkleBurst ? now : prevCare.lastSparkleAt,
          updatedAt: now,
        });
        this.states.set(pet.petId, {
          ...prevState,
          animation: 'eat',
          updatedAt: now,
        });
      },
      rollbackState: () => {
        this.care.set(pet.petId, prevCare);
        this.states.set(pet.petId, prevState);
      },
      persist: async (economy) => {
        if (params.persist) {
          await params.persist(economy, this.serializeBundle());
        }
      },
    });

    if (!txRes.ok) {
      return {
        ok: false,
        txId,
        code: txRes.code || 'NO_FOOD',
        message:
          txRes.reason ||
          (pet.species === 'dog'
            ? 'ခွေးစာ မရှိပါ — Town Center Pet Shop တွင် ဝယ်ယူပါ'
            : 'ကြောင်စာ မရှိပါ — Town Center Pet Shop တွင် ဝယ်ယူပါ'),
        inventorySlots: txRes.inventorySlots,
      };
    }

    const okRes: PetActionResult = {
      ok: true,
      txId,
      message: `${pet.name} ကို ${foodDef.nameMy} ကျွေးပြီးပါပြီ!`,
      pet: { ...pet },
      petState: this.getPetState(pet.petId),
      careState: this.getPetCare(pet.petId),
      inventorySlots: txRes.inventorySlots,
    };
    this.rememberTx(txId, okRes);
    return okRes;
  }

  public renamePet(params: {
    actorUid: string;
    petId: string;
    newName: string;
  }): PetActionResult {
    const pet = this.pets.get(params.petId);
    if (!pet) return { ok: false, code: 'PET_NOT_FOUND', message: 'Pet ရှာမတွေ့ပါ' };
    if (pet.ownerId !== params.actorUid) {
      return { ok: false, code: 'NOT_OWNER', message: 'အခြားကစားသမား၏ Pet အမည်ကို ပြောင်းခွင့်မရှိပါ' };
    }
    const check = validatePetName(params.newName);
    if (!check.ok || !check.name) {
      return { ok: false, code: 'INVALID_NAME', message: check.reason || 'အမည် မမှန်ကန်ပါ' };
    }
    pet.name = check.name;
    this.pets.set(pet.petId, pet);
    return {
      ok: true,
      message: `အမည်ကို "${pet.name}" အဖြစ် ပြောင်းလဲပြီးပါပြီ`,
      pet: { ...pet },
      petState: this.getPetState(pet.petId),
      careState: this.getPetCare(pet.petId),
    };
  }

  public setPetMode(params: {
    actorUid: string;
    petId: string;
    mode: PetBehaviorMode;
    locationScope?: 'world' | 'interior';
    tileX?: number;
    tileY?: number;
  }): PetActionResult {
    const pet = this.pets.get(params.petId);
    const state = this.states.get(params.petId);
    if (!pet || !state) return { ok: false, code: 'PET_NOT_FOUND', message: 'Pet ရှာမတွေ့ပါ' };
    if (pet.ownerId !== params.actorUid) {
      return { ok: false, code: 'NOT_OWNER', message: 'အခြားကစားသမား၏ Pet ကို ထိန်းချုပ်ခွင့်မရှိပါ' };
    }
    if (state.carriedByUid && params.mode !== 'carried') {
      return { ok: false, code: 'PET_CARRIED', message: 'ချီထားစဉ် Mode ပြောင်း၍မရပါ — အရင်ပြန်ချပါ' };
    }

    const now = Date.now();
    if (params.mode === 'home') {
      const hasIndoorHome = Boolean(pet.homeHouseId);
      state.mode = pet.species === 'dog' ? 'home' : hasIndoorHome ? 'roam_indoor' : 'roam_outdoor';
      state.locationScope = pet.species === 'dog' || !hasIndoorHome ? 'world' : 'interior';
      state.houseId = pet.homeHouseId;
      state.tileX = state.homeTileX;
      state.tileY = state.homeTileY;
      state.animation = 'sit';
    } else if (params.mode === 'follow' && pet.species === 'dog') {
      state.mode = 'follow';
      state.locationScope = 'world';
      state.animation = 'happy';
    } else if (params.mode === 'roam_indoor' && pet.species === 'cat') {
      const hasIndoorHome = Boolean(pet.homeHouseId);
      if (!hasIndoorHome) {
        return {
          ok: false,
          code: 'NO_INDOOR_HOME',
          message: 'ဤကြောင်အတွက် အိမ်တွင်း Cat Bed မရှိပါ — ခြံထဲ Cat House သို့ ပြန်ပို့ပါ။',
        };
      }
      state.mode = 'roam_indoor';
      state.locationScope = 'interior';
      state.houseId = pet.homeHouseId;
      state.tileX = state.homeTileX;
      state.tileY = state.homeTileY;
      state.animation = 'walk';
    } else if (params.mode === 'roam_outdoor' && pet.species === 'cat') {
      state.mode = 'roam_outdoor';
      state.locationScope = 'world';
      if (Number.isFinite(params.tileX) && Number.isFinite(params.tileY)) {
        state.tileX = Number(params.tileX);
        state.tileY = Number(params.tileY);
      }
      state.animation = 'walk';
    } else {
      return { ok: false, code: 'INVALID_MODE', message: 'မမှန်ကန်သော Mode ဖြစ်ပါသည်' };
    }
    state.updatedAt = now;
    this.states.set(pet.petId, state);
    return {
      ok: true,
      message: `${pet.name} အခြေအနေ ပြောင်းလဲပြီးပါပြီ`,
      pet: { ...pet },
      petState: { ...state },
      careState: this.getPetCare(pet.petId),
    };
  }

  public setPetCarry(params: {
    actorUid: string;
    petId: string;
    carry: boolean;
    dropTileX?: number;
    dropTileY?: number;
    locationScope?: 'world' | 'interior';
  }): PetActionResult {
    const pet = this.pets.get(params.petId);
    const state = this.states.get(params.petId);
    if (!pet || !state) return { ok: false, code: 'PET_NOT_FOUND', message: 'Pet ရှာမတွေ့ပါ' };
    if (pet.ownerId !== params.actorUid) {
      return { ok: false, code: 'NOT_OWNER', message: 'အခြားကစားသမား၏ Pet ကို ချီယူခွင့်မရှိပါ' };
    }
    const now = Date.now();
    if (params.carry) {
      if (state.carriedByUid && state.carriedByUid !== params.actorUid) {
        return { ok: false, code: 'ALREADY_CARRIED', message: 'ဤ Pet ကို ချီထားပြီးသား ဖြစ်ပါသည်' };
      }
      state.carriedByUid = params.actorUid;
      state.mode = 'carried';
      state.animation = 'happy';
    } else {
      state.carriedByUid = null;
      state.mode = pet.species === 'dog' ? 'home' : params.locationScope === 'world' ? 'roam_outdoor' : 'roam_indoor';
      if (params.locationScope) state.locationScope = params.locationScope;
      if (Number.isFinite(params.dropTileX) && Number.isFinite(params.dropTileY)) {
        state.tileX = Number(params.dropTileX);
        state.tileY = Number(params.dropTileY);
      }
      state.animation = 'idle';
    }
    state.updatedAt = now;
    this.states.set(pet.petId, state);
    return {
      ok: true,
      message: params.carry ? `${pet.name} ကို ချီယူပြီးပါပြီ` : `${pet.name} ကို ပြန်ချပြီးပါပြီ`,
      pet: { ...pet },
      petState: { ...state },
      careState: this.getPetCare(pet.petId),
    };
  }

  public interactPetPlay(params: { actorUid: string; petId: string }): PetActionResult {
    const pet = this.pets.get(params.petId);
    const state = this.states.get(params.petId);
    const care = this.care.get(params.petId);
    if (!pet || !state || !care) return { ok: false, code: 'PET_NOT_FOUND', message: 'Pet ရှာမတွေ့ပါ' };
    if (pet.ownerId !== params.actorUid) {
      return { ok: false, code: 'NOT_OWNER', message: 'အခြားကစားသမား၏ Pet နှင့် ကစားခွင့်မရှိပါ' };
    }
    const now = Date.now();
    if (now - care.lastPettedAt < PET_PLAY_COOLDOWN_MS) {
      return {
        ok: true,
        message: `${pet.name} ပျော်ရွှင်နေပါတယ်!`,
        pet: { ...pet },
        petState: { ...state },
        careState: { ...care },
      };
    }
    care.happiness = Math.min(100, care.happiness + 6);
    care.lastPettedAt = now;
    care.lastSparkleAt = now;
    care.updatedAt = now;
    state.animation = 'happy';
    state.updatedAt = now;
    return {
      ok: true,
      message: `${pet.name} က ဝမ်းသာစွာ အမြီးလှုပ်ပြီး တုံ့ပြန်နေပါတယ်!`,
      pet: { ...pet },
      petState: { ...state },
      careState: { ...care },
    };
  }

  /**
   * Throttled position update from owner (client-side movement synced at low frequency).
   */
  public syncPetPosition(params: {
    actorUid: string;
    petId: string;
    tileX: number;
    tileY: number;
    facing?: 'down' | 'left' | 'right' | 'up';
    animation?: PetMotionState['animation'];
    locationScope?: 'world' | 'interior';
  }): PetMotionState | null {
    const pet = this.pets.get(params.petId);
    const state = this.states.get(params.petId);
    if (!pet || !state || pet.ownerId !== params.actorUid) return null;
    if (!Number.isFinite(params.tileX) || !Number.isFinite(params.tileY)) return null;
    // Clamp reasonable map range to prevent forged out-of-world teleport
    state.tileX = Math.max(-64, Math.min(120, params.tileX));
    state.tileY = Math.max(-68, Math.min(120, params.tileY));
    if (params.facing) state.facing = params.facing;
    if (params.animation) state.animation = params.animation;
    if (params.locationScope) state.locationScope = params.locationScope;
    state.updatedAt = Date.now();
    this.states.set(pet.petId, state);
    return { ...state };
  }

  /**
   * On logout/disconnect: safely settle pets at their Dog House / Cat Bed home (never lost!).
   */
  public onPlayerDisconnect(ownerId: string): PetMotionState[] {
    const updated: PetMotionState[] = [];
    const now = Date.now();
    for (const [petId, pet] of this.pets.entries()) {
      if (pet.ownerId !== ownerId) continue;
      const state = this.states.get(petId);
      if (!state) continue;
      if (state.mode === 'carried' || state.mode === 'follow' || state.mode === 'roam_outdoor') {
        const hasIndoorHome = Boolean(pet.homeHouseId);
        state.carriedByUid = null;
        state.mode = pet.species === 'dog' ? 'home' : hasIndoorHome ? 'roam_indoor' : 'roam_outdoor';
        state.locationScope = pet.species === 'dog' || !hasIndoorHome ? 'world' : 'interior';
        state.houseId = pet.homeHouseId;
        state.tileX = state.homeTileX;
        state.tileY = state.homeTileY;
        state.animation = 'sleep';
        state.updatedAt = now;
        this.states.set(petId, state);
        updated.push({ ...state });
      }
    }
    return updated;
  }

  /**
   * Gentle hunger progression tick (free-plan friendly; NO DEATH policy).
   */
  public tickHunger(now = Date.now()): { changed: boolean; hungryPetIds: string[] } {
    let changed = false;
    const hungryPetIds: string[] = [];
    for (const [petId, care] of this.care.entries()) {
      const elapsedHours = Math.max(0, (now - care.updatedAt) / 3600000);
      if (elapsedHours >= 0.05) {
        const decay = Math.floor(elapsedHours * HUNGER_DECAY_PER_HOUR);
        if (decay > 0) {
          care.hunger = Math.max(0, care.hunger - decay);
          care.updatedAt = now;
          changed = true;
        }
      }
      if (care.hunger < PET_HUNGRY_THRESHOLD) hungryPetIds.push(petId);
    }
    return { changed, hungryPetIds };
  }
}
