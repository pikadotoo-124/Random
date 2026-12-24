/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CropHarvestItemId, CropSeedItemId, CropSpeciesId } from './farming/cropCatalog';

export type TileType = 'grass' | 'cobble' | 'water' | 'sand' | 'dirt' | 'wood_floor' | 'cliff' | 'farmland' | 'bridge';

export type ResourceType = 'tree' | 'rock' | 'bush' | 'animal' | 'lake_fish';

export type AnimalKind = 'rabbit' | 'deer';

export type MovementMode = 'WALK' | 'BICYCLE' | 'MOTORCYCLE' | 'MOUNT';

export type LampBuildingType =
  | 'lantern'
  | 'lamp_tall_wood'
  | 'lamp_rustic_farm'
  | 'lamp_garden'
  | 'lamp_stone_wood'
  | 'lamp_fence_small';

export type FenceGateBuildingType =
  | 'fence_gate'
  | 'fence_gate_tall'
  | 'fence_gate_double'
  | 'fence_gate_decorative'
  | 'fence_gate_heavy';

export type DecorativePathBuildingType =
  | 'path_dirt_natural'
  | 'path_stone_rustic'
  | 'path_wood_walkway';

export type HouseBuildingType = 'house_small' | 'house_medium' | 'house_large';

export type HouseInteriorPrivacy = 'owner_only' | 'everyone';

export type InteriorFurnitureType =
  | 'furn_bed_cozy'
  | 'furn_table_wood'
  | 'furn_chair_wood'
  | 'furn_sofa_cozy'
  | 'furn_bookshelf'
  | 'furn_fireplace'
  | 'furn_plant_potted'
  | 'furn_rug_warm'
  | 'furn_lamp_warm'
  | 'furn_cabinet_oak'
  | 'furn_cat_bed';

export type ItemId =
  | 'wood'
  | 'stone'
  | 'fiber'
  | 'meat'
  | 'fish'
  | 'cooked_meat'
  | 'grilled_fish'
  | 'boar_meat'
  | 'leopard_meat'
  | 'crocodile_hide'
  | 'night_mushroom'
  | 'axe_basic'
  | 'pickaxe_basic'
  | 'scythe_basic'
  | 'rod_basic'
  | 'hunting_spear'
  | 'fence_wood'
  | 'fence_gate'
  | 'fence_gate_tall'
  | 'fence_gate_double'
  | 'fence_gate_decorative'
  | 'fence_gate_heavy'
  | 'fence_gate_post'
  | 'fence_corner_post'
  | 'house_small'
  | 'house_medium'
  | 'house_large'
  | 'campfire'
  | 'storage_box'
  | LampBuildingType
  | 'decor_bench'
  | 'decor_stone_bench'
  | 'decor_wood_table'
  | 'decor_picnic_set'
  | 'decor_flower_pot'
  | 'decor_flowerbed'
  | 'decor_flower_stand'
  | 'decor_wildflower_patch'
  | 'decor_colorful_flowers'
  | 'decor_rose_bush'
  | 'decor_sunflower_cluster'
  | 'decor_lavender_patch'
  | 'decor_white_blossom'
  | 'decor_dense_flowers'
  | 'decor_wood_flower_pot'
  | 'decor_stone_flower_pot'
  | 'decor_ground_flower'
  | 'decor_tree_small'
  | 'decor_tree_blossom'
  | 'decor_bush_green'
  | 'decor_tree_fruit'
  | 'decor_tree_tall_pine'
  | 'decor_bush_round'
  | 'decor_wood_planter'
  | 'decor_stone_planter'
  | 'decor_flower_basket'
  | 'decor_stone_cluster'
  | 'decor_garden_post'
  | 'decor_hay_bale'
  | 'decor_farm_sign'
  | 'decor_water_barrel'
  | 'decor_produce_crates'
  | 'house_sign'
  | 'wooden_mailbox'
  | 'dog_house'
  | 'cat_house'
  | 'dog_food_basic'
  | 'dog_food_premium'
  | 'dog_food_luxury'
  | 'cat_food_basic'
  | 'cat_food_premium'
  | 'cat_food_luxury'
  | 'chicken_feed'
  | 'pig_feed'
  | 'cow_feed'
  | 'egg'
  | 'milk'
  | DecorativePathBuildingType
  | InteriorFurnitureType
  | CropSeedItemId
  | CropHarvestItemId;

