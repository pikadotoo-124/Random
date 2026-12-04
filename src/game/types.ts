/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CropHarvestItemId, CropSeedItemId, CropSpeciesId } from './farming/cropCatalog';

export type TileType = 'grass' | 'cobble' | 'water' | 'sand' | 'dirt' | 'wood_floor' | 'cliff' | 'farmland' | 'bridge';

export type ResourceType = 'tree' | 'rock' | 'bush' | 'animal' | 'lake_fish';

export type AnimalKind = 'rabbit' | 'deer';

export type MovementMode = 'WALK' | 'BICYCLE' | 'MOTORCYCLE' | 'MOUNT';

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
  | 'fence_gate_post'
  | 'fence_corner_post'
  | 'house_small'
  | 'house_medium'
  | 'house_large'
  | 'campfire'
  | 'storage_box'
  | 'lantern'
  | 'decor_bench'
  | 'decor_flower_pot'
  | 'decor_flowerbed'
  | 'decor_flower_stand'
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
  | 'fence_gate'
  | 'fence_gate_post'
  | 'fence_corner_post'
  | 'campfire'
  | 'storage_box'
  | 'lantern'
  | 'decor_bench'
  | 'decor_flower_pot'
  | 'decor_flowerbed'
  | 'decor_flower_stand';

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
  ownerId?: string;
  placedBy: string;
  createdAt: number;
  storage?: InventorySlot[];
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
  | 'hat_straw_sun'
  | 'hat_plum_beret'
  | 'shoes_leather_boots'
  | 'shoes_sky_sneakers'
  | 'tshirt_coral_sunset'
  | 'tshirt_mint_breeze'
  | 'pants_classic_denim'
  | 'pants_olive_chino'
  | 'acc_crimson_scarf'
  | 'acc_satchel_bag';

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

export interface PlayerProfile {
  name: string;
  gender: 'male' | 'female';
  skinTone: string;
  hairColor: string;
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
}

export type CollectionCategoryId = 'homes' | 'vehicles' | 'other';
export type HouseBuildingType = 'house_small' | 'house_medium' | 'house_large';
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
  isOnline: boolean;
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