export interface ItemDefinition {
  id: ItemId;
  name: string;
  category: 'tool' | 'resource' | 'food' | 'building' | 'seed' | 'crop';
  description: string;
  icon: string;
  sellPrice: number;
  buyPrice?: number;
  maxStack: number;
  isStarterTool?: boolean;
}

export interface InventorySlot {
  item: ItemId;
  quantity: number;
}

export type BuildingType =
  | 'house_small'
  | 'house_medium'
  | 'house_large'
  | 'fence_wood'
  | FenceGateBuildingType
  | 'fence_gate_post'
  | 'fence_corner_post'
  | 'campfire'
  | 'storage_box'
  | LampBuildingType
  | 'decor_bench'
  | 'decor_stone_bench'
  | 'decor_wood_table'
  | 'decor_picnic_set'
  | 'decor_flower_pot'
  | 'decor_flowerbed'
  | 'decor_flower_stand'
  | 'decor_wildflower_patch'
  | 'decor_colorful_flowers'
  | 'decor_rose_bush'
  | 'decor_sunflower_cluster'
  | 'decor_lavender_patch'
  | 'decor_white_blossom'
  | 'decor_dense_flowers'
  | 'decor_wood_flower_pot'
  | 'decor_stone_flower_pot'
  | 'decor_ground_flower'
  | 'decor_tree_small'
  | 'decor_tree_blossom'
  | 'decor_bush_green'
  | 'decor_tree_fruit'
  | 'decor_tree_tall_pine'
  | 'decor_bush_round'
  | 'decor_wood_planter'
  | 'decor_stone_planter'
  | 'decor_flower_basket'
  | 'decor_stone_cluster'
  | 'decor_garden_post'
  | 'decor_hay_bale'
  | 'decor_farm_sign'
  | 'decor_water_barrel'
  | 'decor_produce_crates'
  | 'house_sign'
  | 'wooden_mailbox'
  | 'dog_house'
  | 'cat_house'
  | DecorativePathBuildingType;

export type FenceRotation = 0 | 1 | 2 | 3;

export interface PlacedBuilding {
  id: string;
  type: BuildingType;
  tileX: number;
  tileY: number;
  width: number;
  height: number;
  rotation?: FenceRotation;
  isOpen?: boolean;
  attachedLampType?: LampBuildingType;
  ownerId?: string;
  placedBy: string;
  createdAt: number;
  storage?: InventorySlot[];
}

export interface PlacedInteriorFurniture {
  id: string;
  type: InteriorFurnitureType;
  tileX: number;
  tileY: number;
  rotation: FenceRotation;
  isStarter?: boolean;
}

export interface HouseInteriorRecord {
  houseId: string;
  houseType: HouseBuildingType;
  ownerId: string;
  ownerName: string;
  visitorPrivacy: HouseInteriorPrivacy;
  furniture: PlacedInteriorFurniture[];
  updatedAt: number;
}

export interface ResourceNode {
  id: string;
  type: ResourceType;
  animalKind?: AnimalKind;
  spriteVariant?: 'berry_bush' | 'tall_grass';
  rockVariant?: 0 | 1 | 2;
  tileX: number;
  tileY: number;
  currentHealth: number;
  maxHealth: number;
  yieldItem: ItemId;
  yieldAmount: number;
  gatherDurationMs: number;
  requiredTool?: ItemId;
  respawnTimeSeconds: number;
  depletedUntil?: number;
}

export interface AnimalSpeciesConfig {
  id: AnimalKind;
  label: string;
  textureKey: string;
  yieldItem: ItemId;
  futureMeatItem: string;
  scale: number;
  originY: number;
}

export interface FarmPlotDefinition {
  id: string;
  zoneId: 'farm_district';
  bounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  };
  gateTile?: {
    x: number;
    y: number;
    side: 'north' | 'south' | 'west' | 'east';
  };
  signTile?: {
    x: number;
    y: number;
  };
  tileCount: number;
  purchasePrice: number;
  purchasedByDefault: boolean;
  label: string;
}

export type ShopCategoryId = 'seeds' | 'building_materials' | 'decoration' | 'garden_plants' | 'tools_equipment';

export interface ShopCategoryDef {
  id: ShopCategoryId;
  label: string;
  shortLabel: string;
  icon: string;
}

export interface ShopCatalogEntry {
  id: ItemId;
  price: number;
  category: ShopCategoryId;
}

export type ActionToolKind = 'axe' | 'pickaxe' | 'scythe' | 'hunt' | 'spear';

export type SeasonId = 'summer' | 'rainy' | 'winter';
export type TimePhase = 'morning' | 'day' | 'evening' | 'night';
export type WeatherType = 'clear' | 'rain';

export interface WorldClockSnapshot {
  serverTimeMs: number;
  dayDurationMs: number;
  utcEpochDay: number;
  rainDayKey: string;
  isRainyDay: boolean;
  season: SeasonId;
  seasonLabelMy: string;
  hourFloat: number;
  hour: number;
  minute: number;
  dayNumber: number;
  phase: TimePhase;
  isNight: boolean;
  weather: WeatherType;
  rainIntensity: number;
}

export interface FarmPlotWaterStateRecord {
  plotId: string;
  wateredDayKey: string;
  wateredAt: number;
  source: 'rain' | 'manual';
  wateredByUid?: string;
}

export type FarmPlotWaterStateMap = Record<string, FarmPlotWaterStateRecord>;

export interface PlayerWaterStateSnapshot {
  units: number;
  maxUnits: number;
  ownedPlotsCount?: number;
}

export type CropGrowthStage = 0 | 1 | 2 | 3 | 4;

export interface PlantedCropTileState {
  key: string; // `${tx},${ty}`
  plotId: string;
  tx: number;
  ty: number;
  cropId: CropSpeciesId;
  ownerId: string;
  ownerName: string;
  plantedAtMs: number;
  plantedDayNumber: number;
  activeWateredDay: number | null;
  activeWateredAtMs: number | null;
  waterSource: 'manual' | 'rain' | null;
  lastWateredDayKey: string | null;
  creditedWaterDays: number;
  stage: CropGrowthStage;
  growthProgressRatio: number;
  wateredToday: boolean;
  readyToHarvest: boolean;
}

export type FarmCropTilesMap = Record<string, PlantedCropTileState>;

export type WildlifeKind = 'crocodile' | 'boar' | 'leopard';
export type WildlifeAreaId =
  | 'mirror_lake'
  | 'lower_forest_pond'
  | 'whispering_forest'
  | 'deep_forest_mountain';

export type WildlifeStateMode = 'patrol' | 'swim' | 'rest' | 'aggro' | 'flee' | 'dead';

export interface WildlifeStateSnapshot {
  id: string;
  kind: WildlifeKind;
  areaId: WildlifeAreaId;
  tileX: number;
  tileY: number;
  homeTileX: number;
  homeTileY: number;
  facing: 'left' | 'right';
  mode: WildlifeStateMode;
  hp: number;
  maxHp: number;
  alive: boolean;
  inWater: boolean;
  respawnAt?: number;
  aggroTargetUid?: string;
}

export interface NightMushroomNodeSnapshot {
  id: string;
  itemId: ItemId;
  tileX: number;
  tileY: number;
  active: boolean;
  respawnAt?: number;
}

export interface GuidanceRequirementItem {
  itemId: ItemId;
  name: string;
  icon: string;
  have: number;
  need: number;
}

export interface MerchantGuideInfo {
  active: boolean;
  title: string;
  subtitle: string;
  targetX: number;
  targetY: number;
  distanceTiles: number;
  directionLabelMy: string;
  angleDeg: number;
  kind?: 'merchant' | 'crafting' | 'fishing' | 'action';
  badgeIcon?: string;
  targetLabel?: string;
  requirements?: GuidanceRequirementItem[];
  suppressCompass?: boolean;
}

export interface CraftingRecipe {
  id: string;
  resultItem: ItemId;
  resultCount: number;
  ingredients: { item: ItemId; quantity: number }[];
  requiresWorkbench?: boolean;
  requiresCampfire?: boolean;
}

export type ClothingCategory =
  | 'suits'
  | 'hats'
  | 'shoes'
  | 'tshirts'
  | 'pants'
  | 'accessories';

export type ClothingEquipmentSlot =
  | 'suit'
  | 'hat'
  | 'shoes'
  | 'tshirt'
  | 'pants'
  | 'accessory';

export type ClothingApplicableGender = 'male' | 'female' | 'both';

export type ClothingItemId =
  | 'suit_noble_coat'
  | 'suit_rose_dress'
  | 'suit_emerald_blazer'
  | 'suit_sunflower_sundress'
  | 'suit_autumn_trench'
  | 'hat_straw_sun'
  | 'hat_plum_beret'
  | 'hat_moss_flatcap'
  | 'hat_cream_beanie'
  | 'hat_daisy_headband'
  | 'shoes_leather_boots'
  | 'shoes_sky_sneakers'
  | 'shoes_espresso_loafers'
  | 'shoes_ivory_maryjanes'
  | 'tshirt_coral_sunset'
  | 'tshirt_mint_breeze'
  | 'tshirt_cream_cardigan'
  | 'tshirt_indigo_workshirt'
  | 'tshirt_blossom_blouse'
  | 'pants_classic_denim'
  | 'pants_olive_chino'
  | 'pants_charcoal_slacks'
  | 'pants_khaki_shorts'
  | 'pants_pleated_skirt'
  | 'acc_crimson_scarf'
  | 'acc_satchel_bag'
  | 'acc_amber_backpack'
  | 'acc_floral_ribbon';

export interface ClothingCategoryDef {
  id: ClothingCategory;
  label: string;
  labelMy: string;
  equipmentSlot: ClothingEquipmentSlot;
  icon: string;
}

export interface ClothingItemDefinition {
  itemId: ClothingItemId | string;
  displayName: string;
  displayNameMy?: string;
  description?: string;
  category: ClothingCategory;
  applicableGender: ClothingApplicableGender;
  goldPrice: number;
  icon: string;
  spriteRef: string;
  equipmentSlot: ClothingEquipmentSlot;
}

export interface EquippedClothingState {
  suit?: string | null;
  hat?: string | null;
  shoes?: string | null;
  tshirt?: string | null;
  pants?: string | null;
  accessory?: string | null;
}

export type FacingDirection = 'down' | 'left' | 'right' | 'up';

export type PartnerRelationshipStatus = 'none' | 'pending_outgoing' | 'pending_incoming' | 'partnered';

export interface PartnerSummary {
  partnerUid: string;
  partnerName: string;
  partnerGender?: 'male' | 'female';
  pairedAt: number;
}

export interface PartnerPendingInvite {
  targetUid: string;
  targetName: string;
  sentAt: number;
}

export interface PartnerRelationshipState {
  status: PartnerRelationshipStatus;
  partner: PartnerSummary | null;
  pendingInvite?: PartnerPendingInvite | null;
}

export interface VoicePrivacySettings {
  allowIncomingCalls: boolean;
  hideActiveCallStatus: boolean;
}

export const DEFAULT_VOICE_PRIVACY_SETTINGS: VoicePrivacySettings = {
  allowIncomingCalls: true,
  hideActiveCallStatus: false,
};

export function normalizeVoicePrivacySettings(raw: unknown): VoicePrivacySettings {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    allowIncomingCalls: obj.allowIncomingCalls !== false,
    hideActiveCallStatus: obj.hideActiveCallStatus === true,
  };
}

export interface PlayerProfile {
  name: string;
  gender: 'male' | 'female';
  skinTone: string;
  hairColor: string;
  hairStyle?: string;
  faceShape?: string;
  clothesColor: string;
  coins: number;
  currentTool: ItemId | null;
  facingDirection?: FacingDirection;
  ownedClothing?: string[];
  equippedClothing?: EquippedClothingState;
  partner?: PartnerSummary | null;
  lastNameChangedAt?: number | null;
  ownedTitleIds?: string[];
  equippedTitleId?: string | null;
  ownedVehicleIds?: string[];
  ownedOtherAssetIds?: string[];
  voicePrivacy?: VoicePrivacySettings;
  level?: number;
  exp?: number;
}

export type CollectionCategoryId = 'homes' | 'vehicles' | 'other';
export type CollectionVehicleCategoryId = 'horse' | 'motorcycle' | 'bicycle';
export type FutureMovementMode = 'WALK' | 'MOUNT' | 'MOTORCYCLE' | 'BICYCLE';

export interface CollectionHomeItem {
  id: string;
  buildingType: HouseBuildingType;
  displayName: string;
  typeLabel: string;
  sizeLabel: string;
  icon: string;
  createdAt: number;
}

export interface CollectionVehicleSlot {
  id: string;
  categoryId: CollectionVehicleCategoryId;
  displayName: string;
  displayNameMy: string;
  icon: string;
  movementMode: Exclude<FutureMovementMode, 'WALK'>;
  owned: boolean;
}

export interface CollectionOtherAssetItem {
  id: string;
  displayName: string;
  displayNameMy: string;
  categoryLabel: string;
  icon: string;
  owned: boolean;
}

export interface PlayerCollectionsSnapshot {
  homes: CollectionHomeItem[];
  vehicles: CollectionVehicleSlot[];
  otherAssets: CollectionOtherAssetItem[];
}

export interface TitleDefinition {
  id: string;
  name: string;
  nameMy: string;
  description: string;
  icon: string;
}

export interface PlayerTitleState {
  ownedTitleIds: string[];
  equippedTitleId: string | null;
  equippedTitle: TitleDefinition | null;
}

export interface ProfilePostRecord {
  id: string;
  authorName: string;
  content: string;
  createdAt: number;
}

export interface ProfilePostSectionState {
  posts: ProfilePostRecord[];
  canPost: boolean;
  placeholderTitle: string;
  placeholderSubtitle: string;
}

/**
 * Strictly stripped public-only player profile DTO.
 * Never includes coins/gold, inventory, email, raw login credentials, stats, or coordinates.
 */
export interface PublicPlayerProfile {
  targetId: string;
  displayName: string;
  gender: 'male' | 'female';
  faceShape?: string;
  hairStyle?: string;
  hairColor?: string;
  skinTone?: string;
  level?: number;
  isOnline: boolean;
  isInVoiceCall?: boolean;
  acceptsVoiceCalls?: boolean;
  equippedClothing: EquippedClothingState;
  equippedTitle: TitleDefinition | null;
  collections: PlayerCollectionsSnapshot;
  postsState: ProfilePostSectionState;
}

export interface PlayerStats {
  health: number;
  stamina: number;
  totalGathered: number;
  totalCrafted: number;
  totalBuilt: number;
  totalSoldGold: number;
}

export interface FarmPlotOwnerRecord {
  plotId: string;
  ownerId: string;
  ownerName: string;
  purchasedAt: number;
  pricePaid: number;
}

export type FarmPlotOwnersMap = Record<string, FarmPlotOwnerRecord>;

export interface LandParcelDefinition {
  id: string;
  zoneId: 'building_area';
  label: string;
  tierLabel: string;
  bounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  };
  signTile: {
    x: number;
    y: number;
  };
  tileCount: number;
  purchasePrice: number;
}

export interface LandParcelOwnerRecord {
  parcelId: string;
  ownerId: string;
  ownerName: string;
  purchasedAt: number;
  pricePaid: number;
  grantedReason: 'purchased' | 'legacy_uid';
  legacyProtected?: boolean;
}

export type LandParcelsMap = Record<string, LandParcelOwnerRecord>;

export type RanchPlotType =
  | 'cow_pasture'
  | 'pig_pen'
  | 'chicken_coop'
  | 'ranch_house'
  | 'workshop_storage'
  | 'future_expansion';

export interface RanchPlotDefinition {
  id: string;
  zoneId: 'northern_ranch';
  plotType: RanchPlotType;
  plotTypeLabel: string;
  name: string;
  shortLabel: string;
  description: string;
  bounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  };
  cornerRoundness: number;
  entryTile: {
    x: number;
    y: number;
  };
  signTile: {
    x: number;
    y: number;
  };
  widthTiles: number;
  heightTiles: number;
  tileCount: number;
  purchasePrice: number;
  /** Future metadata linkage for Steps 87–90 (informational only in Step 86) */
  allowedFutureStructures: readonly string[];
  mapStrokeColor: string;
}

export interface RanchPlotOwnerRecord {
  plotId: string;
  plotType: RanchPlotType;
  ownerId: string;
  ownerName: string;
  purchasedAt: number;
  purchasePrice: number;
  status: 'owned';
  /** Future-ready optional linkage arrays (empty/undefined in Step 86; no livestock/buildings yet) */
  buildingIds?: string[];
  animalIds?: string[];
}

export type RanchPlotsMap = Record<string, RanchPlotOwnerRecord>;

// =========================================================================
// Step 87: Livestock Merchants, Animal Purchase & Ranch Economy Foundation
// =========================================================================

export type LivestockKind = 'chicken' | 'pig' | 'cow';

export type LivestockGrowthStage = 'baby' | 'juvenile' | 'adult';

export type LivestockGender = 'male' | 'female';

export type LivestockHealthStatus = 'healthy' | 'hungry' | 'resting';

export type LivestockSaleCategory = 'live_animal_sale' | 'meat_product_sale';

export type LivestockProductionPauseReason = 'growing' | 'no_structure' | 'unfed' | 'not_applicable' | 'sold' | null;

export interface RanchAnimalBreedingStatus {
  eligible: boolean;
  cooldownUntilDay: number;
  lastBredDay: number | null;
  totalOffspring: number;
  parentIds: string[];
}

export interface RanchAnimalProductionStatus {
  active: boolean;
  pausedReason: LivestockProductionPauseReason;
  storedProductCount: number;
  lastProducedDay: number | null;
}

export interface RanchAnimalRecord {
  animalId: string;
  animalType: LivestockKind;
  gender: LivestockGender;
  ownerId: string;
  ownerName: string;
  ranchPlotId: string;
  purchasePrice: number;
  purchasedAt: number;
  status: 'owned' | 'sold';
  growthStage: LivestockGrowthStage;
  ageGameDays: number;
  growthProgress: number; // 0..100
  isOffspring: boolean;
  breedingStatus: RanchAnimalBreedingStatus;
  productionStatus: RanchAnimalProductionStatus;
  healthStatus: LivestockHealthStatus;
  isFedToday: boolean;
  sold: boolean;
  soldCategory: LivestockSaleCategory | null;
  soldAt?: number | null;
  /** Step 88 optional linkage (backward-compatible with Step 87 records) */
  assignedBuildingId?: string | null;
  /** Step 89 optional care/growth/breeding fields (backward-compatible with Steps 87–88) */
  lastFedDay?: number | null;
  lastFedAt?: number | null;
  hungerLevel?: number; // 0 = fed/full, 1+ = missed game days (never dies)
  lastGrowthProcessedDay?: number | null;
  targetGrowthDays?: number;
  activeBreedingJobId?: string | null;
}

export type RanchAnimalsMap = Record<string, RanchAnimalRecord>;

// =========================================================================
// Step 89: Animal Feeding, Growth Progression & Breeding System
// =========================================================================

export type LivestockFeedItemId = 'chicken_feed' | 'pig_feed' | 'cow_feed';

export type RanchBreedingJobStatus = 'gestating' | 'waiting_capacity' | 'completed' | 'cancelled';

export interface RanchBreedingJobRecord {
  jobId: string;
  ownerId: string;
  ownerName: string;
  ranchPlotId: string;
  animalType: LivestockKind;
  offspringKind: 'chick' | 'piglet' | 'calf';
  offspringLabel: string;
  maleAnimalId: string;
  femaleAnimalId: string;
  startedAtMs: number;
  startedGameDay: number;
  dueGameDay: number;
  breedingCostPaid: number;
  status: RanchBreedingJobStatus;
  offspringAnimalId?: string | null;
  completedAtMs?: number | null;
  completedGameDay?: number | null;
}

export type RanchBreedingJobsMap = Record<string, RanchBreedingJobRecord>;

export interface RanchCareStateRecord {
  schemaVersion: 1;
  lastProcessedGameDay: number;
  updatedAt: number;
}

// =========================================================================
// Step 90: Animal Products, Collection, Storage, Selling & Economy Ledger
// =========================================================================

export type RanchProductItemId = 'egg' | 'milk';

export interface RanchBuildingProductStorageRecord {
  buildingId: string;
  ownerId: string;
  ranchPlotId: string;
  buildingType: 'chicken_coop' | 'cow_barn';
  productId: RanchProductItemId;
  pendingCount: number;
  capacity: number;
  lastProducedDay: number | null;
  totalProduced: number;
  totalCollected: number;
  updatedAt: number;
}

export type RanchProductStorageMap = Record<string, RanchBuildingProductStorageRecord>;

export type RanchEconomyTransactionType =
  | 'product_produced'
  | 'product_collected'
  | 'product_sale'
  | 'live_animal_sale'
  | 'feed_purchase'
  | 'animal_purchase';

export interface RanchEconomyTransactionRecord {
  txId: string;
  type: RanchEconomyTransactionType;
  ownerId: string;
  gameDay: number;
  timestampMs: number;
  productId?: RanchProductItemId;
  animalType?: LivestockKind;
  animalId?: string;
  feedItemId?: LivestockFeedItemId;
  buildingId?: string;
  quantity: number;
  goldAmount: number;
}

export interface RanchEconomyLifetimeTotals {
  eggsProduced: number;
  milkProduced: number;
  eggsCollected: number;
  milkCollected: number;
  productSaleGold: number;
  liveAnimalSaleGold: number;
  feedPurchaseGold: number;
  animalPurchaseGold: number;
}

export interface RanchEconomyPlayerLedger {
  ownerId: string;
  schemaVersion: 1;
  totals: RanchEconomyLifetimeTotals;
  transactions: RanchEconomyTransactionRecord[];
  updatedAt: number;
}

export type RanchEconomyLedgerMap = Record<string, RanchEconomyPlayerLedger>;

export type RanchEconomyTimeWindow = 'today' | 'last7' | 'all';

export interface RanchEconomySummarySnapshot {
  window: RanchEconomyTimeWindow;
  currentGameDay: number;
  eggsProduced: number;
  milkProduced: number;
  eggsCollected: number;
  milkCollected: number;
  pendingEggs: number;
  pendingMilk: number;
  productSaleGold: number;
  liveAnimalSaleGold: number;
  totalRevenue: number;
  feedPurchaseGold: number;
  netProfit: number;
  animalPurchaseGold: number;
}

// =========================================================================
// Step 88: Ranch Buildings & Server-Authoritative Living Animal Movement
// =========================================================================

export type RanchBuildingType = 'chicken_coop' | 'cow_barn' | 'pig_pen';

export interface RanchBuildingRecord {
  buildingId: string;
  type: RanchBuildingType;
  ownerId: string;
  ownerName: string;
  ranchPlotId: string;
  tileX: number;
  tileY: number;
  width: number;
  height: number;
  doorTileX: number;
  doorTileY: number;
  capacity: number;
  placedAt: number;
  updatedAt: number;
}

export type RanchBuildingsMap = Record<string, RanchBuildingRecord>;

export type RanchAnimalActivity =
  | 'idle'
  | 'walk'
  | 'peck'
  | 'look_around'
  | 'flap'
  | 'rest'
  | 'root'
  | 'head_bob'
  | 'graze'
  | 'head_nod'
  | 'tail_swish'
  | 'rest_stand'
  | 'rest_lie';

export interface RanchAnimalMotionState {
  animalId: string;
  animalType: LivestockKind;
  ownerId: string;
  ranchPlotId: string;
  assignedBuildingId: string | null;
  tileX: number;
  tileY: number;
  targetX: number;
  targetY: number;
  facing: 'left' | 'right';
  activity: RanchAnimalActivity;
  phaseSeed: number;
  stateEndsAt: number;
  updatedAt: number;
}

export type RanchAnimalMotionMap = Record<string, RanchAnimalMotionState>;

export interface LivestockMerchantDef {
  id: string;
  npcKey: string;
  name: string;
  nameMy?: string;
  shortName: string;
  shortLabelMy?: string;
  title: string;
  categoryLabel: string;
  animalType: LivestockKind;
  tileX: number;
  tileY: number;
  facing: 'down' | 'left' | 'right' | 'up';
  accentColor: string;
  greeting: string;
  signLabel: string;
}

export interface PlayerWorldChanges {
  tutorialCompleted: boolean;
  discoveredZones: string[];
  resetEpoch?: string;
  ownedFarmPlots?: string[];
}

export interface ZoneDefinition {
  id: string;
  name: string;
  description: string;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  color: string;
}

export interface GameSettings {
  soundEnabled: boolean;
  joystickSize: number;
  zoomLevel: number;
}

export interface MailboxGiftItem {
  itemId: ItemId;
  quantity: number;
}

export type MailboxParcelStatus = 'unclaimed' | 'claimed';

export interface MailboxParcel {
  id: string;
  senderUid: string;
  senderName: string;
  recipientUid: string;
  recipientName: string;
  items: MailboxGiftItem[];
  note: string;
  createdAt: number;
  status: MailboxParcelStatus;
  claimedAt?: number;
  txId?: string;
}

export interface MailboxInboxSummary {
  unclaimedCount: number;
  maxCapacity: number;
  parcels: MailboxParcel[];
}

// ============================================================================
// Step 95: Premium Pet System (Dogs & Cats) — Save Version 2 Compatible
// ============================================================================

export type PetSpecies = 'dog' | 'cat';

export type DogBreedId =
  | 'shiba_inu'
  | 'beagle'
  | 'corgi'
  | 'golden_retriever'
  | 'husky';

export type CatBreedId =
  | 'domestic_shorthair'
  | 'british_shorthair'
  | 'persian'
  | 'maine_coon'
  | 'bengal';

export type PetBreedId = DogBreedId | CatBreedId;

export type PetFoodItemId =
  | 'dog_food_basic'
  | 'dog_food_premium'
  | 'dog_food_luxury'
  | 'cat_food_basic'
  | 'cat_food_premium'
  | 'cat_food_luxury';

export type PetBehaviorMode =
  | 'home'
  | 'follow'
  | 'roam_indoor'
  | 'roam_outdoor'
  | 'carried';

export type PetAnimationState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sit'
  | 'sleep'
  | 'eat'
  | 'happy'
  | 'groom'
  | 'meow';

export type PetLocationScope = 'world' | 'interior';

export type PetQualityTier = 'standard' | 'fine' | 'deluxe' | 'premium' | 'signature';

export interface PetBreedDef {
  id: PetBreedId;
  species: PetSpecies;
  nameEn: string;
  nameMy: string;
  qualityTier: PetQualityTier;
  qualityLabelMy: string;
  priceGold: number;
  descriptionMy: string;
  spriteKey: string;
  scale: number;
  coatPrimary: string;
  coatSecondary: string;
  accentColor: string;
  eyeColor: string;
}

export interface PetFoodDef {
  id: PetFoodItemId;
  species: PetSpecies;
  tier: 'basic' | 'premium' | 'luxury';
  nameEn: string;
  nameMy: string;
  priceGold: number;
  hungerRestore: number;
  happinessBonus: number;
  sparkleBurst: boolean;
  icon: string;
  descriptionMy: string;
}

export interface PlayerPetRecord {
  petId: string;
  ownerId: string;
  ownerName: string;
  species: PetSpecies;
  breedId: PetBreedId;
  name: string;
  coatVariant: number; // 0..2 subtle marking/tint variation
  homeFurnitureId: string; // Dog House placedBuilding.id or Cat Bed furniture.id
  homeHouseId?: string; // For cats: house building ID containing the Cat Bed
  purchasedAt: number;
  purchasePriceGold: number;
}

export interface PetMotionState {
  petId: string;
  ownerId: string;
  locationScope: PetLocationScope;
  houseId?: string;
  tileX: number;
  tileY: number;
  homeTileX: number;
  homeTileY: number;
  facing: 'down' | 'left' | 'right' | 'up';
  mode: PetBehaviorMode;
  animation: PetAnimationState;
  carriedByUid: string | null;
  updatedAt: number;
}

export interface PetCareState {
  petId: string;
  ownerId: string;
  hunger: number; // 0..100 (0 = very hungry; pets NEVER die)
  happiness: number; // 0..100
  lastFedAt: number;
  lastFedTier: 'basic' | 'premium' | 'luxury' | null;
  lastPettedAt: number;
  lastSparkleAt: number;
  updatedAt: number;
}

export interface PetFurnitureAssignment {
  furnitureId: string;
  furnitureType: 'dog_house' | 'cat_house' | 'furn_cat_bed';
  houseId?: string;
  ownerId: string;
  petId: string;
  assignedAt: number;
}

export type PlayerPetsMap = Record<string, PlayerPetRecord>;
export type PetStatesMap = Record<string, PetMotionState>;
export type PetCareStateMap = Record<string, PetCareState>;
export type PetFurnitureAssignmentsMap = Record<string, PetFurnitureAssignment>;

